import asyncio
from io import BytesIO
from pathlib import Path
from typing import List
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import settings


ALLOWED_IMAGE_TYPES = {
    "image/jpeg",
    "image/pjpeg",
    "image/jpg",
    "image/png",
    "image/x-png",
    "image/webp",
    "image/gif",
    "image/bmp",
    "application/octet-stream",
}


def _process_and_save_webp(raw_bytes: bytes, target_dir: Path) -> str:
    """Convert raw image bytes to resized, compressed WebP and save to disk."""
    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode in ("RGBA", "LA", "P"):
                img = img.convert("RGBA")
            else:
                img = img.convert("RGB")

            max_dim = settings.MAX_IMAGE_DIMENSION
            if img.width > max_dim or img.height > max_dim:
                img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

            target_dir.mkdir(parents=True, exist_ok=True)
            filename = f"{uuid4().hex}.webp"
            output_path = target_dir / filename
            img.save(
                output_path,
                format="WEBP",
                quality=settings.WEBP_QUALITY,
                method=4,
            )
            return filename
    except (UnidentifiedImageError, OSError) as exc:
        raise ValueError("Invalid or corrupted image file") from exc


async def save_product_images_as_webp(files: List[UploadFile]) -> List[str]:
    """Validate, convert to WebP via Pillow, and return public media URLs."""
    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one image file is required",
        )

    max_bytes = settings.MAX_IMAGE_SIZE_MB * 1024 * 1024
    products_dir = settings.media_path / "products"
    saved_urls: List[str] = []

    for upload in files:
        if upload.content_type and upload.content_type.lower() not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported image type: {upload.content_type}",
            )

        raw_bytes = await upload.read()
        if not raw_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Empty file uploaded: {upload.filename}",
            )
        if len(raw_bytes) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"Image {upload.filename} exceeds {settings.MAX_IMAGE_SIZE_MB}MB limit",
            )

        try:
            filename = await asyncio.to_thread(_process_and_save_webp, raw_bytes, products_dir)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{upload.filename}: {exc}",
            ) from exc

        media_prefix = settings.MEDIA_URL.rstrip("/")
        saved_urls.append(f"{media_prefix}/products/{filename}")

    return saved_urls
