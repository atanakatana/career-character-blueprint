"""Unit tests for the pure reward / progression / boss maths (no database)."""
from datetime import date, timedelta

import pytest

from app.game import bosses, career, quests, rewards
from app.game import content as C
from app.game.rewards import QuestSpec


# ── levels ───────────────────────────────────────────────────────────────────
def test_level_curve_is_progressive_and_consistent():
    assert rewards.xp_for_level(1) == 100
    assert rewards.xp_for_level(2) == 160
    assert rewards.cumulative_xp(1) == 0
    assert rewards.cumulative_xp(2) == 100
    assert rewards.cumulative_xp(3) == 260
    for lv in range(1, 40):
        assert rewards.cumulative_xp(lv + 1) - rewards.cumulative_xp(lv) == rewards.xp_for_level(lv)
        assert rewards.level_from_xp(rewards.cumulative_xp(lv)) == lv
        assert rewards.level_from_xp(rewards.cumulative_xp(lv + 1) - 1) == lv


def test_level_progress():
    assert rewards.level_progress(0) == (1, 0, 100)
    assert rewards.level_progress(99) == (1, 99, 100)
    assert rewards.level_progress(100) == (2, 0, 160)
    assert rewards.level_progress(300) == (3, 40, 220)


def test_ranks():
    assert rewards.rank_of(0)["rank"] == "Junior"
    assert rewards.rank_of(1400)["rank"] == "Associate"
    assert rewards.rank_of(1399)["rank"] == "Junior"
    assert rewards.rank_of(10**9)["next_rank"] is None


# ── quest rewards ────────────────────────────────────────────────────────────
def _spec(**kw):
    base = dict(key="pool:x", title="t", description="d", category="focus", difficulty="normal", minutes=25,
                base_xp=40, base_gold=18, source="pool")
    base.update(kw)
    return QuestSpec(**base)


NEUTRAL = {"xp": 1, "gold": 1, "dmg": 1, "hp": 1, "crit": 1}


def test_reward_with_no_attributes_equals_base():
    r = rewards.compute_quest_reward(_spec(), {}, NEUTRAL, crit=False)
    assert (r.xp, r.gold, r.career_xp, r.crit) == (40, 18, 24, False)


def test_attribute_and_modifier_effects_apply():
    attrs = {"knowledge": 50, "social": 25}  # +20% xp, +10% gold
    r = rewards.compute_quest_reward(_spec(), attrs, {**NEUTRAL, "xp": 1.5, "gold": 0.5}, crit=False)
    assert r.xp == round(40 * 1.2 * 1.5)
    assert r.gold == round(18 * 1.1 * 0.5)


def test_category_modifier_only_hits_its_category():
    mod = {**NEUTRAL, "cat_xp": {"focus": 1.5}}
    assert rewards.compute_quest_reward(_spec(category="focus"), {}, mod, False).xp == 60
    assert rewards.compute_quest_reward(_spec(category="social"), {}, mod, False).xp == 40


def test_crit_doubles_and_is_deterministic():
    r = rewards.compute_quest_reward(_spec(), {}, NEUTRAL, crit=True)
    assert (r.xp, r.gold) == (80, 36)
    seed = "tracker|pool:x|2026-11-04"
    assert rewards.crit_roll(seed, 0.5) == rewards.crit_roll(seed, 0.5)  # replaying can't re-roll
    assert rewards.crit_roll(seed, 0.0) is False
    assert rewards.crit_roll(seed, 1.0) is True


def test_crit_rate_is_close_to_configured_chance():
    hits = sum(rewards.crit_roll(f"t|k{i}|d", 0.12) for i in range(4000))
    assert 0.09 < hits / 4000 < 0.15


def test_attribute_values_are_capped():
    assert rewards.attribute_effects({"knowledge": 10_000})["xp_mult"] == pytest.approx(1.4)


def test_custom_quest_xp_curve_is_sublinear_and_capped():
    xp25, _ = rewards.custom_quest_xp(25, "normal")
    xp100, _ = rewards.custom_quest_xp(100, "normal")
    assert xp25 == round(6.5 * 5)
    assert xp100 < xp25 * 4  # 4x the claimed time must not pay 4x
    assert rewards.custom_quest_xp(240, "epic")[0] == 75
    assert rewards.custom_quest_xp(1, "easy")[0] == 10
    assert rewards.custom_quest_xp(30, "hard")[0] > rewards.custom_quest_xp(30, "easy")[0]


def test_shield_cap_and_rest_allowance_scale_with_attributes():
    assert rewards.shield_cap({}, 0) == 3
    assert rewards.shield_cap({"discipline": 80}, 12) == 3 + 2 + 2
    assert rewards.rest_allowance({}) == 1
    assert rewards.rest_allowance({"wellbeing": 100}) == 3


def test_modifier_is_stable_per_week_and_covers_catalogue():
    assert rewards.modifier_for_week("2026-W45") == rewards.modifier_for_week("2026-W45")
    seen = {rewards.modifier_for_week(f"2026-W{w:02d}")["id"] for w in range(1, 53)}
    assert len(seen) >= 6


# ── streaks ──────────────────────────────────────────────────────────────────
D = date(2026, 11, 10)


def test_streak_first_completion_and_same_day():
    assert rewards.update_streak(None, D, 0, 0, set()).streak == 1
    assert rewards.update_streak(D, D, 4, 0, set()).streak == 4


def test_streak_consecutive_day():
    assert rewards.update_streak(D - timedelta(days=1), D, 4, 0, set()).streak == 5


def test_streak_rest_day_bridges_for_free():
    r = rewards.update_streak(D - timedelta(days=2), D, 4, 0, {D - timedelta(days=1)})
    assert (r.streak, r.shields_used, r.broke) == (5, 0, False)


def test_streak_shield_bridges_one_missed_day():
    r = rewards.update_streak(D - timedelta(days=2), D, 4, 2, set())
    assert (r.streak, r.shields, r.shields_used) == (5, 1, 1)


def test_streak_two_missed_days_need_two_shields():
    r = rewards.update_streak(D - timedelta(days=3), D, 4, 1, set())
    assert r.broke and r.streak == 1 and r.shields == 1  # not enough: shield is kept


def test_streak_break_resets_short_runs():
    r = rewards.update_streak(D - timedelta(days=5), D, 4, 0, set())
    assert (r.streak, r.broke, r.softened) == (1, True, False)


def test_streak_soft_landing_for_long_runs_with_short_gap():
    r = rewards.update_streak(D - timedelta(days=3), D, 20, 0, set())  # 2 days missed
    assert (r.streak, r.broke, r.softened) == (11, True, True)
    long_gap = rewards.update_streak(D - timedelta(days=9), D, 20, 0, set())
    assert long_gap.streak == 1 and not long_gap.softened


def test_streak_status_never_mutates_and_describes_state():
    assert rewards.streak_status(None, D, 0, 0, set()) == ("new", 0)
    assert rewards.streak_status(D, D, 3, 0, set()) == ("active", 3)
    assert rewards.streak_status(D - timedelta(days=1), D, 3, 0, set()) == ("pending", 3)
    assert rewards.streak_status(D - timedelta(days=2), D, 3, 1, set()) == ("protected", 3)
    assert rewards.streak_status(D - timedelta(days=2), D, 3, 0, {D - timedelta(days=1)}) == ("protected", 3)
    assert rewards.streak_status(D - timedelta(days=4), D, 3, 0, set()) == ("resting", 0)


# ── bosses ───────────────────────────────────────────────────────────────────
def test_week_key_and_days_left():
    assert bosses.week_key(date(2026, 11, 2)) == "2026-W45"   # Monday
    assert bosses.week_key(date(2026, 11, 8)) == "2026-W45"   # Sunday
    assert bosses.days_left_in_week(date(2026, 11, 2)) == 7
    assert bosses.days_left_in_week(date(2026, 11, 8)) == 1


def test_boss_rotates_weekly_through_whole_roster():
    ids = {bosses.boss_for_week(f"2026-W{w:02d}")["id"] for w in range(1, 8)}
    assert ids == {b["id"] for b in C.BOSSES}
    assert bosses.boss_for_week("2026-W10") != bosses.boss_for_week("2026-W11")


def test_every_category_has_exactly_one_weakness_boss():
    assert sorted(b["weak"] for b in C.BOSSES) == sorted(C.CATEGORIES)


@pytest.mark.parametrize("modifier", C.MODIFIERS, ids=lambda m: m["id"])
@pytest.mark.parametrize("level", [1, 5, 20])
def test_boss_always_beatable_with_weakest_hit_one_per_day(level, modifier):
    """Design guarantee: even for a player with NO recent activity, the weakest
    possible quest (10 XP, self-made, no gear) once a day beats the boss — for
    every modifier that doesn't deliberately raise boss HP."""
    monday = date(2026, 11, 2)
    hp = bosses.boss_hp(level, monday, modifier, avg_daily_damage=0)
    weakest = bosses.boss_damage(10, 8 + 2 * level, "focus", {"weak": "social"}, True, modifier, 1.0, False)
    if modifier.get("hp", 1) <= 1:
        assert weakest * 7 >= hp


def test_boss_hp_follows_the_players_own_rhythm_within_bounds():
    mon = date(2026, 11, 2)
    default = bosses.boss_hp(5, mon, NEUTRAL)
    assert default == round(7 * bosses.default_daily_damage(5) * 0.85)
    light = bosses.boss_hp(5, mon, NEUTRAL, avg_daily_damage=bosses.typical_hit(5))     # ~1 quest/day
    heavy = bosses.boss_hp(5, mon, NEUTRAL, avg_daily_damage=bosses.typical_hit(5) * 3)  # ~3 quests/day
    absurd = bosses.boss_hp(5, mon, NEUTRAL, avg_daily_damage=10**9)
    assert light < heavy == default
    assert absurd == round(7 * bosses.default_daily_damage(5) * 2 * 0.85)  # ceiling
    assert bosses.boss_hp(5, mon, NEUTRAL, avg_daily_damage=0) == round(7 * bosses.min_hit(5, NEUTRAL) * 0.85)  # floor


def test_a_single_normal_quest_never_one_shots_a_fresh_boss():
    for level in (1, 5, 20):
        for d in (date(2026, 11, 2), date(2026, 11, 4)):  # Monday, Wednesday
            hit = bosses.boss_damage(45, 8 + 2 * level, "focus", {"weak": "focus"}, False, NEUTRAL, 1.0, True)
            assert hit < bosses.boss_hp(level, d, NEUTRAL)


def test_weakness_damage_bonus_and_custom_penalty():
    boss = {"weak": "focus"}
    normal = bosses.boss_damage(40, 20, "social", boss, False, NEUTRAL, 1.0, False)
    weak = bosses.boss_damage(40, 20, "focus", boss, False, NEUTRAL, 1.0, False)
    custom = bosses.boss_damage(40, 20, "social", boss, True, NEUTRAL, 1.0, False)
    crit = bosses.boss_damage(40, 20, "social", boss, False, NEUTRAL, 1.0, True)
    assert weak == round((40 * 1.2 + 20 * 1.5) * 1.8)
    assert normal == round(40 * 1.2 + 20 * 1.5)
    assert custom == round((40 * 1.2 + 20 * 1.5) * 0.5)
    assert crit == round((40 * 1.2 + 20 * 1.5) * 1.5)


def test_boss_reward_scales_with_level_and_modifier():
    assert bosses.boss_reward(1, NEUTRAL) == {"gold": 265, "career_xp": 102}
    assert bosses.boss_reward(1, {**NEUTRAL, "boss_reward": 1.6})["gold"] > 265


# ── quest selection ──────────────────────────────────────────────────────────
def test_daily_pool_is_deterministic_and_five_distinct_categories():
    a = quests.daily_pool(date(2026, 11, 4), [])
    assert [q.key for q in a] == [q.key for q in quests.daily_pool(date(2026, 11, 4), [])]
    assert len(a) == C.DAILY_BOARD_SIZE and len({q.category for q in a}) == 5
    assert [q.key for q in a] != [q.key for q in quests.daily_pool(date(2026, 11, 5), [])]


def test_daily_pool_keeps_preferred_categories_on_the_board_every_day():
    preferred = ["focus", "social", "knowledge", "wellbeing", "discipline"]
    for n in range(40):
        cats = {q.category for q in quests.daily_pool(date(2026, 11, 1) + timedelta(days=n), preferred)}
        assert set(preferred) <= cats


def test_pool_content_is_well_formed():
    ids = [q["id"] for q in C.QUEST_POOL]
    assert len(ids) == len(set(ids))
    assert {q["category"] for q in C.QUEST_POOL} == set(C.CATEGORIES)
    assert all(q["xp"] >= 10 and q["gold"] > 0 for q in C.QUEST_POOL)


def test_skill_tree_prerequisites_are_a_chain_and_content_ids_unique():
    for s in C.SKILLS:
        assert s["tier"] == 1 or s["requires"] == [f"{s['branch']}-{s['tier'] - 1}"]
    assert len({i["id"] for i in C.SHOP_ITEMS}) == len(C.SHOP_ITEMS)
    assert len({a["id"] for a in C.ACHIEVEMENTS}) == len(C.ACHIEVEMENTS)
    assert all(b["attribute"] in C.CATEGORIES for b in C.SKILL_BRANCHES)


# ── career personalisation (pure parts) ──────────────────────────────────────
PROFILE = {
    "character_title": "The Builder", "mbti_type": "INTJ", "hd_type": "Generator",
    "careers": [{"name": "Backend Engineer", "skills": ["Python programming", "Database design", "Public speaking"],
                 "first_action": "Build a small REST API this week."}],
    "action_plan": ["Pelajari dasar indexing database", "Hubungi satu engineer senior"],
}


def test_career_quests_come_only_from_blueprint_text():
    specs = career.quest_specs(PROFILE)
    assert specs and all(s.source == "career" and s.key.startswith("career:") for s in specs)
    texts = " ".join(s.title + " " + s.description for s in specs)
    assert "REST API" in texts and "indexing database" in texts and "Python programming" in texts
    assert career.quest_specs(None) == []


def test_career_classification_and_branch_recommendations():
    assert career.classify("Hubungi satu engineer senior") == "social"
    assert career.classify("Pelajari dasar indexing") == "knowledge"
    assert career.classify("Build a small REST API") == "creativity"
    assert career.classify("zzz") == "productivity"
    rec = {r["branch"]: r["reasons"] for r in career.recommended_branches(PROFILE)}
    assert "Python programming" in rec["technical"] and "Public speaking" in rec["communication"]
    assert career.recommended_branches(None) == []


def test_ai_plan_validation():
    from app.game.ai_quests import validate_plan
    good = [{"title": f"T{i}", "description": "d", "time_estimate": "15 MENIT", "xp_reward": 99} for i in range(3)]
    plan = validate_plan(good)
    assert plan and plan[0]["minutes"] == 15 and plan[0]["xp_reward"] == 30
    assert validate_plan(good[:2]) is None
    assert validate_plan("nope") is None
    assert validate_plan([{"title": "", "description": "x"}] * 3) is None
