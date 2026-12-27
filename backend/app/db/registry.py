"""Alembic metadata. Import ORM model modules here as they are introduced."""

from app.db.base import Base
from app.modules.auth import models as auth_models  # noqa: F401
from app.modules.users import models as users_models  # noqa: F401
from app.modules.vouchers import models as vouchers_models  # noqa: F401

metadata = Base.metadata
