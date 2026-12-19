import json
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker

HERE = Path(__file__).resolve()
CONTRACTS = HERE.parents[1] / "contracts"
if not CONTRACTS.is_dir():
    CONTRACTS = HERE.parents[3] / "contracts"


def validate(name: str, payload: object) -> bool:
    schema = json.loads((CONTRACTS / f"{name}.v1.schema.json").read_text())
    return Draft202012Validator(schema, format_checker=FormatChecker()).is_valid(
        payload
    )
