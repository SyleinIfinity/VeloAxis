"""Admin quản lý tài khoản khách hàng (A01)."""

from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app.common.pagination import offset_for
from app.modules.audit.models import record_audit
from app.modules.auth import repository as auth_repo
from app.modules.auth.models import CustomerChallenge
from app.modules.orders import service as order_service
from app.modules.orders.schemas import AdminOrderPageDTO
from app.modules.users.admin_schemas import (
    AdminCustomerDTO,
    AdminCustomerPageDTO,
    UpdateCustomerStatusRequest,
)
from app.modules.users.models import Customer, InternalAccount


def _dto(customer: Customer) -> AdminCustomerDTO:
    return AdminCustomerDTO(
        id=customer.id,
        customer_code=customer.customer_code,
        username=customer.username,
        full_name=customer.full_name,
        email=customer.email,
        email_verified=bool(customer.email_verified_at and customer.email),
        phone=customer.phone,
        status=customer.status,  # type: ignore[arg-type]
        version=customer.version,
        last_login_at=customer.last_login_at,
        created_at=customer.created_at,
    )


def _require(customer: Customer | None) -> Customer:
    if customer is None:
        raise HTTPException(404, "Không tìm thấy khách hàng.")
    return customer


def _revoke_challenges(db: Session, customer_id: UUID) -> None:
    db.execute(
        update(CustomerChallenge)
        .where(
            CustomerChallenge.customer_id == customer_id,
            CustomerChallenge.consumed_at.is_(None),
            CustomerChallenge.revoked_at.is_(None),
        )
        .values(revoked_at=datetime.now(UTC))
    )


def list_customers(
    db: Session, *, q: str, status: str | None, page: int, page_size: int
) -> AdminCustomerPageDTO:
    stmt = select(Customer)
    if status:
        stmt = stmt.where(Customer.status == status)
    if q.strip():
        stmt = stmt.where(
            or_(
                *(
                    column.icontains(q.strip(), autoescape=True)
                    for column in (
                        Customer.customer_code,
                        Customer.full_name,
                        Customer.email,
                    )
                )
            )
        )
    total = int(db.scalar(select(func.count()).select_from(stmt.subquery())) or 0)
    rows = db.scalars(
        stmt.order_by(Customer.created_at.desc(), Customer.id.desc())
        .offset(offset_for(page, page_size))
        .limit(page_size)
    )
    return AdminCustomerPageDTO(
        items=[_dto(row) for row in rows], page=page, page_size=page_size, total=total
    )


def get_customer(db: Session, customer_id: UUID) -> AdminCustomerDTO:
    return _dto(_require(db.get(Customer, customer_id)))


def customer_orders(
    db: Session, customer_id: UUID, *, page: int, page_size: int
) -> AdminOrderPageDTO:
    _require(db.get(Customer, customer_id))
    return order_service.customer_orders(
        db, customer_id, page=page, page_size=page_size
    )


def update_status(
    db: Session,
    *,
    admin: InternalAccount,
    customer_id: UUID,
    payload: UpdateCustomerStatusRequest,
) -> AdminCustomerDTO:
    customer = _require(auth_repo.lock_customer(db, customer_id))
    if customer.version != payload.version:
        raise HTTPException(409, "VERSION_CONFLICT")
    old_status = customer.status
    if old_status == "REVOKED":
        raise HTTPException(409, "Tài khoản đã thu hồi không thể khôi phục.")
    if old_status == payload.status:
        raise HTTPException(409, "Tài khoản đã ở trạng thái này.")

    customer.status = payload.status
    customer.version += 1
    customer.updated_at = datetime.now(UTC)
    # Thu hồi cả khi mở lại: phiên tạo chen giữa lúc khóa không được dùng tiếp.
    auth_repo.revoke_customer_sessions(db, customer.id)
    _revoke_challenges(db, customer.id)
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=admin.id,
        actor_role=admin.role_code,
        action="CUSTOMER_STATUS_CHANGED",
        entity_type="CUSTOMER",
        entity_id=str(customer.id),
        changes={"from_status": old_status, "to_status": payload.status},
        reason=payload.reason,
    )
    db.commit()
    return _dto(customer)
