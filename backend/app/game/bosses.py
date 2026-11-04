"""
Weekly boss maths — pure functions. Boss HP and damage are computed here
and persisted by the service layer; the client only ever displays them.
"""
from __future__ import annotations

from datetime import date

from app.game import content as C


def week_key(d: date) -> str:
    iso = d.isocalendar()
    return f"{iso.year}-W{iso.week:02d}"


def days_left_in_week(d: date) -> int:
    """Days remaining this ISO week including `d` (Mon = 7 ... Sun = 1)."""
    return 8 - d.isoweekday()


def boss_for_week(week: str) -> dict:
    week_no = int(week.rsplit("W", 1)[1])
    return C.BOSSES[week_no % len(C.BOSSES)]


def min_hit(level: int, modifier: dict) -> int:
    """Weakest possible hit: a 10 XP self-made quest, no gear, no attributes."""
    base_atk = 8 + 2 * level
    return max(1, int((10 * 1.2 + base_atk * 1.5) * 0.5 * min(1.0, modifier.get("dmg", 1))))


def typical_hit(level: int) -> int:
    """A normal 30 XP quest from a player with no gear or attributes."""
    return round(30 * 1.2 + (8 + 2 * level) * 1.5)


def default_daily_damage(level: int) -> int:
    """Assumed output for a player with no history: three typical quests a day."""
    return 3 * typical_hit(level)


HP_RHYTHM_FACTOR = 0.85  # keep the boss slightly below the player's own pace


def boss_hp(level: int, d: date, modifier: dict, avg_daily_damage: float | None = None) -> int:
    """Boss HP for the rest of this week, scaled to the player's own rhythm.

    daily = the player's average damage/day over the last 14 days (or a
    default for newcomers), clamped between

      * a floor of the weakest possible hit, so one tiny quest per day always
        beats the boss however little the player has done lately, and
      * a ceiling of twice the default, so a burst of grinding can't make the
        next boss unbeatable for ordinary play.

    A boss that only perfectionists can beat is a punishment, not a challenge;
    one that dies to the first quest is no challenge either.
    """
    floor = min_hit(level, modifier)
    ceiling = default_daily_damage(level) * 2
    daily = default_daily_damage(level) if avg_daily_damage is None else avg_daily_damage
    daily = max(floor, min(ceiling, daily))
    return max(1, round(days_left_in_week(d) * daily * HP_RHYTHM_FACTOR * modifier.get("hp", 1)))


def boss_damage(base_xp: int, atk: int, category: str, boss: dict, is_custom: bool,
                modifier: dict, focus_mult: float, crit: bool) -> int:
    dmg = base_xp * 1.2 + atk * 1.5
    if category == boss["weak"]:
        dmg *= 1.8
    if is_custom:
        dmg *= 0.5
    dmg *= modifier.get("dmg", 1) * focus_mult
    if crit:
        dmg *= 1.5
    return max(1, round(dmg))


def ultimate_damage(atk: int, focus_mult: float) -> int:
    return max(1, round(atk * 3 * focus_mult))


def boss_reward(level: int, modifier: dict) -> dict:
    m = modifier.get("boss_reward", 1)
    return {"gold": round((220 + level * 45) * m), "career_xp": round((90 + level * 12) * m)}
