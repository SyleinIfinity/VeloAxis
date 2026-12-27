"""Synthetic voucher fixtures. Destructive setup is restricted to one local DB."""

import os
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.session import database_engine
from app.modules.users.models import User
from app.modules.vouchers import service
from app.modules.vouchers.models import UserVoucher
from app.modules.vouchers.schemas import ProgramInput, PublishInput, ReleaseInput


def test_dsn() -> str:
    value = os.environ.get("VOUCHERS_E2E_DATABASE_URL", "")
    if not value:
        raise RuntimeError(
            "Set VOUCHERS_E2E_DATABASE_URL to an isolated local database"
        )
    url = make_url(value)
    if (
        url.host not in {"127.0.0.1", "localhost"}
        or url.database != "veloaxis_vouchers04_e2e_test"
    ):
        raise RuntimeError(
            "Voucher E2E accepts only loopback/veloaxis_vouchers04_e2e_test"
        )
    return value


def prepare() -> None:
    engine = database_engine(test_dsn(), migration=True)
    with engine.begin() as conn:
        if conn.scalar(text("SELECT to_regclass('public.users')")) is None:
            raw = conn.connection.driver_connection
            assert raw is not None
            with raw.cursor() as cursor:
                cursor.execute(
                    (
                        Path(__file__).resolve().parents[2]
                        / "infrastructure/postgres/Createdb.sql"
                    ).read_text(encoding="utf-8")
                )
        conn.execute(
            text("TRUNCATE users,products,categories,brands RESTART IDENTITY CASCADE")
        )
        conn.execute(
            text(
                "INSERT INTO categories(id,name,slug) VALUES ('voucher-bike','Xe đạp kiểm thử','voucher-bike')"
            )
        )
        for name, price in (
            ("Xe đạp kiểm thử voucher", 3000000),
            ("Xe đạp hành trình voucher", 5000000),
        ):
            key = "voucher-bike-" + str(price)
            conn.execute(
                text("""INSERT INTO products(id,name,category,description,specs,slug,status)
                VALUES (CAST(:id AS text),:name,'voucher-bike','Fixture kiểm thử voucher','{}',CAST(:id AS text),'ACTIVE')"""),
                {"id": key, "name": name},
            )
            conn.execute(
                text("""INSERT INTO product_variants(id,product,color,size,image,price,original,sku,option_key,list_price)
                VALUES (CAST(:id AS text),CAST(:id AS text),'Đen','M','/catalog/photos/r1-green.png',:price,:price,CAST(:id AS text),'black-m',:price)"""),
                {"id": key, "price": price},
            )
            conn.execute(
                text("INSERT INTO inventories(id,stock) VALUES (:id,10)"), {"id": key}
            )
    with Session(engine) as db:
        admin = User(
            username="voucher-admin",
            admin=True,
            role="ADMIN",
            verified=True,
            email="voucher-admin@example.test",
        )
        customer = User(
            username="voucher-e2e",
            name="Khách kiểm thử Voucher",
            password=hash_password("E2eVoucher123!"),
            email="voucher-e2e@example.test",
            verified=True,
        )
        other = User(
            username="voucher-other",
            name="Khách khác",
            password=hash_password("E2eVoucher123!"),
            email="voucher-other@example.test",
            verified=True,
        )
        db.add_all([admin, customer, other])
        db.commit()
        specs = [
            ("Khởi động hành trình", "FIXED", 300000, None, 2000000, 100),
            ("Lăn bánh cùng VeloAxis", "PERCENT", 10, 500000, 1000000, 60),
            ("Sẵn sàng khám phá", "PERCENT", 15, 250000, 500000, 50),
            ("Thêm một chuyến đi", "FIXED", 100000, None, 500000, 1),
            ("Ưu đãi tặng riêng", "FIXED", 200000, None, 1000000, 10),
        ]
        for index, (title, kind, value, cap, minimum, quota) in enumerate(specs):
            program = service.save_program(
                db,
                admin.id,
                ProgramInput(
                    name=title,
                    description="Áp dụng trên tiền hàng đủ điều kiện. Mỗi khách nhận một lượt; không giảm phí vận chuyển.",
                    discount_type=kind,
                    discount_value=value,
                    max_discount_amount=cap,
                    min_spend_amount=minimum,
                ),
            )
            release = service.save_release(
                db,
                program.id,
                ReleaseInput(
                    title=title,
                    channel="TARGETED" if index == 4 else "PUBLIC",
                    starts_at=datetime.now(UTC) - timedelta(hours=1),
                    ends_at=datetime.now(UTC) + timedelta(days=index + 2),
                    quota=quota,
                ),
            )
            service.publish(
                db,
                release.id,
                admin.id,
                PublishInput(
                    version=1, customer_ids=[customer.id] if index == 4 else []
                ),
                str(uuid4()),
                "test",
            )
            if index in {2, 3}:
                service.claim(db, release.id, customer.id if index == 2 else other.id)
            if index == 4:
                # Additional terminal voucher fixture, independent release.
                old = service.save_release(
                    db,
                    program.id,
                    ReleaseInput(
                        title="Ưu đãi hành trình trước",
                        channel="TARGETED",
                        starts_at=datetime.now(UTC) - timedelta(hours=1),
                        ends_at=datetime.now(UTC) + timedelta(days=1),
                        quota=2,
                    ),
                )
                service.publish(
                    db,
                    old.id,
                    admin.id,
                    PublishInput(version=1, customer_ids=[customer.id]),
                    str(uuid4()),
                    "test",
                )
                voucher = db.query(UserVoucher).filter_by(release_id=old.id).one()
                voucher.issued_at = datetime.now(UTC) - timedelta(days=3)
                voucher.expires_at = datetime.now(UTC) - timedelta(days=1)
                db.commit()
    engine.dispose()
    print("Prepared synthetic voucher fixtures in isolated E2E database")


if __name__ == "__main__":
    prepare()
