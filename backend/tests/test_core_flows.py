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


@pytest.mark.asyncio
async def test_seller_can_create_category_via_api(tmp_path: Path) -> None:
    from datetime import datetime, timezone
    from fastapi.testclient import TestClient
    from app.core.database import get_db
    from app.core.dependencies import get_current_user

    seller_user = SimpleNamespace(
        id=7,
        phone="+998901112233",
        full_name="Test Seller",
        role=UserRole.SELLER,
        is_active=True,
    )

    mock_db = MagicMock()
    mock_db.scalar = AsyncMock(return_value=None)
    mock_db.get = AsyncMock(return_value=None)
    mock_db.add = MagicMock()
    mock_db.commit = AsyncMock()

    async def fake_refresh(obj: object) -> None:
        setattr(obj, "id", 15)
        setattr(obj, "created_at", datetime.now(timezone.utc))

    mock_db.refresh = AsyncMock(side_effect=fake_refresh)

    async def override_db():
        yield mock_db

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = lambda: seller_user
    try:
        client = TestClient(app)
        resp = client.post(
            "/api/v1/categories",
            json={
                "parent_id": None,
                "name": {"uz": "Sport", "ru": "Спорт", "en": "Sports"},
                "slug": "sports",
                "icon": "dumbbell",
                "sort_order": 5,
                "is_active": True,
            },
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["id"] == 15
        assert data["slug"] == "sports"
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_delete_product_with_orders_returns_409() -> None:
    from app.api.v1.products import delete_product

    seller_actor = SimpleNamespace(id=20, role=UserRole.SELLER)
    fake_product = SimpleNamespace(id=55, seller_id=20)

    db = MagicMock()
    db.get = AsyncMock(return_value=fake_product)
    db.scalar = AsyncMock(return_value=999)

    with pytest.raises(HTTPException) as exc:
        await delete_product(product_id=55, db=db, actor=seller_actor)
    assert exc.value.status_code == 409


@pytest.mark.asyncio
async def test_delete_category_with_products_returns_409() -> None:
    from app.api.v1.categories import delete_category

    admin_actor = SimpleNamespace(id=1, role=UserRole.SUPERADMIN)
    fake_category = SimpleNamespace(id=3)

    db = MagicMock()
    db.get = AsyncMock(return_value=fake_category)
    exec_result = MagicMock()
    exec_result.all.return_value = [(3, None), (4, 3)]
    db.execute = AsyncMock(return_value=exec_result)
    db.scalar = AsyncMock(return_value=77)

    with pytest.raises(HTTPException) as exc:
        await delete_category(category_id=3, db=db, _=admin_actor)
    assert exc.value.status_code == 409


def test_upload_product_images_endpoint(tmp_path: Path) -> None:
    from fastapi.testclient import TestClient
    from app.core.config import settings
    from app.core.dependencies import get_current_user

    seller_user = SimpleNamespace(
        id=7,
        phone="+998901112233",
        full_name="Test Seller",
        role=UserRole.SELLER,
        is_active=True,
    )

    img = Image.new("RGB", (400, 400), color=(112, 0, 255))
    buf = BytesIO()
    img.save(buf, format="JPEG")
    buf.seek(0)

    orig_media_dir = settings.MEDIA_DIR
    settings.MEDIA_DIR = str(tmp_path)
    app.dependency_overrides[get_current_user] = lambda: seller_user
    try:
        client = TestClient(app)
        resp = client.post(
            "/api/v1/products/upload-images",
            files=[("files", ("photo.jpg", buf.getvalue(), "image/jpg"))],
        )
        assert resp.status_code == 200
        urls = resp.json()["urls"]
        assert len(urls) == 1
        assert urls[0].startswith("/media/products/")
        assert urls[0].endswith(".webp")
    finally:
        settings.MEDIA_DIR = orig_media_dir
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_superadmin_can_update_brand_and_active_regions() -> None:
    from datetime import datetime, timezone
    from fastapi.testclient import TestClient
    from app.core.database import get_db
    from app.core.dependencies import get_current_user
    from app.models.settings import SiteSettings

    admin_user = SimpleNamespace(
        id=1,
        phone="+998900000000",
        full_name="Platform Owner",
        role=UserRole.SUPERADMIN,
        is_active=True,
    )
    fake_settings = SiteSettings(
        id=1,
        extra_links={},
        updated_at=datetime.now(timezone.utc),
    )

    mock_db = MagicMock()
    mock_db.get = AsyncMock(return_value=fake_settings)
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    async def override_db():
        yield mock_db

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = lambda: admin_user
    try:
        client = TestClient(app)
        resp = client.put(
            "/api/v1/settings",
            json={
                "extra_links": {
                    "brand_name": "Samarqand Market",
                    "active_regions": "Samarqand,Toshkent shahri",
                }
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["extra_links"]["brand_name"] == "Samarqand Market"
        assert body["extra_links"]["active_regions"] == "Samarqand,Toshkent shahri"
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_update_my_profile_and_password() -> None:
    from datetime import datetime, timezone
    from fastapi.testclient import TestClient
    from app.core.database import get_db
    from app.core.dependencies import get_current_user

    fake_user = SimpleNamespace(
        id=1,
        phone="+998900000000",
        full_name="Old Name",
        password_hash=hash_password("OldPass123!"),
        role=UserRole.SUPERADMIN,
        shop_name=None,
        shop_description=None,
        is_active=True,
        created_at=datetime.now(timezone.utc),
    )

    mock_db = MagicMock()
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    async def override_db():
        yield mock_db

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = lambda: fake_user
    try:
        client = TestClient(app)

        bad_resp = client.patch(
            "/api/v1/auth/me",
            json={"current_password": "WrongPassword", "new_password": "NewPass123!"},
        )
        assert bad_resp.status_code == 400

        ok_resp = client.patch(
            "/api/v1/auth/me",
            json={
                "full_name": "Yangi Admin",
                "shop_name": "Asosiy Do'kon",
                "current_password": "OldPass123!",
                "new_password": "NewPass123!",
            },
        )
        assert ok_resp.status_code == 200
        assert ok_resp.json()["full_name"] == "Yangi Admin"
        assert ok_resp.json()["shop_name"] == "Asosiy Do'kon"
        assert verify_password("NewPass123!", fake_user.password_hash) is True
    finally:
        app.dependency_overrides.clear()


def test_production_settings_reject_placeholder_secret() -> None:
    from app.core.config import Settings

    with pytest.raises(ValueError):
        Settings(
            DEBUG=False,
            SECRET_KEY="change-this-super-secret-jwt-key-in-production-min-32-chars",
        )

    with pytest.raises(ValueError):
        Settings(DEBUG=False, SECRET_KEY="short")


@pytest.mark.asyncio
async def test_deactivated_seller_product_hidden_from_public_and_cart() -> None:
    from datetime import datetime, timezone
    from app.api.v1.products import get_product
    from app.api.v1.cart import add_to_cart
    from app.schemas.cart import CartItemAdd

    inactive_seller = SimpleNamespace(
        id=9,
        full_name="Inactive Seller",
        shop_name="Closed Shop",
        is_active=False,
    )
    hidden_product = SimpleNamespace(
        id=10,
        seller_id=9,
        category_id=1,
        title={"uz": "Yopiq", "ru": "Закрыт", "en": "Closed"},
        description={"uz": "Yopiq", "ru": "Закрыт", "en": "Closed"},
        price=Decimal("10000.00"),
        old_price=None,
        stock=5,
        images=[],
        attributes={},
        rating_avg=0.0,
        reviews_count=0,
        is_active=True,
        seller=inactive_seller,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )

    db = MagicMock()
    exec_res = MagicMock()
    exec_res.scalar_one_or_none.return_value = hidden_product
    db.execute = AsyncMock(return_value=exec_res)

    with pytest.raises(HTTPException) as prod_exc:
        await get_product(product_id=10, db=db, current_user=None)
    assert prod_exc.value.status_code == 404

    customer = SimpleNamespace(id=50, role=UserRole.CUSTOMER)
    with pytest.raises(HTTPException) as cart_exc:
        await add_to_cart(
            payload=CartItemAdd(product_id=10, quantity=1),
            db=db,
            current_user=customer,
        )
    assert cart_exc.value.status_code == 404


@pytest.mark.asyncio
async def test_seed_creates_no_default_categories_or_products() -> None:
    from app.core.config import settings
    from app.models.category import Category
    from app.models.product import Product
    from app.models.settings import SiteSettings
    from app.models.user import User
    from app.seed import seed_database

    added_objs = []
    db = MagicMock()
    exec_res = MagicMock()
    exec_res.scalar_one_or_none.return_value = None
    db.execute = AsyncMock(return_value=exec_res)
    db.get = AsyncMock(return_value=None)
    db.add = MagicMock(side_effect=lambda obj: added_objs.append(obj))
    db.flush = AsyncMock()
    db.commit = AsyncMock()

    orig_phone = settings.SEED_SUPERADMIN_PHONE
    orig_pwd = settings.SEED_SUPERADMIN_PASSWORD
    settings.SEED_SUPERADMIN_PHONE = "+998991112233"
    settings.SEED_SUPERADMIN_PASSWORD = "StrongPassword123!"
    try:
        await seed_database(db)
    finally:
        settings.SEED_SUPERADMIN_PHONE = orig_phone
        settings.SEED_SUPERADMIN_PASSWORD = orig_pwd

    assert not any(isinstance(o, Category) for o in added_objs)
    assert not any(isinstance(o, Product) for o in added_objs)
    users = [o for o in added_objs if isinstance(o, User)]
    assert len(users) == 1
    assert users[0].role == UserRole.SUPERADMIN
    assert any(isinstance(o, SiteSettings) for o in added_objs)


@pytest.mark.asyncio
async def test_chat_room_serialization_includes_unread_and_customer_details() -> None:
    from datetime import datetime, timezone
    from app.api.v1.chat import _serialize_chat_rooms

    now = datetime.now(timezone.utc)
    fake_room = SimpleNamespace(
        id=1,
        customer_id=10,
        seller_id=20,
        product_id=5,
        product=SimpleNamespace(title={"uz": "Samarqand qurti", "ru": "Курт", "en": "Qurt"}),
        customer=SimpleNamespace(id=10, full_name="Dilshod", shop_name=None, phone="+998901234567"),
        seller=SimpleNamespace(id=20, full_name="Admin", shop_name="MyQurt"),
        created_at=now,
        updated_at=now,
    )
    last_msg = SimpleNamespace(room_id=1, content="Salom, narxi qancha?", created_at=now)

    db = MagicMock()
    res_unread = MagicMock()
    res_unread.all.return_value = [(1, 3)]
    res_last = MagicMock()
    res_last.scalars.return_value.all.return_value = [last_msg]
    res_loc = MagicMock()
    res_loc.all.return_value = [(10, "Samarqand", "Urgut")]
    db.execute = AsyncMock(side_effect=[res_unread, res_last, res_loc])

    rooms_for_seller = await _serialize_chat_rooms(db, [fake_room], current_user_id=20)
    assert len(rooms_for_seller) == 1
    out = rooms_for_seller[0]
    assert out.unread_count == 3
    assert out.last_message == "Salom, narxi qancha?"
    assert out.customer is not None
    assert out.customer.phone == "+998901234567"
    assert out.customer.city == "Samarqand"
    assert out.customer.district == "Urgut"
    assert out.product_title is not None
    assert out.product_title.uz == "Samarqand qurti"
