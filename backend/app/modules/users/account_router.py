from uuid import UUID

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.integrations.locations import Province, get_locations
from app.modules.auth.dependencies import get_current_user
from app.modules.users import account_service as service
from app.modules.users.account_schemas import AddressDTO, AddressInput, FavoriteDTO
from app.modules.users.models import User

router = APIRouter(prefix="/api/v1", tags=["account"])
write = [Depends(customer_mutation)]


@router.get("/locations", response_model=list[Province])
def locations(directory: list[Province] = Depends(get_locations)) -> list[Province]:
    return directory


@router.get("/me/addresses", response_model=list[AddressDTO])
def addresses(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[AddressDTO]:
    return service.list_addresses(db, user.id)


@router.post(
    "/me/addresses", response_model=AddressDTO, status_code=201, dependencies=write
)
def create_address(
    payload: AddressInput,
    directory: list[Province] = Depends(get_locations),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AddressDTO:
    return service.save_address(db, user.id, payload, directory)


@router.put("/me/addresses/{address_id}", response_model=AddressDTO, dependencies=write)
def update_address(
    address_id: UUID,
    payload: AddressInput,
    directory: list[Province] = Depends(get_locations),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AddressDTO:
    return service.save_address(db, user.id, payload, directory, address_id)


@router.put(
    "/me/addresses/{address_id}/default", response_model=AddressDTO, dependencies=write
)
def default_address(
    address_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AddressDTO:
    return service.change_default(db, user.id, address_id)


@router.delete("/me/addresses/{address_id}", status_code=204, dependencies=write)
def delete_address(
    address_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    service.delete_address(db, user.id, address_id)
    return Response(status_code=204)


@router.get("/me/favorites", response_model=list[FavoriteDTO])
def favorites(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[FavoriteDTO]:
    return service.list_favorites(db, user.id)


@router.post("/me/favorites/{variant_id}", status_code=204, dependencies=write)
def save_favorite(
    variant_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    service.save_favorite(db, user.id, variant_id, saving=True)
    return Response(status_code=204)


@router.delete("/me/favorites/{variant_id}", status_code=204, dependencies=write)
def delete_favorite(
    variant_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    service.save_favorite(db, user.id, variant_id, saving=False)
    return Response(status_code=204)
