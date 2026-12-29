from io import BytesIO

import pytest
from fastapi import HTTPException
from PIL import Image

from app.modules.media.images import MAX_UPLOAD_BYTES, validate_image


@pytest.mark.parametrize(
    ("image_format", "content_type"),
    [
        ("PNG", "image/png"),
        ("JPEG", "image/jpeg"),
        ("WEBP", "image/webp"),
    ],
)
def test_raster_metadata_is_decoded_from_content(image_format, content_type):
    stream = BytesIO()
    Image.new("RGB", (4, 3), "white").save(stream, format=image_format)
    stream.seek(0)
    data, metadata = validate_image(stream)
    assert metadata.content_type == content_type
    assert (metadata.width, metadata.height, metadata.size_bytes) == (4, 3, len(data))


def test_oversize_upload_reads_at_most_limit_plus_one():
    class Oversized:
        def read(self, size):
            assert size == MAX_UPLOAD_BYTES + 1
            return b"x" * size

    with pytest.raises(HTTPException) as failure:
        validate_image(Oversized())
    assert failure.value.status_code == 422
