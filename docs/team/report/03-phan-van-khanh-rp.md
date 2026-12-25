# 03 · Phan Văn Khánh — Triển khai Stripe Payment Functions (`checkout` & `webhook`) qua Cloud Build

[Nhiệm vụ 03](../mission/03-phan-van-khanh.md) · Nhánh `docs/team-assignments` (triển khai từ mã nguồn `dev` tại `915269c`)

## Đã làm

- **Cấu hình Secret Manager & IAM (`project-84b5210a-eac2-48b6-a76`):**
  - Tạo secret `veloaxis-stripe-test-secret-key` (chứa Stripe Sandbox Secret Key `sk_test_...`) và cấp `roles/secretmanager.secretAccessor` cho `veloaxis-stripe-checkout-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com`.
  - Tạo secret `veloaxis-stripe-webhook-secret` (chứa Stripe Webhook Signing Secret `whsec_...`) và cấp `roles/secretmanager.secretAccessor` cho `veloaxis-stripe-webhook-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com`.
  - Cấp `roles/iam.serviceAccountUser` cho tài khoản build `375864115023-compute@developer.gserviceaccount.com` trên cả 2 runtime service account `veloaxis-stripe-checkout-dev` và `veloaxis-stripe-webhook-dev`.
- **Triển khai `veloaxis-payment-checkout-dev` (Private IAM):**
  - Tạo Cloud Build Trigger `deploy-veloaxis-payment-checkout-dev` (`Manual invocation`, nhánh `^dev$`, file `infrastructure/cloud-run/checkout/cloudbuild.yaml`) và deploy thành công tại **`https://veloaxis-payment-checkout-dev-375864115023.asia-southeast1.run.app`**.
  - Gắn 3 biến môi trường (`APP_ENV=dev`, `CHECKOUT_SUCCESS_URL=https://veloaxis.liems.io.vn/account/orders?payment=success&session_id={CHECKOUT_SESSION_ID}`, `CHECKOUT_CANCEL_URL=https://veloaxis.liems.io.vn/account/orders?payment=cancel`) và secret `veloaxis-stripe-test-secret-key:latest` → `STRIPE_SECRET_KEY`.
- **Triển khai `veloaxis-payment-webhook-dev` (Public HTTPS) & đăng ký Stripe Sandbox:**
  - Tạo Cloud Build Trigger `deploy-veloaxis-payment-webhook-dev` (`Manual invocation`, nhánh `^dev$`, file `infrastructure/cloud-run/webhook/cloudbuild.yaml`) và deploy thành công tại **`https://veloaxis-payment-webhook-dev-375864115023.asia-southeast1.run.app`**.
  - Đăng ký webhook endpoint trên Stripe Sandbox (`VeloAxis sandbox`) lắng nghe 3 sự kiện `checkout.session.completed`, `checkout.session.expired`, `payment_intent.payment_failed`.
  - Gắn 3 biến môi trường (`APP_ENV=dev`, `PAYMENT_EVENT_URL=https://veloaxis-api.liems.io.vn/internal/v1/payment-events`, `PAYMENT_EVENT_AUDIENCE=https://veloaxis-api.liems.io.vn/internal/v1/payment-events`) và secret `veloaxis-stripe-webhook-secret:latest` → `STRIPE_WEBHOOK_SECRET`.
- **Đồng bộ cấu hình & tài liệu:**
  - Bổ sung `CHECKOUT_FUNCTION_URL`, `PAYMENT_WEBHOOK_SERVICE_ACCOUNT`, `PAYMENT_EVENT_AUDIENCE` vào `backend/.env` và `backend/.env.example` (giữ toàn bộ khóa Stripe ngoài Backend).
  - Cập nhật [infrastructure-design.md](../../architecture/infrastructure-design.md) và [deployment-guide.md](../../development/deployment-guide.md).

## Chạy và xem

- **Stripe Checkout Function (Private IAM):** `https://veloaxis-payment-checkout-dev-375864115023.asia-southeast1.run.app` (yêu cầu Google ID Token đúng audience).
- **Stripe Webhook Function (Public HTTPS):** `https://veloaxis-payment-webhook-dev-375864115023.asia-southeast1.run.app` (chỉ chấp nhận `POST /` có chữ ký `Stripe-Signature` hợp lệ từ Stripe Sandbox).
- **Chạy lại deploy khi cập nhật code payment:** vào **Cloud Build → Triggers** chạy `deploy-veloaxis-payment-checkout-dev` hoặc `deploy-veloaxis-payment-webhook-dev` (nhánh `dev`).

## Kiểm tra

- **Smoke test `veloaxis-payment-checkout-dev` (Stripe Sandbox VND thật):**
  - Gọi `POST /v1/checkout/sessions` kèm Google ID Token (`veloaxis-build-dev.json`) với sản phẩm thử nghiệm `11.490.000 ₫` (`currency: VND`, TTL 45 phút).
  - Kết quả: **`HTTP 200`** · `session_id: cs_test_a0KAOwlDwTC5FTl8tbkcBYhIzsdeUHcPcSLfMcYJyRRniI5nybb5rKuVfn`, `amount_total: 11490000`, `currency: "vnd"`, `status: "open"`, `payment_status: "unpaid"`, trả về `checkout_url` hợp lệ trên `https://checkout.stripe.com/...`.
- **Smoke test `veloaxis-payment-webhook-dev` (Public HTTPS & xác minh chữ ký):**
  - `GET /` trả **`404 {"code":"NOT_FOUND"}`**.
  - `POST /` với `Stripe-Signature` giả trả **`400 {"code":"INVALID_WEBHOOK"}`** — xác nhận đã nạp đủ `STRIPE_WEBHOOK_SECRET` từ Secret Manager cùng `PAYMENT_EVENT_URL`/`PAYMENT_EVENT_AUDIENCE`, và cơ chế chống giả mạo chữ ký hoạt động đúng.

## Phối hợp tiếp

- **Cấp `Cloud Run Invoker` trên `veloaxis-payment-checkout-dev` cho Service Account của Backend VM** (nếu chưa cấp) trước khi nối Backend live.
- **Triển khai Backend (`modules/checkout`, `modules/payments`, `/internal/v1/payment-events`) và nối Frontend Checkout:** sử dụng trực tiếp 2 Cloud Run Functions đã sẵn sàng này và `veloaxis-send-mail-dev` để khép kín luồng đặt hàng → thanh toán Stripe → xác nhận webhook → gửi email xác nhận đơn (YC02, YC05, YC06).
