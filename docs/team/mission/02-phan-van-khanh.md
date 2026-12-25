# 02 · Phan Văn Khánh — Nâng cấp Mailtrap Live & Triển khai Cloud Run Function `veloaxis-send-mail-dev`

**Nhánh làm việc** · `feature/mailtrap-live-sending` (đã gộp qua PR #22 vào `dev` tại `915269c`) và `docs/deployed-mail-function` (`1c9acec`)

**Mục tiêu** · Hoàn thiện dịch vụ gửi email serverless cho VeloAxis trên Google Cloud Run Functions (`asia-southeast1`), hỗ trợ đầy đủ 5 sự kiện email (Auth + Đơn hàng) với cả 2 chế độ Mailtrap `live` (domain `veloaxis.liems.io.vn`) và `sandbox`, rồi nối sống vào Backend API trên VM (`https://veloaxis-api.liems.io.vn`).

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/02-phan-van-khanh-rp.md`

## Đọc trước

- [Thiết kế tích hợp — 6. Mailtrap](../../architecture/integration-design.md#6-mailtrap)
- [Thiết kế hạ tầng — URL dịch vụ & Service Accounts](../../architecture/infrastructure-design.md#url-dịch-vụ-đã-triển-khai)
- [Hướng dẫn triển khai — 3. Cloud Run và functions](../../development/deployment-guide.md#3-cloud-run-và-functions)
- [Cấu hình Cloud Build cho Mail Function](../../../infrastructure/cloud-run/mail/cloudbuild.yaml)

## Nhiệm vụ

1. **Xác minh tên miền Mailtrap & mở rộng hợp đồng `SendMail v1`:**
   - Xác minh domain gửi thư `veloaxis.liems.io.vn` (sender `no-reply@veloaxis.liems.io.vn`) trên Mailtrap Transactional Stream.
   - Mở rộng [send-mail.v1.schema.json](../../../contracts/commands/send-mail.v1.schema.json) và [functions/send-mail/main.py](../../../functions/send-mail/main.py) hỗ trợ 5 loại email: `EMAIL_VERIFY`, `PASSWORD_CHANGE_OTP`, `PASSWORD_RESET`, `ORDER_PAYMENT_SUCCEEDED`, `ORDER_STATUS_UPDATED` ở cả `MAILTRAP_MODE=live` và `MAILTRAP_MODE=sandbox`.
   - Bổ sung unit test trong [functions/send-mail/tests/test_runtime.py](../../../functions/send-mail/tests/test_runtime.py) và giữ `ruff` / `pytest` đạt 100%.

2. **Cấu hình Secret Manager & IAM trên GCP (`project-84b5210a-eac2-48b6-a76`):**
   - Lưu token Mailtrap Live trong Secret Manager (`veloaxis-mailtrap-live-token`), tuyệt đối không commit secret vào Git hay đặt token Mailtrap trên Backend VM.
   - Cấp quyền `roles/secretmanager.secretAccessor` cho runtime service account `veloaxis-mail-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com`.

3. **Triển khai Cloud Run Function `veloaxis-send-mail-dev` (Private IAM):**
   - Triển khai bằng Cloud Build Trigger `deploy-veloaxis-send-mail-dev` dùng [infrastructure/cloud-run/mail/cloudbuild.yaml](../../../infrastructure/cloud-run/mail/cloudbuild.yaml) từ nhánh `dev` (runtime `python312`, entrypoint `send_mail`, `--no-allow-unauthenticated`).
   - Gắn 4 biến môi trường (`APP_ENV=dev`, `MAILTRAP_MODE=live`, `MAILTRAP_FROM_EMAIL=no-reply@veloaxis.liems.io.vn`, `MAILTRAP_FROM_NAME=VeloAxis`) và tham chiếu secret `veloaxis-mailtrap-live-token:latest` vào biến `MAILTRAP_API_TOKEN`.
   - Cấp quyền `roles/run.invoker` trên `veloaxis-send-mail-dev` cho Service Account của Backend VM.

4. **Nối vào Backend VM, đồng bộ Frontend & cập nhật tài liệu:**
   - Merge PR #22 vào `dev`, cập nhật `MAIL_FUNCTION_URL` trong `/etc/veloaxis/api.env` trên VM (và `backend/.env` local), restart riêng `veloaxis-api.service` không ảnh hưởng dịch vụ khác.
   - Rebuild `veloaxis-web` trên Cloud Run từ nhánh `dev`.
   - Cập nhật [infrastructure-design.md](../../architecture/infrastructure-design.md), [deployment-guide.md](../../development/deployment-guide.md) và [integration-design.md](../../architecture/integration-design.md).

## Tiêu chí bàn giao

- `functions/send-mail` pass toàn bộ unit test và contract test (`5/5`).
- Gọi thật `POST https://veloaxis-send-mail-dev-375864115023.asia-southeast1.run.app/v1/send-mail` bằng Google ID Token trả `HTTP 200` với `"status": "PROVIDER_ACCEPTED"` và hộp thư nhận được email OTP từ `no-reply@veloaxis.liems.io.vn`.
- Backend VM (`veloaxis-api.service`) chạy commit `915269c`, lấy được Google ID Token tới `veloaxis-send-mail-dev`, `GET /api/v1/health/live` trả `200`, `GET /api/v1/auth/providers` trả `200`.
- Tài liệu hạ tầng, triển khai và tích hợp được cập nhật khớp thực tế.
