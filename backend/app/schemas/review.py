from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from app.schemas.common import ORMBase


class ReviewCreate(BaseModel):
    """Verified product review payload (1-5 stars + optional text)."""

    product_id: int
    rating: int = Field(..., ge=1, le=5)
    comment: Optional[str] = Field(None, max_length=2000)


class ReviewAuthorOut(ORMBase):
    """Minimal reviewer identity."""

    id: int
    full_name: str


class ReviewOut(ORMBase):
    """Product review response."""

    id: int
    user_id: int
    product_id: int
    order_id: int
    rating: int
    comment: Optional[str] = None
    user: Optional[ReviewAuthorOut] = None
    created_at: datetime
    updated_at: datetime


class ReviewEligibilityOut(BaseModel):
    """Indicates whether the current customer can submit a review for a product."""

    product_id: int
    can_review: bool
    has_reviewed: bool
    eligible_order_id: Optional[int] = None
    reason: Optional[str] = None
