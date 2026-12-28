"""Synthetic voucher E2E fixtures refactored for ERD v7. Restricted to one local DB."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import select, text
from sqlalchemy.orm import Session

import app.db.registry  # noqa: F401
from app.core.codes import (
    next_category_code,
    next_customer_code,
    next_employee_code,
    next_product_code,
)
from app.core.security import hash_password
from app.db.session import database_engine
from app.modules.catalog.models import Category, Product, ProductVariant
from app.modules.inventory.models import Inventory
from app.modules.users.models import Customer, InternalAccount
from app.modules.vouchers import service
from app.modules.vouchers.models import CustomerVoucher
from app.modules.vouchers.schemas import ProgramInput, PublishInput, ReleaseInput
from scripts.isolated_db import isolated_dsn, migrate_test_db


def test_dsn() -> str:
    return isolated_dsn("VOUCHERS_E2E_DATABASE_URL")


def prepare() -> None:
    migrate_test_db("VOUCHERS_E2E_DATABASE_URL")
    engine = database_engine(test_dsn(), migration=True)
    with engine.begin() as conn:
        conn.execute(
            text(
                "TRUNCATE customers, internal_accounts, products, categories, brands "
                "RESTART IDENTITY CASCADE"
            )
        )
    now = datetime.now(UTC)
    with Session(engine) as db:
        admin = InternalAccount(
            employee_code=next_employee_code(db, "ADMIN"),
            role_code="ADMIN",
            username="voucher-admin",
            email="voucher-admin@example.test",
            password_hash=hash_password("E2eVoucher123!"),
            full_name="Quản trị Voucher",
            status="ACTIVE",
            email_verified_at=now,
        )
        customer = Customer(
            customer_code=next_customer_code(db),
            username="voucher-e2e",
            email="voucher-e2e@example.test",
            password_hash=hash_password("E2eVoucher123!"),
            full_name="Khách kiểm thử Voucher",
            status="ACTIVE",
            email_verified_at=now,
        )
        other = Customer(
            customer_code=next_customer_code(db),
            username="voucher-other",
            email="voucher-other@example.test",
            password_hash=hash_password("E2eVoucher123!"),
            full_name="Khách khác",
            status="ACTIVE",
            email_verified_at=now,
        )
        db.add_all([admin, customer, other])
        db.flush()

        cat = Category(
            id="voucher-bike",
            category_code=next_category_code(db),
            kind="BIKE",
            name="Xe đạp kiểm thử",
            slug="voucher-bike",
            is_active=True,
        )
        db.add(cat)
        db.flush()

        for name, price in (
            ("Xe đạp kiểm thử voucher", 3_000_000),
            ("Xe đạp hành trình voucher", 5_000_000),
        ):
            key = f"voucher-bike-{price}"
            prod = Product(
                id=key,
                product_code=next_product_code(db),
                category_id=cat.id,
                kind="BIKE",
                name=name,
                slug=key,
                description="Fixture kiểm thử voucher",
                specifications={},
                status="ACTIVE",
                created_by=admin.id,
                updated_by=admin.id,
            )
            db.add(prod)
            db.flush()
            db.add(
                ProductVariant(
                    id=key,
                    product_id=prod.id,
                    sku=key,
                    color="Đen",
                    size="M",
                    option_values={},
                    option_key="color=đen|size=m",
                    specifications={},
                    list_price=price,
                    status="ACTIVE",
                )
            )
            db.flush()
            db.add(Inventory(variant_id=key, on_hand=10, reserved=0))

        db.commit()

        specs = [
            ("Khởi động hành trình", "FIXED", 300_000, None, 2_000_000, 100),
            ("Lăn bánh cùng VeloAxis", "PERCENT", 10, 500_000, 1_000_000, 60),
            ("Sẵn sàng khám phá", "PERCENT", 15, 250_000, 500_000, 50),
            ("Thêm một chuyến đi", "FIXED", 100_000, None, 500_000, 1),
            ("Ưu đãi tặng riêng", "FIXED", 200_000, None, 1_000_000, 10),
        ]
        for index, (title, kind, value, cap, minimum, quota) in enumerate(specs):
            program = service.save_program(
                db,
                admin,
                ProgramInput(
                    name=title,
                    description=(
                        "Áp dụng trên tiền hàng đủ điều kiện. "
                        "Mỗi khách nhận một lượt; không giảm phí vận chuyển."
                    ),
                    discount_type=kind,
                    discount_value=value,
                    max_discount_amount=cap,
                    min_spend_amount=minimum,
                    scope_type="ALL",
                    scope_ids=[],
                ),
            )
            release = service.save_release(
                db,
                program.id,
                ReleaseInput(
                    title=title,
                    channel="TARGETED" if index == 4 else "PUBLIC",
                    starts_at=now - timedelta(hours=1),
                    ends_at=now + timedelta(days=index + 2),
                    quota=quota,
                ),
                actor=admin,
            )
            service.publish(
                db,
                release.id,
                admin,
                PublishInput(
                    version=release.version,
                    customer_ids=[customer.id] if index == 4 else [],
                ),
                str(uuid4()),
                "test",
            )
            if index in {2, 3}:
                service.claim(
                    db,
                    release.id,
                    customer.id if index == 2 else other.id,
                )
            if index == 4:
                old = service.save_release(
                    db,
                    program.id,
                    ReleaseInput(
                        title="Ưu đãi hành trình trước",
                        channel="TARGETED",
                        starts_at=now - timedelta(hours=1),
                        ends_at=now + timedelta(days=1),
                        quota=2,
                    ),
                    actor=admin,
                )
                service.publish(
                    db,
                    old.id,
                    admin,
                    PublishInput(version=old.version, customer_ids=[customer.id]),
                    str(uuid4()),
                    "test",
                )
                voucher = db.scalars(
                    select(CustomerVoucher).where(CustomerVoucher.release_id == old.id)
                ).one()
                voucher.issued_at = now - timedelta(days=3)
                voucher.expires_at = now - timedelta(days=1)
                db.commit()
    engine.dispose()
    print("Prepared synthetic voucher fixtures in isolated E2E database")


if __name__ == "__main__":
    prepare()
