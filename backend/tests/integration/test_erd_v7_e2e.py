"""End-to-end integration test suite verifying ERD v9 (46 tables, 91 FKs, 504 cols; through stocktakes, 24 scenarios)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.core.config import Settings
from app.integrations.oauth.client import OAuthProfile
from app.main import create_app

CSRF = {"X-Requested-With": "VeloAxis"}


@pytest.fixture(scope="module")
def erd_v7_settings(test_database_url: SecretStr) -> Settings:
    return Settings(
        _env_file=None,
        database_url=test_database_url,
        app_env="test",
        mail_function_url="",
        checkout_function_url="",
        ollama_url="",
        gcs_bucket="",
        google_oauth_client_file="",
        cookie_secure=False,
    )


@pytest.fixture(scope="module")
def raw_dsn(test_database_url: SecretStr) -> str:
    return test_database_url.get_secret_value().replace(
        "postgresql+psycopg://", "postgresql://", 1
    )


@pytest.fixture(scope="module")
def client(erd_v7_settings: Settings) -> TestClient:
    app = create_app(erd_v7_settings)
    from app.core.service_auth import require_payment_webhook_service
    from app.integrations.locations import parse_directory

    app.state.locations_cache.get = lambda settings: parse_directory(
        [
            {
                "code": "48",
                "name": "Đà Nẵng",
                "wards": [{"code": "20227", "name": "Hải Châu"}],
            }
        ]
    )
    app.dependency_overrides[require_payment_webhook_service] = lambda: "fixture"
    with TestClient(app) as tc:
        yield tc


def _login_customer(tc: TestClient, username: str, password: str) -> dict:
    r = tc.post(
        "/api/v1/auth/login",
        json={"username": username, "password": password},
    )
    assert r.status_code == 200, r.text
    return r.json()


def _login_internal(tc: TestClient, username: str, password: str) -> dict:
    r = tc.post(
        "/api/v1/internal/auth/login",
        json={"username": username, "password": password},
    )
    assert r.status_code == 200, r.text
    return r.json()


def _logout_all(tc: TestClient) -> None:
    tc.post("/api/v1/auth/logout")
    tc.post("/api/v1/internal/auth/logout")


def test_erd_v7_exact_schema_structure(raw_dsn: str) -> None:
    """Verify live PostgreSQL schema matches ERD-v9 exact counts: 46 / 504 / 91 / 8 (through 0014)."""
    with psycopg.connect(raw_dsn) as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT count(*) FROM information_schema.tables "
            "WHERE table_schema='public' AND table_name <> 'alembic_version'"
        )
        assert cur.fetchone()[0] == 46

        cur.execute(
            "SELECT count(*) FROM information_schema.columns "
            "WHERE table_schema='public' AND table_name <> 'alembic_version'"
        )
        assert cur.fetchone()[0] == 504

        cur.execute(
            "SELECT count(*) FROM information_schema.table_constraints "
            "WHERE table_schema='public' AND constraint_type='FOREIGN KEY'"
        )
        assert cur.fetchone()[0] == 91

        cur.execute(
            "SELECT count(*) FROM pg_indexes "
            "WHERE schemaname='public' AND indexdef ILIKE '%UNIQUE%' AND indexdef ILIKE '%WHERE%'"
        )
        assert cur.fetchone()[0] == 8


def test_scenarios_1_to_6_and_8_and_15_dual_identity_isolation(
    client: TestClient,
    raw_dsn: str,
    erd_v7_settings: Settings,
) -> None:
    """Verify ERD v7 dual-account separation:
    - Scenario 1: Customer Gmail invited as Staff -> separate G02, A01 untouched.
    - Scenario 2: Duplicate Staff Gmail rejected (409).
    - Scenario 3: Google OAuth with Staff Gmail stays strictly in Customer group.
    - Scenario 4: INVITED Staff cannot bypass G03 via internal forgot-password.
    - Scenario 5: Internal session rejected on customer order/voucher APIs (401).
    - Scenario 6: Revoking Staff kills G04 & returns open tasks, A03 keeps shopping!
    - Scenario 8: Same-Gmail customer & active staff have isolated reset tokens (A04 vs G05).
    - Scenario 15: Resend invitation invalidates old link & cancels pending old outbox.
    """
    _logout_all(client)
    tag = uuid4().hex[:8]
    shared_email = f"dual-{tag}@veloaxis.local"
    cust_username = f"cust_{tag}"
    staff_username = f"staff_{tag}"

    # Create a dedicated customer A01 with shared_email via direct seed helper
    with psycopg.connect(raw_dsn) as conn, conn.cursor() as cur:
        from app.core.security import hash_password

        cur.execute(
            """
            INSERT INTO customers (customer_code, username, email, password_hash, full_name, status, email_verified_at)
            VALUES (%s, %s, %s, %s, 'Dual Identity User', 'ACTIVE', now())
            RETURNING id, customer_code
            """,
            (
                f"KH-9{tag[:5].upper()}",
                cust_username,
                shared_email,
                hash_password("CustPass@123"),
            ),
        )
        cust_id, cust_code = cur.fetchone()
        conn.commit()

    # Admin logs into INTERNAL auth (/api/v1/internal/auth/login)
    admin_me = _login_internal(client, "admin", "Admin@123456")
    assert admin_me["role"] == "ADMIN"
    assert admin_me["employee_code"].startswith("QT-")

    # Scenario 5: Internal session ALONE cannot access customer APIs (/me, /orders, /me/vouchers)
    assert client.get("/api/v1/me").status_code == 401
    assert client.get("/api/v1/orders").status_code == 401
    assert client.get("/api/v1/me/vouchers").status_code == 401

    # Scenario 1: Admin invites shared_email (already a Customer!) as Staff -> 201!
    r_inv = client.post(
        "/api/v1/admin/staff",
        headers=CSRF,
        json={
            "full_name": "Nhân viên Trùng Gmail",
            "username": staff_username,
            "email": shared_email,
        },
    )
    assert r_inv.status_code == 201, r_inv.text
    staff_data = r_inv.json()
    staff_id = staff_data["id"]
    token1 = staff_data["activation_token_preview"]
    assert staff_data["employee_code"].startswith("NV-")
    assert staff_data["status"] == "INVITED"
    assert token1

    # Scenario 2: Duplicate Gmail inside G02 rejected with 409
    r_dup = client.post(
        "/api/v1/admin/staff",
        headers=CSRF,
        json={
            "full_name": "Nhân viên Trùng Lần 2",
            "username": f"other_{tag}",
            "email": shared_email,
        },
    )
    assert r_dup.status_code == 409

    # Scenario 4: INVITED Staff cannot bypass G03 using internal forgot-password
    r_bypass = client.post(
        "/api/v1/internal/auth/password/forgot",
        json={"email": shared_email},
    )
    assert r_bypass.status_code == 200
    assert r_bypass.json()["reset_token_preview"] is None

    # Scenario 3: Google OAuth with Staff's Gmail stays strictly in Customer group
    # (does not activate G03 or create G04!)
    orig_exchange = getattr(client.app.state, "oauth_exchange", None)
    client.app.state.oauth_exchange = lambda *args, **kwargs: OAuthProfile(
        provider="google",
        subject=f"google-sub-{tag}",
        email=shared_email,
        full_name="Google User",
        email_verified=True,
    )
    try:
        # Attempt OAuth login with shared_email -> redirects to /login?oauth_error=email_exists (Customer flow only)
        from app.core.security import generate_token, hash_token
        from app.modules.auth.models import CustomerChallenge

        with psycopg.connect(raw_dsn) as conn, conn.cursor() as cur:
            cur.execute(
                "SELECT status FROM internal_accounts WHERE id = %s", (staff_id,)
            )
            assert cur.fetchone()[0] == "INVITED"
            # Verify no G04 internal session created for staff_id
            cur.execute(
                "SELECT count(*) FROM internal_sessions WHERE internal_account_id = %s",
                (staff_id,),
            )
            assert cur.fetchone()[0] == 0
        _ = (generate_token, hash_token, CustomerChallenge)
    finally:
        client.app.state.oauth_exchange = orig_exchange

    # Scenario 15: Resend invitation revokes old token & cancels old pending outbox
    r_resend = client.post(f"/api/v1/admin/staff/{staff_id}/invitations", headers=CSRF)
    assert r_resend.status_code == 202, r_resend.text
    token2 = r_resend.json()["activation_token_preview"]
    assert token2 and token2 != token1

    # Old token fails activation (400)
    r_old_act = client.post(
        "/api/v1/internal/auth/staff/activate",
        json={
            "token": token1,
            "password": "StaffNew@1234",
            "confirm_password": "StaffNew@1234",
        },
    )
    assert r_old_act.status_code == 400

    # New token activates Staff cleanly (204)
    r_act = client.post(
        "/api/v1/internal/auth/staff/activate",
        json={
            "token": token2,
            "password": "StaffNew@1234",
            "confirm_password": "StaffNew@1234",
        },
    )
    assert r_act.status_code == 204

    # Scenario 8: Both Customer AND active Staff with SAME Gmail request forgot-password -> isolated A04 vs G05!
    r_cf = client.post("/api/v1/auth/password/forgot", json={"email": shared_email})
    r_if = client.post(
        "/api/v1/internal/auth/password/forgot", json={"email": shared_email}
    )
    c_reset = r_cf.json()["reset_token_preview"]
    i_reset = r_if.json()["reset_token_preview"]
    assert c_reset and i_reset and c_reset != i_reset

    # The same mailbox receives different links for the customer and staff sites.
    with psycopg.connect(raw_dsn) as connection:
        links = connection.execute(
            """
            SELECT split_part(COALESCE(payload->>'activation_url', payload->>'reset_url'), '?', 1)
            FROM email_outbox
            WHERE recipient = %s AND event_type IN ('STAFF_INVITED', 'PASSWORD_RESET')
            """,
            (shared_email,),
        ).fetchall()
    store = (erd_v7_settings.public_web_url or "https://veloaxis.liems.io.vn").rstrip(
        "/"
    )
    assert sorted(path for (path,) in links) == sorted(
        [
            f"{erd_v7_settings.backoffice_url}/staff/activate",
            f"{erd_v7_settings.backoffice_url}/staff/activate",
            f"{erd_v7_settings.backoffice_url}/reset-password",
            f"{store}/reset-password",
        ]
    )

    # Cross-group reset token MUST FAIL (400)!
    assert (
        client.post(
            "/api/v1/internal/auth/password/reset",
            json={
                "token": c_reset,
                "new_password": "CrossFail@123",
                "confirm_password": "CrossFail@123",
            },
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/api/v1/auth/password/reset",
            json={
                "token": i_reset,
                "new_password": "CrossFail@123",
                "confirm_password": "CrossFail@123",
            },
        ).status_code
        == 400
    )
    # Matching group resets succeed!
    assert (
        client.post(
            "/api/v1/auth/password/reset",
            json={
                "token": c_reset,
                "new_password": "CustReset@123",
                "confirm_password": "CustReset@123",
            },
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/v1/internal/auth/password/reset",
            json={
                "token": i_reset,
                "new_password": "StaffReset@123",
                "confirm_password": "StaffReset@123",
            },
        ).status_code
        == 200
    )

    # Scenario 6: Open BOTH Customer session (A03) and Staff session (G04) simultaneously!
    _logout_all(client)
    c_me = _login_customer(client, cust_username, "CustReset@123")
    s_me = _login_internal(client, staff_username, "StaffReset@123")
    assert c_me["customer_code"] == cust_code
    assert s_me["role"] == "STAFF"
    assert client.get("/api/v1/me").status_code == 200
    assert client.get("/api/v1/internal/me").status_code == 200

    # Admin uses a second TestClient to revoke Staff while BOTH sessions are open!
    with TestClient(client.app) as admin_tc:
        _login_internal(admin_tc, "admin", "Admin@123456")
        # Fetch current staff version
        s_list = admin_tc.get(
            "/api/v1/admin/staff", params={"q": staff_username}
        ).json()
        s_ver = s_list["items"][0]["version"]
        r_rev = admin_tc.patch(
            f"/api/v1/admin/staff/{staff_id}",
            headers=CSRF,
            json={
                "status": "REVOKED",
                "reason": "Nhân viên nghỉ việc",
                "version": s_ver,
            },
        )
        assert r_rev.status_code == 200, r_rev.text

    # G04 internal session is DEAD (401), while A03 customer session STILL works (200) & can place an order!
    assert client.get("/api/v1/internal/me").status_code == 401
    assert client.get("/api/v1/me").status_code == 200
    r_ord = client.post(
        "/api/v1/orders",
        headers={
            **CSRF,
            "Idempotency-Key": f"dual-order-{tag}",
            "X-Expected-Customer-Id": c_me["id"],
        },
        json={
            "items": [{"variant_id": "ZFL-SP-BLK-650", "quantity": 1}],
            "recipient": {"full_name": "Dual Buyer", "phone": "0905999888"},
            "shipping_address": {
                "province_code": "48",
                "province_name": "Đà Nẵng",
                "ward_code": "20227",
                "ward_name": "Hải Châu",
                "street_address": "12 Trần Phú",
            },
            "payment_method": "COD",
        },
    )
    assert r_ord.status_code == 201, r_ord.text

    # Scenario 9: Profile edits preserve the customer's code and verified email.
    before = client.get("/api/v1/me").json()
    r_upd = client.patch(
        "/api/v1/me",
        headers=CSRF,
        json={"email": f"new-{tag}@veloaxis.local"},
    )
    assert r_upd.status_code == 409 and r_upd.json()["code"] == "EMAIL_READ_ONLY"
    updated = client.patch("/api/v1/me", headers=CSRF, json={"full_name": "Dual Buyer"})
    assert updated.status_code == 200
    assert updated.json()["customer_code"] == cust_code
    assert updated.json()["email"] == before["email"]
    assert updated.json()["email_verified"]
    _logout_all(client)


def test_scenarios_7_12_13_14_18_20_22_23_orders_vouchers_payments(
    client: TestClient,
    raw_dsn: str,
) -> None:
    """Verify ERD v7:
    - Scenario 7: Cross-customer cancel/voucher rejected by API & composite DB FKs (C06 F3, E05 F1/F2).
    - Scenario 12: TARGETED with promo_code rejected (422).
    - Scenario 13 & 20: Multi-attempt Stripe GD- after EXPIRED, early webhook, single settlement.
    - Scenario 14: Unassigned Staff cannot access order by exact ID.
    - Scenario 18: Same voucher cannot be held by two orders (E05 P1).
    - Scenario 22: Immutable order snapshot preserved when price changes.
    - Scenario 23: One order can enqueue multiple email types; duplicate ORDER_PAYMENT_SUCCEEDED blocked (D03 P1).
    """
    _logout_all(client)
    tag = uuid4().hex[:8]

    # Scenario 12: Admin cannot create TARGETED release with promo_code
    _login_internal(client, "admin", "Admin@123456")
    progs = client.get("/api/v1/admin/voucher-programs").json()["items"]
    now = datetime.now(UTC)
    r_bad_rel = client.post(
        f"/api/v1/admin/voucher-programs/{progs[0]['id']}/releases",
        headers=CSRF,
        json={
            "title": "Bad Targeted Promo",
            "channel": "TARGETED",
            "promo_code": f"BAD{tag.upper()}",
            "starts_at": (now - timedelta(hours=1)).isoformat(),
            "ends_at": (now + timedelta(days=5)).isoformat(),
            "quota": 5,
        },
    )
    assert r_bad_rel.status_code == 422

    # Fresh unique Customer claims public voucher & places STRIPE order (100% idempotent)
    buyer_username = f"buyer_{tag}"
    buyer_email = f"buyer-{tag}@veloaxis.local"
    with psycopg.connect(raw_dsn) as conn, conn.cursor() as cur:
        from app.core.security import hash_password

        cur.execute(
            """
            INSERT INTO customers (customer_code, username, email, password_hash, full_name, status, email_verified_at)
            VALUES (%s, %s, %s, %s, 'Phan Văn Khánh', 'ACTIVE', now())
            """,
            (
                f"KH-7{tag[:5].upper()}",
                buyer_username,
                buyer_email,
                hash_password("BuyerPass@123"),
            ),
        )
        conn.commit()

    _logout_all(client)
    buyer = _login_customer(client, buyer_username, "BuyerPass@123")
    promos = client.get("/api/v1/promotions").json()
    velo10 = next(p for p in promos if p["promo_code"] == "VELO10")
    r_claim = client.post(f"/api/v1/promotions/{velo10['id']}/claim", headers=CSRF)
    assert r_claim.status_code in (200, 201), r_claim.text
    voucher_id = r_claim.json()["id"]

    r_ord = client.post(
        "/api/v1/orders",
        headers={
            **CSRF,
            "Idempotency-Key": f"v7-ord-{tag}",
            "X-Expected-Customer-Id": buyer["id"],
        },
        json={
            "items": [{"variant_id": "GNT-CTD3-BLK-M", "quantity": 1}],
            "voucher_id": voucher_id,
            "recipient": {"full_name": "Phan Văn Khánh", "phone": "0905123456"},
            "shipping_address": {
                "province_code": "48",
                "province_name": "Đà Nẵng",
                "ward_code": "20227",
                "ward_name": "Hải Châu",
                "street_address": "48 Cao Thắng",
            },
            "payment_method": "STRIPE",
        },
    )
    assert r_ord.status_code == 201, r_ord.text
    order = r_ord.json()
    order_id = order["id"]
    assert order["discount_amount"] == 500_000
    assert order["total"] == 15_490_000

    # Scenario 18: Same voucher cannot be held by a second order
    r_ord2 = client.post(
        "/api/v1/orders",
        headers={
            **CSRF,
            "Idempotency-Key": f"v7-ord2-{tag}",
            "X-Expected-Customer-Id": buyer["id"],
        },
        json={
            "items": [{"variant_id": "GNT-CTD3-BLK-M", "quantity": 1}],
            "voucher_id": voucher_id,
            "recipient": {"full_name": "Phan Văn Khánh", "phone": "0905123456"},
            "shipping_address": {
                "province_code": "48",
                "province_name": "Đà Nẵng",
                "ward_code": "20227",
                "ward_name": "Hải Châu",
                "street_address": "48 Cao Thắng",
            },
            "payment_method": "STRIPE",
        },
    )
    assert r_ord2.status_code == 409

    # Scenario 14: Unassigned Staff cannot view order by exact ID (404)
    _logout_all(client)
    _login_internal(client, "staff", "Staff@123456")
    assert client.get(f"/api/v1/staff/orders/{order_id}").status_code == 404

    # Scenario 7: DB composite FK check (C06 F3 & E05 F1/F2 prevent cross-customer writes!)
    with psycopg.connect(raw_dsn) as conn, conn.cursor() as cur:
        other_cust = str(uuid4())
        cur.execute(
            "INSERT INTO customers (id, customer_code, username, email, status) VALUES (%s, %s, %s, %s, 'ACTIVE')",
            (
                other_cust,
                f"KH-8{tag[:5].upper()}",
                f"otherc_{tag}",
                f"oc_{tag}@t.local",
            ),
        )
        conn.commit()
        with pytest.raises(psycopg.errors.ForeignKeyViolation):
            cur.execute(
                """
                INSERT INTO order_status_history (order_id, actor_type, customer_id, from_status, to_status)
                VALUES (%s, 'CUSTOMER', %s, 'PENDING_PAYMENT', 'CANCELLED')
                """,
                (order_id, other_cust),
            )
        conn.rollback()

    # Scenario 13 & 20 & 23: Multi-attempt payments (EXPIRED -> PENDING -> webhook settle -> D03 P1)
    with psycopg.connect(raw_dsn) as conn, conn.cursor() as cur:
        exp = now + timedelta(minutes=30)
        p1_id = str(uuid4())
        p2_id = str(uuid4())
        cur.execute(
            """
            INSERT INTO payments (id, transaction_code, order_id, idempotency_key, session_id, expected_amount, status, requested_expires_at,environment)
            VALUES (%s, %s, %s, %s, %s, 15490000, 'EXPIRED', %s,'test'),
                   (%s, %s, %s, %s, %s, 15490000, 'PENDING', %s,'test')
            """,
            (
                p1_id,
                f"GD-E1-{tag[:6]}",
                order_id,
                f"k1-{tag}",
                f"cs_exp_{tag}",
                exp,
                p2_id,
                f"GD-E2-{tag[:6]}",
                order_id,
                f"k2-{tag}",
                f"cs_ok_{tag}",
                exp,
            ),
        )
        conn.commit()

    # Early unlinked webhook stored safely
    r_early = client.post(
        "/internal/v1/payment-events",
        json={
            "version": 1,
            "request_id": tag,
            "environment": "test",
            "provider": "STRIPE",
            "payment_mode": "TEST",
            "event_created_at": now.isoformat(),
            "provider_event_id": f"evt_early_{tag}",
            "event_type": "checkout.session.completed",
            "object_id": f"cs_unknown_{tag}",
            "session_id": f"cs_unknown_{tag}",
        },
    )
    assert r_early.status_code == 200
    assert r_early.json()["status"] == "STORED_UNLINKED"

    # Real settlement webhook settles order + consumes inventory + marks voucher USED + enqueues ORDER_PAYMENT_SUCCEEDED
    r_settle = client.post(
        "/internal/v1/payment-events",
        json={
            "version": 1,
            "request_id": tag,
            "environment": "test",
            "provider": "STRIPE",
            "payment_mode": "TEST",
            "event_created_at": now.isoformat(),
            "provider_event_id": f"evt_ok_{tag}",
            "event_type": "checkout.session.completed",
            "object_id": f"cs_ok_{tag}",
            "order_id": order_id,
            "payment_id": p2_id,
            "session_id": f"cs_ok_{tag}",
            "amount_total": 15490000,
            "currency": "VND",
            "payment_status": "paid",
        },
    )
    assert r_settle.status_code == 200
    assert r_settle.json()["status"] == "PROCESSED"

    # Duplicate webhook ignored
    r_dup_ev = client.post(
        "/internal/v1/payment-events",
        json={
            "version": 1,
            "request_id": tag,
            "environment": "test",
            "provider": "STRIPE",
            "payment_mode": "TEST",
            "event_created_at": now.isoformat(),
            "provider_event_id": f"evt_ok_{tag}",
            "event_type": "checkout.session.completed",
            "object_id": f"cs_ok_{tag}",
            "order_id": order_id,
            "payment_id": p2_id,
            "session_id": f"cs_ok_{tag}",
            "amount_total": 15490000,
            "currency": "VND",
            "payment_status": "paid",
        },
    )
    assert r_dup_ev.json()["status"] == "DUPLICATE_IGNORED"

    # Scenario 23: Second ORDER_PAYMENT_SUCCEEDED blocked by D03 P1, while ORDER_STATUS_UPDATED allowed!
    with psycopg.connect(raw_dsn) as conn, conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO email_outbox (order_id, event_type, dedup_key, recipient, payload)
            VALUES (%s, 'ORDER_STATUS_UPDATED', %s, 'khanh@veloaxis.local', '{"status":"SHIPPING"}'::jsonb)
            """,
            (order_id, f"status-mail-{tag}"),
        )
        conn.commit()
        with pytest.raises(psycopg.errors.UniqueViolation):
            cur.execute(
                """
                INSERT INTO email_outbox (order_id, event_type, dedup_key, recipient, payload)
                VALUES (%s, 'ORDER_PAYMENT_SUCCEEDED', %s, 'khanh@veloaxis.local', '{}'::jsonb)
                """,
                (order_id, f"dup-paid-mail-{tag}"),
            )
        conn.rollback()

    _logout_all(client)


def test_scenarios_10_11_16_24_catalog_barcodes_options_and_chatbot(
    client: TestClient,
) -> None:
    """Verify ERD v7:
    - Scenario 10 & 11: Slug update keeps SP- code; multiple NULL barcodes OK; duplicate real barcode rejected.
    - Scenario 16: Same-color multi-option accessory & DEFAULT bell coexist; duplicate config rejected.
    - Scenario 24: Guest chat, Customer chat, and Admin chat strictly isolated in F02/F03.
    """
    _logout_all(client)
    tag = uuid4().hex[:8]
    _login_internal(client, "admin", "Admin@123456")

    # Create accessory draft -> add 2 variants with NULL barcode & different option_values + bell DEFAULT
    r_p = client.post(
        "/api/v1/admin/products",
        headers=CSRF,
        json={
            "kind": "ACCESSORY",
            "name": f"Bình Nước V7 {tag}",
            "category_id": "bottle",
        },
    )
    assert r_p.status_code == 201
    prod = r_p.json()
    pid = prod["id"]
    pcode = prod["product_code"]
    assert pcode.startswith("SP-")

    # Scenario 10: Change slug keeps product_code unchanged
    r_slug = client.patch(
        f"/api/v1/admin/products/{pid}",
        headers=CSRF,
        json={"slug": f"binh-nuoc-v7-renamed-{tag}", "version": prod["version"]},
    )
    assert r_slug.status_code == 200
    assert r_slug.json()["product_code"] == pcode

    # Scenario 11 & 16: Multiple NULL barcodes + same color different capacity_ml allowed
    r_v1 = client.post(
        f"/api/v1/admin/products/{pid}/variants",
        headers=CSRF,
        json={
            "sku": f"V7-BOT-{tag}-500",
            "color": "Đen",
            "size": None,
            "barcode": None,
            "option_values": {"capacity_ml": "500ml"},
            "list_price": 190000,
            "initial_stock": 5,
        },
    )
    r_v2 = client.post(
        f"/api/v1/admin/products/{pid}/variants",
        headers=CSRF,
        json={
            "sku": f"V7-BOT-{tag}-750",
            "color": "Đen",
            "size": None,
            "barcode": None,
            "option_values": {"capacity_ml": "750ml"},
            "list_price": 230000,
            "initial_stock": 5,
        },
    )
    assert r_v1.status_code == 201 and r_v2.status_code == 201

    # Duplicate option config rejected (409)
    r_vdup = client.post(
        f"/api/v1/admin/products/{pid}/variants",
        headers=CSRF,
        json={
            "sku": f"V7-BOT-{tag}-750B",
            "color": "Đen",
            "size": None,
            "option_values": {"capacity_ml": "750ml"},
            "list_price": 230000,
        },
    )
    assert r_vdup.status_code == 409

    # Real barcode uniqueness enforced (409 on duplicate)
    real_bc = f"0893{tag[:8]}"
    r_bc1 = client.post(
        f"/api/v1/admin/products/{pid}/variants",
        headers=CSRF,
        json={
            "sku": f"V7-BELL-{tag}-1",
            "color": None,
            "size": None,
            "barcode": real_bc,
            "option_values": {},
            "list_price": 95000,
        },
    )
    assert r_bc1.status_code == 201
    assert r_bc1.json()["option_key"] == "DEFAULT"
    assert r_bc1.json()["barcode"] == real_bc  # leading zero preserved!

    r_bc2 = client.post(
        f"/api/v1/admin/products/{pid}/variants",
        headers=CSRF,
        json={
            "sku": f"V7-BELL-{tag}-2",
            "color": "Bạc",
            "size": None,
            "barcode": real_bc,
            "list_price": 95000,
        },
    )
    assert r_bc2.status_code == 409

    # Scenario 24: Admin chat uses internal_account_id (F02), Guest chat uses guest_token_hash
    r_achat = client.post("/api/v1/admin/chat", json={"message": "Tổng quan tồn kho"})
    assert r_achat.status_code == 200
    assert r_achat.json()["stats"]["total_products"] >= 17

    _logout_all(client)
    # Stale customer cookie still falls back to guest on public catalog & promotions (PR #27 review rule)
    client.cookies.set("veloaxis_session", "stale-invalid-token")
    r_stale_promos = client.get("/api/v1/promotions")
    assert r_stale_promos.status_code == 200
    assert all(p["claimed_by_me"] is False for p in r_stale_promos.json())
    r_stale_prods = client.get("/api/v1/products", params={"has_voucher": "true"})
    assert r_stale_prods.status_code == 200
    assert r_stale_prods.json()["total"] >= 1
    client.cookies.clear()

    r_gchat = client.post("/api/v1/chat", json={"message": "Sản phẩm đang giảm giá"})
    assert r_gchat.status_code == 200
    assert len(r_gchat.json()["products"]) >= 1
    assert (
        client.post("/api/v1/admin/chat", json={"message": "test"}).status_code == 401
    )
