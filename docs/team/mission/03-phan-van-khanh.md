# 03 · Phan Văn Khánh — Triển khai Stripe Payment Functions (`checkout` & `webhook`) qua Cloud Build

**Nhánh làm việc** · `dev` (sử dụng sẵn mã nguồn `functions/payment/` và cấu hình Cloud Build tại `infrastructure/cloud-run/{checkout,webhook}/cloudbuild.yaml`)

**Mục tiêu** · Triển khai hoàn chỉnh 2 Cloud Run Functions độc lập cho thanh toán **Stripe Test Mode / Sandbox (VND)** trên Google Cloud (`project-84b5210a-eac2-48b6-a76`, `asia-southeast1`), đáp ứng nền tảng hạ tầng cho **YC06** và **FR-P01 / FR-P02**:
1. **`veloaxis-payment-checkout-dev`** *(Private IAM)* — tạo, tra cứu và hủy phiên Stripe Checkout (`/v1/checkout/sessions`, `/v1/checkout/session-status`, `/v1/checkout/session-expire`).
2. **`veloaxis-payment-webhook-dev`** *(Public HTTPS)* — tiếp nhận callback Stripe, xác minh chữ ký `Stripe-Signature`, chặn sự kiện live và chuyển tiếp sự kiện đã xác thực về Backend API bằng Google ID Token.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/03-phan-van-khanh-rp.md`

## Đọc trước

- [Thiết kế tích hợp — Stripe Serverless](../../architecture/integration-design.md)
- [Thiết kế hạ tầng — URL dịch vụ & Service Accounts](../../architecture/infrastructure-design.md#url-dịch-vụ-đã-triển-khai)
- [Hướng dẫn triển khai — 3. Cloud Run và functions](../../development/deployment-guide.md#3-cloud-run-và-functions)
- [Checkout Cloud Build](../../../infrastructure/cloud-run/checkout/cloudbuild.yaml) · [Webhook Cloud Build](../../../infrastructure/cloud-run/webhook/cloudbuild.yaml)

## Nhiệm vụ

1. **Cấu hình Secret Manager & quyền IAM cho Stripe Sandbox:**
   - Lấy khóa Secret Test (`sk_test_...`) từ Stripe Sandbox (`VeloAxis sandbox`), lưu vào Secret Manager tên `veloaxis-stripe-test-secret-key` và cấp `roles/secretmanager.secretAccessor` cho `veloaxis-stripe-checkout-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com`.
   - Cấp `roles/iam.serviceAccountUser` cho tài khoản build (`375864115023-compute@developer.gserviceaccount.com`) trên cả 2 runtime service account `veloaxis-stripe-checkout-dev` và `veloaxis-stripe-webhook-dev`.

2. **Tạo Cloud Build Trigger & triển khai `veloaxis-payment-checkout-dev` (Private IAM):**
   - Tạo trigger `deploy-veloaxis-payment-checkout-dev` (`Manual invocation`, nhánh `^dev$`, file `infrastructure/cloud-run/checkout/cloudbuild.yaml`) với substitutions `_SERVICE=veloaxis-payment-checkout-dev`, `_REGION=asia-southeast1`, `_SERVICE_ACCOUNT=veloaxis-stripe-checkout-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com`.
   - Gắn 3 biến môi trường (`APP_ENV=dev`, `CHECKOUT_SUCCESS_URL`, `CHECKOUT_CANCEL_URL`) và tham chiếu secret `veloaxis-stripe-test-secret-key:latest` vào biến `STRIPE_SECRET_KEY`.
   - Cấp quyền `roles/run.invoker` trên `veloaxis-payment-checkout-dev` cho Service Account của Backend VM.

3. **Tạo Cloud Build Trigger & triển khai `veloaxis-payment-webhook-dev` (Public HTTPS):**
   - Tạo trigger `deploy-veloaxis-payment-webhook-dev` (`Manual invocation`, nhánh `^dev$`, file `infrastructure/cloud-run/webhook/cloudbuild.yaml`) với substitutions `_SERVICE=veloaxis-payment-webhook-dev`, `_REGION=asia-southeast1`, `_SERVICE_ACCOUNT=veloaxis-stripe-webhook-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com`.
   - Đăng ký Webhook endpoint (URL của `veloaxis-payment-webhook-dev`) trên Stripe Sandbox cho các sự kiện `checkout.session.completed`, `checkout.session.expired`, `payment_intent.payment_failed` và lấy `whsec_...`.
   - Lưu `whsec_...` vào Secret Manager (`veloaxis-stripe-webhook-secret`), cấp `roles/secretmanager.secretAccessor` cho `veloaxis-stripe-webhook-dev`, rồi gắn biến `STRIPE_WEBHOOK_SECRET`, `APP_ENV=dev`, `PAYMENT_EVENT_URL`, `PAYMENT_EVENT_AUDIENCE` vào service.

4. **Kiểm thử & cập nhật tài liệu:**
   - Smoke test gọi `POST /v1/checkout/sessions` trên `veloaxis-payment-checkout-dev` bằng Google ID Token, tạo thành công phiên thanh toán VND (`cs_test_...`) và mở được trang `https://checkout.stripe.com/...`.
   - Cập nhật URL 2 dịch vụ Stripe vào [infrastructure-design.md](../../architecture/infrastructure-design.md) và [deployment-guide.md](../../development/deployment-guide.md).

## Tiêu chí bàn giao

- Cả 2 Cloud Build Trigger (`deploy-veloaxis-payment-checkout-dev`, `deploy-veloaxis-payment-webhook-dev`) build xanh từ nhánh `dev`.
- `veloaxis-payment-checkout-dev` chạy Private IAM, gọi thử tạo được Stripe Checkout Session VND (`HTTP 200`, có `session_id` và `checkout_url`).
- `veloaxis-payment-webhook-dev` chạy Public HTTPS, gắn đúng `STRIPE_WEBHOOK_SECRET` từ Secret Manager và đăng ký xong trên Stripe Sandbox.
- Không commit hoặc lộ bất kỳ khóa `sk_test_...` / `whsec_...` nào trong Git hay báo cáo.
