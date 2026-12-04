from datetime import datetime
from typing import Optional
from uuid import UUID, uuid4

from sqlalchemy import Boolean, String, Integer, DateTime, ForeignKey, Text, func, true
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.dialects.postgresql import JSONB

from app.database import Base


class Payment(Base):
    __tablename__ = "payments"

    id:              Mapped[UUID]              = mapped_column(primary_key=True, default=uuid4)
    created_at:      Mapped[datetime]          = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at:      Mapped[datetime]          = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Customer
    email:           Mapped[str]               = mapped_column(String(255), nullable=False, index=True)
    tier:            Mapped[str]               = mapped_column(String(20),  nullable=False)

    # Payment state
    status:          Mapped[str]               = mapped_column(String(20),  nullable=False, default="pending")
    amount:          Mapped[int]               = mapped_column(Integer(),   nullable=False)

    # Who took the money: 'mayar', or 'dummy' for test checkouts that move none.
    provider:        Mapped[str]               = mapped_column(String(20),  nullable=False, default="mayar", server_default="mayar")

    # Mayar.id references (the dummy provider fills them with its own order reference)
    mayar_product_id: Mapped[Optional[str]]    = mapped_column(String(255), nullable=True, unique=True)
    mayar_order_id:   Mapped[Optional[str]]    = mapped_column(String(255), nullable=True, index=True)
    payment_url:      Mapped[Optional[str]]    = mapped_column(Text(),      nullable=True)

    # Confirmation
    paid_at:          Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    webhook_payload:  Mapped[Optional[dict]]   = mapped_column(JSONB(),     nullable=True)

    # Account binding. A paid purchase is claimed once, through a one-time link.
    # claim_required=False marks rows paid before claim links existed: those
    # still entitle the account with the same email address.
    claim_required:   Mapped[bool]             = mapped_column(Boolean(), nullable=False, default=True, server_default=true())
    claim_token_hash: Mapped[Optional[str]]    = mapped_column(String(64), nullable=True, unique=True, index=True)
    claim_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    claimed_user_id:  Mapped[Optional[UUID]]   = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    claimed_at:       Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    def __repr__(self) -> str:
        return f"<Payment {self.id} email={self.email} tier={self.tier} status={self.status}>"
