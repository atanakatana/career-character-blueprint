"""
Career personalisation — links a game account to its owner's Career
Blueprint (by email, the same key the Pro entitlement already uses).

Nothing here interprets MBTI or Human Design. It only reads what the existing
report pipeline already produced for this person (career recommendations,
skills, first actions, daily quests or the action plan) and turns *that text*
into quests and skill-branch suggestions. With no Blueprint on file every function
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


def _minutes(estimate: str, default: int = 25) -> int:
    """First number in an estimate such as "20 MENIT", kept within 5-120."""
    found = re.search(r"\d+", estimate)
    return max(5, min(int(found.group()), 120)) if found else default


def _careers(data: dict) -> list[dict]:
    """Career paths from either stored report shape.

    v3 (what the pipeline writes today) has `career_arenas`: the best fit is
    listed first, and the skills are the ones still to develop. Older reports
    have `career_recommendations` with `required_skills`.
    """
    if "career_arenas" in data:
        recs = sorted((a for a in data["career_arenas"] or [] if isinstance(a, dict)),
                      key=lambda a: not a.get("is_best_fit"))
        skills_key = "skills_to_develop"
    else:
        recs = data.get("career_recommendations") or []
        skills_key = "required_skills"
    careers = []
    for rec in recs[:MAX_CAREERS]:
        if isinstance(rec, dict) and rec.get("career_name"):
            careers.append({
                "name": str(rec["career_name"]),
                "skills": [str(x) for x in (rec.get(skills_key) or [])][:8],
                "first_action": str(rec.get("first_action") or ""),
            })
    return careers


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
    return {
        "character_title": report.character_title,
        "mbti_type": submission.mbti_type,
        "hd_type": submission.hd_type,
        "careers": _careers(data),
        "action_plan": [str(a) for a in (data.get("action_plan") or [])][:8],
        "daily_quests": [
            {"name": str(q["name"]), "description": str(q["description"]),
             "minutes": _minutes(str(q.get("time_estimate") or ""))}
            for q in (data.get("daily_quests") or [])
            if isinstance(q, dict) and q.get("name") and q.get("description")
        ][:5],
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
    for quest in profile.get("daily_quests", []):
        add("Quest Blueprint: " + _short(quest["name"], 50), quest["description"], quest["minutes"],
            quest["name"] + " " + quest["description"])
    for career in profile["careers"]:
        if career["first_action"]:
            add(f"Langkah pertama: {_short(career['name'], 50)}", career["first_action"], 30, career["first_action"])
        for skill in career["skills"][:3]:
            add(f"Latih satu hal kecil: {_short(skill, 50)}",
                f"Luangkan 25 menit untuk melatih satu bagian kecil dari '{skill}' — keterampilan yang disarankan "
                f"Blueprint-mu untuk jalur {career['name']}. Catat apa yang kamu coba.",
                25, "belajar " + skill)
    return specs[:MAX_CAREER_QUESTS]
