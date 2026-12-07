from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.product import Product
from app.models.user import User
from app.models.wishlist import WishlistItem
from app.schemas.common import MessageResponse
from app.schemas.wishlist import WishlistItemOut, WishlistResponse, WishlistToggleResponse
from app.services.product_service import serialize_products

router = APIRouter(prefix="/wishlist", tags=["Wishlist (Saralanganlar)"])


@router.get("", response_model=WishlistResponse)
async def get_wishlist(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> WishlistResponse:
    """Get user's persistent wishlist / favorites."""
    stmt = (
        select(WishlistItem)
        .where(WishlistItem.user_id == current_user.id)
        .options(selectinload(WishlistItem.product).selectinload(Product.seller))
        .order_by(WishlistItem.created_at.desc())
    )
    rows = list((await db.execute(stmt)).scalars().all())
    active_rows = [
        r
        for r in rows
        if r.product and r.product.is_active and r.product.seller and r.product.seller.is_active
    ]
    products = [r.product for r in active_rows]
    serialized = await serialize_products(db, products)
    product_map = {p.id: p for p in serialized}

    items: List[WishlistItemOut] = [
        WishlistItemOut(
            id=r.id,
            product_id=r.product_id,
            product=product_map[r.product_id],
            created_at=r.created_at,
        )
        for r in active_rows
    ]
    return WishlistResponse(items=items, total=len(items))


@router.post("/{product_id}/toggle", response_model=WishlistToggleResponse)
async def toggle_wishlist(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> WishlistToggleResponse:
    """Toggle a product in the user's wishlist."""
    stmt_prod = (
        select(Product)
        .where(Product.id == product_id)
        .options(selectinload(Product.seller))
    )
    product = (await db.execute(stmt_prod)).scalar_one_or_none()
    if product is None or not product.is_active or not product.seller.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    stmt = select(WishlistItem).where(
        WishlistItem.user_id == current_user.id,
        WishlistItem.product_id == product_id,
    )
    existing = (await db.execute(stmt)).scalar_one_or_none()
    if existing is not None:
        await db.delete(existing)
        await db.commit()
        return WishlistToggleResponse(product_id=product_id, in_wishlist=False)

    item = WishlistItem(user_id=current_user.id, product_id=product_id)
    db.add(item)
    await db.commit()
    return WishlistToggleResponse(product_id=product_id, in_wishlist=True)


@router.delete("/{product_id}", response_model=MessageResponse)
async def remove_from_wishlist(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    """Remove a product from the wishlist."""
    await db.execute(
        delete(WishlistItem).where(
            WishlistItem.user_id == current_user.id,
            WishlistItem.product_id == product_id,
        )
    )
    await db.commit()
    return MessageResponse(detail="Removed from wishlist")
