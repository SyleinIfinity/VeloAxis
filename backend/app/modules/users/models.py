import uuid
from typing import Literal

from sqlalchemy import Boolean, String, Text, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )
    username: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    password: Mapped[str | None] = mapped_column(Text, nullable=True)
    name: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)
    email: Mapped[str | None] = mapped_column(Text, unique=True, nullable=True)
    phone: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    admin: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    role: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="CUSTOMER",
        server_default=text("'CUSTOMER'"),
    )
    verified: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    avatar: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)


def user_role(user: User) -> Literal["CUSTOMER", "STAFF", "ADMIN"]:
    """Legacy admin flag remains authoritative; clients cannot supply this value."""
    if user.admin:
        return "ADMIN"
    return "STAFF" if user.role == "STAFF" else "CUSTOMER"
