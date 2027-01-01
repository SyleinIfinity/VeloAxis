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
            brand=None,
            category_id="road",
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

    session.context = {}
    assert ask("Từ 10 đến 20 triệu") == ["1"]
    assert ask("Xe road") == ["1"]
    skus["1"].color = "Đồng"
    skus["2"].color = "Đỏ đen"
    assert ask("xe mau do") == ["2"]


def test_vnd_ranges_and_color_ambiguities():
    from app.modules.chatbot.criteria import budget, color_in, plain

    for query, bounds in [
        ("10–20 triệu", (10_000_000, 20_000_000)),
        ("dưới 5.000.000đ", (0, 4_999_999)),
        ("trên 1 triệu", (1_000_001, None)),
        ("từ 350 nghìn", (350_000, None)),
        ("500.000 đến 1 triệu", (500_000, 1_000_000)),
        ("từ 8,5tr tới 10.5 triệu", (8_500_000, 10_500_000)),
        ("tối đa 500k", (0, 500_000)),
        ("5 000 000 VND", (0, 5_000_000)),
        ("Trek Marlin 6 Gen 3", None),
    ]:
        assert budget(plain(query)) == bounds, query
    for query in (
        "đèn xe đạp",
        "từ 10 đến 20 triệu",
        "tim xe dap",
        "chở đồ",
        "10 den 20 trieu",
        "den xe",
        "xe đô thị",
        "cho do",
    ):
        assert color_in(query) is None
    assert color_in("tìm mũ tím") == "tim"
    assert color_in("găng tay đen") == "den"
    assert color_in("Xe màu đen 10–20 triệu") == "den"
    assert color_in("gang tay do") == "do"
