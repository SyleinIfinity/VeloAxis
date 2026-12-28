"""Shared pagination helpers across backend modules."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class PageResult[T]:
    items: list[T]
    page: int
    page_size: int
    total: int


def offset_for(page: int, page_size: int) -> int:
    return max(0, (page - 1) * page_size)
