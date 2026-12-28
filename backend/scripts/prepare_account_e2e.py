"""Prepare synthetic fixtures only in the explicitly named, isolated E2E DB (ERD v7)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import text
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
from app.modules.inventory.models import Inventory, InventoryReservation
from app.modules.orders.models import Order, OrderItem, OrderStatusHistory
from app.modules.users.models import Customer, InternalAccount
from scripts.isolated_db import isolated_dsn, migrate_test_db

ORDER_ID = UUID("03000000-0000-0000-0000-000000000001")
OWNER_ID = UUID("03000000-0000-0000-0000-000000000002")


def test_dsn() -> str:
    return isolated_dsn("ACCOUNT_E2E_DATABASE_URL")


def prepare() -> None:
    migrate_test_db("ACCOUNT_E2E_DATABASE_URL")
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
            username="account-e2e-admin",
            email="account-e2e-admin@example.test",
            password_hash=hash_password("E2eAccount123!"),
            full_name="Quản trị E2E",
            status="ACTIVE",
            email_verified_at=now,
        )
        owner = Customer(
            id=OWNER_ID,
            customer_code=next_customer_code(db),
            username="account-e2e",
            password_hash=hash_password("E2eAccount123!"),
            full_name="Khách E2E",
            email="account-e2e@example.test",
            phone="0900000000",
            status="ACTIVE",
            email_verified_at=now,
        )
        other = Customer(
            customer_code=next_customer_code(db),
            username="account-other",
            password_hash=hash_password("E2eAccount123!"),
            full_name="Khách khác",
            email="account-other@example.test",
            phone=None,
            status="ACTIVE",
            email_verified_at=now,
        )
        db.add_all([admin, owner, other])
        db.flush()

        cat = Category(
            id="road",
            category_code=next_category_code(db),
            kind="BIKE",
            name="Xe đạp",
            slug="road",
            is_active=True,
        )
        db.add(cat)
        db.flush()

        prod = Product(
            id="veloaxis-r1",
            product_code=next_product_code(db),
            category_id=cat.id,
            kind="BIKE",
            name="VeloAxis R1",
            slug="veloaxis-r1",
            description="Fixture E2E",
            specifications={},
            status="ACTIVE",
            created_by=admin.id,
            updated_by=admin.id,
        )
        db.add(prod)
        db.flush()

        variant = ProductVariant(
            id="r1-green-m",
            product_id=prod.id,
            sku="r1-green-m",
            color="Xanh",
            size="M",
            option_values={},
            option_key="color=xanh|size=m",
            specifications={},
            list_price=20_900_000,
            status="ACTIVE",
        )
        db.add(variant)
        db.flush()

        db.add(Inventory(variant_id=variant.id, on_hand=10, reserved=1))
        db.flush()

        order = Order(
            id=ORDER_ID,
            customer_id=OWNER_ID,
            status="PENDING_PAYMENT",
            customer_name="Khách E2E",
            customer_phone="0900000000",
            customer_email="account-e2e@example.test",
            shipping_address={
                "province_code": "01",
                "province_name": "Thành phố Hà Nội",
                "ward_code": "00004",
                "ward_name": "Phường Ba Đình",
                "street_address": "12 Lê Lợi",
                "full_address": "12 Lê Lợi, Phường Ba Đình, Thành phố Hà Nội",
            },
            payment_method="STRIPE",
            subtotal_amount=20_900_000,
            discount_amount=0,
            shipping_fee=0,
            total_amount=20_900_000,
            idempotency_key=str(ORDER_ID),
            request_hash=str(ORDER_ID),
            payment_deadline=now + timedelta(minutes=30),
        )
        db.add(order)
        db.flush()

        db.add(
            OrderItem(
                order_id=ORDER_ID,
                variant_id="r1-green-m",
                sku="r1-green-m",
                product_name="VeloAxis R1",
                variant_snapshot={
                    "product_id": "veloaxis-r1",
                    "color": "Xanh",
                    "size": "M",
                    "image": "/catalog/photos/r1-green.png",
                },
                unit_price=20_900_000,
                quantity=1,
            )
        )
        db.flush()

        db.add(
            InventoryReservation(
                order_id=ORDER_ID,
                variant_id="r1-green-m",
                status="RESERVED",
                expires_at=now + timedelta(minutes=30),
            )
        )
        db.add(
            OrderStatusHistory(
                order_id=ORDER_ID,
                actor_type="SYSTEM",
                from_status=None,
                to_status="PENDING_PAYMENT",
            )
        )
        db.commit()
    engine.dispose()
    print("Prepared isolated account E2E fixtures")


if __name__ == "__main__":
    prepare()
