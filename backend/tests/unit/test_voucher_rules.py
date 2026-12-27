import pytest
from pydantic import ValidationError

from app.modules.vouchers.schemas import ProgramInput
from app.modules.vouchers.service import discount
from scripts.prepare_vouchers_e2e import test_dsn as voucher_test_dsn


@pytest.mark.parametrize(
    ("kind", "value", "cap", "subtotal", "expected"),
    [
        ("FIXED", 300000, None, 100000, 100000),
        ("FIXED", 300000, None, 500000, 300000),
        ("PERCENT", 13, 50000, 100003, 13000),
        ("PERCENT", 100, 900000, 1, 1),
        ("PERCENT", 1, 50000, 99, 0),
        ("PERCENT", 13, 50000, 1000000, 50000),
    ],
)
def test_discount_integer_vnd_rules(kind, value, cap, subtotal, expected):
    assert (
        discount(
            {
                "discount_type": kind,
                "discount_value": value,
                "max_discount_amount": cap,
            },
            subtotal,
        )
        == expected
    )


@pytest.mark.parametrize(
    "changes",
    [
        {"discount_value": 0},
        {
            "discount_type": "PERCENT",
            "discount_value": 101,
            "max_discount_amount": 1000,
        },
        {"discount_type": "PERCENT", "max_discount_amount": None},
        {"max_discount_amount": 1000},
        {"scope_type": "PRODUCT", "scope_ids": []},
        {"scope_ids": ["bike"]},
        {"min_spend_amount": -1},
        {"scope_type": "PRODUCT", "scope_ids": ["bike", "bike"]},
    ],
)
def test_invalid_voucher_rules_rejected(changes):
    with pytest.raises(ValidationError):
        ProgramInput.model_validate(
            {"name": "Test", "discount_type": "FIXED", "discount_value": 1000} | changes
        )


@pytest.mark.parametrize(
    "dsn",
    [
        "",
        "postgresql://local:fixture@cloud/veloaxis_vouchers04_e2e_test",
        "postgresql://local:fixture@localhost/veloaxis_lab",
    ],
)
def test_e2e_setup_refuses_shared_databases(monkeypatch, dsn):
    monkeypatch.setenv("VOUCHERS_E2E_DATABASE_URL", dsn)
    with pytest.raises(RuntimeError):
        voucher_test_dsn()
