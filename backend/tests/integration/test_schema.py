"""Verify ERD column/key groups and the live Alembic -> ORM mapping."""

import re
from collections import defaultdict
from pathlib import Path

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError

from app.db.registry import metadata
from app.db.session import database_engine

ROOT = Path(__file__).resolve().parents[3]
ERD = ROOT / "docs/architecture/erd-v9/ERD-v9.md"


@pytest.fixture(scope="module")
def engine(test_database_url):
    engine = database_engine(test_database_url.get_secret_value(), migration=True)
    try:
        yield engine
    finally:
        engine.dispose()


def test_metadata_matches_postgres(engine):
    with engine.connect() as connection:
        assert not compare_metadata(MigrationContext.configure(connection), metadata)
        assert connection.execute(
            text("SELECT role_code FROM internal_roles ORDER BY 1")
        ).scalars().all() == ["ADMIN", "STAFF"]
        assert (
            len(
                [
                    s
                    for s in inspect(connection).get_sequence_names()
                    if s.startswith("seq_")
                ]
            )
            == 12
        )


def test_erd_dictionary(engine):
    """Vietnamese labels correspond to physical columns in documented order."""
    doc = ERD.read_text(encoding="utf-8")
    sections = doc.split("## 7. ")[1].split("### ")[1:]
    inspector = inspect(engine)
    seen = set()
    for section in sections:
        name = section.splitlines()[0].split("`")[-2]
        seen.add(name)
        columns = inspector.get_columns(name)
        fields = re.findall(
            r"^\| `([^`]+)` \| `[^`]+` \| ([^|]+) \| (Có|Không) \| (.+) \|$",
            section,
            re.M,
        )
        groups = defaultdict(list)
        for column, (physical, kind, required, keys) in zip(
            columns, fields, strict=True
        ):
            assert column["name"] == physical, name
            sql_type = column["type"].compile(dialect=engine.dialect)
            sql_type = {
                "INTEGER": "INT",
                "TIMESTAMP WITH TIME ZONE": "TIMESTAMPTZ",
            }.get(sql_type, sql_type)
            assert (sql_type, column["nullable"]) == (kind, required == "Không"), (
                name,
                column["name"],
            )
            for k in keys.split(" · "):
                groups[k].append(column["name"])
        partial = [
            x
            for x in inspector.get_indexes(name)
            if x["unique"] and "postgresql_where" in x["dialect_options"]
        ]
        for prefix, rows, attr in (
            ("U", inspector.get_unique_constraints(name), "column_names"),
            ("F", inspector.get_foreign_keys(name), "constrained_columns"),
            ("P1", partial, "column_names"),
            ("PK", [inspector.get_pk_constraint(name)], "constrained_columns"),
        ):
            expected = sorted(
                sorted(cols) for key, cols in groups.items() if key.startswith(prefix)
            )
            assert sorted(sorted(x[attr]) for x in rows) == expected, (name, prefix)
    assert seen == set(metadata.tables)


def test_erd_foreign_key_targets(engine):
    """Detect reversed composite keys, wrong endpoints and omitted relationships."""
    doc = ERD.read_text(encoding="utf-8")
    tables = dict(re.findall(r"^### (\w+) · `\w+` · `(\w+)`$", doc, re.M))
    rows = re.findall(
        r"^\| (\w+) F\d+ \| `(\w+) \(([^)]+)\)` \| (\w+) `(\w+) \(([^)]+)\)` \|",
        doc,
        re.M,
    )
    documented = []
    for child, name, fields, parent, target, refs in rows:
        assert (tables[child], tables[parent]) == (name, target)
        documented.append((name, fields, target, refs))
    inspector = inspect(engine)
    actual = [
        (
            name,
            ", ".join(fk["constrained_columns"]),
            fk["referred_table"],
            ", ".join(fk["referred_columns"]),
        )
        for name in metadata.tables
        for fk in inspector.get_foreign_keys(name)
    ]
    assert sorted(documented) == sorted(actual)


@pytest.mark.parametrize(
    ("statement", "constraint"),
    [
        (
            "INSERT INTO customers(customer_code, username, status) VALUES ('  ', 'invalid_code', 'ACTIVE')",
            "customers_lookup_code_check",
        ),
        (
            "UPDATE customers SET customer_code = 'KH-999999999' WHERE id = (SELECT id FROM customers LIMIT 1)",
            "customers_immutable_code",
        ),
        (
            "UPDATE stock_movements SET delta_reserved = 1 WHERE id = (SELECT id FROM stock_movements WHERE kind='IMPORT' LIMIT 1)",
            "stock_movements_delta_check",
        ),
    ],
)
def test_reject_invalid_writes(engine, statement, constraint):
    with engine.connect() as connection, pytest.raises(IntegrityError) as error:
        connection.execute(text(statement))
    assert error.value.orig.diag.constraint_name == constraint


@pytest.mark.parametrize(
    "statement",
    [
        "UPDATE media_assets SET status='DELETED' WHERE id IN (SELECT logo_asset_id FROM brands)",
        "UPDATE brands SET logo_asset_id=(SELECT id FROM media_assets WHERE purpose='PRODUCT' LIMIT 1)",
        "INSERT INTO support_conversations(conversation_code) VALUES ('TV-900001')",
        """INSERT INTO support_conversations(conversation_code,customer_id,guest_token_hash)
           SELECT 'TV-900001',id,'guest' FROM customers LIMIT 1""",
    ],
)
def test_v6_integrity(engine, statement):
    with engine.connect() as conn, pytest.raises(IntegrityError):
        conn.execute(text(statement))


def test_support_message_scope_and_retry(engine):
    with engine.connect() as conn:
        first, second = conn.execute(
            text("""
            INSERT INTO support_conversations(conversation_code,guest_token_hash)
            VALUES ('TV-900001','guest-a'),('TV-900002','guest-b') RETURNING id
        """)
        ).scalars()
        assign = text("""
            INSERT INTO support_assignments(conversation_id,staff_id,assigned_by)
            SELECT :cid,id,id FROM internal_accounts WHERE role_code='STAFF' LIMIT 1
            RETURNING id
        """)
        assignment = conn.execute(assign, {"cid": first}).scalar_one()
        with pytest.raises(IntegrityError), conn.begin_nested():
            conn.execute(assign, {"cid": first})
        conn.execute(
            text("UPDATE support_conversations SET status='ACTIVE' WHERE id=:cid"),
            {"cid": first},
        )
        send = text("""
            INSERT INTO support_messages(conversation_id,assignment_id,sender_type,content,idempotency_key)
            VALUES (:cid,:aid,'STAFF','Xin chào','00000000-0000-4000-8000-000000000001')
        """)
        conn.execute(send, {"cid": first, "aid": assignment})
        for cid in (first, second):
            with pytest.raises(IntegrityError), conn.begin_nested():
                conn.execute(send, {"cid": cid, "aid": assignment})


def test_cart_constraints(engine):
    with engine.connect() as conn:
        customer = conn.scalar(text("SELECT id FROM customers LIMIT 1"))
        variant = conn.scalar(text("SELECT id FROM product_variants LIMIT 1"))
        params = {"customer": customer, "variant": variant}
        insert = (
            "INSERT INTO carts(customer_id) VALUES (:customer) RETURNING id, version"
        )
        cart, version = conn.execute(text(insert), params).one()
        assert version == 1
        params["cart"] = cart
        line = "INSERT INTO cart_items(cart_id, variant_id) VALUES (:cart, :variant) RETURNING quantity, selected"
        assert conn.execute(text(line), params).one() == (1, True)
        for invalid in (
            insert,
            line,
            "UPDATE cart_items SET quantity = 0 WHERE cart_id=:cart",
            "UPDATE cart_items SET quantity = 11 WHERE cart_id=:cart",
            "UPDATE carts SET version = 0 WHERE id=:cart",
            "UPDATE cart_items SET variant_id = 'missing-variant-v7' WHERE cart_id=:cart",
        ):
            with pytest.raises(IntegrityError), conn.begin_nested():
                conn.execute(text(invalid), params)
        conn.execute(text("DELETE FROM carts WHERE id=:cart"), params)
        assert (
            conn.scalar(
                text("SELECT count(*) FROM cart_items WHERE cart_id=:cart"), params
            )
            == 0
        )
