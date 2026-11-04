"""
Career personalisation — links a game account to its owner's Career
Blueprint (by email, the same key the Pro entitlement already uses).

Nothing here interprets MBTI or Human Design. It only reads what the existing
report pipeline already produced for this person (career recommendations,
required skills, first actions, the action plan) and turns *that text* into
quests and skill-branch suggestions. With no Blueprint on file every function
degrades to "nothing extra" and the game works unchanged.
"""
from __future__ import annotations

import hashlib
import re

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.game import content as C
from app.game.rewards import QuestSpec
from app.models.report import Report
from app.models.submission import Submission

MAX_CAREERS = 3
MAX_CAREER_QUESTS = 12

# Keyword → category. Plain, inspectable string matching — deliberately not
# an "AI" classification — so behaviour is predictable and testable.
_CATEGORY_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("social", ("hubungi", "kontak", "jaringan", "network", "mentor", "wawancara", "interview", "tanya", "komunitas", "kolaborasi", "presentasi", "reach out", "connect", "talk to")),
    ("knowledge", ("pelajari", "belajar", "baca", "kursus", "riset", "learn", "study", "course", "read", "research", "sertifikasi", "tutorial")),
    ("creativity", ("desain", "design", "portofolio", "portfolio", "kreasi", "konten", "bangun", "buat", "build", "create", "proyek", "project", "tulis", "write")),
    ("discipline", ("rutin", "konsisten", "kebiasaan", "habit", "setiap hari", "daily", "jadwal", "schedule")),
    ("focus", ("fokus", "focus", "deep work")),
    ("wellbeing", ("istirahat", "olahraga", "tidur", "kesehatan", "rest", "exercise", "sleep")),
    ("productivity", ("lamar", "kirim", "cv", "resume", "rencana", "tetapkan", "apply", "update", "submit", "plan")),
]


def classify(text: str) -> str:
    low = text.lower()
    for category, words in _CATEGORY_KEYWORDS:
        if any(w in low for w in words):
            return category
    return "productivity"


def _short(text: str, n: int) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    return text if len(text) <= n else text[: n - 1].rstrip() + "…"


def _qid(text: str) -> str:
    return hashlib.sha1(text.encode()).hexdigest()[:10]


async def load_profile(db: AsyncSession, email: str) -> dict | None:
    """Latest completed Blueprint for this email, or None."""
    row = (await db.execute(
        select(Submission, Report)
        .join(Report, Report.submission_id == Submission.id)
        .where(Submission.email == email.lower().strip(), Submission.status == "completed")
        .order_by(Report.created_at.desc())
        .limit(1)
    )).first()
    if row is None:
        return None
    submission, report = row
    data = report.report_data or {}
    careers = []
    for rec in (data.get("career_recommendations") or [])[:MAX_CAREERS]:
        if isinstance(rec, dict) and rec.get("career_name"):
            careers.append({
                "name": str(rec["career_name"]),
                "skills": [str(s) for s in (rec.get("required_skills") or [])][:8],
                "first_action": str(rec.get("first_action") or ""),
            })
    return {
        "character_title": report.character_title,
        "mbti_type": submission.mbti_type,
        "hd_type": submission.hd_type,
        "careers": careers,
        "action_plan": [str(a) for a in (data.get("action_plan") or [])][:8],
    }


def public_summary(profile: dict | None) -> dict:
    if not profile:
        return {"linked": False, "character_title": None, "mbti_type": None, "hd_type": None,
                "careers": [], "recommended_branches": []}
    return {
        "linked": True,
        "character_title": profile["character_title"],
        "mbti_type": profile["mbti_type"],
        "hd_type": profile["hd_type"],
        "careers": [{"name": c["name"], "skills": c["skills"]} for c in profile["careers"]],
        "recommended_branches": recommended_branches(profile),
    }


def recommended_branches(profile: dict | None) -> list[dict]:
    """Skill branches whose keywords appear in the Blueprint's required
    skills, with the matching skill names as the reason shown to the user."""
    if not profile:
        return []
    out = []
    for branch in C.SKILL_BRANCHES:
        matched: list[str] = []
        for career in profile["careers"]:
            for skill in career["skills"]:
                low = skill.lower()
                if any(k in low for k in branch["keywords"]) and skill not in matched:
                    matched.append(skill)
        if matched:
            out.append({"branch": branch["id"], "reasons": matched[:4]})
    out.sort(key=lambda b: -len(b["reasons"]))
    return out


def quest_specs(profile: dict | None) -> list[QuestSpec]:
    """Quests drawn from the user's own Blueprint text."""
    if not profile:
        return []
    specs: list[QuestSpec] = []
    seen: set[str] = set()

    def add(title: str, desc: str, minutes: int, text_for_class: str) -> None:
        qid = _qid(title + "|" + desc)
        if qid in seen:
            return
        seen.add(qid)
        specs.append(QuestSpec(
            key=f"career:{qid}", title=_short(title, 90), description=_short(desc, 400),
            category=classify(text_for_class), difficulty="normal", minutes=minutes,
            base_xp=35, base_gold=15, source="career",
        ))

    for step in profile["action_plan"]:
        add("Langkah Blueprint: " + _short(step, 50), step, 25, step)
    for career in profile["careers"]:
        if career["first_action"]:
            add(f"Langkah pertama: {_short(career['name'], 50)}", career["first_action"], 30, career["first_action"])
        for skill in career["skills"][:3]:
            add(f"Latih satu hal kecil: {_short(skill, 50)}",
                f"Luangkan 25 menit untuk melatih satu bagian kecil dari '{skill}' — keterampilan yang disarankan "
                f"Blueprint-mu untuk jalur {career['name']}. Catat apa yang kamu coba.",
                25, "belajar " + skill)
    return specs[:MAX_CAREER_QUESTS]
