"""
Checkout providers and one-time claim links.

`PAYMENT_PROVIDER` picks who takes the money: Mayar, or a dummy test checkout.
Whichever it is, a purchase is confirmed on the server and then bound to one
account through a single-use link, stored only as a hash.
"""
import hashlib
import html
import logging
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.email.resend_client import resend_client
from app.models.payment import Payment
from app.models.user import User
from app.services.mayar import TIER_CONFIG, create_payment_link

logger = logging.getLogger(__name__)

CLAIM_TTL = timedelta(hours=72)
PENDING_TTL = timedelta(hours=24)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def counted_providers() -> tuple[str, ...]:
    """Providers whose paid rows entitle anyone. Test purchases count only while testing."""
    return ("mayar", "dummy") if settings.PAYMENT_PROVIDER == "dummy" else ("mayar",)


# ── Checkout ──────────────────────────────────────────────────────────────────

async def create_checkout(*, order_id: str, email: str, tier: str) -> dict:
    """
    Returns { "mayar_product_id", "payment_url", "amount" } for the configured provider.
    The price always comes from the server's own table.
    """
    if settings.PAYMENT_PROVIDER == "dummy":
        return {
            "mayar_product_id": f"dummy-{order_id}",
            "payment_url":      f"{settings.FRONTEND_BASE_URL}/checkout/test?order={order_id}",
            "amount":           TIER_CONFIG[tier]["amount"],
        }
    return await create_payment_link(order_id=order_id, email=email, tier=tier)


def order_status(payment: Payment) -> str:
    """The stored status, except that an old unpaid test order reads as expired."""
    if (payment.provider == "dummy" and payment.status == "pending"
            and payment.created_at < utcnow() - PENDING_TTL):
        return "expired"
    return payment.status


# ── Claim links ───────────────────────────────────────────────────────────────

def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def issue_claim(payment: Payment) -> str:
    """Gives the purchase a fresh claim link and returns it. Any earlier link stops working."""
    token = secrets.token_urlsafe(32)
    payment.claim_token_hash = _hash(token)
    payment.claim_expires_at = utcnow() + CLAIM_TTL
    # In the URL fragment, so the token is never sent to a web server or its logs.
    return f"{settings.FRONTEND_BASE_URL}/register#claim={token}"


async def find_claim(db: AsyncSession, token: str, *, lock: bool = False) -> Payment | None:
    """The paid, unclaimed, unexpired purchase this token belongs to, or None."""
    query = select(Payment).where(
        Payment.claim_token_hash == _hash(token),
        Payment.status == "paid",
        Payment.provider.in_(counted_providers()),
        Payment.claimed_at.is_(None),
        Payment.claim_expires_at > utcnow(),
    )
    if lock:
        query = query.with_for_update()
    return await db.scalar(query)


def bind_to_account(payment: Payment, user: User) -> None:
    payment.claimed_user_id = user.id
    payment.claimed_at = utcnow()
    payment.claim_token_hash = None
    payment.claim_expires_at = None


def send_claim_email(email: str, link: str) -> None:
    """Runs as a background task. A failed email must not undo a confirmed payment."""
    safe = html.escape(link, quote=True)
    test_note = (
        "<p><strong>This was a test checkout. No money was charged.</strong></p>"
        if settings.PAYMENT_PROVIDER == "dummy" else ""
    )
    try:
        resend_client.send(
            to=email,
            subject="Finish setting up your account",
            html=(
                f"{test_note}<p>Your purchase is confirmed. Use this link to create your account "
                f"or add the purchase to the one you have:</p>"
                f'<p><a href="{safe}">{safe}</a></p>'
                "<p>The link works once and expires after 72 hours.</p>"
            ),
        )
    except Exception:
        logger.exception("[Checkout] Claim email could not be sent")
