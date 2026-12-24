from threading import Lock
from time import monotonic

import httpx
from fastapi import HTTPException, Request
from pydantic import BaseModel, Field, ValidationError

from app.core.config import Settings


class Ward(BaseModel):
    code: str = Field(pattern=r"^\d{5}$")
    name: str = Field(min_length=1)


class Province(BaseModel):
    code: str = Field(pattern=r"^\d{2}$")
    name: str = Field(min_length=1)
    wards: list[Ward] = Field(min_length=1)


def parse_directory(payload: object) -> list[Province]:
    if not isinstance(payload, list) or not payload:
        raise ValueError("Empty province directory")
    provinces = [
        Province(
            code=str(item["code"]).zfill(2),
            name=item["name"],
            wards=[
                Ward(code=str(ward["code"]).zfill(5), name=ward["name"])
                for ward in item["wards"]
            ],
        )
        for item in payload
    ]
    if len({p.code for p in provinces}) != len(provinces):
        raise ValueError("Duplicate province code")
    for province in provinces:
        if len({w.code for w in province.wards}) != len(province.wards):
            raise ValueError("Duplicate ward code")
    return provinces


class LocationsCache:
    def __init__(self) -> None:
        self._lock = Lock()
        self._items: list[Province] = []
        self._until = 0.0

    def get(self, settings: Settings) -> list[Province]:
        with self._lock:
            if self._items and monotonic() < self._until:
                return self._items
            try:
                response = httpx.get(
                    settings.provinces_api_url,
                    timeout=settings.provinces_timeout_seconds,
                    follow_redirects=False,
                )
                response.raise_for_status()
                items = parse_directory(response.json())
            except (
                httpx.HTTPError,
                ValueError,
                TypeError,
                KeyError,
                ValidationError,
            ):
                raise HTTPException(
                    503, "Chưa tải được danh mục tỉnh/phường. Vui lòng thử lại."
                ) from None
            self._items = items
            self._until = monotonic() + settings.provinces_cache_ttl_seconds
            return items


def get_locations(request: Request) -> list[Province]:
    # Resolved before the auth/DB dependencies on address writes.
    return request.app.state.locations_cache.get(request.app.state.settings)
