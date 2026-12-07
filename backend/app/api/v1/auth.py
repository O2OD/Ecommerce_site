from typing import List

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_superadmin
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import User, UserRole
from app.schemas.auth import (
    CustomerRegister,
    LoginRequest,
    ProfileUpdateRequest,
    RefreshTokenRequest,
    SellerCreate,
    SellerUpdateByAdmin,
    TokenResponse,
    UserOut,
)

router = APIRouter(prefix="/auth", tags=["Auth & Users"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register_customer(
    payload: CustomerRegister,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    """Register a new Customer account using phone (+998...) and password."""
    existing = await db.scalar(select(User.id).where(User.phone == payload.phone))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this phone number already exists",
        )

    user = User(
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role=UserRole.CUSTOMER,
        is_active=True,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    return TokenResponse(
        access_token=create_access_token(user.id, user.role.value),
        refresh_token=create_refresh_token(user.id, user.role.value),
        user=UserOut.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
async def login(
    payload: LoginRequest,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    """Authenticate any user (SuperAdmin, Seller, Customer) with phone and password."""
    user = (await db.execute(select(User).where(User.phone == payload.phone))).scalar_one_or_none()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid phone number or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated",
        )

    return TokenResponse(
        access_token=create_access_token(user.id, user.role.value),
        refresh_token=create_refresh_token(user.id, user.role.value),
        user=UserOut.model_validate(user),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_tokens(
    payload: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    """Issue new access and refresh tokens from a valid refresh token."""
    credentials_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired refresh token",
    )
    try:
        decoded = decode_token(payload.refresh_token)
        if decoded.get("type") != "refresh":
            raise credentials_exc
        user_id = int(decoded.get("sub", ""))
    except (jwt.PyJWTError, ValueError):
        raise credentials_exc

    user = await db.get(User, user_id)
    if user is None or not user.is_active:
        raise credentials_exc

    return TokenResponse(
        access_token=create_access_token(user.id, user.role.value),
        refresh_token=create_refresh_token(user.id, user.role.value),
        user=UserOut.model_validate(user),
    )


@router.get("/me", response_model=UserOut)
async def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    """Return the currently authenticated user's profile."""
    return UserOut.model_validate(current_user)


@router.patch("/me", response_model=UserOut)
async def update_my_profile(
    payload: ProfileUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserOut:
    """Allow any authenticated user (SuperAdmin, Seller, Customer) to update own name/password."""
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()

    if current_user.role in (UserRole.SELLER, UserRole.SUPERADMIN):
        if payload.shop_name is not None:
            current_user.shop_name = payload.shop_name.strip()
        if payload.shop_description is not None:
            current_user.shop_description = payload.shop_description.model_dump()

    if payload.new_password is not None:
        if not payload.current_password or not verify_password(
            payload.current_password, current_user.password_hash
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect",
            )
        current_user.password_hash = hash_password(payload.new_password)

    await db.commit()
    await db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.post("/sellers", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def create_seller(
    payload: SellerCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_superadmin),
) -> UserOut:
    """SuperAdmin creates a new Seller account with phone and password."""
    existing = await db.scalar(select(User.id).where(User.phone == payload.phone))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this phone number already exists",
        )

    seller = User(
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role=UserRole.SELLER,
        shop_name=payload.shop_name.strip(),
        shop_description=payload.shop_description.model_dump() if payload.shop_description else None,
        is_active=True,
    )
    db.add(seller)
    await db.commit()
    await db.refresh(seller)
    return UserOut.model_validate(seller)


@router.get("/sellers", response_model=List[UserOut])
async def list_sellers(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_superadmin),
) -> List[UserOut]:
    """SuperAdmin lists all Seller accounts."""
    stmt = select(User).where(User.role == UserRole.SELLER).order_by(User.created_at.desc())
    sellers = (await db.execute(stmt)).scalars().all()
    return [UserOut.model_validate(s) for s in sellers]


@router.patch("/sellers/{seller_id}", response_model=UserOut)
async def update_seller(
    seller_id: int,
    payload: SellerUpdateByAdmin,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_superadmin),
) -> UserOut:
    """SuperAdmin updates a Seller account."""
    seller = await db.get(User, seller_id)
    if seller is None or seller.role != UserRole.SELLER:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Seller not found")

    if payload.phone is not None and payload.phone != seller.phone:
        existing = await db.scalar(
            select(User.id).where(User.phone == payload.phone, User.id != seller_id)
        )
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A user with this phone number already exists",
            )
        seller.phone = payload.phone
    if payload.full_name is not None:
        seller.full_name = payload.full_name.strip()
    if payload.shop_name is not None:
        seller.shop_name = payload.shop_name.strip()
    if payload.shop_description is not None:
        seller.shop_description = payload.shop_description.model_dump()
    if payload.is_active is not None:
        seller.is_active = payload.is_active
    if payload.password is not None:
        seller.password_hash = hash_password(payload.password)

    await db.commit()
    await db.refresh(seller)
    return UserOut.model_validate(seller)
