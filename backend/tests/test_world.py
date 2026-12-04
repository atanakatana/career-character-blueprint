"""Camp / world stage derivation: pure maths, no database."""
from datetime import datetime, timedelta, timezone

from app.game import content as C
from app.game import world

T0 = datetime(2026, 12, 1, 8, 0, tzinfo=timezone.utc)

# A synthetic ladder, so the both-gates and in-order rules are covered even
# while the real content only defines the first stage.
LADDER = (
    {"index": 0, "id": "a", "name": "A", "scene": "camp", "min_days": 0, "min_quests": 0},
    {"index": 1, "id": "b", "name": "B", "scene": "camp", "min_days": 7, "min_quests": 10},
    {"index": 2, "id": "c", "name": "C", "scene": "camp", "min_days": 14, "min_quests": 20},
)


def test_days_between_counts_whole_24h_periods():
    assert world.days_between(T0, T0) == 0
    assert world.days_between(T0, T0 + timedelta(hours=23, minutes=59)) == 0
    assert world.days_between(T0, T0 + timedelta(hours=24)) == 1
    assert world.days_between(T0, T0 - timedelta(days=3)) == 0  # clock skew never goes negative


def test_a_stage_needs_both_time_and_quests():
    assert world.stage_index(0, 0, LADDER) == 0
    assert world.stage_index(30, 5, LADDER) == 0    # plenty of time, too few quests
    assert world.stage_index(2, 99, LADDER) == 0    # plenty of quests, too early
    assert world.stage_index(7, 10, LADDER) == 1
    assert world.stage_index(14, 20, LADDER) == 2


def test_stages_open_in_order():
    # Meets stage 2's gates but not stage 1's: must stay put.
    ladder = (LADDER[0], dict(LADDER[1], min_days=30), dict(LADDER[2], min_days=1, min_quests=0))
    assert world.stage_index(5, 50, ladder) == 0


def test_stage_never_regresses_as_either_input_grows():
    for fixed in range(0, 40, 3):
        by_days = [world.stage_index(d, fixed, LADDER) for d in range(40)]
        by_quests = [world.stage_index(fixed, q, LADDER) for q in range(40)]
        assert by_days == sorted(by_days)
        assert by_quests == sorted(by_quests)


def test_first_stage_content_has_no_gates():
    assert C.WORLD_STAGES[0]["index"] == 0
    assert C.WORLD_STAGES[0]["min_days"] == 0 and C.WORLD_STAGES[0]["min_quests"] == 0


def test_poro_is_there_on_day_zero_and_liora_arrives_after_24_hours():
    day0 = world.build_world(T0, T0 + timedelta(hours=1), quests=0)
    assert [n["id"] for n in day0["npcs"]] == ["poro"]
    assert [n["id"] for n in day0["arriving"]] == ["liora"]
    assert day0["arriving"][0]["hours_left"] == 23

    later = world.build_world(T0, T0 + timedelta(hours=24), quests=0)
    assert [n["id"] for n in later["npcs"]] == ["poro", "liora"]
    assert later["arriving"] == []


def test_present_npcs_do_not_leak_their_gates_but_keep_what_the_ui_needs():
    w = world.build_world(T0, T0 + timedelta(days=2), quests=3)
    liora = next(n for n in w["npcs"] if n["id"] == "liora")
    assert "min_days" not in liora and "min_quests" not in liora
    assert liora["look"]["equipped"] == {"armor": "c-leather"}
    assert 0 <= liora["x"] <= 100 and 0 <= liora["y"] <= 100
    assert liora["action"]["href"].startswith("/dashboard/tracker")


def test_build_world_reports_progress_and_the_next_stage():
    w = world.build_world(T0, T0 + timedelta(days=3), quests=4, stages=LADDER, npcs=())
    assert w["stage"]["index"] == 0
    assert w["days_since_start"] == 3 and w["quests_done"] == 4
    assert w["next_stage"] == {"name": "B", "days_left": 4, "quests_left": 6}

    top = world.build_world(T0, T0 + timedelta(days=20), quests=25, stages=LADDER, npcs=())
    assert top["stage"]["index"] == 2 and top["next_stage"] is None


def test_the_real_content_has_one_stage_and_so_no_next_stage():
    w = world.build_world(T0, T0, quests=0)
    assert w["stage"]["id"] == "camp" and w["next_stage"] is None
