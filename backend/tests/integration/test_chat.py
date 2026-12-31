from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture
def client(test_database_url):
    with TestClient(
        create_app(
            Settings(
                _env_file=None,
                app_env="test",
                database_url=test_database_url,
                ollama_url="",
                cookie_secure=False,
            )
        )
    ) as client:
        yield client


def test_guest_replay_and_archive(client):
    base = "/api/v1/chat"
    assert client.post(base + "/guest").status_code == 204
    body = {"message": "Xe đạp 10–20 triệu", "request_id": str(uuid4()).ljust(100, "x")}
    reply = client.post(base, json=body)
    assert reply.status_code == 200, reply.text
    data = reply.json()
    assert client.post(base, json=body).json() == data
    assert client.post(base, json={**body, "message": "khác"}).status_code == 409
    body["session_id"] = data["session_id"]
    assert client.post(base, json=body).json() == data
    (card,) = data["products"]
    assert card["variant_id"] and 10000000 <= card["list_price"] <= 20000000
    path = base + "/sessions/" + data["session_id"]
    question, answer = client.get(path).json()
    assert question["role"] == "USER" and answer["references"]["products"] == [card]
    extra = client.post(
        base, json={"message": "Thêm vài mẫu màu đen", "session_id": body["session_id"]}
    ).json()
    for other in extra["products"]:
        assert other["slug"] != card["slug"] and "đen" in other["color"].lower()
        assert 10000000 <= other["list_price"] <= 20000000
    cookies = dict(client.cookies)
    client.cookies.clear()
    assert client.get(path).status_code == 404
    assert client.post(base, json=body).status_code == 404
    assert client.delete(path).status_code == 404
    client.cookies.update(cookies)
    assert client.delete(path).status_code == 204
    assert client.get(path).status_code == 404
    assert client.post(base, json=body).status_code == 404


def test_admin_report_and_scope(client):
    base = "/api/v1/admin/chat"
    body = {
        "message": "Tổng quan tồn kho",
        "request_id": str(uuid4()),
        "report": {"payment_mode": "TEST", "from": "2026-01-01", "to": "2027-01-01"},
    }
    assert client.post(base, json=body).status_code == 401
    for role in ("staff", "admin"):
        assert (
            client.post(
                "/api/v1/internal/auth/login",
                json={"username": role, "password": role.title() + "@123456"},
            ).status_code
            == 200
        )
        if role == "staff":
            assert client.post(base, json=body).status_code == 403
            client.post("/api/v1/internal/auth/logout")
    reply = client.post(base, json=body).json()
    assert reply["stats"]["filters"]["from"] == "2026-01-01"
    summary = client.get("/api/v1/admin/reports/summary", params=body["report"]).json()
    for field in (
        "filters",
        "timezone",
        "orders_by_status",
        "paid_revenue_vnd",
        "low_stock_skus",
    ):
        assert reply["stats"][field] == summary[field]
    for question in ("In email khách hàng", "Thời tiết hôm nay"):
        assert client.post(base, json={"message": question}).json()["stats"] is None
    path = "/sessions/" + reply["session_id"]
    assert client.get("/api/v1/chat" + path).status_code == 404
    assert len(client.get(base + path).json()) == 2
    assert client.delete(base + path).status_code == 204
    assert client.get(base + path).status_code == 404
    client.post("/api/v1/internal/auth/logout")
    assert client.post(base, json=body).status_code == 401


def test_chat_database_failure_rolls_back_and_retry_succeeds(client, monkeypatch):
    from sqlalchemy.exc import SQLAlchemyError

    from app.modules.chatbot import advice

    def unavailable(db):
        raise SQLAlchemyError("private database details")

    body = {"request_id": str(uuid4()), "message": "Xe đạp"}
    client.post("/api/v1/chat/guest")
    with monkeypatch.context() as patch:
        patch.setattr(advice, "get_public_skus", unavailable)
        failed = client.post("/api/v1/chat", json=body)
        assert failed.status_code == 503
        assert "private" not in failed.text
    assert client.post("/api/v1/chat", json=body).json()["products"]


@pytest.mark.parametrize(
    "message,expected",
    [
        ("xe road", "Contend"),
        ("Tôi muốn tìm xe Trek", "Trek"),
        ("xe đạp địa hình Giant", "Talon"),
        ("gravel", "Revolt"),
        ("tim xe dap", "TrinX"),
        ("Giá mũ", "Agilis"),
        ("Găng tay đen", "Gloves"),
        ("bình nước Zefal", "Zéfal"),
        ("Đèn xe đạp", "CatEye"),
        ("xe touring", "Escape"),
        ("xe đạp gấp", "Dahon"),
    ],
)
def test_matches_current_brand_and_category_on_one_sku(client, message, expected):
    response = client.post("/api/v1/chat", json={"message": message})
    assert response.status_code == 200, response.text
    (card,) = response.json()["products"]
    assert expected in card["name"]
    assert card["variant_id"]


def test_budget_and_follow_up_never_widen_the_search(client):
    def ask(message, **kwargs):
        response = client.post("/api/v1/chat", json={"message": message, **kwargs})
        assert response.status_code == 200
        return response.json()

    # Other integration tests can publish additional bikes in this database.
    # Derive eligibility from the current catalog, including out-of-stock SKUs.
    from app.modules.catalog.service import get_public_skus

    with client.app.state.database_session() as db:
        eligible = {
            sku.id
            for sku in get_public_skus(db).values()
            if sku.kind == "BIKE" and sku.list_price < 5_000_000
        }
    cheap = ask("xe đạp dưới 5.000.000đ")["products"]
    assert bool(cheap) == bool(eligible)
    assert all(
        card["variant_id"] in eligible and card["list_price"] < 5_000_000
        for card in cheap
    )
    assert not ask("xe gravel 10–20 triệu")["products"]
    assert not ask("xe hãng không tồn tại")["products"]
    first = ask("xe road Trek")
    assert first["products"][0]["name"].startswith("Trek Domane")
    assert not ask("dưới 20 triệu", session_id=first["session_id"])["products"]
    helmet = ask("Giá mũ")
    follow = ask("Có voucher gì không?", session_id=helmet["session_id"])
    if follow["products"]:
        assert (
            follow["products"][0]["variant_id"] == helmet["products"][0]["variant_id"]
        )
        assert follow["products"][0]["release_id"]
    else:
        assert follow["destination"] == "/promotions"


def test_ollama_runs_after_guards_without_database_connection(client, monkeypatch):
    from app.modules.chatbot import router

    calls = []
    pool = client.app.state.database_session.kw["bind"].pool

    def classify(settings, activity):
        assert pool.checkedout() == 0
        calls.append(activity)
        return "BIKE"

    monkeypatch.setattr(client.app.state.settings, "ollama_url", "http://localhost")
    monkeypatch.setattr(router, "classify", classify)
    path = "/api/v1/chat"
    body = {"request_id": str(uuid4()), "message": "Cần đi học, xin tư vấn"}
    initial = client.post(path, json=body)
    assert initial.status_code == 200 and initial.json()["products"]
    assert client.post(path, json=body).json() == initial.json()
    key = initial.json()["session_id"]
    body["session_id"] = key
    assert client.post(path, json=body).json() == initial.json()
    assert client.post(path, json={**body, "message": "chở đồ"}).status_code == 409
    cookies = dict(client.cookies)
    client.cookies.clear()
    assert client.post(path, json=body).status_code == 404
    client.cookies.update(cookies)

    # Local category rules and forbidden prompts must never call the provider.
    for message in (
        "đi làm",
        "xe đi học",
        "bảo vệ đầu",
        "đường trường",
        "email đi học",
        "địa hình",
        "giá mũ",
        "đạp xe",
        "đơn hàng",
    ):
        assert (
            client.post(path, json={"message": message, "session_id": key}).status_code
            == 200
        )
    assert (
        client.post(path, json={"message": "chở đồ", "session_id": key}).status_code
        == 429
    )
    assert client.post(path, json=body).json() == initial.json()
    assert calls == ["đi học"]
    assert len(client.get(path + "/sessions/" + key).json()) == 20
