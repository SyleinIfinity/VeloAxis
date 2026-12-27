"""Real PostgreSQL/session tests. Never run against a shared database."""

import json
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import hash_token
from app.db.session import database_engine
from app.main import create_app
from app.modules.vouchers import service
from app.modules.vouchers.models import UserVoucher, VoucherRedemption, VoucherRelease
from app.modules.vouchers.schemas import BasketItem

WRITE = {"X-Requested-With": "VeloAxis"}


@pytest.fixture
def vouchers_env(test_database_url):
    dsn = test_database_url.get_secret_value()
    url = make_url(dsn)
    assert url.host in {"127.0.0.1", "localhost"} and (url.database or "").endswith(
        "_test"
    )
    engine = database_engine(dsn, migration=True)
    with engine.begin() as conn:
        if not conn.scalar(text("SELECT to_regclass('public.users')")):
            raw = conn.connection.driver_connection
            assert raw is not None
            with raw.cursor() as cursor:
                cursor.execute(
                    (
                        Path(__file__).resolve().parents[3]
                        / "infrastructure/postgres/Createdb.sql"
                    ).read_text(encoding="utf-8")
                )
        conn.execute(
            text(
                "TRUNCATE users, products, categories, brands RESTART IDENTITY CASCADE"
            )
        )
        conn.execute(
            text(
                "INSERT INTO categories(id,name,slug) VALUES ('bike','Xe đạp','bike'),('gear','Phụ kiện','gear')"
            )
        )
        for category, price in (("bike", 100003), ("gear", 900000)):
            conn.execute(
                text("""INSERT INTO products(id,name,category,description,specs,slug,status)
                VALUES (CAST(:id AS text),CAST(:id AS text),:category,'Test','{}',CAST(:id AS text),'ACTIVE')"""),
                {"id": category, "category": category},
            )
            conn.execute(
                text("""INSERT INTO product_variants(id,product,color,size,image,price,original,sku,option_key,list_price)
                VALUES (CAST(:id AS text),:product,'Đen','M','/test.webp',1,1,CAST(:id AS text),'black-m',:price)"""),
                {"id": category + "-sku", "product": category, "price": price},
            )
        users = {}
        for name, admin, verified in (
            ("admin", True, True),
            ("customer", False, True),
            ("other", False, True),
            ("unverified", False, False),
            ("staff", False, True),
            ("unassigned", False, True),
        ):
            users[name] = uuid4()
            conn.execute(
                text(
                    "INSERT INTO users(id,username,name,email,admin,verified) VALUES (:id,:name,:name,:email,:admin,:verified)"
                ),
                {
                    "id": users[name],
                    "name": name,
                    "email": name + "@example.test",
                    "admin": admin,
                    "verified": verified,
                },
            )
            conn.execute(
                text(
                    "INSERT INTO auth_sessions(token,owner,expires) VALUES (:token,:id,now()+interval '1 day')"
                ),
                {"token": hash_token(name + "-session"), "id": users[name]},
            )
            if name in {"staff", "unassigned"}:
                conn.execute(
                    text("UPDATE users SET role='STAFF' WHERE id=:id"),
                    {"id": users[name]},
                )
    app = create_app(
        Settings(
            _env_file=None,
            app_env="test",
            database_url=test_database_url,
            google_oauth_client_file="",
        )
    )
    clients = {}
    with TestClient(app) as guest:
        clients["guest"] = guest
        for name in users:
            clients[name] = TestClient(
                app, headers=WRITE, cookies={"veloaxis_session": name + "-session"}
            )
        yield clients, engine, users, app
        for name in users:
            clients[name].close()
    engine.dispose()


def create_release(
    env,
    *,
    rule=None,
    channel="PUBLIC",
    quota=2,
    starts=None,
    publish=True,
    customers=None,
):
    clients, _, _, _ = env
    admin = clients["admin"]
    data = {
        "name": "Ưu đãi kiểm thử",
        "description": "Điều kiện rõ ràng",
        "discount_type": "PERCENT",
        "discount_value": 13,
        "max_discount_amount": 50000,
        "min_spend_amount": 0,
        "scope_type": "ALL",
        "scope_ids": [],
    } | (rule or {})
    response = admin.post("/api/v1/admin/voucher-programs", json=data)
    assert response.status_code == 201, response.text
    program = response.json()
    response = admin.post(
        f"/api/v1/admin/voucher-programs/{program['id']}/releases",
        json={
            "title": "Đồng hành hành trình",
            "channel": channel,
            "starts_at": (starts or datetime.now(UTC) - timedelta(hours=1)).isoformat(),
            "ends_at": (datetime.now(UTC) + timedelta(days=3)).isoformat(),
            "quota": quota,
        },
    )
    assert response.status_code == 201, response.text
    row = response.json()
    if publish:
        body = {"version": 1, "customer_ids": customers or []}
        response = admin.post(
            f"/api/v1/admin/voucher-releases/{row['id']}/publish",
            json=body,
            headers={"Idempotency-Key": str(uuid4())},
        )
        assert response.status_code == 200, response.text
        row = response.json()
    return program, row


def claim(env, release):
    response = env[0]["customer"].post(f"/api/v1/promotions/{release['id']}/claim")
    assert response.status_code == 201, response.text
    return response.json()


def test_claim_idempotency_quota_and_ownership(vouchers_env):
    clients, engine, _, _ = vouchers_env
    _, release = create_release(vouchers_env, quota=1)
    voucher = claim(vouchers_env, release)
    retry = clients["customer"].post(f"/api/v1/promotions/{release['id']}/claim")
    assert retry.status_code == 200 and retry.json()["id"] == voucher["id"]
    other = clients["other"].post(f"/api/v1/promotions/{release['id']}/claim")
    assert other.status_code == 409 and other.json()["code"] == "VOUCHER_OUT_OF_QUOTA"
    assert clients["other"].get("/api/v1/me/vouchers").json() == []
    assert (
        clients["guest"].get("/api/v1/promotions").json()[0]["claimed_by_me"] is False
    )
    assert (
        clients["customer"].get("/api/v1/promotions").json()[0]["claimed_by_me"] is True
    )
    with Session(engine) as db:
        assert db.get(VoucherRelease, UUID(release["id"])).issued_count == 1


def test_concurrent_claims_never_exceed_quota(vouchers_env):
    clients, engine, _, _ = vouchers_env
    _, release = create_release(vouchers_env, quota=1)
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(
            pool.map(
                lambda name: clients[name].post(
                    f"/api/v1/promotions/{release['id']}/claim"
                ),
                ["customer", "other"],
            )
        )
    assert sorted(r.status_code for r in responses) == [201, 409]
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(UserVoucher)) == 1


def test_concurrent_duplicate_claims_return_existing(vouchers_env):
    clients, engine, _, _ = vouchers_env
    _, release = create_release(vouchers_env, quota=1)
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(
            pool.map(
                lambda _: clients["customer"].post(
                    f"/api/v1/promotions/{release['id']}/claim"
                ),
                range(2),
            )
        )
    assert sorted(r.status_code for r in responses) == [200, 201]
    assert responses[0].json()["id"] == responses[1].json()["id"]


@pytest.mark.parametrize(
    ("status", "code"),
    [
        ("PAUSED", "VOUCHER_PAUSED"),
        ("ENDED", "VOUCHER_UNAVAILABLE"),
        ("EXPIRED", "VOUCHER_EXPIRED"),
    ],
)
def test_claim_closed_status(vouchers_env, status, code):
    clients, engine, _, _ = vouchers_env
    _, release = create_release(vouchers_env)
    with engine.begin() as conn:
        if status == "EXPIRED":
            conn.execute(
                text(
                    "UPDATE voucher_releases SET ends_at=now()-interval '1 second' WHERE id=:id"
                ),
                {"id": release["id"]},
            )
        else:
            conn.execute(
                text("UPDATE voucher_releases SET status=:status WHERE id=:id"),
                {"id": release["id"], "status": status},
            )
    response = clients["customer"].post(f"/api/v1/promotions/{release['id']}/claim")
    assert response.status_code == 409 and response.json()["code"] == code
    assert (
        clients["guest"].get(f"/api/v1/promotions/{release['id']}").status_code == 404
    )


@pytest.mark.parametrize(
    ("scope", "ids", "expected"),
    [
        ("ALL", [], 50000),
        ("CATEGORY", ["bike"], 13000),
        ("PRODUCT", ["bike"], 13000),
        ("VARIANT", ["bike-sku"], 13000),
    ],
)
def test_discount_scopes_floor_and_cap_use_list_price(
    vouchers_env, scope, ids, expected
):
    clients, _, _, _ = vouchers_env
    _, release = create_release(
        vouchers_env, rule={"scope_type": scope, "scope_ids": ids}
    )
    voucher = claim(vouchers_env, release)
    response = clients["customer"].post(
        "/api/v1/vouchers/validate",
        json={
            "voucher_id": voucher["id"],
            "items": [
                {"variant_id": "bike-sku", "quantity": 1},
                {"variant_id": "gear-sku", "quantity": 1},
            ],
        },
    )
    assert response.status_code == 200, response.text
    assert response.json()["discount_amount"] == expected
    assert response.json()["eligible_subtotal"] == (
        1000003 if scope == "ALL" else 100003
    )


@pytest.mark.parametrize(
    ("price", "minimum", "items", "eligible", "reason", "amount"),
    [
        (300000, 0, "bike-sku", True, None, 100003),
        (1000, 200000, "bike-sku", False, "MIN_SPEND_NOT_MET", 0),
        (1000, 0, "gear-sku", False, "NO_ELIGIBLE_ITEMS", 0),
    ],
)
def test_fixed_minimum_and_no_eligible_items(
    vouchers_env, price, minimum, items, eligible, reason, amount
):
    clients, _, _, _ = vouchers_env
    _, release = create_release(
        vouchers_env,
        rule={
            "discount_type": "FIXED",
            "discount_value": price,
            "max_discount_amount": None,
            "min_spend_amount": minimum,
            "scope_type": "PRODUCT",
            "scope_ids": ["bike"],
        },
    )
    voucher = claim(vouchers_env, release)
    body = {
        "voucher_id": voucher["id"],
        "items": [{"variant_id": items, "quantity": 1}],
    }
    result = clients["customer"].post("/api/v1/vouchers/validate", json=body).json()
    assert (result["eligible"], result["reason"], result["discount_amount"]) == (
        eligible,
        reason,
        amount,
    )
    assert (
        clients["other"].post("/api/v1/vouchers/validate", json=body).json()["reason"]
        == "VOUCHER_NOT_OWNED"
    )
    assert (
        clients["customer"]
        .post("/api/v1/vouchers/validate", json=body | {"price": 1})
        .status_code
        == 422
    )


def test_pause_keeps_issued_valid_end_blocks_new_application(vouchers_env):
    clients, _, _, _ = vouchers_env
    _, release = create_release(vouchers_env)
    voucher = claim(vouchers_env, release)
    url = f"/api/v1/operations/voucher-releases/{release['id']}/pause"
    response = clients["admin"].post(url, json={"version": 2, "reason": "Kiểm tra"})
    assert response.status_code == 200
    body = {
        "voucher_id": voucher["id"],
        "items": [{"variant_id": "bike-sku", "quantity": 1}],
    }
    assert (
        clients["customer"]
        .post("/api/v1/vouchers/validate", json=body)
        .json()["eligible"]
    )
    assert (
        clients["admin"]
        .post(
            f"/api/v1/admin/voucher-releases/{release['id']}/end",
            json={"version": 3, "reason": "Kết thúc"},
        )
        .status_code
        == 200
    )
    assert (
        not clients["customer"]
        .post("/api/v1/vouchers/validate", json=body)
        .json()["eligible"]
    )
    assert (
        clients["admin"]
        .post(
            f"/api/v1/admin/voucher-releases/{release['id']}/resume",
            json={"version": 4, "reason": "Không được mở lại"},
        )
        .status_code
        == 409
    )


def test_publish_snapshot_version_and_durable_idempotency(vouchers_env):
    clients, engine, users, _ = vouchers_env
    program, release = create_release(vouchers_env, publish=False)
    # Older audit metadata under this action need not have an idempotency key.
    with engine.begin() as conn:
        conn.execute(
            text(
                "INSERT INTO audit_logs(actor,action,entity) VALUES (:actor,'VOUCHER_PUBLISH',:entity)"
            ),
            {
                "actor": users["admin"],
                "entity": json.dumps({"release_id": release["id"], "legacy": True}),
            },
        )
    url = f"/api/v1/admin/voucher-releases/{release['id']}/publish"
    headers = {"Idempotency-Key": "publish-once"}
    first = clients["admin"].post(url, json={"version": 1}, headers=headers)
    assert first.status_code == 200
    retry = clients["admin"].post(url, json={"version": 1}, headers=headers)
    assert retry.status_code == 200 and retry.json()["version"] == 2
    assert (
        clients["admin"].post(url, json={"version": 2}, headers=headers).status_code
        == 409
    )
    data = {
        k: program[k]
        for k in (
            "name",
            "description",
            "discount_type",
            "discount_value",
            "max_discount_amount",
            "min_spend_amount",
            "scope_type",
            "scope_ids",
        )
    }
    assert (
        clients["admin"]
        .patch(
            f"/api/v1/admin/voucher-programs/{program['id']}",
            json=data | {"version": 1, "discount_value": 99},
        )
        .status_code
        == 200
    )
    assert (
        clients["guest"]
        .get(f"/api/v1/promotions/{release['id']}")
        .json()["rule"]["discount_value"]
        == 13
    )
    assert (
        clients["admin"]
        .patch(
            f"/api/v1/admin/voucher-programs/{program['id']}",
            json=data | {"version": 1},
        )
        .json()["code"]
        == "VERSION_CONFLICT"
    )


def test_targeted_atomic_grant_outbox_and_privacy(vouchers_env):
    clients, engine, users, _ = vouchers_env
    _, release = create_release(
        vouchers_env, channel="TARGETED", customers=[str(users["customer"])]
    )
    assert clients["guest"].get("/api/v1/promotions").json() == []
    assert (
        clients["guest"].get(f"/api/v1/promotions/{release['id']}").status_code == 404
    )
    assert (
        clients["other"].post(f"/api/v1/promotions/{release['id']}/claim").status_code
        == 404
    )
    assert clients["other"].get("/api/v1/me/vouchers").json() == []
    assert (
        clients["customer"].get("/api/v1/me/vouchers").json()[0]["channel"]
        == "TARGETED"
    )
    with engine.connect() as conn:
        assert (
            conn.scalar(
                text("SELECT count(*) FROM voucher_recipients WHERE status='GRANTED'")
            )
            == 1
        )
        assert (
            conn.scalar(
                text(
                    "SELECT count(*) FROM email_outbox WHERE event_type='VOUCHER_GRANTED' AND mail_mode='MOCK'"
                )
            )
            == 1
        )


def test_targeted_rejects_unverified_without_partial_writes(vouchers_env):
    clients, engine, users, _ = vouchers_env
    _, release = create_release(vouchers_env, channel="TARGETED", publish=False)
    response = clients["admin"].post(
        f"/api/v1/admin/voucher-releases/{release['id']}/publish",
        json={
            "version": 1,
            "customer_ids": [str(users["customer"]), str(users["unverified"])],
        },
        headers={"Idempotency-Key": "bad-audience"},
    )
    assert response.status_code == 422
    with engine.connect() as conn:
        assert conn.scalar(text("SELECT count(*) FROM user_vouchers")) == 0
        assert conn.scalar(text("SELECT count(*) FROM email_outbox")) == 0


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/me/vouchers",
        "/api/v1/admin/voucher-programs",
        "/api/v1/operations/voucher-releases",
    ],
)
def test_authentication_and_roles(vouchers_env, path):
    clients, _, _, _ = vouchers_env
    assert clients["guest"].get(path).status_code == 401
    if "/me/" not in path:
        assert clients["customer"].get(path).status_code == 403
    else:
        assert clients["admin"].get(path).status_code == 403


def seed_order(engine, owner):
    order_id = uuid4()
    with engine.begin() as conn:
        conn.execute(
            text("""INSERT INTO orders(id,owner,recipient,address,phone,total,subtotal_amount,request_id)
            VALUES (:id,:owner,'Test','Test','0900000000',100003,100003,:request)"""),
            {"id": order_id, "owner": owner, "request": uuid4()},
        )
    return order_id


def test_redemption_hold_release_rehold_use_and_terminal_safety(vouchers_env):
    _, engine, users, _ = vouchers_env
    _, release = create_release(vouchers_env)
    voucher = claim(vouchers_env, release)
    voucher_id = UUID(voucher["id"])
    first = seed_order(engine, users["customer"])
    second = seed_order(engine, users["customer"])
    items = [BasketItem(variant_id="bike-sku", quantity=1)]
    with Session(engine) as db:
        held = service.hold_voucher_for_order(
            db, users["customer"], voucher_id, first, items
        )
        assert held.amount == 13000
        assert (
            service.hold_voucher_for_order(
                db, users["customer"], voucher_id, first, items
            ).id
            == held.id
        )
        assert db.in_transaction()  # Helper has not committed caller's transaction.
        db.commit()
        with pytest.raises(HTTPException, match="Voucher không đủ"):
            service.hold_voucher_for_order(
                db, users["customer"], voucher_id, second, items
            )
        db.rollback()
        service.release_voucher_redemption(db, first)
        service.release_voucher_redemption(db, first)
        db.commit()
        assert db.get(UserVoucher, voucher_id).status == "AVAILABLE"
        service.hold_voucher_for_order(db, users["customer"], voucher_id, second, items)
        db.commit()
        service.mark_voucher_used(db, second)
        service.mark_voucher_used(db, second)
        db.commit()
        assert db.get(UserVoucher, voucher_id).status == "USED"
        with pytest.raises(HTTPException, match="Không tự hoàn"):
            service.release_voucher_redemption(db, second)
        db.rollback()
        assert (
            db.scalar(
                select(func.count())
                .select_from(VoucherRedemption)
                .where(VoucherRedemption.state == "USED")
            )
            == 1
        )


def test_csrf_and_invalid_scope(vouchers_env):
    clients, _, _, _ = vouchers_env
    _, release = create_release(vouchers_env)
    response = clients["customer"].post(
        f"/api/v1/promotions/{release['id']}/claim",
        headers={"Origin": "https://untrusted.example"},
    )
    assert response.status_code == 403
    response = clients["admin"].post(
        "/api/v1/admin/voucher-programs",
        json={
            "name": "Bad",
            "discount_type": "FIXED",
            "discount_value": 1,
            "scope_type": "VARIANT",
            "scope_ids": ["missing"],
        },
    )
    assert response.status_code == 422


def test_staff_assignment_is_scoped_and_masks_customer_email(vouchers_env):
    clients, engine, users, _ = vouchers_env
    _, assigned = create_release(
        vouchers_env, channel="TARGETED", customers=[str(users["customer"])]
    )
    _, private = create_release(vouchers_env)
    base = f"/api/v1/admin/voucher-releases/{assigned['id']}"
    assert (
        clients["admin"]
        .patch(
            base + "/assignment",
            json={"version": 2, "assigned_staff_id": str(users["customer"])},
        )
        .status_code
        == 422
    )
    assert (
        clients["admin"]
        .patch(
            base + "/assignment",
            json={"version": 2, "assigned_staff_id": str(users["staff"])},
        )
        .status_code
        == 200
    )
    assert clients["staff"].get("/api/v1/me").json()["role"] == "STAFF"
    listing = clients["staff"].get("/api/v1/operations/voucher-releases").json()
    assert listing["total"] == 1 and listing["items"][0]["id"] == assigned["id"]
    detail = f"/api/v1/operations/voucher-releases/{assigned['id']}"
    recipient = clients["staff"].get(detail).json()["recipients"][0]
    assert recipient["email"] == "c***@example.test"
    assert clients["unassigned"].get(detail).status_code == 404
    assert (
        clients["staff"]
        .get(f"/api/v1/operations/voucher-releases/{private['id']}")
        .status_code
        == 404
    )
    assert clients["staff"].get("/api/v1/admin/voucher-programs").status_code == 403
    assert clients["staff"].get("/api/v1/me/vouchers").status_code == 403
    assert (
        clients["staff"].post(f"/api/v1/promotions/{private['id']}/claim").status_code
        == 403
    )
    paused = clients["staff"].post(
        detail + "/pause", json={"version": 3, "reason": "Kiểm tra gửi thư"}
    )
    assert paused.status_code == 200
    assert paused.json()["recipients"][0]["email"] == "c***@example.test"
    assert (
        clients["staff"].get(detail).json()["recipients"][0]["email"]
        == "c***@example.test"
    )
    with engine.connect() as conn:
        entry = conn.execute(
            text(
                "SELECT actor,entity FROM audit_logs WHERE action='VOUCHER_RELEASE_PAUSE' ORDER BY id DESC LIMIT 1"
            )
        ).one()
        assert entry.actor == users["staff"]
        assert json.loads(entry.entity)["reason"] == "Kiểm tra gửi thư"
    assert (
        clients["staff"]
        .post(detail + "/pause", json={"version": 3, "reason": "Lặp"})
        .json()["code"]
        == "VERSION_CONFLICT"
    )
    assert (
        clients["admin"]
        .patch(base + "/assignment", json={"version": 4, "assigned_staff_id": None})
        .status_code
        == 200
    )
    assert clients["staff"].get(detail).status_code == 404


def test_read_time_expiry_and_hidden_catalog(vouchers_env):
    clients, engine, _, _ = vouchers_env
    _, release = create_release(
        vouchers_env, rule={"scope_type": "VARIANT", "scope_ids": ["bike-sku"]}
    )
    voucher = claim(vouchers_env, release)
    with engine.begin() as conn:
        conn.execute(
            text(
                "UPDATE user_vouchers SET issued_at=now()-interval '2 days',expires_at=now()-interval '1 day' WHERE id=:id"
            ),
            {"id": voucher["id"]},
        )
        conn.execute(
            text("UPDATE product_variants SET status='HIDDEN' WHERE id='bike-sku'")
        )
    assert clients["customer"].get("/api/v1/me/vouchers?status=AVAILABLE").json() == []
    assert (
        clients["customer"]
        .get("/api/v1/me/vouchers?status=EXPIRED")
        .json()[0]["status"]
        == "EXPIRED"
    )
    public = clients["guest"].get(f"/api/v1/promotions/{release['id']}").json()
    assert public["scope"]["items"] == [] and public["applicable_variants"] == []


def test_scheduled_release_and_partial_draft_program_updates(vouchers_env):
    clients, _, _, _ = vouchers_env
    program, release = create_release(
        vouchers_env, starts=datetime.now(UTC) + timedelta(days=1)
    )
    assert release["status"] == "SCHEDULED"
    assert clients["guest"].get("/api/v1/promotions").json() == []
    assert (
        clients["customer"]
        .post(f"/api/v1/promotions/{release['id']}/claim")
        .json()["code"]
        == "VOUCHER_UNAVAILABLE"
    )
    url = f"/api/v1/admin/voucher-programs/{program['id']}"
    assert (
        clients["admin"].patch(url, json={"version": 1, "archived": True}).status_code
        == 200
    )
    assert (
        clients["admin"]
        .patch(url, json={"version": 2, "discount_value": 101})
        .status_code
        == 422
    )
    assert clients["admin"].get(url).json()["version"] == 2


def test_audience_preview_excludes_test_unpaid_and_unverified_orders(vouchers_env):
    clients, engine, users, _ = vouchers_env
    _, release = create_release(
        vouchers_env, channel="TARGETED", publish=False, quota=1
    )
    for name in ("customer", "other", "unverified"):
        order = seed_order(engine, users[name])
        with engine.begin() as conn:
            conn.execute(
                text(
                    "UPDATE orders SET state='completed',payment_method='cod',stripe_mode=NULL,expires=NULL WHERE id=:id"
                ),
                {"id": order},
            )
            if name != "other":
                conn.execute(
                    text(
                        "INSERT INTO payments(order_id,amount,status,paid_at) VALUES (:id,100003,'paid',now())"
                    ),
                    {"id": order},
                )
    result = clients["admin"].post(
        f"/api/v1/admin/voucher-releases/{release['id']}/audience-preview",
        json={
            "starts_at": (datetime.now(UTC) - timedelta(days=1)).isoformat(),
            "ends_at": (datetime.now(UTC) + timedelta(days=1)).isoformat(),
        },
    )
    assert result.status_code == 200, result.text
    assert result.json()["total"] == 1 and result.json()["items"][0]["id"] == str(
        users["customer"]
    )
    assert clients["customer"].get("/api/v1/me/vouchers").json() == []


def test_hold_rollback_and_concurrent_orders_do_not_double_reserve(vouchers_env):
    _, engine, users, _ = vouchers_env
    _, release = create_release(vouchers_env)
    voucher_id = UUID(claim(vouchers_env, release)["id"])
    orders = [seed_order(engine, users["customer"]) for _ in range(2)]
    items = [BasketItem(variant_id="bike-sku", quantity=1)]
    with Session(engine) as db:
        service.hold_voucher_for_order(
            db, users["customer"], voucher_id, orders[0], items
        )
        db.rollback()
    with Session(engine) as db:
        assert db.get(UserVoucher, voucher_id).status == "AVAILABLE"
        assert db.scalar(select(func.count()).select_from(VoucherRedemption)) == 0

    def reserve(order):
        with Session(engine) as db:
            try:
                service.hold_voucher_for_order(
                    db, users["customer"], voucher_id, order, items
                )
                db.commit()
                return "HELD"
            except HTTPException as error:
                db.rollback()
                return error.detail["code"]

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(reserve, orders)) == ["HELD", "VOUCHER_HELD"]
    with Session(engine) as db:
        assert (
            db.scalar(
                select(func.count())
                .select_from(VoucherRedemption)
                .where(VoucherRedemption.state == "HELD")
            )
            == 1
        )


def test_safe_customer_cancellation_releases_held_voucher(vouchers_env):
    clients, engine, users, _ = vouchers_env
    _, release = create_release(vouchers_env)
    voucher_id = UUID(claim(vouchers_env, release)["id"])
    order = seed_order(engine, users["customer"])
    with Session(engine) as db:
        service.hold_voucher_for_order(
            db,
            users["customer"],
            voucher_id,
            order,
            [BasketItem(variant_id="bike-sku", quantity=1)],
        )
        db.commit()
    response = clients["customer"].post(f"/api/v1/orders/{order}/cancel")
    assert response.status_code == 200, response.text
    with Session(engine) as db:
        assert db.get(UserVoucher, voucher_id).status == "AVAILABLE"
        assert (
            db.scalar(
                select(VoucherRedemption.state).where(
                    VoucherRedemption.order_id == order
                )
            )
            == "RELEASED"
        )


@pytest.mark.parametrize(
    ("finish", "expected"), [("release", "EXPIRED"), ("use", "USED")]
)
def test_held_voucher_finish_after_expiry(
    vouchers_env,
    finish,
    expected,
):
    _, engine, users, _ = vouchers_env
    _, release = create_release(vouchers_env)
    voucher_id = UUID(claim(vouchers_env, release)["id"])
    order = seed_order(engine, users["customer"])
    with Session(engine) as db:
        service.hold_voucher_for_order(
            db,
            users["customer"],
            voucher_id,
            order,
            [BasketItem(variant_id="bike-sku", quantity=1)],
        )
        db.commit()
    with engine.begin() as conn:
        conn.execute(
            text(
                "UPDATE user_vouchers SET issued_at=now()-interval '2 days',expires_at=now()-interval '1 day' WHERE id=:id"
            ),
            {"id": voucher_id},
        )
    with Session(engine) as db:
        if finish == "use":
            assert service.mark_voucher_used(db, order).amount == 13000
        else:
            service.release_voucher_redemption(db, order)
        db.commit()
        assert db.get(UserVoucher, voucher_id).status == expected


@pytest.mark.parametrize(
    ("scope", "ids", "expected"),
    [
        ("ALL", [], {"bike", "gear"}),
        ("CATEGORY", ["bike"], {"bike"}),
        ("PRODUCT", ["bike"], {"bike"}),
        ("VARIANT", ["bike-sku"], {"bike"}),
    ],
)
def test_catalog_voucher_filters_use_snapshot_and_keep_matching_sku(
    vouchers_env, scope, ids, expected
):
    clients, _, _, _ = vouchers_env
    _, release = create_release(
        vouchers_env, rule={"scope_type": scope, "scope_ids": ids}
    )
    response = clients["guest"].get(f"/api/v1/products?release_id={release['id']}")
    assert response.status_code == 200, response.text
    assert {r["id"] for r in response.json()["items"]} == expected
    assert response.json()["total"] == len(expected)
    for item in response.json()["items"]:
        assert item["has_voucher"]
        assert all(release["id"] in v["public_release_ids"] for v in item["variants"])
    assert (
        clients["guest"]
        .get("/api/v1/products?has_voucher=true&price_max=100003")
        .json()["total"]
        == 1
    )
    assert (
        clients["guest"]
        .get("/api/v1/products?has_voucher=true&price_max=100002")
        .json()["total"]
        == 0
    )
    assert clients["guest"].get("/api/v1/products/bike").json()["variants"][0][
        "public_release_ids"
    ] == [release["id"]]


def test_targeted_catalog_filter_requires_own_wallet_and_private_cache(vouchers_env):
    clients, _, users, _ = vouchers_env
    _, release = create_release(
        vouchers_env,
        channel="TARGETED",
        customers=[str(users["customer"])],
        rule={"scope_type": "PRODUCT", "scope_ids": ["bike"]},
    )
    path = f"/api/v1/products?release_id={release['id']}"
    for who in ("guest", "other", "staff", "admin"):
        assert clients[who].get(path).json()["total"] == 0
    owner = clients["customer"].get(path)
    assert owner.json()["total"] == 1
    assert owner.headers["cache-control"] == "private, no-store"
    assert (
        clients["customer"].get("/api/v1/products?has_voucher=true").json()["total"]
        == 0
    )
    assert not any(
        p["has_voucher"]
        for p in clients["guest"].get("/api/v1/products").json()["items"]
    )


@pytest.mark.parametrize(
    "unavailable", ["DRAFT", "PAUSED", "ENDED", "EXPIRED", "QUOTA"]
)
def test_public_catalog_excludes_unclaimable_releases(vouchers_env, unavailable):
    clients, engine, _, _ = vouchers_env
    _, release = create_release(vouchers_env, quota=1, publish=unavailable != "DRAFT")
    if unavailable == "QUOTA":
        claim(vouchers_env, release)
        # Issued vouchers still lead their owner to matching products.
        assert (
            clients["customer"]
            .get(f"/api/v1/products?release_id={release['id']}")
            .json()["total"]
            == 2
        )
    elif unavailable != "DRAFT":
        with engine.begin() as conn:
            if unavailable == "EXPIRED":
                conn.execute(
                    text(
                        "UPDATE voucher_releases SET ends_at=now()-interval '1 second' WHERE id=:id"
                    ),
                    {"id": release["id"]},
                )
            else:
                conn.execute(
                    text("UPDATE voucher_releases SET status=:status WHERE id=:id"),
                    {"id": release["id"], "status": unavailable},
                )
    assert (
        clients["guest"].get("/api/v1/products?has_voucher=true").json()["total"] == 0
    )


def test_operations_status_filters_match_effective_expiry(vouchers_env):
    clients, engine, _, _ = vouchers_env
    _, release = create_release(vouchers_env)
    with engine.begin() as conn:
        conn.execute(
            text(
                "UPDATE voucher_releases SET ends_at=now()-interval '1 second' WHERE id=:id"
            ),
            {"id": release["id"]},
        )
    for prefix in ("/api/v1/admin", "/api/v1/operations"):
        assert (
            clients["admin"]
            .get(prefix + "/voucher-releases?status=ACTIVE")
            .json()["total"]
            == 0
        )
        ended = clients["admin"].get(prefix + "/voucher-releases?status=ENDED").json()
        assert ended["total"] == 1 and ended["items"][0]["status"] == "ENDED"


@pytest.mark.parametrize(
    "session_state", ["invalid", "expired", "revoked", "suspended"]
)
def test_stale_cookie_is_guest_for_public_reads_but_not_private_access(
    vouchers_env, session_state
):
    clients, engine, users, _ = vouchers_env
    _, public = create_release(vouchers_env)
    claim(vouchers_env, public)
    _, private = create_release(
        vouchers_env, channel="TARGETED", customers=[str(users["customer"])]
    )
    customer = clients["customer"]
    assert customer.get("/api/v1/promotions").json()[0]["claimed_by_me"]
    with engine.begin() as conn:
        if session_state == "expired":
            conn.execute(
                text(
                    "UPDATE auth_sessions SET expires=now()-interval '1 second' WHERE owner=:owner"
                ),
                {"owner": users["customer"]},
            )
        elif session_state == "revoked":
            conn.execute(
                text("DELETE FROM auth_sessions WHERE owner=:owner"),
                {"owner": users["customer"]},
            )
        elif session_state == "suspended":
            conn.execute(
                text(
                    "INSERT INTO auth_challenges(user_id,kind,token_hash,expires) VALUES (:owner,'ACCOUNT_SUSPENDED',:token,now()+interval '1 day')"
                ),
                {"owner": users["customer"], "token": hash_token(uuid4().hex)},
            )
    if session_state == "invalid":
        customer.cookies.set("veloaxis_session", "invalid-session")
    promotions = customer.get("/api/v1/promotions")
    assert promotions.status_code == 200, promotions.text
    assert [p["id"] for p in promotions.json()] == [public["id"]]
    assert promotions.json()[0]["claimed_by_me"] is False
    assert promotions.json()[0]["my_voucher_status"] is None
    assert (
        customer.get(f"/api/v1/promotions/{public['id']}").json()["claimed_by_me"]
        is False
    )
    assert customer.get(f"/api/v1/promotions/{private['id']}").status_code == 404
    products = customer.get("/api/v1/products")
    assert products.status_code == 200 and products.json()["total"] == 2
    release_ids = {
        release_id
        for p in products.json()["items"]
        for v in p["variants"]
        for release_id in v["public_release_ids"]
    }
    assert private["id"] not in release_ids
    assert (
        customer.get(f"/api/v1/products?release_id={private['id']}").json()["total"]
        == 0
    )
    denied = 403 if session_state == "suspended" else 401
    assert customer.get("/api/v1/me/vouchers").status_code == denied
    assert (
        customer.post(f"/api/v1/promotions/{public['id']}/claim").status_code == denied
    )
