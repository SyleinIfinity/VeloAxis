"""Bounded decoding of supported raster uploads."""

from __future__ import annotations

import hashlib
from io import BytesIO
from typing import BinaryIO

from fastapi import HTTPException
from PIL import Image, UnidentifiedImageError

from app.modules.media.service import ImageMetadata

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_DECODED_PIXELS = 25_000_000
FORMATS = {
    "PNG": ("png", "image/png"),
    "JPEG": ("jpg", "image/jpeg"),
    "WEBP": ("webp", "image/webp"),
}


def validate_image(source: BinaryIO) -> tuple[bytes, ImageMetadata]:
    data = source.read(MAX_UPLOAD_BYTES + 1)
    if not data or len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(422, "Ảnh phải có dung lượng lớn hơn 0 và tối đa 5 MiB.")

    try:
        with Image.open(BytesIO(data), formats=list(FORMATS)) as candidate:
            image_format = candidate.format
            width, height = candidate.size
            if width <= 0 or height <= 0 or width * height > MAX_DECODED_PIXELS:
                raise HTTPException(422, "Kích thước ảnh vượt giới hạn.")
            candidate.verify()
        # verify() checks container integrity without fully decoding pixels.
        with Image.open(BytesIO(data), formats=list(FORMATS)) as decoded:
            decoded_pixels = 0
            for frame in range(getattr(decoded, "n_frames", 1)):
                decoded.seek(frame)
                decoded_pixels += decoded.width * decoded.height
                if decoded_pixels > MAX_DECODED_PIXELS:
                    raise HTTPException(422, "Kích thước ảnh vượt giới hạn.")
                decoded.load()
    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        OSError,
        SyntaxError,
        ValueError,
    ):
        raise HTTPException(
            422, "Chỉ nhận ảnh PNG, JPEG hoặc WebP có thể giải mã."
        ) from None
    if image_format not in FORMATS:
        raise HTTPException(422, "Chỉ nhận ảnh PNG, JPEG hoặc WebP.")
    extension, content_type = FORMATS[image_format]
    return data, ImageMetadata(
        extension=extension,
        content_type=content_type,
        size_bytes=len(data),
        width=width,
        height=height,
        checksum=hashlib.sha256(data).hexdigest(),
    )
