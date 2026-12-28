"""Inventory router: Staff inventory inspection and Admin stock adjustments."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import require_admin, require_staff_or_admin
from app.modules.inventory import service
from app.modules.inventory.schemas import (
    InventoryAdjustmentDTO,
    StaffInventoryDTO,
    StockAdjustmentRequest,
)
from app.modules.users.models import InternalAccount

router = APIRouter(prefix="/api/v1", tags=["inventory"])
write_guard = [Depends(customer_mutation)]


@router.get("/staff/inventory", response_model=list[StaffInventoryDTO])
def staff_list_inventory(
    q: str = Query(default=""),
    _actor: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> list[StaffInventoryDTO]:
    return service.list_staff_inventory(db, q=q)


@router.post(
    "/admin/variants/{id}/stock-adjustments",
    response_model=InventoryAdjustmentDTO,
    dependencies=write_guard,
)
def adjust_stock(
    id: str,
    payload: StockAdjustmentRequest,
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    return service.adjust_stock(db, id, payload, actor)
