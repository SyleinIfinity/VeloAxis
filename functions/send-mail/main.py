import html
import json
import os
import re
from pathlib import Path
from string import Template
from urllib.parse import urlsplit

import requests
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parent
CONTRACTS = ROOT / "contracts"
if not CONTRACTS.is_dir():
    CONTRACTS = ROOT.parents[1] / "contracts"

SANDBOX_URL = "https://sandbox.api.mailtrap.io/api/send/{inbox}"
LIVE_URL = "https://send.api.mailtrap.io/api/send"
OTP_RE = re.compile(r"^\d{6}$")

ORDER_STATUS_LABELS = {
    "CONFIRMED": "Đã xác nhận",
    "PREPARING": "Đang chuẩn bị hàng",
    "SHIPPING": "Đang giao hàng",
    "COMPLETED": "Đã giao thành công",
    "CANCELLED": "Đã hủy",
    "EXPIRED": "Đã hết hạn thanh toán",
}


def _format_vnd(amount: int) -> str:
    return f"{amount:,}".replace(",", ".") + " ₫"


def _valid_https_url(value: object) -> str | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        parsed = urlsplit(value)
    except ValueError:
        return None
    if parsed.scheme != "https" or not parsed.hostname:
        return None
    return value


def _valid_otp(value: object) -> str | None:
    if not isinstance(value, str) or not OTP_RE.match(value):
        return None
    return value


def _expires_text(data: dict, default_minutes: int) -> str:
    raw = data.get("expires_minutes")
    minutes = (
        raw
        if isinstance(raw, int) and not isinstance(raw, bool) and 1 <= raw <= 4320
        else default_minutes
    )
    if minutes >= 120 and minutes % 60 == 0:
        return f"Có hiệu lực trong {minutes // 60} giờ."
    return f"Có hiệu lực trong {minutes} phút."


def _mailtrap_endpoint() -> tuple[str, str, str, str] | None:
    mode = os.getenv("MAILTRAP_MODE", "sandbox").strip().lower()
    token = os.getenv("MAILTRAP_API_TOKEN", "").strip()
    sender = os.getenv("MAILTRAP_FROM_EMAIL", "").strip()
    sender_name = os.getenv("MAILTRAP_FROM_NAME", "VeloAxis").strip() or "VeloAxis"
    if not token or not sender:
        return None
    if mode == "sandbox":
        inbox = os.getenv("MAILTRAP_INBOX_ID", "").strip()
        if not inbox.isascii() or not inbox.isdecimal():
            return None
        return SANDBOX_URL.format(inbox=inbox), token, sender, sender_name
    if mode == "live":
        return LIVE_URL, token, sender, sender_name
    return None


def _render_verify(data: dict) -> tuple[str, str, str] | None:
    url_raw = data.get("verification_url")
    otp_raw = data.get("otp_code")

    verification_url = _valid_https_url(url_raw) if url_raw is not None else None
    if url_raw is not None and verification_url is None:
        return None
    otp_code = _valid_otp(otp_raw) if otp_raw is not None else None
    if otp_raw is not None and otp_code is None:
        return None
    if not verification_url and not otp_code:
        return None

    expiry = _expires_text(data, 5)
    parts_txt: list[str] = ["Xin chào,"]
    parts_html: list[str] = ["<p>Xin chào,</p>"]

    if otp_code:
        parts_txt.append(
            f"Mã OTP đăng ký / xác minh email tại VeloAxis của bạn là: {otp_code} ({expiry})"
        )
        parts_html.append(
            "<p>Mã OTP đăng ký / xác minh email tại VeloAxis của bạn là: "
            f"<strong style='font-size:20px;letter-spacing:3px'>{html.escape(otp_code)}</strong>"
            f" ({html.escape(expiry)})</p>"
        )

    if verification_url:
        tpl = (ROOT / "templates" / "verify.txt").read_text(encoding="utf-8").strip()
        parts_txt.append(
            Template(tpl).substitute({"verification_url": verification_url})
        )
        safe_url = html.escape(verification_url, quote=True)
        parts_html.append(
            f"<p>Mở liên kết sau để xác minh email của bạn: "
            f'<a href="{safe_url}">{safe_url}</a></p>'
        )

    parts_txt.append("Không chia sẻ mã hoặc liên kết này cho bất kỳ ai.\nVeloAxis")
    parts_html.append(
        "<p><small>Không chia sẻ mã hoặc liên kết này cho bất kỳ ai. — VeloAxis</small></p>"
    )
    return (
        "Mã OTP xác minh email — VeloAxis",
        "\n\n".join(parts_txt),
        "".join(parts_html),
    )


def _render_password_change_otp(data: dict) -> tuple[str, str, str] | None:
    otp_code = _valid_otp(data.get("otp_code"))
    if otp_code is None:
        return None
    expiry = _expires_text(data, 5)
    text_body = "\n\n".join(
        [
            "Xin chào,",
            f"Mã OTP xác nhận thiết lập / đổi mật khẩu tại VeloAxis là: {otp_code}",
            f"{expiry} Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email và kiểm tra bảo mật tài khoản.",
            "Trân trọng,\nVeloAxis",
        ]
    )
    html_body = (
        "<p>Xin chào,</p>"
        "<p>Mã OTP xác nhận thiết lập / đổi mật khẩu tại VeloAxis là: "
        f"<strong style='font-size:20px;letter-spacing:3px'>{html.escape(otp_code)}</strong></p>"
        f"<p>{html.escape(expiry)} Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email và kiểm tra bảo mật tài khoản.</p>"
        "<p><small>Trân trọng, VeloAxis</small></p>"
    )
    return "Mã OTP đổi mật khẩu — VeloAxis", text_body, html_body


def _render_password_reset(data: dict) -> tuple[str, str, str] | None:
    reset_url = _valid_https_url(data.get("reset_url"))
    if reset_url is None:
        return None
    expiry = _expires_text(data, 15)
    safe_url = html.escape(reset_url, quote=True)
    text_body = "\n\n".join(
        [
            "Xin chào,",
            "Mở liên kết dưới đây để xác nhận tài khoản và đặt lại mật khẩu VeloAxis:",
            reset_url,
            f"{expiry} Liên kết chỉ dùng được một lần. Nếu không phải bạn yêu cầu, hãy bỏ qua email này.",
            "Trân trọng,\nVeloAxis",
        ]
    )
    html_body = (
        "<p>Xin chào,</p>"
        "<p>Nhấn vào liên kết dưới đây để xác nhận tài khoản và đặt lại mật khẩu VeloAxis:</p>"
        f'<p><a href="{safe_url}">Đặt lại mật khẩu VeloAxis</a></p>'
        f"<p><small>Hoặc sao chép liên kết: {safe_url}</small></p>"
        f"<p>{html.escape(expiry)} Liên kết chỉ dùng được một lần.</p>"
        "<p><small>Trân trọng, VeloAxis</small></p>"
    )
    return "Khôi phục mật khẩu — VeloAxis", text_body, html_body


def _render_order(data: dict) -> tuple[str, str, str] | None:
    order_number = data.get("order_number")
    if not isinstance(order_number, str) or not order_number.strip():
        return None
    order_number = order_number.strip()

    tpl = (ROOT / "templates" / "order.txt").read_text(encoding="utf-8").strip()
    headline = Template(tpl).substitute({"order_number": order_number})
    customer_name = data.get("customer_name")
    total_amount = data.get("total_amount")
    items = data.get("items")

    lines_txt: list[str] = []
    lines_html: list[str] = []

    if isinstance(customer_name, str) and customer_name.strip():
        clean_name = customer_name.strip()
        lines_txt.append(f"Xin chào {clean_name},")
        lines_html.append(
            f"<p>Xin chào <strong>{html.escape(clean_name)}</strong>,</p>"
        )

    lines_txt.append(headline)
    lines_html.append(f"<p>{html.escape(headline)}</p>")

    if isinstance(items, list) and items:
        item_txt: list[str] = []
        item_html: list[str] = []
        for item in items:
            if not isinstance(item, dict):
                continue
            name = item.get("name")
            qty = item.get("quantity")
            unit_price = item.get("unit_price")
            if not isinstance(name, str) or not isinstance(qty, int):
                continue
            price_str = (
                f" — {_format_vnd(unit_price)}"
                if isinstance(unit_price, int) and not isinstance(unit_price, bool)
                else ""
            )
            item_txt.append(f"- {name} x{qty}{price_str}")
            item_html.append(
                f"<li>{html.escape(name)} &times;{qty}{html.escape(price_str)}</li>"
            )
        if item_txt:
            lines_txt.append("\n".join(item_txt))
            lines_html.append(f"<ul>{''.join(item_html)}</ul>")

    if isinstance(total_amount, int) and not isinstance(total_amount, bool):
        formatted = _format_vnd(total_amount)
        lines_txt.append(f"Tổng thanh toán: {formatted}")
        lines_html.append(
            f"<p>Tổng thanh toán: <strong>{html.escape(formatted)}</strong></p>"
        )

    lines_txt.append("Cảm ơn bạn đã mua sắm tại VeloAxis.")
    lines_html.append("<p>Cảm ơn bạn đã mua sắm tại VeloAxis.</p>")
    return (
        f"Xác nhận thanh toán đơn {order_number}",
        "\n\n".join(lines_txt),
        "".join(lines_html),
    )


def _render_order_status(data: dict) -> tuple[str, str, str] | None:
    order_number = data.get("order_number")
    status_code = data.get("status")
    if (
        not isinstance(order_number, str)
        or not order_number.strip()
        or not isinstance(status_code, str)
        or status_code.strip().upper() not in ORDER_STATUS_LABELS
    ):
        return None
    order_number = order_number.strip()
    status_label = ORDER_STATUS_LABELS[status_code.strip().upper()]
    customer_name = data.get("customer_name")
    note = data.get("note")

    lines_txt: list[str] = []
    lines_html: list[str] = []

    if isinstance(customer_name, str) and customer_name.strip():
        clean_name = customer_name.strip()
        lines_txt.append(f"Xin chào {clean_name},")
        lines_html.append(
            f"<p>Xin chào <strong>{html.escape(clean_name)}</strong>,</p>"
        )

    summary = f"Đơn hàng {order_number} đã chuyển sang trạng thái: {status_label}."
    lines_txt.append(summary)
    lines_html.append(
        f"<p>Đơn hàng <strong>{html.escape(order_number)}</strong> đã chuyển sang trạng thái: "
        f"<strong>{html.escape(status_label)}</strong>.</p>"
    )

    if isinstance(note, str) and note.strip():
        clean_note = note.strip()
        lines_txt.append(f"Ghi chú: {clean_note}")
        lines_html.append(f"<p>Ghi chú: {html.escape(clean_note)}</p>")

    lines_txt.append("Theo dõi chi tiết tại VeloAxis.")
    lines_html.append("<p><small>Theo dõi chi tiết tại VeloAxis.</small></p>")
    return (
        f"Cập nhật đơn hàng {order_number}: {status_label}",
        "\n\n".join(lines_txt),
        "".join(lines_html),
    )


def _render_staff_invitation(data: dict) -> tuple[str, str, str] | None:
    invite_url = _valid_https_url(data.get("invite_url") or data.get("activation_url"))
    if invite_url is None:
        return None
    full_name = str(data.get("full_name") or "Nhân viên").strip()
    user_code = str(data.get("user_code") or data.get("employee_code") or "").strip()
    expiry = _expires_text(data, 2880)
    safe_url = html.escape(invite_url, quote=True)
    text_body = "\n\n".join(
        [
            f"Xin chào {full_name},",
            f"Bạn đã được mời tham gia vận hành VeloAxis với mã nhân viên {user_code or 'NV'}.",
            f"Mở liên kết sau để kích hoạt tài khoản và đặt mật khẩu: {invite_url}",
            expiry,
            "Trân trọng,\nVeloAxis",
        ]
    )
    html_body = (
        f"<p>Xin chào <strong>{html.escape(full_name)}</strong>,</p>"
        f"<p>Bạn đã được mời tham gia vận hành VeloAxis với mã nhân viên <strong>{html.escape(user_code or 'NV')}</strong>.</p>"
        f'<p><a href="{safe_url}">Kích hoạt tài khoản nhân viên</a></p>'
        f"<p><small>{html.escape(expiry)} — VeloAxis</small></p>"
    )
    return "Lời mời kích hoạt tài khoản nhân viên — VeloAxis", text_body, html_body


def _render_voucher_granted(data: dict) -> tuple[str, str, str] | None:
    voucher_code = data.get("voucher_code")
    if not isinstance(voucher_code, str) or not voucher_code.strip():
        return None
    release_name = str(
        data.get("release_name") or data.get("title") or "Ưu đãi VeloAxis"
    ).strip()
    customer_name = str(data.get("customer_name") or "Quý khách").strip()
    text_body = "\n\n".join(
        [
            f"Xin chào {customer_name},",
            f"Bạn vừa nhận được voucher cá nhân {voucher_code.strip()} từ đợt ưu đãi {release_name}.",
            "Đăng nhập VeloAxis để kiểm tra ví voucher và áp dụng khi thanh toán.",
            "Trân trọng,\nVeloAxis",
        ]
    )
    html_body = (
        f"<p>Xin chào <strong>{html.escape(customer_name)}</strong>,</p>"
        f"<p>Bạn vừa nhận được voucher cá nhân <strong>{html.escape(voucher_code.strip())}</strong> "
        f"từ đợt ưu đãi <strong>{html.escape(release_name)}</strong>.</p>"
        "<p>Đăng nhập VeloAxis để kiểm tra ví voucher và áp dụng khi thanh toán.</p>"
        "<p><small>Trân trọng, VeloAxis</small></p>"
    )
    return (
        f"Bạn nhận được voucher {voucher_code.strip()} — VeloAxis",
        text_body,
        html_body,
    )


RENDERERS = {
    "EMAIL_VERIFY": _render_verify,
    "PASSWORD_CHANGE_OTP": _render_password_change_otp,
    "PASSWORD_RESET": _render_password_reset,
    "ORDER_PAYMENT_SUCCEEDED": _render_order,
    "ORDER_STATUS_UPDATED": _render_order_status,
    "STAFF_INVITATION": _render_staff_invitation,
    "VOUCHER_GRANTED": _render_voucher_granted,
}


def send_mail(request):
    if request.path != "/v1/send-mail" or request.method != "POST":
        return {"code": "NOT_FOUND"}, 404
    payload = request.get_json(silent=True)
    schema = json.loads(
        (CONTRACTS / "commands/send-mail.v1.schema.json").read_text(encoding="utf-8")
    )
    if not Draft202012Validator(schema, format_checker=FormatChecker()).is_valid(
        payload
    ):
        return {"code": "INVALID_CONTRACT"}, 422
    if payload["environment"] != os.getenv("APP_ENV", "dev"):
        return {"code": "ENVIRONMENT_MISMATCH"}, 422

    endpoint_cfg = _mailtrap_endpoint()
    if endpoint_cfg is None:
        return {"code": "SANDBOX_UNCONFIGURED"}, 503
    endpoint, token, sender, sender_name = endpoint_cfg

    event_type = payload["event_type"]
    renderer = RENDERERS.get(event_type)
    rendered = renderer(payload["template_data"]) if renderer else None
    if rendered is None:
        return {"code": "INVALID_TEMPLATE_DATA"}, 422
    subject, text_body, html_body = rendered

    outbox_id = payload["outbox_id"]
    try:
        result = requests.post(
            endpoint,
            headers={"Authorization": f"Bearer {token}"},
            json={
                "from": {"email": sender, "name": sender_name},
                "to": [{"email": payload["recipient"]}],
                "subject": subject,
                "text": text_body,
                "html": html_body,
                "category": event_type,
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
                response_data = {
                    "outbox_id": outbox_id,
                    "status": "PROVIDER_ACCEPTED",
                }
                message_ids = body.get("message_ids")
                if isinstance(message_ids, list) and message_ids:
                    response_data["provider_message_id"] = str(message_ids[0])
                return response_data
    except (ValueError, requests.RequestException):
        pass
    return {"outbox_id": outbox_id, "status": "OUTCOME_UNKNOWN"}
