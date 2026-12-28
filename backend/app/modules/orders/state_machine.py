"""Order fulfillment state transitions and safe cancellation guards."""

from __future__ import annotations

from app.modules.payments.models import Payment

NEXT_TRANSITIONS: dict[str, set[str]] = {
    "CONFIRMED": {"PREPARING"},
    "PREPARING": {"SHIPPING"},
    "SHIPPING": {"COMPLETED"},
}


def is_safe_to_cancel(payments: list[Payment]) -> bool:
    for p in payments:
        if p.paid_at is not None or p.status == "SUCCEEDED":
            return False
        if p.status in {"CREATING", "PENDING", "PROCESSING", "REVIEW_REQUIRED"}:
            return False
        if p.status == "FAILED" and p.session_id:
            return False
    return True
