import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.modules.cart.schemas import AddItem, ChangeItem
from app.modules.checkout.service import _recipient_phone


@pytest.mark.parametrize("raw", ["+84905123456", "0905123456", " 0905123456 "])
def test_normalize_recipient(raw):
    assert _recipient_phone(raw) == "0905123456"


@pytest.mark.parametrize(
    "raw",
    [
        "0905abc456",
        "09051234567",
        "1234567890",
        "+840905123456",
        "090512345",
        "0000000000",
    ],
)
def test_reject_invalid_phone(raw):
    with pytest.raises(HTTPException) as exc:
        _recipient_phone(raw)
    assert exc.value.status_code == 422


@pytest.mark.parametrize("quantity", [False, True, "2", 1.5, 0, 11])
def test_no_quantity_coercion_or_clamping(quantity):
    with pytest.raises(ValidationError):
        AddItem(variant_id="SKU", quantity=quantity)
    with pytest.raises(ValidationError):
        ChangeItem(quantity=quantity)
