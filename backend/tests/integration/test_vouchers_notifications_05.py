"""Task 05: real PostgreSQL, controllable clock, fake mail, concurrent workers."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from threading import Barrier
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.core.codes import format_order_code
from app.core.config import Settings
from app.core.security import hash_password
from app.db.session import database_engine, get_db
from app.integrations.mail import client as mail
from app.main import create_app
from app.modules.audit.models import AuditLog
from app.modules.auth.dependencies import (
    require_admin,
    require_customer,
    require_staff_or_admin,
)
from app.modules.notifications import repository as inbox_repo
from app.modules.notifications import service as notifications
from app.modules.notifications.models import (
    CustomerNotification,
    EmailAttempt,
    EmailOutbox,
)
from app.modules.orders.models import Order
from app.modules.users.models import Customer, InternalAccount
from app.modules.vouchers import issuance, service
from app.modules.vouchers.models import (
    CustomerVoucher,
    VoucherRecipient,
)
from app.modules.vouchers.schemas import (
    BasketItem,
    ProgramInput,
    PublishInput,
    ReleaseInput,
)

CSRF = {"X-Requested-With": "VeloAxis"}


@pytest.fixture(scope="module")
def engine(test_database_url):
    engine = database_engine(test_database_url.get_secret_value(), migration=True)
    yield engine
    engine.dispose()


@pytest.fixture
def clock(monkeypatch):
    clock = {"now": datetime(2031, 1, 1, tzinfo=UTC)}

    class FrozenDatetime(datetime):
        @classmethod
        def now(cls, tz=None):
            return clock["now"]

    monkeypatch.setattr(service, "now", lambda: clock["now"])
    monkeypatch.setattr(issuance, "datetime", FrozenDatetime)
    monkeypatch.setattr(notifications, "datetime", FrozenDatetime)
    return clock


@pytest.fixture
def db(engine):
    with Session(engine, expire_on_commit=False, info={"environment": "test"}) as db:
        yield db


def customer(db, *, verified=True, status="ACTIVE"):
    tag = uuid4().hex[:14]
    row = Customer(
        customer_code=f"KH-T05{tag}",
        username=f"t05_{tag}",
        full_name="Khách mẫu Task 05",
        email=f"t05-{tag}@example.test",
        status=status,
        email_verified_at=datetime.now(UTC) if verified else None,
    )
    db.add(row)
    db.flush()
    return row


def staff(db):
    tag = uuid4().hex[:12]
    row = InternalAccount(
        employee_code=f"NV-T05{tag}",
        created_by=db.scalar(
            select(InternalAccount.id).where(InternalAccount.role_code == "ADMIN")
        ),
        role_code="STAFF",
        username=f"t05_{tag}",
        full_name="Staff mẫu",
        email=f"t05-{tag}@example.test",
        status="ACTIVE",
        password_hash=hash_password("Task05-local-test-only"),
        email_verified_at=datetime.now(UTC),
    )
    db.add(row)
    db.flush()
    return row


def release(db, clock, *, future=False, quota=1000, assignee=None):
    admin = db.scalar(
        select(InternalAccount).where(
            InternalAccount.role_code == "ADMIN", InternalAccount.status == "ACTIVE"
        )
    )
    program = service.save_program(
        db,
        admin,
        ProgramInput(name="Task 05 test", discount_type="FIXED", discount_value=10000),
    )
    row = service.save_release(
        db,
        program.id,
        ReleaseInput(
            title="Tặng riêng test",
            channel="TARGETED",
            starts_at=clock["now"] + timedelta(hours=1)
            if future
            else clock["now"] - timedelta(hours=1),
            ends_at=clock["now"] + timedelta(days=2),
            quota=quota,
            assigned_staff_id=assignee,
        ),
        actor=admin,
    )
    return admin, row


def publish(db, admin, row, customers):
    service.publish(
        db,
        row.id,
        admin,
        PublishInput(version=row.version, customer_ids=[c.id for c in customers]),
        uuid4().hex,
        "test",
    )
    return list(
        db.scalars(select(CustomerVoucher).where(CustomerVoucher.release_id == row.id))
    )


def entry_for(db, voucher):
    return db.scalar(select(EmailOutbox).where(EmailOutbox.voucher_id == voucher.id))


def test_scheduled_batch_rechecks_each_recipient_and_parallel_activation(
    db, engine, clock, monkeypatch
):
    buyers = [customer(db) for _ in range(4)]
    admin, row = release(db, clock, future=True, quota=1)
    # Known invalid, duplicate, and missing customer all have individual outcomes.
    data = PublishInput(
        version=row.version,
        customer_ids=[c.id for c in buyers] + [buyers[0].id, uuid4()],
    )
    key = uuid4().hex
    service.publish(db, row.id, admin, data, key, "test")
    service.publish(db, row.id, admin, data, key, "test")
    assert row.status == "SCHEDULED" and row.issued_count == 0
    assert service.list_wallet(db, buyers[0], None)["total"] == 0
    assert (
        db.scalar(
            select(func.count())
            .select_from(CustomerVoucher)
            .where(CustomerVoucher.release_id == row.id)
        )
        == 0
    )
    assert (
        db.scalar(
            select(func.count())
            .select_from(VoucherRecipient)
            .where(
                VoucherRecipient.release_id == row.id,
                VoucherRecipient.status == "SELECTED",
            )
        )
        == 4
    )
    buyers[0].status = "SUSPENDED"
    buyers[1].email_verified_at = None
    db.commit()
    assert (
        issuance.activate_due_releases(
            db, "test", moment=row.starts_at - timedelta(microseconds=1)
        )
        == 0
    )
    db.commit()
    clock["now"] = row.starts_at
    barrier = Barrier(2)

    def run():
        with Session(engine) as other:
            barrier.wait(timeout=5)
            issuance.activate_due_releases(other, "test", moment=clock["now"])
            other.commit()

    with ThreadPoolExecutor(2) as pool:
        list(pool.map(lambda _: run(), range(2)))
    db.expire_all()
    assert row.issued_count == 1
    outcomes = service.recipient_page(db, row.id, 1, 100)
    assert outcomes["total"] == 6
    assert {r["reason"] for r in outcomes["items"] if r["status"] == "SKIPPED"} == {
        "CUSTOMER_INACTIVE",
        "EMAIL_NOT_VERIFIED",
        "OUT_OF_QUOTA",
        "DUPLICATE_CUSTOMER",
        "CUSTOMER_NOT_FOUND",
    }
    voucher = db.scalar(
        select(CustomerVoucher).where(CustomerVoucher.release_id == row.id)
    )
    entry = entry_for(db, voucher)
    sent = []

    def send(*args, **kwargs):
        assert not db.in_transaction()
        sent.append(kwargs)
        return mail.DeliveryResult("PROVIDER_ACCEPTED", "fake-05")

    monkeypatch.setattr(mail, "deliver_mail", send)
    assert notifications.dispatch_outbox_entry(
        db, Settings(_env_file=None, app_env="test"), entry
    )
    assert not notifications.dispatch_outbox_entry(
        db, Settings(_env_file=None, app_env="test"), entry
    )
    assert len(sent) == 1 and entry.attempt_count == 1
    assert entry.provider_message_id == "fake-05"
    assert issuance.activate_due_releases(db, "test", moment=clock["now"]) == 0
    db.commit()


def test_pause_resume_and_expired_schedule_do_not_issue_early(db, clock):
    buyer = customer(db)
    admin, row = release(db, clock, future=True)
    publish(db, admin, row, [buyer])
    service.transition(db, row, row.version, "pause", "Tạm dừng", admin)
    clock["now"] = row.starts_at
    issuance.activate_due_releases(db, "test")
    assert row.issued_count == 0
    service.transition(db, row, row.version, "resume", "Tiếp tục", admin)
    issuance.activate_due_releases(db, "test")
    db.commit()
    assert row.issued_count == 1
    admin, expired = release(db, clock, future=True)
    publish(db, admin, expired, [buyer])
    clock["now"] = expired.ends_at
    issuance.activate_due_releases(db, "test")
    db.commit()
    assert expired.issued_count == 0 and expired.status == "ENDED"
    assert (
        service.recipient_page(db, expired.id, 1, 20)["items"][0]["reason"]
        == "RELEASE_ENDED"
    )


def test_recipient_pagination_over_200_and_mixed_invalid(db, clock):
    buyers = [customer(db, verified=i != 200) for i in range(205)]
    admin, row = release(db, clock)
    publish(db, admin, row, buyers)
    assert row.issued_count == 204
    pages = [service.recipient_page(db, row.id, p, 100) for p in (1, 2, 3)]
    assert [len(p["items"]) for p in pages] == [100, 100, 5]
    ids = [r["customer_id"] for p in pages for r in p["items"]]
    assert len(set(ids)) == 205 and all(p["total"] == 205 for p in pages)
    detail = service.release_dto(db, row)
    assert detail.recipient_total == 205 and detail.skipped_count == 1
    assert len(detail.recipients) == 20
    assert all("***@" in r["email"] for p in pages for r in p["items"])


def make_order(db, buyer, clock, *, status="PENDING_PAYMENT", voucher_snapshot=None):
    row = Order(
        customer_id=buyer.id,
        status=status,
        customer_name="Khách mẫu",
        customer_phone="0900000001",
        customer_email=buyer.email,
        shipping_address={"test": "local"},
        payment_method="COD",
        subtotal_amount=100000,
        discount_amount=10000 if voucher_snapshot else 0,
        total_amount=90000 if voucher_snapshot else 100000,
        voucher_snapshot=voucher_snapshot,
        idempotency_key=uuid4().hex,
        request_hash=uuid4().hex,
        payment_deadline=clock["now"] + timedelta(minutes=30),
    )
    db.add(row)
    db.flush()
    return row


def test_early_end_wallet_held_order_and_no_pending_mail_send(db, clock, monkeypatch):
    buyers = [customer(db), customer(db)]
    admin, row = release(db, clock)
    vouchers = publish(db, admin, row, buyers)
    held = vouchers[0]
    buyer = db.get(Customer, held.customer_id)
    lines = [service.QuoteLineInput("ZFL-SP-BLK-650", "forged", "forged", 1, 1)]
    result = service.evaluate_voucher_discount(
        db, customer_id=buyer.id, voucher_id=held.id, lines=lines
    )
    assert result.eligible and result.discount_amount == 10000
    order = make_order(db, buyer, clock, voucher_snapshot=result.snapshot)
    service.hold_voucher_for_order(
        db, customer_id=buyer.id, voucher_id=held.id, order_id=order.id, lines=lines
    )
    db.commit()
    stale_entry = entry_for(db, vouchers[1])
    service.transition(db, row, row.version, "end", "Kết thúc sớm", admin)
    for voucher in vouchers:
        expected = "HELD" if voucher.id == held.id else "EXPIRED"
        owner = db.get(Customer, voucher.customer_id)
        assert service.list_wallet(db, owner, "AVAILABLE")["total"] == 0
        assert service.list_wallet(db, owner, expected)["items"][0].status == expected
    amount, snapshot = service.hold_voucher_for_order(
        db, customer_id=buyer.id, voucher_id=held.id, order_id=order.id, lines=[]
    )
    assert amount == 10000 and snapshot == result.snapshot
    assert service.mark_voucher_used(db, order_id=order.id).status == "USED"
    db.commit()
    calls = []
    monkeypatch.setattr(mail, "deliver_mail", lambda *a, **kw: calls.append(kw))
    assert not notifications.dispatch_outbox_entry(
        db, Settings(_env_file=None, app_env="test"), stale_entry
    )
    assert stale_entry.status == "CANCELLED" and not calls
    assert service.release_dto(db, row).expired_count == 1


def test_wallet_filters_owner_status_before_stable_pagination(db, clock):
    buyer, other = customer(db), customer(db)
    admin, row = release(db, clock)
    publish(db, admin, row, [buyer, other])
    # Same expiry forces the id tie-breaker across pages.
    for _ in range(22):
        _, another = release(db, clock)
        publish(db, admin, another, [buyer])
    p1, p2 = [service.list_wallet(db, buyer, "AVAILABLE", p, 20) for p in (1, 2)]
    assert (p1["total"], len(p1["items"]), len(p2["items"])) == (23, 20, 3)
    assert not {x.id for x in p1["items"]} & {x.id for x in p2["items"]}
    assert p1["counts"]["AVAILABLE"] == 23
    assert service.list_wallet(db, other, "AVAILABLE")["total"] == 1


@pytest.mark.parametrize(
    "outcome", ["FAILED_PERMANENT", "RETRYABLE", "OUTCOME_UNKNOWN", "PROVIDER_ACCEPTED"]
)
def test_retry_confirmed_failure_only_concurrent_and_inbox_read_independent(
    db, engine, clock, monkeypatch, outcome
):
    assigned = staff(db)
    buyer = customer(db)
    admin, row = release(db, clock, assignee=assigned.id)
    voucher = publish(db, admin, row, [buyer])[0]
    entry = entry_for(db, voucher)
    sent = []

    def send(*args, **kw):
        assert not db.in_transaction()
        sent.append(kw)
        return mail.DeliveryResult(
            outcome, "fake-id" if outcome == "PROVIDER_ACCEPTED" else None
        )

    monkeypatch.setattr(mail, "deliver_mail", send)
    settings = Settings(_env_file=None, app_env="test")
    notifications.dispatch_outbox_entry(db, settings, entry)
    note = db.scalar(
        select(CustomerNotification).where(CustomerNotification.customer_id == buyer.id)
    )
    assert note and note.read_at is None
    read = notifications.mark_notification_read(db, buyer.id, note.id).read_at
    if outcome == "RETRYABLE":
        attempt = db.get(EmailAttempt, (entry.id, 1))
        assert attempt.status == "RETRYABLE"
        assert entry.status == "FAILED_PERMANENT"
        assert entry.last_error_code == attempt.error_code == "PROVIDER_RATE_LIMITED"
        with pytest.raises(HTTPException) as limited:
            notifications.retry_delivery(
                db, settings, entry.id, admin, "retry too soon"
            )
        assert limited.value.detail["code"] == "MAIL_RETRY_NOT_DUE"
        db.rollback()
    clock["now"] += timedelta(minutes=1)
    if outcome not in {"FAILED_PERMANENT", "RETRYABLE"}:
        with pytest.raises(HTTPException, match="409"):
            notifications.retry_delivery(db, settings, entry.id, admin, "retry")
        db.rollback()
        assert len(sent) == 1
        return
    wrong_staff = staff(db)
    db.commit()
    with pytest.raises(HTTPException) as wrong:
        notifications.retry_delivery(
            db, settings, entry.id, wrong_staff, "retry", release_id=row.id
        )
    assert wrong.value.status_code == 404
    db.rollback()
    barrier = Barrier(2)
    entry_id, release_id, staff_id = entry.id, row.id, assigned.id
    db.commit()

    def retry():
        with Session(engine, expire_on_commit=False) as other:
            actor = other.get(InternalAccount, staff_id)
            barrier.wait(timeout=5)
            return notifications.retry_delivery(
                other, settings, entry_id, actor, "retry", release_id=release_id
            ).status

    with ThreadPoolExecutor(2) as pool:
        assert list(pool.map(lambda _: retry(), range(2))) == ["PENDING", "PENDING"]
    db.expire_all()
    assert row.issued_count == 1
    assert (
        db.scalar(
            select(func.count())
            .select_from(AuditLog)
            .where(
                AuditLog.entity_id == str(entry_id),
                AuditLog.action == "EMAIL_RETRY_REQUESTED",
            )
        )
        == 1
    )
    assert notifications.mark_notification_read(db, buyer.id, note.id).read_at == read
    monkeypatch.setattr(
        mail,
        "deliver_mail",
        lambda *a, **kw: (
            sent.append(kw)
            or mail.DeliveryResult("PROVIDER_ACCEPTED", "accepted-retry")
        ),
    )
    assert notifications.dispatch_outbox_entry(db, settings, entry)
    assert len(sent) == 2 and sent[0]["recipient"] == sent[1]["recipient"]
    assert db.get(CustomerNotification, note.id).read_at == read
    assert entry.attempt_count == 2 and row.issued_count == 1


def test_order_events_once_after_commit_rollback_and_private_notes(
    db, clock, monkeypatch
):
    buyer = customer(db)
    order = make_order(db, buyer, clock, status="SHIPPING")
    db.commit()
    source = uuid4()
    entry = notifications.enqueue_order_business_event(
        db,
        order_id=order.id,
        event_type="ORDER_DELIVERY_FAILED",
        source_event_id=source,
    )
    entry_id = entry.id
    db.rollback()
    assert db.get(EmailOutbox, entry_id) is None
    entries = [
        notifications.enqueue_order_business_event(
            db, order_id=order.id, event_type="ORDER_DELIVERY_FAILED", source_event_id=s
        )
        for s in (source, source, uuid4())
    ]
    assert entries[0].id == entries[1].id and entries[0].id != entries[2].id
    entries[0].payload = {**entries[0].payload, "note": "INTERNAL: do not mail"}
    db.commit()
    event, command = notifications.build_send_mail_command(entries[0])
    assert event == "ORDER_STATUS_UPDATED" and "INTERNAL" not in str(command)
    assert command["order_number"] == format_order_code(order.order_number)
    matches, total = inbox_repo.deliveries(db, related_code=command["order_number"])
    assert total == 2 and {r.id for r in matches} == {entries[0].id, entries[2].id}
    assert inbox_repo.deliveries(db, related_code=f"DH-{order.order_number}")[1] == 0
    with pytest.raises(HTTPException):
        notifications.enqueue_order_business_event(
            db,
            order_id=order.id,
            event_type="ORDER_COD_COLLECTED",
            source_event_id=uuid4(),
        )
    order.status = "COMPLETED"
    cod = notifications.enqueue_order_business_event(
        db, order_id=order.id, event_type="ORDER_COD_COLLECTED", source_event_id=uuid4()
    )
    assert (
        notifications.enqueue_order_business_event(
            db,
            order_id=order.id,
            event_type="ORDER_COD_COLLECTED",
            source_event_id=uuid4(),
        ).id
        == cod.id
    )
    db.commit()
    calls = []
    monkeypatch.setattr(
        mail,
        "deliver_mail",
        lambda *a, **kw: (
            calls.append(kw) or mail.DeliveryResult("PROVIDER_ACCEPTED", "fake-cod")
        ),
    )
    assert notifications.dispatch_outbox_entry(
        db, Settings(_env_file=None, app_env="test"), cod
    )
    assert len(calls) == 1 and calls[0]["event"] == "ORDER_PAYMENT_SUCCEEDED"
    history = notifications.delivery_status_for_order(db, order_id=order.id)
    assert history["total"] == 3 and "payload" not in str(history)


def test_rate_limited_mail_needs_manual_retry_and_valid_source(db, clock, monkeypatch):
    buyer = customer(db)
    admin, row = release(db, clock)
    voucher = publish(db, admin, row, [buyer])[0]
    entry = entry_for(db, voucher)
    sent = []
    monkeypatch.setattr(
        mail,
        "deliver_mail",
        lambda *a, **kw: sent.append(kw) or mail.DeliveryResult("RETRYABLE"),
    )
    settings = Settings(_env_file=None, app_env="test")
    assert not notifications.dispatch_outbox_entry(db, settings, entry)
    clock["now"] += timedelta(minutes=1)
    # Advancing the clock never schedules another provider call on its own.
    assert not notifications.dispatch_outbox_entry(db, settings, entry)
    assert len(sent) == 1
    service.transition(db, row, row.version, "end", "End before manual retry", admin)
    with pytest.raises(HTTPException) as expired:
        notifications.retry_delivery(db, settings, entry.id, admin, "Retry after end")
    assert expired.value.status_code == 409
    db.rollback()
    assert entry.status == "FAILED_PERMANENT" and row.issued_count == 1
    assert len(sent) == 1


@pytest.mark.parametrize("expired", [False, True])
def test_scheduled_worker_changes_version_once_and_rejects_stale_admin(
    db, clock, expired
):
    buyer = customer(db)
    admin, row = release(db, clock, future=True)
    publish(db, admin, row, [buyer])
    previous_version = row.version
    clock["now"] = row.ends_at if expired else row.starts_at
    assert issuance.activate_due_releases(db, "test") == 1
    db.commit()
    assert row.status == ("ENDED" if expired else "ACTIVE")
    assert row.version == previous_version + 1
    assert issuance.activate_due_releases(db, "test") == 0
    db.commit()
    assert row.version == previous_version + 1
    with pytest.raises(HTTPException) as stale:
        service.transition(db, row, previous_version, "pause", "Old admin view", admin)
    assert stale.value.detail["code"] == "VERSION_CONFLICT"
    db.rollback()
    assert row.version == previous_version + 1


def test_notification_and_tracking_http_permissions_filters_and_sensitive_fields(
    db, engine, clock
):
    buyer, other = customer(db), customer(db)
    admin, row = release(db, clock)
    voucher = publish(db, admin, row, [buyer])[0]
    entry = entry_for(db, voucher)
    entry.payload = {"otp": "SECRET-OTP", "token": "SECRET-TOKEN"}
    db.commit()
    app = create_app(Settings(_env_file=None, app_env="test"))

    def get_test_db():
        with Session(engine, expire_on_commit=False) as session:
            yield session

    app.dependency_overrides[get_db] = get_test_db
    app.dependency_overrides[require_customer] = lambda: buyer
    app.dependency_overrides[require_admin] = lambda: admin
    app.dependency_overrides[require_staff_or_admin] = lambda: staff_actor
    staff_actor = staff(db)
    db.commit()
    with TestClient(app) as client:
        queue = client.get(
            "/api/v1/admin/email-outbox",
            params={
                "related_code": row.code,
                "event_type": "VOUCHER_GRANTED",
                "status": "PENDING",
                "page_size": 1,
            },
        )
        assert queue.status_code == 200 and queue.json()["total"] == 1
        assert (
            "SECRET" not in queue.text
            and "payload" not in queue.text
            and "***@" in queue.text
        )
        assert (
            client.get(f"/api/v1/admin/email-outbox/{entry.id}/attempts").json()[
                "total"
            ]
            == 0
        )
        assert (
            client.get(
                "/api/v1/admin/email-outbox?since=2030-01-01T00:00:00"
            ).status_code
            == 422
        )
        assert (
            client.get(
                f"/api/v1/operations/voucher-releases/{row.id}/recipients"
            ).status_code
            == 404
        )
        assert (
            client.post(
                f"/api/v1/operations/voucher-releases/{row.id}/deliveries/{entry.id}/retry",
                json={},
                headers=CSRF,
            ).status_code
            == 404
        )
        notes = client.get("/api/v1/me/notifications?unread=true&page_size=1").json()
        assert notes["total"] == 1
        nid = notes["items"][0]["id"]
        assert (
            client.patch(
                f"/api/v1/me/notifications/{nid}", json={"read": True}
            ).status_code
            == 403
        )
        read = client.patch(
            f"/api/v1/me/notifications/{nid}", json={"read": True}, headers=CSRF
        )
        assert read.status_code == 200 and read.json()["read_at"]
        assert (
            client.patch(
                f"/api/v1/me/notifications/{nid}", json={"read": False}, headers=CSRF
            ).status_code
            == 422
        )
        clock["now"] += timedelta(minutes=5)
        assert (
            client.patch(
                f"/api/v1/me/notifications/{nid}", json={"read": True}, headers=CSRF
            ).json()["read_at"]
            == read.json()["read_at"]
        )
        app.dependency_overrides[require_customer] = lambda: other
        assert client.get("/api/v1/me/notifications").json()["total"] == 0
        assert (
            client.patch(
                f"/api/v1/me/notifications/{nid}", json={"read": True}, headers=CSRF
            ).status_code
            == 404
        )
    assert inbox_repo.inbox(db, buyer.id, False, 1, 20)[1] == 1


def test_final_presend_guard_sees_release_end_after_claim(
    db, engine, clock, monkeypatch
):
    buyer = customer(db)
    admin, row = release(db, clock)
    voucher = publish(db, admin, row, [buyer])[0]
    entry = entry_for(db, voucher)
    release_id = row.id
    original_commit = db.commit
    changed = False

    def commit_and_end():
        nonlocal changed
        original_commit()
        if not changed:
            changed = True
            with Session(engine) as other:
                other.execute(
                    text("UPDATE voucher_releases SET status='ENDED' WHERE id=:id"),
                    {"id": release_id},
                )
                other.commit()

    monkeypatch.setattr(db, "commit", commit_and_end)
    calls = []
    monkeypatch.setattr(mail, "deliver_mail", lambda *a, **kw: calls.append(kw))
    assert not notifications.dispatch_outbox_entry(
        db, Settings(_env_file=None, app_env="test"), entry
    )
    assert calls == [] and entry.status == "CANCELLED"
    assert entry.attempt_count == 1
    assert db.get(EmailAttempt, (entry.id, 1)).error_code == "SOURCE_NO_LONGER_VALID"


def test_shared_checkout_validation_uses_public_sku_minimum_and_ownership(db, clock):
    buyer, stranger = customer(db), customer(db)
    admin, row = release(db, clock)
    voucher = publish(db, admin, row, [buyer])[0]
    items = [BasketItem(variant_id="ZFL-SP-BLK-650", quantity=1)]
    forged = [
        service.QuoteLineInput("ZFL-SP-BLK-650", "fake-product", "fake-category", 1, 1)
    ]
    validated = service.validate(db, buyer.id, voucher.id, items)
    evaluated = service.evaluate_voucher_discount(
        db, customer_id=buyer.id, voucher_id=voucher.id, lines=forged
    )
    assert validated.eligible and evaluated.eligible
    assert validated.eligible_subtotal == evaluated.eligible_subtotal > 1
    assert validated.discount_amount == evaluated.discount_amount == 10000
    service.transition(db, row, row.version, "pause", "Pause new grants only", admin)
    assert service.validate(db, buyer.id, voucher.id, items).eligible
    assert not service.validate(db, stranger.id, voucher.id, items).eligible
    # Caller cannot forge hidden SKU visibility; roll back catalog test mutations.
    db.execute(
        text(
            "UPDATE categories SET is_active=false WHERE id=(SELECT p.category_id FROM products p JOIN product_variants v ON v.product_id=p.id WHERE v.id='ZFL-SP-BLK-650')"
        )
    )
    assert not service.validate(db, buyer.id, voucher.id, items).eligible
    assert not service.evaluate_voucher_discount(
        db, customer_id=buyer.id, voucher_id=voucher.id, lines=forged
    ).eligible
    db.rollback()
    row.rule_snapshot = {
        **row.rule_snapshot,
        "min_spend_amount": validated.eligible_subtotal + 1,
    }
    assert (
        service.evaluate_voucher_discount(
            db, customer_id=buyer.id, voucher_id=voucher.id, lines=forged
        ).reason_code
        == "MIN_SPEND_NOT_MET"
    )
    assert not service.validate(db, buyer.id, voucher.id, items).eligible
    db.rollback()


def test_scheduled_audience_is_rechecked_at_due_time(db, clock):
    buyer = customer(db)
    admin, row = release(db, clock, future=True)
    publish(db, admin, row, [buyer])
    # A saved historical-purchase filter excludes a customer with no completed orders.
    row.audience_filter = {
        "starts_at": (clock["now"] - timedelta(days=30)).isoformat(),
        "ends_at": clock["now"].isoformat(),
        "min_completed_orders": 1,
        "min_total_spent": 0,
    }
    db.commit()
    clock["now"] = row.starts_at
    issuance.activate_due_releases(db, "test")
    db.commit()
    assert row.issued_count == 0
    assert (
        service.recipient_page(db, row.id, 1, 20)["items"][0]["reason"]
        == "AUDIENCE_CHANGED"
    )
