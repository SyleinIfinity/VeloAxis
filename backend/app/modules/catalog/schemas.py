"""Catalog & Inventory Pydantic schemas (PR #26 Catalog + ERD v7 business codes)."""

from __future__ import annotations

from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    JsonValue,
    ValidationError,
    model_validator,
)
from pydantic_core import InitErrorDetails, PydanticCustomError

Kind = Literal["BIKE", "ACCESSORY"]
ProductStatus = Literal["DRAFT", "ACTIVE", "HIDDEN", "DISCONTINUED"]
VariantStatus = Literal["ACTIVE", "HIDDEN", "DISCONTINUED"]
Sort = Literal["newest", "price_asc", "price_desc", "name_asc"]
Name = Annotated[str, Field(min_length=1, max_length=160)]
Slug = Annotated[str, Field(max_length=180, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")]
Price = Annotated[int, Field(strict=True, gt=0, le=9007199254740991)]
Sku = Annotated[str, Field(min_length=1, max_length=80)]
Option = Annotated[str, Field(max_length=100)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Revision(Input):
    version: int = Field(ge=1)


class CategoryCreate(Input):
    name: Name
    slug: Slug | None = None
    kind: Kind
    parent_id: str | None = None
    description: str = ""
    cover: UUID | None = None
    sort_order: int = Field(default=0, ge=0, le=2147483647)
    is_active: bool = True


class CategoryPatch(Revision):
    name: Name | None = None
    slug: Slug | None = None
    parent_id: str | None = None
    description: str | None = None
    cover: UUID | None = None
    sort_order: int | None = Field(default=None, ge=0, le=2147483647)
    is_active: bool | None = None


class BrandCreate(Input):
    name: Name
    slug: Slug | None = None
    country: str | None = Field(default=None, max_length=100)
    description: str = ""
    logo_asset_id: UUID
    is_active: bool = True


class BrandPatch(Revision):
    name: Name | None = None
    slug: Slug | None = None
    country: str | None = Field(default=None, max_length=100)
    description: str | None = None
    logo_asset_id: UUID | None = None
    is_active: bool | None = None


class ProductCreate(Input):
    name: Name
    slug: Slug | None = None
    kind: Kind
    category_id: str | None = None
    brand_id: str | None = None
    description: str = ""
    specs: dict[str, JsonValue] = Field(default_factory=dict)
    model_name: str | None = Field(default=None, max_length=120)
    model_year: int | None = Field(default=None, ge=1900, le=9999)
    short_description: str | None = Field(default=None, max_length=500)
    warranty_months: int | None = Field(default=None, ge=0, le=2147483647)


class ProductPatch(Revision):
    name: Name | None = None
    slug: Slug | None = None
    category_id: str | None = None
    brand_id: str | None = None
    description: str | None = None
    specs: dict[str, JsonValue] | None = None
    model_name: str | None = Field(default=None, max_length=120)
    model_year: int | None = Field(default=None, ge=1900, le=9999)
    short_description: str | None = Field(default=None, max_length=500)
    warranty_months: int | None = Field(default=None, ge=0, le=2147483647)


class VariantCreate(Input):
    sku: Sku
    list_price: Price
    barcode: str | None = Field(default=None, max_length=32)
    color: Option | None = None
    size: Option | None = None
    option_values: dict[str, JsonValue] = Field(default_factory=dict)
    specs: dict[str, JsonValue] = Field(default_factory=dict)
    status: VariantStatus = "ACTIVE"
    initial_stock: int = Field(default=0, ge=0, le=2147483647)


class VariantPatch(Revision):
    sku: Sku | None = None
    list_price: Price | None = None
    barcode: str | None = Field(default=None, max_length=32)
    color: Option | None = None
    size: Option | None = None
    option_values: dict[str, JsonValue] | None = None
    specs: dict[str, JsonValue] | None = None
    status: VariantStatus | None = None


class ImageAssignment(Input):
    asset_id: UUID
    variant_id: str | None = None
    sort_order: int = Field(
        default_factory=int,
        ge=0,
        le=2147483647,
        description="Nếu bỏ trống, dùng vị trí bắt đầu từ 0 hoặc số trống kế tiếp.",
    )
    is_primary: bool = False
    alt_text: str = Field(default="", max_length=255)


class ReplaceImages(Revision):
    images: list[ImageAssignment] = Field(max_length=50)

    @model_validator(mode="after")
    def validate_images(self) -> ReplaceImages:
        if len({image.asset_id for image in self.images}) != len(self.images):
            raise ValueError("Mỗi ảnh chỉ được gắn một lần.")
        if sum(image.is_primary for image in self.images) > 1:
            raise ValueError("Mỗi sản phẩm chỉ có tối đa một ảnh chính.")
        occupied: set[int] = set()
        errors: list[InitErrorDetails] = []
        for index, image in enumerate(self.images):
            if "sort_order" not in image.model_fields_set:
                continue
            if image.sort_order in occupied:
                errors.append(
                    InitErrorDetails(
                        type=PydanticCustomError(
                            "duplicate_sort_order", "Thứ tự ảnh đã được dùng."
                        ),
                        loc=("images", index, "sort_order"),
                        input=image.sort_order,
                    )
                )
            occupied.add(image.sort_order)
        if errors:
            raise ValidationError.from_exception_data(type(self).__name__, errors)
        for index, image in enumerate(self.images):
            if "sort_order" in image.model_fields_set:
                continue
            order = index
            while order in occupied:
                order += 1
            image.sort_order = order
            occupied.add(order)
        return self


class StockAdjustment(Input):
    delta_on_hand: int = Field(strict=True, ge=-2147483647, le=2147483647)
    reason: Name
    idempotency_key: str = Field(min_length=1, max_length=128)


class CatalogQuery(BaseModel):
    q: str | None = Field(default=None, max_length=200)
    kind: Kind | None = None
    category_id: str | None = None
    brand_id: str | None = None
    price_min: int | None = Field(default=None, ge=0, le=9007199254740991)
    price_max: int | None = Field(default=None, ge=0, le=9007199254740991)
    in_stock: bool | None = None
    color: Option | None = None
    size: Option | None = None
    has_voucher: bool | None = None
    release_id: UUID | None = None
    sort: Sort = "newest"
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=12, ge=1, le=100)

    @model_validator(mode="after")
    def validate_range(self) -> CatalogQuery:
        if (
            self.price_min is not None
            and self.price_max is not None
            and self.price_min > self.price_max
        ):
            raise ValueError("Giá thấp nhất phải nhỏ hơn hoặc bằng giá cao nhất.")
        return self


class PublicCategory(BaseModel):
    id: str
    category_code: str
    name: str
    slug: str
    kind: Kind
    parent_id: str | None
    sort_order: int
    image: str


class Category(PublicCategory):
    cover: UUID | None
    description: str | None
    is_active: bool
    version: int


class PublicBrand(BaseModel):
    id: str
    brand_code: str
    name: str
    slug: str
    country: str | None
    image: str


class Brand(PublicBrand):
    logo_asset_id: UUID
    description: str | None
    is_active: bool
    version: int


class PublicVariant(BaseModel):
    id: str
    sku: str
    barcode: str | None = None
    color: str
    size: str
    list_price: int
    image: str
    in_stock: bool
    option_values: JsonValue
    option_key: str = "DEFAULT"
    specs: JsonValue
    public_release_ids: list[UUID] = Field(default_factory=list)


class PublicSku(BaseModel):
    product_code: str = ""
    id: str
    sku: str
    product_id: str
    product_name: str
    slug: str
    category_id: str
    category_name: str = ""
    brand: str | None = None
    kind: Kind
    color: str
    size: str
    list_price: int
    available: int
    image_asset_id: UUID | None
    image: str


class CatalogItem(BaseModel):
    id: str
    product_code: str
    slug: str
    name: str
    kind: Kind
    brand: str | None
    brand_id: str | None
    category: str
    category_name: str
    primary_image: str
    price_min: int
    price_max: int
    in_stock: bool
    matched_variant_ids: list[str]
    has_voucher: bool
    variants: list[PublicVariant]


class CatalogImage(BaseModel):
    url: str
    variant_id: str | None
    alt_text: str | None
    is_primary: bool


class CatalogDetail(CatalogItem):
    description: str
    specs: JsonValue
    warranty_months: int | None
    images: list[CatalogImage]


class CatalogPage(BaseModel):
    items: list[CatalogItem]
    total: int
    page: int
    pages: int


class AdminVariant(BaseModel):
    id: str
    sku: str
    barcode: str | None = None
    color: str
    size: str
    list_price: int
    status: VariantStatus
    version: int
    option_values: JsonValue
    option_key: str = "DEFAULT"
    specs: JsonValue
    on_hand: int
    reserved: int
    available: int


class AdminImage(CatalogImage):
    asset_id: UUID
    sort_order: int


class AdminProduct(BaseModel):
    id: str
    product_code: str
    slug: str
    name: str
    kind: Kind
    category: str | None
    brand: str | None
    description: str
    specs: JsonValue
    model_name: str | None
    model_year: int | None
    short_description: str | None
    warranty_months: int | None
    source_info: JsonValue
    version: int
    status: ProductStatus
    sku_count: int
    on_hand: int
    reserved: int
    available: int
    variants: list[AdminVariant]
    images: list[AdminImage]


class AdminPage(BaseModel):
    items: list[AdminProduct]
    total: int
    page: int
    pages: int


class Inventory(BaseModel):
    id: str
    on_hand: int
    reserved: int
    available: int
    version: int
    movement_code: str | None = None


class StaffInventoryDTO(BaseModel):
    variant_id: str
    sku: str
    product_id: str
    product_code: str
    product_name: str
    on_hand: int
    reserved: int
    available: int
    version: int


class InventoryIssueRequest(Input):
    reason: str = Field(min_length=5, max_length=500)
