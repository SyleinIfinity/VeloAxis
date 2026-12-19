"""Service-to-service router. Register handlers with service authentication."""

from fastapi import APIRouter

router = APIRouter(prefix="/internal/v1", include_in_schema=False)
