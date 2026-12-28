"""Verify Mục 6 API permission boundaries, service auth, media privacy, and route matrix."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from app.core import service_auth
from app.core.config import Settings
from app.main import create_app
from app.modules.media.models import MediaAsset
from app.modules.media.router import _resolve_readable_asset
from app.modules.users.models import Customer, InternalAccount


def test_payment_events_requires_verified_oidc_service_account(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    payload = {
        "provider_event_id": "evt_test_1",
        "event_type": "checkout.session.completed",
        "object_id": "cs_test_1",
    }

    # Unconfigured non-test environment fails closed with 503
    with TestClient(
        create_app(
            Settings(
                _env_file=None,
                app_env="dev",
                database_url=None,
                payment_webhook_service_account="",
            )
        )
    ) as client:
        assert (
            client.post("/internal/v1/payment-events", json=payload).status_code == 503
        )

    configured = Settings(
        _env_file=None,
        app_env="test",
        database_url=None,
        payment_webhook_service_account="webhook-sa@project.iam.gserviceaccount.com",
        payment_event_audience="https://veloaxis-api.liems.io.vn",
    )

    with TestClient(create_app(configured)) as client:
        # Missing Bearer token -> 401
        assert (
            client.post("/internal/v1/payment-events", json=payload).status_code == 401
        )

        # Invalid OIDC token -> 401
        monkeypatch.setattr(
            service_auth,
            "verify_google_oidc_token",
            Mock(side_effect=ValueError("invalid signature")),
        )
        assert (
            client.post(
                "/internal/v1/payment-events",
                headers={"Authorization": "Bearer bad-token"},
                json=payload,
            ).status_code
            == 401
        )

        # Valid OIDC token from wrong service account -> 403
        monkeypatch.setattr(
            service_auth,
            "verify_google_oidc_token",
            Mock(
                return_value={
                    "email": "attacker@project.iam.gserviceaccount.com",
                    "email_verified": True,
                }
            ),
        )
        assert (
            client.post(
                "/internal/v1/payment-events",
                headers={"Authorization": "Bearer wrong-sa-token"},
                json=payload,
            ).status_code
            == 403
        )

        # Matching verified service account passes auth dependency (hits DB 503 since database_url=None)
        verify_mock = Mock(
            return_value={
                "email": "webhook-sa@project.iam.gserviceaccount.com",
                "email_verified": True,
            }
        )
        monkeypatch.setattr(service_auth, "verify_google_oidc_token", verify_mock)
        resp = client.post(
            "/internal/v1/payment-events",
            headers={"Authorization": "Bearer good-token"},
            json=payload,
        )
        assert resp.status_code == 503
        verify_mock.assert_called_once_with(
            "good-token", audience="https://veloaxis-api.liems.io.vn"
        )


def test_media_visibility_and_soft_delete_enforcement(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    cust_a_id = uuid4()
    cust_b_id = uuid4()
    staff_id = uuid4()
    admin_id = uuid4()

    cust_a = SimpleNamespace(id=cust_a_id)
    cust_b = SimpleNamespace(id=cust_b_id)
    staff = SimpleNamespace(id=staff_id, role_code="STAFF")
    admin = SimpleNamespace(id=admin_id, role_code="ADMIN")

    def fake_db(asset: MediaAsset | None) -> Mock:
        db = Mock()
        db.get.return_value = asset
        return db

    # A linked public catalog asset is readable by guests.
    monkeypatch.setattr(
        "app.modules.catalog.service.is_public_catalog_image", lambda *_: True
    )
    public_asset = MediaAsset(
        id=uuid4(),
        bucket="veloaxis-static",
        object_key="public/bike.png",
        purpose="PRODUCT",
        visibility="PUBLIC_CATALOG",
        status="READY",
        deleted_at=None,
    )
    assert (
        _resolve_readable_asset(fake_db(public_asset), public_asset.id, None, None)
        is public_asset
    )
    monkeypatch.setattr(
        "app.modules.catalog.service.is_public_catalog_image", lambda *_: False
    )
    with pytest.raises(HTTPException) as unlinked:
        _resolve_readable_asset(fake_db(public_asset), public_asset.id, None, None)
    assert unlinked.value.status_code == 404

    # Soft-deleted public catalog asset returns 404
    deleted_asset = MediaAsset(
        id=uuid4(),
        bucket="veloaxis-static",
        object_key="public/bike.png",
        purpose="PRODUCT",
        visibility="PUBLIC_CATALOG",
        status="READY",
        deleted_at=datetime.now(UTC),
    )
    with pytest.raises(HTTPException) as exc:
        _resolve_readable_asset(fake_db(deleted_asset), deleted_asset.id, None, admin)  # type: ignore[arg-type]
    assert exc.value.status_code == 404

    # Private customer avatar: denied for guest, other customer, and non-owner staff; allowed for owner & admin
    avatar_asset = MediaAsset(
        id=uuid4(),
        bucket="veloaxis-local",
        object_key="local/avatar/a.png",
        purpose="AVATAR",
        visibility="PRIVATE",
        status="READY",
        customer_id=cust_a_id,
        internal_account_id=None,
        deleted_at=None,
    )
    for actor_pair in ((None, None), (cust_b, None), (None, staff)):
        with pytest.raises(HTTPException) as exc:
            _resolve_readable_asset(
                fake_db(avatar_asset),
                avatar_asset.id,
                actor_pair[0],  # type: ignore[arg-type]
                actor_pair[1],  # type: ignore[arg-type]
            )
        assert exc.value.status_code == 404

    assert (
        _resolve_readable_asset(
            fake_db(avatar_asset),
            avatar_asset.id,
            cust_a,  # type: ignore[arg-type]
            None,
        )
        is avatar_asset
    )
    assert (
        _resolve_readable_asset(
            fake_db(avatar_asset),
            avatar_asset.id,
            None,
            admin,  # type: ignore[arg-type]
        )
        is avatar_asset
    )
    _ = (Customer, InternalAccount)


def _iter_api_routes(
    routes: list,
    prefix: str = "",
    parent_include: bool = True,
    parent_deps: tuple = (),
):
    for route in routes:
        if isinstance(route, APIRoute):
            yield (
                prefix + route.path,
                route,
                parent_include and route.include_in_schema,
                list(parent_deps) + list(route.dependant.dependencies),
            )
        elif hasattr(route, "original_router"):
            ic = route.include_context
            yield from _iter_api_routes(
                route.original_router.routes,
                prefix + getattr(ic, "prefix", ""),
                parent_include and getattr(ic, "include_in_schema", True),
                tuple(parent_deps) + tuple(getattr(ic, "dependencies", ()) or ()),
            )


def _dependency_calls(deps):
    for dep in deps:
        yield getattr(dep, "call", getattr(dep, "dependency", None))
        yield from _dependency_calls(getattr(dep, "dependencies", ()))


def test_all_protected_routes_declare_auth_dependencies() -> None:
    app = create_app(Settings(_env_file=None, app_env="test", database_url=None))
    from app.modules.auth.dependencies import (
        get_current_customer,
        get_current_internal,
        require_admin,
        require_staff_or_admin,
    )

    guards = {
        "/api/v1/admin/": require_admin,
        "/api/v1/staff/": require_staff_or_admin,
        "/api/v1/operations/": require_staff_or_admin,
        "/api/v1/internal/me": get_current_internal,
        "/api/v1/me": get_current_customer,
        "/api/v1/orders": get_current_customer,
        "/api/v1/checkout": get_current_customer,
        "/internal/v1/": service_auth.require_payment_webhook_service,
    }
    api_ops: list[tuple[str, str, bool]] = []
    for full_path, route, include, all_deps in _iter_api_routes(app.routes):
        if not full_path.startswith(("/api/v1/", "/internal/v1/")):
            continue
        for method in sorted(route.methods - {"HEAD", "OPTIONS"}):
            api_ops.append((method, full_path, include))
            for prefix, guard in guards.items():
                if full_path == prefix or full_path.startswith(
                    prefix.rstrip("/") + "/"
                ):
                    assert guard in set(_dependency_calls(all_deps)), (
                        method,
                        full_path,
                        guard,
                    )
    assert len(api_ops) == 111
    assert sum(1 for _, _, inc in api_ops if inc) == 109
    assert sum(1 for _, _, inc in api_ops if not inc) == 2

    matrix_path = (
        Path(__file__).resolve().parents[3] / "docs/architecture/api-permissions.md"
    )
    matrix_text = matrix_path.read_text(encoding="utf-8")
    missing = [
        f"{method} {path}"
        for method, path, _ in api_ops
        if f"`{method} {path}`" not in matrix_text
    ]
    assert not missing, f"Routes missing from api-permissions.md: {missing}"


@pytest.mark.parametrize("account_status", ["SUSPENDED", "REVOKED"])
def test_inactive_customer_cannot_use_existing_session(monkeypatch, account_status):
    from app.modules.auth import dependencies as auth

    settings = Settings(_env_file=None, app_env="test")
    request = Mock()
    request.app.state.settings = settings
    request.cookies = {settings.session_cookie_name: "test-session"}
    monkeypatch.setattr(
        auth.auth_repo,
        "get_active_customer_session",
        Mock(return_value=SimpleNamespace(customer_id=uuid4())),
    )
    monkeypatch.setattr(
        auth.user_repo,
        "get_customer_by_id",
        Mock(return_value=SimpleNamespace(status=account_status)),
    )
    with pytest.raises(HTTPException) as denied:
        auth.get_current_customer(request, Mock())
    assert denied.value.status_code == 403
