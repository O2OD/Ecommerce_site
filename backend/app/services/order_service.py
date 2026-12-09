from collections import defaultdict
from datetime import datetime, timezone
from decimal import Decimal
from typing import Dict, List

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.cart import CartItem
from app.models.notification import Notification
from app.models.order import Order, OrderItem, OrderStatus
from app.models.product import Product
from app.models.user import User, UserRole
from app.schemas.notification import NotificationOut
from app.schemas.order import OrderCheckoutRequest
from app.websockets.manager import ws_manager

SELLER_ALLOWED_TRANSITIONS: Dict[OrderStatus, set[OrderStatus]] = {
    OrderStatus.NEW: {OrderStatus.CONFIRMED, OrderStatus.CANCELLED},
    OrderStatus.CONFIRMED: {OrderStatus.DELIVERING, OrderStatus.CANCELLED},
    OrderStatus.DELIVERING: {OrderStatus.DELIVERED, OrderStatus.CANCELLED},
    OrderStatus.DELIVERED: set(),
    OrderStatus.CANCELLED: set(),
}


async def _push_notifications_after_commit(notifications: List[Notification]) -> None:
    for notif in notifications:
        payload = NotificationOut.model_validate(notif).model_dump(mode="json")
        await ws_manager.send_user_notification(
            notif.user_id,
            {"event": "notification", "notification": payload},
        )


async def checkout_cart(
    db: AsyncSession,
    customer: User,
    payload: OrderCheckoutRequest,
) -> List[Order]:
    """Convert customer's cart items into per-seller Orders, decrement stock, and notify sellers."""
    cart_stmt = (
        select(CartItem)
        .where(CartItem.user_id == customer.id)
        .order_by(CartItem.id)
        .with_for_update()
    )
    cart_items = list((await db.execute(cart_stmt)).scalars().all())
    if not cart_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your cart is empty",
        )

    product_ids = [ci.product_id for ci in cart_items]
    products_stmt = (
        select(Product)
        .where(Product.id.in_(product_ids))
        .options(selectinload(Product.seller))
        .with_for_update()
    )
    products_map = {
        p.id: p for p in (await db.execute(products_stmt)).scalars().all()
    }

    items_by_seller: Dict[int, List[tuple[CartItem, Product]]] = defaultdict(list)
    for ci in cart_items:
        product = products_map.get(ci.product_id)
        if not product or not product.is_active or not product.seller.is_active:
            title_label = product.title.get("uz") if product and product.title else f"#{ci.product_id}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Product '{title_label}' is unavailable",
            )
        if product.stock < ci.quantity:
            title_label = product.title.get("uz") if product.title else f"#{product.id}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for '{title_label}' (available: {product.stock})",
            )
        items_by_seller[product.seller_id].append((ci, product))

    created_orders: List[Order] = []
    pending_notifications: List[Notification] = []

    for seller_id, seller_pairs in items_by_seller.items():
        total_amount = Decimal("0.00")
        order = Order(
            customer_id=customer.id,
            seller_id=seller_id,
            status=OrderStatus.NEW,
            city=payload.city.strip(),
            district=payload.district.strip(),
            phone=payload.phone,
            comment=payload.comment,
            total_amount=Decimal("0.00"),
        )
        db.add(order)
        await db.flush()

        for ci, product in seller_pairs:
            line_total = (product.price * ci.quantity).quantize(Decimal("0.01"))
            total_amount += line_total
            product.stock -= ci.quantity

            order_item = OrderItem(
                order_id=order.id,
                product_id=product.id,
                quantity=ci.quantity,
                unit_price=product.price,
                total_price=line_total,
                product_title_snapshot=product.title,
            )
            db.add(order_item)

        order.total_amount = total_amount
        created_orders.append(order)

        notif = Notification(
            user_id=seller_id,
            type="NEW_ORDER",
            title="New Order Received",
            message=f"New order #{order.id} from {customer.full_name}. Call {payload.phone} to confirm delivery.",
            data={"order_id": order.id, "customer_phone": payload.phone},
        )
        db.add(notif)
        pending_notifications.append(notif)

    await db.execute(delete(CartItem).where(CartItem.user_id == customer.id))
    await db.commit()

    order_ids = [o.id for o in created_orders]
    loaded_stmt = (
        select(Order)
        .where(Order.id.in_(order_ids))
        .options(
            selectinload(Order.items),
            selectinload(Order.customer),
            selectinload(Order.seller),
        )
        .order_by(Order.id)
    )
    loaded_orders = list((await db.execute(loaded_stmt)).scalars().all())
    for notif in pending_notifications:
        await db.refresh(notif)
    await _push_notifications_after_commit(pending_notifications)
    return loaded_orders


async def update_order_status(
    db: AsyncSession,
    order_id: int,
    new_status: OrderStatus,
    actor: User,
) -> Order:
    """Update order status with RBAC checks, stock restoration on cancel, and DELIVERED review unlock."""
    stmt = (
        select(Order)
        .where(Order.id == order_id)
        .options(
            selectinload(Order.items),
            selectinload(Order.customer),
            selectinload(Order.seller),
        )
        .with_for_update()
    )
    order = (await db.execute(stmt)).scalar_one_or_none()
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    if actor.role == UserRole.CUSTOMER:
        if order.customer_id != actor.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your order")
        if new_status != OrderStatus.CANCELLED or order.status != OrderStatus.NEW:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Customers can only cancel orders while status is NEW",
            )
    elif actor.role == UserRole.SELLER:
        if order.seller_id != actor.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your order")
        if new_status not in SELLER_ALLOWED_TRANSITIONS[order.status]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot transition order from {order.status.value} to {new_status.value}",
            )
    elif actor.role == UserRole.SUPERADMIN:
        if new_status not in SELLER_ALLOWED_TRANSITIONS[order.status]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot transition order from {order.status.value} to {new_status.value}",
            )
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")

    pending_notifications: List[Notification] = []

    if new_status == OrderStatus.CANCELLED:
        product_ids = [item.product_id for item in order.items]
        products_map = {
            p.id: p
            for p in (
                await db.execute(
                    select(Product).where(Product.id.in_(product_ids)).with_for_update()
                )
            )
            .scalars()
            .all()
        }
        for item in order.items:
            if item.product_id in products_map:
                products_map[item.product_id].stock += item.quantity

        target_user_id = order.seller_id if actor.id == order.customer_id else order.customer_id
        cancel_notif = Notification(
            user_id=target_user_id,
            type="ORDER_CANCELLED",
            title="Order Cancelled",
            message=f"Order #{order.id} has been cancelled.",
            data={"order_id": order.id},
        )
        db.add(cancel_notif)
        pending_notifications.append(cancel_notif)

    elif new_status == OrderStatus.DELIVERED:
        order.delivered_at = datetime.now(timezone.utc)
        product_ids = [item.product_id for item in order.items]
        delivered_notif = Notification(
            user_id=order.customer_id,
            type="ORDER_DELIVERED",
            title="Order Delivered",
            message=f"Your order #{order.id} has been delivered! Please rate your purchase",
            data={
                "order_id": order.id,
                "product_ids": product_ids,
                "review_unlocked": True,
            },
        )
        db.add(delivered_notif)
        pending_notifications.append(delivered_notif)

    else:
        status_notif = Notification(
            user_id=order.customer_id,
            type="ORDER_STATUS_UPDATED",
            title="Order Status Updated",
            message=f"Your order #{order.id} status is now {new_status.value}.",
            data={"order_id": order.id, "status": new_status.value},
        )
        db.add(status_notif)
        pending_notifications.append(status_notif)

    order.status = new_status
    await db.commit()
    await db.refresh(order)
    for notif in pending_notifications:
        await db.refresh(notif)

    await _push_notifications_after_commit(pending_notifications)
    return order
