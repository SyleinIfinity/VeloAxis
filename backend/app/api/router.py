from fastapi import APIRouter

from app.api.health import router as health_router
from app.api.internal import router as internal_router
from app.modules.auth.router import router as auth_router
from app.modules.auth.security_router import router as security_router
from app.modules.catalog.media import router as catalog_media_router
from app.modules.catalog.router import router as catalog_router
from app.modules.orders.router import router as orders_router
from app.modules.users.account_router import router as account_router
from app.modules.users.router import router as users_router
from app.modules.vouchers.router import router as vouchers_router

router = APIRouter()
router.include_router(health_router)
router.include_router(internal_router)
router.include_router(auth_router)
router.include_router(users_router)
router.include_router(security_router)
router.include_router(account_router)
router.include_router(orders_router)
router.include_router(catalog_router)
router.include_router(catalog_media_router)
router.include_router(vouchers_router)
