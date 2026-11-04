"""
Character systems: skill tree, reward shop, inventory / equipment / forge,
and the companion. Every currency movement goes through tracker.spend_gold /
grant_gold so it lands in the ledger; every purchase / unlock is guarded by a
unique constraint so it can't be applied twice.
"""
from __future__ import annotations

from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.game import career, rewards, tracker as tr
from app.game import content as C
from app.models.game import InventoryItem, QuestCompletion, RewardTransaction, UserSkill
from app.models.habit_tracker import HabitTracker


# ── Skill tree ───────────────────────────────────────────────────────────────
async def skill_tree(db: AsyncSession, tracker: HabitTracker, career_profile: dict | None) -> dict:
    sp = await tr.skill_points(db, tracker)
    have = set(sp["unlocked"])
    attrs = await tr.attributes_of(db, tracker.id)
    recs = {r["branch"]: r["reasons"] for r in career.recommended_branches(career_profile)}
    branches = []
    for b in C.SKILL_BRANCHES:
        nodes = []
        for s in (x for x in C.SKILLS if x["branch"] == b["id"]):
            prereq_ok = all(r in have for r in s["requires"])
            if s["id"] in have:
                state = "have"
            elif not prereq_ok:
                state = "locked"
            elif sp["available"] >= s["cost"]:
                state = "ready"
            else:
                state = "wait"
            nodes.append({"id": s["id"], "name": s["name"], "tier": s["tier"], "cost": s["cost"], "gain": s["gain"],
                          "state": state, "requires": s["requires"], "desc": s["desc"]})
        branches.append({
            "id": b["id"], "name": b["name"], "color": b["color"], "attribute": b["attribute"],
            "attribute_label": C.ATTRIBUTE_META[b["attribute"]]["label"], "attribute_value": attrs[b["attribute"]],
            "recommended": b["id"] in recs, "recommended_reasons": recs.get(b["id"], []), "nodes": nodes,
        })
    return {"skill_points": sp["available"], "earned": sp["earned"], "spent": sp["spent"], "branches": branches}


async def unlock_skill(db: AsyncSession, tracker: HabitTracker, skill_id: str) -> dict:
    skill = C.SKILL_BY_ID.get(skill_id)
    if skill is None:
        raise HTTPException(404, "Skill tidak ditemukan.")
    sp = await tr.skill_points(db, tracker)
    if skill_id in sp["unlocked"]:
        raise HTTPException(409, "Skill ini sudah terbuka.")
    missing = [r for r in skill["requires"] if r not in sp["unlocked"]]
    if missing:
        raise HTTPException(409, "Selesaikan node sebelumnya di cabang ini dulu.")
    if sp["available"] < skill["cost"]:
        raise HTTPException(409, f"Butuh {skill['cost']} SP, kamu punya {sp['available']}.")
    db.add(UserSkill(tracker_id=tracker.id, skill_id=skill_id))
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "Skill ini sudah terbuka.")
    tr.record(db, tracker, kind="skill", currency="sp", amount=-skill["cost"], balance_after=sp["available"] - skill["cost"],
              ref=skill_id, note=skill["name"])
    achievements = await tr.evaluate_achievements(db, tracker)
    return {"skill_id": skill_id, "achievements": [{"id": a["id"], "name": a["name"], "glyph": a["glyph"]} for a in achievements]}


# ── Shop & inventory ─────────────────────────────────────────────────────────
def _item_view(item: dict, inv: InventoryItem | None, gold: int) -> dict:
    forge_level = inv.forge_level if inv else 0
    return {
        "id": item["id"], "name": item["name"], "slot": item["slot"], "price": item["price"],
        "atk": item["atk"], "guard": item["guard"], "desc": item["desc"], "icon": item["icon"],
        "rarity": C.rarity_of(item["price"]), "owned": inv is not None, "equipped": bool(inv and inv.equipped),
        "affordable": gold >= item["price"], "forge_level": forge_level,
        "forge_next_cost": C.forge_cost(forge_level) if inv and item["slot"] in C.FORGE_SLOTS and forge_level < C.FORGE_MAX else None,
        "forge_max": C.FORGE_MAX if item["slot"] in C.FORGE_SLOTS else 0,
        "total_atk": item["atk"] + (forge_level if item["slot"] == "weapon" else 0),
        "total_guard": item["guard"] + (forge_level if item["slot"] in ("armor", "boots", "helm") else 0),
    }


async def shop(db: AsyncSession, tracker: HabitTracker) -> dict:
    inventory = {i.item_id: i for i in await tr.inventory_of(db, tracker.id)}
    attrs = await tr.attributes_of(db, tracker.id)
    guard = tr.gear_totals(list(inventory.values()))["guard"]
    cap = rewards.shield_cap(attrs, guard)
    return {
        "gold": tracker.gold,
        "items": [_item_view(i, inventory.get(i["id"]), tracker.gold) for i in C.SHOP_ITEMS],
        "shield": {**{k: C.SHIELD_ITEM[k] for k in ("id", "name", "price", "desc")}, "owned": tracker.streak_shields,
                   "cap": cap, "affordable": tracker.gold >= C.SHIELD_ITEM["price"] and tracker.streak_shields < cap},
    }


async def buy(db: AsyncSession, tracker: HabitTracker, item_id: str) -> dict:
    if item_id == C.SHIELD_ITEM_ID:
        attrs = await tr.attributes_of(db, tracker.id)
        cap = rewards.shield_cap(attrs, tr.gear_totals(await tr.inventory_of(db, tracker.id))["guard"])
        if tracker.streak_shields >= cap:
            raise HTTPException(409, f"Tameng Streak sudah penuh ({cap}).")
        tr.spend_gold(db, tracker, C.SHIELD_ITEM["price"], kind="shop", ref=item_id, note=C.SHIELD_ITEM["name"])
        tracker.streak_shields += 1
        return {"item_id": item_id, "achievements": []}

    item = C.SHOP_BY_ID.get(item_id)
    if item is None:
        raise HTTPException(404, "Item tidak ditemukan.")
    existing = await db.scalar(select(InventoryItem.id).where(
        InventoryItem.tracker_id == tracker.id, InventoryItem.item_id == item_id))
    if existing is not None:
        raise HTTPException(409, "Kamu sudah memiliki item ini.")
    tr.spend_gold(db, tracker, item["price"], kind="shop", ref=item_id, note=item["name"])
    slot_taken = await db.scalar(select(func.count()).select_from(InventoryItem).where(
        InventoryItem.tracker_id == tracker.id, InventoryItem.equipped.is_(True),
        InventoryItem.item_id.in_([i["id"] for i in C.SHOP_ITEMS if i["slot"] == item["slot"]])))
    db.add(InventoryItem(tracker_id=tracker.id, item_id=item_id, equipped=not slot_taken))
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "Kamu sudah memiliki item ini.")
    achievements = await tr.evaluate_achievements(db, tracker)
    return {"item_id": item_id, "achievements": [{"id": a["id"], "name": a["name"], "glyph": a["glyph"]} for a in achievements]}


async def _owned(db: AsyncSession, tracker: HabitTracker, item_id: str) -> tuple[InventoryItem, dict]:
    item = C.SHOP_BY_ID.get(item_id)
    inv = await db.scalar(select(InventoryItem).where(
        InventoryItem.tracker_id == tracker.id, InventoryItem.item_id == item_id)) if item else None
    if item is None or inv is None:
        raise HTTPException(404, "Kamu belum memiliki item ini.")
    return inv, item


async def equip(db: AsyncSession, tracker: HabitTracker, item_id: str) -> None:
    inv, item = await _owned(db, tracker, item_id)
    same_slot = [i["id"] for i in C.SHOP_ITEMS if i["slot"] == item["slot"]]
    for other in await db.scalars(select(InventoryItem).where(
            InventoryItem.tracker_id == tracker.id, InventoryItem.item_id.in_(same_slot), InventoryItem.equipped.is_(True))):
        other.equipped = False
    inv.equipped = True
    await db.flush()


async def unequip(db: AsyncSession, tracker: HabitTracker, item_id: str) -> None:
    inv, _ = await _owned(db, tracker, item_id)
    inv.equipped = False
    await db.flush()


async def forge(db: AsyncSession, tracker: HabitTracker, item_id: str) -> dict:
    inv, item = await _owned(db, tracker, item_id)
    if item["slot"] not in C.FORGE_SLOTS:
        raise HTTPException(409, "Item ini tidak bisa ditempa.")
    if inv.forge_level >= C.FORGE_MAX:
        raise HTTPException(409, f"Sudah mentok di +{C.FORGE_MAX}.")
    cost = C.forge_cost(inv.forge_level)
    tr.spend_gold(db, tracker, cost, kind="forge", ref=item_id, note=f"{item['name']} → +{inv.forge_level + 1}")
    inv.forge_level += 1
    await db.flush()
    achievements = await tr.evaluate_achievements(db, tracker)
    return {"item_id": item_id, "forge_level": inv.forge_level, "cost": cost,
            "achievements": [{"id": a["id"], "name": a["name"], "glyph": a["glyph"]} for a in achievements]}


async def inventory(db: AsyncSession, tracker: HabitTracker) -> dict:
    owned = await tr.inventory_of(db, tracker.id)
    views = [_item_view(C.SHOP_BY_ID[i.item_id], i, tracker.gold) for i in owned if i.item_id in C.SHOP_BY_ID]
    return {"gold": tracker.gold, "shields": tracker.streak_shields, "items": views}


async def purchases(db: AsyncSession, tracker: HabitTracker, limit: int = 50) -> list[dict]:
    rows = await db.scalars(
        select(RewardTransaction).where(
            RewardTransaction.tracker_id == tracker.id, RewardTransaction.kind.in_(("shop", "forge")),
            RewardTransaction.currency == "gold").order_by(RewardTransaction.created_at.desc()).limit(limit))
    return [{"id": str(r.id), "kind": r.kind, "item_id": r.ref, "name": r.note, "gold": -r.amount,
             "balance_after": r.balance_after, "at": r.created_at.isoformat()} for r in rows]


# ── Companion ────────────────────────────────────────────────────────────────
async def companion(db: AsyncSession, tracker: HabitTracker) -> dict:
    """Companion state, derived entirely from stored activity.

    Mood score (0-5): quests done today (+1 for >=1, +1 for >=3), display
    streak (+1 for >=3, +1 for >=14), and +1 for substantive recent evidence.
    The lowest mood is "resting" — supportive wording, never guilt. A declared
    rest day or a very recent return lifts the floor to "calm".
    """
    day = tr.local_today(tracker)
    inventory = await tr.inventory_of(db, tracker.id)
    pet_inv = next((i for i in inventory if i.equipped and C.SHOP_BY_ID.get(i.item_id, {}).get("slot") == "pet"), None)
    owned_pets = [_item_view(C.SHOP_BY_ID[i.item_id], i, tracker.gold) for i in inventory
                  if C.SHOP_BY_ID.get(i.item_id, {}).get("slot") == "pet"]
    if pet_inv is None:
        return {"has_companion": False, "owned": owned_pets, "pet": None, "mood": None, "line": None, "score": 0,
                "reasons": [], "interacted_today": False, "interact_gold": C.COMPANION_INTERACT_GOLD}

    done_today = await db.scalar(select(func.count()).where(
        QuestCompletion.tracker_id == tracker.id, QuestCompletion.local_date == day)) or 0
    rest = await tr.rest_days_of(db, tracker.id)
    _, streak_display = rewards.streak_status(tracker.last_completed_date, day, tracker.current_streak,
                                              tracker.streak_shields, rest)
    recent = list(await db.scalars(select(QuestCompletion.evidence).where(QuestCompletion.tracker_id == tracker.id)
                                   .order_by(QuestCompletion.created_at.desc()).limit(3)))
    reasons, score = [], 0
    if done_today >= 1:
        score += 1; reasons.append("Kamu menyelesaikan quest hari ini")
    if done_today >= 3:
        score += 1; reasons.append("Tiga quest atau lebih hari ini")
    if streak_display >= 3:
        score += 1; reasons.append("Streak 3 hari atau lebih")
    if streak_display >= 14:
        score += 1; reasons.append("Streak 14 hari atau lebih")
    if recent and sum(len(e) for e in recent) / len(recent) >= 40:
        score += 1; reasons.append("Bukti quest-mu detail dan bermakna")
    mood = "resting" if score <= 1 else "calm" if score <= 3 else "joyful"
    if mood == "resting" and day in rest:
        mood = "calm"
        reasons.append("Hari istirahat — beristirahat itu bagian dari rencana")
    lines = C.COMPANION_MOODS[mood]["lines"]
    pet_item = C.SHOP_BY_ID[pet_inv.item_id]
    line = f"{pet_item['name']} {lines[(day.toordinal() + tracker.level) % len(lines)]}"
    return {
        "has_companion": True, "owned": owned_pets, "pet": _item_view(pet_item, pet_inv, tracker.gold),
        "mood": {"id": mood, **{k: C.COMPANION_MOODS[mood][k] for k in ("label", "color")}},
        "line": line, "score": score, "reasons": reasons,
        "interacted_today": tracker.last_companion_date == day, "interact_gold": C.COMPANION_INTERACT_GOLD,
    }


async def interact_companion(db: AsyncSession, tracker: HabitTracker) -> dict:
    """Daily pet: a small, once-per-day gold gift. Not tied to productivity,
    so skipping it (or a whole week) costs the player nothing."""
    state = await companion(db, tracker)
    if not state["has_companion"]:
        raise HTTPException(409, "Kamu belum memasang companion.")
    day = tr.local_today(tracker)
    if tracker.last_companion_date == day:
        raise HTTPException(409, "Companion sudah kamu sapa hari ini.")
    tracker.last_companion_date = day
    tr.grant_gold(db, tracker, C.COMPANION_INTERACT_GOLD, kind="companion", ref=state["pet"]["id"])
    state["interacted_today"] = True
    state["gold_gained"] = C.COMPANION_INTERACT_GOLD
    return state
