from decimal import Decimal

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_superadmin
from app.models.category import Category
from app.models.order import Order, OrderStatus
from app.models.product import Product
from app.models.user import User, UserRole

router = APIRouter(prefix="/analytics", tags=["Admin Analytics"])


class PlatformAnalyticsOut(BaseModel):
    """Platform-wide summary metrics for SuperAdmin."""

    total_orders: int
    delivered_orders: int
    new_orders: int
    total_revenue: Decimal
    delivered_revenue: Decimal
    active_users: int
    active_sellers: int
    active_customers: int
    total_products: int
    total_categories: int


@router.get("/overview", response_model=PlatformAnalyticsOut)
async def get_platform_analytics(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_superadmin),
) -> PlatformAnalyticsOut:
    """Return platform-wide orders, revenue, and active user metrics."""
    total_orders = int(await db.scalar(select(func.count(Order.id))) or 0)
    delivered_orders = int(
        await db.scalar(
            select(func.count(Order.id)).where(Order.status == OrderStatus.DELIVERED)
        )
        or 0
    )
    new_orders = int(
        await db.scalar(
            select(func.count(Order.id)).where(Order.status == OrderStatus.NEW)
        )
        or 0
    )
    total_revenue = (
        await db.scalar(
            select(func.coalesce(func.sum(Order.total_amount), 0)).where(
                Order.status != OrderStatus.CANCELLED
            )
        )
        or Decimal("0.00")
    )
    delivered_revenue = (
        await db.scalar(
            select(func.coalesce(func.sum(Order.total_amount), 0)).where(
                Order.status == OrderStatus.DELIVERED
            )
        )
        or Decimal("0.00")
    )
    active_users = int(
        await db.scalar(select(func.count(User.id)).where(User.is_active.is_(True)))
        or 0
    )
    active_sellers = int(
        await db.scalar(
            select(func.count(User.id)).where(
                User.is_active.is_(True), User.role == UserRole.SELLER
            )
        )
        or 0
    )
    active_customers = int(
        await db.scalar(
            select(func.count(User.id)).where(
                User.is_active.is_(True), User.role == UserRole.CUSTOMER
            )
        )
        or 0
    )
    total_products = int(await db.scalar(select(func.count(Product.id))) or 0)
    total_categories = int(await db.scalar(select(func.count(Category.id))) or 0)

    return PlatformAnalyticsOut(
        total_orders=total_orders,
        delivered_orders=delivered_orders,
        new_orders=new_orders,
        total_revenue=total_revenue,
        delivered_revenue=delivered_revenue,
        active_users=active_users,
        active_sellers=active_sellers,
        active_customers=active_customers,
        total_products=total_products,
        total_categories=total_categories,
    )
