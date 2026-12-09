import math
from decimal import Decimal
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.dependencies import get_current_user_optional, require_seller_or_superadmin
from app.models.category import Category
from app.models.order import OrderItem
from app.models.product import Product
from app.models.user import User, UserRole
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.product import ImageUploadResponse, ProductCreate, ProductOut, ProductUpdate
from app.services.image_service import save_product_images_as_webp
from app.services.product_service import serialize_products

router = APIRouter(prefix="/products", tags=["Products"])


async def _collect_descendant_category_ids(db: AsyncSession, root_category_id: int) -> List[int]:
    """Return root_category_id plus all nested descendant category IDs."""
    all_cats = (await db.execute(select(Category.id, Category.parent_id))).all()
    children_map: dict[Optional[int], List[int]] = {}
    for cid, pid in all_cats:
        children_map.setdefault(pid, []).append(cid)

    ids: List[int] = []
    visited: set[int] = set()
    stack = [root_category_id]
    while stack:
        current = stack.pop()
        if current in visited:
            continue
        visited.add(current)
        ids.append(current)
        stack.extend(children_map.get(current, []))
    return ids


@router.get("", response_model=PaginatedResponse[ProductOut])
async def list_products(
    category_id: Optional[int] = Query(default=None),
    seller_id: Optional[int] = Query(default=None),
    search: Optional[str] = Query(default=None, min_length=1, max_length=120),
    min_price: Optional[Decimal] = Query(default=None, ge=0),
    max_price: Optional[Decimal] = Query(default=None, ge=0),
    in_stock: bool = Query(default=False),
    sort_by: str = Query(default="newest", pattern=r"^(newest|price_asc|price_desc|rating)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> PaginatedResponse[ProductOut]:
    """Public catalog listing with filtering, multilingual search, and real-time social proof."""
    filters = [Product.is_active.is_(True), User.is_active.is_(True)]

    if category_id is not None:
        cat_ids = await _collect_descendant_category_ids(db, category_id)
        filters.append(Product.category_id.in_(cat_ids))
    if seller_id is not None:
        filters.append(Product.seller_id == seller_id)
    if min_price is not None:
        filters.append(Product.price >= min_price)
    if max_price is not None:
        filters.append(Product.price <= max_price)
    if in_stock:
        filters.append(Product.stock > 0)
    if search:
        pattern = f"%{search.strip()}%"
        filters.append(
            or_(
                cast(Product.title, String).ilike(pattern),
                cast(Product.description, String).ilike(pattern),
            )
        )

    total = int(
        await db.scalar(
            select(func.count(Product.id)).join(User, Product.seller_id == User.id).where(*filters)
        )
        or 0
    )

    order_clause = {
        "newest": Product.created_at.desc(),
        "price_asc": Product.price.asc(),
        "price_desc": Product.price.desc(),
        "rating": Product.rating_avg.desc(),
    }[sort_by]

    stmt = (
        select(Product)
        .join(User, Product.seller_id == User.id)
        .where(*filters)
        .options(selectinload(Product.seller))
        .order_by(order_clause, Product.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    products = list((await db.execute(stmt)).scalars().all())
    items = await serialize_products(db, products)
    pages = max(1, math.ceil(total / page_size))

    return PaginatedResponse[ProductOut](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


@router.get("/my", response_model=PaginatedResponse[ProductOut])
async def list_my_products(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    seller: User = Depends(require_seller_or_superadmin),
) -> PaginatedResponse[ProductOut]:
    """List products owned by the authenticated Seller, or all platform products for SuperAdmin."""
    filters = [] if seller.role == UserRole.SUPERADMIN else [Product.seller_id == seller.id]
    total = int(
        await db.scalar(select(func.count(Product.id)).where(*filters)) or 0
    )
    stmt = (
        select(Product)
        .where(*filters)
        .options(selectinload(Product.seller))
        .order_by(Product.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    products = list((await db.execute(stmt)).scalars().all())
    items = await serialize_products(db, products)
    pages = max(1, math.ceil(total / page_size))

    return PaginatedResponse[ProductOut](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


@router.get("/{product_id}", response_model=ProductOut)
async def get_product(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
) -> ProductOut:
    """Get product detail with real-time in_carts_count and sold_count social proof."""
    stmt = (
        select(Product)
        .where(Product.id == product_id)
        .options(selectinload(Product.seller))
    )
    product = (await db.execute(stmt)).scalar_one_or_none()
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    is_owner_or_admin = current_user is not None and (
        current_user.role == UserRole.SUPERADMIN or current_user.id == product.seller_id
    )
    if not is_owner_or_admin and (not product.is_active or not product.seller.is_active):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    serialized = await serialize_products(db, [product])
    return serialized[0]


@router.post("/upload-images", response_model=ImageUploadResponse)
async def upload_product_images(
    files: List[UploadFile] = File(...),
    _: User = Depends(require_seller_or_superadmin),
) -> ImageUploadResponse:
    """Upload product images and auto-convert them to compressed WebP via Pillow."""
    urls = await save_product_images_as_webp(files)
    return ImageUploadResponse(urls=urls)


@router.post("", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
async def create_product(
    payload: ProductCreate,
    db: AsyncSession = Depends(get_db),
    seller: User = Depends(require_seller_or_superadmin),
) -> ProductOut:
    """Seller or SuperAdmin creates a new product."""
    category = await db.get(Category, payload.category_id)
    if category is None or not category.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active category not found",
        )

    product = Product(
        seller_id=seller.id,
        category_id=payload.category_id,
        title=payload.title.model_dump(),
        description=payload.description.model_dump(),
        price=payload.price,
        old_price=payload.old_price,
        stock=payload.stock,
        images=payload.images,
        attributes=payload.attributes,
        is_active=payload.is_active,
    )
    db.add(product)
    await db.commit()

    stmt = select(Product).where(Product.id == product.id).options(selectinload(Product.seller))
    loaded = (await db.execute(stmt)).scalar_one()
    return (await serialize_products(db, [loaded]))[0]


@router.patch("/{product_id}", response_model=ProductOut)
async def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(require_seller_or_superadmin),
) -> ProductOut:
    """Seller updates only their own product (SuperAdmin can also edit)."""
    product = await db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    if actor.role == UserRole.SELLER and product.seller_id != actor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only modify your own products",
        )

    data = payload.model_dump(exclude_unset=True)
    if "category_id" in data:
        category = await db.get(Category, data["category_id"])
        if category is None or not category.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Active category not found",
            )

    new_price = data.get("price", product.price)
    new_old_price = data.get("old_price", product.old_price)
    if new_old_price is not None and new_old_price <= new_price:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="old_price must be greater than current price",
        )

    for field, value in data.items():
        setattr(product, field, value)

    await db.commit()
    stmt = select(Product).where(Product.id == product.id).options(selectinload(Product.seller))
    loaded = (await db.execute(stmt)).scalar_one()
    return (await serialize_products(db, [loaded]))[0]


@router.delete("/{product_id}", response_model=MessageResponse)
async def delete_product(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(require_seller_or_superadmin),
) -> MessageResponse:
    """Seller deletes only their own product (or SuperAdmin) if it has no orders."""
    product = await db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    if actor.role == UserRole.SELLER and product.seller_id != actor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own products",
        )

    has_orders = await db.scalar(
        select(OrderItem.id).where(OrderItem.product_id == product_id).limit(1)
    )
    if has_orders is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete a product that has existing orders; deactivate it instead",
        )

    try:
        await db.delete(product)
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete product because it is referenced by existing records",
        ) from exc
    return MessageResponse(detail="Product deleted")
