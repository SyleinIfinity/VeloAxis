from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import text
from sqlalchemy.engine import make_url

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
    url = make_url(dsn)
    assert url.host in {"127.0.0.1", "localhost"} and (url.database or "").endswith(
        "_test"
    )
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


def _otp(client: TestClient, mailbox: dict, email: str) -> str:
    result = client.post("/api/v1/auth/register/send-otp", json={"email": email})
    assert result.status_code == 200, result.text
    return mailbox[email.lower()]["otp_code"]


def test_register_me_patch_logout_and_relogin_lifecycle(
    auth_db: SecretStr,
    mailbox: dict,
) -> None:
    app = create_app(_make_settings(auth_db))
    with TestClient(app) as client:
        # Unauthenticated /me returns 401
        assert client.get("/api/v1/me").status_code == 401

        # Register creates CUSTOMER, sets HttpOnly cookie, returns 201 UserMe
        reg = client.post(
            "/api/v1/auth/register",
            json={
                "otp_code": _otp(client, mailbox, "Dung@Example.COM"),
                "confirm_password": "StrongPassword123!",
                "username": "Minh.Dung",
                "email": "Dung@Example.COM",
                "password": "StrongPassword123!",
            },
        )
        assert reg.status_code == 201
        assert "HttpOnly" in reg.headers.get("set-cookie", "")
        me = reg.json()
        assert me["username"] == "minh.dung"
        assert me["full_name"] is None
        assert me["has_password"] is True and me["linked_providers"] == []
        assert me["email"] == "dung@example.com"
        assert me["email_verified"] is True
        assert me["role"] == "CUSTOMER"
        assert me["status"] == "ACTIVE"
        assert me["avatar_url"] is None
        assert me["default_address"] is None

        # GET /api/v1/me succeeds with session cookie
        get_me = client.get("/api/v1/me")
        assert get_me.status_code == 200
        assert get_me.json()["id"] == me["id"]

        # Changing email clears verification.
        patched = client.patch(
            "/api/v1/me",
            headers=WRITE,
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
    mailbox: dict,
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
                "otp_code": _otp(client, mailbox, "an@example.com"),
                "confirm_password": "Password123!",
                "username": "nguyenan",
                "email": "an@example.com",
                "password": "Password123!",
            },
        )
        assert first.status_code == 201

        dup_user = client.post(
            "/api/v1/auth/register",
            json={
                "otp_code": "123456",
                "confirm_password": "Password123!",
                "username": "NGUYENAN",
                "email": "other@example.com",
                "password": "Password123!",
            },
        )
        assert dup_user.status_code == 409

        dup_email = client.post(
            "/api/v1/auth/register",
            json={
                "otp_code": "123456",
                "confirm_password": "Password123!",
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
                        "otp_code": _otp(
                            race_client, mailbox, f"race{idx}@example.com"
                        ),
                        "confirm_password": "Password123!",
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
    mailbox: dict,
) -> None:
    app = create_app(_make_settings(auth_db))

    @app.get("/api/v1/_test/admin-only")
    def admin_only(admin: User = Depends(require_admin)) -> dict[str, str]:
        return {"admin": admin.username}

    with TestClient(app) as client:
        reg = client.post(
            "/api/v1/auth/register",
            json={
                "otp_code": _otp(client, mailbox, "customer1@example.com"),
                "confirm_password": "Password123!",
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
    mailbox: dict,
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
        assert "oauth_error=email_exists" in fb_cb.headers["location"]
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


WRITE = {"X-Requested-With": "VeloAxis"}
PASSWORD = "Test-Password-123!"
NEW = {"new_password": "New-test-Password!", "confirm_password": "New-test-Password!"}


def _registration(client: TestClient, mailbox: dict, username: str = "bin02") -> dict:
    email = f"{username}@example.test"
    return {
        "username": username,
        "email": email,
        "password": PASSWORD,
        "confirm_password": PASSWORD,
        "otp_code": _otp(client, mailbox, email),
    }


def _oauth(client: TestClient, provider: str, intent: str) -> str:
    response = client.get(
        f"/api/v1/auth/{provider}", params={"intent": intent}, follow_redirects=False
    )
    assert response.status_code == 302
    return parse_qs(urlsplit(response.headers["location"]).query)["state"][0]


def _callback(client: TestClient, provider: str, state: str):
    return client.get(
        f"/api/v1/auth/{provider}/callback",
        params={"code": "mock", "state": state},
        follow_redirects=False,
    )


@pytest.fixture
def auth_client(auth_db: SecretStr, mailbox: dict):
    app = create_app(_make_settings(auth_db))

    def exchange(provider: str, **kwargs) -> OAuthProfile:
        return OAuthProfile(
            provider,
            f"subject-{provider}",
            "Social Test",
            f"{provider}@example.test",
            provider == "google",
        )

    app.state.oauth_exchange = exchange
    with TestClient(app) as client:
        yield client


def test_otp_limit_attempts_and_atomic_registration(
    auth_client: TestClient, mailbox: dict
) -> None:
    client = auth_client
    reg = "/api/v1/auth/register"
    payload = _registration(client, mailbox)
    email, code = payload["email"], payload["otp_code"]
    assert len(code) == 6 and code.isdigit()
    assert mailbox[email]["event"] == "EMAIL_VERIFY"
    assert (
        client.post(reg + "/send-otp", json={"email": email.upper()}).status_code == 429
    )
    assert (
        client.post(reg, json={**payload, "confirm_password": "invalid"}).status_code
        == 422
    )
    with client.app.state.database_session() as db:
        challenge = (
            db.execute(text("SELECT * FROM auth_challenges WHERE kind='REGISTER_OTP'"))
            .mappings()
            .one()
        )
        assert challenge["token_hash"] == hash_token(f"register:{email}:{code}")
        assert challenge["context"] == {"email": email, "attempts": 0}
        assert (
            timedelta(minutes=4)
            < challenge["expires"] - datetime.now(UTC)
            <= timedelta(minutes=5)
        )
    for _ in range(5):
        wrong = "000001" if code == "000000" else "000000"
        assert client.post(reg, json={**payload, "otp_code": wrong}).status_code == 400
    assert client.post(reg, json=payload).status_code == 400
    with client.app.state.database_session() as db:
        assert (
            db.execute(
                text(
                    "SELECT context->>'attempts' FROM auth_challenges WHERE used_at IS NOT NULL"
                )
            ).scalar_one()
            == "5"
        )
    for _ in range(4):
        with client.app.state.database_session.begin() as db:
            db.execute(
                text(
                    "UPDATE auth_challenges SET expires = expires - interval '61 seconds'"
                )
            )
        payload = _registration(client, mailbox)
    with client.app.state.database_session.begin() as db:
        db.execute(
            text("UPDATE auth_challenges SET expires = expires - interval '61 seconds'")
        )
    assert client.post(reg + "/send-otp", json={"email": email}).status_code == 429

    def register(index: int) -> int:
        return (
            TestClient(client.app)
            .post(reg, json={**payload, "username": f"bin{index}"})
            .status_code
        )

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(register, [1, 2])) == [201, 409]
    assert client.post(reg + "/send-otp", json={"email": email}).status_code == 409
    with client.app.state.database_session() as db:
        row = db.execute(text("SELECT name,verified,password FROM users")).one()
        assert (
            row.name is None and row.verified and row.password.startswith("$argon2id$")
        )
        assert (
            db.execute(
                text("SELECT count(*) FROM auth_challenges WHERE used_at IS NULL")
            ).scalar_one()
            == 0
        )


def test_link_two_providers_conflict_and_session_binding(
    auth_client: TestClient, mailbox: dict
) -> None:
    client = auth_client
    assert client.get("/api/v1/auth/google?intent=link").status_code == 401
    user = client.post(
        "/api/v1/auth/register", json=_registration(client, mailbox)
    ).json()
    cookie = client.cookies.get("veloaxis_session")
    for provider in ("google", "facebook"):
        state = _oauth(client, provider, "link")
        result = _callback(client, provider, state)
        assert result.status_code == 302
        assert result.headers["location"].endswith("/account?linked=" + provider)
        assert client.cookies.get("veloaxis_session") == cookie
        assert _callback(client, provider, state).status_code == 400
    assert client.get("/api/v1/me").json()["linked_providers"] == ["facebook", "google"]
    state = _oauth(client, "google", "link")
    client.post("/api/v1/auth/logout")
    client.post("/api/v1/auth/register", json=_registration(client, mailbox, "other"))
    assert _callback(client, "google", state).status_code == 401
    assert (
        _callback(client, "google", _oauth(client, "google", "link")).status_code == 409
    )
    assert client.get("/api/v1/me").json()["linked_providers"] == []
    client.post("/api/v1/auth/logout")
    assert (
        _callback(client, "google", _oauth(client, "google", "login")).status_code
        == 302
    )
    assert client.get("/api/v1/me").json()["id"] == user["id"]
    assert client.delete("/api/v1/me/social/google").status_code == 403
    assert client.delete("/api/v1/me/social/google", headers=WRITE).json()[
        "linked_providers"
    ] == ["facebook"]
    assert (
        client.delete("/api/v1/me/social/facebook", headers=WRITE).json()[
            "linked_providers"
        ]
        == []
    )


@pytest.mark.parametrize("provider", ["google", "facebook"])
def test_social_setup_guard_and_login(
    auth_client: TestClient, mailbox: dict, provider: str
) -> None:
    client = auth_client
    assert (
        _callback(client, provider, _oauth(client, provider, "register")).status_code
        == 302
    )
    profile = client.get("/api/v1/me").json()
    email = profile["email"]
    assert profile["has_password"] is False and profile["linked_providers"] == [
        provider
    ]
    unlink = "/api/v1/me/social/" + provider
    assert client.delete(unlink, headers=WRITE).status_code == 400
    pwd = "/api/v1/me/password"
    assert client.post(pwd + "/send-otp").status_code == 403
    assert (
        client.post(
            pwd + "/send-otp", headers={**WRITE, "Origin": "https://invalid.test"}
        ).status_code
        == 403
    )
    if provider == "facebook":
        assert client.post(pwd + "/send-otp", headers=WRITE).status_code == 400
        assert (
            client.post("/api/v1/me/email/verification", headers=WRITE).status_code
            == 200
        )
        assert client.post(
            "/api/v1/me/email/verify",
            json={"otp_code": mailbox[email]["otp_code"]},
            headers=WRITE,
        ).json()["email_verified"]
    assert client.post(pwd + "/send-otp", headers=WRITE).status_code == 200
    assert mailbox[email]["event"] == "PASSWORD_CHANGE_OTP"
    body = {**NEW, "new_username": "Bin_Social", "otp_code": mailbox[email]["otp_code"]}
    assert client.post(pwd, json=body).status_code == 403
    changed = client.post(pwd, json=body, headers=WRITE).json()
    assert changed["has_password"] and changed["username"] == "bin_social"
    assert client.delete(unlink, headers=WRITE).status_code == 200
    client.post("/api/v1/auth/logout")
    login = client.post(
        "/api/v1/auth/login",
        json={"username": "bin_social", "password": NEW["new_password"]},
    )
    assert login.json()["id"] == profile["id"]


def test_change_password_revokes_other_sessions_and_pending_resets(
    auth_client: TestClient, mailbox: dict
) -> None:
    client = auth_client
    payload = _registration(client, mailbox)
    client.post("/api/v1/auth/register", json=payload)
    other = TestClient(client.app)
    assert (
        other.post(
            "/api/v1/auth/login",
            json={"username": payload["username"], "password": PASSWORD},
        ).status_code
        == 200
    )
    email = payload["email"]
    client.post("/api/v1/auth/password/forgot", json={"email": email})
    old_token = parse_qs(urlsplit(mailbox[email]["reset_url"]).query)["token"][0]
    pwd = "/api/v1/me/password"
    assert client.post(pwd + "/send-otp", headers=WRITE).status_code == 200
    body = {**NEW, "otp_code": mailbox[email]["otp_code"]}
    assert client.post(pwd, headers=WRITE, json=body).status_code == 400
    assert (
        client.post(
            pwd, headers=WRITE, json={**body, "current_password": "wrong"}
        ).status_code
        == 400
    )
    assert (
        client.post(
            pwd, headers=WRITE, json={**body, "current_password": PASSWORD}
        ).status_code
        == 200
    )
    assert (
        client.post(
            pwd, headers=WRITE, json={**body, "current_password": NEW["new_password"]}
        ).status_code
        == 400
    )
    assert client.get("/api/v1/me").status_code == 200
    assert other.get("/api/v1/me").status_code == 401
    assert (
        client.post(
            "/api/v1/auth/password/reset", json={**NEW, "token": old_token}
        ).status_code
        == 400
    )


@pytest.mark.parametrize("social", [False, True])
def test_reset_private_single_use_and_revocation(
    auth_client: TestClient, mailbox: dict, social: bool
) -> None:
    client = auth_client
    if social:
        _callback(client, "google", _oauth(client, "google", "register"))
    else:
        client.post("/api/v1/auth/register", json=_registration(client, mailbox))
    user = client.get("/api/v1/me").json()
    email = user["email"]
    forgot = "/api/v1/auth/password/forgot"
    reset = "/api/v1/auth/password/reset"
    generic = client.post(forgot, json={"email": "unknown@example.test"})
    assert generic.status_code == 200 and "unknown@example.test" not in mailbox
    for address in ["invalid", "x" * 260 + "@example.test", email, email]:
        reply = client.post(
            forgot,
            json={"email": address},
            headers={"Origin": "https://untrusted.test"},
        )
        assert reply.status_code == 200 and reply.json() == generic.json()
    link = mailbox[email]["reset_url"]
    assert link.startswith("https://veloaxis.liems.io.vn/reset-password?token=")
    token = parse_qs(urlsplit(link).query)["token"][0]
    with client.app.state.database_session() as db:
        proof = (
            db.execute(
                text("SELECT * FROM auth_challenges WHERE kind='PASSWORD_RESET'")
            )
            .mappings()
            .one()
        )
        assert proof["token_hash"] == hash_token(token)
        assert (
            timedelta(minutes=14)
            < proof["expires"] - datetime.now(UTC)
            <= timedelta(minutes=15)
        )
    assert (
        client.post(
            reset, json={**NEW, "confirm_password": "mismatch", "token": token}
        ).status_code
        == 422
    )

    def attempt(_: int) -> int:
        return (
            TestClient(client.app).post(reset, json={**NEW, "token": token}).status_code
        )

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(attempt, [1, 2])) == [200, 400]
    assert client.get("/api/v1/me").status_code == 401
    login = client.post(
        "/api/v1/auth/login",
        json={"username": user["username"], "password": NEW["new_password"]},
    )
    assert login.json()["id"] == user["id"]


def test_expired_proofs_email_changes_and_validation_privacy(
    auth_client: TestClient, mailbox: dict
) -> None:
    client = auth_client
    payload = _registration(client, mailbox)
    invalid = client.post(
        "/api/v1/auth/register", json={**payload, "otp_code": "secret-value"}
    )
    assert invalid.status_code == 422
    assert "secret-value" not in invalid.text and PASSWORD not in invalid.text
    with client.app.state.database_session.begin() as db:
        db.execute(text("UPDATE auth_challenges SET expires=now()-interval '1 second'"))
    assert client.post("/api/v1/auth/register", json=payload).status_code == 400
    payload = _registration(client, mailbox, "new-user")
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201
    email = payload["email"]
    client.post("/api/v1/auth/password/forgot", json={"email": email})
    token = parse_qs(urlsplit(mailbox[email]["reset_url"]).query)["token"][0]
    assert (
        client.patch("/api/v1/me", json={"email": "updated@example.test"}).status_code
        == 403
    )
    for value in ["updated@example.test", email]:
        assert (
            client.patch("/api/v1/me", json={"email": value}, headers=WRITE).status_code
            == 200
        )
    assert (
        client.post(
            "/api/v1/auth/password/reset", json={**NEW, "token": token}
        ).status_code
        == 400
    )
    assert client.post("/api/v1/me/password/send-otp", headers=WRITE).status_code == 400


def test_concurrent_social_unlink_keeps_a_login_method(auth_client: TestClient) -> None:
    client = auth_client
    _callback(client, "google", _oauth(client, "google", "register"))
    _callback(client, "facebook", _oauth(client, "facebook", "link"))

    def remove(provider: str) -> int:
        with_cookie = TestClient(
            client.app,
            cookies={"veloaxis_session": client.cookies.get("veloaxis_session")},
        )
        return with_cookie.delete(
            "/api/v1/me/social/" + provider, headers=WRITE
        ).status_code

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(remove, ["google", "facebook"])) == [200, 400]
    assert len(client.get("/api/v1/me").json()["linked_providers"]) == 1
