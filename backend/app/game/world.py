"""
The camp / world view. Pure functions, no database.

Progress through the world is *derived*, never stored or client-supplied:
a stage (or NPC) opens when the player has been around for `min_days` full
24-hour periods AND has completed `min_quests` quests in total. Both inputs only
ever grow, so a stage can't regress. Elapsed time is measured in UTC, not on the
player's local calendar, so changing timezone can't speed it up or slow it down.
"""
from __future__ import annotations

from datetime import datetime
from math import ceil

from app.game import content as C

SECONDS_PER_DAY = 86_400


def days_between(start: datetime, now: datetime) -> int:
    """Whole 24-hour periods elapsed (never negative)."""
    return max(0, int((now - start).total_seconds() // SECONDS_PER_DAY))


def is_open(gate: dict, days: int, quests: int) -> bool:
    return days >= gate["min_days"] and quests >= gate["min_quests"]


def stage_index(days: int, quests: int, stages=C.WORLD_STAGES) -> int:
    """Highest stage whose gates are all met. Stages open in order: a later one
    can't be reached while an earlier one is still closed."""
    reached = 0
    for stage in stages:
        if not is_open(stage, days, quests):
            break
        reached = stage["index"]
    return reached


def _hours_left(gate: dict, days: int, now_seconds: float, start_seconds: float) -> int:
    opens_at = start_seconds + gate["min_days"] * SECONDS_PER_DAY
    return max(0, ceil((opens_at - now_seconds) / 3600)) if days < gate["min_days"] else 0


def build_world(started_at: datetime, now: datetime, quests: int,
                stages=C.WORLD_STAGES, npcs=C.WORLD_NPCS) -> dict:
    days = days_between(started_at, now)
    idx = stage_index(days, quests, stages)
    stage = stages[idx]
    nxt = stages[idx + 1] if idx + 1 < len(stages) else None
    t0, t1 = started_at.timestamp(), now.timestamp()

    present, waiting = [], []
    for n in npcs:
        if is_open(n, days, quests):
            present.append({k: v for k, v in n.items() if k not in ("min_days", "min_quests")})
        else:
            waiting.append({
                "id": n["id"], "name": n["name"], "role": n["role"],
                "hours_left": _hours_left(n, days, t1, t0),
                "quests_left": max(0, n["min_quests"] - quests),
            })
    return {
        "stage": {k: stage[k] for k in ("index", "id", "name", "scene")},
        "next_stage": None if nxt is None else {
            "name": nxt["name"],
            "days_left": max(0, nxt["min_days"] - days),
            "quests_left": max(0, nxt["min_quests"] - quests),
        },
        "days_since_start": days,
        "quests_done": quests,
        "npcs": present,
        "arriving": waiting,
    }
