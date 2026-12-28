"""Domain F (F02, F03) Customer/Guest & Admin Chatbot RAG business logic."""

from __future__ import annotations

import re
import time
import unicodedata
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_token
from app.modules.catalog.models import Category, Product, ProductImage, ProductVariant
from app.modules.chatbot.models import ChatMessage, ChatSession
from app.modules.chatbot.schemas import (
    ChatHistoryMessage,
    ChatProductCard,
    ChatRequest,
    ChatResponse,
)
from app.modules.inventory.models import Inventory
from app.modules.operations.models import OperationalIssue
from app.modules.orders.models import Order
from app.modules.users.models import Customer, InternalAccount
from app.modules.vouchers import service as voucher_service
from app.modules.vouchers.models import VoucherRelease


def _plain(text: str) -> str:
    return "".join(
        c
        for c in unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
        if unicodedata.category(c) != "Mn"
    )


def _resolve_storefront_session(
    db: Session,
    *,
    session_id: UUID | None,
    customer: Customer | None,
    guest_hash: str | None,
    title: str,
) -> ChatSession:
    now = datetime.now(UTC)
    if session_id is not None:
        s = db.get(ChatSession, session_id)
        if s is not None and s.scope == "USER" and s.status == "ACTIVE":
            if customer is not None and s.customer_id == customer.id:
                return s
            if customer is None and guest_hash and s.guest_token_hash == guest_hash:
                return s
    s = ChatSession(
        customer_id=customer.id if customer else None,
        internal_account_id=None,
        guest_token_hash=None if customer else guest_hash,
        scope="USER",
        title=title[:200],
        context={},
        status="ACTIVE",
        expires_at=now + timedelta(days=7),
    )
    db.add(s)
    db.flush()
    return s


def _resolve_admin_session(
    db: Session,
    *,
    session_id: UUID | None,
    admin: InternalAccount,
    title: str,
) -> ChatSession:
    now = datetime.now(UTC)
    if session_id is not None:
        s = db.get(ChatSession, session_id)
        if (
            s is not None
            and s.scope == "ADMIN"
            and s.status == "ACTIVE"
            and s.internal_account_id == admin.id
        ):
            return s
    s = ChatSession(
        customer_id=None,
        internal_account_id=admin.id,
        guest_token_hash=None,
        scope="ADMIN",
        title=title[:200],
        context={},
        status="ACTIVE",
        expires_at=now + timedelta(days=7),
    )
    db.add(s)
    db.flush()
    return s


def _extract_price_range(q_plain: str) -> tuple[int | None, int | None]:
    m = re.search(
        r"(\d+(?:\.\d+)?)\s*(?:-|den|toi)\s*(\d+(?:\.\d+)?)\s*(?:tr|trieu)", q_plain
    )
    if m:
        return int(float(m.group(1)) * 1_000_000), int(float(m.group(2)) * 1_000_000)
    m_under = re.search(r"(?:duoi|<|toi da)\s*(\d+(?:\.\d+)?)\s*(?:tr|trieu)", q_plain)
    if m_under:
        return None, int(float(m_under.group(1)) * 1_000_000)
    m_over = re.search(r"(?:tren|>|tu)\s*(\d+(?:\.\d+)?)\s*(?:tr|trieu)", q_plain)
    if m_over:
        return int(float(m_over.group(1)) * 1_000_000), None
    return None, None


def handle_user_chat(
    db: Session,
    *,
    payload: ChatRequest,
    customer: Customer | None,
    guest_hash: str | None,
) -> ChatResponse:
    t0 = time.monotonic()
    session = _resolve_storefront_session(
        db,
        session_id=payload.session_id,
        customer=customer,
        guest_hash=guest_hash,
        title=payload.message.strip(),
    )
    db.add(
        ChatMessage(
            session_id=session.id,
            role="USER",
            content=payload.message.strip(),
            request_id=payload.request_id,
        )
    )

    q_plain = _plain(payload.message)
    pmin, pmax = _extract_price_range(q_plain)
    wants_promo = any(
        kw in q_plain for kw in ("giam gia", "khuyen mai", "voucher", "uu dai", "sale")
    )
    wants_acc = any(
        kw in q_plain
        for kw in (
            "phu kien",
            "mu bao hiem",
            "den xe",
            "den pha",
            "khoa xe",
            "bom",
            "binh nuoc",
            "tui xe",
            "gang tay",
        )
    )
    wants_bike = any(
        kw in q_plain
        for kw in (
            "xe dap",
            "road",
            "mtb",
            "dia hinh",
            "di lam",
            "city",
            "touring",
            "gravel",
            "gap",
        )
    )

    active_rels = voucher_service.active_public_releases(db)
    products = list(
        db.scalars(
            select(Product)
            .where(Product.status == "ACTIVE")
            .order_by(Product.name.asc())
        )
    )
    invs = {i.variant_id: i for i in db.scalars(select(Inventory))}
    cats = {c.id: c for c in db.scalars(select(Category))}
    variants = list(
        db.scalars(select(ProductVariant).where(ProductVariant.status == "ACTIVE"))
    )
    by_p: dict[str, list[ProductVariant]] = {}
    for v in variants:
        by_p.setdefault(v.product_id, []).append(v)

    cards: list[ChatProductCard] = []
    for p in products:
        if wants_acc and not wants_bike and p.kind != "ACCESSORY":
            continue
        if wants_bike and not wants_acc and p.kind != "BIKE":
            continue
        if "di lam" in q_plain and p.category_id not in {"city", "folding"}:
            continue
        if ("dia hinh" in q_plain or "mtb" in q_plain) and p.category_id != "mtb":
            continue
        if ("road" in q_plain or "duong truong" in q_plain) and p.category_id != "road":
            continue
        p_vars = by_p.get(p.id, [])
        if not p_vars:
            continue
        matched_v: ProductVariant | None = None
        matched_rel: VoucherRelease | None = None
        for v in sorted(p_vars, key=lambda x: x.list_price):
            if pmin is not None and v.list_price < pmin:
                continue
            if pmax is not None and v.list_price > pmax:
                continue
            rels = [
                r
                for r in active_rels
                if voucher_service.release_matches_variant(
                    r.scope_snapshot,
                    variant_id=v.id,
                    product_id=p.id,
                    category_id=p.category_id,
                )
            ]
            if wants_promo and not rels:
                continue
            matched_v = v
            matched_rel = rels[0] if rels else None
            break
        if matched_v is None:
            continue
        inv = invs.get(matched_v.id)
        img = db.scalars(
            select(ProductImage)
            .where(ProductImage.product_id == p.id)
            .order_by(ProductImage.is_primary.desc(), ProductImage.sort_order.asc())
        ).first()
        vlabel = None
        if matched_rel is not None:
            rule = matched_rel.rule_snapshot or {}
            if rule.get("discount_type") == "PERCENT":
                vlabel = f"{matched_rel.title} (-{rule.get('discount_value')}%, tối đa {int(rule.get('max_discount_amount') or 0):,} ₫)"
            else:
                vlabel = (
                    f"{matched_rel.title} (-{int(rule.get('discount_value') or 0):,} ₫)"
                )
        cards.append(
            ChatProductCard(
                product_code=p.product_code,
                slug=p.slug,
                name=p.name,
                list_price=matched_v.list_price,
                in_stock=bool(inv and (inv.on_hand - inv.reserved) > 0),
                image=f"/api/v1/media/{img.asset_id}/raw" if img else None,
                voucher_label=vlabel,
            )
        )
        if len(cards) >= 6:
            break

    if wants_promo:
        if cards:
            promo_note = (
                f"Hiện có {len(active_rels)} đợt voucher công khai đang mở nhận tại mục Khuyến mãi (/promotions). "
                "Lưu ý: giá hiển thị bên dưới là giá niêm yết (list_price); bạn cần bấm Thu thập voucher và áp dụng ở bước thanh toán."
            )
            reply = f"{promo_note} Dưới đây là {len(cards)} sản phẩm đủ điều kiện áp voucher:"
        else:
            reply = "Hiện chưa tìm thấy sản phẩm khớp bộ lọc có đợt voucher công khai đang mở."
    elif cards:
        cat_hint = (
            f" ({len(cats)} danh mục)" if not wants_acc and not wants_bike else ""
        )
        reply = f"Tôi tìm thấy {len(cards)} sản phẩm phù hợp theo dữ liệu thực trên VeloAxis{cat_hint}:"
    else:
        reply = "Chưa tìm thấy sản phẩm khớp chính xác yêu cầu. Bạn có thể hỏi ví dụ: 'Xe từ 10–20 triệu', 'Sản phẩm đang giảm giá' hoặc 'Tư vấn xe đi làm'."

    latency_ms = int((time.monotonic() - t0) * 1000)
    db.add(
        ChatMessage(
            session_id=session.id,
            role="ASSISTANT",
            content=reply,
            references={"products": [c.model_dump() for c in cards]},
            model_name="veloaxis-rag-v5",
            latency_ms=latency_ms,
            request_id=f"reply:{payload.request_id}" if payload.request_id else None,
        )
    )
    db.commit()
    return ChatResponse(
        session_id=session.id,
        reply=reply,
        products=cards,
        sources=["products", "product_variants", "inventories", "voucher_releases"],
        queried_at=datetime.now(UTC),
    )


def get_user_chat_history(
    db: Session,
    *,
    session_id: UUID,
    customer: Customer | None,
    raw_guest_token: str | None,
) -> list[ChatHistoryMessage]:
    s = db.get(ChatSession, session_id)
    if s is None or s.scope != "USER":
        raise HTTPException(404, "Không tìm thấy phiên hội thoại.")
    if customer is not None:
        if s.customer_id != customer.id:
            raise HTTPException(404, "Không tìm thấy phiên hội thoại.")
    elif not raw_guest_token or s.guest_token_hash != hash_token(raw_guest_token):
        raise HTTPException(404, "Không tìm thấy phiên hội thoại.")

    msgs = list(
        db.scalars(
            select(ChatMessage)
            .where(ChatMessage.session_id == s.id)
            .order_by(ChatMessage.created_at.asc(), ChatMessage.id.asc())
        )
    )
    return [ChatHistoryMessage.model_validate(m, from_attributes=True) for m in msgs]


def handle_admin_chat(
    db: Session,
    *,
    payload: ChatRequest,
    admin: InternalAccount,
) -> ChatResponse:
    t0 = time.monotonic()
    session = _resolve_admin_session(
        db,
        session_id=payload.session_id,
        admin=admin,
        title=payload.message.strip(),
    )
    db.add(
        ChatMessage(
            session_id=session.id,
            role="USER",
            content=payload.message.strip(),
            request_id=payload.request_id,
        )
    )
    total_products = int(db.scalar(select(func.count(Product.id))) or 0)
    active_products = int(
        db.scalar(select(func.count(Product.id)).where(Product.status == "ACTIVE")) or 0
    )
    total_orders = int(db.scalar(select(func.count(Order.id))) or 0)
    paid_revenue = int(
        db.scalar(
            select(func.coalesce(func.sum(Order.total_amount), 0)).where(
                Order.paid_at.is_not(None)
            )
        )
        or 0
    )
    low_stock = int(
        db.scalar(
            select(func.count(Inventory.variant_id)).where(
                (Inventory.on_hand - Inventory.reserved) <= 3
            )
        )
        or 0
    )
    open_issues = int(
        db.scalar(
            select(func.count(OperationalIssue.id)).where(
                OperationalIssue.status.in_(["OPEN", "IN_REVIEW"])
            )
        )
        or 0
    )
    active_vouchers = int(
        db.scalar(
            select(func.count(VoucherRelease.id)).where(
                VoucherRelease.status == "ACTIVE"
            )
        )
        or 0
    )

    stats = {
        "total_products": total_products,
        "active_products": active_products,
        "total_orders": total_orders,
        "paid_revenue_vnd": paid_revenue,
        "low_stock_skus": low_stock,
        "active_voucher_releases": active_vouchers,
        "open_operational_issues": open_issues,
    }
    reply = (
        f"Báo cáo nhanh VeloAxis (ERD v7): {active_products}/{total_products} sản phẩm đang bán, "
        f"{total_orders} đơn hàng (doanh thu đã thu: {paid_revenue:,} ₫), "
        f"{low_stock} SKU sắp hết hàng (≤3), {active_vouchers} đợt voucher đang mở, "
        f"{open_issues} yêu cầu xử lý đang mở."
    )
    latency_ms = int((time.monotonic() - t0) * 1000)
    db.add(
        ChatMessage(
            session_id=session.id,
            role="ASSISTANT",
            content=reply,
            references=stats,
            model_name="veloaxis-admin-rag-v5",
            latency_ms=latency_ms,
        )
    )
    db.commit()
    return ChatResponse(
        session_id=session.id,
        reply=reply,
        stats=stats,
        sources=[
            "products",
            "inventories",
            "orders",
            "voucher_releases",
            "operational_issues",
        ],
        queried_at=datetime.now(UTC),
    )
