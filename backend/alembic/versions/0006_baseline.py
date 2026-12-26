"""Baseline schema 0006 matching infrastructure/postgres/Createdb.sql.

Revision ID: 0006
Revises:
Create Date: 2026-12-26 12:40:00+07:00
"""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path

from sqlalchemy import text

from alembic import op

revision: str = "0006"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _strip_transaction_wrappers(sql: str) -> str:
    lines: list[str] = []
    for line in sql.splitlines():
        stripped = line.strip()
        if stripped in {"BEGIN;", "COMMIT;"}:
            continue
        if stripped.startswith("CREATE TABLE public.alembic_version"):
            # Skip alembic_version creation block because Alembic manages it.
            lines.append("-- skipped alembic_version table")
            continue
        if stripped.startswith("version_num character varying"):
            continue
        if stripped.startswith("ALTER TABLE ONLY public.alembic_version"):
            continue
        if stripped.startswith("ADD CONSTRAINT alembic_version_pkc"):
            continue
        if stripped.startswith("INSERT INTO public.alembic_version"):
            continue
        lines.append(line)
    # Remove the stray ");" left behind by skipping CREATE TABLE alembic_version
    cleaned: list[str] = []
    skip_next_close = False
    for line in lines:
        if line.strip() == "-- skipped alembic_version table":
            skip_next_close = True
            continue
        if skip_next_close and line.strip() == ");":
            skip_next_close = False
            continue
        cleaned.append(line)
    return "\n".join(cleaned)


def upgrade() -> None:
    bind = op.get_bind()
    exists = bind.execute(
        text(
            "SELECT EXISTS ("
            "SELECT 1 FROM information_schema.tables "
            "WHERE table_schema = 'public' AND table_name = 'users'"
            ")"
        )
    ).scalar()
    if exists:
        return

    sql_path = (
        Path(__file__).resolve().parents[3]
        / "infrastructure"
        / "postgres"
        / "Createdb.sql"
    )
    if not sql_path.exists():
        raise RuntimeError(f"Baseline SQL not found: {sql_path}")
    raw_sql = sql_path.read_text(encoding="utf-8")
    op.execute(text(_strip_transaction_wrappers(raw_sql)))


def downgrade() -> None:
    raise NotImplementedError("Downgrading below baseline 0006 is not supported.")
