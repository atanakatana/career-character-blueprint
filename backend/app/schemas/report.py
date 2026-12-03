from uuid import UUID
from datetime import datetime
from pydantic import BaseModel
from app.schemas.submission import SubmissionSummary


# ─── NESTED REPORT DATA ──────────────────────────────────────────────────────
class CareerRecommendation(BaseModel):
    career_name:              str
    why_it_fits:              str
    required_skills:          list[str]
    first_action:             str
    estimated_income_range:   str
    future_growth_potential:  str


class WorkEnvironment(BaseModel):
    pros: list[str]
    cons: list[str]


class ReportData(BaseModel):
    """Maps 1:1 to the JSONB report_data column schema (v2, v1-compatible)."""
    profile_summary:           list[str] | str
    capacity_and_energy:       list[str] | str
    blind_spots:               list[str] | str
    ideal_work_environment:    WorkEnvironment | str
    career_recommendations:    list[CareerRecommendation]
    long_term_vision:          list[str] | str
    skill_development_roadmap: list[str] | str
    decision_making_guide:     list[str] | str
    action_plan:               list[str]
    closing_statement:         str


# ─── v3 REPORT DATA (what the AI pipeline stores today) ──────────────────────
# Mirrors app.schemas.ai.AIOutput minus `character_title` (its own column).
# Deliberately lenient (no length/count limits): AIOutput already enforced the
# product rules when the report was written; reading must not start failing
# if those limits are ever tightened. Presence of `system_message` marks v3.
class ProfileLineV3(BaseModel):
    line_name:   str
    title:       str
    body:        str
    implication: str | None = None


class BlindSpotV3(BaseModel):
    name:      str
    mechanism: str
    scenario:  str


class CareerArenaV3(BaseModel):
    career_name:       str
    career_subtitle:   str = ""
    why_it_fits:       str
    existing_skills:   list[str]
    skills_to_develop: list[str]
    is_best_fit:       bool = False
    first_action:      str


class DailyQuestV3(BaseModel):
    name:          str
    description:   str
    time_estimate: str


class ReportDataV3(BaseModel):
    character_tagline:   str
    character_domain:    str
    system_message:      str
    conflict_mechanism:  str
    conflict_result:     str
    profile_intro:       str
    profile_lines:       list[ProfileLineV3]
    profile_synthesis:   str
    blind_spots:         list[BlindSpotV3]
    career_arenas:       list[CareerArenaV3]
    decision_intro:      str
    decision_question:   str
    decision_yes_signal: str
    decision_no_signal:  str
    decision_trap_name:  str
    decision_trap_body:  str
    daily_quests:        list[DailyQuestV3]
    closing_statement:   str


def parse_report_data(raw: dict) -> "ReportDataV3 | ReportData":
    """Pick the schema by the v3 marker field; raises pydantic.ValidationError if malformed."""
    if "system_message" in raw:
        return ReportDataV3(**raw)
    return ReportData(**raw)


# ─── REPORT RESPONSES ────────────────────────────────────────────────────────
class BlueprintReportResponse(BaseModel):
    """Full blueprint report returned to the user via their unique link."""
    id:              UUID
    character_title: str
    report_data:     ReportDataV3 | ReportData
    ai_model_used:   str
    created_at:      datetime
    submission:      SubmissionSummary

    model_config = {"from_attributes": True}


class ReportListItem(BaseModel):
    """Lightweight item for admin report list."""
    id:              UUID
    submission_id:   UUID
    character_title: str
    ai_model_used:   str
    created_at:      datetime

    model_config = {"from_attributes": True}
