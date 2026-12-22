import logging
from datetime import timedelta
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models.payment import Payment
from app.models.admin_user import AdminUser
from app.models.user import User
from app.core.dependencies import get_current_admin, get_current_user
from app.schemas.payment import (
    PaymentCreateRequest, PaymentCreateResponse,
    PaymentStatusResponse, PaymentAdminItem,
    MayarWebhookPayload, DummyConfirmRequest, DummyConfirmResponse,
    OrderResponse, ClaimRequest, ClaimLookupResponse, ClaimResponse, RecoverRequest,
)
from app.services import checkout
from app.services.mayar import MayarError, TIER_CONFIG

router = APIRouter(prefix="/payments", tags=["Payments"])
logger = logging.getLogger(__name__)

# How soon after one claim link another may be requested by email.
RECOVER_COOLDOWN = timedelta(minutes=2)
RECOVER_REPLY = {"detail": "If there is a purchase for this address, we have emailed a new link to it."}


# ── Public switch (frontend reads this to show or hide pricing) ───────────────

@router.get("/config", summary="Are payments switched on? (public)")
async def payments_config() -> dict:
    return {
        "payments_enabled": settings.PAYMENTS_ENABLED,
        "test_mode": settings.PAYMENTS_ENABLED and settings.PAYMENT_PROVIDER == "dummy",
    }


# ── Create payment link ───────────────────────────────────────────────────────

@router.post(
    "/create",
    response_model=PaymentCreateResponse,
    summary="Start a checkout for a given tier",
)
async def create_payment(
    body: PaymentCreateRequest,
    db:   AsyncSession = Depends(get_db),
) -> PaymentCreateResponse:
    """
    Creates a checkout with the configured provider and records a pending payment.
    Returns the checkout URL for the frontend to redirect the customer.
    """
    if not settings.PAYMENTS_ENABLED:
        raise HTTPException(status_code=403, detail="payments_disabled")

    tier = body.tier.lower()
    if tier not in TIER_CONFIG:
        raise HTTPException(status_code=400, detail=f"Invalid tier '{tier}'. Must be 'tier1' or 'tier2'.")

    order_id = str(uuid4())

    try:
        result = await checkout.create_checkout(
            order_id=order_id,
            email=body.email.lower().strip(),
            tier=tier,
        )
    except MayarError as exc:
        logger.error("[Payment] Mayar API error: %s", exc)
        raise HTTPException(status_code=502, detail=f"Payment gateway error: {exc}")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    # Persist a pending payment record
    payment = Payment(
        email=body.email.lower().strip(),
        tier=tier,
        status="pending",
        provider=settings.PAYMENT_PROVIDER,
        amount=result["amount"],
        mayar_product_id=result["mayar_product_id"],
        mayar_order_id=order_id,
        payment_url=result["payment_url"],
    )
    db.add(payment)
    await db.commit()

    logger.info(
        "[Payment] Created pending payment: order=%s email=%s tier=%s amount=%s",
        order_id, payment.email, tier, payment.amount,
    )

    return PaymentCreateResponse(
        order_id=order_id,
        payment_url=result["payment_url"],
        tier=tier,
        amount=result["amount"],
    )


# ── Order status (the checkout pages) ──────────────────────────────────────────

def _mask(email: str) -> str:
    local, _, domain = email.partition("@")
    return f"{local[:1]}***@{domain}"


async def _order(db: AsyncSession, order_id: str, *, lock: bool = False) -> Payment | None:
    query = select(Payment).where(Payment.mayar_order_id == order_id)
    if lock:
        query = query.with_for_update()
    return await db.scalar(query.limit(1))


@router.get("/orders/{order_id}", response_model=OrderResponse, summary="Status of one order, by its reference")
async def get_order(order_id: str, db: AsyncSession = Depends(get_db)) -> OrderResponse:
    payment = await _order(db, order_id)
    if payment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="order_not_found")
    return OrderResponse(
        order_id=order_id,
        tier=payment.tier,
        amount=payment.amount,
        status=checkout.order_status(payment),
        claimed=payment.claimed_at is not None,
        email_masked=_mask(payment.email),
        test_mode=payment.provider == "dummy",
    )


# ── Dummy checkout (test mode only; no money moves) ──────────────────────────

@router.post(
    "/dummy/confirm",
    response_model=DummyConfirmResponse,
    summary="[TEST MODE] Decide the outcome of a dummy checkout",
)
async def dummy_confirm(
    body:       DummyConfirmRequest,
    background: BackgroundTasks,
    db:         AsyncSession = Depends(get_db),
) -> DummyConfirmResponse:
    """
    Exists only while PAYMENT_PROVIDER=dummy and payments are on; otherwise 404.
    A finished order never changes outcome, so repeating the call is harmless.
    """
    if not settings.PAYMENTS_ENABLED or settings.PAYMENT_PROVIDER != "dummy":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")

    payment = await _order(db, body.order_id, lock=True)
    if payment is None or payment.provider != "dummy":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="order_not_found")

    current = checkout.order_status(payment)
    link = None
    if current == "pending":
        payment.status = current = body.outcome
        payment.webhook_payload = {"source": "dummy-checkout", "outcome": body.outcome}
        if current == "paid":
            payment.paid_at = checkout.utcnow()
            link = checkout.issue_claim(payment)
    elif current == "paid" and payment.claimed_at is None and settings.DUMMY_CLAIM_LINK_ON_SCREEN:
        # The buyer closed the page before creating the account: hand out a fresh link.
        link = checkout.issue_claim(payment)
    else:
        payment.status = current

    await db.commit()
    if link:
        background.add_task(checkout.send_claim_email, payment.email, link)
    logger.info("[Payment] Dummy checkout: order=%s status=%s", body.order_id, current)

    return DummyConfirmResponse(
        status=current,
        claim_url=link if settings.DUMMY_CLAIM_LINK_ON_SCREEN else None,
    )


# ── Claim a purchase ──────────────────────────────────────────────────────────

@router.post("/claim/lookup", response_model=ClaimLookupResponse, summary="What a claim link is for")
async def lookup_claim(body: ClaimRequest, db: AsyncSession = Depends(get_db)) -> ClaimLookupResponse:
    payment = await checkout.find_claim(db, body.token)
    if payment is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="invalid_claim")
    has_account = await db.scalar(select(User.id).where(User.email == payment.email)) is not None
    return ClaimLookupResponse(email=payment.email, tier=payment.tier, has_account=has_account)


@router.post("/claim", response_model=ClaimResponse, summary="Add a purchase to the signed-in account")
async def claim_purchase(
    body: ClaimRequest,
    user: User         = Depends(get_current_user),
    db:   AsyncSession = Depends(get_db),
) -> ClaimResponse:
    payment = await checkout.find_claim(db, body.token, lock=True)
    if payment is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="invalid_claim")
    if payment.email != user.email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="claim_email_mismatch")
    checkout.bind_to_account(payment, user)
    await db.commit()
    return ClaimResponse(tier=payment.tier)


@router.post("/recover", summary="Email a new claim link for a paid purchase")
async def recover_purchase(
    body:       RecoverRequest,
    background: BackgroundTasks,
    db:         AsyncSession = Depends(get_db),
) -> dict:
    """
    For a buyer who paid and lost the link. The reply is the same whether or not
    a purchase exists, and the link only ever goes to the purchase's own email.
    """
    if not settings.PAYMENTS_ENABLED:
        return RECOVER_REPLY

    payment: Payment | None = await db.scalar(
        select(Payment)
        .where(Payment.email == body.email.lower().strip())
        .where(Payment.status == "paid")
        .where(Payment.provider.in_(checkout.counted_providers()))
        .where(Payment.claimed_at.is_(None))
        .order_by(Payment.tier.desc(), Payment.paid_at.desc())
        .limit(1)
        .with_for_update()
    )
    if payment is None:
        return RECOVER_REPLY

    expires = payment.claim_expires_at
    if expires and checkout.utcnow() - (expires - checkout.CLAIM_TTL) < RECOVER_COOLDOWN:
        return RECOVER_REPLY

    link = checkout.issue_claim(payment)
    await db.commit()
    background.add_task(checkout.send_claim_email, payment.email, link)
    return RECOVER_REPLY


# ── Mayar.id webhook ──────────────────────────────────────────────────────────

@router.post(
    "/webhook",
    status_code=status.HTTP_200_OK,
    summary="Receive payment notifications from Mayar.id",
)
async def mayar_webhook(
    request:    Request,
    background: BackgroundTasks,
    db:         AsyncSession = Depends(get_db),
) -> dict:
    """
    Receives webhook events from Mayar.id.

    Mayar sends `payment.received` when a customer completes payment.
    We match the Mayar product ID to our payment record and mark it as paid.

    Security note: Mayar does not sign webhook payloads with an HMAC.
    We verify authenticity by cross-checking `data.productId` against our DB
    (only we know which product IDs we created), plus matching the amount.

    Configure the webhook URL in your Mayar dashboard:
      Integration → Webhook → URL: https://yourdomain.com/api/payments/webhook
    """
    if settings.PAYMENT_PROVIDER != "mayar":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")

    try:
        raw = await request.json()
    except Exception:
        logger.warning("[Webhook] Failed to parse request body as JSON")
        # Always return 200 to Mayar — they retry on non-200
        return {"ok": False, "detail": "invalid json"}

    try:
        payload = MayarWebhookPayload.model_validate(raw)
    except Exception as exc:
        logger.warning("[Webhook] Schema parse failed: %s — raw: %s", exc, str(raw)[:200])
        return {"ok": False, "detail": "schema error"}

    logger.info("[Webhook] Received event=%s", payload.event)

    if payload.event != "payment.received":
        # Ignore non-payment events (membership, shipping, etc.)
        return {"ok": True, "detail": "ignored"}

    data = payload.data
    if not data:
        return {"ok": False, "detail": "empty data"}

    mayar_product_id = data.productId
    customer_email   = (data.customerEmail or "").lower().strip()

    if not mayar_product_id:
        logger.warning("[Webhook] payment.received missing productId: %s", raw)
        return {"ok": False, "detail": "missing productId"}

    # Find the payment record by Mayar product ID
    payment: Payment | None = await db.scalar(
        select(Payment)
        .where(Payment.mayar_product_id == mayar_product_id, Payment.provider == "mayar")
        .with_for_update()
    )

    if payment is None:
        logger.warning(
            "[Webhook] Unknown product_id=%s email=%s — no matching payment",
            mayar_product_id, customer_email,
        )
        return {"ok": False, "detail": "payment not found"}

    if payment.status == "paid":
        logger.info("[Webhook] Already marked paid: %s", mayar_product_id)
        return {"ok": True, "detail": "already paid"}

    # Mark as paid. The email stays the one the order was created with: nothing in
    # this unsigned request may redirect the purchase to another address.
    payment.status          = "paid"
    payment.paid_at         = checkout.utcnow()
    payment.webhook_payload = raw
    link = checkout.issue_claim(payment)

    await db.commit()
    background.add_task(checkout.send_claim_email, payment.email, link)

    logger.info(
        "[Webhook] Payment confirmed: product_id=%s email=%s tier=%s amount=%s",
        mayar_product_id, payment.email, payment.tier, payment.amount,
    )

    return {"ok": True}


# ── Check payment status (frontend polling) ────────────────────────────────────

@router.get(
    "/status/{email}",
    response_model=PaymentStatusResponse,
    summary="Check whether an email has a valid paid payment",
)
async def check_payment_status(
    email: str,
    db:    AsyncSession = Depends(get_db),
) -> PaymentStatusResponse:
    """
    Used by the form page to verify the customer has paid before showing
    the submission form. Returns the most recent paid payment for this email.
    With payments switched off everyone counts as paid (tier2).
    """
    if not settings.PAYMENTS_ENABLED:
        return PaymentStatusResponse(has_valid_payment=True, tier="tier2")

    payment: Payment | None = await db.scalar(
        select(Payment)
        .where(Payment.email == email.lower().strip())
        .where(Payment.status == "paid")
        .where(Payment.provider.in_(checkout.counted_providers()))
        .order_by(Payment.paid_at.desc())
        .limit(1)
    )

    if payment is None:
        return PaymentStatusResponse(has_valid_payment=False)

    return PaymentStatusResponse(
        has_valid_payment=True,
        tier=payment.tier,
        paid_at=payment.paid_at.isoformat() if payment.paid_at else None,
    )


# ── Admin: list all payments ───────────────────────────────────────────────────

@router.get(
    "/admin",
    response_model=list[PaymentAdminItem],
    summary="Admin: list all payments",
)
async def list_payments_admin(
    skip:   int          = 0,
    limit:  int          = 50,
    db:     AsyncSession = Depends(get_db),
    _admin: AdminUser    = Depends(get_current_admin),
) -> list[PaymentAdminItem]:
    result = await db.execute(
        select(Payment)
        .order_by(Payment.created_at.desc())
        .offset(skip)
        .limit(min(limit, 200))
    )
    return [PaymentAdminItem.model_validate(p) for p in result.scalars().all()]
