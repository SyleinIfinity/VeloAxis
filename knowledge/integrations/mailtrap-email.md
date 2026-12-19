# Email xác nhận qua Mailtrap

## Từ điển và cấu hình

| Tên/khóa | Nghĩa, cách dùng |
|---|---|
| **Email Sandbox** | Hứng thư thử vào inbox ảo; không gửi đến khách thật; không cần domain. Dùng local/CI/staging. |
| **Email Live Sending** | Gửi email thật; cần domain verified và compliance được chấp thuận. Email đơn hàng là transactional. |
| **Email API** | HTTPS/JSON + Bearer API token. Sandbox cần Inbox ID trong URL. |
| **SMTP** | Host/port/username/password riêng theo Sandbox hoặc Live integration; không trộn credentials. |
| **Cloud Run function** | HTTP handler Python chạy mã tích hợp; không phải email provider. |
| `MAILTRAP_MODE` | `sandbox` mặc định khi thử; `live` chỉ do server deploy config quyết định. |
| `MAILTRAP_API_TOKEN` | Bearer API token; Secret Manager only. **Secret.** |
| `MAILTRAP_INBOX_ID` | Inbox đích khi gửi Sandbox API; không thay API token. |
| `MAILTRAP_SANDBOX_API_URL` | Base endpoint Sandbox, mặc định Global; set EU khi account dùng EU. |
| `MAILTRAP_FROM_EMAIL` | Sender; live dùng domain đủ điều kiện gửi. |
| `MAILTRAP_SUPPORT_EMAIL` | Email hỗ trợ trong receipt, thay bằng địa chỉ shop đã chốt. |
| `MAILTRAP_LIVE_API_URL` | Tuỳ chọn: endpoint live EU; mặc định Global. |
| `FUNCTION_URL` | URL Cloud Run function; cũng là ID token audience. |

## Kiến trúc và bất biến nghiệp vụ/bảo mật

```mermaid
flowchart LR
    P[Stripe webhook] -->|public HTTPS, raw body + signature| W[Webhook Function: verify]
    W -->|event đã xác minh| A[FastAPI: reconcile + commit Payment, Order, Outbox]
    A --> O[Outbox worker sau commit]
    O -->|HTTPS + ID token| F[Mail Send Function riêng tư]
    F -->|API token từ Secret Manager| M[Mailtrap]
    M -->|sandbox| S[Inbox thử]
    M -->|live| C[Khách hàng]
```

- Webhook Function là HTTPS public để Stripe gửi sự kiện; xác minh chữ ký trên raw body trước khi tin payload, rồi chuyển event tới FastAPI. FastAPI đối soát và cùng một DB transaction cập nhật Payment/Order, ghi Outbox; webhook chỉ ack Stripe sau khi FastAPI xác nhận đã commit, đồng thời giữ xử lý ngắn và dedupe event để chịu retry. Worker chỉ gửi sau commit. [S1]
- Mail Send Function riêng tư, chỉ worker gọi bằng `roles/run.invoker` và Google-signed ID token có `aud` đúng URL. Nếu worker nằm trong FastAPI service, dùng FastAPI runtime SA; nếu worker tách service thì cấp role cho worker SA. Không public `allUsers`, không browser, không dùng access token thay ID token. [G1, G2]
- Webhook Function có secret Stripe riêng; Mail Send Function runtime SA có `roles/secretmanager.secretAccessor` cho token Mailtrap. Worker identity cần Cloud Run Invoker (cùng FastAPI service thì dùng runtime SA của FastAPI). Không lưu secrets trong source, payload, log hoặc Git. [G3]
- Dedupe webhook receipt theo `stripe_event_id`; tạo tối đa một email/order bằng unique key Outbox `(order_id, event_type)`. `event_id` trong request là ID bản ghi Outbox, không phải Stripe event ID. Email lỗi không đảo ngược payment. Stripe cũng khuyến nghị xử lý event bất đồng bộ và không phụ thuộc thứ tự giao event. [S1]
- `202`/2xx từ Mailtrap là provider đã nhận request, không chứng minh thư đã giao. Worker phải ghi `provider_accepted`; delivery được đối soát riêng. Timeout sau khi gửi có thể chưa rõ kết quả và không được tự retry ngay.
- Escape HTML động; luôn có Plain Text. Chỉ gửi mã đơn, mặt hàng/số lượng, tổng tiền/tiền tệ, thời gian và thông tin hỗ trợ; không gửi dữ liệu thẻ/bí mật thanh toán.

## API, SMTP, đăng ký và domain

| Tác vụ | Global | EU |
|---|---|---|
| Sandbox API | `https://sandbox.api.mailtrap.io/api/send/{inbox_id}` | `https://sandbox.api.eu.mailtrap.io/api/send/{inbox_id}` |
| Live transactional API | `https://send.api.mailtrap.io/api/send` | `https://send.api.eu.mailtrap.io/api/send` |
| Sandbox SMTP (ví dụ port) | `sandbox.smtp.mailtrap.io:2525` | `sandbox.smtp.eu.mailtrap.io:2525` |

API token ≠ SMTP password. Inbox ID chỉ là định danh Sandbox. SMTP lấy host/port/user/password từ đúng Integration (Sandbox hoặc Sending Domain); không trộn credentials. Sandbox bắt thư thử, không delivery thật. [M1, M2]

Quota snapshot **18/12/2026**: Free Live Sending = 4.000 email/tháng, 150/ngày, 1 domain; Free Sandbox = 50 thư thử/tháng, 1 Sandbox, 10 thư/Sandbox. Sản phẩm có quota/gói riêng; Free Live dừng gửi khi hết quota. Giá/quota thay đổi, kiểm tra lại trước deploy. [M4, M5]

### Cấu hình theo thứ tự (UI và quyền)

1. **Tài khoản thử:** Email Testing → Sandboxes → tạo/mở Sandbox → Integration lấy Inbox ID/SMTP; Settings → API Tokens tạo API token. [M1, M2, M6]
2. **Gửi thật:** Sending Domains → Add Domain → chép DNS record Mailtrap cấp vào DNS provider → Verify DNS; hoàn tất compliance form nếu được yêu cầu. Chỉ dùng khi domain/sender được phép gửi. [M2, M3]
3. **Mailtrap secret:** Google Cloud Console → Secret Manager → tạo secret/version; cấp Secret Manager Secret Accessor cho Mail Send Function runtime SA. Trong Cloud Run service → Edit & deploy → Containers / Variables & Secrets → Reference a secret `MAILTRAP_API_TOKEN`, pin version. [G3]
4. **Private IAM:** Cloud Run → chọn Mail Send Function → Permissions → Add principal = outbox worker SA → Cloud Run Invoker. Không thêm `allUsers`; xác nhận authentication required. Webhook Function của Stripe là endpoint riêng và cần public HTTPS. [G1, G2, G5]
5. **Thử:** gọi Mail Send Function qua outbox worker identity; xem HTTP response, Cloud Logging và Mailtrap → Sandboxes → inbox → messages. Sandbox không gửi thư tới khách thật. [M1, G5]

## Hợp đồng request

Outbox worker POST JSON sau transaction commit; các trường thanh toán/đơn lấy từ Payment và Order đã đối soát. `event_id` là ID row Outbox; `stripe_event_id` được dedupe nội bộ ở webhook/FastAPI, không dùng thay ID Outbox.

```json
{
  "event_id": "outbox-01JEXAMPLE",
  "event_type": "order.payment_succeeded",
  "payment_id": "pi_test_123",
  "order_id": "DH-2026-00123", "payment_status": "paid",
  "recipient": "khach@example.com", "customer_name": "Nguyen Van A",
  "currency": "VND", "total_amount": 12790000,
  "paid_at": "2026-12-18T08:30:00+07:00",
  "items": [
    {"name": "Xe đạp City", "quantity": 1, "unit_price": 11990000},
    {"name": "Mũ bảo hiểm", "quantity": 1, "unit_price": 800000}
  ]
}
```

Đây là dữ liệu minh hoạ; không nhận payload từ client. Backend xác minh `event_type=order.payment_succeeded`, `payment_status=paid`, người nhận và `total_amount` cuối cùng sau discount/shipping/tax theo quy tắc order trước khi ghi Outbox. Function kiểm tra định dạng/trường/số tiền không âm; nó không tự tính lại tổng từ items vì payload chưa mô tả đầy đủ các khoản điều chỉnh. Xác nhận contract này với [mục 6.4 của Stripe](stripe-payment.md) và người phụ trách Stripe trước khi tích hợp.

## Gửi thư và xử lý lỗi

Xem [triển khai Function và IAM](../cloud/cloud-run-functions.md). Entry point mẫu `send_order_confirmation` dùng `functions-framework` và `requests`. Worker chỉ gọi Function sau khi giao dịch xác nhận thanh toán đã commit.

Worker phải phân loại HTTP status và trường `error`, không dùng `raise_for_status()` để retry mọi lỗi 5xx giống nhau:

| Kết quả | Outbox worker |
|---|---|
| Function `202 accepted` | Lưu `provider_accepted`; không gọi lại. Chưa đồng nghĩa delivered. |
| Function `400`/`409` | Payload sai hoặc order/event chưa hợp lệ; `failed_permanent`/điều tra, không tự retry. |
| Function `401`/`403` | Caller ID token/audience hoặc IAM Invoker sai; sửa cấu hình. |
| Mailtrap `401` hoặc `4xx` (function trả `502 mail_provider_rejected`) | `failed_permanent`, cảnh báo người vận hành, **không retry tự động**. Payment vẫn `paid`. |
| Mailtrap `429`/`5xx`, connect timeout (function trả `503 mail_provider_temporary_failure`/`unavailable`) | Retry hữu hạn theo exponential backoff; ghi attempt count. |
| Read timeout/connection reset sau POST (function trả `504 mail_provider_outcome_unknown`) | Ghi `outcome_unknown`; không auto retry. Đối soát Mailtrap logs theo recipient/order/time trước khi quyết định gửi lại. |
| Function không start | Kiểm tra Cloud Logging, secret IAM/version, dependency và revision. |

Trạng thái tối thiểu: `pending → sending → provider_accepted`; lỗi tạm thời quay lại `pending` sau backoff; lỗi 4xx là `failed_permanent`; kết quả request mơ hồ là `outcome_unknown` chờ đối soát. Outbox lưu bền, không giữ trạng thái chỉ trong memory.

### Ca nghiệm thu khi triển khai (chưa chạy)

| Tình huống | Kết quả mong đợi |
|---|---|
| Order `paid`, payload hợp lệ, total lấy từ Order cuối cùng | Sandbox nhận đúng một thư; recipient, amount sau discount/shipping/tax và nội dung khớp Order. |
| Gọi send function với unpaid hoặc event type khác | `409`; không gọi Mailtrap. |
| Stripe gửi lặp cùng `stripe_event_id` | Một lần reconcile/Outbox. Cùng `(order_id,event_type)` không tạo email thứ hai. |
| Mailtrap trả `401` | Function trả `502 mail_provider_rejected`; worker đánh failed permanent, không retry; Payment vẫn `paid`. |
| Mailtrap `429`/`5xx` hoặc connect timeout | Retry giới hạn/backoff theo policy. |
| Read timeout sau khi gửi | `outcome_unknown`; không resend trước khi tra Mailtrap logs. |
| Mailtrap trả thành công, function trả `202` | Outbox `provider_accepted`; không retry; delivery vẫn cần theo dõi riêng. |

Trước Live cần chốt domain, DNS/compliance, sender, region, quota và outbox policy; sau khi gửi thật, đối soát Mailtrap logs/delivery. [M1–M6, G1–G5, S1]

## Phụ lục A. Ví dụ triển khai chưa chạy

### Deploy và IAM (mẫu; chưa thực thi)

Source Python function: `main.py`, entry point `send_order_confirmation`, `requirements.txt` gồm `functions-framework` và `requests`. [G4]

Tạo secret và cấp quyền đọc cho **function runtime SA**:

```bash
gcloud config set project PROJECT_ID
gcloud services enable run.googleapis.com secretmanager.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com iam.googleapis.com sts.googleapis.com iamcredentials.googleapis.com
gcloud secrets create mailtrap-api-token --replication-policy=automatic
printf '%s' "$MAILTRAP_API_TOKEN" | gcloud secrets versions add mailtrap-api-token --data-file=-
gcloud secrets add-iam-policy-binding mailtrap-api-token \
  --member="serviceAccount:mailer-runtime@PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

Deploy private function: thay project, Inbox ID, region, sender; kiểm tra base image được hỗ trợ và bỏ qua mọi lựa chọn public access:

```bash
gcloud run deploy send-order-email \
  --source . --function send_order_confirmation --base-image python313 \
  --region asia-southeast1 \
  --service-account mailer-runtime@PROJECT_ID.iam.gserviceaccount.com \
  --update-secrets MAILTRAP_API_TOKEN=mailtrap-api-token:1 \
  --set-env-vars MAILTRAP_MODE=sandbox,MAILTRAP_INBOX_ID=INBOX_ID,MAILTRAP_SANDBOX_API_URL=https://sandbox.api.mailtrap.io/api/send,MAILTRAP_FROM_EMAIL=no-reply@example.com,MAILTRAP_SUPPORT_EMAIL=support@example.com
```

Cấp Invoker riêng cho **outbox worker SA** (dùng FastAPI runtime SA nếu worker chạy cùng service):

```bash
gcloud run services add-iam-policy-binding send-order-email \
  --region asia-southeast1 \
  --member="serviceAccount:outbox-worker@PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/run.invoker"
```

## Phụ lục B. Mã minh họa chưa chạy

### Mẫu Python function (Sandbox mặc định)

`requirements.txt`:

```text
functions-framework==3.*
requests>=2.32,<3
```

`main.py`:

```python
import html
import logging
import os
import re
from urllib.parse import quote

import functions_framework
import requests


@functions_framework.http
def send_order_confirmation(request):
    if request.content_length is not None and request.content_length > 64 * 1024:
        return {"error": "request_too_large"}, 413
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        return {"error": "expected_json_object"}, 400
    required = ("event_id", "event_type", "payment_id", "order_id", "payment_status",
                "recipient", "currency", "total_amount", "paid_at", "items")
    if any(k not in d for k in required):
        return {"error": "missing_fields"}, 400
    string_fields = ("event_id", "event_type", "payment_id", "order_id", "payment_status",
                     "recipient", "paid_at", "currency")
    if any(not isinstance(d[k], str) or not d[k].strip() for k in string_fields):
        return {"error": "invalid_order_data"}, 400
    if d["event_type"] != "order.payment_succeeded":
        return {"error": "unsupported_event_type"}, 409
    if d["payment_status"] != "paid":
        return {"error": "order_not_paid"}, 409
    if d["currency"] != "VND":
        return {"error": "unsupported_currency"}, 400

    try:
        event_id = str(d["event_id"])
        event_type = str(d["event_type"])
        payment_id = str(d["payment_id"])
        order_id = str(d["order_id"]).strip()
        recipient = str(d["recipient"]).strip()
        paid_at = str(d["paid_at"]).strip()
        total = d["total_amount"]
        if (not event_id or not payment_id or not order_id or len(order_id) > 64
                or "\n" in order_id or "\r" in order_id or not paid_at
                or len(recipient) > 254
                or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", recipient)
                or type(total) is not int or total < 0):
            raise ValueError()
        if not isinstance(d["items"], list) or not 1 <= len(d["items"]) <= 100:
            raise ValueError()
        html_rows, text_rows = [], []
        for item in d["items"]:
            if not isinstance(item, dict):
                raise ValueError()
            name, qty, price = item["name"], item["quantity"], item["unit_price"]
            if (not isinstance(name, str) or not name.strip() or len(name) > 200
                    or type(qty) is not int or qty <= 0
                    or type(price) is not int or price < 0):
                raise ValueError()
            html_rows.append(f"<li>{html.escape(name)} × {qty} — {price:,} ₫</li>")
            text_rows.append(f"- {name} × {qty}: {price:,} ₫")
    except (KeyError, TypeError, ValueError):
        return {"error": "invalid_order_data"}, 400

    mode = os.environ.get("MAILTRAP_MODE", "sandbox")
    if mode == "sandbox":
        base = os.environ.get(
            "MAILTRAP_SANDBOX_API_URL", "https://sandbox.api.mailtrap.io/api/send"
        )
        endpoint = f"{base.rstrip('/')}/{quote(os.environ['MAILTRAP_INBOX_ID'], safe='')}"
    elif mode == "live":
        endpoint = os.environ.get("MAILTRAP_LIVE_API_URL", "https://send.api.mailtrap.io/api/send")
    else:
        return {"error": "invalid_mailtrap_mode"}, 500

    raw_name = str(d.get("customer_name", "Quý khách"))[:100]
    support = os.environ["MAILTRAP_SUPPORT_EMAIL"]
    payload = {
        "from": {"email": os.environ["MAILTRAP_FROM_EMAIL"], "name": "Cửa hàng xe đạp"},
        "to": [{"email": recipient}],
        "subject": f"Xác nhận thanh toán đơn {order_id}",
        "text": (f"Xin chào {raw_name}; đơn {order_id} đã thanh toán.\n"
                 + "\n".join(text_rows) + f"\nTổng tiền: {total:,} ₫\n"
                 + f"Thời điểm thanh toán: {paid_at}\nHỗ trợ: {support}\n"),
        "html": (f"<p>Xin chào {html.escape(raw_name)},</p>"
                 f"<p>Đơn <strong>{html.escape(order_id)}</strong> đã thanh toán.</p>"
                 f"<ul>{''.join(html_rows)}</ul><p>Tổng tiền: <strong>{total:,} ₫</strong></p>"
                 f"<p>Thời điểm thanh toán: {html.escape(paid_at)}</p>"
                 f"<p>Hỗ trợ: <a href=\"mailto:{html.escape(support)}\">{html.escape(support)}</a></p>"),
    }
    try:
        r = requests.post(endpoint, json=payload,
                          headers={"Authorization": f"Bearer {os.environ['MAILTRAP_API_TOKEN']}"},
                          timeout=(3.05, 15))
    except requests.ConnectTimeout:
        logging.warning("Mailtrap connect timeout event_id=%s event_type=%s payment_id=%s",
                        event_id, event_type, payment_id)
        return {"error": "mail_provider_unavailable"}, 503
    except requests.RequestException:
        # Read timeout/reset after send may mean Mailtrap already accepted the email.
        logging.exception("Mailtrap outcome unknown event_id=%s event_type=%s payment_id=%s",
                          event_id, event_type, payment_id)
        return {"error": "mail_provider_outcome_unknown"}, 504
    if r.status_code == 429 or r.status_code >= 500:
        logging.warning("Mailtrap temporary failure event_id=%s event_type=%s payment_id=%s status=%s",
                        event_id, event_type, payment_id, r.status_code)
        return {"error": "mail_provider_temporary_failure"}, 503
    if not 200 <= r.status_code < 300:
        logging.error("Mailtrap rejected request event_id=%s event_type=%s payment_id=%s status=%s",
                      event_id, event_type, payment_id, r.status_code)
        return {"error": "mail_provider_rejected"}, 502
    logging.info("Mailtrap accepted event_id=%s event_type=%s payment_id=%s",
                 event_id, event_type, payment_id)
    return {"status": "accepted", "event_id": event_id}, 202
```

`total_amount` là tổng cuối từ Order/Payment đã đối soát sau giảm giá, phí vận chuyển và thuế nếu có; function kiểm tra kiểu/số không âm nhưng không tự cộng dòng hàng. Backend phải bảo đảm amount khớp Order. Email regex trong ví dụ chỉ là kiểm tra hình dạng cơ bản, cần validator phù hợp khi production. Giới hạn body/fields là lớp bảo vệ bổ sung. Outbox lưu idempotency/trạng thái bền; không log token, email body, recipient hoặc provider response. Mailtrap `2xx`/function `202` là accepted, không phải delivered. [M1, M2, G4]

### Outbox worker: gọi private function, xử lý lỗi

Worker gọi bằng Google identity và ID token có audience là URL Mail Send Function. Trên Cloud Run, dùng attached runtime SA và `google.oauth2.id_token.fetch_id_token`. Với worker ngoài Google Cloud chọn WIF, `fetch_id_token` không tự thay thế bước WIF: ADC nạp WIF credential file dạng `external_account` không có service-account impersonation URL; federated principal được cấp `roles/iam.serviceAccountOpenIdTokenCreator` trên outbox worker SA; cài `google-cloud-iam` để mint ID token qua IAM Credentials API. Outbox worker SA cần `roles/run.invoker` trên Mail Send Function. [G1, G6]

```python
import os
import requests
from google.cloud import iam_credentials_v1

worker_sa = os.environ["OUTBOX_WORKER_SERVICE_ACCOUNT"]
client = iam_credentials_v1.IAMCredentialsClient()  # ADC đọc WIF config qua GOOGLE_APPLICATION_CREDENTIALS
token = client.generate_id_token(
    name=f"projects/-/serviceAccounts/{worker_sa}",
    audience=FUNCTION_URL,
    include_email=True,
)
response = requests.post(FUNCTION_URL, json=outbox_email_payload,
                         headers={"Authorization": f"Bearer {token.token}"}, timeout=20)
```

Worker phải phân loại HTTP status và trường `error`, không dùng `raise_for_status()` để retry mọi lỗi 5xx giống nhau:

| Kết quả | Outbox worker |
|---|---|
| Function `202 accepted` | Lưu `provider_accepted`; không gọi lại. Chưa đồng nghĩa delivered. |
| Function `400`/`409` | Payload sai hoặc order/event chưa hợp lệ; `failed_permanent`/điều tra, không tự retry. |
| Function `401`/`403` | Caller ID token/audience hoặc IAM Invoker sai; sửa cấu hình. |
| Mailtrap `401` hoặc `4xx` (function trả `502 mail_provider_rejected`) | `failed_permanent`, cảnh báo người vận hành, **không retry tự động**. Payment vẫn `paid`. |
| Mailtrap `429`/`5xx`, connect timeout (function trả `503 mail_provider_temporary_failure`/`unavailable`) | Retry hữu hạn theo exponential backoff; ghi attempt count. |
| Read timeout/connection reset sau POST (function trả `504 mail_provider_outcome_unknown`) | Ghi `outcome_unknown`; không auto retry. Đối soát Mailtrap logs theo recipient/order/time trước khi quyết định gửi lại. |
| Function không start | Kiểm tra Cloud Logging, secret IAM/version, dependency và revision. |

Trạng thái tối thiểu: `pending → sending → provider_accepted`; lỗi tạm thời quay lại `pending` sau backoff; lỗi 4xx là `failed_permanent`; kết quả request mơ hồ là `outcome_unknown` chờ đối soát. Outbox lưu bền, không giữ trạng thái chỉ trong memory.

### Ca nghiệm thu khi triển khai (chưa chạy)

| Tình huống | Kết quả mong đợi |
|---|---|
| Order `paid`, payload hợp lệ, total lấy từ Order cuối cùng | Sandbox nhận đúng một thư; recipient, amount sau discount/shipping/tax và nội dung khớp Order. |
| Gọi send function với unpaid hoặc event type khác | `409`; không gọi Mailtrap. |
| Stripe gửi lặp cùng `stripe_event_id` | Một lần reconcile/Outbox. Cùng `(order_id,event_type)` không tạo email thứ hai. |
| Mailtrap trả `401` | Function trả `502 mail_provider_rejected`; worker đánh failed permanent, không retry; Payment vẫn `paid`. |
| Mailtrap `429`/`5xx` hoặc connect timeout | Retry giới hạn/backoff theo policy. |
| Read timeout sau khi gửi | `outcome_unknown`; không resend trước khi tra Mailtrap logs. |
| Mailtrap trả thành công, function trả `202` | Outbox `provider_accepted`; không retry; delivery vẫn cần theo dõi riêng. |

Trước Live cần chốt domain, DNS/compliance, sender, region, quota và outbox policy; sau khi gửi thật, đối soát Mailtrap logs/delivery. [M1–M6, G1–G5, S1]

## Trạng thái xác minh

- **Đã đối chiếu tài liệu chính thức:** Mailtrap Sandbox/Live, endpoint API/SMTP, domain verification, Cloud Run/Secret Manager/IAM, WIF/ID token và Stripe webhook signature/event delivery. Quota Free là snapshot ngày tra cứu, không phải cam kết quota hiện tại. [M1–M6, G1–G6, S1]
- **Đề xuất kiến trúc, chưa triển khai:** Webhook Function verify → FastAPI reconcile + transaction Payment/Order/Outbox → worker gửi; dedupe Stripe theo `stripe_event_id`, email theo `(order_id,event_type)`; retry có giới hạn.
- **Ví dụ/hợp đồng chưa kiểm thử:** Python handler, FastAPI worker caller, lệnh `gcloud`, sample payload và ca nghiệm thu chưa được chạy. Mail Send Function kiểm tra cơ bản email/amount/quantity; FastAPI đối soát `total_amount` với Order cuối sau discount/shipping/tax. Cần người phụ trách Stripe xác nhận contract với [mục 6.4 của Stripe](stripe-payment.md) trước tích hợp.
- **Chờ quyết định:** domain, Mailtrap Global/EU, GCP project/region, From/support email, auth Webhook Function → FastAPI, schema/order event cuối, quota, outbox schema/owner và retry policy; phối hợp người phụ trách Stripe/backend.

## Nguồn tham khảo

Ngày tra cứu **18/12/2026**. Quota/runtime biến động; đối chiếu trước deploy.

| ID | Nguồn chính thức | Nội dung được dẫn |
|---|---|---|
| M1 | [Mailtrap Email Sandbox](https://docs.mailtrap.io/email-sandbox/overview) | Sandbox, endpoints, SMTP, chuyển sang live. |
| M2 | [Mailtrap Email Live Sending](https://docs.mailtrap.io/getting-started/email-live-sending.md) | Token, API/Python, sender, domain, live endpoints. |
| M3 | [Mailtrap Sending Domain](https://docs.mailtrap.io/general/sending-domain.md) | DNS, verification, compliance. |
| M4 | [Mailtrap pricing — Live](https://mailtrap.io/pricing/?tab=email-api) | Quota Live snapshot. |
| M5 | [Mailtrap pricing — Sandbox](https://mailtrap.io/pricing/?tab=email-sandbox) | Quota Sandbox snapshot. |
| M6 | [Mailtrap Email Sandbox setup](https://docs.mailtrap.io/getting-started/email-sandbox) | Vị trí tạo/mở Sandbox và xem integration credentials. |
| G1 | [Google Cloud service-to-service auth](https://docs.cloud.google.com/run/docs/authenticating/service-to-service) | IAM Invoker, ID token, audience. |
| G2 | [Authenticate Cloud Run function invocation](https://docs.cloud.google.com/functions/docs/securing/authenticating) | IAM permission và ID token cho function. |
| G3 | [Cloud Run secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets) | Secret Manager mapping và Secret Accessor. |
| G4 | [Write Cloud Run functions](https://docs.cloud.google.com/run/docs/write-functions) | Python `main.py`, dependencies, HTTP entry point. |
| G5 | [Deploy Cloud Run function](https://docs.cloud.google.com/run/docs/deploy-functions) | `gcloud run deploy`, source, entry point, runtime, auth. |
| G6 | [WIF for Cloud Run service-to-service](https://docs.cloud.google.com/iam/docs/tutorial-cloud-run-workload-id-federation) · [Service account ID-token permissions](https://docs.cloud.google.com/iam/docs/service-account-permissions) | WIF for external workload, IAM Credentials `generateIdToken`, `roles/iam.serviceAccountOpenIdTokenCreator`. |
| S1 | [Stripe Webhooks](https://docs.stripe.com/webhooks) | HTTPS webhook, xác minh chữ ký trên raw body, duplicate event IDs, giao event không đảm bảo thứ tự, xử lý bất đồng bộ. |
