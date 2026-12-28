"""New fixture rows only. The other suites may be using the same seeded SKUs."""

from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.catalog.models import Product, ProductVariant
from app.modules.inventory.service import initialize_stock
from app.modules.orders.models import Order, OrderItem
from app.modules.users.models import Customer, InternalAccount


def variant(db: Session, admin: InternalAccount, stock: int = 5) -> ProductVariant:
    sku = "QA-" + uuid4().hex
    product_id = db.scalar(
        select(Product.id).where(Product.status == "ACTIVE").order_by(Product.id)
    )
    assert product_id
    item = ProductVariant(
        id=sku,
        product_id=product_id,
        sku=sku,
        option_key=sku,
        color="Cam",
        size="L",
        list_price=50_000,
    )
    db.add(item)
    db.flush()
    initialize_stock(db, variant_id=sku, initial_stock=stock, actor=admin)
    return item


def order_for(
    db: Session,
    item: ProductVariant,
    qty: int = 1,
    *,
    created: datetime | None = None,
    method: str = "STRIPE",
    status: str = "PENDING_PAYMENT",
    discount: int = 0,
    shipping: int = 0,
) -> Order:
    now = created or datetime.now(UTC)
    customer_id = db.scalar(select(Customer.id).order_by(Customer.id))
    assert customer_id
    subtotal = item.list_price * qty
    order = Order(
        customer_id=customer_id,
        customer_name="Khách kiểm thử",
        customer_phone="0900000000",
        customer_email="fixture@example.invalid",
        shipping_address={},
        payment_method=method,
        status=status,
        subtotal_amount=subtotal,
        discount_amount=discount,
        shipping_fee=shipping,
        total_amount=subtotal - discount + shipping,
        idempotency_key=uuid4().hex,
        request_hash=uuid4().hex,
        payment_deadline=now + timedelta(minutes=35),
        created_at=now,
    )
    db.add(order)
    db.flush()
    db.add(
        OrderItem(
            order_id=order.id,
            variant_id=item.id,
            sku=item.sku,
            product_name="Phụ kiện kiểm thử",
            variant_snapshot={"product_id": item.product_id},
            unit_price=item.list_price,
            quantity=qty,
        )
    )
    db.flush()
    return order
