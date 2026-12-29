"""Exercise historical upgrades on disposable databases owned by this test."""

from contextlib import contextmanager
from uuid import uuid4

import psycopg
import pytest
from alembic.config import Config
from psycopg import sql

from alembic import command
from app.db.session import postgres_url
from scripts.isolated_db import BACKEND


@contextmanager
def disposable_database(test_database_url):
    url = postgres_url(test_database_url.get_secret_value()).set(
        drivername="postgresql"
    )
    name = f"veloaxis_test_{uuid4().hex}"
    identifier = sql.Identifier(name)
    with psycopg.connect(
        url.render_as_string(hide_password=False), autocommit=True
    ) as admin:
        if not admin.execute(
            "SELECT rolcreatedb OR rolsuper FROM pg_roles WHERE rolname=current_user"
        ).fetchone()[0]:
            pytest.skip(
                "Disposable migration tests require CREATEDB on local PostgreSQL"
            )
        admin.execute(sql.SQL("CREATE DATABASE {}").format(identifier))
        try:
            dsn = url.set(database=name).render_as_string(hide_password=False)
            cfg = Config(str(BACKEND / "alembic.ini"))
            cfg.attributes["isolated_dsn"] = dsn
            with psycopg.connect(dsn, autocommit=True) as conn:
                yield cfg, conn
        finally:
            admin.execute(sql.SQL("DROP DATABASE {}").format(identifier))


def structure(conn):
    # PostgreSQL keeps holes in attnum after DROP COLUMN. Compare visible order.
    return (
        conn.execute("""
        SELECT table_name, column_name,
               (row_number() OVER (PARTITION BY table_name ORDER BY ordinal_position))::text, data_type, is_nullable,
               column_default, character_maximum_length::text, is_identity, identity_start
        FROM information_schema.columns WHERE table_schema='public'
        ORDER BY table_name, ordinal_position
    """).fetchall(),
        conn.execute("""
        SELECT conname, conrelid::regclass::text, pg_get_constraintdef(oid)
        FROM pg_constraint WHERE connamespace='public'::regnamespace
        ORDER BY 1, 2
    """).fetchall(),
        conn.execute("""
        SELECT indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY 1
    """).fetchall(),
        conn.execute("""
        SELECT pg_get_triggerdef(oid) FROM pg_trigger
        WHERE NOT tgisinternal AND tgrelid IN
            (SELECT oid FROM pg_class WHERE relnamespace='public'::regnamespace)
        ORDER BY 1
    """).fetchall(),
        conn.execute("""
        SELECT pg_get_functiondef(oid) FROM pg_proc
        WHERE pronamespace='public'::regnamespace AND proname='reject_lookup_code_change'
    """).fetchall(),
        conn.execute("""
        SELECT sequencename, start_value, increment_by FROM pg_sequences
        WHERE schemaname='public' ORDER BY 1
    """).fetchall(),
    )


def test_legacy_records_block_upgrade_without_data_loss(test_database_url):
    with disposable_database(test_database_url) as (cfg, db):
        command.upgrade(cfg, "0008")
        db.execute("INSERT INTO public.users(username) VALUES ('legacy')")
        with pytest.raises(RuntimeError, match="Legacy data in users"):
            command.upgrade(cfg, "head")
        assert db.execute("SELECT version_num FROM alembic_version").fetchone() == (
            "0008",
        )
        assert db.execute("SELECT username FROM users").fetchall() == [("legacy",)]


def test_snapshot_matches_upgrade_and_reversible_last_step(test_database_url):
    with disposable_database(test_database_url) as (cfg, db):
        command.upgrade(cfg, "0008")
        command.upgrade(cfg, "0001_erd_v5")
        old = structure(db)
        command.upgrade(cfg, "head")
        current = structure(db)
        assert old != current
        version = db.execute("SELECT version_num FROM alembic_version").fetchone()
        command.downgrade(cfg, "0001_erd_v5")
        assert structure(db) == old
        command.upgrade(cfg, "head")
        assert structure(db) == current

        command.check(cfg)
    with disposable_database(test_database_url) as (cfg, db):
        db.execute(
            (BACKEND.parent / "infrastructure/postgres/Createdb.sql").read_text(
                encoding="utf-8"
            )
        )
        assert (
            db.execute("SELECT version_num FROM alembic_version").fetchone() == version
        )
        assert structure(db) == current


def test_task05_upgrade_preserves_customer_and_refuses_nonempty_inbox_downgrade(
    test_database_url,
):
    from sqlalchemy.exc import DBAPIError

    with disposable_database(test_database_url) as (cfg, db):
        command.upgrade(cfg, "0011_erd_v7")
        customer_id = db.execute(
            "INSERT INTO public.customers(customer_code,username) VALUES ('KH-T05-MIG','task05_migration') RETURNING id"
        ).fetchone()[0]
        command.upgrade(cfg, "head")
        assert db.execute(
            "SELECT username FROM public.customers WHERE id=%s", (customer_id,)
        ).fetchone() == ("task05_migration",)
        db.execute(
            "INSERT INTO public.customer_notifications(customer_id,event_type,source_key,title,body,target_path) VALUES (%s,'VOUCHER_GRANTED','task05-migration','Test','Local fixture','/account/vouchers')",
            (customer_id,),
        )
        with pytest.raises(DBAPIError, match="preserve notifications"):
            command.downgrade(cfg, "0011_erd_v7")
        assert db.execute(
            "SELECT version_num FROM public.alembic_version"
        ).fetchone() == ("0014_inventory_stocktakes",)
        assert (
            db.execute("SELECT count(*) FROM public.customer_notifications").fetchone()[
                0
            ]
            == 1
        )


def test_cod_upgrade_leaves_old_orders_unpaid_and_protects_receipts(test_database_url):
    from sqlalchemy.exc import DBAPIError

    with disposable_database(test_database_url) as (cfg, db):
        command.upgrade(cfg, "0012_customer_notifications")
        oid = db.execute("""
        WITH buyer AS (
          INSERT INTO customers(customer_code,username,email,email_verified_at)
          VALUES ('KH-BIN03','bin03','customer@example.test',now()) RETURNING id
        )
        INSERT INTO orders(customer_id,status,customer_name,customer_phone,customer_email,
          shipping_address,payment_method,subtotal_amount,total_amount,idempotency_key,request_hash,payment_deadline)
        SELECT id,'COMPLETED','Test','0905123456','customer@example.test','{}','COD',50000,50000,'test','hash',now()
        FROM buyer RETURNING id
        """).fetchone()[0]
        command.upgrade(cfg, "head")
        assert db.execute(
            "SELECT settled_payment_id,paid_at FROM orders WHERE id=%s", (oid,)
        ).fetchone() == (None, None)
        insert = """
        INSERT INTO payments(order_id,transaction_code,provider,status,expected_amount,paid_amount,paid_at,
          idempotency_key,requested_expires_at)
        VALUES (%s,'GD-BIN03','COD','SUCCEEDED',50000,%s,now(),'receipt',now())
        """
        for invalid in (None, 49000):
            with pytest.raises(
                psycopg.errors.CheckViolation, match="payments_cod_check"
            ):
                db.execute(insert, (oid, invalid))
        db.execute(insert, (oid, 50000))
        with pytest.raises(DBAPIError, match="preserve settlement"):
            command.downgrade(cfg, "0012_customer_notifications")
        assert db.execute(
            "SELECT paid_amount FROM payments WHERE order_id=%s", (oid,)
        ).fetchone() == (50000,)


def test_stocktake_upgrade_preserves_accounts_and_blocks_loss(test_database_url):
    from sqlalchemy.exc import DBAPIError

    with disposable_database(test_database_url) as (cfg, db):
        command.upgrade(cfg, "0013_order_settlement")
        [admin] = db.execute("""
            INSERT INTO internal_accounts(employee_code,role_code,username,email,full_name)
            VALUES ('QT-000124','ADMIN','admin124','admin124@example.test','Admin') RETURNING id
        """).fetchone()
        [staff] = db.execute(
            """
            INSERT INTO internal_accounts(employee_code,role_code,username,email,full_name,created_by)
            VALUES ('NV-000125','STAFF','staff125','staff125@example.test','Staff',%s) RETURNING id
        """,
            (admin,),
        ).fetchone()
        command.upgrade(cfg, "head")
        assert db.execute("SELECT count(*) FROM stocktakes").fetchone() == (0,)
        assert db.execute("SELECT count(*) FROM internal_accounts").fetchone() == (2,)
        [ticket] = db.execute(
            """
            INSERT INTO stocktakes(stocktake_code,submitted_by,reason,request_key)
            VALUES ('PKK-000001',%s,'Kiểm kê cuối ca','fixture') RETURNING id
        """,
            (staff,),
        ).fetchone()
        for invalid in (
            "UPDATE stocktakes SET stocktake_code='PKK-000002'",
            "UPDATE stocktakes SET status='APPROVED',reviewed_by=submitted_by,reviewed_at=now()",
            "UPDATE stocktakes SET status='REJECTED',reviewed_at=now()",
            "UPDATE stocktakes SET reviewed_at=now()",
        ):
            with pytest.raises(psycopg.errors.CheckViolation):
                db.execute(invalid)
        with pytest.raises(DBAPIError, match="preserve stocktakes"):
            command.downgrade(cfg, "0013_order_settlement")
        assert db.execute("SELECT id,status FROM stocktakes").fetchall() == [
            (ticket, "PENDING")
        ]
        assert db.execute("SELECT version_num FROM alembic_version").fetchone() == (
            "0014_inventory_stocktakes",
        )
