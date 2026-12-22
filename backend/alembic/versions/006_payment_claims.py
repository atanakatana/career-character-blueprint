"""Payment provider and one-time claim links.

Adds to `payments` the provider a purchase came from and the fields that bind a
purchase to one account. Nothing is dropped or retyped.

Data migration:
- rows created by the old development mock (`mock-…`) or by
  scripts/grant_demo_payment.py (`manual-demo-…`) are marked `provider='dummy'`,
  so they grant nothing while PAYMENT_PROVIDER is `mayar`;
- rows already paid get `claim_required=false`, so the accounts that use them
  today keep their access through the email match.

Rollback: `alembic downgrade 005` drops only the new columns. The account
bindings in them are lost, and the old code goes back to matching by email.
Back up the database first. Run the downgrade while this version is still
deployed, then deploy the previous one (see DEPLOYMENT.md).

Revision ID: 006
Revises: 005
Create Date: 2026-12-04
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "006"
down_revision = "005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("payments", sa.Column("provider", sa.String(20), nullable=False, server_default="mayar"))
    op.add_column("payments", sa.Column("claim_required", sa.Boolean(), nullable=False, server_default=sa.true()))
    op.add_column("payments", sa.Column("claim_token_hash", sa.String(64), nullable=True))
    op.add_column("payments", sa.Column("claim_expires_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("payments", sa.Column("claimed_user_id", UUID(as_uuid=True), nullable=True))
    op.add_column("payments", sa.Column("claimed_at", sa.DateTime(timezone=True), nullable=True))
    op.create_foreign_key(
        "fk_payments_claimed_user_id", "payments", "users",
        ["claimed_user_id"], ["id"], ondelete="SET NULL",
    )
    op.create_index("ix_payments_claimed_user_id", "payments", ["claimed_user_id"])
    op.create_index("ix_payments_claim_token_hash", "payments", ["claim_token_hash"], unique=True)

    op.execute(
        "UPDATE payments SET provider = 'dummy' "
        "WHERE mayar_product_id LIKE 'mock-%' OR mayar_product_id LIKE 'manual-demo-%'"
    )
    op.execute("UPDATE payments SET claim_required = false WHERE status = 'paid'")


def downgrade() -> None:
    op.drop_index("ix_payments_claim_token_hash", table_name="payments")
    op.drop_index("ix_payments_claimed_user_id", table_name="payments")
    op.drop_constraint("fk_payments_claimed_user_id", "payments", type_="foreignkey")
    for column in ("claimed_at", "claimed_user_id", "claim_expires_at",
                   "claim_token_hash", "claim_required", "provider"):
        op.drop_column("payments", column)
