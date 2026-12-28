"""Upload and serve MediaAsset objects with owner and catalog authorization."""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Annotated, cast
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    Response,
    UploadFile,
)
from fastapi.responses import FileResponse, RedirectResponse
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import BACKEND_DIR
from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.integrations.gcs.storage import MediaStorage, ObjectRef, StorageUnavailable
from app.modules.auth.dependencies import get_optional_customer, get_optional_internal
from app.modules.media.cleanup import cleanup_pending, queue_failed_upload
from app.modules.media.dependencies import get_storage
from app.modules.media.images import validate_image
from app.modules.media.service import Purpose, finish_upload, prepare_upload
from app.modules.media.service import resolve_readable_asset as _resolve_readable_asset
from app.modules.users.models import Customer, InternalAccount

router = APIRouter(prefix="/api/v1/media", tags=["media"])
LOCAL_MEDIA_DIR = BACKEND_DIR / ".local_media"
IMAGE_URL_TTL = timedelta(minutes=15)
NO_CACHE = {"Cache-Control": "private, no-store"}
logger = logging.getLogger(__name__)
Storage = Annotated[MediaStorage, Depends(get_storage)]


class MediaDTO(BaseModel):
    id: UUID
    purpose: str
    target_id: str | None
    status: str
    content_type: str | None
    size_bytes: int | None
    width: int | None
    height: int | None
    url: str


class MediaUrlDTO(BaseModel):
    id: UUID
    url: str
    expires_at: datetime


@router.post(
    "",
    response_model=MediaDTO,
    status_code=201,
    dependencies=[Depends(customer_mutation)],
    responses={503: {"description": "Không lưu được ảnh"}},
)
def upload_media(
    request: Request,
    storage: Storage,
    file: UploadFile = File(...),
    purpose: str = Form(default="PRODUCT"),
    target_id: str | None = Form(
        default=None, description="ID đích catalog. Bỏ trống khi tải logo cho hãng mới."
    ),
    customer: Customer | None = Depends(get_optional_customer),
    internal: InternalAccount | None = Depends(get_optional_internal),
    db: Session = Depends(get_db),
) -> MediaDTO:
    norm_purpose = purpose.strip().upper()
    if norm_purpose not in {"AVATAR", "CATEGORY", "PRODUCT", "BRAND"}:
        raise HTTPException(
            422, "purpose phải là AVATAR, CATEGORY, PRODUCT hoặc BRAND."
        )
    if norm_purpose != "AVATAR":
        if internal is None:
            raise HTTPException(401, "Vui lòng đăng nhập quản trị nội bộ.")
        if internal.role_code != "ADMIN":
            raise HTTPException(403, "Chỉ Admin mới được tải ảnh catalog.")
    else:
        origin = request.headers.get("origin")
        settings = request.app.state.settings
        office = origin in settings.office_origins()
        storefront = origin in settings.allowed_web_origins()
        if office and not storefront:
            customer = None
        elif storefront and not office:
            internal = None
        if customer is None and internal is None:
            raise HTTPException(401, "Vui lòng đăng nhập trước khi tải ảnh đại diện.")

    data, metadata = validate_image(file.file)
    try:
        plan = prepare_upload(
            db,
            bucket=storage.bucket,
            purpose=cast(Purpose, norm_purpose),
            target_id=(target_id or "").strip() or None,
            original_filename=file.filename,
            image=metadata,
            customer=customer,
            internal=internal,
        )
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        logger.warning("Could not reserve media upload")
        raise HTTPException(503, "Chưa lưu được ảnh. Vui lòng thử lại.") from None
    reference = None
    try:
        reference = storage.upload(plan.key, data, metadata.content_type)
        asset = finish_upload(db, plan, reference)
        result = MediaDTO(
            id=asset.id,
            purpose=asset.purpose,
            target_id=asset.target_id,
            status=asset.status,
            content_type=asset.content_type,
            size_bytes=asset.size_bytes,
            width=asset.width,
            height=asset.height,
            url=f"/api/v1/media/{asset.id}/raw",
        )
        db.commit()
        return result
    except (StorageUnavailable, SQLAlchemyError, HTTPException):
        db.rollback()
        if reference is None:
            # An interrupted upload may have reached GCS. The committed reservation
            # is reclaimed after the in-flight upload has had time to settle.
            logger.warning("Media upload interrupted for asset %s", plan.id)
        else:
            try:
                queue_failed_upload(db, plan.id, reference)
                db.commit()
            except SQLAlchemyError:
                db.rollback()
                logger.warning(
                    "Media upload compensation deferred for asset %s", plan.id
                )
            else:
                cleanup_pending(request.app.state.database_session, storage, [plan.id])
        raise HTTPException(503, "Chưa lưu được ảnh. Vui lòng thử lại.") from None


def _requires_gcs(reference: ObjectRef) -> bool:
    return reference.bucket not in {
        "veloaxis-local",
        "veloaxis-static",
        "veloaxis-static-cat",
    }


def _signed(storage: MediaStorage, reference: ObjectRef, expires_at: datetime) -> str:
    try:
        return storage.signed_url(reference, expires_at=expires_at)
    except StorageUnavailable:
        raise HTTPException(503, "Chưa cấp được đường dẫn ảnh.") from None


@router.get(
    "/{asset_id}/url",
    response_model=MediaUrlDTO,
    responses={
        307: {"description": "Chuyển hướng khi redirect=true"},
        404: {"description": "Không tìm thấy ảnh có thể truy cập"},
        503: {"description": "Không cấp được URL ký"},
    },
)
def get_media_url(
    asset_id: UUID,
    response: Response,
    storage: Storage,
    redirect: bool = False,
    customer: Customer | None = Depends(get_optional_customer),
    internal: InternalAccount | None = Depends(get_optional_internal),
    db: Session = Depends(get_db),
) -> MediaUrlDTO | RedirectResponse:
    asset = _resolve_readable_asset(db, asset_id, customer, internal)
    reference = ObjectRef(asset.bucket, asset.object_key, asset.generation)
    db.rollback()
    expires_at = datetime.now(UTC) + IMAGE_URL_TTL
    url = (
        _signed(storage, reference, expires_at)
        if _requires_gcs(reference)
        else f"/api/v1/media/{asset_id}/raw"
    )
    if redirect:
        return RedirectResponse(url, headers=NO_CACHE)
    response.headers.update(NO_CACHE)
    return MediaUrlDTO(id=asset_id, url=url, expires_at=expires_at)


@router.get(
    "/{asset_id}/raw",
    responses={
        307: {"description": "Chuyển hướng tới URL GCS đã ký"},
        404: {"description": "Không tìm thấy ảnh có thể truy cập"},
        503: {"description": "Không cấp được URL ký"},
    },
)
def get_media_raw(
    asset_id: UUID,
    storage: Storage,
    customer: Customer | None = Depends(get_optional_customer),
    internal: InternalAccount | None = Depends(get_optional_internal),
    db: Session = Depends(get_db),
) -> Response:
    asset = _resolve_readable_asset(db, asset_id, customer, internal)
    reference = ObjectRef(asset.bucket, asset.object_key, asset.generation)
    content_type = asset.content_type or "application/octet-stream"
    db.rollback()

    if _requires_gcs(reference):
        url = _signed(storage, reference, datetime.now(UTC) + IMAGE_URL_TTL)
        return RedirectResponse(url, headers=NO_CACHE)
    if reference.bucket == "veloaxis-local":
        root = LOCAL_MEDIA_DIR.resolve()
        candidate = (root / Path(reference.key).name).resolve()
    else:
        root = (BACKEND_DIR.parent / "frontend" / "public").resolve()
        candidate = (root / reference.key.removeprefix("public/")).resolve()
    if not candidate.is_relative_to(root) or not candidate.is_file():
        raise HTTPException(404, "Không tìm thấy tệp hình ảnh.")
    headers = {**NO_CACHE, "X-Content-Type-Options": "nosniff"}
    if content_type == "image/svg+xml":
        headers["Content-Security-Policy"] = (
            "sandbox; default-src 'none'; style-src 'unsafe-inline'"
        )
    return FileResponse(candidate, media_type=content_type, headers=headers)
