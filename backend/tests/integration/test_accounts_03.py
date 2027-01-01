"""Nhiệm vụ 03: số điện thoại, khóa khách hàng, Staff, yêu thích, avatar."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout
from datetime import UTC, datetime, timedelta
from threading import Event
from uuid import UUID, uuid4

import httpx
import pytest
from fastapi import Depends, HTTPException, Request
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import select, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.codes import next_customer_code, next_employee_code
from app.core.config import Settings
from app.core.security import hash_password
from app.db.session import database_engine, get_db
from app.integrations.locations import Province, Ward, get_locations
from app.main import create_app
from app.modules.audit.models import AuditLog
from app.modules.auth import repository as auth_repo
from app.modules.auth.dependencies import get_current_customer
from app.modules.catalog.models import ProductImage, ProductVariant
from app.modules.media import service as media_service
from app.modules.media.cleanup import cleanup_pending
from app.modules.media.models import MediaAsset
from app.modules.notifications import service as notif_service
from app.modules.orders import customer_router
from app.modules.orders import service as order_service
from app.modules.orders.models import Order
from app.modules.staff import service as staff_service
from app.modules.staff.schemas import UpdateStaffStatusRequest
from app.modules.users import account_repository, admin_service
from app.modules.users.account_service import require_address
from app.modules.users.admin_schemas import UpdateCustomerStatusRequest
from app.modules.users.models import Customer, InternalAccount
from app.modules.vouchers import service as voucher_service
from app.modules.vouchers.models import VoucherRelease
from tests.integration.test_catalog_media import FakeStorage

CSRF = {"X-Requested-With": "VeloAxis"}
PASSWORD = "Fixture@12345"
DIRECTORY = [
    Province(code="48", name="Đà Nẵng", wards=[Ward(code="20194", name="Hải Châu")])
]


@pytest.fixture
def env(test_database_url: SecretStr):
    engine = database_engine(test_database_url.get_secret_value(), migration=True)
    tag = uuid4().hex[:8]
    with Session(engine) as db:
        now = datetime.now(UTC)

        def internal(role: str, name: str, **extra) -> InternalAccount:
            account = InternalAccount(
                employee_code=next_employee_code(db, role),
                role_code=role,
                username=f"{name}_{tag}",
                email=f"{name}_{tag}@example.test",
                full_name=f"{name} fixture",
                password_hash=hash_password(PASSWORD),
                status="ACTIVE",
                email_verified_at=now,
                **extra,
            )
            db.add(account)
            db.flush()
            return account

        def customer(name: str) -> Customer:
            row = Customer(
                customer_code=next_customer_code(db),
                username=f"{name}_{tag}",
                email=f"{name}_{tag}@example.test",
                full_name=f"{name} Khách {tag}",
                password_hash=hash_password(PASSWORD),
                status="ACTIVE",
                email_verified_at=now,
            )
            db.add(row)
            db.flush()
            return row

        admin_id = internal("ADMIN", "admin").id
        ids = {
            "admin": admin_id,
            "staff": internal("STAFF", "staff", created_by=admin_id).id,
            "buyer": customer("buyer").id,
            "other": customer("other").id,
        }
        db.commit()

    app = create_app(
        Settings(
            _env_file=None,
            app_env="test",
            database_url=test_database_url,
            cookie_secure=False,
            gcs_bucket="",
        )
    )
    storage = FakeStorage()
    storage.bucket = "mission03-test"  # không lẫn với dữ liệu dọn của test khác
    app.state.media_storage = storage
    app.dependency_overrides[get_locations] = lambda: DIRECTORY
    with TestClient(app, headers=CSRF) as anonymous:

        def client(name: str) -> TestClient:
            tc = TestClient(app, headers=CSRF)
            tc.app_state = anonymous.app_state
            office = name in {"admin", "staff"}
            path = "/api/v1/internal/auth/login" if office else "/api/v1/auth/login"
            r = tc.post(path, json={"username": f"{name}_{tag}", "password": PASSWORD})
            assert r.status_code == 200, r.text
            return tc

        yield type(
            "Env",
            (),
            {
                "engine": engine,
                "tag": tag,
                "ids": ids,
                "client": staticmethod(client),
                "anonymous": anonymous,
                "app": app,
                "storage": app.state.media_storage,
            },
        )
    engine.dispose()


def _address(phone: str | None) -> dict:
    return {
        "recipient_name": "Người nhận",
        "recipient_phone": phone,
        "address_line": "1 Bạch Đằng",
        "province_code": "48",
        "ward_code": "20194",
    }


# --- Số điện thoại -----------------------------------------------------------


def test_profile_and_address_phone_share_one_rule(env) -> None:
    buyer = env.client("buyer")
    for bad in ("abc", "0101234567", "09012345"):
        assert buyer.patch("/api/v1/me", json={"phone": bad}).status_code == 422
        assert buyer.post("/api/v1/me/addresses", json=_address(bad)).status_code == 422
    assert buyer.get("/api/v1/me/addresses").json() == []

    saved = buyer.patch("/api/v1/me", json={"phone": "+84 901 234 567"})
    assert saved.json()["phone"] == "0901234567"
    created = buyer.post("/api/v1/me/addresses", json=_address("+84387654321"))
    assert created.json()["recipient_phone"] == "0387654321", created.text
    url = f"/api/v1/me/addresses/{created.json()['id']}"
    assert buyer.put(url, json=_address("abc")).status_code == 422
    assert buyer.put(url, json=_address("")).json()["recipient_phone"] is None
    assert buyer.patch("/api/v1/me", json={"phone": ""}).json()["phone"] == ""


def test_address_of_another_customer_is_out_of_reach(env) -> None:
    owner, intruder = env.client("buyer"), env.client("other")
    created = owner.post("/api/v1/me/addresses", json=_address("0901234567")).json()
    url = f"/api/v1/me/addresses/{created['id']}"
    assert intruder.put(url, json=_address("0387654321")).status_code == 404
    assert intruder.put(f"{url}/default").status_code == 404
    assert intruder.delete(url).status_code == 404
    with Session(env.engine) as db:
        # Hàm bàn giao cho checkout cũng chỉ trả địa chỉ đúng chủ.
        with pytest.raises(HTTPException) as error:
            require_address(db, env.ids["other"], UUID(created["id"]))
        assert error.value.status_code == 404
    assert owner.get("/api/v1/me/addresses").json() == [created]


# --- Khóa và mở khóa khách hàng ----------------------------------------------


def _set_status(admin: TestClient, customer_id, status: str, version: int, **extra):
    body = {"status": status, "reason": "Vi phạm quy định", "version": version} | extra
    return admin.patch(f"/api/v1/admin/customers/{customer_id}", json=body)


def test_only_admin_can_change_customer_status(env) -> None:
    buyer_id = env.ids["buyer"]
    for caller, expected in (("staff", 403), ("buyer", 401)):
        tc = env.client(caller)
        assert _set_status(tc, buyer_id, "SUSPENDED", 1).status_code == expected
        assert tc.get("/api/v1/admin/customers").status_code == expected
    assert env.anonymous.get("/api/v1/admin/customers").status_code == 401


def test_suspend_revokes_access_and_reactivation_needs_new_login(env) -> None:
    buyer_id = env.ids["buyer"]
    admin, buyer = env.client("admin"), env.client("buyer")
    with Session(env.engine) as db:
        auth_repo.create_customer_challenge(
            db,
            kind="PASSWORD_RESET",
            token_hash=f"reset-{env.tag}",
            expires=datetime.now(UTC) + timedelta(hours=1),
            customer_id=buyer_id,
        )
        db.commit()

    assert _set_status(admin, buyer_id, "SUSPENDED", 1, reason="").status_code == 422
    assert _set_status(admin, buyer_id, "REVOKED", 1).status_code == 422
    assert _set_status(admin, buyer_id, "SUSPENDED", 9).status_code == 409

    locked = _set_status(admin, buyer_id, "SUSPENDED", 1)
    assert locked.status_code == 200, locked.text
    assert (locked.json()["status"], locked.json()["version"]) == ("SUSPENDED", 2)
    assert buyer.get("/api/v1/me").status_code in {401, 403}
    # Trùng trạng thái hoặc phiên bản cũ (Admin thứ hai) đều bị từ chối.
    assert _set_status(admin, buyer_id, "SUSPENDED", 2).status_code == 409
    assert _set_status(admin, buyer_id, "ACTIVE", 1).status_code == 409

    assert _set_status(admin, buyer_id, "ACTIVE", 2).status_code == 200
    assert buyer.get("/api/v1/me").status_code == 401
    assert env.client("buyer").get("/api/v1/me").status_code == 200

    with Session(env.engine) as db:
        open_challenges = db.scalar(
            text(
                "SELECT count(*) FROM customer_challenges WHERE customer_id=:id "
                "AND consumed_at IS NULL AND revoked_at IS NULL"
            ),
            {"id": buyer_id},
        )
        history = db.scalars(
            select(AuditLog)
            .where(
                AuditLog.action == "CUSTOMER_STATUS_CHANGED",
                AuditLog.entity_id == str(buyer_id),
            )
            .order_by(AuditLog.id)
        ).all()
        assert open_challenges == 0
        assert [h.changes for h in history] == [
            {"from_status": "ACTIVE", "to_status": "SUSPENDED"},
            {"from_status": "SUSPENDED", "to_status": "ACTIVE"},
        ]
        assert history[0].internal_account_id == env.ids["admin"]
        assert history[0].reason == "Vi phạm quy định"


def test_revoked_customer_cannot_be_restored_and_staff_twin_is_untouched(env) -> None:
    admin = env.client("admin")
    with Session(env.engine) as db:
        twin = db.get(Customer, env.ids["other"])
        twin.email = db.get(InternalAccount, env.ids["staff"]).email
        db.commit()
    assert _set_status(admin, env.ids["other"], "SUSPENDED", 1).status_code == 200
    assert env.client("staff").get("/api/v1/internal/me").status_code == 200

    with Session(env.engine) as db:
        db.get(Customer, env.ids["buyer"]).status = "REVOKED"
        db.commit()
    for status in ("ACTIVE", "SUSPENDED"):
        assert _set_status(admin, env.ids["buyer"], status, 1).status_code == 409


# --- Admin quản lý khách hàng --------------------------------------------------


def test_admin_lists_filters_and_reads_customers_without_secrets(env) -> None:
    admin = env.client("admin")
    with Session(env.engine) as db:
        code = db.get(Customer, env.ids["buyer"]).customer_code
    for q in (code, f"buyer Khách {env.tag}", f"buyer_{env.tag}@example.test"):
        page = admin.get("/api/v1/admin/customers", params={"q": q}).json()
        assert [c["id"] for c in page["items"]] == [str(env.ids["buyer"])], q
    paged = admin.get(
        "/api/v1/admin/customers", params={"q": env.tag, "page_size": 1, "page": 2}
    ).json()
    assert (paged["total"], len(paged["items"])) == (2, 1)
    locked = admin.get(
        "/api/v1/admin/customers", params={"q": env.tag, "status": "SUSPENDED"}
    ).json()
    assert locked["total"] == 0
    detail = admin.get(f"/api/v1/admin/customers/{env.ids['buyer']}")
    assert detail.json()["customer_code"] == code
    assert not {"password_hash", "password", "token"} & set(detail.json())
    assert admin.get(f"/api/v1/admin/customers/{uuid4()}").status_code == 404


def _order(db: Session, customer_id: UUID, **extra) -> Order:
    order = Order(
        customer_id=customer_id,
        status="CONFIRMED",
        customer_name="Người nhận",
        customer_phone="0901234567",
        customer_email="buyer@example.test",
        shipping_address={"street_address": "1 Bạch Đằng"},
        payment_method="COD",
        subtotal_amount=1000,
        total_amount=1000,
        idempotency_key=uuid4().hex,
        request_hash=uuid4().hex,
        payment_deadline=datetime.now(UTC) + timedelta(hours=1),
        **extra,
    )
    db.add(order)
    db.commit()
    return order


def test_purchase_history_is_limited_to_that_customer(env) -> None:
    with Session(env.engine) as db:
        mine = str(_order(db, env.ids["buyer"]).id)
        _order(db, env.ids["other"])
    admin = env.client("admin")
    page = admin.get(f"/api/v1/admin/customers/{env.ids['buyer']}/orders").json()
    assert (page["total"], [o["id"] for o in page["items"]]) == (1, [mine])
    assert admin.get(f"/api/v1/admin/customers/{uuid4()}/orders").status_code == 404
    staff = env.client("staff")
    url = f"/api/v1/admin/customers/{env.ids['buyer']}/orders"
    assert staff.get(url).status_code == 403


# --- Staff ---------------------------------------------------------------------


def _staff_status(admin: TestClient, staff_id, status: str, version: int):
    return admin.patch(
        f"/api/v1/admin/staff/{staff_id}",
        json={"status": status, "reason": "Đổi ca", "version": version},
    )


def test_staff_detail_and_lifecycle(env) -> None:
    admin, staff = env.client("admin"), env.client("staff")
    url = f"/api/v1/admin/staff/{env.ids['staff']}"
    body = admin.get(url).json()
    assert (body["status"], body["version"], body["invitation_status"]) == (
        "ACTIVE",
        1,
        None,
    )
    assert admin.get(f"/api/v1/admin/staff/{env.ids['admin']}").status_code == 404
    assert staff.get(url).status_code == 403

    assert _staff_status(admin, env.ids["staff"], "SUSPENDED", 1).status_code == 200
    assert staff.get("/api/v1/internal/me").status_code in {401, 403}
    assert _staff_status(admin, env.ids["staff"], "ACTIVE", 2).status_code == 200
    assert staff.get("/api/v1/internal/me").status_code == 401
    assert env.client("staff").get("/api/v1/internal/me").status_code == 200
    assert _staff_status(admin, env.ids["staff"], "REVOKED", 3).status_code == 200
    assert _staff_status(admin, env.ids["staff"], "ACTIVE", 4).status_code == 409

    invited = admin.post(
        "/api/v1/admin/staff",
        json={
            "full_name": "Nhân viên mới",
            "username": f"new_{env.tag}",
            "email": f"new_{env.tag}@example.test",
        },
    ).json()
    url = f"/api/v1/admin/staff/{invited['id']}"
    assert admin.get(url).json()["invitation_status"] == "PENDING"
    assert _staff_status(admin, invited["id"], "ACTIVE", 1).status_code == 409
    assert _staff_status(admin, invited["id"], "REVOKED", 1).status_code == 200
    assert admin.get(url).json()["invitation_status"] == "REVOKED"
    old = env.anonymous.post(
        "/api/v1/internal/auth/staff/activate",
        json={
            "token": invited["activation_token_preview"],
            "password": PASSWORD,
            "confirm_password": PASSWORD,
        },
    )
    assert old.status_code == 400


def _assign_while_suspending(env, assign) -> None:
    """Admin A đang khóa nhân viên (chưa commit), Admin B giao việc cùng lúc."""
    with Session(env.engine) as locking, ThreadPoolExecutor(1) as pool:
        staff = auth_repo.lock_internal_account(locking, env.ids["staff"])
        staff.status = "SUSPENDED"
        locking.flush()

        def attempt() -> None:
            with Session(env.engine) as db:
                assign(db, db.get(InternalAccount, env.ids["admin"]))

        future = pool.submit(attempt)
        try:
            with pytest.raises(FutureTimeout):
                future.result(timeout=1)
        finally:
            locking.commit()
        with pytest.raises(HTTPException) as error:
            future.result(timeout=10)
        assert error.value.status_code == 422


def test_order_cannot_be_assigned_to_staff_being_suspended(env) -> None:
    with Session(env.engine) as db:
        order_id = _order(db, env.ids["buyer"]).id

    _assign_while_suspending(
        env,
        lambda db, admin: order_service.assign_order(
            db,
            admin=admin,
            order_id=order_id,
            staff_id=env.ids["staff"],
            version=1,
            reason="Giao việc",
        ),
    )
    with Session(env.engine) as db:
        assert db.get(Order, order_id).assigned_staff_id is None


def test_voucher_release_cannot_be_assigned_to_staff_being_suspended(env) -> None:
    with Session(env.engine) as db:
        release = db.scalars(select(VoucherRelease).limit(1)).one()
        release_id, version = release.id, release.version

    _assign_while_suspending(
        env,
        lambda db, admin: voucher_service.assign(
            db, release_id, env.ids["staff"], version, admin
        ),
    )


def _suspend_while_staff_works(env, take_row, finish) -> None:
    """Staff đang giữ dòng công việc thì Admin khóa họ; cả hai phải chạy xong."""

    def suspend():
        with Session(env.engine) as db:
            return staff_service.update_staff_status(
                db,
                admin=db.get(InternalAccount, env.ids["admin"]),
                staff_id=env.ids["staff"],
                payload=UpdateStaffStatusRequest(
                    status="SUSPENDED", reason="Khóa giữa ca", version=1
                ),
            )

    with ThreadPoolExecutor(1) as pool, Session(env.engine) as handling:
        staff = handling.get(InternalAccount, env.ids["staff"])
        take_row(handling, staff)
        future = pool.submit(suspend)
        with pytest.raises(FutureTimeout):
            future.result(timeout=0.5)
        finish(handling, staff)
        assert future.result(timeout=10).status == "SUSPENDED"


def test_suspending_staff_mid_order_update_does_not_deadlock(env) -> None:
    with Session(env.engine) as db:
        order_id = _order(db, env.ids["buyer"], assigned_staff_id=env.ids["staff"]).id

    _suspend_while_staff_works(
        env,
        lambda db, _staff: db.scalar(
            select(Order).where(Order.id == order_id).with_for_update()
        ),
        lambda db, staff: order_service.transition_order(
            db,
            actor=staff,
            order_id=order_id,
            to_status="PREPARING",
            version=1,
            reason="Đóng gói",
        ),
    )
    with Session(env.engine) as db:
        order = db.get(Order, order_id)
        assert (order.status, order.assigned_staff_id) == ("PREPARING", None)


def test_suspending_staff_mid_voucher_update_does_not_deadlock(env) -> None:
    fields = ("status", "assigned_staff_id", "ends_at", "paused_reason", "version")
    with Session(env.engine) as db:
        release = db.scalars(select(VoucherRelease).limit(1)).one()
        before = {name: getattr(release, name) for name in fields}
        release.status = "ACTIVE"
        release.assigned_staff_id = env.ids["staff"]
        release.ends_at = datetime.now(UTC) + timedelta(days=1)
        db.commit()
        release_id, version = release.id, release.version

    try:
        _suspend_while_staff_works(
            env,
            lambda db, staff: voucher_service.scoped_release(
                db, release_id, staff, lock=True
            ),
            lambda db, staff: voucher_service.transition(
                db,
                voucher_service.scoped_release(db, release_id, staff, lock=True),
                version,
                "pause",
                "Tạm dừng",
                staff,
            ),
        )
        with Session(env.engine) as db:
            row = db.get(VoucherRelease, release_id)
            assert (row.status, row.assigned_staff_id) == ("PAUSED", None)
    finally:
        with Session(env.engine) as db:
            row = db.get(VoucherRelease, release_id)
            for name, value in before.items():
                setattr(row, name, value)
            db.commit()


def test_suspending_staff_releases_open_work_only(env) -> None:
    with Session(env.engine) as db:
        open_id = _order(db, env.ids["buyer"], assigned_staff_id=env.ids["staff"]).id
        done = _order(db, env.ids["buyer"], assigned_staff_id=env.ids["staff"])
        done.status = "COMPLETED"
        db.commit()
        done_id = done.id
    admin = env.client("admin")
    assert _staff_status(admin, env.ids["staff"], "SUSPENDED", 1).status_code == 200
    with Session(env.engine) as db:
        assert db.get(Order, open_id).assigned_staff_id is None
        assert db.get(Order, done_id).assigned_staff_id == env.ids["staff"]
        assert db.get(Order, done_id).status == "COMPLETED"


# --- Yêu thích -----------------------------------------------------------------


def test_favorites_follow_public_catalog_visibility(env) -> None:
    buyer = env.client("buyer")
    with Session(env.engine) as db:
        variant, category = db.execute(
            text(
                "SELECT v.id, p.category_id FROM product_variants v "
                "JOIN products p ON p.id=v.product_id "
                "JOIN categories c ON c.id=p.category_id "
                "WHERE p.status='ACTIVE' AND v.status='ACTIVE' AND c.is_active LIMIT 1"
            )
        ).one()

    def visible(value: bool) -> None:
        with Session(env.engine) as db:
            db.execute(
                text("UPDATE categories SET is_active=:v WHERE id=:id"),
                {"v": value, "id": category},
            )
            db.commit()

    assert buyer.post(f"/api/v1/me/favorites/{variant}").status_code == 204
    visible(False)
    try:
        assert buyer.get("/api/v1/me/favorites").json() == []
        assert buyer.post(f"/api/v1/me/favorites/{variant}").status_code == 404
    finally:
        visible(True)
    listed = buyer.get("/api/v1/me/favorites").json()
    assert [f["variant_id"] for f in listed] == [variant]


# --- Ảnh đại diện --------------------------------------------------------------


def _avatar(env, owner: UUID) -> str:
    asset_id = uuid4()
    key = f"avatars/{owner}/{asset_id}.png"
    env.storage.objects[key] = b"png"
    with Session(env.engine) as db:
        db.add(
            MediaAsset(
                id=asset_id,
                bucket=env.storage.bucket,
                object_key=key,
                generation="42",
                content_type="image/png",
                purpose="AVATAR",
                target_id=str(owner),
                visibility="PRIVATE",
                status="READY",
                customer_id=owner,
            )
        )
        db.commit()
    return str(asset_id)


def _asset_status(env, asset_id: str) -> str:
    with Session(env.engine) as db:
        return db.get(MediaAsset, UUID(asset_id)).status


def test_avatar_set_replace_and_remove(env) -> None:
    buyer = env.client("buyer")
    first, second = _avatar(env, env.ids["buyer"]), _avatar(env, env.ids["buyer"])

    def change(asset_id):
        return buyer.patch("/api/v1/me/avatar", json={"asset_id": asset_id})

    assert change(first).json()["avatar_url"] == f"/api/v1/media/{first}/raw"
    assert change(second).json()["avatar_url"] == f"/api/v1/media/{second}/raw"
    assert _asset_status(env, first) == "DELETED"
    assert change(second).status_code == 200
    assert _asset_status(env, second) == "READY"
    assert change(None).json()["avatar_url"] is None
    assert _asset_status(env, second) == "DELETED"
    assert env.storage.objects == {}


def test_avatar_rejects_foreign_assets_and_retries_failed_deletes(env) -> None:
    buyer = env.client("buyer")
    mine, foreign = _avatar(env, env.ids["buyer"]), _avatar(env, env.ids["other"])
    url = "/api/v1/me/avatar"
    assert buyer.patch(url, json={"asset_id": mine}).status_code == 200
    for asset_id in (foreign, str(uuid4())):
        assert buyer.patch(url, json={"asset_id": asset_id}).status_code == 404
    assert buyer.patch(url, json={}).status_code == 422
    assert buyer.get("/api/v1/me").json()["avatar_url"].endswith(f"{mine}/raw")
    assert env.anonymous.patch(url, json={"asset_id": None}).status_code == 401

    env.storage.fail_delete = True
    assert buyer.patch(url, json={"asset_id": None}).status_code == 200
    assert _asset_status(env, mine) == "DELETE_PENDING"


def test_avatar_keeps_the_old_one_when_saving_fails(env, monkeypatch) -> None:
    buyer = env.client("buyer")
    old, new = _avatar(env, env.ids["buyer"]), _avatar(env, env.ids["buyer"])
    url = "/api/v1/me/avatar"
    assert buyer.patch(url, json={"asset_id": old}).status_code == 200

    def lost_connection(*_args):
        raise OperationalError("UPDATE", {}, Exception("mất kết nối"))

    with monkeypatch.context() as patch:
        patch.setattr(media_service, "queue_unreferenced", lost_connection)
        with pytest.raises(OperationalError):
            buyer.patch(url, json={"asset_id": new})

    assert buyer.get("/api/v1/me").json()["avatar_url"].endswith(f"{old}/raw")
    assert (_asset_status(env, old), _asset_status(env, new)) == ("READY", "READY")
    assert len(env.storage.objects) == 2

    # Ảnh mới không được gắn sẽ bị job dọn sau 24 giờ; ảnh đang dùng được giữ.
    with Session(env.engine) as db:
        for asset_id in (old, new):
            db.get(MediaAsset, UUID(asset_id)).updated_at = datetime.now(
                UTC
            ) - timedelta(hours=25)
        db.commit()
    cleanup_pending(lambda: Session(env.engine), env.storage, [UUID(old), UUID(new)])
    assert (_asset_status(env, old), _asset_status(env, new)) == ("READY", "DELETED")
    assert len(env.storage.objects) == 1


# --- Review PR #32 -------------------------------------------------------------


def _suspend_while_customer_writes(env, monkeypatch, buyer, send):
    """Admin đang khóa (đã giữ dòng khách) thì khách gửi một lệnh ghi."""
    locked, proceed = Event(), Event()
    real = auth_repo.revoke_customer_sessions

    def paused(db, customer_id):
        locked.set()
        assert proceed.wait(10)
        return real(db, customer_id)

    monkeypatch.setattr(auth_repo, "revoke_customer_sessions", paused)

    def suspend():
        with Session(env.engine) as db:
            return admin_service.update_status(
                db,
                admin=db.get(InternalAccount, env.ids["admin"]),
                customer_id=env.ids["buyer"],
                payload=UpdateCustomerStatusRequest(
                    status="SUSPENDED", reason="Khóa đồng thời", version=_version(env)
                ),
            )

    with ThreadPoolExecutor(2) as pool:
        locking = pool.submit(suspend)
        assert locked.wait(10)
        writing = pool.submit(send, buyer)
        with pytest.raises(FutureTimeout):
            writing.result(timeout=1)
        proceed.set()
        assert locking.result(timeout=10).status == "SUSPENDED"
        assert writing.result(timeout=10).status_code == 401


def _version(env) -> int:
    with Session(env.engine) as db:
        return db.get(Customer, env.ids["buyer"]).version


def test_suspension_wins_over_concurrent_profile_save(env, monkeypatch) -> None:
    buyer = env.client("buyer")
    with Session(env.engine) as db:
        name = db.get(Customer, env.ids["buyer"]).full_name
    _suspend_while_customer_writes(
        env,
        monkeypatch,
        buyer,
        lambda c: c.patch("/api/v1/me", json={"full_name": "Tên ghi muộn"}),
    )
    with Session(env.engine) as db:
        row = db.get(Customer, env.ids["buyer"])
        assert (row.status, row.full_name, row.version) == ("SUSPENDED", name, 2)


def test_suspension_wins_over_concurrent_avatar_change(env, monkeypatch) -> None:
    buyer = env.client("buyer")
    old, new = _avatar(env, env.ids["buyer"]), _avatar(env, env.ids["buyer"])
    url = "/api/v1/me/avatar"
    assert buyer.patch(url, json={"asset_id": old}).status_code == 200
    _suspend_while_customer_writes(
        env, monkeypatch, buyer, lambda c: c.patch(url, json={"asset_id": new})
    )
    with Session(env.engine) as db:
        assert db.get(Customer, env.ids["buyer"]).avatar_asset_id == UUID(old)
    assert _asset_status(env, old) == "READY"
    assert len(env.storage.objects) == 2


def test_saved_phone_can_always_be_used_at_checkout(env, monkeypatch) -> None:
    def offline(*_args, **_kwargs):
        raise AssertionError("Test không được gọi mạng ngoài")

    monkeypatch.setattr(httpx, "get", offline)
    monkeypatch.setattr(customer_router, "get_locations", lambda _request: DIRECTORY)
    buyer = env.client("buyer")
    for bad in ("0301234567", "+84511234567"):
        assert buyer.patch("/api/v1/me", json={"phone": bad}).status_code == 422
        assert buyer.post("/api/v1/me/addresses", json=_address(bad)).status_code == 422
    saved = buyer.post("/api/v1/me/addresses", json=_address("+84 901 234 567"))
    assert saved.json()["recipient_phone"] == "0901234567", saved.text
    data = {
        "items": [{"variant_id": "ZFL-SP-BLK-650", "quantity": 1}],
        "address_id": saved.json()["id"],
    }
    buyer.headers["X-Expected-Customer-Id"] = str(env.ids["buyer"])
    quote = buyer.post("/api/v1/checkout/quote", json=data)
    assert quote.status_code == 200, quote.text
    order = buyer.post(
        "/api/v1/orders",
        json=data
        | {"payment_method": "COD", "address_version": quote.json()["address_version"]},
        headers={"Idempotency-Key": uuid4().hex},
    )
    assert order.status_code == 201, order.text
    assert order.json()["recipient"]["phone"] == "0901234567"
    cancelled = buyer.post(f"/api/v1/orders/{order.json()['id']}/cancel")
    assert cancelled.status_code == 200, cancelled.text


@pytest.mark.parametrize("length", [233, 234, 255])
def test_long_suspension_reason_releases_open_orders(env, length) -> None:
    with Session(env.engine) as db:
        open_id = _order(db, env.ids["buyer"], assigned_staff_id=env.ids["staff"]).id
        done = _order(db, env.ids["buyer"], assigned_staff_id=env.ids["staff"])
        done.status = "CANCELLED"
        db.commit()
        done_id = done.id
    reason = "x" * length
    r = env.client("admin").patch(
        f"/api/v1/admin/staff/{env.ids['staff']}",
        json={"status": "SUSPENDED", "reason": reason, "version": 1},
    )
    assert r.status_code == 200, r.text
    with Session(env.engine) as db:
        assert db.get(Order, open_id).assigned_staff_id is None
        assert db.get(Order, done_id).assigned_staff_id == env.ids["staff"]
        audit = db.scalar(
            select(AuditLog).where(
                AuditLog.action == "STAFF_STATUS_CHANGED",
                AuditLog.entity_id == str(env.ids["staff"]),
            )
        )
        assert audit.reason == reason


def _invite(env, admin, **extra):
    return admin.post(
        "/api/v1/admin/staff",
        json={
            "full_name": "Nhân viên mời",
            "username": f"inv{uuid4().hex[:8]}",
            "email": f"inv{uuid4().hex[:8]}@example.test",
        }
        | extra,
    )


def test_invited_staff_cannot_be_suspended_into_a_dead_end(env) -> None:
    admin = env.client("admin")
    staff_id = _invite(env, admin).json()["id"]
    url = f"/api/v1/admin/staff/{staff_id}"
    assert _staff_status(admin, staff_id, "SUSPENDED", 1).status_code == 409
    body = admin.get(url).json()
    assert (body["status"], body["version"], body["invitation_status"]) == (
        "INVITED",
        1,
        "PENDING",
    )
    assert admin.post(f"{url}/invitations").status_code == 202
    assert _staff_status(admin, staff_id, "REVOKED", 1).status_code == 200


def test_staff_status_change_needs_a_reason_and_a_real_change(env) -> None:
    admin = env.client("admin")
    staff_id = env.ids["staff"]
    url = f"/api/v1/admin/staff/{staff_id}"
    blank = admin.patch(
        url, json={"status": "SUSPENDED", "reason": "   ", "version": 1}
    )
    assert blank.status_code == 422
    assert _staff_status(admin, staff_id, "ACTIVE", 1).status_code == 409
    assert admin.get(url).json()["version"] == 1
    with Session(env.engine) as db:
        logged = db.scalars(
            select(AuditLog).where(
                AuditLog.action == "STAFF_STATUS_CHANGED",
                AuditLog.entity_id == str(staff_id),
            )
        ).all()
        assert logged == []


def test_new_staff_phone_follows_the_shared_rule(env) -> None:
    admin = env.client("admin")
    assert _invite(env, admin, phone="abc").status_code == 422
    assert _invite(env, admin, phone="  ").json()["phone"] is None
    assert _invite(env, admin, phone="+84 901 234 567").json()["phone"] == "0901234567"


def test_favorite_shows_the_image_of_its_own_variant(env) -> None:
    buyer = env.client("buyer")
    variant = "ZFL-SP-BLK-650"
    common, own = uuid4(), uuid4()
    with Session(env.engine) as db:
        product = db.get(ProductVariant, variant).product_id
        for asset_id, variant_id, order in ((common, None, 901), (own, variant, 902)):
            db.add(
                MediaAsset(
                    id=asset_id,
                    bucket=env.storage.bucket,
                    object_key=f"products/{asset_id}.png",
                    generation="1",
                    content_type="image/png",
                    purpose="PRODUCT",
                    target_id=product,
                    visibility="PUBLIC_CATALOG",
                    status="READY",
                    internal_account_id=env.ids["admin"],
                )
            )
            db.flush()
            db.add(
                ProductImage(
                    product_id=product,
                    variant_id=variant_id,
                    asset_id=asset_id,
                    sort_order=order,
                    is_primary=False,
                )
            )
        db.commit()
    try:
        assert buyer.post(f"/api/v1/me/favorites/{variant}").status_code == 204
        [favorite] = buyer.get("/api/v1/me/favorites").json()
        assert str(own) in favorite["image"], favorite["image"]
    finally:
        with Session(env.engine) as db:
            db.query(ProductImage).filter(
                ProductImage.asset_id.in_([common, own])
            ).delete()
            db.query(MediaAsset).filter(MediaAsset.id.in_([common, own])).delete()
            db.commit()


# --- Review PR #32, vòng 2 -----------------------------------------------------


def _set_customer_status(env, status: str) -> None:
    with Session(env.engine) as db:
        admin_service.update_status(
            db,
            admin=db.get(InternalAccount, env.ids["admin"]),
            customer_id=env.ids["buyer"],
            payload=UpdateCustomerStatusRequest(
                status=status, reason="Đồng thời", version=_version(env)
            ),
        )


def _customer_snapshot(env) -> tuple:
    with Session(env.engine) as db:
        owner = {"id": env.ids["buyer"]}
        rows = [
            db.execute(text(sql), owner).all()
            for sql in (
                "SELECT id, address_line, is_default FROM customer_addresses "
                "WHERE customer_id=:id ORDER BY id",
                "SELECT variant_id FROM favorites WHERE customer_id=:id "
                "ORDER BY variant_id",
                "SELECT full_name, avatar_asset_id FROM customers WHERE id=:id",
                "SELECT version FROM carts WHERE customer_id=:id",
            )
        ]
    return tuple(tuple(tuple(row) for row in group) for group in rows)


SAVED, OTHER_SKU = "ZFL-SP-BLK-650", "ZFL-SP-BLK-800"
WRITES = {
    "cart": lambda c, ids: c.post(
        "/api/v1/me/cart/items",
        headers={"X-Cart-Version": "0"},
        json={"variant_id": SAVED, "quantity": 1},
    ),
    "address-create": lambda c, ids: c.post(
        "/api/v1/me/addresses", json=_address("0901234567")
    ),
    "address-update": lambda c, ids: c.put(
        f"/api/v1/me/addresses/{ids[1]}",
        json=_address("0901234567") | {"address_line": "2 Bạch Đằng"},
    ),
    "address-default": lambda c, ids: c.put(f"/api/v1/me/addresses/{ids[1]}/default"),
    "address-delete": lambda c, ids: c.delete(f"/api/v1/me/addresses/{ids[0]}"),
    "favorite-add": lambda c, ids: c.post(f"/api/v1/me/favorites/{OTHER_SKU}"),
    "favorite-remove": lambda c, ids: c.delete(f"/api/v1/me/favorites/{SAVED}"),
    "profile": lambda c, ids: c.patch("/api/v1/me", json={"full_name": "Ghi muộn"}),
    "avatar": lambda c, ids: c.patch("/api/v1/me/avatar", json={"asset_id": ids[2]}),
}


def _prepare_writes(env):
    buyer = env.client("buyer")
    ids = [
        buyer.post("/api/v1/me/addresses", json=_address("0901234567")).json()["id"]
        for _ in range(2)
    ]
    assert buyer.post(f"/api/v1/me/favorites/{SAVED}").status_code == 204
    ids.append(_avatar(env, env.ids["buyer"]))
    return buyer, ids


@pytest.mark.parametrize("reopen", [False, True], ids=["locked", "reopened"])
@pytest.mark.parametrize("name", WRITES)
def test_revoked_session_cannot_finish_a_pending_write(env, name, reopen) -> None:
    buyer, ids = _prepare_writes(env)
    before = _customer_snapshot(env)
    authenticated, proceed = Event(), Event()

    def paused(request: Request, db: Session = Depends(get_db)):
        customer = get_current_customer(request, db)
        authenticated.set()
        assert proceed.wait(20)
        return customer

    env.app.dependency_overrides[get_current_customer] = paused
    with ThreadPoolExecutor(1) as pool:
        writing = pool.submit(WRITES[name], buyer, ids)
        try:
            assert authenticated.wait(10)
            _set_customer_status(env, "SUSPENDED")
            if reopen:
                _set_customer_status(env, "ACTIVE")
        finally:
            proceed.set()
        assert writing.result(timeout=10).status_code == 401
    assert _customer_snapshot(env) == before


def _race(monkeypatch, target, name, first, second, *, pause_after=True):
    """Dừng `first` tại `target.name` khi đang giữ khóa; `second` phải chờ."""
    held, proceed = Event(), Event()
    real = getattr(target, name)

    def paused(*args, **kwargs):
        if held.is_set():
            return real(*args, **kwargs)
        result = real(*args, **kwargs) if pause_after else None
        held.set()
        assert proceed.wait(20)
        return result if pause_after else real(*args, **kwargs)

    monkeypatch.setattr(target, name, paused)
    with ThreadPoolExecutor(2) as pool:
        running = pool.submit(first)
        assert held.wait(10)
        waiting = pool.submit(second)
        try:
            with pytest.raises(FutureTimeout):
                waiting.result(timeout=1)
        finally:
            proceed.set()
    return running, waiting


@pytest.mark.parametrize(
    ("name", "locked_step"),
    [("address-create", "save_address"), ("favorite-remove", "favorite")],
)
def test_suspension_waits_for_a_write_that_locked_first(
    env, monkeypatch, name, locked_step
) -> None:
    buyer, ids = _prepare_writes(env)
    writing, locking = _race(
        monkeypatch,
        account_repository,
        locked_step,
        lambda: WRITES[name](buyer, ids),
        lambda: _set_customer_status(env, "SUSPENDED"),
    )
    assert writing.result().status_code in {201, 204}
    locking.result()
    with Session(env.engine) as db:
        assert db.get(Customer, env.ids["buyer"]).status == "SUSPENDED"


def _suspend_staff(env, version: int = 1):
    with Session(env.engine) as db:
        return staff_service.update_staff_status(
            db,
            admin=db.get(InternalAccount, env.ids["admin"]),
            staff_id=env.ids["staff"],
            payload=UpdateStaffStatusRequest(
                status="SUSPENDED", reason="Đồng thời", version=version
            ),
        )


NEW_PASSWORD = "Fixture@67890"


def _change_password(client):
    return client.post(
        "/api/v1/internal/me/password",
        json={
            "current_password": PASSWORD,
            "new_password": NEW_PASSWORD,
            "confirm_password": NEW_PASSWORD,
        },
    )


def _password_hash(env) -> str:
    with Session(env.engine) as db:
        return db.get(InternalAccount, env.ids["staff"]).password_hash


def test_suspension_first_rejects_pending_password_change(env, monkeypatch) -> None:
    staff = env.client("staff")
    before = _password_hash(env)
    locking, changing = _race(
        monkeypatch,
        auth_repo,
        "revoke_internal_sessions",
        lambda: _suspend_staff(env),
        lambda: _change_password(staff),
        pause_after=False,
    )
    assert locking.result().status == "SUSPENDED"
    assert changing.result().status_code == 401
    assert _password_hash(env) == before


def test_password_change_first_makes_admin_reload(env, monkeypatch) -> None:
    staff = env.client("staff")
    changing, locking = _race(
        monkeypatch,
        auth_repo,
        "lock_internal_account",
        lambda: _change_password(staff),
        lambda: _suspend_staff(env),
    )
    assert changing.result().status_code == 200
    with pytest.raises(HTTPException) as error:
        locking.result()
    assert (error.value.status_code, error.value.detail) == (409, "VERSION_CONFLICT")
    assert _suspend_staff(env, version=2).status == "SUSPENDED"


def _invitation(env):
    admin = env.client("admin")
    body = _invite(env, admin).json()

    def activate():
        return env.anonymous.post(
            "/api/v1/internal/auth/staff/activate",
            json={
                "token": body["activation_token_preview"],
                "password": PASSWORD,
                "confirm_password": PASSWORD,
            },
        )

    url = f"/api/v1/admin/staff/{body['id']}"
    admin_actions = {
        "revoke": lambda: _staff_status(admin, body["id"], "REVOKED", 1),
        "resend": lambda: admin.post(f"{url}/invitations"),
    }
    return activate, admin_actions


@pytest.mark.parametrize(
    ("action", "target", "step"),
    [
        ("revoke", auth_repo, "revoke_internal_sessions"),
        ("resend", notif_service, "cancel_pending_invitation_emails"),
    ],
)
def test_admin_first_makes_old_invitation_useless(
    env, monkeypatch, action, target, step
) -> None:
    activate, actions = _invitation(env)
    if action == "resend":
        target, step = auth_repo, "lock_internal_account"
    administering, activating = _race(
        monkeypatch, target, step, actions[action], activate
    )
    assert administering.result().status_code in {200, 202}
    assert activating.result().status_code == 400
    assert activate().status_code == 400


@pytest.mark.parametrize("action", ["revoke", "resend"])
def test_activation_first_makes_admin_conflict(env, monkeypatch, action) -> None:
    activate, actions = _invitation(env)
    activating, administering = _race(
        monkeypatch, auth_repo, "lock_internal_account", activate, actions[action]
    )
    assert activating.result().status_code == 204
    assert administering.result().status_code == 409
    assert activate().status_code == 400
