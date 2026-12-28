"""Domain F (F01 media_assets) upload & serving router (ERD v7: customer_id XOR internal_account_id)."""

from __future__ import annotations

import hashlib
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from fastapi.responses import FileResponse, RedirectResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import BACKEND_DIR
from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import get_optional_customer, get_optional_internal
from app.modules.media.models import MediaAsset
from app.modules.users.models import Customer, InternalAccount

router = APIRouter(prefix="/api/v1/media", tags=["media"])
LOCAL_MEDIA_DIR = BACKEND_DIR / ".local_media"
ALLOWED_MIME = {"image/png", "image/jpeg", "image/webp", "image/svg+xml"}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024


class MediaDTO(BaseModel):
    id: UUID
    purpose: str
    target_id: str | None
    status: str
    content_type: str | None
    size_bytes: int | None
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
)
async def upload_media(
    file: UploadFile = File(...),
    purpose: str = Form(default="PRODUCT"),
    target_id: str | None = Form(default=None),
    customer: Customer | None = Depends(get_optional_customer),
    internal: InternalAccount | None = Depends(get_optional_internal),
    db: Session = Depends(get_db),
) -> MediaDTO:
    norm_purpose = purpose.strip().upper()
    if norm_purpose not in {"AVATAR", "CATEGORY", "PRODUCT", "BRAND"}:
        raise HTTPException(
            422, "purpose phải là AVATAR, CATEGORY, PRODUCT hoặc BRAND."
        )

    owner_customer_id: UUID | None = None
    owner_internal_id: UUID | None = None
    resolved_target = target_id

    if norm_purpose != "AVATAR":
        if internal is None:
            raise HTTPException(401, "Vui lòng đăng nhập quản trị nội bộ.")
        if internal.role_code != "ADMIN":
            raise HTTPException(403, "Chỉ Admin mới được tải ảnh catalog.")
        owner_internal_id = internal.id
    else:
        if customer is not None:
            owner_customer_id = customer.id
            resolved_target = str(customer.id)
        elif internal is not None:
            owner_internal_id = internal.id
            resolved_target = str(internal.id)
        else:
            raise HTTPException(401, "Vui lòng đăng nhập trước khi tải ảnh đại diện.")

    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(422, "Chỉ chấp nhận ảnh PNG, JPEG, WEBP hoặc SVG.")

    data = await file.read()
    if not data or len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(422, "Kích thước tệp không hợp lệ (tối đa 10 MB).")

    ext = Path(file.filename or "upload.png").suffix.lower() or ".png"
    asset_id = uuid4()
    object_key = f"local/{norm_purpose.lower()}/{asset_id}{ext}"
    LOCAL_MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    disk_path = LOCAL_MEDIA_DIR / f"{asset_id}{ext}"
    disk_path.write_bytes(data)

    checksum = hashlib.sha256(data).hexdigest()
    asset = MediaAsset(
        id=asset_id,
        bucket="veloaxis-local",
        object_key=object_key,
        original_filename=(file.filename or f"{asset_id}{ext}")[:255],
        content_type=file.content_type,
        size_bytes=len(data),
        checksum=checksum,
        purpose=norm_purpose,
        target_id=resolved_target,
        visibility="PRIVATE" if norm_purpose == "AVATAR" else "PUBLIC_CATALOG",
        status="READY",
        customer_id=owner_customer_id,
        internal_account_id=owner_internal_id,
    )
    db.add(asset)
    db.commit()
    return MediaDTO(
        id=asset.id,
        purpose=asset.purpose,
        target_id=asset.target_id,
        status=asset.status,
        content_type=asset.content_type,
        size_bytes=asset.size_bytes,
        url=f"/api/v1/media/{asset.id}/raw",
    )


def _resolve_readable_asset(
    db: Session,
    asset_id: UUID,
    customer: Customer | None,
    internal: InternalAccount | None,
) -> MediaAsset:
    asset = db.get(MediaAsset, asset_id)
    if asset is None or asset.status != "READY" or asset.deleted_at is not None:
        raise HTTPException(404, "Không tìm thấy tệp hình ảnh.")
    if asset.visibility != "PUBLIC_CATALOG":
        is_customer_owner = (
            customer is not None
            and asset.customer_id is not None
            and asset.customer_id == customer.id
        )
        is_internal_owner = (
            internal is not None
            and asset.internal_account_id is not None
            and asset.internal_account_id == internal.id
        )
        is_admin = internal is not None and internal.role_code == "ADMIN"
        if not (is_customer_owner or is_internal_owner or is_admin):
            raise HTTPException(404, "Không tìm thấy tệp hình ảnh.")
    return asset


@router.get("/{asset_id}/url", response_model=MediaUrlDTO)
def get_media_url(
    asset_id: UUID,
    redirect: bool = False,
    customer: Customer | None = Depends(get_optional_customer),
    internal: InternalAccount | None = Depends(get_optional_internal),
    db: Session = Depends(get_db),
) -> MediaUrlDTO | RedirectResponse:
    asset = _resolve_readable_asset(db, asset_id, customer, internal)
    raw_url = f"/api/v1/media/{asset.id}/raw"
    if redirect:
        return RedirectResponse(raw_url, headers={"Cache-Control": "private, no-store"})
    return MediaUrlDTO(
        id=asset.id,
        url=raw_url,
        expires_at=datetime.now(UTC) + timedelta(hours=1),
    )


@router.get("/{asset_id}/raw")
def get_media_raw(
    asset_id: UUID,
    customer: Customer | None = Depends(get_optional_customer),
    internal: InternalAccount | None = Depends(get_optional_internal),
    db: Session = Depends(get_db),
) -> Response:
    asset = _resolve_readable_asset(db, asset_id, customer, internal)

    if asset.bucket == "veloaxis-local":
        fname = Path(asset.object_key).name
        candidate = LOCAL_MEDIA_DIR / fname
        if candidate.is_file():
            return FileResponse(
                candidate, media_type=asset.content_type or "application/octet-stream"
            )
    static_root = BACKEND_DIR.parent / "frontend" / "public"
    if asset.object_key.startswith("public/"):
        candidate = (static_root / asset.object_key.removeprefix("public/")).resolve()
        if candidate.is_relative_to(static_root.resolve()) and candidate.is_file():
            return FileResponse(
                candidate, media_type=asset.content_type or "image/svg+xml"
            )

    label = (
        (asset.original_filename or "VeloAxis")[:28].replace("<", "").replace(">", "")
    )
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">'
        '<rect width="800" height="600" fill="#F3F4F6"/>'
        '<rect x="40" y="40" width="720" height="520" rx="20" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="2"/>'
        '<circle cx="290" cy="340" r="78" fill="none" stroke="#EA580C" stroke-width="10"/>'
        '<circle cx="510" cy="340" r="78" fill="none" stroke="#111827" stroke-width="10"/>'
        '<path d="M290 340 L375 235 L465 235 L510 340 M375 235 L400 340 L290 340 M465 235 L400 340" '
        'fill="none" stroke="#111827" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<text x="400" y="485" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="700" fill="#1F2937">{label}</text>'
        "</svg>"
    )
    return Response(content=svg, media_type="image/svg+xml")
