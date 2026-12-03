"""GET /api/reports/{token} must serve what the AI pipeline actually stores (v3),
and keep serving legacy v2 reports."""
import pytest

from app.models.report import Report
from app.models.report_token import ReportToken
from app.models.submission import Submission
from app.schemas.ai import AIOutput

pytestmark = pytest.mark.asyncio(loop_scope="session")

TEXT = "Placeholder analysis text long enough for the schema."


def _v3_output() -> AIOutput:
    return AIOutput(
        character_title="The Strategic Empath",
        character_tagline="Reads the room before the room does",
        character_domain="Systems & People",
        system_message="UI test fixture, not a real reading",
        conflict_mechanism=TEXT, conflict_result=TEXT,
        profile_intro=TEXT, profile_synthesis=TEXT,
        profile_lines=[
            {"line_name": "LINE 3 // MARTYR", "title": "LEARN BY DOING", "body": TEXT, "implication": TEXT},
            {"line_name": "LINE 5 // HERETIC", "title": "PRACTICAL SOLUTIONS", "body": TEXT},
        ],
        blind_spots=[{"name": f"SPOT {i}", "mechanism": TEXT, "scenario": TEXT} for i in range(3)],
        career_arenas=[
            {"career_name": "UX Research Lead", "career_subtitle": "(LEAD)", "why_it_fits": TEXT,
             "existing_skills": ["Empathy", "Synthesis"], "skills_to_develop": ["Stats", "Facilitation"],
             "is_best_fit": True, "first_action": "Run one interview this week."},
            {"career_name": "Product Strategist", "why_it_fits": TEXT,
             "existing_skills": ["Systems", "Writing"], "skills_to_develop": ["Roadmaps", "Pricing"],
             "first_action": "Write a one-page brief."},
        ],
        decision_intro=TEXT, decision_question="Is this a clear yes in your body?",
        decision_yes_signal="Warm, expansive", decision_no_signal="Tight, hurried",
        decision_trap_name="THE OVER-EXPLAINER", decision_trap_body=TEXT,
        daily_quests=[{"name": f"Quest {i}", "description": TEXT, "time_estimate": "20 MINUTES"} for i in range(3)],
        closing_statement=TEXT,
    )


V2_DATA = {
    "profile_summary": ["a", "b"], "capacity_and_energy": "c", "blind_spots": ["d"],
    "ideal_work_environment": {"pros": ["x"], "cons": ["y"]},
    "career_recommendations": [{
        "career_name": "UX", "why_it_fits": "w", "required_skills": ["s"], "first_action": "f",
        "estimated_income_range": "r", "future_growth_potential": "g",
    }],
    "long_term_vision": "v", "skill_development_roadmap": "r", "decision_making_guide": "d",
    "action_plan": ["do"], "closing_statement": "bye",
}


async def _seed(db, *, title: str, data: dict, email: str) -> str:
    sub = Submission(
        status="completed", nickname="Tester", email=email, mbti_type="INFJ", hd_type="Projector",
        hd_authority="Emotional", hd_profile="3/5", current_occupation="x", burnout_triggers="x", success_vision="x",
    )
    db.add(sub)
    await db.flush()
    rep = Report(submission_id=sub.id, character_title=title, report_data=data,
                 ai_model_used="test", ai_prompt_version="test")
    db.add(rep)
    await db.flush()
    tok = ReportToken(report_id=rep.id)
    db.add(tok)
    await db.commit()
    return tok.token


async def test_v3_report_is_served_with_all_sections(client, db_session):
    out = _v3_output()
    token = await _seed(db_session, title=out.character_title, data=out.to_report_data(), email="v3@example.com")

    res = await client.get(f"/api/reports/{token}")
    assert res.status_code == 200, res.text
    body = res.json()
    rd = body["report_data"]
    assert body["character_title"] == "The Strategic Empath"
    assert rd["system_message"].startswith("UI test fixture")  # v3 marker the frontend keys on
    assert len(rd["blind_spots"]) == 3 and len(rd["profile_lines"]) == 2
    assert rd["profile_lines"][1]["implication"] is None
    assert rd["career_arenas"][0]["is_best_fit"] is True
    assert rd["daily_quests"][0]["time_estimate"] == "20 MINUTES"
    assert body["submission"]["mbti_type"] == "INFJ"


async def test_v2_report_still_served(client, db_session):
    token = await _seed(db_session, title="Legacy", data=V2_DATA, email="v2@example.com")

    res = await client.get(f"/api/reports/{token}")
    assert res.status_code == 200, res.text
    rd = res.json()["report_data"]
    assert "system_message" not in rd
    assert rd["career_recommendations"][0]["career_name"] == "UX"


async def test_unknown_token_is_404(client):
    assert (await client.get("/api/reports/nope")).status_code == 404


async def test_garbage_report_data_is_500_not_a_crash(client, db_session):
    token = await _seed(db_session, title="Broken", data={"hello": "world"}, email="bad@example.com")
    res = await client.get(f"/api/reports/{token}")
    assert res.status_code == 500
    assert "malformed" in res.json()["detail"].lower()
