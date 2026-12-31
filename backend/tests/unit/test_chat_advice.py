from types import SimpleNamespace
from uuid import uuid4

import httpx

from app.integrations.ollama import client
from app.modules.chatbot import advice
from app.modules.chatbot.models import ChatSession


def test_slow_classifier_falls_back_and_pauses_requests(monkeypatch):
    calls = []

    def slow(*args, **kwargs):
        calls.append(kwargs["timeout"])
        raise httpx.ReadTimeout("timeout")

    monkeypatch.setattr(client, "_retry_at", 0)
    monkeypatch.setattr(httpx, "post", slow)
    settings = SimpleNamespace(ollama_url="http://localhost", ollama_model="test")
    assert client.classify(settings, "đi làm") == ""
    assert client.classify(settings, "đi làm") == ""
    assert calls == [15]


def test_followup_rechecks_sku_and_keeps_both_price_bounds(monkeypatch):
    session = ChatSession(id=uuid4(), context={})
    skus = {
        str(i): SimpleNamespace(
            id=str(i),
            product_id=str(i),
            product_code=str(i),
            slug=str(i),
            product_name="Xe",
            kind="BIKE",
            color="Đen",
            size="M",
            image=None,
            list_price=price,
        )
        for i, price in enumerate([9999999, 10000000, 15000000, 20000000, 20000001])
    }
    monkeypatch.setattr(advice, "get_public_skus", lambda db: skus)
    monkeypatch.setattr(advice, "in_stock_by_variant", lambda db, ids: {})
    monkeypatch.setattr(advice, "public_catalog_vouchers", lambda db: {})

    def ask(message):
        return [
            v.variant_id for v in advice.advise(None, session, message, "").products
        ]

    assert ask("Xe đạp 10–20 triệu") == ["1"]
    assert ask("Thêm vài mẫu màu đen") == ["2", "3"]
    assert ask("Chiếc thứ hai còn cỡ M không?") == ["3"]
    del skus["3"]
    assert ask("Mẫu thứ nhất còn không?") == []
