"""Vietnamese shopping terms. Only normalized catalog keys are stored across turns."""

import re
import unicodedata
from collections.abc import Iterable
from decimal import Decimal

from app.modules.catalog.schemas import PublicSku


def plain(text: str) -> str:
    return "".join(
        c
        for c in unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
        if unicodedata.category(c) != "Mn"
    )


# A specific category wins over "xe" in "xe road" or "đèn xe đạp".
_ACCESSORIES = {
    "helmet": r"mu|non|helmet|bao ve dau",
    "gloves": r"gang tay|bao tay|gloves?",
    "bottle": r"binh nuoc|gong binh|binh|bottle",
    "pump": r"bom|pump",
    "light": r"den xe|den pin|light",
    "lock": r"khoa|lock",
    "bag": r"tui|bag",
}
_BIKES = {
    "road": r"road|duong truong|xe dua",
    "mtb": r"mtb|dia hinh|mountain",
    "gravel": r"gravel",
    "folding": r"xe(?: dap)? gap|folding",
    "city": r"touring|city|duong pho|do thi",
}


def product_type(query: str) -> tuple[str, list[str]]:
    for kind, aliases in (("ACCESSORY", _ACCESSORIES), ("BIKE", _BIKES)):
        for category, words in aliases.items():
            if re.search(rf"\b(?:{words})\b", query):
                return kind, [category]
    if re.search(r"\bphu kien\b", query):
        return "ACCESSORY", []
    if re.search(r"\bdi lam\b", query):
        return "BIKE", ["city", "folding"]
    if re.search(r"\b(xe|bike)\b", query):
        return "BIKE", []
    return "", []


def category_matches(sku: PublicSku, categories: list[str]) -> bool:
    if not categories or sku.category_id in categories:
        return True
    # Imported categories can use a different identifier from the starter catalog.
    _, aliases = product_type(plain(sku.category_name))
    return bool(set(categories).intersection(aliases))


def brand_in(query: str, skus: Iterable[PublicSku]) -> str | None:
    names = {plain(sku.brand) for sku in skus if sku.brand}
    return next(
        (
            name
            for name in sorted(names, key=lambda value: (-len(value), value))
            if re.search(rf"(?<!\w){re.escape(name)}(?!\w)", query)
        ),
        None,
    )


_NUMBER = r"(?:\d{1,3}(?:[., ]\d{3})+|\d+(?:[.,]\d{1,2})?)"
_UNIT = r"(?:trieu|tr|nghin|ngan|k|vnd|d|₫)"
_PRICE = re.compile(
    rf"(?<![\w.,])(?:(duoi|tren|tu|toi da|toi thieu|khong qua)\s*)?"
    rf"({_NUMBER})\s*({_UNIT})?"
    rf"(?:\s*(?:[-–—]|den|toi)\s*({_NUMBER})\s*({_UNIT})?)?"
    r"(?!\w)"
)


def _amount(number: str, unit: str | None) -> int:
    if re.search(r"[., ]\d{3}$", number):
        number = re.sub(r"[., ]", "", number)
    multiplier = 1
    if unit in ("tr", "trieu"):
        multiplier = 1_000_000
    elif unit in ("k", "nghin", "ngan"):
        multiplier = 1_000
    return int(Decimal(number.replace(",", ".")) * multiplier)


def budget(query: str) -> tuple[int, int | None] | None:
    """Integer VND. Ignore model numbers, sizes and ordinals without a currency."""
    for match in _PRICE.finditer(query):
        mode, low, unit, high, upper_unit = match.groups()
        if not unit and not upper_unit and _amount(low, None) < 10_000:
            continue
        # "10–20 triệu" shares the unit, "500.000 đến 1 triệu" does not.
        start = _amount(
            low, unit or (upper_unit if _amount(low, None) < 1000 else None)
        )
        if high:
            end = _amount(
                high, upper_unit or (unit if _amount(high, None) < 1000 else None)
            )
            return start, end
        if mode in ("tu", "tren", "toi thieu"):
            return start + int(mode == "tren"), None
        return 0, start - int(mode == "duoi")
    return None


def color_in(message: str) -> str | None:
    # Removing Vietnamese accents merges tìm/tím and đèn/đến/đen.
    text = re.sub(r"\b(tìm|đèn|đến|đồ|đó|độ|đô|cảm)\b", " ", message.lower())
    # Strip the whole price range, so "10 den 20 trieu" isn't a color and
    # "màu đen 10–20 triệu" still is. Keep unaccented "do" for red.
    query = _PRICE.sub(" ", plain(text))
    query = re.sub(r"\b(den xe|den pin|cho do|do thi)\b", " ", query)
    if re.search(r"\btím\b", text) or re.search(r"\bmau tim\b", query):
        return "tim"
    match = re.search(r"\b(den|do|xanh|trang|vang|xam|hong|cam|bac)\b", query)
    return match[1] if match else None
