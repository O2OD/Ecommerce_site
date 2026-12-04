from decimal import Decimal
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from PIL import Image

from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.main import app
from app.models.order import OrderStatus
from app.models.user import UserRole
from app.schemas.auth import CustomerRegister
from app.schemas.common import LocalizedText, normalize_uz_phone
from app.schemas.product import ProductCreate
from app.services.image_service import _process_and_save_webp
from app.services.order_service import update_order_status
from app.services.review_service import check_review_eligibility


def test_uz_phone_normalization_and_validation() -> None:
    assert normalize_uz_phone("+998 90-123-45-67") == "+998901234567"
    assert normalize_uz_phone("+998901234567") == "+998901234567"

    with pytest.raises(ValueError):
        normalize_uz_phone("+1998901234567")

    with pytest.raises(ValueError):
        normalize_uz_phone("901234567")

    reg = CustomerRegister(
        phone="+998 (91) 555-44-33",
        password="Password123",
        full_name="Test Buyer",
    )
    assert reg.phone == "+998915554433"


def test_bcrypt_and_jwt_tokens() -> None:
    hashed = hash_password("SecretPass123!")
    assert hashed != "SecretPass123!"
    assert verify_password("SecretPass123!", hashed) is True
    assert verify_password("WrongPass", hashed) is False

    access = create_access_token(user_id=42, role="SELLER")
    refresh = create_refresh_token(user_id=42, role="SELLER")

    acc_payload = decode_token(access)
    assert acc_payload["sub"] == "42"
    assert acc_payload["role"] == "SELLER"
    assert acc_payload["type"] == "access"

    ref_payload = decode_token(refresh)
    assert ref_payload["sub"] == "42"
    assert ref_payload["type"] == "refresh"


def test_pillow_webp_conversion(tmp_path: Path) -> None:
    img = Image.new("RGB", (2400, 1200), color=(255, 140, 0))
    buf = BytesIO()
    img.save(buf, format="PNG")

    filename = _process_and_save_webp(buf.getvalue(), tmp_path)
    assert filename.endswith(".webp")
    saved_file = tmp_path / filename
    assert saved_file.exists()

    with Image.open(saved_file) as out_img:
        assert out_img.format == "WEBP"
        assert max(out_img.size) <= 1600


def test_product_old_price_validation() -> None:
    with pytest.raises(ValueError):
        ProductCreate(
            category_id=1,
            title=LocalizedText(uz="Qurt", ru="Курт", en="Qurt"),
            description=LocalizedText(uz="Ta'rif", ru="Описание", en="Description"),
            price=50000,
            old_price=40000,
            stock=10,
        )


def test_openapi_routes_registered() -> None:
    paths = {route.path for route in app.routes}
    expected_paths = {
        "/health",
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/refresh",
        "/api/v1/auth/sellers",
        "/api/v1/categories",
        "/api/v1/products",
        "/api/v1/products/upload-images",
        "/api/v1/cart",
        "/api/v1/wishlist",
        "/api/v1/orders/checkout",
        "/api/v1/orders/{order_id}/status",
        "/api/v1/reviews",
        "/api/v1/reviews/eligibility/{product_id}",
        "/api/v1/notifications",
        "/api/v1/chat/rooms",
        "/api/v1/settings",
        "/api/v1/analytics/overview",
        "/ws/notifications",
        "/ws/chat/{room_id}",
    }
    missing = expected_paths - paths
    assert not missing, f"Missing expected routes: {missing}"


@pytest.mark.asyncio
async def test_delivered_order_creates_notification_and_unlocks_review() -> None:
    fake_order = SimpleNamespace(
        id=101,
        customer_id=10,
        seller_id=20,
        status=OrderStatus.DELIVERING,
        delivered_at=None,
        total_amount=Decimal("45000.00"),
        items=[SimpleNamespace(product_id=5, quantity=2)],
    )
    seller_actor = SimpleNamespace(id=20, role=UserRole.SELLER)

    db = MagicMock()
    exec_result = MagicMock()
    exec_result.scalar_one_or_none.return_value = fake_order
    db.execute = AsyncMock(return_value=exec_result)
    db.commit = AsyncMock()
    db.refresh = AsyncMock()
    added_objects = []
    db.add = MagicMock(side_effect=lambda obj: added_objects.append(obj))

    with patch(
        "app.services.order_service._push_notifications_after_commit",
        new=AsyncMock(),
    ) as mock_push:
        updated = await update_order_status(db, 101, OrderStatus.DELIVERED, seller_actor)

    assert updated.status == OrderStatus.DELIVERED
    assert updated.delivered_at is not None
    assert len(added_objects) == 1
    notif = added_objects[0]
    assert notif.user_id == 10
    assert notif.type == "ORDER_DELIVERED"
    assert notif.message == "Your order #101 has been delivered! Please rate your purchase"
    assert notif.data["review_unlocked"] is True
    assert notif.data["product_ids"] == [5]
    mock_push.assert_awaited_once()


@pytest.mark.asyncio
async def test_unverified_user_cannot_review_product() -> None:
    db = MagicMock()
    db.scalar = AsyncMock(side_effect=[5, None, None])

    eligibility = await check_review_eligibility(db, user_id=99, product_id=5)
    assert eligibility.can_review is False
    assert eligibility.has_reviewed is False
    assert eligibility.eligible_order_id is None


@pytest.mark.asyncio
async def test_seller_cannot_update_other_sellers_order() -> None:
    fake_order = SimpleNamespace(
        id=101,
        customer_id=10,
        seller_id=20,
        status=OrderStatus.NEW,
        items=[],
    )
    other_seller = SimpleNamespace(id=999, role=UserRole.SELLER)

    db = MagicMock()
    exec_result = MagicMock()
    exec_result.scalar_one_or_none.return_value = fake_order
    db.execute = AsyncMock(return_value=exec_result)

    with pytest.raises(HTTPException) as exc:
        await update_order_status(db, 101, OrderStatus.CONFIRMED, other_seller)
    assert exc.value.status_code == 403
