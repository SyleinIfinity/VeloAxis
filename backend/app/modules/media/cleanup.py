"""Retry generation-conditional cleanup from durable MediaAsset states."""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from itertools import batched
from uuid import UUID

from sqlalchemy import and_, or_, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.integrations.gcs.storage import MediaStorage, ObjectRef, StorageUnavailable
from app.modules.media.models import MediaAsset
from app.modules.media.service import (
    ASSET_REFERENCES,
    OBJECT_DIRECTORIES,
    has_references,
)

logger = logging.getLogger(__name__)
ABANDONED_UPLOAD_AGE = timedelta(hours=24)


def queue_failed_upload(
    db: Session, asset_id: UUID, reference: ObjectRef | None
) -> None:
    """Save the compensation in a fresh transaction after the failed write rolls back."""
    asset = db.get(MediaAsset, asset_id, with_for_update=True)
    # If commit outcome was ambiguous and READY is visible now, keep the object.
    if asset is not None and asset.status == "PENDING":
        asset.generation = reference.generation if reference else None
        asset.status = "DELETE_PENDING"
        asset.updated_at = datetime.now(UTC)


def cleanup_pending(
    session_factory: Callable[[], Session],
    storage: MediaStorage,
    asset_ids: list[UUID] | None = None,
    *,
    limit: int = 25,
) -> None:
    """Attempt cleanup outside request transactions; retain failed work for retry."""
    if not storage.bucket or asset_ids == []:
        return
    batches = [None] if asset_ids is None else batched(dict.fromkeys(asset_ids), limit)
    for batch in batches:
        _cleanup_batch(session_factory, storage, batch, limit)


def _cleanup_batch(
    session_factory: Callable[[], Session],
    storage: MediaStorage,
    asset_ids: tuple[UUID, ...] | None,
    limit: int,
) -> None:
    cutoff = datetime.now(UTC) - ABANDONED_UPLOAD_AGE
    with session_factory() as db:
        statement = (
            select(MediaAsset.id)
            .where(
                MediaAsset.bucket == storage.bucket,
                or_(
                    *(
                        and_(
                            MediaAsset.purpose == purpose,
                            MediaAsset.object_key.startswith(f"{directory}/"),
                        )
                        for purpose, directory in OBJECT_DIRECTORIES.items()
                    )
                ),
                text(
                    f"NOT EXISTS(SELECT 1 FROM ({ASSET_REFERENCES}) refs "
                    "WHERE refs.asset_id=media_assets.id)"
                ),
                or_(
                    MediaAsset.status == "DELETE_PENDING",
                    and_(
                        MediaAsset.status.in_(("PENDING", "READY")),
                        MediaAsset.updated_at < cutoff,
                    ),
                ),
            )
            .order_by(MediaAsset.updated_at, MediaAsset.id)
            .limit(limit)
        )
        if asset_ids is not None:
            statement = statement.where(MediaAsset.id.in_(asset_ids))
        candidates = list(db.scalars(statement))

    for asset_id in candidates:
        try:
            with session_factory() as db:
                asset = db.get(MediaAsset, asset_id, with_for_update=True)
                if (
                    asset is None
                    or asset.status not in {"PENDING", "READY", "DELETE_PENDING"}
                    or (asset.status != "DELETE_PENDING" and asset.updated_at >= cutoff)
                    or has_references(db, asset.id)
                ):
                    continue
                reference = ObjectRef(asset.bucket, asset.object_key, asset.generation)
                asset.status = "DELETE_PENDING"
                asset.updated_at = datetime.now(UTC)
                db.commit()
            storage.delete(reference)
            with session_factory() as db:
                asset = db.get(MediaAsset, asset_id, with_for_update=True)
                if asset and asset.status == "DELETE_PENDING":
                    asset.status = "DELETED"
                    asset.deleted_at = asset.updated_at = datetime.now(UTC)
                    db.commit()
        except (StorageUnavailable, SQLAlchemyError):
            logger.warning("Media cleanup deferred for asset %s", asset_id)


def main() -> None:
    from sqlalchemy.orm import sessionmaker

    from app.core.config import Settings
    from app.db.session import database_engine
    from app.integrations.gcs.storage import GcsStorage

    settings = Settings()
    if (
        settings.app_env == "test"
        or not settings.database_url
        or not settings.gcs_bucket
    ):
        raise RuntimeError(
            "Media cleanup requires a configured non-test database and bucket"
        )
    engine = database_engine(settings.database_url.get_secret_value())
    try:
        cleanup_pending(sessionmaker(bind=engine), GcsStorage(settings))
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
