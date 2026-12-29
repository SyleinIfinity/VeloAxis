"""Private GCS objects with generation-conditional writes and deletes."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from functools import cached_property
from pathlib import Path
from typing import Protocol

import google.auth
from google.api_core.exceptions import GoogleAPIError, NotFound
from google.auth.credentials import Credentials, Signing
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request
from google.cloud import storage

from app.core.config import BACKEND_DIR, Settings


@dataclass(frozen=True)
class ObjectRef:
    bucket: str
    key: str
    generation: str | None = None


class StorageUnavailable(RuntimeError):
    """A storage operation failed. The adapter does not expose provider errors."""


class MediaStorage(Protocol):
    bucket: str

    def upload(self, key: str, data: bytes, content_type: str) -> ObjectRef: ...

    def delete(self, reference: ObjectRef) -> None: ...

    def signed_url(self, reference: ObjectRef, *, expires_at: datetime) -> str: ...


class GcsStorage:
    def __init__(self, settings: Settings) -> None:
        self.bucket = settings.gcs_bucket
        self._credentials_path = settings.gcs_credentials_path
        self._signer = settings.gcs_signer_service_account

    @cached_property
    def _auth(self) -> tuple[Credentials, str | None]:
        scopes = ["https://www.googleapis.com/auth/cloud-platform"]
        if self._credentials_path:
            path = BACKEND_DIR / Path(self._credentials_path)
            return google.auth.load_credentials_from_file(str(path), scopes=scopes)
        return google.auth.default(scopes=scopes)

    @cached_property
    def _client(self) -> storage.Client:
        credentials, project = self._auth
        return storage.Client(credentials=credentials, project=project)

    def _blob(self, reference: ObjectRef) -> storage.Blob:
        if not self.bucket or reference.bucket != self.bucket:
            raise StorageUnavailable("Unexpected media bucket")
        return self._client.bucket(self.bucket).blob(
            reference.key, generation=reference.generation
        )

    def upload(self, key: str, data: bytes, content_type: str) -> ObjectRef:
        try:
            blob = self._blob(ObjectRef(self.bucket, key))
            blob.upload_from_string(
                data, content_type=content_type, if_generation_match=0, timeout=15
            )
            if blob.generation is None:
                raise StorageUnavailable("GCS did not return an object generation")
            return ObjectRef(self.bucket, key, str(blob.generation))
        except (GoogleAPIError, GoogleAuthError, OSError, ValueError):
            raise StorageUnavailable("Upload failed") from None

    def delete(self, reference: ObjectRef) -> None:
        try:
            blob = self._blob(reference)
            if blob.generation is None:
                # Only reserved UUID keys are queued without a generation after
                # an interrupted upload. Pin the discovered version before delete.
                blob.reload(timeout=10)
            if blob.generation is None:
                raise StorageUnavailable("Missing object generation")
            blob.delete(if_generation_match=int(blob.generation), timeout=15)
        except NotFound:
            return
        except (GoogleAPIError, GoogleAuthError, OSError, ValueError):
            raise StorageUnavailable("Delete failed") from None

    def signed_url(self, reference: ObjectRef, *, expires_at: datetime) -> str:
        try:
            blob = self._blob(reference)
            credentials, _ = self._auth
            options = {}
            if self._signer and (
                not isinstance(credentials, Signing)
                or credentials.signer_email != self._signer
            ):
                credentials.refresh(Request())
                options.update(
                    service_account_email=self._signer, access_token=credentials.token
                )
            return blob.generate_signed_url(
                version="v4",
                expiration=expires_at,
                method="GET",
                generation=reference.generation,
                **options,
            )
        except (
            GoogleAPIError,
            GoogleAuthError,
            OSError,
            ValueError,
            AttributeError,
        ):
            raise StorageUnavailable("Signing failed") from None
