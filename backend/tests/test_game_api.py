"""Integration tests for /api/game against a real Postgres (see conftest.py)."""
import asyncio
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import func, select, update

from app.config import settings
from app.game import bosses, career, rewards, tracker as tr
from app.game import content as C
from app.models.game import BossBattle, QuestCompletion, RewardTransaction
from app.models.habit_tracker import HabitTracker
from app.models.payment import Payment
from app.models.report import Report
from app.models.submission import Submission
from app.schemas.ai import AIOutput

pytestmark = pytest.mark.asyncio(loop_scope="session")

GOOD = "Saya mengerjakan sesi fokus dua puluh lima menit penuh"


@pytest.fixture(autouse=True)
def _real_gating(monkeypatch):
    monkeypatch.setattr(settings, "DEV_UNLOCK_HABIT_TRACKER", False)
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", True)  # a local .env may have payments switched off
    monkeypatch.setattr(settings, "PAYMENT_PROVIDER", "mayar")
    monkeypatch.setattr(settings, "GEMINI_API_KEY", None)


class Clock:
    def __init__(self):
        self.now = datetime(2026, 11, 4, 5, 0, tzinfo=timezone.utc)  # Wed 12:00 WIB

    def advance(self, days=1):
        self.now += timedelta(days=days)


@pytest.fixture
def clock(monkeypatch):
    c = Clock()
    monkeypatch.setattr(tr, "utcnow", lambda: c.now)
    return c


def auth(token):
    return {"Authorization": f"Bearer {token}"}


async def make_user(client, db_session, email, tier="tier2"):
    with pytest.MonkeyPatch.context() as m:  # sign-up without a claim link, for brevity
        m.setattr(settings, "PAYMENTS_ENABLED", False)
        await client.post("/api/auth/register", json={"email": email, "password": "hunter22pw", "nickname": "Hero"})
    token = (await client.post("/api/auth/login", json={"email": email, "password": "hunter22pw"})).json()["access_token"]
    if tier:
        db_session.add(Payment(email=email, tier=tier, status="paid", amount=1, claim_required=False,
                               paid_at=datetime.now(timezone.utc)))
        await db_session.commit()
    return token


async def board(client, token):
    return (await client.get("/api/game/quests", headers=auth(token))).json()


async def complete(client, token, key, evidence=GOOD):
    return await client.post(f"/api/game/quests/{key}/complete", json={"evidence": evidence}, headers=auth(token))


async def state(client, token):
    return (await client.get("/api/game/state", headers=auth(token))).json()


async def get_tracker(db_session, state_json_unused=None):
    db_session.expire_all()
    return (await db_session.scalars(select(HabitTracker))).first()


async def set_tracker(db_session, **values):
    await db_session.execute(update(HabitTracker).values(**values))
    await db_session.commit()


@pytest.fixture
async def user(client, db_session):
    return await make_user(client, db_session, "hero@example.com")


# ── access control ───────────────────────────────────────────────────────────
async def test_requires_authentication(client):
    for path in ("/api/game/state", "/api/game/quests", "/api/game/boss", "/api/game/shop"):
        assert (await client.get(path)).status_code == 403  # HTTPBearer: missing credentials


async def test_non_pro_users_are_blocked_on_every_game_endpoint(client, db_session):
    free = await make_user(client, db_session, "free@example.com", tier=None)
    tier1 = await make_user(client, db_session, "t1@example.com", tier="tier1")
    for token in (free, tier1):
        for method, path in [("get", "/api/game/state"), ("get", "/api/game/quests"), ("get", "/api/game/boss"),
                             ("get", "/api/game/skills"), ("get", "/api/game/shop"), ("get", "/api/game/journal"),
                             ("get", "/api/game/jobs"), ("get", "/api/game/analytics"), ("get", "/api/game/inventory"),
                             ("post", "/api/game/boss/ultimate"), ("post", "/api/game/shop/w-latihan/buy"),
                             ("post", "/api/game/quests/pool:pomodoro/complete")]:
            kw = {"json": {"evidence": GOOD}} if path.endswith("complete") else {}
            res = await getattr(client, method)(path, headers=auth(token), **kw)
            assert res.status_code == 403 and res.json()["detail"] == "upgrade_required", (method, path)
    access = (await client.get("/api/game/access", headers=auth(tier1))).json()
    assert access == {"pro": False, "tier": "tier1"}


async def test_access_endpoint_for_pro(client, user):
    assert (await client.get("/api/game/access", headers=auth(user))).json() == {"pro": True, "tier": "tier2"}


# ── state & onboarding ───────────────────────────────────────────────────────
async def test_state_is_created_lazily_with_sane_defaults(client, user):
    s = await state(client, user)
    assert s["onboarded"] is False
    assert s["progress"]["level"] == 1 and s["progress"]["xp"] == 0 and s["progress"]["gold"] == 0
    assert s["streak"]["status"] == "new" and s["timezone"] == "Asia/Jakarta"
    assert [a["key"] for a in s["attributes"]] == list(C.CATEGORIES)
    assert s["career"]["linked"] is False


async def test_state_carries_the_camp_and_it_grows_with_time_not_with_the_client(client, db_session, user, clock):
    s = await state(client, user)
    assert s["world"]["stage"]["id"] == "camp" and s["world"]["quests_done"] == 0
    assert [n["id"] for n in s["world"]["npcs"]] == ["poro"]
    assert [n["id"] for n in s["world"]["arriving"]] == ["liora"]

    # Liora arrives 24 h after the tracker was created: move its start back, not the client.
    await db_session.execute(update(HabitTracker).values(created_at=clock.now - timedelta(hours=25)))
    await db_session.commit()
    s = await state(client, user)
    assert [n["id"] for n in s["world"]["npcs"]] == ["poro", "liora"]
    assert s["world"]["days_since_start"] == 1 and s["world"]["arriving"] == []

    # The world follows real quest completions, and the state a completion returns includes it.
    key = (await board(client, user))["quests"][0]["key"]
    done = (await complete(client, user, key)).json()
    assert done["state"]["world"]["quests_done"] == 1


async def test_onboarding_validates_and_persists(client, user):
    # a hair style from the other gender's list is swapped for the first valid one
    sw = await client.put("/api/game/character", json={"gender": "female", "hair_style": "spiky"}, headers=auth(user))
    assert sw.status_code == 200 and sw.json()["character"]["hair_style"] == "long"
    assert (await client.put("/api/game/character", json={"gender": "robot"}, headers=auth(user))).status_code == 422

    assert (await client.put("/api/game/character", json={"hair_color": "#123456"}, headers=auth(user))).status_code == 422
    assert (await client.put("/api/game/character", json={"preferred_categories": ["nope"]}, headers=auth(user))).status_code == 422
    assert (await client.put("/api/game/character", json={"timezone": "Mars/Base"}, headers=auth(user))).status_code == 422

    res = await client.put("/api/game/character", headers=auth(user), json={
        "character_name": "Aria", "target_job": "Data Analyst", "gender": "male", "hair_style": "spiky",
        "hair_color": "#c93a3a", "skin_tone": "#8d5524", "preferred_categories": ["knowledge", "focus"]})
    assert res.status_code == 200
    c = res.json()
    assert c["onboarded"] is True and c["character"]["name"] == "Aria" and c["character"]["hair_style"] == "spiky"
    again = await state(client, user)  # persisted
    assert again["character"]["target_job"] == "Data Analyst" and again["character"]["preferred_categories"] == ["knowledge", "focus"]


async def test_timezone_change_is_rate_limited(client, user, clock):
    assert (await client.put("/api/game/character", json={"timezone": "Asia/Makassar"}, headers=auth(user))).status_code == 200
    assert (await client.put("/api/game/character", json={"timezone": "Asia/Jayapura"}, headers=auth(user))).status_code == 429
    clock.advance(8)
    assert (await client.put("/api/game/character", json={"timezone": "Asia/Jayapura"}, headers=auth(user))).status_code == 200


# ── quest board & completion ─────────────────────────────────────────────────
async def test_board_is_five_pool_quests_and_stable_across_reloads(client, user, clock):
    b1, b2 = await board(client, user), await board(client, user)
    assert b1["total"] == 5 and b1["done"] == 0
    assert [q["key"] for q in b1["quests"]] == [q["key"] for q in b2["quests"]]
    assert all(q["key"].startswith("pool:") and q["xp"] > 0 for q in b1["quests"])


async def test_evidence_is_mandatory_and_validated(client, user, clock):
    key = (await board(client, user))["quests"][0]["key"]
    for evidence in ("", "pendek", "aaaaaaaaaaaaaaaaaaaaaaaa", "ok ok ok", "x" * 700):
        res = await complete(client, user, key, evidence)
        assert res.status_code == 422, evidence
    assert (await client.post(f"/api/game/quests/{key}/complete", json={}, headers=auth(user))).status_code == 422
    assert (await board(client, user))["done"] == 0
    assert (await state(client, user))["progress"]["xp"] == 0


async def test_completion_pays_exactly_once_and_matches_server_maths(client, user, db_session, clock):
    key = (await board(client, user))["quests"][0]["key"]
    res = await complete(client, user, key)
    assert res.status_code == 200
    r = res.json()
    assert r["duplicate"] is False and r["xp"] > 0 and r["gold"] > 0 and r["boss_damage"] > 0
    s = r["state"]
    assert s["progress"]["xp"] == r["xp"] and s["progress"]["career_xp"] == r["career_xp"]
    assert s["progress"]["gold"] == r["gold"] + r["achievement_gold"]
    assert s["streak"]["current"] == 1 and s["streak"]["status"] == "active"

    again = (await complete(client, user, key, "Bukti kedua yang berbeda sama sekali dari yang pertama")).json()
    assert again["duplicate"] is True and again["xp"] == 0 and again["gold"] == 0
    s2 = await state(client, user)
    assert s2["progress"]["xp"] == r["xp"] and s2["progress"]["gold"] == s["progress"]["gold"]

    db_session.expire_all()
    rows = (await db_session.scalars(select(QuestCompletion))).all()
    assert len(rows) == 1 and rows[0].evidence == GOOD and rows[0].xp_awarded == r["xp"]
    ledger = (await db_session.scalars(select(RewardTransaction).where(RewardTransaction.kind == "quest"))).all()
    assert sorted(t.currency for t in ledger) == ["career_xp", "gold", "xp"]
    done = (await board(client, user))
    assert done["done"] == 1 and done["quests"][0]["completion"]["evidence"] == GOOD


async def test_concurrent_claims_pay_once(client, user, db_session, clock):
    key = (await board(client, user))["quests"][0]["key"]
    results = await asyncio.gather(*[complete(client, user, key, f"Percobaan nomor {i} dengan tulisan unik") for i in range(5)])
    bodies = [r.json() for r in results]
    assert [r.status_code for r in results] == [200] * 5
    assert sum(1 for b in bodies if not b["duplicate"]) == 1
    db_session.expire_all()
    assert (await db_session.scalar(select(func.count()).select_from(QuestCompletion))) == 1
    paid = next(b for b in bodies if not b["duplicate"])
    assert (await state(client, user))["progress"]["xp"] == paid["xp"]


async def test_unknown_and_unavailable_quests_are_404(client, user, clock):
    assert (await complete(client, user, "pool:does-not-exist")).status_code == 404
    assert (await complete(client, user, "hq:00000000-0000-0000-0000-000000000000")).status_code == 404
    assert (await complete(client, user, "career:abcdef")).status_code == 404


async def test_reusing_evidence_is_rejected(client, user, clock):
    q = (await board(client, user))["quests"]
    assert (await complete(client, user, q[0]["key"], "Menyelesaikan satu hal nyata hari ini")).status_code == 200
    again = await complete(client, user, q[1]["key"], "  menyelesaikan satu HAL nyata hari ini ")
    assert again.status_code == 422


async def test_level_up_and_skill_point_are_reported(client, user, db_session, clock):
    key = (await board(client, user))["quests"][0]["key"]
    await get_tracker(db_session)  # ensure row exists
    await set_tracker(db_session, xp=99, level=1)
    r = (await complete(client, user, key)).json()
    assert r["leveled_up"] is True and r["level"] == 2 and r["skill_point_gained"] is True
    assert r["state"]["progress"]["skill_points"] == 1


async def test_daily_reset_and_streak_across_days(client, user, clock):
    day1 = await board(client, user)
    assert (await complete(client, user, day1["quests"][0]["key"])).status_code == 200
    clock.advance(1)
    day2 = await board(client, user)
    assert day2["date"] != day1["date"] and day2["done"] == 0
    r = (await complete(client, user, day2["quests"][0]["key"], "Hari kedua saya menulis hal yang berbeda")).json()
    assert r["streak"]["current"] == 2 and r["state"]["streak"]["longest"] == 2
    # a second quest the same day does not advance the streak again
    r2 = (await complete(client, user, day2["quests"][1]["key"], "Quest kedua di hari yang sama lagi")).json()
    assert r2["streak"]["current"] == 2 and r2["streak"]["advanced"] is False


async def test_missed_day_breaks_streak_but_rest_day_and_shield_protect_it(client, user, db_session, clock):
    q = lambda b, i: b["quests"][i]["key"]  # noqa: E731
    assert (await complete(client, user, q(await board(client, user), 0), "Hari pertama saya belajar sesuatu")).status_code == 200

    # day 2: declare rest. day 3: back — streak continues thanks to the rest day
    clock.advance(1)
    assert (await client.post("/api/game/rest-day", headers=auth(user))).json()["streak"]["resting_today"] is True
    clock.advance(1)
    r = (await complete(client, user, q(await board(client, user), 0), "Hari ketiga setelah istirahat panjang")).json()
    assert r["streak"]["current"] == 2 and r["streak"]["shield_used"] == 0

    # day 4 skipped entirely, a shield covers it
    await set_tracker(db_session, streak_shields=1)
    clock.advance(2)
    r = (await complete(client, user, q(await board(client, user), 0), "Hari kelima dengan tameng terpakai")).json()
    assert r["streak"]["current"] == 3 and r["streak"]["shield_used"] == 1
    assert r["state"]["streak"]["shields"] == 0

    # now a 4-day silence with no cover → run restarts at 1, longest is kept
    clock.advance(5)
    s = await state(client, user)
    assert s["streak"]["status"] == "resting" and s["streak"]["current"] == 0 and s["streak"]["longest"] == 3
    r = (await complete(client, user, q(await board(client, user), 0), "Kembali setelah jeda yang cukup lama")).json()
    assert r["streak"]["current"] == 1 and r["state"]["streak"]["longest"] == 3


async def test_rest_day_limits(client, user, clock):
    assert (await client.post("/api/game/rest-day", headers=auth(user))).status_code == 200
    assert (await client.post("/api/game/rest-day", headers=auth(user))).status_code == 200  # idempotent same day
    clock.advance(1)
    assert (await client.post("/api/game/rest-day", headers=auth(user))).status_code == 409  # weekly allowance (1) used
    assert (await client.delete("/api/game/rest-day", headers=auth(user))).status_code == 200
    # cannot rest on a day you already completed a quest
    clock.advance(7)
    key = (await board(client, user))["quests"][0]["key"]
    await complete(client, user, key)
    assert (await client.post("/api/game/rest-day", headers=auth(user))).status_code == 409


async def test_seven_day_streak_earns_a_shield(client, user, clock):
    for i in range(7):
        b = await board(client, user)
        r = (await complete(client, user, b["quests"][0]["key"], f"Hari ke {i + 1} saya mencatat kemajuan nyata")).json()
        clock.advance(1)
    assert r["streak"]["current"] == 7 and r["streak"]["shield_earned"] is True
    assert r["state"]["streak"]["shields"] == 1


# ── custom habits ────────────────────────────────────────────────────────────
async def test_custom_habit_lifecycle_and_history_survives_archiving(client, user, clock):
    res = await client.post("/api/game/habits", headers=auth(user), json={
        "title": "Latihan SQL", "category": "knowledge", "difficulty": "hard", "minutes": 30, "recurrence": "daily"})
    assert res.status_code == 201
    key = res.json()["key"]
    expected_xp, _ = rewards.custom_quest_xp(30, "hard")
    q = next(q for q in (await board(client, user))["quests"] if q["key"] == key)
    assert q["category"] == "knowledge" and q["source"] == "custom"
    assert q["xp"] >= expected_xp  # attribute/modifier multipliers may only raise it

    r = (await complete(client, user, key, "Mengerjakan sepuluh soal SQL join dan agregasi")).json()
    assert r["duplicate"] is False
    habit_id = key.split(":")[1]
    assert (await client.patch(f"/api/game/habits/{habit_id}", json={"title": "Latihan SQL lanjut"}, headers=auth(user))).status_code == 200
    assert (await client.delete(f"/api/game/habits/{habit_id}", headers=auth(user))).status_code == 200

    assert key not in [q["key"] for q in (await board(client, user))["quests"]]
    hist = (await client.get("/api/game/quests/history", headers=auth(user))).json()["items"]
    assert hist[0]["title"] == "Latihan SQL" and hist[0]["evidence"].startswith("Mengerjakan")  # snapshot, not the edit


async def test_weekday_and_weekly_habits(client, user, clock):
    # clock: Wednesday (weekday 2)
    wd = (await client.post("/api/game/habits", headers=auth(user), json={
        "title": "Hanya hari Selasa", "recurrence": "weekdays", "weekdays": [1]})).json()["key"]
    wed = (await client.post("/api/game/habits", headers=auth(user), json={
        "title": "Hari Rabu dan Jumat", "recurrence": "weekdays", "weekdays": [2, 4]})).json()["key"]
    weekly = (await client.post("/api/game/habits", headers=auth(user), json={
        "title": "Tinjau mingguan", "recurrence": "weekly"})).json()["key"]
    keys = [q["key"] for q in (await board(client, user))["quests"]]
    assert wd not in keys and wed in keys and weekly in keys
    assert (await client.post("/api/game/habits", headers=auth(user),
                              json={"title": "Tanpa hari", "recurrence": "weekdays"})).status_code == 422

    assert (await complete(client, user, weekly, "Meninjau seluruh pencapaian minggu ini")).json()["duplicate"] is False
    clock.advance(1)  # Thursday, same ISO week → weekly habit already done
    q = {q["key"]: q for q in (await board(client, user))["quests"]}
    assert q[weekly]["completed"] is True and wed not in q
    clock.advance(4)  # next Monday → new week
    assert {q["key"]: q for q in (await board(client, user))["quests"]}[weekly]["completed"] is False


async def test_habit_limits_prevent_farming(client, user, clock):
    keys = []
    for i in range(C.MAX_ACTIVE_HABITS):
        res = await client.post("/api/game/habits", headers=auth(user), json={"title": f"Kebiasaan {i}", "minutes": 10})
        assert res.status_code == 201
        keys.append(res.json()["key"])
    assert (await client.post("/api/game/habits", headers=auth(user), json={"title": "Kebiasaan ekstra"})).status_code == 409
    codes = []
    for i, key in enumerate(keys):
        codes.append((await complete(client, user, key, f"Bukti unik nomor {i} untuk kebiasaan ini")).status_code)
    assert codes[:C.MAX_REWARDED_HABITS_PER_DAY] == [200] * C.MAX_REWARDED_HABITS_PER_DAY
    assert set(codes[C.MAX_REWARDED_HABITS_PER_DAY:]) == {429}


async def test_user_data_is_isolated(client, db_session, clock):
    a = await make_user(client, db_session, "a@example.com")
    b = await make_user(client, db_session, "b@example.com")
    key = (await client.post("/api/game/habits", headers=auth(a), json={"title": "Rahasia milik A"})).json()["key"]
    hid = key.split(":")[1]
    assert (await complete(client, a, key, "A mengerjakan hal rahasia miliknya sendiri")).status_code == 200

    assert (await complete(client, b, key, "B mencoba mengklaim milik A diam-diam")).status_code == 404
    assert (await client.patch(f"/api/game/habits/{hid}", json={"title": "diretas"}, headers=auth(b))).status_code == 404
    assert (await client.delete(f"/api/game/habits/{hid}", headers=auth(b))).status_code == 404
    assert (await client.get("/api/game/habits", headers=auth(b))).json()["habits"] == []
    assert (await client.get("/api/game/quests/history", headers=auth(b))).json()["items"] == []
    assert (await state(client, b))["progress"]["xp"] == 0 and (await state(client, a))["progress"]["xp"] > 0
    assert key not in [q["key"] for q in (await board(client, b))["quests"]]


# ── boss ─────────────────────────────────────────────────────────────────────
async def test_boss_takes_damage_from_quests_and_reward_is_paid_once(client, user, db_session, clock):
    boss0 = (await client.get("/api/game/boss", headers=auth(user))).json()
    assert boss0["hp"] == boss0["hp_max"] > 0 and boss0["boss"]["id"] in {b["id"] for b in C.BOSSES}
    assert boss0["week_key"] == bosses.week_key(clock.now.date())

    b = await board(client, user)
    r = (await complete(client, user, b["quests"][0]["key"])).json()
    assert r["boss"]["hit"] is True and r["boss"]["hp"] == boss0["hp_max"] - r["boss_damage"]

    # bring the boss to 1 HP and finish it with the next quest
    await db_session.execute(update(BossBattle).values(hp=1))
    await db_session.commit()
    gold_before = (await state(client, user))["progress"]["gold"]
    r2 = (await complete(client, user, b["quests"][1]["key"], "Menyelesaikan quest kedua untuk menumbangkan boss")).json()
    assert r2["boss"]["just_defeated"] is True and r2["boss"]["reward"]["gold"] > 0
    gold_after = (await state(client, user))["progress"]["gold"]
    assert gold_after - gold_before == r2["gold"] + r2["boss"]["reward"]["gold"] + r2["achievement_gold"]

    r3 = (await complete(client, user, b["quests"][2]["key"], "Quest ketiga setelah boss sudah tumbang")).json()
    assert r3["boss"]["just_defeated"] is False and r3["boss"]["reward"] is None
    db_session.expire_all()
    paid = (await db_session.scalars(select(RewardTransaction).where(RewardTransaction.kind == "boss", RewardTransaction.currency == "gold"))).all()
    assert len(paid) == 1
    final = (await client.get("/api/game/boss", headers=auth(user))).json()
    assert final["defeated"] is True and final["hp"] == 0 and final["reward"]["gold"] == paid[0].amount
    assert (await client.post("/api/game/boss/ultimate", headers=auth(user))).status_code == 409  # already beaten


async def test_boss_weakness_deals_extra_damage(client, user, clock):
    """Damage is exactly the documented formula; matching the boss's weakness is x1.8."""
    seen = {"weak": None, "other": None}
    for _ in range(21):
        boss = (await client.get("/api/game/boss", headers=auth(user))).json()
        weak = boss["boss"]["weak"]
        modifier = next(m for m in C.MODIFIERS if m["id"] == boss["modifier"]["id"])
        for q in (await board(client, user))["quests"]:
            slot = "weak" if q["category"] == weak else "other"
            if seen[slot] is not None or q["completed"]:
                continue
            r = (await complete(client, user, q["key"], f"Menyerang boss dengan quest {q['key']} hari {clock.now.date()}")).json()
            base_xp = C.QUEST_POOL_BY_ID[q["key"].split(":")[1]]["xp"]
            expected = bosses.boss_damage(base_xp, 10, q["category"], {"weak": weak}, False, modifier, 1.0, r["crit"])
            assert r["boss_damage"] == expected, (q["key"], weak)
            seen[slot] = (r["boss_damage"], base_xp, r["crit"])
        if all(seen.values()):
            break
        clock.advance(1)
    assert all(seen.values()), "never saw both a weakness and a non-weakness quest in 3 weeks"


async def test_boss_rotates_weekly_and_keeps_history(client, user, clock):
    first = (await client.get("/api/game/boss", headers=auth(user))).json()
    clock.advance(7)
    second = (await client.get("/api/game/boss", headers=auth(user))).json()
    assert second["week_key"] != first["week_key"] and second["boss"]["id"] != first["boss"]["id"]
    hist = (await client.get("/api/game/boss/history", headers=auth(user))).json()["items"]
    assert [h["week_key"] for h in hist] == [second["week_key"], first["week_key"]]


async def test_ultimate_once_per_day(client, user, clock):
    r = await client.post("/api/game/boss/ultimate", headers=auth(user))
    assert r.status_code == 200 and r.json()["hit"] is True
    assert (await client.post("/api/game/boss/ultimate", headers=auth(user))).status_code == 409
    clock.advance(1)
    boss = (await client.get("/api/game/boss", headers=auth(user))).json()
    if boss["hp"] > 0:
        assert boss["ultimate"]["available"] is True


# ── skills ───────────────────────────────────────────────────────────────────
async def test_skill_unlock_rules(client, user, db_session):
    await state(client, user)
    h = auth(user)
    assert (await client.post("/api/game/skills/technical-1/unlock", headers=h)).status_code == 409  # no SP yet
    await set_tracker(db_session, xp=rewards.cumulative_xp(4), level=4)  # 3 SP
    assert (await client.get("/api/game/skills", headers=h)).json()["skill_points"] == 3
    assert (await client.post("/api/game/skills/technical-2/unlock", headers=h)).status_code == 409  # prerequisite
    assert (await client.post("/api/game/skills/nope-1/unlock", headers=h)).status_code == 404
    ok = await client.post("/api/game/skills/technical-1/unlock", headers=h)
    assert ok.status_code == 200
    assert ok.json()["state"]["progress"]["skill_points"] == 2
    attrs = {a["key"]: a["value"] for a in ok.json()["state"]["attributes"]}
    assert attrs["knowledge"] == 2  # tier-1 gain
    assert (await client.post("/api/game/skills/technical-1/unlock", headers=h)).status_code == 409  # already
    tier2 = await client.post("/api/game/skills/technical-2/unlock", headers=h)
    assert tier2.status_code == 200 and tier2.json()["state"]["progress"]["skill_points"] == 0
    assert (await client.post("/api/game/skills/technical-3/unlock", headers=h)).status_code == 409  # needs 3 SP
    tree = (await client.get("/api/game/skills", headers=h)).json()
    nodes = {n["id"]: n["state"] for br in tree["branches"] for n in br["nodes"]}
    assert nodes["technical-1"] == "have" and nodes["technical-3"] == "wait" and nodes["leadership-2"] == "locked"


# ── shop / inventory / forge ─────────────────────────────────────────────────
async def test_shop_enforces_gold_and_ownership(client, user, db_session):
    h = auth(user)
    await state(client, user)
    poor = await client.post("/api/game/shop/w-latihan/buy", headers=h)
    assert poor.status_code == 400 and (await state(client, user))["progress"]["gold"] == 0
    assert (await client.post("/api/game/shop/not-an-item/buy", headers=h)).status_code == 404

    await set_tracker(db_session, gold=1000)
    bought = (await client.post("/api/game/shop/w-latihan/buy", headers=h)).json()
    assert bought["state"]["progress"]["gold"] == 880 and bought["state"]["equipped"]["weapon"] == "w-latihan"
    assert (await client.post("/api/game/shop/w-latihan/buy", headers=h)).status_code == 409
    assert (await state(client, user))["progress"]["gold"] == 880

    await client.post("/api/game/shop/w-belati/buy", headers=h)
    inv = (await client.get("/api/game/inventory", headers=h)).json()
    assert {i["id"] for i in inv["items"]} == {"w-latihan", "w-belati"}
    assert next(i for i in inv["items"] if i["id"] == "w-belati")["equipped"] is False  # slot was taken
    eq = (await client.post("/api/game/inventory/w-belati/equip", headers=h)).json()
    assert eq["state"]["equipped"]["weapon"] == "w-belati"
    assert (await client.post("/api/game/inventory/w-tombak/equip", headers=h)).status_code == 404  # not owned
    assert (await client.post("/api/game/inventory/w-belati/unequip", headers=h)).json()["state"]["equipped"] == {}

    hist = (await client.get("/api/game/purchases", headers=h)).json()["items"]
    assert [p["item_id"] for p in hist] == ["w-belati", "w-latihan"] and hist[1]["gold"] == 120


async def test_forge_costs_gold_and_raises_attack(client, user, db_session):
    h = auth(user)
    await state(client, user)
    await set_tracker(db_session, gold=5000)
    await client.post("/api/game/shop/w-latihan/buy", headers=h)
    atk0 = (await state(client, user))["stats"]["atk"]
    assert (await client.post("/api/game/inventory/c-leather/forge", headers=h)).status_code == 404
    f = (await client.post("/api/game/inventory/w-latihan/forge", headers=h)).json()
    assert f["forge_level"] == 1 and f["cost"] == C.forge_cost(0) == 250
    assert f["state"]["stats"]["atk"] == atk0 + 1
    assert f["state"]["progress"]["gold"] == 5000 - 120 - 250
    await set_tracker(db_session, gold=0)
    assert (await client.post("/api/game/inventory/w-latihan/forge", headers=h)).status_code == 400
    assert (await client.post("/api/game/inventory/pet-fox/forge", headers=h)).status_code in (404, 409)


async def test_streak_shield_purchase_respects_cap(client, user, db_session):
    h = auth(user)
    await state(client, user)
    await set_tracker(db_session, gold=10_000)
    for _ in range(3):
        assert (await client.post(f"/api/game/shop/{C.SHIELD_ITEM_ID}/buy", headers=h)).status_code == 200
    assert (await client.post(f"/api/game/shop/{C.SHIELD_ITEM_ID}/buy", headers=h)).status_code == 409
    s = await state(client, user)
    assert s["streak"]["shields"] == 3 and s["progress"]["gold"] == 10_000 - 900
    await client.post("/api/game/shop/b-plate/buy", headers=h)  # guard 2
    await client.post("/api/game/shop/h-barbuta/buy", headers=h)  # guard 3 → total 5 → floor(5/6)=0
    await client.post("/api/game/shop/c-dragon/buy", headers=h)  # guard 5 → total 10 → +1 cap
    assert (await state(client, user))["streak"]["shield_cap"] == 4


# ── companion ────────────────────────────────────────────────────────────────
async def test_companion_is_supportive_and_reacts_to_activity(client, user, db_session, clock):
    h = auth(user)
    await state(client, user)
    assert (await client.get("/api/game/companion", headers=h)).json()["has_companion"] is False
    assert (await client.post("/api/game/companion/interact", headers=h)).status_code == 409
    await set_tracker(db_session, gold=2000)
    await client.post("/api/game/shop/pet-fox/buy", headers=h)
    c = (await client.get("/api/game/companion", headers=h)).json()
    assert c["has_companion"] and c["mood"]["id"] == "resting"  # nothing done yet: resting, never "sad"
    assert not any(w in c["line"].lower() for w in ("sedih", "kecewa", "marah"))
    for i in range(3):
        b = await board(client, user)
        await complete(client, user, b["quests"][i]["key"], f"Mencatat kemajuan nyata nomor {i} dengan kalimat panjang yang jelas")
    c2 = (await client.get("/api/game/companion", headers=h)).json()
    assert c2["score"] > c["score"] and c2["mood"]["id"] in ("calm", "joyful")
    gold = (await state(client, user))["progress"]["gold"]
    i1 = await client.post("/api/game/companion/interact", headers=h)
    assert i1.status_code == 200 and (await state(client, user))["progress"]["gold"] == gold + C.COMPANION_INTERACT_GOLD
    assert (await client.post("/api/game/companion/interact", headers=h)).status_code == 409


# ── journal / timeline / calendar ────────────────────────────────────────────
async def test_journal_crud_and_validation(client, user, clock):
    h = auth(user)
    assert (await client.get("/api/game/journal/2026-11-04", headers=h)).json()["entry"] is None
    put = await client.put("/api/game/journal/2026-11-04", json={"body": "Hari yang produktif.", "mood": 4}, headers=h)
    assert put.status_code == 200 and put.json()["entry"]["mood"] == 4
    await client.put("/api/game/journal/2026-11-04", json={"body": "Direvisi.", "mood": 5}, headers=h)  # upsert
    items = (await client.get("/api/game/journal", headers=h)).json()["items"]
    assert len(items) == 1 and items[0]["body"] == "Direvisi."
    assert (await client.put("/api/game/journal/2026-11-05", json={"body": "masa depan"}, headers=h)).status_code == 422
    assert (await client.put("/api/game/journal/2026-11-04", json={"body": "x", "mood": 9}, headers=h)).status_code == 422
    assert (await client.put("/api/game/journal/2024-01-01", json={"body": "terlalu lama"}, headers=h)).status_code == 422
    assert (await client.delete("/api/game/journal/2026-11-04", headers=h)).status_code == 200
    assert (await client.delete("/api/game/journal/2026-11-04", headers=h)).status_code == 404


async def test_timeline_merges_quests_journal_and_achievements(client, user, clock):
    h = auth(user)
    b = await board(client, user)
    await complete(client, user, b["quests"][0]["key"])
    await client.put("/api/game/journal/2026-11-04", json={"body": "Catatan hari ini"}, headers=h)
    items = (await client.get("/api/game/timeline", headers=h)).json()["items"]
    assert {i["type"] for i in items} >= {"quest", "journal", "achievement"}
    assert items == sorted(items, key=lambda i: i["at"], reverse=True)


async def test_calendar_events_and_activity_indicators(client, db_session, clock):
    a = await make_user(client, db_session, "cal@example.com")
    other = await make_user(client, db_session, "cal2@example.com")
    h = auth(a)
    ev = await client.post("/api/game/calendar/events", headers=h, json={
        "title": "Interview Gojek", "kind": "interview", "date": "2026-11-10", "start_time": "09:00", "end_time": "10:00"})
    assert ev.status_code == 201
    eid = ev.json()["event"]["id"]
    assert (await client.post("/api/game/calendar/events", headers=h, json={
        "title": "bad", "date": "2026-11-10", "start_time": "10:00", "end_time": "09:00"})).status_code == 422
    assert (await client.post("/api/game/calendar/events", headers=h, json={"title": "x", "kind": "bogus", "date": "2026-11-10"})).status_code == 422

    await complete(client, a, (await board(client, a))["quests"][0]["key"])
    await client.put("/api/game/journal/2026-11-04", json={"body": "jurnal"}, headers=h)
    m = (await client.get("/api/game/calendar?year=2026&month=11", headers=h)).json()
    assert [e["title"] for e in m["events"]] == ["Interview Gojek"]
    assert m["days"]["2026-11-04"] == {"quests": 1, "journal": True, "rest": False}
    assert m["days"]["2026-11-05"]["quests"] == 0

    t = (await client.post(f"/api/game/calendar/events/{eid}/toggle", headers=h)).json()["event"]
    assert t["done"] is True
    upd = (await client.patch(f"/api/game/calendar/events/{eid}", json={"title": "Interview final"}, headers=h)).json()["event"]
    assert upd["title"] == "Interview final" and upd["done"] is True
    ag = (await client.get("/api/game/calendar/agenda/2026-11-04", headers=h)).json()
    assert len(ag["quests"]) == 1 and ag["journal"]["body"] == "jurnal"

    assert (await client.get("/api/game/calendar?year=2026&month=11", headers=auth(other))).json()["events"] == []
    assert (await client.delete(f"/api/game/calendar/events/{eid}", headers=auth(other))).status_code == 404
    assert (await client.delete(f"/api/game/calendar/events/{eid}", headers=h)).status_code == 200


# ── job hunt ─────────────────────────────────────────────────────────────────
async def test_job_pipeline_rewards_are_one_shot_and_capped(client, user, clock):
    h = auth(user)
    r = await client.post("/api/game/jobs", headers=h, json={"company": "Gojek", "role": "Backend Engineer", "jd_url": "https://example.com/jd"})
    assert r.status_code == 201 and r.json()["state"]["progress"]["xp"] == C.JOB_REWARDS["applied"]
    jid = r.json()["job"]["id"]
    assert (await client.post("/api/game/jobs", headers=h, json={"company": "X", "role": "Y", "jd_url": "javascript:alert(1)"})).status_code == 422

    up = (await client.patch(f"/api/game/jobs/{jid}", json={"status": "interview"}, headers=h)).json()
    assert up["state"]["progress"]["xp"] == C.JOB_REWARDS["applied"] + C.JOB_REWARDS["interview"]
    back = (await client.patch(f"/api/game/jobs/{jid}", json={"status": "applied"}, headers=h)).json()
    again = (await client.patch(f"/api/game/jobs/{jid}", json={"status": "interview"}, headers=h)).json()
    assert again["state"]["progress"]["xp"] == back["state"]["progress"]["xp"]  # no second payout for the same stage
    assert [x["status"] for x in again["job"]["history"]] == ["applied", "interview", "applied", "interview"]
    assert (await client.patch(f"/api/game/jobs/{jid}", json={"status": "teleported"}, headers=h)).status_code == 422

    # shared daily payout cap (3): one already used for "applied" + "interview" → one more reward only
    xp_before = (await state(client, user))["progress"]["xp"]
    for i in range(4):
        await client.post("/api/game/jobs", headers=h, json={"company": f"C{i}", "role": "R"})
    gained = (await state(client, user))["progress"]["xp"] - xp_before
    assert gained == C.JOB_REWARDS["applied"]
    listing = (await client.get("/api/game/jobs", headers=h)).json()
    assert len(listing["jobs"]) == 5 and listing["counts"]["interview"] == 1
    assert (await client.delete(f"/api/game/jobs/{jid}", headers=h)).status_code == 200


async def test_stale_applications_are_flagged_and_jobs_are_private(client, db_session, clock):
    a = await make_user(client, db_session, "j1@example.com")
    b = await make_user(client, db_session, "j2@example.com")
    r = await client.post("/api/game/jobs", headers=auth(a), json={"company": "Lama", "role": "QA", "applied_on": "2026-10-20"})
    assert r.json()["job"]["needs_follow_up"] is True
    jid = r.json()["job"]["id"]
    assert (await client.get("/api/game/jobs", headers=auth(b))).json()["jobs"] == []
    assert (await client.patch(f"/api/game/jobs/{jid}", json={"status": "offer"}, headers=auth(b))).status_code == 404
    assert (await client.delete(f"/api/game/jobs/{jid}", headers=auth(b))).status_code == 404


# ── analytics ────────────────────────────────────────────────────────────────
async def test_analytics_only_reports_stored_records(client, user, clock):
    h = auth(user)
    empty = (await client.get("/api/game/analytics?range=week", headers=h)).json()
    assert empty["has_data"] is False and empty["totals"]["quests"] == 0 and len(empty["series"]) == 7
    assert all(d["quests"] == 0 and d["xp"] == 0 for d in empty["series"])

    b = await board(client, user)
    total_xp = 0
    for i in range(2):
        total_xp += (await complete(client, user, b["quests"][i]["key"], f"Bukti analitik nomor {i} yang unik dan jelas")).json()["xp"]
    clock.advance(1)
    b2 = await board(client, user)
    total_xp += (await complete(client, user, b2["quests"][0]["key"], "Bukti analitik hari berikutnya yang berbeda")).json()["xp"]

    rep = (await client.get("/api/game/analytics?range=week", headers=h)).json()
    assert rep["has_data"] and rep["totals"]["quests"] == 3 and rep["totals"]["xp"] == total_xp
    assert rep["totals"]["active_days"] == 2
    assert [d["quests"] for d in rep["series"]][-2:] == [2, 1] and rep["series"][-1]["cumulative_xp"] == total_xp
    assert sum(c["count"] for c in rep["categories"]) == 3
    assert rep["totals"]["target_adherence"] == round((min(1, 2 / 3) + min(1, 1 / 3)) / 7, 3)
    month = (await client.get("/api/game/analytics?range=month", headers=h)).json()
    assert month["days"] == 30 and month["totals"]["quests"] == 3
    clock.advance(20)  # earlier activity now falls into the previous window
    later = (await client.get("/api/game/analytics?range=week", headers=h)).json()
    assert later["totals"]["quests"] == 0 and later["has_data"] is False
    assert (await client.get("/api/game/analytics?range=year", headers=h)).status_code == 422


async def test_achievements_unlock_once_with_gold_bonus(client, user, clock):
    b = await board(client, user)
    r = (await complete(client, user, b["quests"][0]["key"])).json()
    assert "first-quest" in [a["id"] for a in r["achievements"]]
    gold = r["state"]["progress"]["gold"]
    assert gold == r["gold"] + C.ACHIEVEMENT_GOLD * len(r["achievements"]) and r["achievement_gold"] >= C.ACHIEVEMENT_GOLD
    r2 = (await complete(client, user, b["quests"][1]["key"], "Quest lain untuk memastikan tidak ada hadiah ganda")).json()
    assert "first-quest" not in [a["id"] for a in r2["achievements"]]
    ach = (await client.get("/api/game/achievements", headers=auth(user))).json()["items"]
    assert next(a for a in ach if a["id"] == "first-quest")["unlocked"] is True
    assert next(a for a in ach if a["id"] == "quests-50")["progress"] == 2


# ── career personalisation ───────────────────────────────────────────────────
async def _blueprint(db_session, email, status="completed", report_data=None):
    sub = Submission(nickname="Hero", email=email, mbti_type="INTJ", hd_type="Generator", hd_authority="Sacral",
                     hd_profile="1/3", current_occupation="x", burnout_triggers="y", success_vision="z", status=status)
    db_session.add(sub)
    await db_session.flush()
    db_session.add(Report(submission_id=sub.id, character_title="The Architect", ai_model_used="test", ai_prompt_version="v1",
                          report_data=report_data or {"career_recommendations": [{
                              "career_name": "Backend Engineer", "why_it_fits": "...", "required_skills": ["Python programming", "Public speaking"],
                              "first_action": "Build a small REST API this week.", "estimated_income_range": "-", "future_growth_potential": "-"}],
                              "action_plan": ["Pelajari dasar indexing database", "Hubungi satu engineer senior"]}))
    await db_session.commit()


async def test_career_quests_and_recommendations_use_the_real_blueprint(client, db_session, clock):
    email = "linked@example.com"
    token = await make_user(client, db_session, email)
    assert (await state(client, token))["career"]["linked"] is False
    assert not any(q["source"] == "career" for q in (await board(client, token))["quests"])

    await _blueprint(db_session, email)
    s = await state(client, token)
    assert s["career"]["linked"] is True and s["career"]["character_title"] == "The Architect"
    assert s["career"]["mbti_type"] == "INTJ" and s["career"]["careers"][0]["name"] == "Backend Engineer"
    assert {r["branch"] for r in s["career"]["recommended_branches"]} >= {"technical", "communication"}

    quests_ = (await board(client, token))["quests"]
    career_q = [q for q in quests_ if q["source"] == "career"]
    assert len(career_q) == C.DAILY_CAREER_QUESTS and len(quests_) == 5 + C.DAILY_CAREER_QUESTS
    r = await complete(client, token, career_q[0]["key"], "Mengerjakan langkah dari Blueprint saya hari ini")
    assert r.status_code == 200 and r.json()["duplicate"] is False
    skills = (await client.get("/api/game/skills", headers=auth(token))).json()
    assert next(b for b in skills["branches"] if b["id"] == "technical")["recommended"] is True

    # a failed / pending submission must not leak into the game
    other = await make_user(client, db_session, "pending@example.com")
    await _blueprint(db_session, "pending@example.com", status="processing")
    assert (await state(client, other))["career"]["linked"] is False


def _v3_report_data() -> dict:
    """What the AI pipeline stores today: built through AIOutput, so this cannot drift from the real shape."""
    text = "Teks laporan yang cukup panjang untuk lolos validasi skema."

    def arena(name, skills, first_action, best):
        return {"career_name": name, "why_it_fits": text, "existing_skills": ["Excel", "Menulis"],
                "skills_to_develop": skills, "first_action": first_action, "is_best_fit": best}

    return AIOutput(
        character_title="The Builder", character_tagline=text, character_domain=text, system_message=text,
        conflict_mechanism=text, conflict_result=text, profile_intro=text, profile_synthesis=text,
        profile_lines=[{"line_name": "LINE 1", "title": "T", "body": text}] * 2,
        blind_spots=[{"name": "DEBUFF", "mechanism": text, "scenario": text}] * 3,
        career_arenas=[
            arena("Technical Writer", ["Storytelling", "Riset pengguna"], "Tulis satu panduan singkat minggu ini.", False),
            arena("Backend Engineer", ["Python programming", "Public speaking"], "Build a small REST API this week.", True),
        ],
        decision_intro=text, decision_question=text, decision_yes_signal=text, decision_no_signal=text,
        decision_trap_name="TRAP", decision_trap_body=text,
        daily_quests=[
            {"name": "PETAKAN SATU ALUR", "description": "Gambar alur data satu aplikasi yang kamu pakai.", "time_estimate": "20 MENIT"},
            {"name": "TANYA SATU ENGINEER", "description": "Hubungi satu engineer dan ajukan satu pertanyaan.", "time_estimate": "15 MINUTES"},
            {"name": "BACA SATU DOKUMEN", "description": "Pelajari satu halaman dokumentasi resmi.", "time_estimate": "secukupnya"},
        ],
        closing_statement=text,
    ).to_report_data()


async def test_career_quests_work_with_the_current_report_shape(client, db_session, clock):
    email = "v3@example.com"
    token = await make_user(client, db_session, email)
    await _blueprint(db_session, email, report_data=_v3_report_data())

    s = await state(client, token)
    assert s["career"]["linked"] is True
    # the best-fit arena leads; skills are the ones still to develop, not the ones already held
    assert [c["name"] for c in s["career"]["careers"]] == ["Backend Engineer", "Technical Writer"]
    assert s["career"]["careers"][0]["skills"] == ["Python programming", "Public speaking"]
    assert {r["branch"] for r in s["career"]["recommended_branches"]} >= {"technical", "communication"}

    specs = career.quest_specs(await career.load_profile(db_session, email))
    by_title = {q.title: q for q in specs}
    assert by_title["Quest Blueprint: PETAKAN SATU ALUR"].minutes == 20
    assert by_title["Quest Blueprint: TANYA SATU ENGINEER"].category == "social"
    assert by_title["Quest Blueprint: BACA SATU DOKUMEN"].minutes == 25  # no number given
    assert by_title["Langkah pertama: Backend Engineer"].description == "Build a small REST API this week."

    career_q = [q for q in (await board(client, token))["quests"] if q["source"] == "career"]
    assert len(career_q) == C.DAILY_CAREER_QUESTS
    r = await complete(client, token, career_q[0]["key"], "Mengerjakan langkah dari Blueprint saya hari ini")
    assert r.status_code == 200 and r.json()["duplicate"] is False


# ── AI plan fallback / persistence ───────────────────────────────────────────
async def test_generate_plan_falls_back_without_ai_and_stays_playable(client, user, clock):
    h = auth(user)
    res = await client.post("/api/game/quests/generate", headers=h, json={
        "reading": "Hari ini saya membaca tentang dasar-dasar analisis data dan visualisasi.", "goal": "Data Analyst"})
    assert res.status_code == 200
    body = res.json()
    assert body["source"] == "example" and body["count"] == 3
    plan = [q for q in body["board"]["quests"] if q["source"] == "plan"]
    assert len(plan) == 3
    assert (await complete(client, user, plan[0]["key"], "Menulis satu langkah kecil menuju tujuan saya")).json()["duplicate"] is False
    assert (await state(client, user))["character"]["target_job"] == "Data Analyst"
    again = (await client.post("/api/game/quests/generate", headers=h, json={
        "reading": "Bacaan baru yang cukup panjang untuk memenuhi batas minimum.", "goal": "Data Analyst"})).json()
    assert len([q for q in again["board"]["quests"] if q["source"] == "plan"]) == 3  # old ones archived, not duplicated
    assert (await client.post("/api/game/quests/generate", headers=h, json={"reading": "pendek", "goal": "x"})).status_code == 422


async def test_progress_survives_logout_and_login(client, user, clock):
    key = (await board(client, user))["quests"][0]["key"]
    r = (await complete(client, user, key)).json()
    await client.put("/api/game/character", json={"character_name": "Persisten", "target_job": "Data Analyst"}, headers=auth(user))
    relog = (await client.post("/api/auth/login", json={"email": "hero@example.com", "password": "hunter22pw"})).json()["access_token"]
    s = await state(client, relog)
    assert s["progress"]["xp"] == r["xp"] and s["character"]["name"] == "Persisten" and s["streak"]["current"] == 1
    assert (await board(client, relog))["done"] == 1
