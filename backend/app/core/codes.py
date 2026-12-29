"""Business identifier generators backed by PostgreSQL sequences."""

from __future__ import annotations

import secrets

from sqlalchemy import text
from sqlalchemy.orm import Session

# Exclude ambiguous characters: 0, O, 1, I, L
_VOUCHER_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"


def _next_seq(db: Session, seq_name: str) -> int:
    return int(db.execute(text(f"SELECT nextval('public.{seq_name}')")).scalar_one())


def next_customer_code(db: Session) -> str:
    return f"KH-{_next_seq(db, 'seq_customer_code_kh'):06d}"


def next_employee_code(db: Session, role_code: str) -> str:
    role = role_code.upper()
    if role == "ADMIN":
        return f"QT-{_next_seq(db, 'seq_employee_code_qt'):06d}"
    return f"NV-{_next_seq(db, 'seq_employee_code_nv'):06d}"


def next_category_code(db: Session) -> str:
    return f"DM-{_next_seq(db, 'seq_category_code'):04d}"


def next_brand_code(db: Session) -> str:
    return f"TH-{_next_seq(db, 'seq_brand_code'):04d}"


def next_product_code(db: Session) -> str:
    return f"SP-{_next_seq(db, 'seq_product_code'):06d}"


def next_transaction_code(db: Session) -> str:
    return f"GD-{_next_seq(db, 'seq_transaction_code'):06d}"


def next_program_code(db: Session) -> str:
    return f"KM-{_next_seq(db, 'seq_program_code'):06d}"


def next_release_code(db: Session) -> str:
    return f"PH-{_next_seq(db, 'seq_release_code'):06d}"


def next_issue_code(db: Session) -> str:
    return f"YC-{_next_seq(db, 'seq_issue_code'):06d}"


def format_order_code(order_number: int) -> str:
    return f"VA-{order_number:06d}"


def format_movement_code(movement_id: int) -> str:
    return f"BDK-{movement_id:06d}"


def next_stocktake_code(db: Session) -> str:
    return f"PKK-{_next_seq(db, 'seq_stocktake_code'):06d}"


def generate_voucher_code() -> str:
    part1 = "".join(secrets.choice(_VOUCHER_ALPHABET) for _ in range(4))
    part2 = "".join(secrets.choice(_VOUCHER_ALPHABET) for _ in range(4))
    return f"VX-{part1}-{part2}"


def next_conversation_code(db: Session) -> str:
    return f"TV-{_next_seq(db, 'seq_conversation_code'):06d}"
