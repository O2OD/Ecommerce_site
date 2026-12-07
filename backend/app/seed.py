import asyncio
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.models.category import Category
from app.models.product import Product
from app.models.settings import SiteSettings
from app.models.user import User, UserRole
from app.schemas.common import normalize_uz_phone


async def seed_database(db: AsyncSession) -> None:
    """Idempotently seed initial SuperAdmin (from .env), Qurt categories, sample catalog, and settings.

    No user passwords or logins are hardcoded here; SuperAdmin credentials come strictly from .env.
    """
    superadmin: User | None = None
    admin_phone_raw = settings.SEED_SUPERADMIN_PHONE.strip()
    admin_password = settings.SEED_SUPERADMIN_PASSWORD.strip()

    if admin_phone_raw and admin_password:
        admin_phone = normalize_uz_phone(admin_phone_raw)
        superadmin = (
            await db.execute(select(User).where(User.phone == admin_phone))
        ).scalar_one_or_none()
        if superadmin is None:
            superadmin = User(
                phone=admin_phone,
                password_hash=hash_password(admin_password),
                full_name=settings.SEED_SUPERADMIN_NAME.strip() or "Platform Owner",
                role=UserRole.SUPERADMIN,
                shop_name="QurtMarket",
                is_active=True,
            )
            db.add(superadmin)
            await db.flush()
    else:
        print(
            "Warning: SEED_SUPERADMIN_PHONE / SEED_SUPERADMIN_PASSWORD not set in .env; "
            "skipping SuperAdmin creation."
        )

    # Hierarchical Categories (Qurt-first, expandable to anything from Dashboard)
    async def get_or_create_category(
        slug: str,
        name: dict,
        icon: str,
        sort_order: int,
        parent_id: int | None = None,
    ) -> Category:
        cat = (await db.execute(select(Category).where(Category.slug == slug))).scalar_one_or_none()
        if cat is None:
            cat = Category(
                slug=slug,
                name=name,
                icon=icon,
                sort_order=sort_order,
                parent_id=parent_id,
                is_active=True,
            )
            db.add(cat)
            await db.flush()
        return cat

    cat_qurt_root = await get_or_create_category(
        slug="qurt-products",
        name={
            "uz": "Samarqand qurtlari",
            "ru": "Самаркандский курт",
            "en": "Samarkand Qurt",
        },
        icon="circle-dot",
        sort_order=1,
    )
    cat_qurt_classic = await get_or_create_category(
        slug="qurt-classic",
        name={
            "uz": "Klassik va qaymoqli qurtlar",
            "ru": "Классический и сливочный курт",
            "en": "Classic & Creamy Qurt",
        },
        icon="circle-dot",
        sort_order=1,
        parent_id=cat_qurt_root.id,
    )
    cat_qurt_spicy = await get_or_create_category(
        slug="qurt-spiced",
        name={
            "uz": "Achchiq va ziravorli qurtlar",
            "ru": "Острый и пряный курт",
            "en": "Spicy & Herbed Qurt",
        },
        icon="flame",
        sort_order=2,
        parent_id=cat_qurt_root.id,
    )
    cat_gift_boxes = await get_or_create_category(
        slug="qurt-gift-sets",
        name={
            "uz": "Sovg'abop qurt to'plamlari",
            "ru": "Подарочные наборы курта",
            "en": "Qurt Gift Boxes",
        },
        icon="gift",
        sort_order=2,
    )
    cat_dried = await get_or_create_category(
        slug="dried-fruits",
        name={
            "uz": "Quritilgan mevalar va yong'oqlar",
            "ru": "Сухофрукты и орехи",
            "en": "Dried Fruits & Nuts",
        },
        icon="apple",
        sort_order=3,
    )

    # Initial Qurt products owned by SuperAdmin (editable/deletable from Dashboard)
    existing_product = await db.scalar(select(Product.id).limit(1))
    if existing_product is None and superadmin is not None:
        sample_products = [
            Product(
                seller_id=superadmin.id,
                category_id=cat_qurt_classic.id,
                title={
                    "uz": "Klassik sho'r Samarqand qurti (500g)",
                    "ru": "Классический солёный Самаркандский курт (500г)",
                    "en": "Classic Salted Samarkand Qurt (500g)",
                },
                description={
                    "uz": "Tabiiy sigir sutidan tayyorlangan, quyoshda quritilgan an'anaviy sho'r qurt.",
                    "ru": "Традиционный солёный курт из натурального коровьего молока, высушенный на солнце.",
                    "en": "Traditional sun-dried salted Qurt made from natural cow milk in Samarkand.",
                },
                price=Decimal("45000.00"),
                old_price=Decimal("55000.00"),
                stock=120,
                images=[],
                attributes={
                    "ogirligi": "500g",
                    "tami": "Klassik sho'r",
                    "hudud": "Samarqand",
                },
            ),
            Product(
                seller_id=superadmin.id,
                category_id=cat_qurt_classic.id,
                title={
                    "uz": "Qaymoqli mayin oq qurt (400g)",
                    "ru": "Нежный сливочный белый курт (400г)",
                    "en": "Creamy Soft White Qurt (400g)",
                },
                description={
                    "uz": "Yumshoq va mayin ta'mli qaymoqli qurt, choy va dasturxon uchun ajoyib tanlov.",
                    "ru": "Мягкий сливочный курт с нежным вкусом.",
                    "en": "Soft, creamy artisan Qurt made with rich cream.",
                },
                price=Decimal("42000.00"),
                old_price=None,
                stock=90,
                images=[],
                attributes={
                    "ogirligi": "400g",
                    "tami": "Qaymoqli mayin",
                    "hudud": "Samarqand",
                },
            ),
            Product(
                seller_id=superadmin.id,
                category_id=cat_qurt_spicy.id,
                title={
                    "uz": "Achchiq qalampirli dudlangan qurt (300g)",
                    "ru": "Острый копчёный курт с паприкой (300г)",
                    "en": "Spicy Smoked Paprika Qurt (300g)",
                },
                description={
                    "uz": "Qizil achchiq qalampir va yengil tutun ta'mli mazali qurt.",
                    "ru": "Пикантный курт с красным перцем и лёгким ароматом копчения.",
                    "en": "Zesty Qurt infused with red chili paprika and a subtle smoky aroma.",
                },
                price=Decimal("38000.00"),
                old_price=Decimal("44000.00"),
                stock=85,
                images=[],
                attributes={
                    "ogirligi": "300g",
                    "tami": "Achchiq dudlangan",
                    "hudud": "Samarqand",
                },
            ),
            Product(
                seller_id=superadmin.id,
                category_id=cat_qurt_spicy.id,
                title={
                    "uz": "Rayhon va yalpizli qurt (250g)",
                    "ru": "Курт с базиликом и мятой (250г)",
                    "en": "Basil & Mint Artisanal Qurt (250g)",
                },
                description={
                    "uz": "Yangi rayhon va yalpiz barglari bilan tayyorlangan xushbo'y qurt.",
                    "ru": "Ароматный курт со свежим базиликом и душистой мятой.",
                    "en": "Fragrant Qurt blended with fresh purple basil and garden mint.",
                },
                price=Decimal("32000.00"),
                old_price=None,
                stock=60,
                images=[],
                attributes={
                    "ogirligi": "250g",
                    "tami": "Rayhon va yalpiz",
                    "hudud": "Samarqand",
                },
            ),
            Product(
                seller_id=superadmin.id,
                category_id=cat_gift_boxes.id,
                title={
                    "uz": "Sovg'abop Qurt Assorti To'plami (1kg)",
                    "ru": "Подарочный набор Курт Ассорти (1кг)",
                    "en": "Premium Qurt Assorted Gift Box (1kg)",
                },
                description={
                    "uz": "4 xil ta'mdagi (klassik, achchiq, rayhonli, qaymoqli) chiroyli sovg'a qutisi.",
                    "ru": "Подарочная коробка с 4 вкусами: классический, острый, с базиликом и сливочный.",
                    "en": "Gift box featuring 4 signature flavors: classic, spicy, basil, and creamy.",
                },
                price=Decimal("110000.00"),
                old_price=Decimal("135000.00"),
                stock=40,
                images=[],
                attributes={
                    "ogirligi": "1kg",
                    "qadoq": "Sovg'abop quti",
                    "hudud": "Samarqand",
                },
            ),
            Product(
                seller_id=superadmin.id,
                category_id=cat_dried.id,
                title={
                    "uz": "Qovurilgan sho'r bodom (500g)",
                    "ru": "Жареный солёный миндаль (500г)",
                    "en": "Roasted Salted Almonds (500g)",
                },
                description={
                    "uz": "O'zbekiston bog'laridan terilgan yirik va qarsildoq bodom.",
                    "ru": "Крупный хрустящий миндаль из садов Узбекистана.",
                    "en": "Crunchy, lightly salted roasted almonds harvested in Uzbekistan.",
                },
                price=Decimal("78000.00"),
                old_price=Decimal("90000.00"),
                stock=50,
                images=[],
                attributes={
                    "ogirligi": "500g",
                    "turi": "Qovurilgan sho'r",
                    "hudud": "Samarqand",
                },
            ),
        ]
        db.add_all(sample_products)

    # Default Site Settings
    site_settings = await db.get(SiteSettings, 1)
    if site_settings is None:
        db.add(
            SiteSettings(
                id=1,
                extra_links={
                    "brand_name": "QurtMarket",
                    "hero_badge": "Samarqand • Milliy va universal bozor",
                    "hero_title": "Samarqandning sara qurtlari va kerakli mahsulotlar",
                    "hero_subtitle": "Sotuvchilardan to'g'ridan-to'g'ri buyurtma, jonli chat va halol sharhlar.",
                    "active_regions": "Samarqand",
                },
            )
        )

    await db.commit()


async def main() -> None:
    async with AsyncSessionLocal() as session:
        await seed_database(session)
    print("Seed completed successfully.")


if __name__ == "__main__":
    asyncio.run(main())
