"""Avatar storage: Cloudinary when configured, otherwise safe local disk."""
import asyncio
import logging
import re
from pathlib import Path
from uuid import uuid4

import cloudinary
import cloudinary.uploader
from fastapi import HTTPException, UploadFile

from app.core.config import UPLOAD_DIR, settings

logger = logging.getLogger(__name__)
AVATAR_DIR = UPLOAD_DIR / "avatars"
_CLOUD_URL = re.compile(r"^https://res\.cloudinary\.com/[^/]+/image/upload/(?:[^/]+/)*?(?:v\d+/)?(?P<public_id>.+)\.\w+$")
_ALLOWED = {
    "image/png": (b"\x89PNG\r\n\x1a\n", ".png"),
    "image/jpeg": (b"\xff\xd8\xff", ".jpg"),
    "image/webp": (b"RIFF", ".webp"),
}


def cloudinary_enabled() -> bool:
    return bool(
        settings.CLOUDINARY_CLOUD_NAME
        and settings.CLOUDINARY_API_KEY
        and settings.CLOUDINARY_API_SECRET
    )


def _configure_cloudinary() -> None:
    cloudinary.config(
        cloud_name=settings.CLOUDINARY_CLOUD_NAME,
        api_key=settings.CLOUDINARY_API_KEY,
        api_secret=settings.CLOUDINARY_API_SECRET,
        secure=True,
    )


def _matches_image(content: bytes, content_type: str) -> bool:
    signature, extension = _ALLOWED[content_type]
    if not content.startswith(signature):
        return False
    return content_type != "image/webp" or content[8:12] == b"WEBP"


async def save_avatar(upload: UploadFile) -> str:
    content_type = (upload.content_type or "").split(";", 1)[0].lower()
    if content_type not in _ALLOWED:
        raise HTTPException(415, "Chỉ hỗ trợ ảnh PNG, JPG hoặc WebP.")

    content = await upload.read(settings.AVATAR_MAX_BYTES + 1)
    if len(content) > settings.AVATAR_MAX_BYTES:
        raise HTTPException(413, "Ảnh đại diện không được lớn hơn 2 MB.")
    if not content or not _matches_image(content, content_type):
        raise HTTPException(422, "Tệp tải lên không phải ảnh hợp lệ.")

    if cloudinary_enabled():
        _configure_cloudinary()
        try:
            result = await asyncio.to_thread(
                cloudinary.uploader.upload,
                content,
                folder=f"{settings.CLOUDINARY_FOLDER}/avatars",
                public_id=uuid4().hex,
                resource_type="image",
                transformation=[{"width": 256, "height": 256, "crop": "fill", "gravity": "face"}],
            )
        except Exception as exc:
            logger.exception("Cloudinary avatar upload failed")
            raise HTTPException(502, "Không thể tải ảnh lên dịch vụ lưu trữ. Vui lòng thử lại.") from exc
        finally:
            await upload.close()
        return result["secure_url"]

    AVATAR_DIR.mkdir(parents=True, exist_ok=True)
    _, extension = _ALLOWED[content_type]
    filename = f"{uuid4().hex}{extension}"
    target = AVATAR_DIR / filename
    target.write_bytes(content)
    await upload.close()
    return f"/api/uploads/avatars/{filename}"


def delete_avatar(avatar_url: str | None) -> None:
    if not avatar_url:
        return
    match = _CLOUD_URL.match(avatar_url)
    if match:
        # Only delete our own folder; failures must never block the user flow.
        public_id = match.group("public_id")
        if cloudinary_enabled() and public_id.startswith(f"{settings.CLOUDINARY_FOLDER}/avatars/"):
            try:
                _configure_cloudinary()
                cloudinary.uploader.destroy(public_id, resource_type="image")
            except Exception:
                logger.warning("Could not delete Cloudinary avatar %s", public_id)
        return
    if not avatar_url.startswith("/api/uploads/avatars/"):
        return
    filename = Path(avatar_url).name
    target = AVATAR_DIR / filename
    if target.parent == AVATAR_DIR and target.exists():
        target.unlink()