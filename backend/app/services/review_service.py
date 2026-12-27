from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.order import Order, OrderItem, OrderStatus
from app.models.product import Product
from app.models.review import Review
from app.models.user import User
from app.schemas.review import ReviewCreate, ReviewEligibilityOut
 






async def check_review_eligibility(
    db: AsyncSession,
    user_id: int,
    product_id: int,
) -> ReviewEligibilityOut:
    """Verify if a user has a DELIVERED order for the product and has not already reviewed it."""
    product_exists = await db.scalar(select(Product.id).where(Product.id == product_id))
    if product_exists is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    existing_review = await db.scalar(
        select(Review.id).where(Review.user_id == user_id, Review.product_id == product_id)
    )
    if existing_review is not None:
        return ReviewEligibilityOut(
            product_id=product_id,
            can_review=False,
            has_reviewed=True,
            reason="You have already reviewed this product",
        )

    delivered_order_id = await db.scalar(
        select(Order.id)
        .join(OrderItem, OrderItem.order_id == Order.id)
        .where(
            Order.customer_id == user_id,
            Order.status == OrderStatus.DELIVERED,
            OrderItem.product_id == product_id,
        )
        .order_by(Order.delivered_at.desc(), Order.id.desc())
        .limit(1)
    )
    if delivered_order_id is None:
        return ReviewEligibilityOut(
            product_id=product_id,
            can_review=False,
            has_reviewed=False,
            reason="Only verified buyers with a DELIVERED order can submit a review",
        )

    return ReviewEligibilityOut(
        product_id=product_id,
        can_review=True,
        has_reviewed=False,
        eligible_order_id=int(delivered_order_id),
    )


async def create_verified_review(
    db: AsyncSession,
    user: User,
    payload: ReviewCreate,
) -> Review:
    """Create a product review only after verifying a DELIVERED purchase, then update rating_avg."""
    eligibility = await check_review_eligibility(db, user.id, payload.product_id)
    if eligibility.has_reviewed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=eligibility.reason,
        )
    if not eligibility.can_review or eligibility.eligible_order_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=eligibility.reason or "Review not allowed",
        )

    review = Review(
        user_id=user.id,
        product_id=payload.product_id,
        order_id=eligibility.eligible_order_id,
        rating=payload.rating,
        comment=payload.comment.strip() if payload.comment else None,
    )
    db.add(review)
    await db.flush()

    stats_stmt = select(
        func.coalesce(func.avg(Review.rating), 0.0),
        func.count(Review.id),
    ).where(Review.product_id == payload.product_id)
    avg_rating, count_reviews = (await db.execute(stats_stmt)).one()

    product = await db.get(Product, payload.product_id)
    if product is not None:
        product.rating_avg = round(float(avg_rating), 2)
        product.reviews_count = int(count_reviews)

    await db.commit()

    loaded = await db.execute(
        select(Review).where(Review.id == review.id).options(selectinload(Review.user))
    )
    return loaded.scalar_one()
