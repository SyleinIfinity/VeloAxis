import pytest

from app.modules.users.phone import normalize_vn_phone


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("0901234567", "0901234567"),
        ("+84901234567", "0901234567"),
        (" 090 123-45.67 ", "0901234567"),
        ("+84 387 654 321", "0387654321"),
        ("02363822123", "02363822123"),
        ("+842363822123", "02363822123"),
    ],
)
def test_valid_vietnamese_numbers_are_normalized(raw: str, expected: str) -> None:
    assert normalize_vn_phone(raw) == expected


@pytest.mark.parametrize(
    "raw",
    [
        "abc",
        "09012345ab",
        "0101234567",  # sai đầu số
        "0301234567",  # đầu số chưa cấp
        "+84511234567",
        "090123456",  # thiếu số
        "09012345678",  # thừa số
        "0236382212",  # số cố định thiếu số
        "84901234567",  # thiếu dấu +
        "+1 2025550123",
        "0901234567;",
        "０９０１２３４５６７",  # chữ số toàn chiều rộng
        "",
    ],
)
def test_invalid_numbers_are_rejected(raw: str) -> None:
    with pytest.raises(ValueError):
        normalize_vn_phone(raw)
