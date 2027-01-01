"""Only current public SKUs may produce a card, price or promotion link."""

import re
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.modules.catalog.service import get_public_skus
from app.modules.chatbot.criteria import (
    brand_in,
    budget,
    category_matches,
    color_in,
    plain,
    product_type,
)
from app.modules.chatbot.models import ChatSession
from app.modules.chatbot.schemas import ChatProductCard, ChatResponse
from app.modules.inventory.service import in_stock_by_variant
from app.modules.vouchers.service import list_promotions, public_catalog_vouchers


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


def ambiguous_activity(message: str) -> str:
    """The provider only sees an allowlisted phrase when local rules need help."""
    query = plain(message)
    if (
        prohibited(message)
        or product_type(query)[0]
        or re.search(r"\b(don hang|voucher|uu dai|khuyen mai|giam gia|sale)\b", query)
        or "ví" in message.lower()
    ):
        return ""
    for activity in ("đi học", "chở đồ"):
        if re.search(rf"\b{plain(activity)}\b", query):
            return activity
    return ""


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
    kind, categories = product_type(q)
    price = budget(q)
    color = color_in(message)
    size = re.search(r"\b(xs|s|m|l|xl|xxl)\b", q)
    skus = get_public_skus(db)
    brand = brand_in(q, skus.values())
    if not brand and ("hãng " in message.lower() or "thuong hieu " in q):
        result.reply = (
            "Bạn muốn tìm sản phẩm của thương hiệu nào đang bán tại cửa hàng?"
        )
        return result
    if not (
        hint
        or kind
        or brand
        or price
        or color
        or size
        or promo
        or ordinal
        or more
        or "mua" in q
    ):
        return result

    previous = context.get("shown", [])
    explicit_product = bool(kind or brand)
    kind = kind or hint
    if kind and context.get("kind") not in (None, kind) and not ordinal:
        context = {"first_request": context.get("first_request"), "kind": kind}
        previous = []
    # Older conversations stored a Vietnamese keyword rather than a category.
    keyword = context.pop("keyword", "")
    if keyword:
        context["categories"] = product_type(keyword)[1]
    if kind and not ordinal:
        context["kind"] = kind
        context["categories"] = categories
    if brand:
        context["brand"] = brand
    if price:
        context["min"], context["max"] = price
    if color:
        context["color"] = color
    if size:
        context["size"] = size[1]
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
        and not (explicit_product or price or color)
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
            or (not size and not color and v.id != selected.id)
        ):
            continue
        if v.product_id in seen or context.get("kind", v.kind) != v.kind:
            continue
        if not category_matches(v, context.get("categories", [])):
            continue
        if context.get("brand") and context["brand"] != plain(v.brand or ""):
            continue
        if v.list_price < context.get("min", 0) or (
            context.get("max") is not None and v.list_price > context["max"]
        ):
            continue
        if context.get("color") and context["color"] not in re.findall(
            r"\w+", plain(v.color)
        ):
            continue
        if context.get("size", plain(v.size)) != plain(v.size):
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
    if not ordinal and not more and explicit_product:
        context["shown"] = []
        context["seen"] = []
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
