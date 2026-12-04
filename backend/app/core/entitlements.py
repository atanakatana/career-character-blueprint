from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.payment import Payment
from app.models.user import User
from app.services.checkout import counted_providers

# The Habit Tracker is a Blueprint + Tracker (tier2) perk — see the pricing
# copy in frontend/src/components/landing/PricingSection.tsx. tier1 ("Solo
# Quest") explicitly lists it as locked.
HABIT_TRACKER_TIER = "tier2"


async def get_paid_tier(db: AsyncSession, user: User) -> str | None:
    """Highest tier this account has a *paid* Payment for, or None.

    A payment counts when it is bound to the account through its claim link.
    Rows paid before claim links existed (claim_required=False) still count by
    email address. Test purchases count only under PAYMENT_PROVIDER=dummy.

    tier2 is a superset of tier1's entitlements, so if a customer somehow
    has both (e.g. bought tier1, later upgraded), tier2 wins.

    If settings.PAYMENTS_ENABLED is off (demo phase), everyone is tier2.

    If settings.DEV_UNLOCK_HABIT_TRACKER is on, skip the Payment lookup
    entirely and report tier2 for anyone — local/testing convenience only,
    never set outside a dev .env. Does not touch the real payment gate in
    submissions.py.
    """
    if not settings.PAYMENTS_ENABLED or settings.DEV_UNLOCK_HABIT_TRACKER:
        return "tier2"

    result = await db.execute(
        select(Payment.tier).where(
            Payment.status == "paid",
            Payment.provider.in_(counted_providers()),
            or_(
                Payment.claimed_user_id == user.id,
                and_(Payment.claim_required.is_(False), Payment.email == user.email.lower().strip()),
            ),
        )
    )
    tiers = {row[0] for row in result.all()}
    if "tier2" in tiers:
        return "tier2"
    if "tier1" in tiers:
        return "tier1"
    return None


async def has_habit_tracker_access(db: AsyncSession, user: User) -> bool:
    return await get_paid_tier(db, user) == HABIT_TRACKER_TIER
