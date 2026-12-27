from datetime import UTC, datetime, timedelta
from typing import Annotated
from uuid import UUID

import google.auth
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse
from google.api_core.exceptions import GoogleAPICallError
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request as GoogleRequest
from google.cloud import storage
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.catalog.repository import PUBLIC_VARIANT_FROM, PUBLIC_VISIBILITY, query

router = APIRouter(prefix="/api/v1", tags=["catalog"])


class MediaURL(BaseModel):
    url: str
    expires_at: datetime


@router.get("/media/{asset_id}/url", response_model=MediaURL)
def catalog_media(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    asset_id: UUID,
    redirect: bool = False,
) -> MediaURL | RedirectResponse:
    assets = query(
        db,
        f"""WITH visible AS (
        SELECT v.id,v.product,v.image_asset_id {PUBLIC_VARIANT_FROM} WHERE {PUBLIC_VISIBILITY}
    ) SELECT a.bucket,a.object_key,a.generation FROM media_assets a
        WHERE a.id=:id AND a.status='READY' AND a.visibility='PUBLIC_CATALOG' AND a.deleted_at IS NULL
        AND ((a.purpose='CATEGORY' AND EXISTS(SELECT 1 FROM categories WHERE cover=a.id AND is_active))
        OR (a.purpose='BRAND' AND EXISTS(SELECT 1 FROM brands WHERE logo_asset_id=a.id AND is_active))
        OR (a.purpose='PRODUCT' AND (
            EXISTS(SELECT 1 FROM visible WHERE image_asset_id=a.id)
            OR EXISTS(SELECT 1 FROM product_images pi JOIN visible v ON v.product=pi.product
              AND (pi.variant_id IS NULL OR pi.variant_id=v.id) WHERE pi.asset=a.id)
        )))""",
        id=asset_id,
    )
    db.rollback()
    if not assets:
        raise HTTPException(404, "Ảnh không khả dụng.")
    asset = assets[0]
    settings = request.app.state.settings
    if not settings.gcs_bucket or asset["bucket"] != settings.gcs_bucket:
        raise HTTPException(503, "Kho ảnh chưa khả dụng.")
    expires = datetime.now(UTC) + timedelta(minutes=15)
    try:
        credentials, project = google.auth.default(
            scopes=["https://www.googleapis.com/auth/cloud-platform"]
        )
        signer = settings.gcs_signer_service_account
        options = {}
        if signer:
            credentials.refresh(GoogleRequest())
            options.update(service_account_email=signer, access_token=credentials.token)
        blob = (
            storage.Client(project=project, credentials=credentials)
            .bucket(settings.gcs_bucket)
            .blob(asset["object_key"])
        )
        url = blob.generate_signed_url(
            version="v4",
            expiration=expires,
            credentials=credentials,
            generation=asset["generation"],
            **options,
        )
    except (
        GoogleAuthError,
        GoogleAPICallError,
        AttributeError,
        ValueError,
        RuntimeError,
    ):
        raise HTTPException(503, "Chưa cấp được đường dẫn ảnh.") from None
    if redirect:
        return RedirectResponse(url, headers={"Cache-Control": "private, no-store"})
    return MediaURL(url=url, expires_at=expires)
