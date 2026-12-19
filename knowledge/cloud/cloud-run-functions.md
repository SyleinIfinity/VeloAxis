# Cloud Run functions

Tổng hợp từ nghiên cứu Mailtrap và Stripe. Các bước dưới đây dùng cho môi trường thử nghiệm.

## Chuẩn bị

1. Chọn Project, kiểm tra Billing, quyền deploy và chính sách public access.
2. Bật Cloud Run Admin API, Cloud Build API, Artifact Registry API, Cloud Logging API, Secret Manager API; thêm IAM Service Account Credentials API/STS nếu phương án xác thực ngoài Google Cloud yêu cầu.
3. Chọn vùng gần VPS, runtime Python, timeout và số instance tối đa. Tách tài khoản dùng để triển khai, build, chạy Function và gọi Function theo quyền cần thiết.
4. Chuẩn bị `main.py`, `requirements.txt`, HTTP entry point và cấu hình từng môi trường. Chỉ cấp quyền đọc secret cho danh tính chạy Function cần secret đó.

## Quyền và dữ liệu

| Function | Bên gọi | Điều kiện | Kiểm tra sau deploy |
|---|---|---|---|
| [Checkout](../integrations/stripe-payment.md) | FastAPI | Private IAM | Yêu cầu hợp lệ trả phiên thanh toán. Gửi lại cùng khóa không tạo phiên mới. |
| [Webhook](../integrations/stripe-payment.md) | Stripe | HTTPS công khai, kiểm tra chữ ký trên raw body | Chữ ký sai bị từ chối. Sự kiện lặp không ghi nhận thêm khoản thu. |
| [Send Mail](../integrations/mailtrap-email.md) | Outbox worker | Private IAM | Sandbox nhận đúng mã đơn. Phân biệt việc nhà cung cấp nhận yêu cầu và phát thư. |

## Trình tự trên Console

1. Chọn Cloud Run → **Write a function**, đặt tên, vùng và runtime.
2. Chọn quyền theo bảng trên. Gắn runtime service account, biến môi trường và phiên bản secret.
3. Điền source, entry point và dependencies. Deploy rồi lưu URL dịch vụ ở cấu hình backend.
4. Với Function riêng tư, cấp `roles/run.invoker` cho danh tính gọi trên đúng dịch vụ. Gửi ID token có audience khớp URL đích. Trên Compute Engine ưu tiên danh tính gắn với VM. Ví dụ WIF trong phụ lục Mailtrap dành cho workload ngoài Google Cloud.
5. Kiểm tra quyền gọi, log, timeout và phản hồi lỗi. Theo dõi phí build, registry, runtime, secret và lưu lượng mạng.

## Nguồn

| ID | Nguồn chính thức | Nội dung được dẫn |
|---|---|---|
| G1 | [Google Cloud service-to-service auth](https://docs.cloud.google.com/run/docs/authenticating/service-to-service) | IAM Invoker, ID token, audience. |
| G2 | [Authenticate Cloud Run function invocation](https://docs.cloud.google.com/functions/docs/securing/authenticating) | IAM permission và ID token cho function. |
| G3 | [Cloud Run secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets) | Secret Manager mapping và Secret Accessor. |
| G4 | [Write Cloud Run functions](https://docs.cloud.google.com/run/docs/write-functions) | Python `main.py`, dependencies, HTTP entry point. |
| G5 | [Deploy Cloud Run function](https://docs.cloud.google.com/run/docs/deploy-functions) | `gcloud run deploy`, source, entry point, runtime, auth. |
| G6 | [WIF for Cloud Run service-to-service](https://docs.cloud.google.com/iam/docs/tutorial-cloud-run-workload-id-federation) · [Service account ID-token permissions](https://docs.cloud.google.com/iam/docs/service-account-permissions) | WIF for external workload, IAM Credentials `generateIdToken`, `roles/iam.serviceAccountOpenIdTokenCreator`. |
