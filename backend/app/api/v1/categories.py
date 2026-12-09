from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_seller_or_superadmin, require_superadmin
from app.models.category import Category
from app.models.product import Product
from app.models.user import User
from app.schemas.category import CategoryCreate, CategoryOut, CategoryTreeOut, CategoryUpdate
from app.schemas.common import MessageResponse

router = APIRouter(prefix="/categories", tags=["Categories"])


async def _collect_category_subtree_ids(
    db: AsyncSession, root_category_id: int
) -> set[int]:
    """Return a category and all descendants, even if legacy data contains a cycle."""
    rows = (await db.execute(select(Category.id, Category.parent_id))).all()
    children_map: Dict[int | None, List[int]] = {}
    for category_id, parent_id in rows:
        children_map.setdefault(parent_id, []).append(category_id)

    subtree_ids: set[int] = set()
    pending = [root_category_id]
    while pending:
        current_id = pending.pop()
        if current_id in subtree_ids:
            continue
        subtree_ids.add(current_id)
        pending.extend(children_map.get(current_id, []))
    return subtree_ids


@router.get("", response_model=List[CategoryTreeOut])
async def get_category_tree(
    include_inactive: bool = Query(default=False),
    db: AsyncSession = Depends(get_db),
) -> List[CategoryTreeOut]:
    """Return hierarchical category tree for navigation."""
    stmt = select(Category).order_by(Category.sort_order.asc(), Category.id.asc())
    if not include_inactive:
        stmt = stmt.where(Category.is_active.is_(True))

    categories = list((await db.execute(stmt)).scalars().all())
    node_map: Dict[int, CategoryTreeOut] = {}
    roots: List[CategoryTreeOut] = []

    for cat in categories:
        node_map[cat.id] = CategoryTreeOut(
            id=cat.id,
            parent_id=cat.parent_id,
            name=cat.name,
            slug=cat.slug,
            icon=cat.icon,
            sort_order=cat.sort_order,
            is_active=cat.is_active,
            created_at=cat.created_at,
            children=[],
        )

    for cat in categories:
        node = node_map[cat.id]
        if cat.parent_id is not None and cat.parent_id in node_map:
            node_map[cat.parent_id].children.append(node)
        else:
            roots.append(node)

    return roots


@router.get("/flat", response_model=List[CategoryOut])
async def get_categories_flat(
    include_inactive: bool = Query(default=False),
    db: AsyncSession = Depends(get_db),
) -> List[CategoryOut]:
    """Return flat list of all categories."""
    stmt = select(Category).order_by(Category.sort_order.asc(), Category.id.asc())
    if not include_inactive:
        stmt = stmt.where(Category.is_active.is_(True))
    categories = (await db.execute(stmt)).scalars().all()
    return [CategoryOut.model_validate(c) for c in categories]


@router.post("", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
async def create_category(
    payload: CategoryCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_seller_or_superadmin),
) -> CategoryOut:
    """Seller or SuperAdmin creates a root category or sub-category."""
    slug_exists = await db.scalar(select(Category.id).where(Category.slug == payload.slug))
    if slug_exists is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Category slug already exists",
        )

    if payload.parent_id is not None:
        parent = await db.get(Category, payload.parent_id)
        if parent is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Parent category not found",
            )

    category = Category(
        parent_id=payload.parent_id,
        name=payload.name.model_dump(),
        slug=payload.slug,
        icon=payload.icon,
        sort_order=payload.sort_order,
        is_active=payload.is_active,
    )
    db.add(category)
    await db.commit()
    await db.refresh(category)
    return CategoryOut.model_validate(category)


@router.patch("/{category_id}", response_model=CategoryOut)
async def update_category(
    category_id: int,
    payload: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_superadmin),
) -> CategoryOut:
    """SuperAdmin updates a category."""
    category = await db.get(Category, category_id)
    if category is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")

    data = payload.model_dump(exclude_unset=True)
    if "slug" in data and data["slug"] != category.slug:
        slug_exists = await db.scalar(select(Category.id).where(Category.slug == data["slug"]))
        if slug_exists is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Category slug already exists",
            )

    if "parent_id" in data and data["parent_id"] is not None:
        subtree_ids = await _collect_category_subtree_ids(db, category_id)
        if data["parent_id"] in subtree_ids:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Category cannot be moved under itself or one of its sub-categories",
            )
        parent = await db.get(Category, data["parent_id"])
        if parent is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Parent category not found",
            )

    for field, value in data.items():
        setattr(category, field, value)

    await db.commit()
    await db.refresh(category)
    return CategoryOut.model_validate(category)


@router.delete("/{category_id}", response_model=MessageResponse)
async def delete_category(
    category_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_superadmin),
) -> MessageResponse:
    """SuperAdmin deletes a category if no products reference it."""
    category = await db.get(Category, category_id)
    if category is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")

    tree_ids = await _collect_category_subtree_ids(db, category_id)

    in_use = await db.scalar(
        select(Product.id).where(Product.category_id.in_(tree_ids)).limit(1)
    )
    if in_use is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete category because it or its sub-categories contain products",
        )

    try:
        await db.delete(category)
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete category because it is still referenced",
        ) from exc
    return MessageResponse(detail="Category deleted")
