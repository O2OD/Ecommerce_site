import asyncio

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.models.settings import SiteSettings
from app.models.user import User, UserRole
from app.schemas.common import normalize_uz_phone




async def seed_database(db: AsyncSession) -> None:
    """Idempotently seed ONLY the initial SuperAdmin (from .env) and default SiteSettings.

    Does not create hardcoded test users, default categories, or sample products.
    """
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
                full_name=settings.SEED_SUPERADMIN_NAME.strip() or "Admin",
                role=UserRole.SUPERADMIN,
                shop_name="MyQurt",
                is_active=True,
            )
            db.add(superadmin)
            await db.flush()
    else:
        print(
            "Warning: SEED_SUPERADMIN_PHONE / SEED_SUPERADMIN_PASSWORD not set in .env; "
            "skipping SuperAdmin creation."
        )

    site_settings = await db.get(SiteSettings, 1)
    if site_settings is None:
        db.add(
            SiteSettings(
                id=1,
                extra_links={
                    "brand_name": "MyQurt",
                    "hero_badge": "Samarqand • Tabiiy mahsulotlar",
                    "hero_title": "Samarqandning sara qurtlari",
                    "hero_subtitle": "To'g'ridan-to'g'ri buyurtma, jonli chat va halol sharhlar.",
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
