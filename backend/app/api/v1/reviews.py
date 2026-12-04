import math

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.review import Review
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.review import ReviewCreate, ReviewEligibilityOut, ReviewOut
from app.services.review_service import check_review_eligibility, create_verified_review

router = APIRouter(prefix="/reviews", tags=["Reviews"])


@router.get("/product/{product_id}", response_model=PaginatedResponse[ReviewOut])
async def list_product_reviews(
    product_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> PaginatedResponse[ReviewOut]:
    """List verified reviews for a product."""
    total = int(
        await db.scalar(select(func.count(Review.id)).where(Review.product_id == product_id)) or 0
    )
    stmt = (
        select(Review)
        .where(Review.product_id == product_id)
        .options(selectinload(Review.user))
        .order_by(Review.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    reviews = (await db.execute(stmt)).scalars().all()
    return PaginatedResponse[ReviewOut](
        items=[ReviewOut.model_validate(r) for r in reviews],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, math.ceil(total / page_size)),
    )


@router.get("/eligibility/{product_id}", response_model=ReviewEligibilityOut)
async def get_review_eligibility(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReviewEligibilityOut:
    """Check whether the authenticated customer has unlocked review capability for this product."""
    return await check_review_eligibility(db, current_user.id, product_id)


@router.post("", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
async def submit_review(
    payload: ReviewCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReviewOut:
    """Submit a verified 1-5 star review (requires a DELIVERED order for this product)."""
    review = await create_verified_review(db, current_user, payload)
    return ReviewOut.model_validate(review)
