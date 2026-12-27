from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import text
from sqlalchemy.engine import make_url

from app.core.config import Settings
from app.db.session import database_engine
from app.integrations.locations import Province, Ward, get_locations
from app.main import create_app

WRITE = {"X-Requested-With": "VeloAxis"}
DIRECTORY = [
    Province(
        code="01",
        name="Thành phố Hà Nội",
        wards=[Ward(code="00004", name="Phường Ba Đình")],
    ),
    Province(
        code="48",
        name="Thành phố Đà Nẵng",
        wards=[Ward(code="20194", name="Phường Hải Châu")],
    ),
]
ADDRESS = {
    "address_line": "54 Nguyễn Chí Thanh",
    "province_code": "01",
    "ward_code": "00004",
}


@pytest.fixture
def account_env(test_database_url: SecretStr, mailbox: dict):
    dsn = test_database_url.get_secret_value()
    url = make_url(dsn)
    # Never truncate the shared dev/demo database, even if incorrectly configured.
    assert url.host in {"127.0.0.1", "localhost"} and (url.database or "").endswith(
        "_test"
    )
    engine = database_engine(dsn, migration=True)
    with engine.begin() as conn:
        exists = conn.execute(text("SELECT to_regclass('public.users')")).scalar()
        if not exists:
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
            text("INSERT INTO categories(id,name,slug) VALUES ('bike','Xe đạp','bike')")
        )
        conn.execute(
            text(
                "INSERT INTO products(id,name,category,description,specs,slug,status) VALUES ('test-bike','Xe đạp Đường Phố','bike','Mẫu kiểm thử','{}','test-bike','ACTIVE')"
            )
        )
        conn.execute(
            text(
                "INSERT INTO product_variants(id,product,color,size,image,price,original,sku,option_key,list_price) VALUES ('test-sku','test-bike','Đen','M','/images/test.webp',100000,120000,'test-sku','option',120000)"
            )
        )
        conn.execute(text("INSERT INTO inventories(id,stock) VALUES ('test-sku',2)"))
    app = create_app(
        Settings(
            _env_file=None,
            app_env="test",
            database_url=test_database_url,
            google_oauth_client_file="",
            gcs_credentials_path="",
        )
    )
    app.dependency_overrides[get_locations] = lambda: DIRECTORY
    with TestClient(app, headers=WRITE) as client:

        def register(target: TestClient, name: str) -> str:
            email = f"{name}@example.test"
            assert (
                target.post(
                    "/api/v1/auth/register/send-otp", json={"email": email}
                ).status_code
                == 200
            )
            response = target.post(
                "/api/v1/auth/register",
                json={
                    "username": name,
                    "otp_code": mailbox[email]["otp_code"],
                    "confirm_password": "StrongPassword123!",
                    "email": f"{name}@example.test",
                    "password": "StrongPassword123!",
                },
            )
            assert response.status_code == 201, response.text
            return response.json()["id"]

        owner = register(client, "account03")
        other = TestClient(app, headers=WRITE)
        other_owner = register(other, "other03")
        yield client, other, engine, owner, other_owner, app
        other.close()
    with engine.begin() as conn:
        conn.execute(
            text(
                "TRUNCATE users, products, categories, brands RESTART IDENTITY CASCADE"
            )
        )
    engine.dispose()


def seed_order(
    engine,
    owner: str,
    state: str = "pending",
    method: str = "stripe",
    payment: str | None = None,
    session: str | None = None,
) -> str:
    order_id = str(uuid4())
    with engine.begin() as conn:
        conn.execute(
            text("""INSERT INTO orders(id,owner,state,recipient,address,phone,total,subtotal_amount,request_id,payment_method,stripe_mode,expires)
          VALUES (:id,:owner,:state,'Khách Kiểm Thử','54 Nguyễn Chí Thanh, Hải Châu, Đà Nẵng','0901234567',200000,200000,:request,:method,:mode,
          CASE WHEN :method='cod' THEN NULL ELSE now()+interval '35 minutes' END)"""),
            {
                "id": order_id,
                "owner": owner,
                "state": state,
                "request": str(uuid4()),
                "method": method,
                "mode": None if method == "cod" else "mock",
            },
        )
        conn.execute(
            text(
                "INSERT INTO order_items(order_id,sku,price,qty,name,color,size,image,product) VALUES (:id,'test-sku',100000,2,'Xe đạp Đường Phố','Đen','M','/images/test.webp','test-bike')"
            ),
            {"id": order_id},
        )
        conn.execute(
            text(
                "INSERT INTO order_status_history(order_id,state) VALUES (:id,:state)"
            ),
            {"id": order_id, "state": state},
        )
        conn.execute(
            text(
                "INSERT INTO inventory_reservations(order_id,sku) VALUES (:id,'test-sku')"
            ),
            {"id": order_id},
        )
        if payment:
            conn.execute(
                text(
                    "INSERT INTO payments(order_id,amount,status,session_id) VALUES (:id,200000,:status,:session)"
                ),
                {"id": order_id, "status": payment, "session": session},
            )
    return order_id


def test_addresses_lifecycle_ownership_and_me(account_env):
    client, other, _, _, _, _ = account_env
    assert client.get("/api/v1/me/addresses").json() == []
    first = client.post("/api/v1/me/addresses", json=ADDRESS)
    assert first.status_code == 201, first.text
    a = first.json()
    assert a["is_default"] and a["province_code"] == "01" and a["ward_code"] == "00004"
    b = client.post(
        "/api/v1/me/addresses", json=ADDRESS | {"address_line": "12 Lê Lợi"}
    ).json()
    assert not b["is_default"]
    assert (
        client.post(
            "/api/v1/me/addresses", json=ADDRESS | {"ward_code": "20194"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/me/addresses", json=ADDRESS | {"province_code": "1"}
        ).status_code
        == 422
    )
    assert (
        client.put(
            f"/api/v1/me/addresses/{b['id']}",
            json=ADDRESS | {"address_line": "99 Lê Lợi"},
        ).json()["address_line"]
        == "99 Lê Lợi"
    )
    assert client.put(f"/api/v1/me/addresses/{b['id']}/default").status_code == 200
    assert client.get("/api/v1/me/addresses").json()[0]["id"] == b["id"]
    for action in ("edit", "default", "delete"):
        url = f"/api/v1/me/addresses/{a['id']}"
        response = (
            other.put(url, json=ADDRESS)
            if action == "edit"
            else other.put(url + "/default")
            if action == "default"
            else other.delete(url)
        )
        assert response.status_code == 404
    assert client.get("/api/v1/me").json()["default_address"]["id"] == b["id"]
    assert client.delete(f"/api/v1/me/addresses/{b['id']}").status_code == 204
    assert client.get("/api/v1/me").json()["default_address"]["id"] == a["id"]
    assert client.delete(f"/api/v1/me/addresses/{a['id']}").status_code == 204
    assert client.get("/api/v1/me").json()["default_address"] is None


def test_address_concurrent_first_and_default(account_env):
    client, _, _, _, _, app = account_env
    token = client.cookies.get("veloaxis_session")

    # Independent clients share the running app lifespan, not its cookie jar.
    def create(index: int):
        request_client = TestClient(
            app, headers=WRITE, cookies={"veloaxis_session": token}
        )
        try:
            return request_client.post(
                "/api/v1/me/addresses",
                json=ADDRESS | {"address_line": f"{index + 1} Lê Lợi"},
            )
        finally:
            request_client.close()

    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(create, range(4)))
    assert all(r.status_code == 201 for r in responses)
    ids = [r.json()["id"] for r in responses]

    def change(address_id: str):
        target = TestClient(app, headers=WRITE, cookies={"veloaxis_session": token})
        try:
            return target.put(f"/api/v1/me/addresses/{address_id}/default").status_code
        finally:
            target.close()

    with ThreadPoolExecutor(max_workers=4) as pool:
        assert list(pool.map(change, ids)) == [200] * 4
    rows = client.get("/api/v1/me/addresses").json()
    assert len(rows) == 4 and sum(r["is_default"] for r in rows) == 1


def test_order_filters_search_pagination_and_ownership(account_env):
    client, other, engine, owner, other_owner, _ = account_env
    mine = seed_order(engine, owner)
    seed_order(engine, other_owner)
    states = [
        ("paid", "CONFIRMED"),
        ("shipping", "SHIPPING"),
        ("completed", "COMPLETED"),
        ("cancelled", "CANCELLED"),
        ("expired", "EXPIRED"),
    ]
    for state, _ in states:
        seed_order(engine, owner, state)
    all_orders = client.get("/api/v1/orders").json()
    assert all_orders["total"] == 6
    assert all_orders["items"][0]["status"] == "EXPIRED"
    for _, status in states + [("pending", "PENDING_PAYMENT")]:
        result = client.get("/api/v1/orders", params={"status": status}).json()
        assert result["total"] == (2 if status == "CANCELLED" else 1)
    assert (
        client.get("/api/v1/orders", params={"q": "XE DAP duong pho"}).json()["total"]
        == 6
    )
    assert client.get("/api/v1/orders", params={"q": "%"}).json()["total"] == 0
    number = all_orders["items"][0]["number"]
    assert client.get("/api/v1/orders", params={"q": number}).json()["total"] == 1
    assert len(client.get("/api/v1/orders?page=2&page_size=4").json()["items"]) == 2
    for params in ({"page": 0}, {"page_size": 101}, {"status": "invalid"}):
        assert client.get("/api/v1/orders", params=params).status_code == 422
    detail = client.get(f"/api/v1/orders/{mine}").json()
    assert detail["email"] == ""  # No historical email column in Createdb.sql.
    assert (
        detail["items"][0]["sku"] == "test-sku"
        and detail["history"][0]["status"] == "PENDING_PAYMENT"
    )
    assert other.get(f"/api/v1/orders/{mine}").status_code == 404
    assert other.post(f"/api/v1/orders/{mine}/cancel").status_code == 404


@pytest.mark.parametrize(
    ("state", "method", "payment", "session", "expected"),
    [
        ("pending", "stripe", None, None, 200),
        ("confirmed", "cod", None, None, 200),
        ("shipping", "cod", None, None, 409),
        ("paid", "stripe", "succeeded", "cs_test", 409),
        ("completed", "stripe", None, None, 409),
        ("expired", "stripe", None, None, 409),
        ("pending", "stripe", "creating", None, 409),
        ("pending", "stripe", "pending", "cs_test", 409),
        ("pending", "stripe", "pending", None, 409),
        ("pending", "stripe", "unknown", None, 409),
        ("pending", "stripe", "processing", "cs_test", 409),
        ("pending", "stripe", "review_required", None, 409),
        ("pending", "stripe", "failed", "cs_test", 409),
        ("pending", "stripe", "failed", None, 200),
        ("pending", "stripe", "expired", "cs_closed", 200),
        ("pending", "stripe", "cancelled", "cs_closed", 200),
    ],
)
def test_cancel_state_matrix(account_env, state, method, payment, session, expected):
    client, _, engine, owner, _, _ = account_env
    order_id = seed_order(engine, owner, state, method, payment, session)
    eligibility = client.get(f"/api/v1/orders/{order_id}").json()
    assert eligibility["cancel_eligible"] is (expected == 200)
    if payment == "failed" and session:
        assert eligibility["payment_status"] == "REVIEW_REQUIRED"
        assert not eligibility["checkout_eligible"]
    response = client.post(f"/api/v1/orders/{order_id}/cancel")
    assert response.status_code == expected, response.text
    if expected == 200:
        assert response.json()["status"] == "CANCELLED"
        assert (
            client.post(f"/api/v1/orders/{order_id}/cancel").json() == response.json()
        )
    with engine.connect() as conn:
        reservation = conn.execute(
            text("SELECT state FROM inventory_reservations WHERE order_id=:id"),
            {"id": order_id},
        ).scalar_one()
        count = conn.execute(
            text(
                "SELECT count(*) FROM order_status_history WHERE order_id=:id AND state='cancelled'"
            ),
            {"id": order_id},
        ).scalar_one()
        assert reservation == ("released" if expected == 200 else "held")
        assert count == (1 if expected == 200 else 0)
        assert (
            conn.execute(
                text("SELECT stock FROM inventories WHERE id='test-sku'")
            ).scalar_one()
            == 2
        )


def test_cancel_concurrent_and_sold_stock_guard(account_env):
    client, _, engine, owner, _, app = account_env
    order_id = seed_order(engine, owner)
    token = client.cookies.get("veloaxis_session")

    def cancel(_: int):
        target = TestClient(app, headers=WRITE, cookies={"veloaxis_session": token})
        try:
            return target.post(f"/api/v1/orders/{order_id}/cancel").status_code
        finally:
            target.close()

    with ThreadPoolExecutor(max_workers=4) as pool:
        assert list(pool.map(cancel, range(4))) == [200] * 4
    with engine.begin() as conn:
        assert (
            conn.execute(
                text(
                    "SELECT count(*) FROM order_status_history WHERE order_id=:id AND state='cancelled'"
                ),
                {"id": order_id},
            ).scalar_one()
            == 1
        )
    sold = seed_order(engine, owner, "confirmed", "cod")
    with engine.begin() as conn:
        conn.execute(
            text("UPDATE inventory_reservations SET state='sold' WHERE order_id=:id"),
            {"id": sold},
        )
    assert client.post(f"/api/v1/orders/{sold}/cancel").status_code == 409
    assert not client.get(f"/api/v1/orders/{sold}").json()["cancel_eligible"]


def test_order_snapshots_and_paid_marker_override_closed_attempt(account_env):
    client, _, engine, owner, _, _ = account_env
    order_id = seed_order(engine, owner, payment="expired", session="cs_closed")
    with engine.begin() as conn:
        conn.execute(
            text("UPDATE payments SET paid_at=now() WHERE order_id=:id"),
            {"id": order_id},
        )
        conn.execute(
            text(
                "UPDATE users SET name='Tên mới',phone='0909999999',email='changed@example.test' WHERE id=:id"
            ),
            {"id": owner},
        )
        conn.execute(
            text(
                "UPDATE product_variants SET price=110000,color='Đỏ',image='/changed.png' WHERE id='test-sku'"
            )
        )
    order = client.get(f"/api/v1/orders/{order_id}").json()
    assert order["recipient"] == {"full_name": "Khách Kiểm Thử", "phone": "0901234567"}
    assert order["items"][0]["unit_price"] == 100000
    assert order["items"][0]["color"] == "Đen"
    assert order["items"][0]["image"] == "/images/test.webp"
    assert order["total"] == 200000 and order["email"] == ""
    assert order["payment_status"] == "REVIEW_REQUIRED"
    assert not order["cancel_eligible"] and not order["checkout_eligible"]
    assert client.post(f"/api/v1/orders/{order_id}/cancel").status_code == 409


def test_favorites_idempotency_prices_availability_and_owner(account_env):
    client, other, engine, owner, _, _ = account_env
    url = "/api/v1/me/favorites/test-sku"
    assert client.get("/api/v1/me/favorites").json() == []
    assert client.post(url).status_code == client.post(url).status_code == 204
    rows = client.get("/api/v1/me/favorites").json()
    assert len(rows) == 1 and rows[0]["in_stock"] and rows[0]["unit_price"] == 100000
    assert other.get("/api/v1/me/favorites").json() == []
    assert other.delete(url).status_code == 204
    assert len(client.get("/api/v1/me/favorites").json()) == 1
    order_id = seed_order(engine, owner)
    with engine.begin() as conn:
        conn.execute(
            text("UPDATE product_variants SET price=110000 WHERE id='test-sku'")
        )
    current = client.get("/api/v1/me/favorites").json()[0]
    assert not current["in_stock"] and current["unit_price"] == 110000
    assert "stock" not in current
    client.post(f"/api/v1/orders/{order_id}/cancel")
    assert client.get("/api/v1/me/favorites").json()[0]["in_stock"]
    assert client.delete(url).status_code == client.delete(url).status_code == 204
    assert client.get("/api/v1/me/favorites").json() == []
    assert client.post("/api/v1/me/favorites/missing").status_code == 404


def test_account_auth_and_mutation_csrf(account_env):
    client, _, _, _, _, app = account_env
    guest = TestClient(app, headers=WRITE)
    for path in ("/api/v1/me/addresses", "/api/v1/me/favorites", "/api/v1/orders"):
        assert guest.get(path).status_code == 401
    assert (
        client.post(
            "/api/v1/me/favorites/test-sku", headers={"Origin": "https://evil.example"}
        ).status_code
        == 403
    )
    headers = dict(client.headers)
    client.headers.pop("X-Requested-With")
    assert client.post("/api/v1/me/favorites/test-sku").status_code == 403
    client.headers.update(headers)
    guest.close()
