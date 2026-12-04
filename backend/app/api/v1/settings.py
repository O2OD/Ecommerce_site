from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_superadmin
from app.models.settings import SiteSettings
from app.models.user import User
from app.schemas.settings import SiteSettingsOut, SiteSettingsUpdate

router = APIRouter(prefix="/settings", tags=["Site Settings"])


async def _get_or_init_settings(db: AsyncSession) -> SiteSettings:
    settings_obj = await db.get(SiteSettings, 1)
    if settings_obj is None:
        settings_obj = SiteSettings(id=1, extra_links={})
        db.add(settings_obj)
        await db.commit()
        await db.refresh(settings_obj)
    return settings_obj


@router.get("", response_model=SiteSettingsOut)
async def get_site_settings(db: AsyncSession = Depends(get_db)) -> SiteSettingsOut:
    """Public endpoint returning social media links and support phone."""
    settings_obj = await _get_or_init_settings(db)
    return SiteSettingsOut.model_validate(settings_obj)


@router.put("", response_model=SiteSettingsOut)
async def update_site_settings(
    payload: SiteSettingsUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_superadmin),
) -> SiteSettingsOut:
    """SuperAdmin updates global social media links and platform contact settings."""
    settings_obj = await _get_or_init_settings(db)
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(settings_obj, field, value)
    await db.commit()
    await db.refresh(settings_obj)
    return SiteSettingsOut.model_validate(settings_obj)
