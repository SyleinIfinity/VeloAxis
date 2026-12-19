import json
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker

CONTRACTS = Path(__file__).resolve().parents[3] / "contracts"


def test_function_contracts_are_valid() -> None:
    paths = list(CONTRACTS.glob("*/*.v1.schema.json"))
    assert len(paths) == 5
    for path in paths:
        schema = json.loads(path.read_text())
        Draft202012Validator.check_schema(schema)
        validator = Draft202012Validator(schema, format_checker=FormatChecker())
        assert not validator.is_valid({})
