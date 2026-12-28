from unittest import TestCase
from unittest.mock import Mock, patch

from flask import Flask, request
from main import LIVE_URL, send_mail


def _payload(event_type="EMAIL_VERIFY", template_data=None):
    return {
        "version": 1,
        "request_id": "req-1",
        "environment": "dev",
        "outbox_id": "outbox-1",
        "event_type": event_type,
        "recipient": "khanh@example.com",
        "template_data": template_data
        if template_data is not None
        else {"otp_code": "123456"},
    }


class MailRuntimeTest(TestCase):
    def setUp(self):
        self.app = Flask(__name__)

    def test_mail_rejects_invalid_contract(self):
        with self.app.test_request_context("/v1/send-mail", method="POST", json={}):
            self.assertEqual(send_mail(request), ({"code": "INVALID_CONTRACT"}, 422))

    @patch.dict(
        "os.environ",
        {
            "APP_ENV": "dev",
            "MAILTRAP_MODE": "live",
            "MAILTRAP_API_TOKEN": "tok-live",
            "MAILTRAP_FROM_EMAIL": "no-reply@veloaxis.liems.io.vn",
            "MAILTRAP_INBOX_ID": "",
        },
        clear=False,
    )
    @patch("main.requests.post")
    def test_live_mode_sends_all_five_event_types(self, post_mock):
        resp = Mock(status_code=200)
        resp.json.return_value = {"success": True, "message_ids": ["msg-live-1"]}
        post_mock.return_value = resp

        cases = [
            ("EMAIL_VERIFY", {"otp_code": "123456", "expires_minutes": 5}, "123456"),
            ("PASSWORD_CHANGE_OTP", {"otp_code": "654321"}, "654321"),
            (
                "PASSWORD_RESET",
                {"reset_url": "https://veloaxis.liems.io.vn/reset-password?token=abc"},
                "https://veloaxis.liems.io.vn/reset-password?token=abc",
            ),
            (
                "ORDER_PAYMENT_SUCCEEDED",
                {
                    "order_number": "VA-2026-0001",
                    "customer_name": "Khang",
                    "total_amount": 20900000,
                    "items": [
                        {"name": "VeloAxis R1", "quantity": 1, "unit_price": 20900000}
                    ],
                },
                "20.900.000 ₫",
            ),
            (
                "ORDER_STATUS_UPDATED",
                {
                    "order_number": "VA-2026-0001",
                    "status": "SHIPPING",
                    "customer_name": "Khang",
                    "note": "Đơn vị giao hàng đã nhận kiện",
                },
                "Đang giao hàng",
            ),
            (
                "STAFF_INVITATION",
                {
                    "invite_url": "https://office.veloaxis.liems.io.vn/staff/activate?token=xyz",
                    "full_name": "Nguyễn An",
                    "user_code": "NV-000012",
                    "expires_minutes": 2880,
                },
                "NV-000012",
            ),
            (
                "VOUCHER_GRANTED",
                {
                    "voucher_code": "VX-7K9M-2Q8P",
                    "release_name": "Tri ân khách hàng",
                    "customer_name": "Khang",
                },
                "VX-7K9M-2Q8P",
            ),
        ]

        for event_type, template_data, expected_snippet in cases:
            post_mock.reset_mock()
            with self.app.test_request_context(
                "/v1/send-mail",
                method="POST",
                json=_payload(event_type=event_type, template_data=template_data),
            ):
                result = send_mail(request)
            self.assertEqual(
                result,
                {
                    "outbox_id": "outbox-1",
                    "status": "PROVIDER_ACCEPTED",
                    "provider_message_id": "msg-live-1",
                },
            )
            self.assertEqual(post_mock.call_args.args[0], LIVE_URL)
            sent_json = post_mock.call_args.kwargs["json"]
            self.assertEqual(sent_json["category"], event_type)
            self.assertIn(expected_snippet, sent_json["text"])
            self.assertIn(expected_snippet, sent_json["html"])

    @patch.dict(
        "os.environ",
        {
            "APP_ENV": "dev",
            "MAILTRAP_MODE": "sandbox",
            "MAILTRAP_API_TOKEN": "tok-sandbox",
            "MAILTRAP_INBOX_ID": "5116162",
            "MAILTRAP_FROM_EMAIL": "no-reply@veloaxis.liems.io.vn",
        },
        clear=False,
    )
    @patch("main.requests.post")
    def test_sandbox_mode_escapes_html(self, post_mock):
        resp = Mock(status_code=200)
        resp.json.return_value = {"success": True, "message_ids": ["msg-sb-1"]}
        post_mock.return_value = resp

        body = _payload(
            event_type="ORDER_STATUS_UPDATED",
            template_data={
                "order_number": "VA-2026-0002",
                "status": "CANCELLED",
                "note": "<script>alert(1)</script>",
            },
        )
        with self.app.test_request_context("/v1/send-mail", method="POST", json=body):
            result = send_mail(request)

        self.assertEqual(result["status"], "PROVIDER_ACCEPTED")
        self.assertEqual(
            post_mock.call_args.args[0],
            "https://sandbox.api.mailtrap.io/api/send/5116162",
        )
        sent_html = post_mock.call_args.kwargs["json"]["html"]
        self.assertNotIn("<script>", sent_html)
        self.assertIn("&lt;script&gt;", sent_html)

    @patch.dict(
        "os.environ",
        {
            "APP_ENV": "dev",
            "MAILTRAP_MODE": "live",
            "MAILTRAP_API_TOKEN": "tok-live",
            "MAILTRAP_FROM_EMAIL": "no-reply@veloaxis.liems.io.vn",
        },
        clear=False,
    )
    def test_rejects_invalid_template_data(self):
        invalid_cases = [
            ("EMAIL_VERIFY", {"verification_url": "http://veloaxis.liems.io.vn/v"}),
            ("EMAIL_VERIFY", {"otp_code": "12ab"}),
            ("PASSWORD_CHANGE_OTP", {"otp_code": "123"}),
            ("PASSWORD_RESET", {"reset_url": "http://veloaxis.liems.io.vn/reset"}),
            ("ORDER_STATUS_UPDATED", {"order_number": "VA-1", "status": "UNKNOWN"}),
        ]
        for event_type, template_data in invalid_cases:
            with self.app.test_request_context(
                "/v1/send-mail",
                method="POST",
                json=_payload(event_type=event_type, template_data=template_data),
            ):
                self.assertEqual(
                    send_mail(request), ({"code": "INVALID_TEMPLATE_DATA"}, 422)
                )

    @patch.dict(
        "os.environ",
        {
            "APP_ENV": "dev",
            "MAILTRAP_MODE": "live",
            "MAILTRAP_API_TOKEN": "tok-live",
            "MAILTRAP_FROM_EMAIL": "no-reply@veloaxis.liems.io.vn",
        },
        clear=False,
    )
    @patch("main.requests.post")
    def test_maps_rate_limit_and_permanent_errors(self, post_mock):
        post_mock.return_value = Mock(status_code=429)
        with self.app.test_request_context(
            "/v1/send-mail", method="POST", json=_payload()
        ):
            self.assertEqual(
                send_mail(request), {"outbox_id": "outbox-1", "status": "RETRYABLE"}
            )

        post_mock.return_value = Mock(status_code=400)
        with self.app.test_request_context(
            "/v1/send-mail", method="POST", json=_payload()
        ):
            self.assertEqual(
                send_mail(request),
                {"outbox_id": "outbox-1", "status": "FAILED_PERMANENT"},
            )
