"""Mission 05 publication, media lifecycle and audit against isolated ERD v7."""

from __future__ import annotations

import struct
import zlib
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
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
        self.failed_keys: set[str] = set()

    def upload(self, key: str, data: bytes, content_type: str) -> ObjectRef:
        if self.fail_upload:
            raise StorageUnavailable("Upload interrupted")
        assert content_type == "image/png"
        self.objects[key] = data
        return ObjectRef(self.bucket, key, "42")

    def delete(self, reference: ObjectRef) -> None:
        self.deletions.append(reference)
        if self.fail_delete or reference.key in self.failed_keys:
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


def _upload(client, purpose, *, target=None, data=None, mime="image/png", headers=None):
    return client.post(
        "/api/v1/media",
        data={"purpose": purpose, "target_id": target or ""},
        files={"file": ("fixture.png", _png() if data is None else data, mime)},
        headers=headers,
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


@pytest.mark.parametrize(
    ("origin", "sessions", "expected"),
    [
        ("http://localhost:5173", "customer", "customer"),
        ("http://localhost:5180", "internal", "internal"),
        ("http://localhost:5173", "both", "customer"),
        ("http://localhost:5180", "both", "internal"),
        ("http://localhost:5173", "internal", 401),
        ("http://localhost:5180", "customer", 401),
        (None, "both", 403),
        ("https://untrusted.example.test", "both", 403),
    ],
)
def test_avatar_owner_follows_validated_app_origin(api, origin, sessions, expected):
    client, engine, storage, _, signer, first, _, admin_id, customer_id = api
    if sessions in {"both", "customer"}:
        client.cookies.set("veloaxis_session", first)
    if sessions in {"both", "internal"}:
        client.cookies.set("veloaxis_internal_session", signer)
    result = _upload(client, "AVATAR", headers={"Origin": origin} if origin else None)
    if isinstance(expected, int):
        assert result.status_code == expected, result.text
        assert not storage.objects
        return
    assert result.status_code == 201, result.text
    with Session(engine) as db:
        asset = db.get(MediaAsset, UUID(result.json()["id"]))
        assert (asset.customer_id, asset.internal_account_id) == (
            (customer_id, None) if expected == "customer" else (None, admin_id)
        )


def test_brand_logo_upload_before_create_and_failed_claim(api):
    client, engine, storage, tag, signer, *_ = api
    client.cookies.set("veloaxis_internal_session", signer)
    assert _upload(client, "BRAND", target="missing").status_code == 422
    logo = _upload(client, "BRAND")
    assert logo.status_code == 201, logo.text
    asset_id = UUID(logo.json()["id"])
    assert logo.json()["target_id"] is None
    brand_name = f"Brand {tag}"
    assert client.post(ADMIN + "/brands", json={"name": brand_name}).status_code == 422
    created = client.post(
        ADMIN + "/brands", json={"name": brand_name, "logo_asset_id": str(asset_id)}
    )
    assert created.status_code == 201, created.text
    brand_id = created.json()["id"]
    with Session(engine) as db:
        assert db.get(MediaAsset, asset_id).target_id == brand_id

    wrong = client.post(
        ADMIN + "/brands",
        json={"name": f"Other {tag}", "logo_asset_id": str(asset_id)},
    )
    assert wrong.status_code == 422, wrong.text
    orphan = _upload(client, "BRAND")
    assert orphan.status_code == 201, orphan.text
    orphan_id = UUID(orphan.json()["id"])
    duplicate = client.post(
        ADMIN + "/brands", json={"name": brand_name, "logo_asset_id": str(orphan_id)}
    )
    assert duplicate.status_code == 409, duplicate.text
    with Session(engine) as db, db.begin():
        asset = db.get(MediaAsset, orphan_id)
        assert (asset.target_id, asset.status) == (None, "READY")
        asset.updated_at -= timedelta(days=2)
    cleanup_pending(lambda: Session(engine), storage)
    with Session(engine) as db:
        assert db.get(MediaAsset, orphan_id).status == "DELETED"
        assert db.get(MediaAsset, asset_id).status == "READY"


@pytest.mark.parametrize(("count", "has_failure"), [(26, False), (50, True)])
def test_replacing_gallery_cleans_every_detached_asset(api, count, has_failure):
    client, engine, storage, tag, signer, *_ = api
    client.cookies.set("veloaxis_internal_session", signer)
    product = _product(client, f"Gallery {tag}", "BIKE")
    uploads = [_upload(client, "PRODUCT", target=product["id"]) for _ in range(count)]
    assert all(upload.status_code == 201 for upload in uploads)
    assets = [UUID(upload.json()["id"]) for upload in uploads]
    attached = _attach(client, product, assets)
    assert attached.status_code == 200, attached.text
    with Session(engine) as db:
        if has_failure:
            storage.failed_keys.add(db.get(MediaAsset, assets[0]).object_key)
    detached = _attach(client, attached.json(), [])
    assert detached.status_code == 200, detached.text
    assert len(storage.deletions) == count
    with Session(engine) as db:
        statuses = [db.get(MediaAsset, asset_id).status for asset_id in assets]
    assert statuses == ["DELETE_PENDING" if has_failure else "DELETED"] + [
        "DELETED"
    ] * (count - 1)
    if has_failure:
        storage.failed_keys.clear()
        cleanup_pending(lambda: Session(engine), storage, assets)
    assert not storage.objects


def test_gallery_order_defaults_and_explicit_duplicates(api):
    client, _, _, tag, signer, *_ = api
    client.cookies.set("veloaxis_internal_session", signer)
    product = _product(client, f"Order gallery {tag}", "BIKE")
    path = f"{ADMIN}/products/{product['id']}/images"
    ids = [
        _upload(client, "PRODUCT", target=product["id"]).json()["id"] for _ in range(3)
    ]
    added = client.put(
        path,
        json={
            "version": product["version"],
            "images": [
                {"asset_id": ids[0]},
                {"asset_id": ids[1]},
                {"asset_id": ids[2], "sort_order": 1},
            ],
        },
    )
    assert added.status_code == 200, added.text
    product = added.json()
    assert [
        (image["asset_id"], image["sort_order"]) for image in product["images"]
    ] == list(zip((ids[0], ids[2], ids[1]), (0, 1, 2), strict=True))
    failed = client.put(
        path,
        json={
            "version": product["version"],
            "images": [{"asset_id": asset, "sort_order": 7} for asset in ids[:2]],
        },
    )
    assert failed.status_code == 422
    assert failed.json()["details"][0]["loc"] == ["body", "images", 1, "sort_order"]
    saved = client.get(path.removesuffix("/images")).json()
    assert saved["images"] == product["images"]
    assert saved["version"] == product["version"]


def test_sku_fallback_excludes_other_variants_primary_image(api):
    client, engine, _, tag, signer, *_ = api
    client.cookies.set("veloaxis_internal_session", signer)
    category = _category(client, f"Bike {tag}", "BIKE")
    created = client.post(
        ADMIN + "/products",
        json={
            "name": f"Paint {tag}",
            "kind": "BIKE",
            "description": "Paint colors",
            "category_id": category["id"],
        },
    )
    assert created.status_code == 201, created.text
    product = created.json()
    path = f"{ADMIN}/products/{product['id']}"
    variants = [
        client.post(
            path + "/variants",
            json={
                "sku": f"{color}-{tag}",
                "color": color,
                "list_price": 100000,
            },
        )
        for color in ("red", "blue")
    ]
    assert all(variant.status_code == 201 for variant in variants)
    red, blue = [variant.json()["id"] for variant in variants]
    red_image, shared = [
        _upload(client, "PRODUCT", target=product["id"]).json()["id"] for _ in range(2)
    ]
    red_link = {"asset_id": red_image, "variant_id": red, "is_primary": True}
    attached = client.put(
        path + "/images",
        json={
            "version": product["version"],
            "images": [red_link, {"asset_id": shared}],
        },
    )
    assert attached.status_code == 200, attached.text
    published = client.post(
        path + "/publish", json={"version": attached.json()["version"]}
    )
    assert published.status_code == 200, published.text

    for expected_image in (shared, None):
        if expected_image is None:
            changed = client.put(
                path + "/images",
                json={
                    "version": published.json()["version"],
                    "images": [red_link],
                },
            )
            assert changed.status_code == 200, changed.text
        expected_url = (
            f"/api/v1/media/{expected_image}/url?redirect=true"
            if expected_image
            else ""
        )
        listing = client.get(
            "/api/v1/products", params={"q": tag, "color": "blue"}
        ).json()["items"][0]
        detail = client.get(f"/api/v1/products/{product['slug']}").json()
        assert listing["primary_image"] == expected_url
        assert listing["variants"][0]["image"] == expected_url
        details_by_id = {
            variant["id"]: variant["image"] for variant in detail["variants"]
        }
        assert details_by_id == {
            red: f"/api/v1/media/{red_image}/url?redirect=true",
            blue: expected_url,
        }
        with Session(engine) as db:
            resolved = get_public_skus(db, [red, blue])
            assert resolved[red].image_asset_id == UUID(red_image)
            assert resolved[blue].image_asset_id == (
                UUID(expected_image) if expected_image else None
            )


@pytest.mark.parametrize("purpose", ["BRAND", "CATEGORY"])
def test_taxonomy_cleanup_after_commit_keeps_shared_and_retries(
    api, purpose, monkeypatch
):
    client, engine, storage, tag, signer, *_ = api
    client.cookies.set("veloaxis_internal_session", signer)
    table, field = (
        ("brands", "logo_asset_id") if purpose == "BRAND" else ("categories", "cover")
    )
    base = f"{ADMIN}/{table}"
    if purpose == "BRAND":
        original = _upload(client, purpose).json()["id"]
        first = client.post(base, json={"name": f"First {tag}", field: original}).json()
        other_logo = _upload(client, purpose).json()["id"]
        second = client.post(
            base, json={"name": f"Other {tag}", field: other_logo}
        ).json()
        # Existing shared logo references must survive a replacement.
        with Session(engine) as db, db.begin():
            db.execute(
                text("UPDATE brands SET logo_asset_id=:asset WHERE id=:id"),
                {
                    "asset": original,
                    "id": second["id"],
                },
            )
        candidate = _upload(client, purpose, target=first["id"]).json()["id"]
        next_second = _upload(client, purpose, target=second["id"]).json()["id"]
    else:
        first = _category(client, f"First {tag}", "BIKE")
        second = _category(client, f"Other {tag}", "BIKE")
        original = _upload(client, purpose, target=first["id"]).json()["id"]
        first = client.patch(
            f"{base}/{first['id']}", json={"version": first["version"], field: original}
        ).json()
        second = client.patch(
            f"{base}/{second['id']}",
            json={"version": second["version"], field: original},
        ).json()
        candidate = _upload(client, purpose, target=first["id"]).json()["id"]
        next_second = None

    if purpose == "BRAND":
        wrong = client.patch(
            f"{base}/{second['id']}",
            json={"version": second["version"], field: candidate},
        )
        assert wrong.status_code == 422, wrong.text
    failed = client.patch(
        f"{base}/{first['id']}",
        json={
            "version": first["version"],
            "slug": second["slug"],
            field: candidate,
        },
    )
    assert failed.status_code == 409, failed.text
    assert not storage.deletions
    with Session(engine) as db:
        assert db.get(MediaAsset, UUID(original)).status == "READY"
    updated = client.patch(
        f"{base}/{first['id']}", json={"version": first["version"], field: candidate}
    )
    assert updated.status_code == 200, updated.text
    assert not storage.deletions

    def fail_audit(*args, **kwargs):
        raise HTTPException(503, "fixture audit write failed")

    second_path = f"{base}/{second['id']}"
    replacement = {"version": second["version"], field: next_second}
    with monkeypatch.context() as patch:
        patch.setattr("app.modules.catalog.service.record_audit", fail_audit)
        failed = client.patch(second_path, json=replacement)
    assert failed.status_code == 503, failed.text
    assert not storage.deletions
    with Session(engine) as db:
        assert db.get(MediaAsset, UUID(original)).status == "READY"

    storage.fail_delete = True
    updated = client.patch(second_path, json=replacement)
    assert updated.status_code == 200, updated.text
    assert len(storage.deletions) == 1
    with Session(engine) as db:
        assert db.get(MediaAsset, UUID(original)).status == "DELETE_PENDING"
    storage.fail_delete = False
    cleanup_pending(lambda: Session(engine), storage, [UUID(original)])
    assert len(storage.deletions) == 2
    with Session(engine) as db:
        assert db.get(MediaAsset, UUID(original)).status == "DELETED"
