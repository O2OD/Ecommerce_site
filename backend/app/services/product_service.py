from typing import Dict, List, Sequence, Tuple

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.cart import CartItem
from app.models.order import Order, OrderItem, OrderStatus
from app.models.product import Product
from app.schemas.product import ProductOut, SellerBriefOut


async def get_social_proof_counts(
    db: AsyncSession,
    product_ids: Sequence[int],
) -> Tuple[Dict[int, int], Dict[int, int]]:
    """Fetch real-time in_carts_count and sold_count for a batch of products."""
    if not product_ids:
        return {}, {}

    carts_stmt = (
        select(CartItem.product_id, func.count(CartItem.id))
        .where(CartItem.product_id.in_(product_ids))
        .group_by(CartItem.product_id)
    )
    carts_res = await db.execute(carts_stmt)
    in_carts_map: Dict[int, int] = {pid: int(cnt) for pid, cnt in carts_res.all()}

    sold_stmt = (
        select(OrderItem.product_id, func.coalesce(func.sum(OrderItem.quantity), 0))
        .join(Order, Order.id == OrderItem.order_id)
        .where(
            OrderItem.product_id.in_(product_ids),
            Order.status == OrderStatus.DELIVERED,
        )
        .group_by(OrderItem.product_id)
    )
    sold_res = await db.execute(sold_stmt)
    sold_map: Dict[int, int] = {pid: int(total) for pid, total in sold_res.all()}

    return in_carts_map, sold_map


async def serialize_products(
    db: AsyncSession,
    products: Sequence[Product],
) -> List[ProductOut]:
    """Serialize Product ORM instances with real-time social proof counters."""
    product_ids = [p.id for p in products]
    in_carts_map, sold_map = await get_social_proof_counts(db, product_ids)

    result: List[ProductOut] = []
    for p in products:
        seller_brief = None
        if "seller" in p.__dict__ and p.seller is not None:
            seller_brief = SellerBriefOut.model_validate(p.seller)

        result.append(
            ProductOut(
                id=p.id,
                seller_id=p.seller_id,
                category_id=p.category_id,
                title=p.title,
                description=p.description,
                price=p.price,
                old_price=p.old_price,
                stock=p.stock,
                images=p.images or [],
                attributes=p.attributes or {},
                rating_avg=p.rating_avg,
                reviews_count=p.reviews_count,
                in_carts_count=in_carts_map.get(p.id, 0),
                sold_count=sold_map.get(p.id, 0),
                is_active=p.is_active,
                seller=seller_brief,
                created_at=p.created_at,
                updated_at=p.updated_at,
            )
        )
    return result
