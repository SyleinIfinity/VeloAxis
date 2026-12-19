"""Loopback-only mock HTTP functions for contract and integration work."""

import json
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import ClassVar
from uuid import uuid4

from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]
CONTRACTS = {
    "/v1/checkout/sessions": "commands/create-checkout",
    "/v1/checkout/session-status": "commands/inspect-checkout",
    "/v1/checkout/session-expire": "commands/expire-checkout",
    "/v1/send-mail": "commands/send-mail",
    "/mock/payment-events": "events/verified-payment-event",
}
VALIDATORS = {
    route: Draft202012Validator(
        json.loads((ROOT / f"contracts/{schema}.v1.schema.json").read_text()),
        format_checker=FormatChecker(),
    )
    for route, schema in CONTRACTS.items()
}


class MockFunctions(BaseHTTPRequestHandler):
    sessions: ClassVar[dict[str, dict]] = {}
    payments: ClassVar[dict[str, str]] = {}
    idempotency_keys: ClassVar[dict[str, tuple[dict, str]]] = {}

    def reply(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self) -> None:
        validator = VALIDATORS.get(self.path)
        if validator is None:
            self.reply(404, {"code": "NOT_FOUND"})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 1_048_576:
                raise ValueError
            payload = json.loads(self.rfile.read(size))
        except (ValueError, UnicodeDecodeError):
            self.reply(400, {"code": "INVALID_JSON"})
            return
        if not validator.is_valid(payload):
            self.reply(422, {"code": "INVALID_CONTRACT"})
            return

        if self.path == "/v1/send-mail":
            self.reply(
                200,
                {
                    "outbox_id": payload["outbox_id"],
                    "status": "PROVIDER_ACCEPTED",
                    "mock": True,
                },
            )
        elif self.path == "/mock/payment-events":
            self.reply(200, {"mock": True, "valid": True})
        elif self.path == "/v1/checkout/sessions":
            self.create_checkout(payload)
        else:
            self.get_checkout(payload)

    def create_checkout(self, payload: dict) -> None:
        amount = sum(
            item["unit_amount"] * item["quantity"] for item in payload["items"]
        )
        expires = datetime.fromisoformat(payload["expires_at"])
        if amount != payload["expected_amount"] or expires <= datetime.now(UTC):
            self.reply(422, {"code": "INVALID_CHECKOUT"})
            return

        key = payload["idempotency_key"]
        command = {
            name: value for name, value in payload.items() if name != "request_id"
        }
        if key in self.idempotency_keys:
            previous, session_id = self.idempotency_keys[key]
            if previous != command:
                self.reply(409, {"code": "IDEMPOTENCY_CONFLICT"})
                return
        else:
            if payload["payment_id"] in self.payments:
                self.reply(409, {"code": "PAYMENT_ATTEMPT_EXISTS"})
                return
            session_id = f"cs_mock_{uuid4().hex}"
            self.sessions[session_id] = {
                "session_id": session_id,
                "checkout_url": f"http://127.0.0.1:{self.server.server_port}/mock/checkout/{session_id}",
                "status": "open",
                "expires_at": payload["expires_at"],
                "amount_total": amount,
                "currency": payload["currency"],
                "order_id": payload["order_id"],
                "payment_id": payload["payment_id"],
                "mock": True,
            }
            self.payments[payload["payment_id"]] = session_id
            self.idempotency_keys[key] = (command, session_id)
        self.reply(200, self.session_status(session_id))

    def session_status(self, session_id: str) -> dict:
        session = self.sessions[session_id]
        expires = datetime.fromisoformat(session["expires_at"])
        if expires <= datetime.now(UTC):
            session["status"] = "expired"
        return session

    def get_checkout(self, payload: dict) -> None:
        session_id = payload.get("session_id") or self.payments.get(
            payload["payment_id"]
        )
        session = self.sessions.get(session_id)
        if (
            session is None
            or session["payment_id"] != payload["payment_id"]
            or session["order_id"] != payload["order_id"]
        ):
            self.reply(404, {"code": "SESSION_NOT_FOUND"})
            return
        if self.path == "/v1/checkout/session-expire":
            session["status"] = "expired"
        self.reply(200, self.session_status(session_id))

    def do_GET(self) -> None:
        prefix = "/mock/checkout/"
        if self.path.startswith(prefix) and self.path[len(prefix) :] in self.sessions:
            self.reply(200, self.session_status(self.path[len(prefix) :]))
        else:
            self.reply(404, {"code": "NOT_FOUND"})


if __name__ == "__main__":
    with HTTPServer(("127.0.0.1", 8081), MockFunctions) as server:
        print("VeloAxis mock functions on http://127.0.0.1:8081", flush=True)
        server.serve_forever()
