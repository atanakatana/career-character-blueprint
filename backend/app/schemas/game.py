"""Request schemas for the gamified habit tracker (/api/game).

Responses are plain JSON documents assembled by app/game/* (see
docs/GAMIFICATION.md for their shapes); only *inputs* need validation.
"""
import datetime as dt
from typing import Literal

from pydantic import BaseModel, Field, field_validator

Category = Literal["focus", "discipline", "knowledge", "creativity", "wellbeing", "social", "productivity"]
Difficulty = Literal["easy", "normal", "hard", "epic"]
Recurrence = Literal["once", "daily", "weekdays", "weekly"]

_STRIP = {"str_strip_whitespace": True}


def _http_url(v: str | None) -> str | None:
    if v is None or v == "":
        return None
    if not (v.startswith("http://") or v.startswith("https://")):
        raise ValueError("URL harus diawali http:// atau https://")
    return v


class CharacterRequest(BaseModel):
    """Onboarding and character edits share one partial-update shape."""
    character_name:       str | None = Field(None, min_length=1, max_length=40)
    target_job:           str | None = Field(None, min_length=1, max_length=150)
    gender:               str | None = None
    hair_style:           str | None = None
    hair_color:           str | None = None
    skin_tone:            str | None = None
    preferred_categories: list[str] | None = Field(None, max_length=7)
    timezone:             str | None = Field(None, max_length=64)

    model_config = _STRIP


class CompleteQuestRequest(BaseModel):
    evidence: str = Field(..., min_length=1, max_length=2000)
    model_config = _STRIP


class HabitCreate(BaseModel):
    title:       str = Field(..., min_length=3, max_length=70)
    description: str | None = Field(None, max_length=400)
    category:    Category = "productivity"
    difficulty:  Difficulty = "normal"
    minutes:     int = Field(20, ge=1, le=240)
    recurrence:  Recurrence = "daily"
    weekdays:    list[int] | None = Field(None, max_length=7)

    model_config = _STRIP


class HabitUpdate(BaseModel):
    title:       str | None = Field(None, min_length=3, max_length=70)
    description: str | None = Field(None, max_length=400)
    category:    Category | None = None
    difficulty:  Difficulty | None = None
    minutes:     int | None = Field(None, ge=1, le=240)
    recurrence:  Recurrence | None = None
    weekdays:    list[int] | None = Field(None, max_length=7)

    model_config = _STRIP


class GeneratePlanRequest(BaseModel):
    reading: str = Field(..., min_length=30, max_length=4000)
    goal:    str = Field(..., min_length=1, max_length=150)
    model_config = _STRIP


class JournalUpsert(BaseModel):
    body: str = Field(..., min_length=1, max_length=4000)
    mood: int | None = Field(None, ge=1, le=5)
    model_config = _STRIP


class EventCreate(BaseModel):
    title:      str = Field(..., min_length=1, max_length=150)
    kind:       str = "other"
    date:       dt.date
    start_time: dt.time | None = None
    end_time:   dt.time | None = None
    notes:      str | None = Field(None, max_length=1000)
    quest_key:  str | None = Field(None, max_length=80)
    model_config = _STRIP


class EventUpdate(BaseModel):
    title:      str | None = Field(None, min_length=1, max_length=150)
    kind:       str | None = None
    date:       dt.date | None = None
    start_time: dt.time | None = None
    end_time:   dt.time | None = None
    notes:      str | None = Field(None, max_length=1000)
    quest_key:  str | None = Field(None, max_length=80)
    model_config = _STRIP


class JobCreate(BaseModel):
    company:    str = Field(..., min_length=1, max_length=120)
    role:       str = Field(..., min_length=1, max_length=150)
    applied_on: dt.date | None = None
    jd_url:     str | None = Field(None, max_length=500)
    doc_url:    str | None = Field(None, max_length=500)
    notes:      str | None = Field(None, max_length=2000)
    model_config = _STRIP

    _urls = field_validator("jd_url", "doc_url")(_http_url)


class JobUpdate(BaseModel):
    company:      str | None = Field(None, min_length=1, max_length=120)
    role:         str | None = Field(None, min_length=1, max_length=150)
    status:       str | None = None
    applied_on:   dt.date | None = None
    jd_url:       str | None = Field(None, max_length=500)
    doc_url:      str | None = Field(None, max_length=500)
    notes:        str | None = Field(None, max_length=2000)
    interview_at: dt.datetime | None = None
    model_config = _STRIP

    _urls = field_validator("jd_url", "doc_url")(_http_url)
