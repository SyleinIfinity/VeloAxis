from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import text

from app.core.config import Settings
from app.core.security import generate_token, hash_token
from app.db.session import database_engine
from app.integrations.oauth.client import OAuthProfile
from app.main import create_app
from app.modules.auth.dependencies import require_admin
from app.modules.users.models import User

REPO_ROOT = Path(__file__).resolve().parents[3]
CREATEDB_SQL = REPO_ROOT / "infrastructure" / "postgres" / "Createdb.sql"


@pytest.fixture
def auth_db(test_database_url: SecretStr):
    dsn = test_database_url.get_secret_value()
    engine = database_engine(dsn, migration=True)
    with engine.begin() as conn:
        has_users = conn.execute(
            text(
                "SELECT EXISTS (SELECT 1 FROM information_schema.tables "
                "WHERE table_schema = 'public' AND table_name = 'users')"
            )
        ).scalar()
        if not has_users:
            raw_sql = CREATEDB_SQL.read_text(encoding="utf-8")
            raw_conn = conn.connection.driver_connection
            assert raw_conn is not None
            with raw_conn.cursor() as cur:
                cur.execute(raw_sql)

    with engine.begin() as conn:
        conn.execute(
            text(
                "TRUNCATE TABLE auth_sessions, auth_challenges, "
                "social_identities, user_addresses, users RESTART IDENTITY CASCADE"
            )
        )
    try:
        yield test_database_url
    finally:
        with engine.begin() as conn:
            conn.execute(
                text(
                    "TRUNCATE TABLE auth_sessions, auth_challenges, "
                    "social_identities, user_addresses, users RESTART IDENTITY CASCADE"
                )
            )
        engine.dispose()


def _make_settings(
    db_url: SecretStr,
    *,
    google_id: str = "google-test-id",
    google_secret: str = "google-test-secret",
    facebook_id: str = "fb-test-id",
    facebook_secret: str = "fb-test-secret",
) -> Settings:
    return Settings(
        _env_file=None,
        app_env="test",
        database_url=db_url,
        google_client_id=google_id,
        google_client_secret=SecretStr(google_secret) if google_secret else None,
        facebook_app_id=facebook_id,
        facebook_app_secret=SecretStr(facebook_secret) if facebook_secret else None,
        public_web_url="https://veloaxis.liems.io.vn",
        public_web_origins=(
            "https://veloaxis.liems.io.vn,"
            "https://veloaxis-web-375864115023.asia-southeast1.run.app"
        ),
    )


def test_register_me_patch_logout_and_relogin_lifecycle(
    auth_db: SecretStr,
) -> None:
    app = create_app(_make_settings(auth_db))
    with TestClient(app) as client:
        # Unauthenticated /me returns 401
        assert client.get("/api/v1/me").status_code == 401

        # Register creates CUSTOMER, sets HttpOnly cookie, returns 201 UserMe
        reg = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Nguyễn Minh Dũng",
                "username": "Minh.Dung",
                "email": "Dung@Example.COM",
                "password": "StrongPassword123!",
            },
        )
        assert reg.status_code == 201
        assert "HttpOnly" in reg.headers.get("set-cookie", "")
        me = reg.json()
        assert me["username"] == "minh.dung"
        assert me["full_name"] == "Nguyễn Minh Dũng"
        assert me["email"] == "dung@example.com"
        assert me["email_verified"] is False
        assert me["role"] == "CUSTOMER"
        assert me["status"] == "ACTIVE"
        assert me["avatar_url"] is None
        assert me["default_address"] is None

        # GET /api/v1/me succeeds with session cookie
        get_me = client.get("/api/v1/me")
        assert get_me.status_code == 200
        assert get_me.json()["id"] == me["id"]

        # Mark email verified directly in DB, then PATCH email -> resets email_verified
        engine = database_engine(auth_db.get_secret_value(), migration=True)
        with engine.begin() as conn:
            conn.execute(
                text("UPDATE users SET verified = true WHERE id = :id"),
                {"id": me["id"]},
            )
        engine.dispose()
        assert client.get("/api/v1/me").json()["email_verified"] is True

        patched = client.patch(
            "/api/v1/me",
            json={
                "full_name": "Huỳnh Minh Dũng",
                "phone": "0901234567",
                "email": "new.dung@example.com",
            },
        )
        assert patched.status_code == 200
        updated = patched.json()
        assert updated["full_name"] == "Huỳnh Minh Dũng"
        assert updated["phone"] == "0901234567"
        assert updated["email"] == "new.dung@example.com"
        assert updated["email_verified"] is False

        # Save old cookie before logout to verify revocation
        old_cookie = client.cookies.get("veloaxis_session")
        assert old_cookie

        out = client.post("/api/v1/auth/logout")
        assert out.status_code == 204
        assert client.get("/api/v1/me").status_code == 401

        # Replaying old cookie must still fail with 401
        client.cookies.set("veloaxis_session", old_cookie)
        assert client.get("/api/v1/me").status_code == 401
        client.cookies.clear()

        # Login again succeeds
        relogin = client.post(
            "/api/v1/auth/login",
            json={"username": "MINH.DUNG", "password": "StrongPassword123!"},
        )
        assert relogin.status_code == 200
        assert relogin.json()["id"] == me["id"]
        assert client.get("/api/v1/me").status_code == 200


def test_duplicate_validation_and_concurrent_register(
    auth_db: SecretStr,
) -> None:
    app = create_app(_make_settings(auth_db))
    with TestClient(app) as client:
        # Invalid fields -> 422
        bad = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "A",
                "username": "x",
                "email": "not-an-email",
                "password": "short",
            },
        )
        assert bad.status_code == 422

        first = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Nguyễn An",
                "username": "nguyenan",
                "email": "an@example.com",
                "password": "Password123!",
            },
        )
        assert first.status_code == 201

        dup_user = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Người Khác",
                "username": "NGUYENAN",
                "email": "other@example.com",
                "password": "Password123!",
            },
        )
        assert dup_user.status_code == 409

        dup_email = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Người Khác",
                "username": "otheruser",
                "email": "AN@EXAMPLE.COM",
                "password": "Password123!",
            },
        )
        assert dup_email.status_code == 409

        # Concurrent registration race for same username -> exactly one 201 and one 409
        def attempt(idx: int) -> int:
            with TestClient(app) as race_client:
                resp = race_client.post(
                    "/api/v1/auth/register",
                    json={
                        "full_name": f"Race User {idx}",
                        "username": "race_user",
                        "email": f"race{idx}@example.com",
                        "password": "Password123!",
                    },
                )
                return resp.status_code

        with ThreadPoolExecutor(max_workers=2) as pool:
            statuses = sorted(pool.map(attempt, [1, 2]))
        assert statuses == [201, 409]


def test_login_errors_rate_limit_suspended_and_admin_guard(
    auth_db: SecretStr,
) -> None:
    app = create_app(_make_settings(auth_db))

    @app.get("/api/v1/_test/admin-only")
    def admin_only(admin: User = Depends(require_admin)) -> dict[str, str]:
        return {"admin": admin.username}

    with TestClient(app) as client:
        reg = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Khách Hàng",
                "username": "customer1",
                "email": "customer1@example.com",
                "password": "Password123!",
            },
        )
        assert reg.status_code == 201
        user_id = reg.json()["id"]

        # Non-admin blocked by require_admin
        assert client.get("/api/v1/_test/admin-only").status_code == 403

        # Suspend account in DB -> active session immediately blocked with 403
        engine = database_engine(auth_db.get_secret_value(), migration=True)
        with engine.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO auth_challenges (user_id, kind, token_hash, expires) "
                    "VALUES (:uid, 'ACCOUNT_SUSPENDED', :th, :exp)"
                ),
                {
                    "uid": user_id,
                    "th": hash_token(generate_token()),
                    "exp": datetime.now(UTC) + timedelta(days=1),
                },
            )
        assert client.get("/api/v1/me").status_code == 403
        assert (
            client.post(
                "/api/v1/auth/login",
                json={"username": "customer1", "password": "Password123!"},
            ).status_code
            == 403
        )

        # Unsuspend & promote to admin -> require_admin passes
        with engine.begin() as conn:
            conn.execute(
                text("DELETE FROM auth_challenges WHERE user_id = :uid"),
                {"uid": user_id},
            )
            conn.execute(
                text("UPDATE users SET admin = true WHERE id = :uid"),
                {"uid": user_id},
            )
        engine.dispose()

        assert client.get("/api/v1/_test/admin-only").status_code == 200

        # Generic 401 message + rate limit after 5 failures
        wrong_user = client.post(
            "/api/v1/auth/login",
            json={"username": "unknown_user", "password": "wrong"},
        )
        assert wrong_user.status_code == 401

        for _ in range(5):
            wrong_pass = client.post(
                "/api/v1/auth/login",
                json={"username": "customer1", "password": "wrong-password"},
            )
            assert wrong_pass.status_code == 401
            assert wrong_pass.json()["message"] == wrong_user.json()["message"]

        limited = client.post(
            "/api/v1/auth/login",
            json={"username": "customer1", "password": "Password123!"},
        )
        assert limited.status_code == 429


def test_oauth_providers_state_return_to_and_no_auto_merge(
    auth_db: SecretStr,
) -> None:
    app = create_app(_make_settings(auth_db))
    current_profile: dict[str, OAuthProfile] = {}

    def fake_exchange(provider: str, **_kwargs) -> OAuthProfile:
        return current_profile[provider]

    app.state.oauth_exchange = fake_exchange

    with TestClient(app) as client:
        providers = client.get("/api/v1/auth/providers")
        assert providers.status_code == 200
        assert providers.json() == {"google": True, "facebook": True}

        # External return_to rejected with 400
        assert (
            client.get(
                "/api/v1/auth/google",
                params={
                    "intent": "register",
                    "return_to": "https://evil.example/checkout",
                },
                follow_redirects=False,
            ).status_code
            == 400
        )
        assert (
            client.get(
                "/api/v1/auth/google",
                params={"intent": "login", "return_to": "//evil.example/checkout"},
                follow_redirects=False,
            ).status_code
            == 400
        )

        # Register via Google preserving return_to and deployed origin
        current_profile["google"] = OAuthProfile(
            provider="google",
            subject="google-sub-1",
            full_name="Lê Minh",
            email="minh@example.com",
            email_verified=True,
        )
        start = client.get(
            "/api/v1/auth/google",
            params={
                "intent": "register",
                "return_to": "/checkout?variant_id=r1-green-m&quantity=2",
            },
            headers={"Origin": "https://veloaxis.liems.io.vn"},
            follow_redirects=False,
        )
        assert start.status_code == 302
        auth_url = urlsplit(start.headers["location"])
        assert auth_url.netloc == "accounts.google.com"
        state = parse_qs(auth_url.query)["state"][0]

        # Wrong state -> 400
        assert (
            client.get(
                "/api/v1/auth/google/callback",
                params={"code": "abc", "state": "invalid-state"},
                follow_redirects=False,
            ).status_code
            == 400
        )

        # Valid callback creates user + social identity + session and redirects
        cb = client.get(
            "/api/v1/auth/google/callback",
            params={"code": "valid-code", "state": state},
            follow_redirects=False,
        )
        assert cb.status_code == 302
        assert cb.headers["location"] == (
            "https://veloaxis.liems.io.vn/checkout?variant_id=r1-green-m&quantity=2"
        )
        me = client.get("/api/v1/me")
        assert me.status_code == 200
        assert me.json()["email"] == "minh@example.com"
        assert me.json()["email_verified"] is True

        # Reusing the same OAuth state must fail with 400
        replay = client.get(
            "/api/v1/auth/google/callback",
            params={"code": "valid-code", "state": state},
            follow_redirects=False,
        )
        assert replay.status_code == 400

        # Duplicate Google register -> rejected, no auto-merge
        client.post("/api/v1/auth/logout")
        start_dup = client.get(
            "/api/v1/auth/google",
            params={"intent": "register"},
            headers={
                "Origin": "https://veloaxis-web-375864115023.asia-southeast1.run.app"
            },
            follow_redirects=False,
        )
        dup_state = parse_qs(urlsplit(start_dup.headers["location"]).query)["state"][0]
        dup_cb = client.get(
            "/api/v1/auth/google/callback",
            params={"code": "code2", "state": dup_state},
            follow_redirects=False,
        )
        assert dup_cb.status_code == 302
        assert "oauth_error=identity_exists" in dup_cb.headers["location"]
        assert client.get("/api/v1/me").status_code == 401

        # Facebook login with same email but unregistered Facebook identity -> rejected (no auto-merge!)
        current_profile["facebook"] = OAuthProfile(
            provider="facebook",
            subject="fb-sub-999",
            full_name="Lê Minh FB",
            email="minh@example.com",
            email_verified=False,
        )
        start_fb = client.get(
            "/api/v1/auth/facebook",
            params={"intent": "login"},
            follow_redirects=False,
        )
        fb_state = parse_qs(urlsplit(start_fb.headers["location"]).query)["state"][0]
        fb_cb = client.get(
            "/api/v1/auth/facebook/callback",
            params={"code": "fb-code", "state": fb_state},
            follow_redirects=False,
        )
        assert fb_cb.status_code == 302
        assert "oauth_error=not_registered" in fb_cb.headers["location"]
        assert client.get("/api/v1/me").status_code == 401

        # Google login with registered identity succeeds
        start_login = client.get(
            "/api/v1/auth/google",
            params={"intent": "login"},
            follow_redirects=False,
        )
        login_state = parse_qs(urlsplit(start_login.headers["location"]).query)[
            "state"
        ][0]
        login_cb = client.get(
            "/api/v1/auth/google/callback",
            params={"code": "login-code", "state": login_state},
            follow_redirects=False,
        )
        assert login_cb.status_code == 302
        assert client.get("/api/v1/me").status_code == 200
