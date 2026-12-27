"""Prepare synthetic fixtures only in the explicitly named, isolated E2E DB."""

import os
from pathlib import Path
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.session import database_engine
from app.modules.users.models import User

ORDER_ID = UUID("03000000-0000-0000-0000-000000000001")
OWNER_ID = UUID("03000000-0000-0000-0000-000000000002")


def test_dsn() -> str:
    dsn = os.environ.get("ACCOUNT_E2E_DATABASE_URL", "")
    if not dsn:
        raise RuntimeError("Set ACCOUNT_E2E_DATABASE_URL to the isolated E2E DB")
    url = make_url(dsn)
    if (
        url.host not in {"127.0.0.1", "localhost"}
        or url.database != "veloaxis_account03_e2e_test"
    ):
        raise RuntimeError(
            "Account E2E accepts only loopback/veloaxis_account03_e2e_test"
        )
    return dsn


def prepare() -> None:
    engine = database_engine(test_dsn(), migration=True)
    with engine.begin() as conn:
        if conn.execute(text("SELECT to_regclass('public.users')")).scalar() is None:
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
            text("INSERT INTO categories(id,name,slug) VALUES ('road','Xe đạp','road')")
        )
        conn.execute(
            text(
                "INSERT INTO products(id,name,category,description,specs,slug,status) VALUES ('veloaxis-r1','VeloAxis R1','road','Fixture E2E','{}','veloaxis-r1','ACTIVE')"
            )
        )
        conn.execute(
            text(
                "INSERT INTO product_variants(id,product,color,size,image,price,original,sku,option_key,list_price) VALUES ('r1-green-m','veloaxis-r1','Xanh','M','/catalog/photos/r1-green.png',20900000,21900000,'r1-green-m','option',21900000)"
            )
        )
        conn.execute(text("INSERT INTO inventories(id,stock) VALUES ('r1-green-m',10)"))
    with Session(engine) as db:
        db.add_all(
            [
                User(
                    id=OWNER_ID,
                    username="account-e2e",
                    password=hash_password("E2eAccount123!"),
                    name="Khách E2E",
                    email="account-e2e@example.test",
                    phone="0900000000",
                    admin=False,
                    verified=False,
                ),
                User(
                    username="catalog-admin",
                    password=hash_password("CatalogE2e123!"),
                    admin=True,
                ),
                User(
                    username="account-other",
                    password=hash_password("E2eAccount123!"),
                    name="Khách khác",
                    email="account-other@example.test",
                    phone="",
                    admin=False,
                    verified=False,
                ),
            ]
        )
        db.flush()
        db.execute(
            text("""INSERT INTO orders(id,owner,recipient,address,phone,total,subtotal_amount,request_id)
            VALUES (:id,:owner,'Khách E2E','12 Lê Lợi, Phường Ba Đình, Thành phố Hà Nội','0900000000',20900000,20900000,:id)"""),
            {"id": ORDER_ID, "owner": OWNER_ID},
        )
        db.execute(
            text(
                "INSERT INTO order_items(order_id,sku,price,qty,name,color,size,image,product) VALUES (:id,'r1-green-m',20900000,1,'VeloAxis R1','Xanh','M','/catalog/photos/r1-green.png','veloaxis-r1')"
            ),
            {"id": ORDER_ID},
        )
        db.execute(
            text(
                "INSERT INTO inventory_reservations(order_id,sku) VALUES (:id,'r1-green-m')"
            ),
            {"id": ORDER_ID},
        )
        db.execute(
            text(
                "INSERT INTO order_status_history(order_id,state) VALUES (:id,'pending')"
            ),
            {"id": ORDER_ID},
        )
        db.commit()
    engine.dispose()
    print("Prepared isolated account E2E fixtures")


if __name__ == "__main__":
    prepare()
