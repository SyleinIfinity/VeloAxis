from fastapi import APIRouter

from app.api.health import router as health_router
from app.api.internal import router as internal_router
from app.modules.audit.router import router as audit_router
from app.modules.auth.router import router as auth_router
from app.modules.auth.security_router import router as security_router
from app.modules.cart.router import router as cart_router
from app.modules.catalog.router import router as catalog_router
from app.modules.chatbot.router import router as chatbot_router
from app.modules.inventory.router import router as inventory_router
from app.modules.media.router import router as media_router
from app.modules.notifications.router import router as notifications_router
from app.modules.operations.router import router as operations_router
from app.modules.orders.router import router as orders_router
from app.modules.payments.events_router import router as events_router
from app.modules.reporting.router import router as reporting_router
from app.modules.staff.router import router as staff_router
from app.modules.support.router import router as support_router
from app.modules.users.account_router import router as account_router
from app.modules.users.admin_router import router as customers_router
from app.modules.users.router import router as users_router
from app.modules.vouchers.router import router as vouchers_router

router = APIRouter()
router.include_router(health_router)
router.include_router(internal_router)
router.include_router(events_router)
router.include_router(auth_router)
router.include_router(users_router)
router.include_router(security_router)
router.include_router(account_router)
router.include_router(customers_router)
router.include_router(staff_router)
router.include_router(support_router)
router.include_router(media_router)
router.include_router(catalog_router)
router.include_router(cart_router)
router.include_router(inventory_router)
router.include_router(vouchers_router)
router.include_router(notifications_router)
router.include_router(orders_router)
router.include_router(operations_router)
router.include_router(chatbot_router)
router.include_router(reporting_router)
router.include_router(audit_router)
