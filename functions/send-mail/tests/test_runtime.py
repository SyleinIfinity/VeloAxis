from unittest import TestCase

from flask import Flask, request
from main import send_mail


class MailRuntimeTest(TestCase):
    def test_mail_rejects_invalid_contract(self):
        app = Flask(__name__)
        with app.test_request_context("/v1/send-mail", method="POST", json={}):
            self.assertEqual(send_mail(request), ({"code": "INVALID_CONTRACT"}, 422))
