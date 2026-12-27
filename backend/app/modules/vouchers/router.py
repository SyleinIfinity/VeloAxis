from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import (
    get_current_user,
    get_optional_user,
    require_admin,
)
from app.modules.users.models import User, user_role
from app.modules.vouchers import repository as repo
from app.modules.vouchers import service
from app.modules.vouchers.models import VoucherProgram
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
    ReleaseDTO,
    ReleaseInput,
    ReleasePatch,
    ReleaseStatus,
    TransitionInput,
    ValidateInput,
    ValidationDTO,
    VoucherStatus,
    WalletVoucherDTO,
)

router = APIRouter(prefix="/api/v1", tags=["vouchers"])
mutation = [Depends(customer_mutation)]


def customer(user: User = Depends(get_current_user)) -> User:
    if not service.customer_role(user):
        raise HTTPException(403, "Chức năng này dành cho khách hàng.")
    return user


def operator(user: User = Depends(get_current_user)) -> User:
    if user_role(user) not in {"ADMIN", "STAFF"}:
        raise HTTPException(
            403, "Chức năng dành cho quản trị hoặc nhân viên được phân công."
        )
    return user


@router.get("/promotions", response_model=list[PromotionDTO])
def promotions(
    response: Response,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> list[PromotionDTO]:
    response.headers["Cache-Control"] = "private, no-store"
    return service.list_promotions(db, user)


@router.get("/promotions/{release_id}", response_model=PromotionDTO)
def promotion(
    release_id: UUID,
    response: Response,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> PromotionDTO:
    response.headers["Cache-Control"] = "private, no-store"
    return service.promotion_dto(db, service.public_release(db, release_id), user)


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
    user: User = Depends(customer),
    db: Session = Depends(get_db),
) -> WalletVoucherDTO:
    result, created = service.claim(db, release_id, user.id)
    response.status_code = 201 if created else 200
    response.headers["Cache-Control"] = "no-store"
    return result


@router.get("/me/vouchers", response_model=list[WalletVoucherDTO])
def wallet(
    response: Response,
    status: VoucherStatus | None = None,
    user: User = Depends(customer),
    db: Session = Depends(get_db),
) -> list[WalletVoucherDTO]:
    response.headers["Cache-Control"] = "no-store"
    return service.list_wallet(db, user, status)


@router.post("/vouchers/validate", response_model=ValidationDTO, dependencies=mutation)
def validate(
    data: ValidateInput, user: User = Depends(customer), db: Session = Depends(get_db)
) -> ValidationDTO:
    return service.validate(db, user.id, data.voucher_id, data.items)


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
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> VoucherProgram:
    return service.save_program(db, user.id, data)


@router.get(
    "/admin/voucher-programs/{program_id}",
    response_model=ProgramDTO,
    dependencies=[Depends(require_admin)],
)
def program(program_id: UUID, db: Session = Depends(get_db)) -> VoucherProgram:
    return service.required(repo.program(db, program_id))


@router.patch(
    "/admin/voucher-programs/{program_id}",
    response_model=ProgramDTO,
    dependencies=mutation,
)
def update_program(
    program_id: UUID,
    data: ProgramPatch,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> VoucherProgram:
    return service.save_program(db, user.id, data, program_id)


@router.post(
    "/admin/voucher-programs/{program_id}/releases",
    response_model=ReleaseDTO,
    status_code=201,
    dependencies=[Depends(require_admin), *mutation],
)
def create_release(
    program_id: UUID,
    data: ReleaseInput,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    return service.release_dto(
        db, service.save_release(db, program_id, data, actor=user.id)
    )


@router.get("/admin/voucher-releases", response_model=Page[ReleaseDTO])
def releases(
    channel: Channel | None = None,
    status: ReleaseStatus | None = None,
    program_id: UUID | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    return service.release_page(db, user, channel, status, program_id, page, page_size)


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
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    row = service.required(repo.release(db, release_id))
    return service.release_dto(
        db, service.save_release(db, row.program_id, data, release_id, actor=user.id)
    )


@router.patch(
    "/admin/voucher-releases/{release_id}/assignment",
    response_model=ReleaseDTO,
    dependencies=[Depends(require_admin), *mutation],
)
def assignment(
    release_id: UUID,
    data: AssignmentInput,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    return service.release_dto(
        db,
        service.assign(db, release_id, data.assigned_staff_id, data.version, user.id),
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
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    row = service.publish(
        db,
        release_id,
        user.id,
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
    user: User = Depends(require_admin),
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
            user.id,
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
    user: User = Depends(require_admin),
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
            user.id,
        ),
    )


@router.get("/operations/voucher-releases", response_model=Page[ReleaseDTO])
def operations(
    channel: Channel | None = None,
    status: ReleaseStatus | None = None,
    program_id: UUID | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(operator),
    db: Session = Depends(get_db),
) -> dict:
    return service.release_page(db, user, channel, status, program_id, page, page_size)


@router.get("/operations/voucher-releases/{release_id}", response_model=ReleaseDTO)
def operation(
    release_id: UUID, user: User = Depends(operator), db: Session = Depends(get_db)
) -> ReleaseDTO:
    return service.release_dto(
        db, service.scoped_release(db, release_id, user), staff=not user.admin
    )


@router.post(
    "/operations/voucher-releases/{release_id}/pause",
    response_model=ReleaseDTO,
    dependencies=mutation,
)
def pause(
    release_id: UUID,
    data: TransitionInput,
    user: User = Depends(operator),
    db: Session = Depends(get_db),
) -> ReleaseDTO:
    row = service.scoped_release(db, release_id, user, lock=True)
    return service.release_dto(
        db,
        service.transition(db, row, data.version, "pause", data.reason, user.id),
        staff=not user.admin,
    )
