"""Backoffice stock, reservation and movement APIs."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.common.pagination import PageResult
from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import require_admin, require_staff_or_admin
from app.modules.inventory import schemas as s
from app.modules.inventory import service, stocktake_service
from app.modules.users.models import InternalAccount

router = APIRouter(prefix="/api/v1", tags=["inventory"])
write_guard = [Depends(customer_mutation)]
DB = Annotated[Session, Depends(get_db)]
Staff = Annotated[InternalAccount, Depends(require_staff_or_admin)]
Admin = Annotated[InternalAccount, Depends(require_admin)]


@router.get(
    "/staff/inventory",
    responses={
        200: {
            "headers": {
                "X-Total-Count": {
                    "description": "Số SKU khớp bộ lọc",
                    "schema": {"type": "integer"},
                }
            }
        }
    },
)
def staff_list_inventory(
    response: Response,
    query: Annotated[s.InventoryQuery, Query()],
    _actor: Staff,
    db: DB,
) -> list[s.StaffInventoryDTO]:
    """Keep the original array response for the existing Backoffice inventory panel."""
    result = service.list_stock(db, query)
    response.headers["X-Total-Count"] = str(result.total)
    response.headers.append("Access-Control-Expose-Headers", "X-Total-Count")
    return result.items


@router.get("/staff/inventory/{variant_id}/reservations")
def staff_list_reservations(
    variant_id: str,
    page: Annotated[s.PageQuery, Query()],
    actor: Staff,
    db: DB,
) -> PageResult[s.ReservationDTO]:
    return service.list_reservations(db, variant_id, actor, page)


@router.get("/staff/inventory/{variant_id}/count-preview")
def preview_stock_count(
    variant_id: str,
    counted_on_hand: Annotated[int, Query(ge=0, le=s.MAX_STOCK)],
    _actor: Staff,
    db: DB,
) -> s.StockCountPreviewDTO:
    return service.preview_stock_count(db, variant_id, counted_on_hand)


@router.get("/admin/inventory/movements")
def admin_list_movements(
    query: Annotated[s.MovementQuery, Query()],
    _actor: Admin,
    db: DB,
) -> PageResult[s.MovementDTO]:
    return service.list_movements(db, query)


@router.post("/admin/variants/{id}/stock-adjustments", dependencies=write_guard)
def adjust_stock(
    id: str,
    payload: s.StockAdjustmentRequest,
    actor: Admin,
    db: DB,
) -> s.InventoryAdjustmentDTO:
    return service.adjust_stock(db, id, payload, actor)


@router.get("/staff/inventory/stocktakes")
def list_stocktakes(
    query: Annotated[s.StocktakeQuery, Query()],
    actor: Staff,
    db: DB,
) -> PageResult[s.StocktakeSummary]:
    """Staff xem phiếu của mình. Admin xem toàn kho."""
    return stocktake_service.list_stocktakes(db, actor, query)


@router.get("/staff/inventory/stocktakes/{stocktake_id}")
def get_stocktake(stocktake_id: UUID, actor: Staff, db: DB) -> s.StocktakeDetail:
    return stocktake_service.get_stocktake(db, actor, stocktake_id)


@router.post("/staff/inventory/stocktakes", dependencies=write_guard)
def submit_stocktake(
    payload: s.SubmitStocktake, actor: Staff, db: DB
) -> s.StocktakeDetail:
    """Chỉ Staff được gửi phiếu. Chưa thay đổi số lượng tồn."""
    return stocktake_service.submit_stocktake(db, actor, payload)


@router.post(
    "/admin/inventory/stocktakes/{stocktake_id}/review", dependencies=write_guard
)
def review_stocktake(
    stocktake_id: UUID,
    payload: s.ReviewStocktake,
    actor: Admin,
    db: DB,
) -> s.StocktakeDetail:
    """Admin duyệt trọn phiếu hoặc từ chối kèm lý do."""
    return stocktake_service.review_stocktake(db, actor, stocktake_id, payload)
