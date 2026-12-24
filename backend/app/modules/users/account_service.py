from collections.abc import Mapping
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.integrations.locations import Province
from app.modules.users import account_repository as repo
from app.modules.users.account_schemas import AddressDTO, AddressInput, FavoriteDTO
from app.modules.users.schemas import DefaultAddress


def address_dto(row: Mapping[str, Any]) -> AddressDTO:
    # Existing schema stores the full label; retain it when a provider changes names.
    parts = row["address"].rsplit(", ", 2)
    return AddressDTO(
        id=row["id"],
        address_line=row["address_line"] or row["address"],
        province_code=row["province_code"] or "",
        ward_code=row["ward_code"] or "",
        province_name=parts[-1] if len(parts) == 3 else "",
        ward_name=parts[-2] if len(parts) == 3 else "",
        is_default=row["is_default"],
        created_at=row["created"],
    )


def get_default_address(db: Session, owner: UUID) -> DefaultAddress | None:
    rows = repo.addresses(db, owner)
    row = next((r for r in rows if r["is_default"]), None)
    return DefaultAddress.model_validate(address_dto(row).model_dump()) if row else None


def list_addresses(db: Session, owner: UUID) -> list[AddressDTO]:
    return [address_dto(row) for row in repo.addresses(db, owner)]


def require_address(db: Session, owner: UUID, address_id: UUID) -> Mapping[str, Any]:
    row = repo.address(db, owner, address_id)
    if row is None:
        raise HTTPException(404, "Không tìm thấy địa chỉ.")
    return row


def save_address(
    db: Session,
    owner: UUID,
    payload: AddressInput,
    directory: list[Province],
    address_id: UUID | None = None,
) -> AddressDTO:
    province = next((p for p in directory if p.code == payload.province_code), None)
    ward = (
        next((w for w in province.wards if w.code == payload.ward_code), None)
        if province
        else None
    )
    if not province or not ward:
        raise HTTPException(422, "Phường/xã không thuộc tỉnh/thành phố đã chọn.")
    repo.lock_owner(db, owner)
    if address_id:
        require_address(db, owner, address_id)
    values = payload.model_dump() | {
        "owner": owner,
        "id": address_id,
        "address": f"{payload.address_line}, {ward.name}, {province.name}",
        "is_default": not repo.addresses(db, owner),
    }
    saved = repo.save_address(db, values, creating=address_id is None)
    result = address_dto(require_address(db, owner, saved))
    db.commit()
    return result


def change_default(db: Session, owner: UUID, address_id: UUID) -> AddressDTO:
    repo.lock_owner(db, owner)
    require_address(db, owner, address_id)
    repo.set_default(db, owner, address_id)
    result = address_dto(require_address(db, owner, address_id))
    db.commit()
    return result


def delete_address(db: Session, owner: UUID, address_id: UUID) -> None:
    repo.lock_owner(db, owner)
    row = require_address(db, owner, address_id)
    repo.delete_address(db, owner, address_id)
    remaining = repo.addresses(db, owner)
    if row["is_default"] and remaining:
        repo.set_default(db, owner, remaining[0]["id"])
    db.commit()


def list_favorites(db: Session, owner: UUID) -> list[FavoriteDTO]:
    return [FavoriteDTO.model_validate(row) for row in repo.favorites(db, owner)]


def save_favorite(db: Session, owner: UUID, sku: str, *, saving: bool) -> None:
    if saving and not repo.variant_exists(db, sku):
        raise HTTPException(404, "Không tìm thấy phiên bản sản phẩm.")
    repo.favorite(db, owner, sku, saving=saving)
    db.commit()
