"""PAYMENTS_ENABLED: the demo-phase switch. Off = everyone is entitled; on = the normal paid gates."""
import pytest

from app.api.routes import submissions as submissions_route
from app.config import settings

pytestmark = pytest.mark.asyncio(loop_scope="session")

EMAIL = "demo-user@example.com"
FORM = {
    "nickname": "Demo", "email": EMAIL, "mbti_type": "INFJ", "hd_type": "Projector",
    "hd_authority": "Splenic", "hd_profile": "1/3 — Investigator / Martyr",
    "current_occupation": "Designer", "burnout_triggers": "Too many meetings",
    "success_vision": "Calm, focused work",
}


@pytest.fixture(autouse=True)
def _no_real_tasks(monkeypatch):
    """Never enqueue a real Celery task from a test."""
    class _Task:
        id = "test-task"
    monkeypatch.setattr(submissions_route.celery_app, "send_task", lambda *a, **k: _Task())
    monkeypatch.setattr(settings, "DEV_UNLOCK_HABIT_TRACKER", False)
    monkeypatch.setattr(settings, "PAYMENT_PROVIDER", "mayar")  # a local .env may use the dummy checkout


async def login(client, monkeypatch):
    with monkeypatch.context() as m:  # an account made while sign-up was open
        m.setattr(settings, "PAYMENTS_ENABLED", False)
        await client.post("/api/auth/register", json={"email": EMAIL, "password": "hunter22pw", "nickname": "Demo"})
    token = (await client.post("/api/auth/login", json={"email": EMAIL, "password": "hunter22pw"})).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


async def test_config_reports_the_switch(client, monkeypatch):
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", False)
    assert (await client.get("/api/payments/config")).json() == {"payments_enabled": False, "test_mode": False}
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", True)
    assert (await client.get("/api/payments/config")).json() == {"payments_enabled": True, "test_mode": False}


async def test_on_unpaid_account_is_blocked_everywhere(client, monkeypatch):
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", True)
    headers = await login(client, monkeypatch)
    assert (await client.post("/api/submissions", json=FORM)).status_code == 402
    assert (await client.get("/api/payments/status/" + EMAIL)).json()["has_valid_payment"] is False
    assert (await client.get("/api/game/access", headers=headers)).json()["pro"] is False
    assert (await client.get("/api/game/state", headers=headers)).status_code == 403


async def test_off_everyone_may_submit_and_use_the_tracker(client, monkeypatch):
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", False)
    headers = await login(client, monkeypatch)
    assert (await client.post("/api/submissions", json=FORM)).status_code == 202
    assert (await client.get("/api/payments/status/" + EMAIL)).json() == {
        "has_valid_payment": True, "tier": "tier2", "paid_at": None}
    assert (await client.get("/api/game/access", headers=headers)).json() == {"pro": True, "tier": "tier2"}
    assert (await client.get("/api/game/state", headers=headers)).status_code == 200


async def test_off_refuses_to_start_a_checkout(client, monkeypatch):
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", False)
    r = await client.post("/api/payments/create", json={"email": EMAIL, "tier": "tier2"})
    assert r.status_code == 403 and r.json()["detail"] == "payments_disabled"
