"""Email outbox (D03) & delivery attempts (D04) backed by Cloud Mailtrap Function."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlalchemy import func, select, text, update
from sqlalchemy.orm import Session

from app.core.codes import format_order_code
from app.core.config import Settings
from app.integrations.mail import client as mail_client
from app.modules.notifications.models import (
    CustomerNotification,
    EmailAttempt,
    EmailOutbox,
)
from app.modules.notifications.schemas import DeliveryDTO, NotificationDTO
from app.modules.users.models import InternalAccount

_EVENT_CONTRACT_MAP = {
    "STAFF_INVITED": "STAFF_INVITATION",
    "ORDER_DELIVERY_FAILED": "ORDER_STATUS_UPDATED",
    "ORDER_COD_COLLECTED": "ORDER_PAYMENT_SUCCEEDED",
}


def _sanitize_value(value: Any) -> Any:
    if isinstance(value, bool):
        return None
    if isinstance(value, (str, int)):
        return value
    if isinstance(value, list):
        cleaned = []
        for item in value:
            if isinstance(item, dict):
                sub = {
                    k: v
                    for k, v in item.items()
                    if isinstance(k, str)
                    and not isinstance(v, bool)
                    and isinstance(v, (str, int))
                }
                if sub:
                    cleaned.append(sub)
        return cleaned
    return None


def build_send_mail_command(outbox: EmailOutbox) -> tuple[str, dict[str, Any]]:
    """Map internal D03 outbox record into SendMail v1 contract event & template_data."""
    contract_event = _EVENT_CONTRACT_MAP.get(outbox.event_type, outbox.event_type)
    raw = dict(outbox.payload or {})
    if outbox.event_type.startswith("ORDER_"):
        # Older order producers may persist an internal cancellation/delivery note.
        raw.pop("note", None)
        raw.pop("public_note", None)
        if outbox.event_type == "ORDER_DELIVERY_FAILED":
            raw["note"] = "Giao hàng chưa thành công. Cửa hàng sẽ liên hệ để hỗ trợ."
    data: dict[str, Any] = {}
    for k, v in raw.items():
        sanitized = _sanitize_value(v)
        if sanitized is not None:
            data[k] = sanitized

    if contract_event == "STAFF_INVITATION":
        if "invite_url" not in data and "activation_url" in data:
            data["invite_url"] = data["activation_url"]
        if "user_code" not in data and "employee_code" in data:
            data["user_code"] = data["employee_code"]
        if "expires_minutes" not in data and isinstance(data.get("expires_hours"), int):
            data["expires_minutes"] = data["expires_hours"] * 60
    elif contract_event == "VOUCHER_GRANTED":
        if "release_name" not in data and "title" in data:
            data["release_name"] = data["title"]

    return contract_event, data


def enqueue_email(
    db: Session,
    *,
    settings: Settings | None = None,
    environment: str | None = None,
    event_type: str,
    dedup_key: str,
    recipient: str,
    payload: dict[str, Any],
    order_id: UUID | None = None,
    customer_challenge_id: UUID | None = None,
    invitation_id: UUID | None = None,
    voucher_id: UUID | None = None,
    internal_challenge_id: UUID | None = None,
    next_attempt_at: datetime | None = None,
) -> EmailOutbox:
    db.execute(
        text("SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))"),
        {"key": f"notification:{dedup_key}"},
    )
    existing = db.scalars(
        select(EmailOutbox).where(EmailOutbox.dedup_key == dedup_key)
    ).first()
    if existing is not None:
        return existing

    resolved_env = (
        environment
        if environment is not None
        else (
            settings.app_env
            if settings is not None
            else db.info.get("environment", "dev")
        )
    )
    outbox = EmailOutbox(
        order_id=order_id,
        customer_challenge_id=customer_challenge_id,
        invitation_id=invitation_id,
        voucher_id=voucher_id,
        internal_challenge_id=internal_challenge_id,
        event_type=event_type,
        dedup_key=dedup_key,
        recipient=recipient,
        payload=payload,
        environment=resolved_env,
        mail_mode="SANDBOX" if resolved_env == "test" else "LIVE",
        status="PENDING",
        next_attempt_at=next_attempt_at or datetime.now(UTC),
    )
    db.add(outbox)
    db.flush()
    enqueue_website_event(db, outbox)
    return outbox


def cancel_pending_invitation_emails(
    db: Session,
    invitation_ids: list[UUID],
    *,
    now: datetime | None = None,
) -> None:
    if not invitation_ids:
        return
    stamp = now or datetime.now(UTC)
    db.execute(
        update(EmailOutbox)
        .where(
            EmailOutbox.invitation_id.in_(invitation_ids),
            EmailOutbox.status == "PENDING",
        )
        .values(status="CANCELLED", updated_at=stamp)
    )


def cancel_pending_voucher_emails(db: Session, release_id: UUID) -> None:
    from app.modules.vouchers.models import CustomerVoucher

    db.execute(
        update(EmailOutbox)
        .where(
            EmailOutbox.voucher_id.in_(
                select(CustomerVoucher.id).where(
                    CustomerVoucher.release_id == release_id
                )
            ),
            EmailOutbox.status == "PENDING",
        )
        .values(
            status="CANCELLED",
            last_error_code="RELEASE_ENDED",
            updated_at=datetime.now(UTC),
        )
    )


def _source_valid(db: Session, entry: EmailOutbox, moment: datetime) -> bool:
    if entry.event_type == "VOUCHER_GRANTED":
        from app.modules.vouchers.issuance import delivery_is_valid

        return entry.voucher_id is not None and delivery_is_valid(
            db, entry.voucher_id, entry.recipient, moment=moment
        )
    if entry.event_type.startswith("ORDER_"):
        from app.modules.orders.models import Order

        order = db.get(Order, entry.order_id, populate_existing=True)
        if not order or order.customer_email != entry.recipient:
            return False
        if entry.event_type == "ORDER_DELIVERY_FAILED":
            return order.status == "SHIPPING"
        if entry.event_type == "ORDER_COD_COLLECTED":
            return order.payment_method == "COD" and order.status == "COMPLETED"
        if entry.event_type == "ORDER_STATUS_UPDATED":
            return entry.payload.get("status") == order.status
        if entry.event_type == "ORDER_PAYMENT_SUCCEEDED":
            return order.paid_at is not None and order.settled_payment_id is not None
    return True


def dispatch_outbox_entry(
    db: Session,
    settings: Settings,
    outbox: EmailOutbox,
) -> bool:
    now = datetime.now(UTC)
    # Claim one row per call. Commit before HTTP, never retry an unknown result.
    entry_id = outbox.id
    current = db.get(
        EmailOutbox, entry_id, with_for_update=True, populate_existing=True
    )
    if (
        not current
        or current.environment != settings.app_env
        or current.status != "PENDING"
        or current.next_attempt_at > now
        or (current.lease_until and current.lease_until > now)
    ):
        db.rollback()
        return False
    outbox = current
    if not _source_valid(db, outbox, now):
        outbox.status, outbox.last_error_code = "CANCELLED", "SOURCE_NO_LONGER_VALID"
        outbox.updated_at = now
        db.commit()
        return False
    token = uuid4().hex
    outbox.lease_token = token
    outbox.lease_until = now + timedelta(minutes=2)
    next_no = (
        db.scalar(
            select(func.coalesce(func.max(EmailAttempt.attempt_no), 0)).where(
                EmailAttempt.outbox_id == outbox.id
            )
        )
        or 0
    ) + 1
    outbox.status = "SENDING"
    outbox.attempt_count += 1
    outbox.updated_at = now
    attempt = EmailAttempt(
        outbox_id=outbox.id,
        attempt_no=next_no,
        status="REQUESTED",
        started_at=now,
    )
    db.add(attempt)
    db.flush()

    contract_event, template_data = build_send_mail_command(outbox)
    recipient = outbox.recipient
    db.commit()
    # Recheck after the claim has committed and immediately before HTTP. A row
    # cancelled while still queued must never be sent by a stale worker object.
    current = db.get(EmailOutbox, entry_id, populate_existing=True)
    if (
        not current
        or current.lease_token != token
        or not _source_valid(db, current, datetime.now(UTC))
    ):
        if current and current.lease_token == token:
            current.status, current.last_error_code = (
                "CANCELLED",
                "SOURCE_NO_LONGER_VALID",
            )
            current.lease_token = current.lease_until = None
            attempt.status, attempt.error_code, attempt.finished_at = (
                "FAILED",
                "SOURCE_NO_LONGER_VALID",
                datetime.now(UTC),
            )
            db.commit()
        else:
            db.rollback()
        return False
    db.commit()
    transport = (
        mail_client.deliver_mail
        if contract_event.startswith("ORDER_") or contract_event == "VOUCHER_GRANTED"
        else mail_client.send_mail
    )
    result = transport(
        settings,
        recipient=recipient,
        event=contract_event,
        outbox_id=str(entry_id),
        data=template_data,
    )
    accepted = bool(result)
    finished = datetime.now(UTC)
    outbox = db.get(EmailOutbox, entry_id, with_for_update=True, populate_existing=True)
    if not outbox or outbox.lease_token != token or outbox.status != "SENDING":
        db.rollback()
        return False
    outbox.lease_token = None
    outbox.lease_until = None
    attempt.finished_at = finished
    if accepted:
        attempt.status = "ACCEPTED"
        outbox.status = "PROVIDER_ACCEPTED"
        outbox.accepted_at = finished
        outbox.last_error_code = None
        if isinstance(result, mail_client.DeliveryResult):
            outbox.provider_message_id = attempt.provider_message_id = (
                result.provider_message_id
            )
    elif isinstance(result, mail_client.DeliveryResult) and result.status in {
        "FAILED_PERMANENT",
        "RETRYABLE",
    }:
        attempt.status, attempt.error_code = (
            "RETRYABLE" if result.status == "RETRYABLE" else "FAILED",
            result.error_code
            or (
                "PROVIDER_RATE_LIMITED"
                if result.status == "RETRYABLE"
                else "PROVIDER_REJECTED"
            ),
        )
        # Existing outbox schema parks confirmed failures here for manual retry;
        # the attempt and error code distinguish rate limiting from rejection.
        outbox.status, outbox.last_error_code = "FAILED_PERMANENT", attempt.error_code
        if result.status == "RETRYABLE":
            outbox.next_attempt_at = finished + timedelta(minutes=1)
    else:
        attempt.status = "UNKNOWN"
        attempt.error_code = "PROVIDER_UNCONFIRMED"
        outbox.status = "OUTCOME_UNKNOWN"
        outbox.last_error_code = "PROVIDER_UNCONFIRMED"
    outbox.updated_at = finished
    db.commit()
    return accepted


def enqueue_website_event(db: Session, entry: EmailOutbox) -> None:
    """Same caller-owned transaction; transport never owns website read state."""
    customer_id = None
    if entry.event_type == "VOUCHER_GRANTED":
        from app.modules.vouchers.models import CustomerVoucher

        voucher = db.get(CustomerVoucher, entry.voucher_id)
        customer_id = voucher.customer_id if voucher else None
        title, body, path = (
            "Bạn có voucher mới",
            "Voucher đã được thêm vào ví. Vui lòng kiểm tra điều kiện và hạn sử dụng.",
            "/account/vouchers",
        )
    elif entry.event_type.startswith("ORDER_"):
        from app.modules.orders.models import Order

        order = db.get(Order, entry.order_id)
        customer_id = order.customer_id if order else None
        title = {
            "ORDER_COD_COLLECTED": "Đã xác nhận thu tiền COD",
            "ORDER_DELIVERY_FAILED": "Giao hàng chưa thành công",
            "ORDER_PAYMENT_SUCCEEDED": "Đã xác nhận thanh toán",
        }.get(entry.event_type, "Cập nhật đơn hàng")
        body, path = (
            "Vui lòng xem chi tiết đơn hàng để theo dõi.",
            f"/account/orders/{entry.order_id}",
        )
    else:
        return
    if customer_id is not None:
        db.add(
            CustomerNotification(
                customer_id=customer_id,
                event_type=entry.event_type,
                source_key=entry.dedup_key,
                title=title,
                body=body,
                target_path=path,
            )
        )
        db.flush()


def enqueue_order_business_event(
    db: Session,
    *,
    order_id: UUID,
    event_type: str,
    source_event_id: UUID,
    settings: Settings | None = None,
) -> EmailOutbox:
    """Orders persists a verified event first; caller owns commit and rollback.

    source_event_id must identify a durable, confirmed delivery/COD event, never
    an id supplied by a browser. This function does not prove collection itself.
    """
    from app.modules.orders.models import Order

    order = db.get(Order, order_id)
    if not order or event_type not in {"ORDER_DELIVERY_FAILED", "ORDER_COD_COLLECTED"}:
        raise HTTPException(409, "Sự kiện đơn hàng không hợp lệ.")
    if (event_type == "ORDER_DELIVERY_FAILED" and order.status != "SHIPPING") or (
        event_type == "ORDER_COD_COLLECTED"
        and (order.payment_method != "COD" or order.status != "COMPLETED")
    ):
        raise HTTPException(409, "Trạng thái đơn hàng không phù hợp.")
    source = (
        str(source_event_id) if event_type == "ORDER_DELIVERY_FAILED" else "collected"
    )
    return enqueue_email(
        db,
        settings=settings,
        order_id=order.id,
        event_type=event_type,
        dedup_key=f"{event_type}:{order.id}:{source}",
        recipient=order.customer_email,
        payload={
            "order_number": format_order_code(order.order_number),
            "customer_name": order.customer_name,
            "total_amount": order.total_amount,
            "status": order.status,
        },
    )


def delivery_dto(entry: EmailOutbox) -> DeliveryDTO:
    local, _, domain = entry.recipient.partition("@")
    return DeliveryDTO(
        id=entry.id,
        event_type=entry.event_type,
        status=entry.status,
        recipient=f"{local[:1]}***@{domain}",
        order_id=entry.order_id,
        voucher_id=entry.voucher_id,
        attempt_count=entry.attempt_count,
        last_error_code=entry.last_error_code,
        provider_message_id=entry.provider_message_id,
        accepted_at=entry.accepted_at,
        created_at=entry.created_at,
        next_attempt_at=entry.next_attempt_at,
    )


def delivery_status_for_order(
    db: Session, *, order_id: UUID, page: int = 1, page_size: int = 20
) -> dict[str, Any]:
    """Read only. Order caller must authorize access to the order first."""
    from app.modules.notifications import repository

    rows, total = repository.deliveries(
        db, source_id=order_id, page=page, page_size=page_size
    )
    return {
        "items": [delivery_dto(r) for r in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


def retry_delivery(
    db: Session,
    settings: Settings,
    delivery_id: UUID,
    actor: InternalAccount,
    reason: str,
    *,
    release_id: UUID | None = None,
) -> DeliveryDTO:
    from app.modules.audit.models import record_audit
    from app.modules.vouchers.models import CustomerVoucher

    if release_id is not None:
        from app.modules.vouchers.service import scoped_release

        scoped_release(db, release_id, actor, lock=True)

    entry = db.get(
        EmailOutbox, delivery_id, with_for_update=True, populate_existing=True
    )
    if not entry or entry.environment != settings.app_env:
        raise HTTPException(404, "Không tìm thấy lần gửi.")
    if release_id is not None:
        voucher = (
            db.get(CustomerVoucher, entry.voucher_id) if entry.voucher_id else None
        )
        if (
            not voucher
            or voucher.release_id != release_id
            or entry.event_type != "VOUCHER_GRANTED"
        ):
            raise HTTPException(404, "Không tìm thấy lần gửi của đợt.")
    elif actor.role_code != "ADMIN":
        raise HTTPException(403, "Cần quyền quản trị.")
    if entry.event_type not in {
        "VOUCHER_GRANTED",
        "ORDER_DELIVERY_FAILED",
        "ORDER_COD_COLLECTED",
        "ORDER_STATUS_UPDATED",
        "ORDER_PAYMENT_SUCCEEDED",
    }:
        raise HTTPException(
            409, "Sử dụng luồng cấp lại xác thực hoặc lời mời tương ứng."
        )
    if not _source_valid(db, entry, datetime.now(UTC)):
        raise HTTPException(409, "Sự kiện không còn hiệu lực.")
    if entry.status == "PENDING" and entry.attempt_count > 0:
        result = delivery_dto(entry)
        db.commit()
        return result
    attempts = list(
        db.scalars(
            select(EmailAttempt)
            .where(EmailAttempt.outbox_id == entry.id)
            .order_by(EmailAttempt.attempt_no)
        )
    )
    if (
        entry.status != "FAILED_PERMANENT"
        or entry.lease_token
        or entry.lease_until
        or not attempts
        or attempts[-1].status not in {"FAILED", "RETRYABLE"}
        or any(a.status in {"UNKNOWN", "REQUESTED", "ACCEPTED"} for a in attempts)
    ):
        raise HTTPException(409, "Chỉ gửi lại thư đã xác nhận thất bại.")
    if attempts[-1].status == "RETRYABLE" and entry.next_attempt_at > datetime.now(UTC):
        raise HTTPException(
            409,
            {
                "code": "MAIL_RETRY_NOT_DUE",
                "message": "Chưa đến thời điểm thử lại sau giới hạn gửi.",
            },
        )
    entry.status, entry.last_error_code = "PENDING", None
    entry.next_attempt_at = entry.updated_at = datetime.now(UTC)
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action="EMAIL_RETRY_REQUESTED",
        entity_type="EMAIL_OUTBOX",
        entity_id=str(entry.id),
        reason=reason,
        changes={"previous_attempt": entry.attempt_count},
    )
    db.flush()
    result = delivery_dto(entry)
    db.commit()
    return result


def mark_notification_read(
    db: Session, customer_id: UUID, notification_id: UUID
) -> NotificationDTO:
    row = db.scalar(
        select(CustomerNotification)
        .where(
            CustomerNotification.id == notification_id,
            CustomerNotification.customer_id == customer_id,
        )
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if row is None:
        raise HTTPException(404, "Không tìm thấy thông báo.")
    if row.read_at is None:
        row.read_at = datetime.now(UTC)
    result = NotificationDTO.model_validate(row)
    db.commit()
    return result
