from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import text
from sqlalchemy.engine import make_url

from app.core.config import Settings
from app.core.security import hash_token
from app.db.session import database_engine
from app.main import create_app

ADMIN = "/api/v1/admin"
PUBLIC = "/api/v1"


@pytest.fixture
def catalog(test_database_url: SecretStr):
    dsn = test_database_url.get_secret_value()
    url = make_url(dsn)
    assert url.host in {"127.0.0.1", "localhost"} and (url.database or "").endswith(
        "_test"
    )
    engine = database_engine(dsn, migration=True)
    try:
        with engine.begin() as connection:
            if not connection.scalar(text("SELECT to_regclass('public.categories')")):
                path = (
                    Path(__file__).resolve().parents[3]
                    / "infrastructure/postgres/Createdb.sql"
                )
                with connection.connection.driver_connection.cursor() as cursor:
                    cursor.execute(path.read_text(encoding="utf8"))
            users = []
            for admin in (False, True):
                token = uuid4().hex
                owner = connection.scalar(
                    text(
                        "INSERT INTO users(username,admin) VALUES (:username,:admin) RETURNING id"
                    ),
                    {"username": token, "admin": admin},
                )
                connection.execute(
                    text(
                        "INSERT INTO auth_sessions(token,owner) VALUES (:token,:owner)"
                    ),
                    {"token": hash_token(token), "owner": owner},
                )
                users.append((token, owner))
        settings = Settings(
            _env_file=None,
            app_env="test",
            database_url=test_database_url,
            gcs_bucket="",
        )
        with TestClient(create_app(settings)) as client:
            yield client, engine, users
    finally:
        engine.dispose()


@pytest.mark.parametrize("kind", ["BIKE", "ACCESSORY"])
def test_catalog_lifecycle(catalog, kind):
    client, engine, users = catalog
    assert client.get(ADMIN + "/products").status_code == 401
    client.cookies.set("veloaxis_session", users[0][0])
    assert client.get(ADMIN + "/products").status_code == 403
    client.cookies.set("veloaxis_session", users[1][0])
    slug = "mission04-" + uuid4().hex[:12]
    taxonomy = {"name": slug, "slug": slug, "kind": kind}
    assert client.post(ADMIN + "/categories", json=taxonomy).status_code == 403
    client.headers["X-Requested-With"] = "VeloAxis"
    assert (
        client.post(
            ADMIN + "/categories",
            json=taxonomy,
            headers={"Origin": "https://other.example.test"},
        ).status_code
        == 403
    )
    category = client.post(ADMIN + "/categories", json=taxonomy)
    assert category.status_code == 201, category.text
    category_id = category.json()["id"]
    assert client.post(ADMIN + "/categories", json=taxonomy).status_code == 409
    assert (
        client.patch(
            ADMIN + "/categories/" + category_id,
            json={"version": 1, "parent_id": category_id},
        ).status_code
        == 422
    )
    brand = client.post(ADMIN + "/brands", json={"name": slug, "slug": slug})
    assert brand.status_code == 201, brand.text
    brand_id = brand.json()["id"]
    assert (
        client.patch(
            ADMIN + "/brands/" + brand_id, json={"version": 1, "country": "VN"}
        ).status_code
        == 200
    )
    assert any(
        brand["id"] == brand_id and brand["country"] == "VN"
        for brand in client.get(PUBLIC + "/brands").json()
    )
    created = client.post(
        ADMIN + "/products",
        json=taxonomy | {"category_id": category_id, "brand_id": brand_id},
    )
    assert created.status_code == 201, created.text
    product_id = created.json()["id"]
    path = ADMIN + "/products/" + product_id
    detail = PUBLIC + "/products/" + slug
    assert client.get(detail).status_code == 404
    assert client.post(path + "/publish", json={"version": 1}).status_code == 422
    sku = {
        "sku": slug.upper() + "-M",
        "color": "Xanh",
        "size": "M",
        "list_price": 100000,
    }
    added = client.post(path + "/variants", json=sku)
    assert added.status_code == 201, added.text
    variant_id = added.json()["id"]
    if kind == "BIKE":
        assert (
            client.post(
                path + "/variants",
                json=sku | {"sku": slug + "-l", "size": "L", "list_price": 180000},
            ).status_code
            == 201
        )
    assert client.post(path + "/variants", json=sku).status_code == 409
    assert (
        client.patch(
            ADMIN + "/variants/" + variant_id, json={"version": 1, "sale_price": 50}
        ).status_code
        == 422
    )
    stock = ADMIN + "/variants/" + variant_id + "/stock-adjustments"
    adjustment = {
        "idempotency_key": "delivery",
        "delta_on_hand": 3,
        "reason": "Nhập hàng fixture",
    }
    with ThreadPoolExecutor(max_workers=2) as workers:
        responses = list(
            workers.map(lambda _: client.post(stock, json=adjustment), range(2))
        )
    assert all(response.status_code == 200 for response in responses), [
        response.text for response in responses
    ]
    assert responses[0].json() == responses[1].json()
    assert responses[0].json()["on_hand"] == 3
    assert client.post(stock, json=adjustment | {"delta_on_hand": 4}).status_code == 409

    with engine.begin() as connection:
        asset = connection.scalar(
            text("""INSERT INTO media_assets(bucket,object_key)
            VALUES ('catalog-fixture',:key) RETURNING id"""),
            {"key": slug + ".webp"},
        )
        order_id = connection.scalar(
            text("""INSERT INTO orders(owner,recipient,address,phone,total,subtotal_amount,request_id)
            VALUES (:owner,'Test','Test','0900000000',200000,200000,:request) RETURNING id"""),
            {"owner": users[0][1], "request": uuid4()},
        )
        connection.execute(
            text("""INSERT INTO order_items(order_id,sku,price,qty,name,color,size,image,product)
            VALUES (:order,:sku,100000,2,'Xe test','Xanh','M','',:product)"""),
            {"order": order_id, "sku": variant_id, "product": product_id},
        )
        connection.execute(
            text(
                "INSERT INTO inventory_reservations(order_id,sku) VALUES (:order,:sku)"
            ),
            {"order": order_id, "sku": variant_id},
        )
        assert (
            connection.scalar(
                text("SELECT count(*) FROM stock_movements WHERE sku=:sku"),
                {"sku": variant_id},
            )
            == 1
        )

    assert (
        client.post(
            stock, json=adjustment | {"idempotency_key": "low", "delta_on_hand": -2}
        ).status_code
        == 409
    )
    image = {"asset_id": str(asset), "variant_id": variant_id, "is_primary": True}
    image_url = f"{PUBLIC}/media/{asset}/url"
    assert (
        client.put(path + "/images", json={"version": 1, "images": [image]}).status_code
        == 200
    )
    invalid = image | {"asset_id": str(uuid4()), "is_primary": False}
    assert (
        client.put(
            path + "/images", json={"version": 2, "images": [image, invalid]}
        ).status_code
        == 422
    )
    assert len(client.get(path).json()["images"]) == 1
    assert client.get(image_url).status_code == 404

    published = client.post(path + "/publish", json={"version": 2})
    assert published.status_code == 200, published.text
    assert published.json()["available"] == 1
    stale = client.post(path + "/hide", json={"version": 2})
    assert stale.status_code == 409 and stale.json()["code"] == "VERSION_CONFLICT"
    shown = client.get(detail)
    assert shown.status_code == 200, shown.text
    assert shown.json()["images"][0]["url"].startswith(image_url)
    assert "on_hand" not in shown.text and "reserved" not in shown.text
    assert client.get(image_url).status_code == 503
    params = {
        "q": sku["sku"].lower(),
        "kind": kind,
        "in_stock": True,
        "color": "xanh",
        "price_max": 100000,
    }
    listing = client.get(PUBLIC + "/products", params=params)
    assert listing.status_code == 200, listing.text
    assert listing.json()["total"] == 1 and listing.json()["items"][0][
        "matched_variant_ids"
    ] == [variant_id]
    assert (
        client.get(PUBLIC + "/products", params=params | {"size": "L"}).json()["total"]
        == 0
    )
    assert (
        client.get(PUBLIC + "/products", params=params | {"has_voucher": True}).json()[
            "total"
        ]
        == 0
    )
    assert (
        client.get(PUBLIC + "/products", params={"page_size": 101}).status_code == 422
    )
    assert (
        client.get(PUBLIC + "/variants", params={"variant_id": variant_id}).json()[0][
            "id"
        ]
        == product_id
    )
    assert client.post(path + "/hide", json={"version": 3}).status_code == 200
    assert (
        client.get(detail).status_code == 404
        and client.get(image_url).status_code == 404
    )
    assert (
        client.get(PUBLIC + "/variants", params={"variant_id": variant_id}).json() == []
    )
    assert client.post(path + "/discontinue", json={"version": 4}).status_code == 200
    assert client.delete(ADMIN + "/variants/" + variant_id).status_code == 405
    with engine.begin() as connection:
        assert (
            connection.scalar(
                text("SELECT product FROM order_items WHERE order_id=:id"),
                {"id": order_id},
            )
            == product_id
        )
