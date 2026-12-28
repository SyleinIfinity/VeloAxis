from fastapi import APIRouter

from . import admin_router, customer_router, operations_router

router = APIRouter()
for group in (customer_router, operations_router, admin_router):
    router.include_router(group.router)
