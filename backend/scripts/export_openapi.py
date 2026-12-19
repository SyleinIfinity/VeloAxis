import json
from pathlib import Path

from app.main import create_app

target = Path(__file__).resolve().parents[2] / "contracts/openapi/openapi.json"
target.write_text(json.dumps(create_app().openapi(), indent=2, sort_keys=True) + "\n")
