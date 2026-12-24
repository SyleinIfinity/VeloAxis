from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.modules.users.schemas import DefaultAddress


class AddressInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    address_line: str = Field(min_length=3, max_length=300)
    province_code: str = Field(pattern=r"^\d{2}$")
    ward_code: str = Field(pattern=r"^\d{5}$")


class AddressDTO(DefaultAddress):
    is_default: bool
    created_at: datetime


class FavoriteDTO(BaseModel):
    variant_id: str
    product_slug: str
    product_name: str
    color: str
    size: str
    image: str
    unit_price: int
    list_price: int
    in_stock: bool
