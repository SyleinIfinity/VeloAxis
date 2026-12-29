from datetime import UTC, datetime, timedelta
from unittest.mock import Mock

from google.api_core.exceptions import NotFound

from app.core.config import Settings
from app.integrations.gcs.storage import GcsStorage, ObjectRef


def test_gcs_upload_sign_and_delete_use_object_generation(monkeypatch):
    storage = GcsStorage(
        Settings(_env_file=None, app_env="test", gcs_bucket="test-bucket")
    )
    client = Mock()
    bucket = client.bucket.return_value
    blob = bucket.blob.return_value
    blob.generation = 42
    blob.generate_signed_url.return_value = "https://media.example.test/test"
    monkeypatch.setitem(vars(storage), "_client", client)
    monkeypatch.setitem(vars(storage), "_auth", (Mock(), None))

    key = "products/fixture/asset.png"
    reference = storage.upload(key, b"image", "image/png")
    assert reference == ObjectRef("test-bucket", key, "42")
    blob.upload_from_string.assert_called_once_with(
        b"image", content_type="image/png", if_generation_match=0, timeout=15
    )

    expiry = datetime.now(UTC) + timedelta(minutes=15)
    assert (
        storage.signed_url(reference, expires_at=expiry)
        == blob.generate_signed_url.return_value
    )
    bucket.blob.assert_called_with(key, generation="42")
    blob.generate_signed_url.assert_called_once_with(
        method="GET", version="v4", expiration=expiry, generation="42"
    )

    blob.delete.side_effect = NotFound("object already deleted")
    storage.delete(reference)
    blob.delete.assert_called_once_with(if_generation_match=42, timeout=15)
    blob.reload.assert_not_called()
