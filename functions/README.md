# VeloAxis Functions

Chạy `make setup` và `make dev-functions` từ root để dùng mock tại `127.0.0.1:8081`.

| POST | Contract |
|---|---|
| `/v1/checkout/sessions` | Create Checkout |
| `/v1/checkout/session-status` | Inspect Checkout |
| `/v1/checkout/session-expire` | Expire Checkout |
| `/v1/send-mail` | Send Mail |
| `/mock/payment-events` | Verified Payment Event, kiểm tra dữ liệu mẫu |

Schema nằm trong `contracts/commands` và `contracts/events`. Mock dành cho phát triển local và chỉ lưu trạng thái trong tiến trình. Các adapter Stripe, webhook đã xác thực và Mailtrap triển khai riêng theo [Integration Design](../docs/architecture/integration-design.md).

## Chạy từng entrypoint

`payment/main.py` xuất hai entrypoint `checkout` và `webhook`. `send-mail/main.py` xuất `send_mail`. Mỗi deployable có requirements và mẫu biến môi trường riêng. Cài trong virtualenv riêng rồi chạy `functions-framework --target=<entrypoint> --host=127.0.0.1 --port=8081` tại thư mục tương ứng. Nạp các biến của môi trường sandbox vào tiến trình khi thử với provider.

Cấu hình Cloud Build tương ứng ở `infrastructure/cloud-run`. Khi triển khai, chọn runtime service account và gắn secret bằng Cloud Run. Checkout nhận return profile `storefront` với URL thành công/hủy được cấu hình từ môi trường. Webhook chỉ ACK sau khi backend chấp nhận sự kiện. Backend cần có route nhận event với xác thực và lưu bền vững trước khi nối webhook thật.
