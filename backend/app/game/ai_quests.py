"""
AI-assisted quest-plan generation (ported from the original tracker route).

Reuses the project's existing Gemini provider via app.ai. When the key is
missing, the call fails, or the model returns something invalid, a
deterministic example plan is used instead — the feature never errors out
just because AI is unavailable.
"""
from __future__ import annotations

import asyncio
import json
import logging
import re

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import AIConfig
from app.ai.providers.gemini import GeminiProvider
from app.config import settings
from app.game import career, tracker as tr
from app.models.habit_quest import HabitQuest
from app.models.habit_tracker import HabitTracker

logger = logging.getLogger(__name__)

EXAMPLE_PLAN = [
    {"title": "Tulis satu langkah kecil", "description": "Tulis satu langkah kecil menuju tujuan kariermu hari ini.", "minutes": 5, "xp_reward": 15},
    {"title": "Belajar satu hal", "description": "Baca satu paragraf yang berkaitan dengan arah kariermu, lalu catat satu ide.", "minutes": 10, "xp_reward": 15},
    {"title": "Hubungi satu orang", "description": "Kirim satu pesan ke seseorang di bidang yang kamu tuju.", "minutes": 10, "xp_reward": 20},
]


def validate_plan(data) -> list[dict] | None:
    """Shape-check the model's JSON: 3-5 items, each with title+description."""
    if not isinstance(data, list) or not (3 <= len(data) <= 5):
        return None
    out = []
    for item in data:
        if not isinstance(item, dict):
            return None
        title = str(item.get("title", "")).strip()
        description = str(item.get("description", "")).strip()
        if not title or not description:
            return None
        try:
            xp = int(item.get("xp_reward", 20))
        except (TypeError, ValueError):
            xp = 20
        digits = re.search(r"\d+", str(item.get("time_estimate") or ""))
        minutes = max(1, min(int(digits.group()), 240)) if digits else 20
        out.append({"title": title[:200], "description": description[:2000], "minutes": minutes,
                    "xp_reward": max(10, min(xp, 30))})
    return out


async def _ask_model(reading: str, goal: str) -> list[dict] | None:
    if not settings.GEMINI_API_KEY:
        logger.info("[game] GEMINI_API_KEY not set — using example plan")
        return None
    system_prompt = (
        "Anda membantu menyusun 3-5 'quest' harian yang singkat dan konkret untuk seseorang yang mengejar "
        "tujuan karier tertentu, berdasarkan ringkasan bacaan mereka. Balas HANYA dengan JSON array, tanpa teks "
        'lain di luar JSON. Setiap item: {"title": str singkat, "description": str (1-2 kalimat, actionable), '
        '"time_estimate": str seperti "15 MENIT", "xp_reward": int 10-30}.'
    )
    try:
        provider = GeminiProvider(api_key=settings.GEMINI_API_KEY)
        cfg = AIConfig(model_name="gemini-2.5-flash", max_tokens=1024, temperature=0.7, api_key=settings.GEMINI_API_KEY)
        loop = asyncio.get_running_loop()
        response = await loop.run_in_executor(
            None, lambda: provider.generate(system_prompt, f"Tujuan karier: {goal}\n\nRingkasan bacaan:\n{reading}", cfg))
        raw = re.sub(r"^```(json)?|```$", "", response.content.strip(), flags=re.MULTILINE).strip()
        return validate_plan(json.loads(raw))
    except Exception as exc:  # network, quota, bad JSON — all fall back
        logger.warning("[game] quest generation failed, using example plan: %s", exc)
        return None


async def generate_plan(db: AsyncSession, tracker: HabitTracker, reading: str, goal: str) -> dict:
    """Replace the player's current one-off plan quests with a fresh plan.
    Old plan quests are archived (never deleted) so history stays intact."""
    plan = await _ask_model(reading, goal)
    source = "generated" if plan else "example"
    plan = plan or EXAMPLE_PLAN
    for old in await db.scalars(select(HabitQuest).where(
            HabitQuest.tracker_id == tracker.id, HabitQuest.status == "active",
            HabitQuest.source.in_(("example", "generated")))):
        old.status, old.archived_at = "archived", tr.utcnow()
    for item in plan:
        db.add(HabitQuest(
            tracker_id=tracker.id, title=item["title"], description=item["description"],
            time_estimate=f"{item['minutes']} MENIT", minutes=item["minutes"], xp_reward=item["xp_reward"],
            category=career.classify(item["title"] + " " + item["description"]), difficulty="normal",
            recurrence="once", source=source, status="active"))
    tracker.target_job = goal
    await db.flush()
    return {"source": source, "count": len(plan)}
