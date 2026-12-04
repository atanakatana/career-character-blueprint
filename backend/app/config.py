from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Literal, Optional


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Application ────────────────────────────────────────────────────────
    APP_NAME: str = "Character Career Blueprint API"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # ── Database ───────────────────────────────────────────────────────────
    DATABASE_URL: str = "postgresql+asyncpg://ccblueprint:devpassword@postgres:5432/ccblueprint"

    # ── Redis ──────────────────────────────────────────────────────────────
    REDIS_URL: str = "redis://redis:6379/0"

    # ── Security ───────────────────────────────────────────────────────────
    REPORT_TOKEN_SECRET: str = "change-this-in-production"
    ADMIN_SECRET_KEY: str = "change-this-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60 * 8  # 8 hours

    # ── AI Providers ───────────────────────────────────────────────────────
    GEMINI_API_KEY: Optional[str] = None
    OPENAI_API_KEY: Optional[str] = None
    ANTHROPIC_API_KEY: Optional[str] = None
    OPENROUTER_API_KEY: Optional[str] = None

    # ── Email (Resend) ─────────────────────────────────────────────────────
    RESEND_API_KEY:    Optional[str] = None
    RESEND_FROM_EMAIL: str = "noreply@yourdomain.com"
    RESEND_FROM_NAME:  str = "Character Career Blueprint"

    # ── Frontend ───────────────────────────────────────────────────────────
    FRONTEND_BASE_URL: str = "http://localhost:3000"

    # ── External Links (configurable from env) ─────────────────────────────
    MBTI_EXTERNAL_URL: str = "https://www.16personalities.com/"
    HD_EXTERNAL_URL: str = "https://www.jovianarchive.com/get_your_chart"

    # ── Payments on/off ────────────────────────────────────────────────────
    # True (default) = the normal rules: a paid Payment is required to submit a
    # blueprint, and tier2 unlocks the Habit Tracker. False = demo phase: every
    # signed-in account may submit and use the tracker, and the pricing UI is
    # hidden. The Mayar code, tables and admin page stay in place so payments can
    # be switched back on by flipping this one setting. Keep True in production
    # until payments are intentionally off.
    PAYMENTS_ENABLED: bool = True

    # Which checkout is used when payments are on. 'dummy' is a test checkout for
    # user testing: no money moves and anyone can "pay". It is refused when
    # ENVIRONMENT=production. Dummy purchases grant nothing under 'mayar'.
    PAYMENT_PROVIDER: Literal["mayar", "dummy"] = "mayar"
    # Dummy provider only: also show the account link on the checkout page, so
    # testers don't need email delivery. While on, a tester can claim any email
    # address that has no account yet.
    DUMMY_CLAIM_LINK_ON_SCREEN: bool = True

    # ── Mayar.id Payment Gateway ────────────────────────────────────────────
    MAYAR_API_KEY:    Optional[str] = None
    MAYAR_PRODUCTION: bool          = False  # False = sandbox (api.mayar.club)

    # Tier pricing in IDR
    TIER1_PRICE: int = 149_000   # Career Blueprint only
    TIER2_PRICE: int = 299_000   # Career Blueprint + Habit Tracker

    # ── Testing ────────────────────────────────────────────────────────────
    # When true, every logged-in user is treated as tier2-entitled for the
    # Habit Tracker ONLY — does not affect the /create submission payment
    # gate (app/api/routes/submissions.py), which still requires a real paid
    # Payment row. Must default False; only flip in a local/dev .env.
    DEV_UNLOCK_HABIT_TRACKER: bool = False

    # ── CORS ───────────────────────────────────────────────────────────────
    ALLOWED_ORIGINS: list[str] = [
        "http://localhost:3000",
        "http://localhost:80",
        "http://localhost",
    ]

    @model_validator(mode="after")
    def _no_dummy_payments_in_production(self) -> "Settings":
        if self.ENVIRONMENT.lower() == "production" and self.PAYMENT_PROVIDER == "dummy":
            raise ValueError("PAYMENT_PROVIDER=dummy is not allowed when ENVIRONMENT=production")
        return self


settings = Settings()
