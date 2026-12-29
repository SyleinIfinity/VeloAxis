"""Alembic metadata registry covering ERD v7 plus the approved Task 05 inbox (43 tables)."""

from app.db.base import Base
from app.modules.audit import models as audit_models  # noqa: F401
from app.modules.auth import models as auth_models  # noqa: F401
from app.modules.cart import models as cart_models  # noqa: F401
from app.modules.catalog import models as catalog_models  # noqa: F401
from app.modules.chatbot import models as chatbot_models  # noqa: F401
from app.modules.inventory import models as inventory_models  # noqa: F401
from app.modules.media import models as media_models  # noqa: F401
from app.modules.notifications import models as notifications_models  # noqa: F401
from app.modules.operations import models as operations_models  # noqa: F401
from app.modules.orders import models as orders_models  # noqa: F401
from app.modules.payments import models as payments_models  # noqa: F401
from app.modules.support import models as support_models  # noqa: F401
from app.modules.users import models as users_models  # noqa: F401
from app.modules.vouchers import models as vouchers_models  # noqa: F401

metadata = Base.metadata
