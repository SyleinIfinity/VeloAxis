"""Mission 05 publication, media lifecycle and audit against isolated ERD v7."""

from __future__ import annotations

import struct
import zlib
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.codes import next_customer_code, next_employee_code
from app.core.config import Settings
from app.core.security import hash_token
from app.db.session import database_engine
from app.integrations.gcs.storage import ObjectRef, StorageUnavailable
from app.main import create_app
from app.modules.auth.models import CustomerSession, InternalSession
from app.modules.catalog.service import get_public_skus
from app.modules.media.cleanup import cleanup_pending
from app.modules.media.models import MediaAsset
from app.modules.orders.models import Order, OrderItem
from app.modules.users.models import Customer, InternalAccount

ADMIN = "/api/v1/admin"
CSRF = {"X-Requested-With": "VeloAxis"}


class FakeStorage:
    bucket = "mission05-test"

    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}
        self.deletions: list[ObjectRef] = []
        self.fail_upload = False
        self.fail_delete = False

    def upload(self, key: str, data: bytes, content_type: str) -> ObjectRef:
        if self.fail_upload:
            raise StorageUnavailable("Upload interrupted")
        assert content_type == "image/png"
        self.objects[key] = data
        return ObjectRef(self.bucket, key, "42")

    def delete(self, reference: ObjectRef) -> None:
        self.deletions.append(reference)
        if self.fail_delete:
            raise StorageUnavailable("Delete interrupted")
        self.objects.pop(reference.key, None)

    def signed_url(self, reference: ObjectRef, *, expires_at: datetime) -> str:
        assert reference.key in self.objects and reference.generation == "42"
        assert expires_at > datetime.now(UTC)
        return "https://media.example.test/" + reference.key


@pytest.fixture
def api(test_database_url: SecretStr):
    engine = database_engine(test_database_url.get_secret_value(), migration=True)
    tag = uuid4().hex[:10]
    expires = datetime.now(UTC) + timedelta(hours=1)
    signer = "mission05-admin-" + tag
    first = "mission05-first-" + tag
    second = "mission05-second-" + tag

    with Session(engine) as db:
        actor = InternalAccount(
            employee_code=next_employee_code(db, "ADMIN"),
            role_code="ADMIN",
            username=signer,
            password_hash="fixture",
            email=f"{signer}@example.test",
            full_name="Admin fixture",
            status="ACTIVE",
            email_verified_at=datetime.now(UTC),
        )
        customers = [
            Customer(
                customer_code=next_customer_code(db),
                username=name,
                email=f"{name}@example.test",
                full_name="Customer fixture",
                status="ACTIVE",
                email_verified_at=datetime.now(UTC),
            )
            for name in (first, second)
        ]
        db.add_all([actor, *customers])
        db.flush()
        db.add(
            InternalSession(
                internal_account_id=actor.id,
                token_hash=hash_token(signer),
                csrf_token_hash="unused",
                expires_at=expires,
            )
        )
        for customer in customers:
            db.add(
                CustomerSession(
                    customer_id=customer.id,
                    token_hash=hash_token(customer.username),
                    csrf_token_hash="unused",
                    expires_at=expires,
                )
            )
        admin_id = actor.id
        customer_id = customers[0].id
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
    app.state.media_storage = storage
    try:
        with TestClient(app, headers=CSRF) as client:
            yield (
                client,
                engine,
                storage,
                tag,
                signer,
                first,
                second,
                admin_id,
                customer_id,
            )
    finally:
        engine.dispose()


def _category(client, name: str, kind: str, parent: str | None = None) -> dict:
    result = client.post(
        ADMIN + "/categories", json={"name": name, "kind": kind, "parent_id": parent}
    )
    assert result.status_code == 201, result.text
    return result.json()


def _product(client, name: str, kind: str, category: str | None = None) -> dict:
    result = client.post(
        ADMIN + "/products", json={"name": name, "kind": kind, "category_id": category}
    )
    assert result.status_code == 201, result.text
    return result.json()


def _attach(client, product, assets: list[UUID | str]):
    return client.put(
        f"{ADMIN}/products/{product['id']}/images",
        json={
            "version": product["version"],
            "images": [
                {"asset_id": str(asset), "is_primary": index == 0}
                for index, asset in enumerate(assets)
            ],
        },
    )


def _fixture_asset(engine, owner: UUID) -> UUID:
    with Session(engine) as db, db.begin():
        asset = MediaAsset(
            bucket="veloaxis-static",
            object_key=f"public/test/{uuid4()}.png",
            purpose="PRODUCT",
            visibility="PUBLIC_CATALOG",
            status="READY",
            content_type="image/png",
            internal_account_id=owner,
        )
        db.add(asset)
        db.flush()
        return asset.id


def _fields(response) -> set[str]:
    assert response.status_code == 422, response.text
    assert response.json()["code"] == "CATALOG_PUBLICATION_INVALID"
    return {issue["loc"][-1] for issue in response.json()["details"]}


@pytest.mark.parametrize("kind", ["BIKE", "ACCESSORY"])
def test_publication_rules_stock_and_price_audit(api, kind):
    client, engine, _, tag, signer, _, _, admin_id, _ = api
    client.cookies.set("veloaxis_internal_session", signer)
    parent = _category(client, f"Cha {tag}", kind)
    child = _category(client, f"Con {tag}", kind, parent["id"])
    item = _product(client, f"Mau {tag}", kind)
    path = f"{ADMIN}/products/{item['id']}"
    assert _fields(
        client.post(path + "/publish", json={"version": item["version"]})
    ) == {
        "category_id",
        "description",
        "images",
        "variants",
    }

    filled = client.patch(
        path,
        json={
            "version": item["version"],
            "description": "Mẫu thử",
            "category_id": child["id"],
        },
    )
    assert filled.status_code == 200, filled.text
    item = filled.json()
    variant = client.post(
        path + "/variants", json={"sku": "SKU-" + tag, "list_price": 90000}
    ).json()
    with Session(engine) as db, db.begin():
        db.execute(
            text("DELETE FROM inventories WHERE variant_id=:id"), {"id": variant["id"]}
        )
    asset = _fixture_asset(engine, admin_id)
    attached = _attach(client, item, [asset])
    assert attached.status_code == 200, attached.text
    item = attached.json()
    assert _fields(
        client.post(path + "/publish", json={"version": item["version"]})
    ) == {"inventory"}

    with Session(engine) as db, db.begin():
        db.execute(
            text(
                "INSERT INTO inventories(variant_id,on_hand,reserved) VALUES (:id,0,0)"
            ),
            {"id": variant["id"]},
        )
    published = client.post(path + "/publish", json={"version": item["version"]})
    assert published.status_code == 200, published.text
    item = published.json()
    with Session(engine) as db:
        resolved = get_public_skus(db, [variant["id"]])[variant["id"]]
        assert (resolved.available, resolved.image_asset_id) == (0, asset)
    assert client.get(f"/api/v1/products/{item['slug']}").status_code == 200
    assert _fields(
        client.patch(path, json={"version": item["version"], "description": "   "})
    ) == {"description"}
    assert _fields(_attach(client, item, [])) == {"images"}
    variant_path = f"{ADMIN}/variants/{variant['id']}"
    assert _fields(
        client.patch(
            variant_path,
            json={
                "version": variant["version"],
                "status": "HIDDEN",
                "list_price": 99000,
            },
        )
    ) == {"variants"}

    with Session(engine) as db:
        history = text("""SELECT changes, internal_account_id, created_at FROM audit_logs
            WHERE entity_type='PRODUCT_VARIANT' AND entity_id=:id AND action='VARIANT_UPDATED' ORDER BY id""")
        assert db.execute(history, {"id": variant["id"]}).all() == []
    assert client.get(path).json()["version"] == item["version"]
    assert client.get(path).json()["description"] == "Mẫu thử"
    assert client.get(path).json()["images"][0]["asset_id"] == str(asset)

    new = client.patch(
        variant_path, json={"version": variant["version"], "list_price": 100000}
    )
    assert new.status_code == 200, new.text
    same = client.patch(
        variant_path, json={"version": new.json()["version"], "list_price": 100000}
    )
    assert same.status_code == 200
    with Session(engine) as db:
        entries = db.execute(history, {"id": variant["id"]}).mappings().all()
        assert [entry["changes"].get("old_list_price") for entry in entries] == [
            90000,
            None,
        ]
        assert [entry["changes"].get("new_list_price") for entry in entries] == [
            100000,
            None,
        ]
        assert entries[0]["internal_account_id"] == admin_id
        assert entries[0]["created_at"] is not None

    parent_path = f"{ADMIN}/categories/{parent['id']}"
    hidden = client.patch(
        parent_path, json={"version": parent["version"], "is_active": False}
    )
    assert hidden.status_code == 200
    with Session(engine) as db:
        assert get_public_skus(db, [variant["id"]]) == {}
    assert client.get(f"/api/v1/products/{item['slug']}").status_code == 404
    reopened = client.patch(
        parent_path, json={"version": hidden.json()["version"], "is_active": True}
    )
    assert reopened.status_code == 200
    assert client.get(f"/api/v1/products/{item['slug']}").status_code == 200

    second_sku = client.post(
        path + "/variants",
        json={"sku": "SECOND-" + tag, "color": "Blue", "list_price": 100000},
    )
    assert second_sku.status_code == 201, second_sku.text
    exact = _fixture_asset(engine, admin_id)
    changed = client.put(
        path + "/images",
        json={
            "version": item["version"],
            "images": [
                {"asset_id": str(asset), "is_primary": True},
                {
                    "asset_id": str(exact),
                    "variant_id": second_sku.json()["id"],
                    "sort_order": 1,
                },
            ],
        },
    )
    assert changed.status_code == 200, changed.text
    with Session(engine) as db:
        publicly = get_public_skus(
            db, [variant["id"], second_sku.json()["id"]], lock_images=True
        )
        assert publicly[variant["id"]].image_asset_id == asset
        assert publicly[second_sku.json()["id"]].image_asset_id == exact


def _png() -> bytes:
    def chunk(name, content):
        return (
            struct.pack(">I", len(content))
            + name
            + content
            + struct.pack(">I", zlib.crc32(name + content))
        )

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(b"\x00\x00\x00\x00\xff"))
        + chunk(b"IEND", b"")
    )


def _upload(client, purpose, *, target=None, data=None, mime="image/png"):
    return client.post(
        "/api/v1/media",
        data={"purpose": purpose, "target_id": target or ""},
        files={"file": ("fixture.png", _png() if data is None else data, mime)},
    )


def test_upload_owner_decode_and_provider_failure(api, monkeypatch):
    client, engine, storage, tag, signer, first, second, *_ = api
    assert _upload(client, "AVATAR").status_code == 401
    client.cookies.set("veloaxis_session", first)
    assert _upload(client, "PRODUCT").status_code == 401
    assert _upload(client, "AVATAR", data=b"<svg></svg>").status_code == 422
    assert _upload(client, "AVATAR", data=_png()[:40]).status_code == 422
    assert (
        _upload(client, "AVATAR", data=b"x" * (5 * 1024 * 1024 + 1)).status_code == 422
    )
    assert not storage.objects

    uploaded = _upload(client, "AVATAR", mime="image/jpeg")
    assert uploaded.status_code == 201, uploaded.text
    asset = uploaded.json()
    assert (asset["content_type"], asset["width"], asset["height"]) == (
        "image/png",
        1,
        1,
    )
    path = f"/api/v1/media/{asset['id']}/url"
    assert client.get(path).status_code == 200
    client.cookies.set("veloaxis_session", second)
    assert client.get(path).status_code == 404
    client.cookies.clear()
    assert client.get(path).status_code == 404

    client.cookies.set("veloaxis_internal_session", signer)
    product = _product(client, f"Anh {tag}", "BIKE")
    storage.fail_upload = True
    assert _upload(client, "PRODUCT", target=product["id"]).status_code == 503
    with Session(engine) as db:
        assert (
            db.scalar(
                text("SELECT status FROM media_assets WHERE target_id=:id"),
                {"id": product["id"]},
            )
            == "PENDING"
        )
    storage.fail_upload = False

    def database_error(*args, **kwargs):
        raise SQLAlchemyError("fixture DB write failed")

    monkeypatch.setattr("app.modules.media.router.finish_upload", database_error)
    assert _upload(client, "PRODUCT", target=product["id"]).status_code == 503
    assert len(storage.objects) == 1  # only the previous avatar remains
    assert len(storage.deletions) == 1 and storage.deletions[0].generation == "42"


def test_shared_object_and_cleanup_retry(api):
    client, engine, storage, tag, signer, _, _, admin_id, _ = api
    client.cookies.set("veloaxis_internal_session", signer)
    left = _product(client, f"Left {tag}", "BIKE")
    right = _product(client, f"Right {tag}", "BIKE")
    with Session(engine) as db, db.begin():
        shared = MediaAsset(
            bucket=storage.bucket,
            object_key=f"products/{left['id']}/{tag}.png",
            generation="42",
            purpose="PRODUCT",
            visibility="PUBLIC_CATALOG",
            status="READY",
            content_type="image/png",
            internal_account_id=admin_id,
        )
        db.add(shared)
        db.flush()
        asset_id = shared.id
        storage.objects[shared.object_key] = _png()

    left_attached = _attach(client, left, [asset_id])
    right_attached = _attach(client, right, [asset_id])
    assert left_attached.status_code == right_attached.status_code == 200
    assert _attach(client, left_attached.json(), []).status_code == 200
    assert not storage.deletions
    storage.fail_delete = True
    assert _attach(client, right_attached.json(), []).status_code == 200
    with Session(engine) as db:
        assert db.get(MediaAsset, asset_id).status == "DELETE_PENDING"
    assert len(storage.deletions) == 1
    storage.fail_delete = False
    cleanup_pending(lambda: Session(engine), storage)
    with Session(engine) as db:
        assert db.get(MediaAsset, asset_id).status == "DELETED"
    assert not storage.objects
    assert len(storage.deletions) == 2 and storage.deletions[1].generation == "42"


def test_order_snapshot_keeps_detached_image_for_its_owner(api):
    client, engine, storage, tag, signer, first, second, _, customer_id = api
    client.cookies.set("veloaxis_internal_session", signer)
    item = _product(client, f"Order {tag}", "BIKE")
    sku = client.post(
        f"{ADMIN}/products/{item['id']}/variants",
        json={"sku": "OLD-" + tag, "list_price": 100000},
    ).json()
    upload = _upload(client, "PRODUCT", target=item["id"])
    assert upload.status_code == 201, upload.text
    asset_id = UUID(upload.json()["id"])
    attached = _attach(client, item, [asset_id])
    assert attached.status_code == 200, attached.text

    with Session(engine) as db, db.begin():
        order = Order(
            id=uuid4(),
            customer_id=customer_id,
            status="CONFIRMED",
            customer_name="Test media buyer",
            customer_email="buyer@example.test",
            customer_phone="0900000000",
            shipping_address={},
            payment_method="COD",
            subtotal_amount=100000,
            total_amount=100000,
            idempotency_key="mission05-" + tag,
            request_hash=tag,
            payment_deadline=datetime.now(UTC) + timedelta(days=1),
        )
        db.add(order)
        db.flush()
        db.add(
            OrderItem(
                order_id=order.id,
                variant_id=sku["id"],
                sku=sku["sku"],
                product_name=item["name"],
                image_asset_id=asset_id,
                variant_snapshot={},
                unit_price=100000,
                quantity=1,
            )
        )

    assert _attach(client, attached.json(), []).status_code == 200
    assert not storage.deletions
    client.cookies.clear()
    path = f"/api/v1/media/{asset_id}/url"
    assert client.get(path).status_code == 404
    client.cookies.set("veloaxis_session", second)
    assert client.get(path).status_code == 404
    client.cookies.set("veloaxis_session", first)
    assert client.get(path).status_code == 200


def test_cleanup_recovers_old_uploads_without_removing_linked_images(api):
    client, engine, storage, tag, signer, _, _, _, _ = api
    client.cookies.set("veloaxis_internal_session", signer)
    item = _product(client, f"Cleanup {tag}", "BIKE")
    uploads = [_upload(client, "PRODUCT", target=item["id"]) for _ in range(4)]
    assert all(upload.status_code == 201 for upload in uploads)
    attached, old_ready, old_pending, recent = [
        UUID(upload.json()["id"]) for upload in uploads
    ]
    assert _attach(client, item, [attached]).status_code == 200
    with Session(engine) as db, db.begin():
        for asset_id in (attached, old_ready, old_pending):
            db.get(MediaAsset, asset_id).updated_at -= timedelta(days=2)
        pending = db.get(MediaAsset, old_pending)
        pending.status = "PENDING"
        pending.generation = None

    cleanup_pending(lambda: Session(engine), storage, limit=2)
    with Session(engine) as db:
        assert db.get(MediaAsset, attached).status == "READY"
        assert db.get(MediaAsset, recent).status == "READY"
        assert db.get(MediaAsset, old_ready).status == "DELETED"
        assert db.get(MediaAsset, old_pending).status == "DELETED"
    assert {reference.generation for reference in storage.deletions} == {"42", None}
