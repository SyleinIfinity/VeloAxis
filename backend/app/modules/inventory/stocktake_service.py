"""Submit immutable counts. Only a separate admin can settle the entire ticket."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.codes import next_stocktake_code
from app.modules.audit.models import record_audit
from app.modules.inventory import schemas as s
from app.modules.inventory.ledger import locked_stocks, post_movement, request_key
from app.modules.inventory.models import Stocktake, StocktakeItem
from app.modules.inventory.stocktake_repository import (
    get_stocktake,
    list_stocktakes,
    matches_snapshot,
)
from app.modules.users.models import InternalAccount

__all__ = ["get_stocktake", "list_stocktakes", "review_stocktake", "submit_stocktake"]


def _authorize(db: Session, actor: InternalAccount, role: str) -> None:
    # Serialize submissions by the same employee before looking up a replay.
    # Reviewers only need a share lock. The ticket itself arbitrates decisions.
    with db.no_autoflush:
        current = db.get(
            InternalAccount,
            actor.id,
            populate_existing=True,
            with_for_update={"key_share": True} if role == "STAFF" else {"read": True},
        )
    if not current or current.status != "ACTIVE" or current.role_code != role:
        raise HTTPException(403, "Tài khoản không được thực hiện thao tác kiểm kê này.")


def _stale(variants: list[str]) -> HTTPException:
    return HTTPException(
        409,
        {
            "code": "STOCKTAKE_STALE",
            "message": "Tồn kho đã thay đổi. Hãy kiểm đếm lại các SKU đã thay đổi.",
            "details": {"variant_ids": variants},
        },
    )


def _finish(
    db: Session, ticket: Stocktake, actor: InternalAccount
) -> s.StocktakeDetail:
    db.flush()
    detail = get_stocktake(db, actor, ticket.id)
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action="STOCKTAKE_SUBMITTED"
        if ticket.status == "PENDING"
        else f"STOCKTAKE_{ticket.status}",
        entity_type="STOCKTAKE",
        entity_id=str(ticket.id),
        changes={
            "stocktake_code": ticket.stocktake_code,
            "status": ticket.status,
            "items": [
                line.model_dump(
                    include={
                        "sku",
                        "on_hand",
                        "reserved",
                        "counted_on_hand",
                        "expected_version",
                        "movement_code",
                    }
                )
                for line in detail.items
            ],
        },
        reason=ticket.review_note or ticket.reason,
    )
    db.commit()
    return detail


def submit_stocktake(
    db: Session, actor: InternalAccount, payload: s.SubmitStocktake
) -> s.StocktakeDetail:
    _authorize(db, actor, "STAFF")
    key = request_key("stocktake", str(actor.id), payload.idempotency_key)
    counts = {line.variant_id: line for line in payload.items}
    previous = db.scalar(select(Stocktake).where(Stocktake.request_key == key))
    if previous:
        detail = get_stocktake(db, actor, previous.id)
        if (
            previous.reason != payload.reason
            or len(counts) != len(detail.items)
            or any(
                (count := counts.get(item.variant_id)) is None
                or count.expected_version != item.expected_version
                or count.counted_on_hand != item.counted_on_hand
                for item in detail.items
            )
        ):
            raise HTTPException(409, "Khóa gửi phiếu đã được dùng với nội dung khác.")
        return detail

    stocks = locked_stocks(db, counts)
    if len(stocks) != len(counts):
        raise HTTPException(404, "Không tìm thấy tồn kho của một hoặc nhiều SKU.")
    stale = [
        key
        for key, inv in stocks.items()
        if inv.version != counts[key].expected_version
    ]
    if stale:
        raise _stale(stale)
    lines = []
    for variant_id, inv in stocks.items():
        counted = counts[variant_id].counted_on_hand
        if counted < inv.reserved:
            raise HTTPException(
                409,
                "Số đếm thấp hơn lượng đang giữ. Hãy báo chênh lệch để xử lý đơn giữ hàng.",
            )
        if abs(counted - inv.on_hand) > s.MAX_ADJUSTMENT:
            raise HTTPException(422, "Chênh lệch vượt giới hạn điều chỉnh kho.")
        lines.append(
            StocktakeItem(
                variant_id=variant_id,
                on_hand=inv.on_hand,
                reserved=inv.reserved,
                expected_version=inv.version,
                counted_on_hand=counted,
            )
        )

    ticket = Stocktake(
        stocktake_code=next_stocktake_code(db),
        submitted_by=actor.id,
        submitted_at=db.scalar(select(func.clock_timestamp())),
        reason=payload.reason,
        request_key=key,
    )
    db.add(ticket)
    db.flush()
    for item in lines:
        item.stocktake_id = ticket.id
    db.add_all(lines)
    return _finish(db, ticket, actor)


def _apply_counts(
    db: Session, ticket: Stocktake, actor: InternalAccount, now: datetime
) -> None:
    lines = list(
        db.scalars(
            select(StocktakeItem)
            .where(StocktakeItem.stocktake_id == ticket.id)
            .order_by(StocktakeItem.variant_id.collate("C"))
            .execution_options(populate_existing=True)
        )
    )
    if not lines:
        raise HTTPException(409, "Phiếu không có dòng kiểm kê.")
    stocks = locked_stocks(db, (line.variant_id for line in lines))
    stale = [
        line.variant_id
        for line in lines
        if line.variant_id not in stocks
        or not matches_snapshot(line, stocks[line.variant_id])
    ]
    if stale:
        raise _stale(stale)
    for line in lines:
        delta = line.counted_on_hand - line.on_hand
        if delta:
            post_movement(
                db,
                stocks[line.variant_id],
                kind="ADJUST",
                delta_on_hand=delta,
                delta_reserved=0,
                actor_id=actor.id,
                reason=f"{ticket.stocktake_code} · {ticket.reason}",
                key=request_key("stocktake-approval", str(ticket.id), line.variant_id),
                stocktake_id=ticket.id,
                now=now,
            )


def review_stocktake(
    db: Session, actor: InternalAccount, stocktake_id: UUID, payload: s.ReviewStocktake
) -> s.StocktakeDetail:
    _authorize(db, actor, "ADMIN")
    ticket = db.get(
        Stocktake, stocktake_id, with_for_update=True, populate_existing=True
    )
    if not ticket:
        raise HTTPException(404, "Không tìm thấy phiếu kiểm kê.")
    if ticket.submitted_by == actor.id:
        raise HTTPException(403, "Không thể duyệt phiếu do chính mình lập.")
    decision = "APPROVED" if payload.decision == "APPROVE" else "REJECTED"
    if ticket.status != "PENDING":
        if (ticket.status, ticket.reviewed_by, ticket.review_note) == (
            decision,
            actor.id,
            payload.note,
        ):
            return get_stocktake(db, actor, ticket.id)
        raise HTTPException(409, "Phiếu đã được xử lý. Hãy tải lại để xem kết quả.")
    now = db.execute(select(func.clock_timestamp())).scalar_one()
    if decision == "APPROVED":
        _apply_counts(db, ticket, actor, now)
    ticket.status = decision
    ticket.reviewed_by = actor.id
    ticket.reviewed_at = now
    ticket.review_note = payload.note
    return _finish(db, ticket, actor)
