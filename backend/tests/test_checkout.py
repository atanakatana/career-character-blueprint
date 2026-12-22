"""Payment first: dummy checkout, one-time claim links, and entitlement bound to the account."""
import asyncio
from datetime import datetime, timedelta, timezone

import pytest
from pydantic import ValidationError
from sqlalchemy import select

from app.api.routes import submissions as submissions_route
from app.config import Settings, settings
from app.email.resend_client import resend_client
from app.models.payment import Payment

pytestmark = pytest.mark.asyncio(loop_scope="session")

EMAIL = "buyer@example.com"
PASSWORD = "hunter22pw"
FORM = {
    "nickname": "Buyer", "email": EMAIL, "mbti_type": "INFJ", "hd_type": "Projector",
    "hd_authority": "Splenic", "hd_profile": "1/3 — Investigator / Martyr",
    "current_occupation": "Designer", "burnout_triggers": "Too many meetings",
    "success_vision": "Calm, focused work",
}


@pytest.fixture(autouse=True)
def _dummy_mode(monkeypatch):
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", True)
    monkeypatch.setattr(settings, "PAYMENT_PROVIDER", "dummy")
    monkeypatch.setattr(settings, "DUMMY_CLAIM_LINK_ON_SCREEN", True)
    monkeypatch.setattr(settings, "DEV_UNLOCK_HABIT_TRACKER", False)

    class _Task:
        id = "test-task"
    monkeypatch.setattr(submissions_route.celery_app, "send_task", lambda *a, **k: _Task())


@pytest.fixture
def mail(monkeypatch):
    """Captures what would have been emailed."""
    sent = []
    monkeypatch.setattr(resend_client, "send", lambda to, subject, html: sent.append((to, html)))
    return sent


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def token_of(link):
    return link.split("#claim=")[1]


def emailed_token(mail):
    return mail[-1][1].split("#claim=")[1].split('"')[0]


async def order(client, email=EMAIL, tier="tier2"):
    r = await client.post("/api/payments/create", json={"email": email, "tier": tier})
    assert r.status_code == 200, r.text
    return r.json()


async def confirm(client, order_id, outcome="paid"):
    return await client.post("/api/payments/dummy/confirm", json={"order_id": order_id, "outcome": outcome})


async def buy(client, email=EMAIL, tier="tier2"):
    """A paid, unclaimed purchase. Returns (order_id, claim token)."""
    order_id = (await order(client, email, tier))["order_id"]
    return order_id, token_of((await confirm(client, order_id)).json()["claim_url"])


async def register(client, token=None, email=EMAIL):
    body = {"email": email, "password": PASSWORD, "nickname": "Buyer"}
    if token:
        body["claim_token"] = token
    return await client.post("/api/auth/register", json=body)


async def free_account(client, monkeypatch, email=EMAIL):
    """An account made before payments were switched on."""
    with monkeypatch.context() as m:
        m.setattr(settings, "PAYMENTS_ENABLED", False)
        return (await register(client, email=email)).json()["access_token"]


async def is_pro(client, token):
    return (await client.get("/api/game/access", headers=auth(token))).json()["pro"]


async def row(db_session, order_id):
    db_session.expire_all()
    return await db_session.scalar(select(Payment).where(Payment.mayar_order_id == order_id))


# ── The journey ──────────────────────────────────────────────────────────────

async def test_pay_then_create_the_account_that_owns_the_purchase(client, db_session, mail):
    assert (await client.get("/api/payments/config")).json() == {"payments_enabled": True, "test_mode": True}
    created = await order(client)
    order_id = created["order_id"]
    assert created["payment_url"] == f"{settings.FRONTEND_BASE_URL}/checkout/test?order={order_id}"
    assert created["amount"] == settings.TIER2_PRICE

    seen = (await client.get(f"/api/payments/orders/{order_id}")).json()
    assert (seen["status"], seen["email_masked"], seen["test_mode"]) == ("pending", "b***@example.com", True)

    link = (await confirm(client, order_id)).json()["claim_url"]
    assert link.startswith(f"{settings.FRONTEND_BASE_URL}/register#claim=")
    token = token_of(link)
    assert mail[-1][0] == EMAIL and emailed_token(mail) == token

    assert (await client.post("/api/payments/claim/lookup", json={"token": token})).json() == {
        "email": EMAIL, "tier": "tier2", "has_account": False}
    registered = await register(client, token)
    assert registered.status_code == 201
    session = registered.json()["access_token"]
    assert await is_pro(client, session)
    assert (await client.post("/api/submissions", json=FORM)).status_code == 202

    me = (await client.get("/api/auth/me", headers=auth(session))).json()
    payment = await row(db_session, order_id)
    assert str(payment.claimed_user_id) == me["id"] and payment.claimed_at is not None
    assert payment.provider == "dummy" and payment.claim_token_hash is None


async def test_only_the_hash_of_a_claim_token_is_stored(client, db_session, mail):
    order_id, token = await buy(client)
    payment = await row(db_session, order_id)
    assert payment.claim_token_hash and token not in payment.claim_token_hash


async def test_no_account_without_a_valid_claim(client, mail):
    assert (await register(client)).status_code == 402
    _, token = await buy(client)
    assert (await register(client)).status_code == 402
    assert (await register(client, "made-up")).json()["detail"] == "invalid_claim"
    other = await register(client, token, email="someone-else@example.com")
    assert other.json()["detail"] == "claim_email_mismatch"
    assert (await register(client, token)).status_code == 201  # a rejected attempt does not use it up


async def test_a_claim_link_works_once(client, mail):
    _, token = await buy(client)
    session = (await register(client, token)).json()["access_token"]
    assert (await client.post("/api/payments/claim/lookup", json={"token": token})).status_code == 400
    again = await client.post("/api/payments/claim", json={"token": token}, headers=auth(session))
    assert again.json()["detail"] == "invalid_claim"


@pytest.mark.parametrize("outcome", ["failed", "cancelled"])
async def test_an_unsuccessful_checkout_grants_nothing_and_stays_final(client, mail, outcome):
    order_id = (await order(client))["order_id"]
    assert (await confirm(client, order_id, outcome)).json() == {"status": outcome, "claim_url": None}
    assert (await confirm(client, order_id, "paid")).json() == {"status": outcome, "claim_url": None}
    assert (await client.get(f"/api/payments/status/{EMAIL}")).json()["has_valid_payment"] is False
    assert (await client.post("/api/submissions", json=FORM)).status_code == 402
    assert mail == []


async def test_an_old_unpaid_order_expires(client, db_session, mail):
    order_id = (await order(client))["order_id"]
    payment = await row(db_session, order_id)
    payment.created_at = datetime.now(timezone.utc) - timedelta(hours=25)
    await db_session.commit()
    assert (await client.get(f"/api/payments/orders/{order_id}")).json()["status"] == "expired"
    assert (await confirm(client, order_id)).json() == {"status": "expired", "claim_url": None}
    assert (await row(db_session, order_id)).status == "expired"


async def test_confirming_twice_pays_once_and_replaces_the_link(client, db_session, mail):
    order_id, first = await buy(client)
    paid_at = (await row(db_session, order_id)).paid_at
    repeat = (await confirm(client, order_id, "failed")).json()
    assert repeat["status"] == "paid"
    assert (await row(db_session, order_id)).paid_at == paid_at
    assert (await register(client, first)).status_code == 400
    assert (await register(client, token_of(repeat["claim_url"]))).status_code == 201
    assert (await confirm(client, order_id)).json() == {"status": "paid", "claim_url": None}  # already claimed


async def test_simultaneous_confirms_leave_one_working_link(client, mail):
    order_id = (await order(client))["order_id"]
    replies = await asyncio.gather(confirm(client, order_id), confirm(client, order_id))
    links = [r.json()["claim_url"] for r in replies]
    valid = [
        (await client.post("/api/payments/claim/lookup", json={"token": token_of(link)})).status_code == 200
        for link in links
    ]
    assert sorted(valid) == [False, True]


async def test_simultaneous_claims_succeed_once(client, monkeypatch, mail):
    session = await free_account(client, monkeypatch)
    _, token = await buy(client)
    claim = lambda: client.post("/api/payments/claim", json={"token": token}, headers=auth(session))
    replies = await asyncio.gather(claim(), claim())
    assert sorted(r.status_code for r in replies) == [200, 400]


# ── Recovery ─────────────────────────────────────────────────────────────────

async def test_a_lost_link_can_be_emailed_again(client, db_session, monkeypatch, mail):
    monkeypatch.setattr(settings, "DUMMY_CLAIM_LINK_ON_SCREEN", False)
    order_id = (await order(client))["order_id"]
    assert (await confirm(client, order_id)).json() == {"status": "paid", "claim_url": None}
    first = emailed_token(mail)

    asked = await client.post("/api/payments/recover", json={"email": EMAIL})
    unknown = await client.post("/api/payments/recover", json={"email": "nobody@example.com"})
    assert asked.json() == unknown.json() and len(mail) == 1  # cooldown, and nothing for strangers

    payment = await row(db_session, order_id)
    payment.claim_expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    await db_session.commit()
    assert (await register(client, first)).status_code == 400  # expired

    again = await client.post("/api/payments/recover", json={"email": EMAIL})
    assert again.json() == asked.json() and len(mail) == 2
    assert "claim" not in again.text.lower()  # the reply never carries the link
    assert (await register(client, emailed_token(mail))).status_code == 201


async def test_a_failing_mail_server_does_not_undo_the_payment(client, db_session, monkeypatch):
    def boom(*args, **kwargs):
        raise RuntimeError("mail down")
    monkeypatch.setattr(resend_client, "send", boom)
    order_id, token = await buy(client)
    assert (await row(db_session, order_id)).status == "paid"
    assert (await register(client, token)).status_code == 201


# ── Entitlement ──────────────────────────────────────────────────────────────

async def test_an_existing_account_adds_a_purchase_while_signed_in(client, monkeypatch, mail):
    owner = await free_account(client, monkeypatch)
    stranger = await free_account(client, monkeypatch, "stranger@example.com")
    _, token = await buy(client)
    assert not await is_pro(client, owner)  # a matching email alone is not enough
    assert (await client.post("/api/payments/claim/lookup", json={"token": token})).json()["has_account"] is True
    assert (await client.post("/api/payments/claim", json={"token": token})).status_code in (401, 403)
    wrong = await client.post("/api/payments/claim", json={"token": token}, headers=auth(stranger))
    assert wrong.json()["detail"] == "claim_email_mismatch"
    assert (await client.post("/api/payments/claim", json={"token": token}, headers=auth(owner))).status_code == 200
    assert await is_pro(client, owner) and not await is_pro(client, stranger)


async def test_tier1_does_not_unlock_the_tracker(client, mail):
    _, token = await buy(client, tier="tier1")
    session = (await register(client, token)).json()["access_token"]
    assert (await client.get("/api/game/access", headers=auth(session))).json() == {"pro": False, "tier": "tier1"}


async def test_test_purchases_grant_nothing_under_the_real_provider(client, monkeypatch, mail):
    order_id, token = await buy(client)
    session = (await register(client, token)).json()["access_token"]
    _, unused = await buy(client, email="later@example.com")

    monkeypatch.setattr(settings, "PAYMENT_PROVIDER", "mayar")
    assert not await is_pro(client, session)
    assert (await client.get(f"/api/payments/status/{EMAIL}")).json()["has_valid_payment"] is False
    assert (await client.post("/api/submissions", json=FORM)).status_code == 402
    assert (await register(client, unused, email="later@example.com")).status_code == 400
    assert (await confirm(client, order_id)).status_code == 404


async def test_rows_paid_before_claim_links_still_count_by_email(client, db_session, monkeypatch):
    monkeypatch.setattr(settings, "PAYMENT_PROVIDER", "mayar")
    session = await free_account(client, monkeypatch)
    db_session.add(Payment(email=EMAIL, tier="tier2", status="paid", amount=1, claim_required=False,
                           paid_at=datetime.now(timezone.utc)))
    await db_session.commit()
    assert await is_pro(client, session)


# ── Provider separation ──────────────────────────────────────────────────────

async def test_dummy_checkout_does_not_exist_with_payments_off(client, monkeypatch, mail):
    order_id = (await order(client))["order_id"]
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", False)
    assert (await confirm(client, order_id)).status_code == 404


async def test_the_mayar_webhook_does_not_exist_in_dummy_mode(client, db_session, mail):
    order_id = (await order(client))["order_id"]
    r = await client.post("/api/payments/webhook",
                          json={"event": "payment.received", "data": {"productId": f"dummy-{order_id}"}})
    assert r.status_code == 404
    assert (await row(db_session, order_id)).status == "pending"


async def test_without_a_key_the_real_provider_offers_no_mock(client, monkeypatch):
    monkeypatch.setattr(settings, "PAYMENT_PROVIDER", "mayar")
    monkeypatch.setattr(settings, "MAYAR_API_KEY", None)
    r = await client.post("/api/payments/create", json={"email": EMAIL, "tier": "tier2"})
    assert r.status_code == 502
    assert (await client.post("/api/payments/dev-mock-confirm", json={"order_id": "x"})).status_code == 404


async def test_the_webhook_cannot_move_a_purchase_to_another_email(client, db_session, monkeypatch, mail):
    monkeypatch.setattr(settings, "PAYMENT_PROVIDER", "mayar")
    db_session.add(Payment(email=EMAIL, tier="tier2", status="pending", amount=1,
                           mayar_product_id="prod-1", mayar_order_id="order-1"))
    await db_session.commit()
    r = await client.post("/api/payments/webhook", json={
        "event": "payment.received", "data": {"productId": "prod-1", "customerEmail": "intruder@example.com"}})
    assert r.json() == {"ok": True}
    payment = await row(db_session, "order-1")
    assert (payment.status, payment.email) == ("paid", EMAIL)
    assert [to for to, _ in mail] == [EMAIL]
    assert (await register(client, emailed_token(mail))).status_code == 201


async def test_dummy_payments_are_refused_in_production():
    with pytest.raises(ValidationError):
        Settings(_env_file=None, ENVIRONMENT="production", PAYMENT_PROVIDER="dummy")
    assert Settings(_env_file=None, ENVIRONMENT="production", PAYMENT_PROVIDER="mayar").PAYMENT_PROVIDER == "mayar"
