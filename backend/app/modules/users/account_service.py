from collections.abc import Mapping
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.integrations.locations import Province
from app.modules.auth import repository as auth_repo
from app.modules.catalog import service as catalog_service
from app.modules.media import service as media_service
from app.modules.users import account_repository as repo
from app.modules.users.account_schemas import AddressDTO, AddressInput, FavoriteDTO
from app.modules.users.schemas import DefaultAddress


def address_dto(row: Mapping[str, Any]) -> AddressDTO:
    return AddressDTO(
        id=row["id"],
        recipient_name=row.get("recipient_name"),
        recipient_phone=row.get("recipient_phone"),
        address_line=row["address_line"],
        province_code=row["province_code"],
        province_name=row["province_name"],
        ward_code=row["ward_code"],
        ward_name=row["ward_name"],
        is_default=row["is_default"],
        created_at=row["created_at"],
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
        "province_name": province.name,
        "ward_name": ward.name,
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
    rows = repo.favorites(db, owner)
    public = catalog_service.get_public_skus(db, [row["variant_id"] for row in rows])
    return [
        FavoriteDTO.model_validate({**row, "image": public[row["variant_id"]].image})
        for row in rows
        if row["variant_id"] in public
    ]


def save_favorite(db: Session, owner: UUID, variant_id: str, *, saving: bool) -> None:
    if saving and variant_id not in catalog_service.get_public_skus(db, [variant_id]):
        raise HTTPException(404, "Không tìm thấy phiên bản sản phẩm.")
    repo.favorite(db, owner, variant_id, saving=saving)
    db.commit()


def change_avatar(db: Session, owner: UUID, asset_id: UUID | None) -> list[UUID]:
    """Gắn hoặc gỡ ảnh đại diện; trả về ảnh cũ cần xóa sau khi đã commit."""
    customer = auth_repo.lock_customer(db, owner)
    if customer is None or customer.status != "ACTIVE":
        raise HTTPException(403, "Tài khoản khách hàng đang bị khóa hoặc đã thu hồi.")
    old = customer.avatar_asset_id
    if asset_id == old:
        return []
    if asset_id is not None:
        media_service.lock_private_asset(db, asset_id, customer_id=owner)
    customer.avatar_asset_id = asset_id
    customer.version += 1
    customer.updated_at = datetime.now(UTC)
    queued = media_service.queue_unreferenced(db, [old] if old else [])
    db.commit()
    return queued
