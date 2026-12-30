"""Run the real Stripe SDK against local HTTP fixtures, including request encoding."""

import json
from datetime import UTC, datetime, timedelta
from unittest import TestCase
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

import stripe
from flask import Flask, request
from main import checkout

TAGS = {"environment": "test", "order_id": "order-A", "payment_id": "payment-B"}
BASE = {"version": 1, "request_id": "request-1", **TAGS}
RETURN = "https://shop.example/account/orders"
CONFIG = {
    "APP_ENV": "test",
    "STRIPE_SECRET_KEY": "sk_test_fixture",
    "CHECKOUT_SUCCESS_URL": RETURN + "?payment=success&order_id={ORDER_ID}",
    "CHECKOUT_CANCEL_URL": RETURN + "?payment=cancelled&order_id={ORDER_ID}",
}
KEY = "refund:payment-B"
REFUND = {
    **BASE,
    "operation": "create",
    "intent_id": "pi_one",
    "refund_id": None,
    "currency": "VND",
    "amount": 24000,
    "idempotency_key": KEY,
}


def create_command():
    return {
        **BASE,
        "return_url_profile": "storefront",
        "idempotency_key": "create:payment-B",
        "items": [{"quantity": 2, "unit_amount": 12000, "name": "Chuông xe"}],
        "currency": "VND",
        "expected_amount": 24000,
        "expires_at": (datetime.now(UTC) + timedelta(minutes=35)).isoformat(),
    }


def session(**changes):
    return {
        "object": "checkout.session",
        "id": "cs_test_one",
        "livemode": False,
        "status": "open",
        "payment_status": "unpaid",
        "metadata": TAGS,
        "payment_intent": "pi_one",
        "currency": "vnd",
        "amount_total": 24000,
        "expires_at": 1900000000,
        "url": "https://checkout.stripe.com/test",
        **changes,
    }


def page(*items, more=False):
    return {"object": "list", "data": list(items), "has_more": more, "url": "/v1/test"}


def intent(**changes):
    return {
        "object": "payment_intent",
        "id": "pi_one",
        "livemode": False,
        "status": "succeeded",
        "metadata": TAGS,
        "currency": "vnd",
        "amount": 24000,
        "amount_received": 24000,
        **changes,
    }


def receipt(**changes):
    return {
        "object": "refund",
        "id": "re_one",
        "payment_intent": "pi_one",
        "amount": 24000,
        "currency": "vnd",
        "status": "succeeded",
        "metadata": {**TAGS, "idempotency_key": KEY},
        **changes,
    }


class CheckoutTest(TestCase):
    def setUp(self):
        self.app = Flask(__name__)
        self.enterContext(patch.dict("os.environ", CONFIG))
        self.http = self.enterContext(patch.object(stripe.RequestsClient, "request"))

    def post(self, path, payload, *responses):
        self.http.reset_mock()
        self.http.side_effect = [
            obj if isinstance(obj, Exception) else (json.dumps(obj), 200, {})
            for obj in responses
        ]
        with self.app.test_request_context(
            "/v1/checkout/" + path, method="POST", json=payload
        ):
            return checkout(request)

    def test_create_replaces_template_and_legacy_session_queries(self):
        legacy = {
            "CHECKOUT_SUCCESS_URL": RETURN
            + "?payment=success&session_id={CHECKOUT_SESSION_ID}",
            "CHECKOUT_CANCEL_URL": RETURN + "?payment=cancel",
        }
        for config in [CONFIG, legacy]:
            with self.subTest(config=config), patch.dict("os.environ", config):
                value, status = self.post("sessions", create_command(), session())
                self.assertEqual(status, 200)
                self.assertEqual(value["metadata"], TAGS)
                _, _, headers, data = self.http.call_args.args
                self.assertEqual(headers["Idempotency-Key"], "create:payment-B")
                params = parse_qs(data)
                self.assertEqual(
                    params["success_url"],
                    [RETURN + "?payment=success&order_id=order-A"],
                )
                self.assertEqual(
                    params["cancel_url"],
                    [RETURN + "?payment=cancelled&order_id=order-A"],
                )
                for key, tag in TAGS.items():
                    self.assertEqual(params["metadata[" + key + "]"], [tag])
                    self.assertEqual(
                        params["payment_intent_data[metadata][" + key + "]"], [tag]
                    )

    def test_invalid_config_and_payload_never_contact_stripe(self):
        for url in [
            "",
            "http://shop.example/account/orders",
            RETURN + "/other",
            RETURN + "?next=other",
            "https://other.example/account/orders",
        ]:
            with (
                self.subTest(url=url),
                patch.dict("os.environ", {"CHECKOUT_CANCEL_URL": url}),
            ):
                self.assertEqual(self.post("sessions", create_command())[1], 503)
                self.http.assert_not_called()
        for change in [
            {"environment": "dev"},
            {"return_url_profile": "untrusted"},
            {"expected_amount": 1},
            {"success_url": "https://other.example"},
        ]:
            self.assertEqual(
                self.post("sessions", {**create_command(), **change})[1], 422
            )
            self.http.assert_not_called()

    def test_inspect_by_intent_checks_all_metadata_and_pagination(self):
        other = session(
            id="cs_test_other", metadata={**TAGS, "payment_id": "different"}
        )
        value, status = self.post(
            "session-status",
            {**BASE, "intent_id": "pi_one"},
            page(other, more=True),
            page(session()),
        )
        self.assertEqual(status, 200)
        self.assertEqual(value["session_id"], "cs_test_one")
        query = parse_qs(urlsplit(self.http.call_args.args[1]).query)
        self.assertEqual(query["payment_intent"], ["pi_one"])
        self.assertEqual(query["starting_after"], ["cs_test_other"])
        self.assertEqual(
            self.post("session-status", BASE, page(other, session()))[1], 200
        )
        self.assertEqual(
            self.post(
                "session-status", {**BASE, "intent_id": "pi_other"}, page(session())
            )[1],
            409,
        )

    def test_missing_ambiguous_truncated_and_wrong_environment_fail_closed(self):
        for pages in [
            [page()],
            [page(session(livemode=True))],
            [page(session(metadata={**TAGS, "environment": "dev"}))],
            [page(session(), more=True), page(session(id="cs_test_2"))],
            [page(session(), more=True)]
            + [page(session(id=str(i), metadata={}), more=True) for i in range(4)],
        ]:
            self.assertEqual(
                self.post("session-status", BASE, *pages),
                ({"code": "REVIEW_REQUIRED"}, 409),
            )
            self.assertTrue(
                all(call.args[0] == "get" for call in self.http.call_args_list)
            )

    def test_only_a_matching_open_unpaid_session_may_be_expired(self):
        command = {**BASE, "session_id": "cs_test_one"}
        for candidate in [
            session(id="cs_test_other"),
            session(metadata={}),
            session(payment_status="paid"),
            session(livemode=True),
        ]:
            self.assertEqual(self.post("session-expire", command, candidate)[1], 409)
            self.assertEqual(self.http.call_count, 1)
        value, status = self.post(
            "session-expire", command, session(), session(status="expired", url=None)
        )
        self.assertEqual((status, value["status"]), (200, "expired"))
        self.assertTrue(self.http.call_args.args[1].endswith("/cs_test_one/expire"))
        complete = session(status="complete", payment_status="paid", url=None)
        self.assertEqual(
            self.post("session-expire", command, complete)[0]["payment_status"], "paid"
        )
        self.assertEqual(self.http.call_count, 1)

    def test_full_refund_and_replay_send_at_most_one_post(self):
        value, status = self.post("refunds", REFUND, intent(), page(), receipt())
        self.assertEqual(status, 200)
        self.assertEqual(
            value,
            {
                **TAGS,
                "refund_id": "re_one",
                "intent_id": "pi_one",
                "currency": "VND",
                "amount": 24000,
                "status": "succeeded",
                "idempotency_key": KEY,
            },
        )
        method, url, headers, data = self.http.call_args.args
        self.assertEqual(
            (method, urlsplit(url).path, headers["Idempotency-Key"]),
            ("post", "/v1/refunds", KEY),
        )
        params = parse_qs(data)
        self.assertEqual(params["amount"], ["24000"])
        self.assertEqual(params["metadata[idempotency_key]"], [KEY])
        for command, result in [
            (REFUND, page(receipt())),
            ({**REFUND, "operation": "inspect", "refund_id": "re_one"}, receipt()),
        ]:
            self.assertEqual(
                self.post("refunds", command, intent(), result), (value, 200)
            )
            self.assertTrue(
                all(call.args[0] == "get" for call in self.http.call_args_list)
            )

    def test_read_back_an_unknown_refund_never_creates_another(self):
        failed = self.post(
            "refunds", REFUND, intent(), page(), stripe.APIConnectionError("Timeout")
        )
        self.assertEqual(failed, ({"code": "STRIPE_RESULT_UNCONFIRMED"}, 502))
        self.assertEqual(self.http.call_count, 3)
        command = {**REFUND, "operation": "inspect"}
        for prior in [
            page(),
            page(receipt(), receipt(id="re_two")),
            page(receipt(), more=True),
        ]:
            self.assertEqual(self.post("refunds", command, intent(), prior)[1], 409)
            self.assertEqual(self.http.call_count, 2)
        result, status = self.post(
            "refunds", command, intent(), page(receipt(status="pending"))
        )
        self.assertEqual((status, result["status"]), (200, "pending"))
        self.assertTrue(all(call.args[0] == "get" for call in self.http.call_args_list))

    def test_mismatched_refund_proof_is_never_accepted(self):
        for change in [
            {"idempotency_key": "other"},
            {"refund_id": "re_existing"},
            {"operation": "retry"},
            {"currency": "USD"},
        ]:
            self.assertEqual(self.post("refunds", {**REFUND, **change})[1], 422)
            self.http.assert_not_called()
        for change in [
            {"livemode": True},
            {"amount_received": 123},
            {"currency": "usd"},
            {"status": "processing"},
            {"metadata": {**TAGS, "order_id": "other"}},
        ]:
            self.assertEqual(self.post("refunds", REFUND, intent(**change))[1], 409)
            self.assertEqual(self.http.call_count, 1)
        for change in [
            {"amount": 1},
            {"metadata": TAGS},
            {"payment_intent": "pi_other"},
            {"currency": "usd"},
        ]:
            self.assertEqual(
                self.post("refunds", REFUND, intent(), page(receipt(**change)))[1], 409
            )
            self.assertEqual(self.http.call_count, 2)
