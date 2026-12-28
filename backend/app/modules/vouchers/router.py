"""Domain E (E01–E05) Voucher router (21 operations from PR #27 + ERD v7 dual-auth)."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Header, Query, Request, Response
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import (
    get_optional_customer,
    require_admin,
    require_customer,
    require_staff_or_admin,
)
from app.modules.notifications import service as notifications
from app.modules.notifications.schemas import DeliveryDTO, RetryInput
from app.modules.users.models import Customer, InternalAccount
from app.modules.vouchers import repository as repo
from app.modules.vouchers import service
from app.modules.vouchers.schemas import (
    AssignmentInput,
    AudienceInput,
    AudiencePreviewDTO,
    Channel,
    Page,
    ProgramDTO,
    ProgramInput,
    ProgramPatch,
    PromotionDTO,
    PublishInput,
    RecipientDTO,
    ReleaseDTO,
    ReleaseInput,
    ReleasePatch,
    ReleaseStatus,
    TransitionInput,
    ValidateInput,
    ValidationDTO,
    VoucherStatus,
    WalletPage,
    WalletVoucherDTO,
)

router = APIRouter(prefix="/api/v1", tags=["vouchers"])
mutation = [Depends(customer_mutation)]


def _program_dto(row) -> ProgramDTO:
    return ProgramDTO(
        id=row.id,
        program_code=row.program_code,
        name=row.name,
        description=row.description or "",
        discount_type=row.discount_type,
        discount_value=row.discount_value,
        max_discount_amount=row.max_discount_amount,
        min_spend_amount=row.min_spend_amount,
        scope_type=row.scope_type,
        scope_ids=row.scope_ids,
        version=row.version,
        archived_at=row.archived_at,
    )


@router.get("/promotions", response_model=list[PromotionDTO])
def promotions(
    response: Response,
    customer: Customer | None = Depends(get_optional_customer),
    db: Session = Depends(get_db),
) -> list[PromotionDTO]:
    response.headers["Cache-Control"] = "private, no-store"
    return service.list_promotions(db, customer)


@router.get("/promotions/{release_id}", response_model=PromotionDTO)
def promotion(
    release_id: UUID,
    response: Response,
    customer: Customer | None = Depends(get_optional_customer),
    db: Session = Depends(get_db),
) -> PromotionDTO:
    response.headers["Cache-Control"] = "private, no-store"
    return service.promotion_dto(db, service.public_release(db, release_id), customer)


@router.post(
    "/promotions/{release_id}/claim",
    response_model=WalletVoucherDTO,
    status_code=201,
    responses={200: {"model": WalletVoucherDTO}},
    dependencies=mutation,
)
def claim(
    release_id: UUID,
    response: Response,
    customer: Customer = Depends(require_customer),
    db: Session = Depends(get_db),
) -> WalletVoucherDTO:
    result, created = service.claim(db, release_id, customer.id)
    response.status_code = 201 if created else 200
    response.headers["Cache-Control"] = "no-store"
    return result


@router.get("/me/vouchers", response_model=WalletPage)
def wallet(
    response: Response,
    status: VoucherStatus | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    customer: Customer = Depends(require_customer),
    db: Session = Depends(get_db),
) -> dict:
    response.headers["Cache-Control"] = "no-store"
    return service.list_wallet(db, customer, status, page, page_size)


@router.post("/vouchers/validate", response_model=ValidationDTO, dependencies=mutation)
def validate(
    data: ValidateInput,
    customer: Customer = Depends(require_customer),
    db: Session = Depends(get_db),
) -> ValidationDTO:
    return service.validate(db, customer.id, data.voucher_id, data.items)


@router.get(
    "/admin/voucher-programs",
    response_model=Page[ProgramDTO],
    dependencies=[Depends(require_admin)],
)
def programs(
    archived: bool | None = None,
    q: str = Query(default="", max_length=160),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> dict:
    return service.program_page(db, archived, q, page, page_size)


@router.post(
    "/admin/voucher-programs",
    response_model=ProgramDTO,
    status_code=201,
    dependencies=mutation,
)
def create_program(
    data: ProgramInput,
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ProgramDTO:
    return _program_dto(service.save_program(db, actor, data))


@router.get(
    "/admin/voucher-programs/{program_id}",
    response_model=ProgramDTO,
    dependencies=[Depends(require_admin)],
)
def program(program_id: UUID, db: Session = Depends(get_db)) -> ProgramDTO:
    return _program_dto(service.required(repo.program(db, program_id)))


@router.patch(
    "/admin/voucher-programs/{program_id}",
    response_model=ProgramDTO,
    dependencies=mutation,
)
def update_program(
    program_id: UUID,
    data: ProgramPatch,
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ProgramDTO:
    return _program_dto(service.save_program(db, actor, data, program_id))


@router.post(
    "/admin/voucher-programs/{program_id}/releases",
    response_model=ReleaseDTO,
    status_code=201,
    dependencies=[Depends(require_admin), *mutation],
)
def create_release(
    program_id: UUID,
    data: ReleaseInput,
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    return service.release_dto(
        db, service.save_release(db, program_id, data, actor=actor)
    )


@router.get("/admin/voucher-releases", response_model=Page[ReleaseDTO])
def releases(
    channel: Channel | None = None,
    status: ReleaseStatus | None = None,
    program_id: UUID | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    return service.release_page(db, actor, channel, status, program_id, page, page_size)


@router.get(
    "/admin/voucher-releases/{release_id}",
    response_model=ReleaseDTO,
    dependencies=[Depends(require_admin)],
)
def release(release_id: UUID, db: Session = Depends(get_db)) -> ReleaseDTO:
    return service.release_dto(db, service.required(repo.release(db, release_id)))


@router.patch(
    "/admin/voucher-releases/{release_id}",
    response_model=ReleaseDTO,
    dependencies=[Depends(require_admin), *mutation],
)
def update_release(
    release_id: UUID,
    data: ReleasePatch,
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    row = service.required(repo.release(db, release_id))
    return service.release_dto(
        db, service.save_release(db, row.program_id, data, release_id, actor=actor)
    )


@router.patch(
    "/admin/voucher-releases/{release_id}/assignment",
    response_model=ReleaseDTO,
    dependencies=[Depends(require_admin), *mutation],
)
def assignment(
    release_id: UUID,
    data: AssignmentInput,
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    return service.release_dto(
        db,
        service.assign(db, release_id, data.assigned_staff_id, data.version, actor),
    )


@router.post(
    "/admin/voucher-releases/{release_id}/audience-preview",
    response_model=AudiencePreviewDTO,
    dependencies=[Depends(require_admin), *mutation],
)
def preview(
    release_id: UUID, data: AudienceInput, db: Session = Depends(get_db)
) -> dict:
    return service.audience_preview(db, release_id, data)


@router.post(
    "/admin/voucher-releases/{release_id}/publish",
    response_model=ReleaseDTO,
    dependencies=mutation,
)
def publish(
    release_id: UUID,
    data: PublishInput,
    request: Request,
    idempotency_key: str = Header(min_length=1, max_length=160),
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    row = service.publish(
        db,
        release_id,
        actor,
        data,
        idempotency_key,
        request.app.state.settings.app_env,
    )
    return service.release_dto(db, row)


@router.post(
    "/admin/voucher-releases/{release_id}/resume",
    response_model=ReleaseDTO,
    dependencies=[Depends(require_admin), *mutation],
)
def resume(
    release_id: UUID,
    data: TransitionInput,
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    return service.release_dto(
        db,
        service.transition(
            db,
            service.required(repo.release(db, release_id, lock=True)),
            data.version,
            "resume",
            data.reason,
            actor,
        ),
    )


@router.post(
    "/admin/voucher-releases/{release_id}/end",
    response_model=ReleaseDTO,
    dependencies=[Depends(require_admin), *mutation],
)
def end(
    release_id: UUID,
    data: TransitionInput,
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    return service.release_dto(
        db,
        service.transition(
            db,
            service.required(repo.release(db, release_id, lock=True)),
            data.version,
            "end",
            data.reason,
            actor,
        ),
    )


@router.get("/operations/voucher-releases", response_model=Page[ReleaseDTO])
def operations(
    channel: Channel | None = None,
    status: ReleaseStatus | None = None,
    program_id: UUID | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    actor: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> dict:
    return service.release_page(db, actor, channel, status, program_id, page, page_size)


@router.get("/operations/voucher-releases/{release_id}", response_model=ReleaseDTO)
def operation(
    release_id: UUID,
    actor: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    return service.release_dto(
        db,
        service.scoped_release(db, release_id, actor),
        staff=actor.role_code != "ADMIN",
    )


@router.post(
    "/operations/voucher-releases/{release_id}/pause",
    response_model=ReleaseDTO,
    dependencies=mutation,
)
def pause(
    release_id: UUID,
    data: TransitionInput,
    actor: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    row = service.scoped_release(db, release_id, actor, lock=True)
    return service.release_dto(
        db,
        service.transition(db, row, data.version, "pause", data.reason, actor),
        staff=actor.role_code != "ADMIN",
    )


@router.get(
    "/admin/voucher-releases/{release_id}/recipients", response_model=Page[RecipientDTO]
)
def admin_recipients(
    release_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    service.scoped_release(db, release_id, actor)
    return service.recipient_page(db, release_id, page, page_size)


@router.get(
    "/operations/voucher-releases/{release_id}/recipients",
    response_model=Page[RecipientDTO],
)
def operation_recipients(
    release_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    actor: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> dict:
    service.scoped_release(db, release_id, actor)
    return service.recipient_page(
        db, release_id, page, page_size, staff=actor.role_code != "ADMIN"
    )


@router.post(
    "/operations/voucher-releases/{release_id}/deliveries/{delivery_id}/retry",
    response_model=DeliveryDTO,
    dependencies=mutation,
)
def retry_voucher_delivery(
    release_id: UUID,
    delivery_id: UUID,
    data: RetryInput,
    request: Request,
    actor: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> DeliveryDTO:
    service.scoped_release(db, release_id, actor, lock=True)
    return notifications.retry_delivery(
        db,
        request.app.state.settings,
        delivery_id,
        actor,
        data.reason,
        release_id=release_id,
    )
