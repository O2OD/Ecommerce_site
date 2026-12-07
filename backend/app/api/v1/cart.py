from decimal import Decimal
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.cart import CartItem
from app.models.product import Product
from app.models.user import User
from app.schemas.cart import CartItemAdd, CartItemOut, CartItemUpdate, CartResponse
from app.schemas.common import MessageResponse
from app.services.product_service import serialize_products

router = APIRouter(prefix="/cart", tags=["Cart"])


async def _build_cart_response(db: AsyncSession, user_id: int) -> CartResponse:
    stmt = (
        select(CartItem)
        .where(CartItem.user_id == user_id)
        .options(selectinload(CartItem.product).selectinload(Product.seller))
        .order_by(CartItem.created_at.desc())
    )
    rows = list((await db.execute(stmt)).scalars().all())
    products = [r.product for r in rows]
    serialized_products = await serialize_products(db, products)
    product_map = {p.id: p for p in serialized_products}

    items: List[CartItemOut] = []
    total_items = 0
    total_amount = Decimal("0.00")

    for r in rows:
        prod_out = product_map[r.product_id]
        subtotal = (prod_out.price * r.quantity).quantize(Decimal("0.01"))
        total_items += r.quantity
        total_amount += subtotal
        items.append(
            CartItemOut(
                id=r.id,
                product_id=r.product_id,
                quantity=r.quantity,
                subtotal=subtotal,
                product=prod_out,
                created_at=r.created_at,
                updated_at=r.updated_at,
            )
        )

    return CartResponse(
        items=items,
        total_items=total_items,
        total_amount=total_amount,
    )


@router.get("", response_model=CartResponse)
async def get_cart(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CartResponse:
    """Get the authenticated user's persistent cart."""
    return await _build_cart_response(db, current_user.id)


@router.post("", response_model=CartResponse, status_code=status.HTTP_201_CREATED)
async def add_to_cart(
    payload: CartItemAdd,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CartResponse:
    """Add a product to cart or increase its quantity."""
    stmt_prod = (
        select(Product)
        .where(Product.id == payload.product_id)
        .options(selectinload(Product.seller))
    )
    product = (await db.execute(stmt_prod)).scalar_one_or_none()
    if product is None or not product.is_active or not product.seller.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    stmt = select(CartItem).where(
        CartItem.user_id == current_user.id,
        CartItem.product_id == payload.product_id,
    )
    item = (await db.execute(stmt)).scalar_one_or_none()
    new_qty = (item.quantity if item else 0) + payload.quantity
    if new_qty > product.stock:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Requested quantity exceeds available stock ({product.stock})",
        )

    if item is None:
        item = CartItem(
            user_id=current_user.id,
            product_id=payload.product_id,
            quantity=payload.quantity,
        )
        db.add(item)
    else:
        item.quantity = new_qty

    await db.commit()
    return await _build_cart_response(db, current_user.id)


@router.patch("/{product_id}", response_model=CartResponse)
async def update_cart_item(
    product_id: int,
    payload: CartItemUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CartResponse:
    """Update exact quantity of an item in the cart."""
    stmt = select(CartItem).where(
        CartItem.user_id == current_user.id,
        CartItem.product_id == product_id,
    )
    item = (await db.execute(stmt)).scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not in cart")

    stmt_prod = (
        select(Product)
        .where(Product.id == product_id)
        .options(selectinload(Product.seller))
    )
    product = (await db.execute(stmt_prod)).scalar_one_or_none()
    if product is None or not product.is_active or not product.seller.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product unavailable")
    if payload.quantity > product.stock:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Requested quantity exceeds available stock ({product.stock})",
        )

    item.quantity = payload.quantity
    await db.commit()
    return await _build_cart_response(db, current_user.id)


@router.delete("/{product_id}", response_model=CartResponse)
async def remove_from_cart(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CartResponse:
    """Remove a product from the cart."""
    await db.execute(
        delete(CartItem).where(
            CartItem.user_id == current_user.id,
            CartItem.product_id == product_id,
        )
    )
    await db.commit()
    return await _build_cart_response(db, current_user.id)


@router.delete("", response_model=MessageResponse)
async def clear_cart(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    """Clear all items from the user's cart."""
    await db.execute(delete(CartItem).where(CartItem.user_id == current_user.id))
    await db.commit()
    return MessageResponse(detail="Cart cleared")
