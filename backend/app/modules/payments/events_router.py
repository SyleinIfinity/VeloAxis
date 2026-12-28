"""Internal service-to-service payment event callback routes."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.service_auth import require_payment_webhook_service
from app.db.session import get_db
from app.modules.payments import service as payments
from app.modules.payments.schemas import PaymentWebhookEventRequest

router = APIRouter(tags=["internal-payments"], include_in_schema=False)


def _settings(request: Request) -> Settings:
    s = getattr(request.app.state, "settings", None)
    return s if isinstance(s, Settings) else Settings()


@router.post(
    "/internal/v1/payment-events",
    dependencies=[Depends(require_payment_webhook_service)],
)
def ingest_payment_event(
    payload: PaymentWebhookEventRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return payments.apply_verified_payment_event(
        db, settings=_settings(request), payload=payload
    )
