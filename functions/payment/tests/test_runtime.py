from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import Mock, patch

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

    def test_webhook_never_relays_an_event_tagged_for_another_environment(self):
        app = Flask(__name__)
        config = {
            "APP_ENV": "test",
            "STRIPE_WEBHOOK_SECRET": "whsec_fixture",
            "PAYMENT_EVENT_URL": "https://backend.example/internal/v1/payment-events",
            "PAYMENT_EVENT_AUDIENCE": "https://backend.example",
        }
        event = Mock(livemode=False)
        event.data.object.to_dict.return_value = {"metadata": {"environment": "dev"}}
        with (
            patch.dict("os.environ", config),
            patch("webhook.service.stripe.Webhook.construct_event", return_value=event),
            patch("webhook.service.id_token.fetch_id_token") as token,
            patch("webhook.service.requests.post") as post,
            app.test_request_context("/", method="POST", data=b"{}"),
        ):
            self.assertEqual(webhook(request), ({"code": "ENVIRONMENT_MISMATCH"}, 400))
            token.assert_not_called()
            post.assert_not_called()

    def test_webhook_forwards_verified_payment_event_with_amount_and_currency(self):
        app = Flask(__name__)
        config = {
            "APP_ENV": "dev",
            "STRIPE_WEBHOOK_SECRET": "whsec_test",
            "PAYMENT_EVENT_URL": "https://backend.example/internal/v1/payment-events",
            "PAYMENT_EVENT_AUDIENCE": "https://backend.example/internal/v1/payment-events",
        }
        fake_obj = Mock()
        fake_obj.to_dict.return_value = {
            "id": "cs_test_123",
            "object": "checkout.session",
            "payment_intent": "pi_test_456",
            "amount_total": 15490000,
            "currency": "vnd",
            "payment_status": "paid",
            "metadata": {
                "order_id": "11111111-1111-4111-8111-111111111111",
                "payment_id": "22222222-2222-4222-8222-222222222222",
            },
        }
        fake_event = SimpleNamespace(
            id="evt_test_001",
            type="checkout.session.completed",
            created=1766800000,
            livemode=False,
            data=SimpleNamespace(object=fake_obj),
        )
        post_mock = Mock(return_value=Mock(status_code=200))
        with (
            patch.dict("os.environ", config),
            patch(
                "webhook.service.stripe.Webhook.construct_event",
                return_value=fake_event,
            ),
            patch("webhook.service.id_token.fetch_id_token", return_value="oidc-tok"),
            patch("webhook.service.requests.post", post_mock),
            app.test_request_context(
                "/",
                method="POST",
                data=b"{}",
                headers={"Stripe-Signature": "t=1,v1=sig"},
            ),
        ):
            self.assertEqual(webhook(request), ("", 204))
        sent = post_mock.call_args.kwargs["json"]
        self.assertEqual(sent["provider"], "STRIPE")
        self.assertEqual(sent["payment_mode"], "TEST")
        self.assertEqual(sent["amount_total"], 15490000)
        self.assertEqual(sent["currency"], "VND")
        self.assertEqual(sent["payment_status"], "paid")
        self.assertEqual(
            post_mock.call_args.kwargs["headers"], {"Authorization": "Bearer oidc-tok"}
        )
