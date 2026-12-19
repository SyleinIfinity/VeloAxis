from datetime import UTC, datetime, timedelta
from http.server import HTTPServer
from threading import Thread
from uuid import uuid4

import httpx2

from functions.local_server import MockFunctions


def test_checkout_and_mail_run_locally() -> None:
    identity = {"version": 1, "request_id": "create", "environment": "test"}
    payment = identity | {"order_id": "order", "payment_id": uuid4().hex}
    checkout = payment | {
        "idempotency_key": uuid4().hex,
        "currency": "VND",
        "expected_amount": 12000000,
        "items": [{"name": "Test bike", "quantity": 1, "unit_amount": 12000000}],
        "expires_at": (datetime.now(UTC) + timedelta(minutes=40)).isoformat(),
        "return_url_profile": "test",
    }

    with HTTPServer(("127.0.0.1", 0), MockFunctions) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base_url = f"http://127.0.0.1:{server.server_port}"
            with httpx2.Client(base_url=base_url, timeout=5, trust_env=False) as client:
                create = "/v1/checkout/sessions"
                assert client.post(create, json={}).status_code == 422
                session = client.post(create, json=checkout).raise_for_status().json()
                retry = client.post(create, json=checkout | {"request_id": "retry"})
                assert retry.json()["session_id"] == session["session_id"]
                inspect = payment | {"session_id": session["session_id"]}
                assert (
                    client.post("/v1/checkout/session-status", json=inspect).json()[
                        "status"
                    ]
                    == "open"
                )
                assert (
                    client.post("/v1/checkout/session-expire", json=inspect).json()[
                        "status"
                    ]
                    == "expired"
                )
                mail = identity | {
                    "outbox_id": "mail",
                    "event_type": "EMAIL_VERIFY",
                    "recipient": "tester@example.com",
                    "template_data": {"challenge_id": "demo"},
                }
                assert client.post("/v1/send-mail", json=mail).json()["mock"] is True
        finally:
            server.shutdown()
            thread.join()
