from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_seller_or_superadmin, require_superadmin
from app.models.order import Order, OrderStatus
from app.models.user import User, UserRole
from app.schemas.order import OrderCheckoutRequest, OrderOut, OrderStatusUpdate
from app.services.order_service import checkout_cart, update_order_status

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post("/checkout", response_model=List[OrderOut], status_code=status.HTTP_201_CREATED)
async def checkout(
    payload: OrderCheckoutRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[OrderOut]:
    """Create order(s) from the user's cart with city, district, phone, and optional comment."""
    orders = await checkout_cart(db, current_user, payload)
    return [OrderOut.model_validate(o) for o in orders]


@router.get("/my", response_model=List[OrderOut])
async def list_my_orders(
    status_filter: Optional[OrderStatus] = Query(default=None, alias="status"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[OrderOut]:
    """List orders placed by the current customer."""
    stmt = (
        select(Order)
        .where(Order.customer_id == current_user.id)
        .options(
            selectinload(Order.items),
            selectinload(Order.customer),
            selectinload(Order.seller),
        )
        .order_by(Order.created_at.desc())
    )
    if status_filter is not None:
        stmt = stmt.where(Order.status == status_filter)
    orders = (await db.execute(stmt)).scalars().all()
    return [OrderOut.model_validate(o) for o in orders]


@router.get("/seller", response_model=List[OrderOut])
async def list_seller_orders(
    status_filter: Optional[OrderStatus] = Query(default=None, alias="status"),
    db: AsyncSession = Depends(get_db),
    seller: User = Depends(require_seller_or_superadmin),
) -> List[OrderOut]:
    """List orders belonging to the authenticated Seller (or SuperAdmin's own/all orders)."""
    stmt = (
        select(Order)
        .options(
            selectinload(Order.items),
            selectinload(Order.customer),
            selectinload(Order.seller),
        )
        .order_by(Order.created_at.desc())
    )
    if seller.role != UserRole.SUPERADMIN:
        stmt = stmt.where(Order.seller_id == seller.id)
    if status_filter is not None:
        stmt = stmt.where(Order.status == status_filter)
    orders = (await db.execute(stmt)).scalars().all()
    return [OrderOut.model_validate(o) for o in orders]


@router.get("/all", response_model=List[OrderOut])
async def list_all_orders_admin(
    status_filter: Optional[OrderStatus] = Query(default=None, alias="status"),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_superadmin),
) -> List[OrderOut]:
    """SuperAdmin lists all orders across the platform."""
    stmt = (
        select(Order)
        .options(
            selectinload(Order.items),
            selectinload(Order.customer),
            selectinload(Order.seller),
        )
        .order_by(Order.created_at.desc())
    )
    if status_filter is not None:
        stmt = stmt.where(Order.status == status_filter)
    orders = (await db.execute(stmt)).scalars().all()
    return [OrderOut.model_validate(o) for o in orders]


@router.get("/{order_id}", response_model=OrderOut)
async def get_order(
    order_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> OrderOut:
    """Get a single order (only accessible to its customer, seller, or SuperAdmin)."""
    stmt = (
        select(Order)
        .where(Order.id == order_id)
        .options(
            selectinload(Order.items),
            selectinload(Order.customer),
            selectinload(Order.seller),
        )
    )
    order = (await db.execute(stmt)).scalar_one_or_none()
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    if current_user.role != UserRole.SUPERADMIN and current_user.id not in (
        order.customer_id,
        order.seller_id,
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    return OrderOut.model_validate(order)


@router.patch("/{order_id}/status", response_model=OrderOut)
async def change_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> OrderOut:
    """Advance or cancel an order. Marking DELIVERED notifies customer & unlocks reviews."""
    order = await update_order_status(db, order_id, payload.status, current_user)
    return OrderOut.model_validate(order)
