"""Repositories for A01 customers and G02 internal_accounts (ERD v7)."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.codes import next_customer_code, next_employee_code
from app.modules.users.models import Customer, InternalAccount


# ---------------------------------------------------------------------------
# A01 · Customer queries
# ---------------------------------------------------------------------------
def get_customer_by_id(db: Session, customer_id: UUID) -> Customer | None:
    return db.get(Customer, customer_id)


def get_customer_by_username(db: Session, username: str) -> Customer | None:
    normalized = username.strip().lower()
    stmt = select(Customer).where(func.lower(Customer.username) == normalized)
    return db.scalars(stmt).first()


def get_customer_by_email(db: Session, email: str) -> Customer | None:
    normalized = email.strip().lower()
    stmt = select(Customer).where(func.lower(Customer.email) == normalized)
    return db.scalars(stmt).first()


def create_customer(
    db: Session,
    *,
    username: str | None,
    password_hash: str | None,
    full_name: str | None,
    email: str | None,
    phone: str | None = None,
    status: str = "ACTIVE",
    verified: bool = False,
) -> Customer:
    now = datetime.now(UTC)
    customer = Customer(
        customer_code=next_customer_code(db),
        username=username,
        password_hash=password_hash,
        full_name=full_name,
        email=email,
        phone=phone or None,
        status=status,
        version=1,
        email_verified_at=now if (verified and email) else None,
        created_at=now,
        updated_at=now,
    )
    db.add(customer)
    db.flush()
    return customer


# ---------------------------------------------------------------------------
# G02 · InternalAccount (STAFF / ADMIN) queries
# ---------------------------------------------------------------------------
def get_internal_by_id(db: Session, account_id: UUID) -> InternalAccount | None:
    return db.get(InternalAccount, account_id)


def get_internal_by_username(db: Session, username: str) -> InternalAccount | None:
    normalized = username.strip().lower()
    stmt = select(InternalAccount).where(
        func.lower(InternalAccount.username) == normalized
    )
    return db.scalars(stmt).first()


def get_internal_by_email(db: Session, email: str) -> InternalAccount | None:
    normalized = email.strip().lower()
    stmt = select(InternalAccount).where(
        func.lower(InternalAccount.email) == normalized
    )
    return db.scalars(stmt).first()


def create_internal_account(
    db: Session,
    *,
    role_code: str,
    created_by: UUID | None,
    username: str,
    email: str,
    full_name: str,
    password_hash: str | None = None,
    phone: str | None = None,
    status: str = "INVITED",
    verified: bool = False,
) -> InternalAccount:
    now = datetime.now(UTC)
    role = role_code.upper()
    account = InternalAccount(
        employee_code=next_employee_code(db, role),
        role_code=role,
        created_by=created_by,
        username=username,
        email=email,
        password_hash=password_hash,
        full_name=full_name,
        phone=phone or None,
        status=status,
        email_verified_at=now if verified else None,
        version=1,
        created_at=now,
        updated_at=now,
    )
    db.add(account)
    db.flush()
    return account
