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


async def seed_database(db: AsyncSession) -> None:
    """Idempotently seed default SuperAdmin, sample Sellers/Customer, categories, Qurt products, and settings."""
    # 1. SuperAdmin
    superadmin = (
        await db.execute(select(User).where(User.phone == settings.SEED_SUPERADMIN_PHONE))
    ).scalar_one_or_none()
    if superadmin is None:
        superadmin = User(
            phone=settings.SEED_SUPERADMIN_PHONE,
            password_hash=hash_password(settings.SEED_SUPERADMIN_PASSWORD),
            full_name=settings.SEED_SUPERADMIN_NAME,
            role=UserRole.SUPERADMIN,
            is_active=True,
        )
        db.add(superadmin)

    # 2. Sample Sellers
    qurt_seller = (
        await db.execute(select(User).where(User.phone == "+998901112233"))
    ).scalar_one_or_none()
    if qurt_seller is None:
        qurt_seller = User(
            phone="+998901112233",
            password_hash=hash_password("Seller123!"),
            full_name="Dilshod Karimov",
            role=UserRole.SELLER,
            shop_name="Qurt Baraka",
            shop_description={
                "uz": "Samarqand va Buxorodan tabiiy qo'lbola qurtlar",
                "ru": "Натуральный курт ручной работы из Самарканда и Бухары",
                "en": "Artisanal natural Qurt from Samarkand and Bukhara",
            },
            is_active=True,
        )
        db.add(qurt_seller)

    tech_seller = (
        await db.execute(select(User).where(User.phone == "+998902223344"))
    ).scalar_one_or_none()
    if tech_seller is None:
        tech_seller = User(
            phone="+998902223344",
            password_hash=hash_password("Seller123!"),
            full_name="Jasur Tursunov",
            role=UserRole.SELLER,
            shop_name="Tashkent Tech Hub",
            shop_description={
                "uz": "Sifatli elektronika va gadjetlar",
                "ru": "Качественная электроника и гаджеты",
                "en": "Quality electronics and smart accessories",
            },
            is_active=True,
        )
        db.add(tech_seller)

    # 3. Sample Customer
    customer = (
        await db.execute(select(User).where(User.phone == "+998903334455"))
    ).scalar_one_or_none()
    if customer is None:
        customer = User(
            phone="+998903334455",
            password_hash=hash_password("Customer123!"),
            full_name="Alisher Valiyev",
            role=UserRole.CUSTOMER,
            is_active=True,
        )
        db.add(customer)

    await db.flush()

    # 4. Hierarchical Categories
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

    cat_food = await get_or_create_category(
        slug="traditional-snacks",
        name={
            "uz": "Milliy gazaklar va oziq-ovqat",
            "ru": "Национальные снеки и продукты",
            "en": "Traditional Snacks & Food",
        },
        icon="utensils",
        sort_order=1,
    )
    cat_qurt = await get_or_create_category(
        slug="qurt",
        name={
            "uz": "Qurtlar",
            "ru": "Курт",
            "en": "Qurt (Dried Cheese Balls)",
        },
        icon="circle-dot",
        sort_order=1,
        parent_id=cat_food.id,
    )
    cat_dried = await get_or_create_category(
        slug="dried-fruits",
        name={
            "uz": "Quritilgan mevalar va yong'oqlar",
            "ru": "Сухофрукты и орехи",
            "en": "Dried Fruits & Nuts",
        },
        icon="apple",
        sort_order=2,
        parent_id=cat_food.id,
    )
    cat_electronics = await get_or_create_category(
        slug="electronics",
        name={
            "uz": "Elektronika",
            "ru": "Электроника",
            "en": "Electronics",
        },
        icon="smartphone",
        sort_order=2,
    )
    cat_accessories = await get_or_create_category(
        slug="phone-accessories",
        name={
            "uz": "Smartfon aksessuarlari",
            "ru": "Аксессуары для смартфонов",
            "en": "Phone Accessories",
        },
        icon="battery-charging",
        sort_order=1,
        parent_id=cat_electronics.id,
    )

    # 5. Sample Products (only insert if products table is empty)
    existing_product = await db.scalar(select(Product.id).limit(1))
    if existing_product is None:
        sample_products = [
            Product(
                seller_id=qurt_seller.id,
                category_id=cat_qurt.id,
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
                    "weight": "500g",
                    "flavor": "classic_salted",
                    "origin": "Samarkand",
                    "shelf_life": "6 months",
                },
            ),
            Product(
                seller_id=qurt_seller.id,
                category_id=cat_qurt.id,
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
                    "weight": "300g",
                    "flavor": "spicy",
                    "origin": "Bukhara",
                    "spice_level": "medium",
                },
            ),
            Product(
                seller_id=qurt_seller.id,
                category_id=cat_qurt.id,
                title={
                    "uz": "Rayhon va yalpizli mayin qurt (250g)",
                    "ru": "Нежный курт с базиликом и мятой (250г)",
                    "en": "Basil & Mint Artisanal Qurt (250g)",
                },
                description={
                    "uz": "Yangi rayhon va yalpiz barglari bilan boyitilgan yumshoq qurt.",
                    "ru": "Мягкий курт с добавлением свежего базилика и душистой мяты.",
                    "en": "Creamy Qurt blended with fresh purple basil and aromatic garden mint.",
                },
                price=Decimal("32000.00"),
                old_price=None,
                stock=60,
                images=[],
                attributes={
                    "weight": "250g",
                    "flavor": "herbs",
                    "origin": "Tashkent",
                    "texture": "soft",
                },
            ),
            Product(
                seller_id=qurt_seller.id,
                category_id=cat_qurt.id,
                title={
                    "uz": "Sovg'abop Qurt Assorti To'plami (1kg)",
                    "ru": "Подарочный набор Курт Ассорти (1кг)",
                    "en": "Premium Qurt Assorted Gift Box (1kg)",
                },
                description={
                    "uz": "4 xil ta'mdagi (klassik, achchiq, rayhonli, qaymoqli) premium sovg'a qutisi.",
                    "ru": "Подарочная коробка с 4 вкусами: классический, острый, с базиликом и сливочный.",
                    "en": "Gift box featuring 4 signature flavors: classic, spicy, basil, and creamy.",
                },
                price=Decimal("110000.00"),
                old_price=Decimal("135000.00"),
                stock=40,
                images=[],
                attributes={
                    "weight": "1kg",
                    "flavor": "assorted",
                    "packaging": "gift_box",
                },
            ),
            Product(
                seller_id=qurt_seller.id,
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
                    "weight": "500g",
                    "roast": "lightly_salted",
                    "origin": "Fergana",
                },
            ),
            Product(
                seller_id=tech_seller.id,
                category_id=cat_accessories.id,
                title={
                    "uz": "Tez quvvatlovchi Powerbank 10000mAh",
                    "ru": "Быстрый Powerbank 10000mAh USB-C",
                    "en": "Fast Charge USB-C Powerbank 10000mAh",
                },
                description={
                    "uz": "22.5W tez quvvatlash funksiyasiga ega ixcham va ishonchli powerbank.",
                    "ru": "Компактный внешний аккумулятор с быстрой зарядкой 22.5W.",
                    "en": "Compact 22.5W PD fast-charging portable powerbank with dual USB-C/USB-A ports.",
                },
                price=Decimal("245000.00"),
                old_price=Decimal("299000.00"),
                stock=35,
                images=[],
                attributes={
                    "capacity": "10000mAh",
                    "color": "Matte Black",
                    "output": "22.5W",
                    "warranty": "12 months",
                },
            ),
        ]
        db.add_all(sample_products)

    # 6. Default Site Settings
    site_settings = await db.get(SiteSettings, 1)
    if site_settings is None:
        db.add(
            SiteSettings(
                id=1,
                telegram_url="https://t.me/qurt_market_uz",
                instagram_url="https://instagram.com/qurt_market_uz",
                youtube_url="https://youtube.com/@qurt_market_uz",
                facebook_url="https://facebook.com/qurt_market_uz",
                support_phone="+998712000000",
                extra_links={"tiktok": "https://tiktok.com/@qurt_market_uz"},
            )
        )

    await db.commit()


async def main() -> None:
    async with AsyncSessionLocal() as session:
        await seed_database(session)
    print("Seed completed successfully.")


if __name__ == "__main__":
    asyncio.run(main())
