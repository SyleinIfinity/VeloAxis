from unittest import TestCase
from unittest.mock import patch

from flask import Flask, request
from main import checkout, webhook


class PaymentRuntimeTest(TestCase):
    def test_checkout_requires_sandbox_key(self):
        app = Flask(__name__)
        with (
            patch.dict("os.environ", {"STRIPE_SECRET_KEY": ""}),
            app.test_request_context("/v1/checkout/sessions", method="POST"),
        ):
            self.assertEqual(checkout(request), ({"code": "SANDBOX_UNAVAILABLE"}, 503))

    def test_webhook_rejects_unsigned_requests(self):
        app = Flask(__name__)
        config = {
            "STRIPE_WEBHOOK_SECRET": "fixture",
            "PAYMENT_EVENT_URL": "https://backend.example/internal/v1/payment-events",
            "PAYMENT_EVENT_AUDIENCE": "https://backend.example",
        }
        with (
            patch.dict("os.environ", config),
            app.test_request_context("/", method="POST", data=b"{}"),
        ):
            self.assertEqual(webhook(request), ({"code": "INVALID_WEBHOOK"}, 400))
