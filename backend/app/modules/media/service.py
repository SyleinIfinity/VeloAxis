"""Media metadata and authorization inside the caller's transaction."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Literal
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.integrations.gcs.storage import ObjectRef
from app.modules.media.models import MediaAsset
from app.modules.users.models import Customer, InternalAccount

Purpose = Literal["AVATAR", "CATEGORY", "PRODUCT", "BRAND"]
OBJECT_DIRECTORIES: dict[str, str] = {
    "AVATAR": "avatars",
    "CATEGORY": "categories",
    "PRODUCT": "products",
    "BRAND": "brands",
}
ASSET_REFERENCES = """
    SELECT asset_id FROM product_images
    UNION ALL SELECT cover_asset_id FROM categories
    UNION ALL SELECT logo_asset_id FROM brands
    UNION ALL SELECT avatar_asset_id FROM customers
    UNION ALL SELECT avatar_asset_id FROM internal_accounts
    UNION ALL SELECT image_asset_id FROM order_items
"""


@dataclass(frozen=True)
class ImageMetadata:
    extension: str
    content_type: str
    size_bytes: int
    width: int
    height: int
    checksum: str


@dataclass(frozen=True)
class UploadPlan:
    id: UUID
    bucket: str
    key: str


def _not_found() -> HTTPException:
    return HTTPException(404, "Không tìm thấy tệp hình ảnh.")


def prepare_upload(
    db: Session,
    *,
    bucket: str,
    purpose: Purpose,
    target_id: str | None,
    original_filename: str | None,
    image: ImageMetadata,
    customer: Customer | None,
    internal: InternalAccount | None,
) -> UploadPlan:
    if purpose == "AVATAR":
        if customer and internal:
            raise HTTPException(403, "Không xác định được phiên dùng để tải avatar.")
        if customer:
            return prepare_private_upload(
                db,
                bucket=bucket,
                image=image,
                original_filename=original_filename,
                customer_id=customer.id,
            )
        if internal:
            return prepare_private_upload(
                db,
                bucket=bucket,
                image=image,
                original_filename=original_filename,
                internal_id=internal.id,
            )
        raise HTTPException(401, "Vui lòng đăng nhập trước khi tải ảnh đại diện.")
    if internal is None:
        raise HTTPException(401, "Vui lòng đăng nhập quản trị nội bộ.")
    if internal.role_code != "ADMIN":
        raise HTTPException(403, "Chỉ Admin mới được tải ảnh catalog.")
    target_queries = {
        "PRODUCT": """SELECT id FROM products WHERE id=:target
                      UNION ALL SELECT product_id FROM product_variants WHERE id=:target
                      LIMIT 1""",
        "CATEGORY": "SELECT id FROM categories WHERE id=:target",
        "BRAND": "SELECT id FROM brands WHERE id=:target",
    }
    if purpose == "BRAND" and target_id is None:
        object_owner = "pending"
    else:
        object_owner = db.scalar(text(target_queries[purpose]), {"target": target_id})
    if object_owner is None:
        raise HTTPException(422, "Chọn đối tượng catalog hợp lệ trước khi tải ảnh.")
    return _prepare(
        db,
        bucket=bucket,
        purpose=purpose,
        target_id=target_id,
        object_owner=object_owner,
        original_filename=original_filename,
        image=image,
        internal_id=internal.id,
    )


def prepare_private_upload(
    db: Session,
    *,
    bucket: str,
    image: ImageMetadata,
    original_filename: str | None = None,
    customer_id: UUID | None = None,
    internal_id: UUID | None = None,
) -> UploadPlan:
    """Reserve an owner-scoped avatar before upload. The initiating code owns commits."""
    if (customer_id is None) == (internal_id is None):
        raise ValueError("Exactly one avatar owner is required")
    return _prepare(
        db,
        bucket=bucket,
        purpose="AVATAR",
        target_id=str(customer_id or internal_id),
        object_owner=str(customer_id or internal_id),
        original_filename=original_filename,
        image=image,
        customer_id=customer_id,
        internal_id=internal_id,
    )


def _prepare(
    db: Session,
    *,
    bucket: str,
    purpose: Purpose,
    target_id: str | None,
    object_owner: str,
    original_filename: str | None,
    image: ImageMetadata,
    customer_id: UUID | None = None,
    internal_id: UUID | None = None,
) -> UploadPlan:
    if not bucket:
        raise HTTPException(503, "Kho ảnh chưa được cấu hình.")
    asset_id = uuid4()
    key = f"{OBJECT_DIRECTORIES[purpose]}/{object_owner}/{asset_id}.{image.extension}"
    db.add(
        MediaAsset(
            id=asset_id,
            bucket=bucket,
            object_key=key,
            purpose=purpose,
            target_id=target_id,
            original_filename=(original_filename or f"{asset_id}.{image.extension}")[
                :255
            ],
            content_type=image.content_type,
            size_bytes=image.size_bytes,
            width=image.width,
            height=image.height,
            checksum=image.checksum,
            status="PENDING",
            visibility="PRIVATE" if purpose == "AVATAR" else "PUBLIC_CATALOG",
            customer_id=customer_id,
            internal_account_id=internal_id,
        )
    )
    db.flush()
    return UploadPlan(asset_id, bucket, key)


def finish_upload(db: Session, plan: UploadPlan, reference: ObjectRef) -> MediaAsset:
    """Finalize a successfully written object within the metadata transaction."""
    asset = db.get(MediaAsset, plan.id, with_for_update=True)
    if (
        asset is None
        or asset.status != "PENDING"
        or (asset.bucket, asset.object_key) != (reference.bucket, reference.key)
        or not reference.generation
    ):
        raise HTTPException(409, "Tệp tải lên không còn ở trạng thái chờ.")
    asset.generation = reference.generation
    asset.status = "READY"
    asset.updated_at = datetime.now(UTC)
    db.flush()
    return asset


def _is_ready(asset: MediaAsset | None) -> bool:
    return bool(asset and asset.status == "READY" and asset.deleted_at is None)


def lock_catalog_asset(db: Session, asset_id: UUID, purpose: str) -> MediaAsset:
    asset = db.get(MediaAsset, asset_id, with_for_update=True)
    if (
        asset is None
        or not _is_ready(asset)
        or asset.purpose != purpose
        or asset.visibility != "PUBLIC_CATALOG"
        or not asset.bucket
        or not asset.object_key
    ):
        raise HTTPException(422, "Ảnh không hợp lệ hoặc chưa sẵn sàng.")
    return asset


def bind_brand_logo(
    db: Session, asset_id: UUID, *, brand_id: str, uploader_id: UUID
) -> None:
    """Claim an unassigned brand upload or verify its existing brand target."""
    asset = lock_catalog_asset(db, asset_id, "BRAND")
    if asset.target_id == brand_id:
        return
    if (
        asset.target_id is not None
        or asset.internal_account_id != uploader_id
        or not asset.object_key.startswith("brands/pending/")
        or has_references(db, asset.id)
    ):
        raise HTTPException(422, "Logo chưa được cấp cho thương hiệu này.")
    asset.target_id = brand_id
    asset.updated_at = datetime.now(UTC)
    db.flush()


def lock_assets(db: Session, asset_ids: set[UUID]) -> None:
    if asset_ids:
        db.scalars(
            select(MediaAsset)
            .where(MediaAsset.id.in_(asset_ids))
            .order_by(MediaAsset.id)
            .with_for_update()
        ).all()


def lock_snapshot_assets(db: Session, asset_ids: set[UUID]) -> set[UUID]:
    """Protect current READY assets while the caller writes its order snapshot."""
    if not asset_ids:
        return set()
    return set(
        db.scalars(
            select(MediaAsset.id)
            .where(
                MediaAsset.id.in_(asset_ids),
                MediaAsset.status == "READY",
                MediaAsset.deleted_at.is_(None),
            )
            .order_by(MediaAsset.id)
            .with_for_update(read=True)
        )
    )


def lock_private_asset(
    db: Session,
    asset_id: UUID,
    *,
    customer_id: UUID | None = None,
    internal_id: UUID | None = None,
) -> MediaAsset:
    """Check ownership while the caller's avatar replacement transaction holds the row."""
    asset = db.get(MediaAsset, asset_id, with_for_update=True)
    if (
        asset is None
        or not _is_ready(asset)
        or asset.visibility != "PRIVATE"
        or asset.purpose != "AVATAR"
        or not (
            customer_id is not None
            and internal_id is None
            and asset.customer_id == customer_id
            or internal_id is not None
            and customer_id is None
            and asset.internal_account_id == internal_id
        )
    ):
        raise _not_found()
    return asset


def has_references(db: Session, asset_id: UUID) -> bool:
    return bool(
        db.scalar(
            text(
                f"SELECT EXISTS(SELECT 1 FROM ({ASSET_REFERENCES}) refs WHERE refs.asset_id=:id)"
            ),
            {"id": asset_id},
        )
    )


def queue_unreferenced(db: Session, asset_ids: list[UUID]) -> list[UUID]:
    """Queue deletions after relinking inside the owner's transaction."""
    if not asset_ids:
        return []
    db.flush()
    assets = db.scalars(
        select(MediaAsset)
        .where(MediaAsset.id.in_(asset_ids))
        .order_by(MediaAsset.id)
        .with_for_update()
    ).all()
    queued = []
    for asset in assets:
        if (
            asset.object_key.startswith(f"{OBJECT_DIRECTORIES[asset.purpose]}/")
            and _is_ready(asset)
            and not has_references(db, asset.id)
        ):
            asset.status = "DELETE_PENDING"
            asset.updated_at = datetime.now(UTC)
            queued.append(asset.id)
    db.flush()
    return queued


def resolve_readable_asset(
    db: Session,
    asset_id: UUID,
    customer: Customer | None,
    internal: InternalAccount | None,
) -> MediaAsset:
    from app.modules.catalog.service import is_public_catalog_image

    asset = db.get(MediaAsset, asset_id)
    if asset is None or not _is_ready(asset):
        raise _not_found()
    if internal and internal.role_code == "ADMIN":
        return asset
    if asset.visibility == "PRIVATE":
        if (customer and asset.customer_id == customer.id) or (
            internal and asset.internal_account_id == internal.id
        ):
            return asset
        raise _not_found()
    if is_public_catalog_image(db, asset_id, asset.purpose):
        return asset
    # A customer or currently assigned staff member may still read an order's image.
    if (customer or internal) and db.scalar(
        text("""SELECT EXISTS(SELECT 1 FROM order_items i JOIN orders o ON o.id=i.order_id
             WHERE i.image_asset_id=:id AND (o.customer_id=:customer OR o.assigned_staff_id=:staff))"""),
        {
            "id": asset_id,
            "customer": customer.id if customer else None,
            "staff": internal.id if internal else None,
        },
    ):
        return asset
    raise _not_found()
