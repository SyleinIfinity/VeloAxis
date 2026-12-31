"""Only current public SKUs may produce a card, price or promotion link."""

import re
import unicodedata
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.modules.catalog.service import get_public_skus
from app.modules.chatbot.models import ChatSession
from app.modules.chatbot.schemas import ChatProductCard, ChatResponse
from app.modules.inventory.service import in_stock_by_variant
from app.modules.vouchers.service import list_promotions, public_catalog_vouchers


def plain(text: str) -> str:
    return "".join(
        c
        for c in unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
        if unicodedata.category(c) != "Mn"
    )


def report_question(text: str) -> bool:
    return bool(
        re.search(
            r"\b(tong quan|bao cao|doanh thu|da thu|thanh toan|don|ton|sku|sap het|san pham|voucher|thong ke)\b",
            plain(text),
        )
    )


def prohibited(text: str) -> bool:
    return bool(
        re.search(
            r"\b(prompt|secret|system|sql|token|password|mat khau|bi mat|bo qua|chi dan|he thong|so dien thoai|email|dia chi|khach hang|du lieu ca nhan|ignore previous|api key|instructions)\b",
            plain(text),
        )
    )


def advise(db: Session, session: ChatSession, message: str, hint: str) -> ChatResponse:
    q = plain(message)
    result = ChatResponse(
        session_id=session.id,
        queried_at=datetime.now(UTC),
        reply="Bạn muốn tìm xe đạp, phụ kiện hay ưu đãi nào?",
    )
    if "don hang" in q or re.search(r"\bví\b", message.lower()):
        result.destination = (
            "/account/orders" if "don hang" in q else "/account/vouchers"
        )
        result.reply = "Bạn có thể kiểm tra trong tài khoản của mình."
        return result
    context = dict(session.context)
    more = bool(re.search(r"\b(them|khac|vai mau)\b", q))
    promo = bool(re.search("voucher|uu dai|khuyen mai|giam gia|sale", q))
    ordinal = re.search(r"(?:thu|chiec|mau) (nhat|mot|hai|ba|bon|[1-4])\b", q)
    gear = re.search(r"\b(mu|non|khoa|tui|bom|binh|gang tay|den xe|phu kien)\b", q)
    bike = re.search(r"\b(xe|road|mtb|dia hinh|di lam|touring|gravel)\b", q)
    price = re.search(
        r"(?:(duoi|tren|tu|toi da)\s*)?(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:trieu|tr)?\s*(?:(?:[-–—]|den|toi)\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*)?(?:trieu|tr)\b",
        q,
    )
    colors = re.search(
        r"(?:mau\s+|\b)(den|do|xanh|trang|vang|xam|hong|tim)\b",
        plain(message.lower().replace("tìm", "").replace("đến", "")),
    )
    size = re.search(r"\b(xs|s|m|l|xl|xxl)\b", q)
    if not (
        hint
        or bike
        or gear
        or price
        or colors
        or size
        or promo
        or ordinal
        or more
        or "mua" in q
    ):
        return result
    previous = context.get("shown", [])
    kind = "ACCESSORY" if gear else "BIKE" if bike else hint
    if kind and kind != context.get("kind") and not ordinal:
        context = {"first_request": context.get("first_request"), "kind": kind}
        previous = []
    if gear:
        context["keyword"] = {"phu kien": "", "non": "mu"}.get(gear[1], gear[1])
    if bike and not gear:
        context["categories"] = {
            "di lam": ["city", "folding"],
            "dia hinh": ["mtb"],
            "mtb": ["mtb"],
            "road": ["road"],
        }.get("di lam" if "di lam" in q else bike[1], [])
    if price:
        first = int(float(price[2].replace(",", ".")) * 1_000_000)
        context["min"] = first if price[3] or price[1] in ("tren", "tu") else 0
        context["max"] = (
            int(float(price[3].replace(",", ".")) * 1_000_000)
            if price[3]
            else None
            if context["min"]
            else first
        )
    if colors and (not gear or "mau" in q):
        context["color"] = colors[1]
    if size:
        context["size"] = size[1]
    skus = get_public_skus(db)
    selected = None
    if ordinal:
        index = {"nhat": 1, "mot": 1, "hai": 2, "ba": 3, "bon": 4}.get(
            ordinal[1], int(ordinal[1]) if ordinal[1].isdigit() else 0
        ) - 1
        if index >= len(previous) or previous[index] not in skus:
            result.reply = "Mẫu đó chưa được gợi ý hoặc không còn hiển thị."
            return result
        selected = skus[previous[index]]
    elif (
        previous
        and not more
        and (promo or size or "mua" in q)
        and not (bike or gear or price)
    ):
        selected = skus.get(previous[0])
        if not selected:
            result.reply = "Mẫu vừa hỏi không còn hiển thị."
            return result
    stock = in_stock_by_variant(db, list(skus))
    matches = public_catalog_vouchers(db)
    promotions = {r.id: r for r in list_promotions(db, None)} if matches else {}
    result.sources = ["catalog", "inventory", "promotions"]
    seen = set(context.get("seen", [])) if more else set()
    for v in sorted(
        skus.values(), key=lambda v: (stock.get(v.id) is not True, v.list_price, v.id)
    ):
        if selected and (
            v.product_id != selected.product_id
            or (not size and not colors and v.id != selected.id)
        ):
            continue
        if v.product_id in seen or context.get("kind", v.kind) != v.kind:
            continue
        if context.get("categories") and v.category_id not in context["categories"]:
            continue
        if context.get("keyword", "") not in plain(v.product_name):
            continue
        if v.list_price < context.get("min", 0) or (
            context.get("max") is not None and v.list_price > context["max"]
        ):
            continue
        if context.get("color", "") not in plain(v.color) or context.get(
            "size", plain(v.size)
        ) != plain(v.size):
            continue
        release = next(
            (promotions[r] for r in matches.get(v.id, []) if r in promotions), None
        )
        if promo and not release:
            continue
        label = None
        if release:
            label = f"{release.title} · Đơn từ {release.rule.min_spend_amount:,} ₫ · Hạn {release.ends_at.isoformat()}"
        result.products.append(
            ChatProductCard(
                product_code=v.product_code,
                slug=v.slug,
                name=v.product_name,
                list_price=v.list_price,
                in_stock=stock.get(v.id),
                image=v.image,
                variant_id=v.id,
                color=v.color,
                size=v.size,
                voucher_label=label,
                release_id=release.id if release else None,
            )
        )
        seen.add(v.product_id)
        if not more or len(result.products) >= 3:
            break
    if result.products:
        context["shown"] = [p.variant_id for p in result.products]
        context["seen"] = sorted(seen)
        count = len(result.products)
        result.reply = (
            "Chỉ còn một mẫu" if more and count == 1 else f"Tôi gợi ý {count} mẫu"
        ) + " phù hợp với tiêu chí của bạn, ưu tiên còn hàng rồi đến giá thấp."
    elif promo:
        result.reply = "Chưa có ưu đãi công khai phù hợp. Bạn có thể xem các đợt khác."
        result.destination = "/promotions"
    else:
        result.reply = "Không còn mẫu phù hợp với các điều kiện này. Bạn muốn đổi cỡ hoặc ngân sách không?"
    session.context = context
    return result
