from pydantic import BaseModel, EmailStr, Field
from typing import Literal, Optional
from datetime import datetime
from uuid import UUID


# ── Request schemas ───────────────────────────────────────────────────────────

class PaymentCreateRequest(BaseModel):
    email: EmailStr   # the account link goes here, so it must be a real address
    tier:  str        # 'tier1' | 'tier2'


class DummyConfirmRequest(BaseModel):
    order_id: str = Field(..., max_length=64)
    outcome:  Literal["paid", "failed", "cancelled"]


class ClaimRequest(BaseModel):
    token: str = Field(..., min_length=1, max_length=200)


class RecoverRequest(BaseModel):
    email: EmailStr


# ── Response schemas ──────────────────────────────────────────────────────────

class PaymentCreateResponse(BaseModel):
    order_id:    str
    payment_url: str
    tier:        str
    amount:      int


class DummyConfirmResponse(BaseModel):
    status:    str
    claim_url: Optional[str] = None


class OrderResponse(BaseModel):
    order_id:     str
    tier:         str
    amount:       int
    status:       str   # pending | paid | failed | cancelled | expired
    claimed:      bool
    email_masked: str
    test_mode:    bool


class ClaimLookupResponse(BaseModel):
    email:       str
    tier:        str
    has_account: bool


class ClaimResponse(BaseModel):
    tier: str


class PaymentStatusResponse(BaseModel):
    has_valid_payment: bool
    tier:              Optional[str]    = None
    paid_at:           Optional[str]    = None


class PaymentAdminItem(BaseModel):
    id:               UUID
    created_at:       datetime
    email:            str
    tier:             str
    status:           str
    amount:           int
    provider:         str
    claimed_at:       Optional[datetime]
    mayar_product_id: Optional[str]
    payment_url:      Optional[str]
    paid_at:          Optional[datetime]

    model_config = {"from_attributes": True}


# ── Webhook payload (from Mayar.id) ──────────────────────────────────────────
# Mayar sends POST with Content-Type: application/json
# Event field is 'payment.received' for completed payments

class MayarWebhookData(BaseModel):
    id:             Optional[str]   = None
    status:         Optional[bool]  = None   # true = paid
    customerEmail:  Optional[str]   = None
    customerName:   Optional[str]   = None
    productId:      Optional[str]   = None
    productName:    Optional[str]   = None
    amount:         Optional[int]   = None
    merchantEmail:  Optional[str]   = None

    model_config = {"extra": "allow"}  # accept any extra Mayar fields


class MayarWebhookPayload(BaseModel):
    event: Optional[str]            = None
    data:  Optional[MayarWebhookData] = None

    model_config = {"extra": "allow"}
