# 02 · Phan Văn Khánh — Nâng cấp Mailtrap Live & Triển khai Cloud Run Function `veloaxis-send-mail-dev`

[Nhiệm vụ 02](../mission/02-phan-van-khanh.md) · Nhánh `feature/mailtrap-live-sending` (`3250341`, đã gộp vào `dev` qua PR #22 tại `915269c`) & `docs/deployed-mail-function` (`1c9acec`)

## Đã làm

- **Mở rộng `functions/send-mail` & Contract `SendMail v1` (`3250341`):**
  - Xác minh domain `veloaxis.liems.io.vn` trên Mailtrap Transactional Stream (sender `no-reply@veloaxis.liems.io.vn`).
  - Cập nhật [send-mail.v1.schema.json](../../../contracts/commands/send-mail.v1.schema.json), [functions/send-mail/main.py](../../../functions/send-mail/main.py) và [functions/send-mail/.env.example](../../../functions/send-mail/.env.example) hỗ trợ cả `MAILTRAP_MODE=live` và `sandbox` cho 5 sự kiện: `EMAIL_VERIFY`, `PASSWORD_CHANGE_OTP`, `PASSWORD_RESET`, `ORDER_PAYMENT_SUCCEEDED`, `ORDER_STATUS_UPDATED`.
  - Đồng bộ `users.name` sang `NULLABLE` trên `Createdb.sql` và Cloud SQL `veloaxis_lab`.
- **Triển khai Cloud Run Function `veloaxis-send-mail-dev` (Private IAM):**
  - Lưu token Mailtrap Live vào Secret Manager (`veloaxis-mailtrap-live-token`), cấp `roles/secretmanager.secretAccessor` cho `veloaxis-mail-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com`.
  - Tạo Cloud Build Trigger `deploy-veloaxis-send-mail-dev` (`Manual invocation`, nhánh `dev`, cấu hình `infrastructure/cloud-run/mail/cloudbuild.yaml`, cấp `Service Account User` trên `veloaxis-mail-dev` và `Cloud Build Editor` cho `375864115023-compute@developer.gserviceaccount.com`).
  - Deploy thành công tại **`https://veloaxis-send-mail-dev-375864115023.asia-southeast1.run.app`** (`asia-southeast1`, `python312`, entrypoint `send_mail`, `--no-allow-unauthenticated`).
  - Gắn 4 biến môi trường (`APP_ENV=dev`, `MAILTRAP_MODE=live`, `MAILTRAP_FROM_EMAIL=no-reply@veloaxis.liems.io.vn`, `MAILTRAP_FROM_NAME=VeloAxis`) và tham chiếu secret `veloaxis-mailtrap-live-token:latest` vào biến `MAILTRAP_API_TOKEN`.
  - Cấp quyền `roles/run.invoker` trên `veloaxis-send-mail-dev` cho Service Account của Backend VM.
- **Nối sống vào Backend VM, đồng bộ Frontend & tài liệu:**
  - Merge PR #22 của Bin vào `dev` (`915269c`).
  - Cập nhật `MAIL_FUNCTION_URL=https://veloaxis-send-mail-dev-375864115023.asia-southeast1.run.app` vào `/etc/veloaxis/api.env` trên VM (và `source/backend/.env` local), restart riêng `veloaxis-api.service` (không ảnh hưởng dịch vụ khác trên VM).
  - Rebuild Frontend Cloud Run `veloaxis-web` từ nhánh `dev` (`915269c`).
  - Cập nhật [infrastructure-design.md](../../architecture/infrastructure-design.md), [deployment-guide.md](../../development/deployment-guide.md) và [integration-design.md](../../architecture/integration-design.md) trên nhánh `docs/deployed-mail-function` (`1c9acec`).

## Chạy và xem

- **Cloud Run Function:** `https://veloaxis-send-mail-dev-375864115023.asia-southeast1.run.app` (Private IAM — yêu cầu Google ID Token với audience đúng URL origin).
- **Web thật để kiểm thử đầu cuối:** `https://veloaxis.liems.io.vn/register` (đăng ký OTP 6 số), `https://veloaxis.liems.io.vn/account` (liên kết Social & đổi mật khẩu OTP), `https://veloaxis.liems.io.vn/forgot-password` (liên kết đặt lại mật khẩu 15 phút).
- **Chạy lại deploy khi cập nhật code mail:** vào **Cloud Build → Triggers → `deploy-veloaxis-send-mail-dev` → Run** (nhánh `dev`).

## Kiểm tra

- **Unit & Contract tests (`functions/send-mail`):** `pytest` đạt **5/5** và `ruff` sạch trên cả local lẫn GitHub Actions (`Functions CI`, `Contracts CI`).
- **Smoke test Cloud Run Function thật (Private IAM + Mailtrap Live):** gọi `POST https://veloaxis-send-mail-dev-375864115023.asia-southeast1.run.app/v1/send-mail` bằng Google ID Token (`veloaxis-build-dev.json`, event `EMAIL_VERIFY`) trả về:
  - `HTTP 200` · `{"outbox_id":"11111111-1111-4111-8111-111111111111","provider_message_id":"3c0c2d30-003e-11f2-0040-f11446f200d9","status":"PROVIDER_ACCEPTED"}`.
- **Kiểm tra từ Backend VM (`veloaxis-api.service` @ `915269c`):**
  - `google.oauth2.id_token.fetch_id_token` tới `https://veloaxis-send-mail-dev-375864115023.asia-southeast1.run.app` thành công.
  - `GET https://veloaxis-api.liems.io.vn/api/v1/health/live` trả `200 {"status":"ok"}`.
  - `GET https://veloaxis-api.liems.io.vn/api/v1/auth/providers` trả `200 {"google":true,"facebook":true}`.
  - Log systemd sạch (`Application startup complete`), `api.env` giữ quyền `0600 root:root` và `DATABASE_URL` trỏ đúng `veloaxis_lab`.

## Phối hợp tiếp

- **Bổ sung allowlist `deploy/deploy.py` trên VM:** biến `MAIL_FUNCTION_URL` hiện chưa có trong allowlist `sync_env` của `deploy/deploy.py`; cần thêm vào rồi merge PR vào `dev` để tránh bị mất biến khi chạy `deploy.py apply --sync-env`.
- **Tái sử dụng cho luồng Đơn hàng / Thanh toán:** các nhiệm vụ Stripe Checkout/Webhook và Worker chỉ cần gọi chung `POST ${MAIL_FUNCTION_URL}/v1/send-mail` với `ORDER_PAYMENT_SUCCEEDED` và `ORDER_STATUS_UPDATED` (đã có sẵn template và schema).
