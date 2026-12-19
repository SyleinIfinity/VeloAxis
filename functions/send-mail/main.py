import json
import os
from pathlib import Path
from string import Template
from urllib.parse import urlsplit

import requests
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parent
CONTRACTS = ROOT / "contracts"
if not CONTRACTS.is_dir():
    CONTRACTS = ROOT.parents[1] / "contracts"
TEMPLATES = {
    "ORDER_PAYMENT_SUCCEEDED": ("Xác nhận thanh toán", "order.txt", "order_number"),
    "EMAIL_VERIFY": ("Xác minh email", "verify.txt", "verification_url"),
}


def send_mail(request):
    if request.path != "/v1/send-mail" or request.method != "POST":
        return {"code": "NOT_FOUND"}, 404
    payload = request.get_json(silent=True)
    schema = json.loads((CONTRACTS / "commands/send-mail.v1.schema.json").read_text())
    if not Draft202012Validator(schema, format_checker=FormatChecker()).is_valid(
        payload
    ):
        return {"code": "INVALID_CONTRACT"}, 422
    if payload["environment"] != os.getenv("APP_ENV", "dev"):
        return {"code": "ENVIRONMENT_MISMATCH"}, 422

    outbox_id = payload["outbox_id"]
    token, inbox, sender = (
        os.getenv(name, "")
        for name in ("MAILTRAP_API_TOKEN", "MAILTRAP_INBOX_ID", "MAILTRAP_FROM_EMAIL")
    )
    if not token or not inbox.isascii() or not inbox.isdecimal() or not sender:
        return {"code": "SANDBOX_UNCONFIGURED"}, 503
    subject, filename, field = TEMPLATES[payload["event_type"]]
    value = payload["template_data"].get(field)
    if not isinstance(value, str) or not value:
        return {"code": "INVALID_TEMPLATE_DATA"}, 422
    if field == "verification_url":
        try:
            url = urlsplit(value)
            if url.scheme != "https" or not url.hostname:
                return {"code": "INVALID_TEMPLATE_DATA"}, 422
        except ValueError:
            return {"code": "INVALID_TEMPLATE_DATA"}, 422
    content = Template((ROOT / "templates" / filename).read_text()).substitute(
        {field: value}
    )

    try:
        result = requests.post(
            f"https://sandbox.api.mailtrap.io/api/send/{inbox}",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "from": {"email": sender},
                "to": [{"email": payload["recipient"]}],
                "subject": subject,
                "text": content,
            },
            timeout=8,
            allow_redirects=False,
        )
        if result.status_code == 429:
            return {"outbox_id": outbox_id, "status": "RETRYABLE"}
        if 400 <= result.status_code < 500:
            return {"outbox_id": outbox_id, "status": "FAILED_PERMANENT"}
        if 200 <= result.status_code < 300:
            body = result.json()
            if isinstance(body, dict) and body.get("success") is True:
                return {"outbox_id": outbox_id, "status": "PROVIDER_ACCEPTED"}
    except (ValueError, requests.RequestException):
        pass
    return {"outbox_id": outbox_id, "status": "OUTCOME_UNKNOWN"}
