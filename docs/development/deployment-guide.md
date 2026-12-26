# Deployment Guide

Quy trình triển khai đề xuất. Nhóm trưởng đã tạo Cloud SQL dev và kiểm tra kết nối bằng DBeaver. Không chạy các bước ảnh hưởng VPS/DB thật khi chưa được cấp quyền.

## 1. Thứ tự thiết lập

| Bước | Việc thực hiện | Điều kiện hoàn thành |
|---|---|---|
| 1 | Kiểm tra VPS đang chạy Minecraft: CPU/RAM/disk, port, service, backup | Không ảnh hưởng server hiện tại; thiếu tài nguyên thì tách VM |
| 2 | Chuẩn bị database nghiệp vụ và role trên Cloud SQL dev; tạo môi trường demo riêng | Kiểm tra database đích và quyền. Kết nối trực tiếp dev dùng TLS từ IPv4 được cấp trong Authorized networks. |
| 3 | Dùng [bucket dev đã tạo](../architecture/infrastructure-design.md#bucket-ảnh-shared-dev), cấp IAM theo [Local Setup](local-setup.md#5-kết-nối-gcs-dev), tạo bucket demo và chuẩn bị Secret Manager | Xác nhận cấu hình truy cập, đọc/ghi ảnh thử bằng danh tính được cấp |
| 4 | Triển khai Backend dev và worker bằng systemd, Nginx | Health/readiness, log, kết nối DB/GCS |
| 5 | Triển khai Web Cloud Run từ repo (frontend/ qua Cloud Build) | SPA, /api/v1 proxy đến API VPS qua VPC và HTTPS |
| 6 | Tích hợp OAuth, Stripe Checkout/Webhook và Mailtrap Function | Callback đúng môi trường; test Sandbox, đối soát và email |
| 7 | Triển khai veloaxis-ai Cloud Run | Private IAM, model Qwen3 đúng artifact, đo RAM/latency/cost |
| 8 | Release demo | Dữ liệu, secrets riêng; chạy smoke/AT trước bảo vệ |

Cloud SQL dev, bucket GCS dev và bốn [service account dev](../architecture/infrastructure-design.md#service-accounts-dev-đã-tạo) đã có. Quyền được kiểm tra khi bàn giao và Cloud Functions được triển khai khi bắt đầu nghiệp vụ tương ứng.

## 2. Release Backend (VPS)

Trên VM API (`https://veloaxis-api.liems.io.vn`), đối chiếu cấu hình systemd và Nginx thực tế trước khi phát hành. Cấu hình cũ chỉ mô tả `/api/v1/`. Để nhận sự kiện từ [Webhook Function của Khánh 03](../team/report/03-phan-van-khanh-rp.md), định tuyến riêng `POST /internal/v1/payment-events` tới FastAPI trên host API và xác thực danh tính dịch vụ theo [thiết kế tích hợp](../architecture/integration-design.md#7-quyền-và-contract-checks). Không mở toàn bộ prefix nội bộ hoặc proxy qua SPA.

Backend chỉ gửi CORS allow-origin cho hai frontend: `https://veloaxis-web-375864115023.asia-southeast1.run.app` và `https://veloaxis.liems.io.vn` (origin không gồm dấu `/` cuối). CORS giới hạn trình duyệt, không thay thế xác thực API.

1. Build/test commit được duyệt; backup DB nếu có migration.
2. Đưa release vào /opt/veloaxis/api/releases/<commit-sha>/; cài dependency từ lockfile.
3. Nạp cấu hình server ngoài repo, xác nhận APP_ENV và DB đích.
4. Người phụ trách áp dụng migration đúng một lần (xem database-migration.md).
5. Cập nhật symlink current, restart đúng service API và worker; không restart Minecraft hoặc toàn bộ máy.
6. Kiểm tra liveness/readiness, logs, API qua Nginx, auth, catalog, job backlog.
7. Lưu commit SHA, migration revision, thời điểm và kết quả release.

Tách systemd user, thư mục, port, tài nguyên; Uvicorn loopback; Nginx chỉ expose route được phép. Worker xử lý outbox, reconciliation, expiry, cleanup; không phụ thuộc tiến trình HTTP. systemd user không tự tạo IAM isolation trên cùng VM.

Khi triển khai phần Media trên Compute Engine, xác nhận danh tính ADC thực tế của backend và worker, bucket đích và quyền ký URL theo [Integration Design](../architecture/integration-design.md#2-gcs). Với ADC lấy từ metadata server, kiểm tra service account gắn với VM và access scope của VM trước khi chạy smoke test.

## 3. Cloud Run và functions

| Deployable | Build source | Quyền |
|---|---|---|
| veloaxis-web | frontend/ | Public HTTPS; proxy /api/v1 |
| veloaxis-payment-checkout | functions/payment/ (entrypoint checkout) | Private IAM |
| veloaxis-payment-webhook | functions/payment/ (entrypoint webhook) | Public HTTPS, verify Stripe signature |
| veloaxis-send-mail | functions/send-mail | Private IAM |
| veloaxis-ai | infrastructure/cloud-run/ai | Private IAM |

Thêm suffix dev/demo, cấu hình secrets và service identity riêng. Checkout/Webhook dùng chung dependency nếu thiết kế, nhưng deploy riêng entrypoint/identity; functions không truy cập DB. Web và Webhook kết nối private Nginx qua VPC; chỉ internal API có service authentication mới nhận payment event. Không proxy /internal/v1 từ browser. Không dùng HTTP IP từ HTTPS frontend; BASE_URL browser mặc định /api/v1 cùng origin.

Thành viên phát triển và kiểm thử function local, sau đó bàn giao qua PR. Nhóm trưởng dùng quyền deploy hiện có để triển khai qua Cloud Run Console:

1. Trong **Secret Manager**, mở từng secret dev, vào **Permissions → Grant access** và cấp **Secret Manager Secret Accessor** cho [runtime account tương ứng](../architecture/infrastructure-design.md#service-accounts-dev-đã-tạo).
2. Xác nhận tài khoản deploy có **Cloud Run Source Developer**, **Service Usage Consumer** và **Service Account User** trên runtime account tương ứng. Kiểm tra **Cloud Run Builder** trên danh tính Cloud Build thực tế.
3. Khi deploy, chọn service account tương ứng và tham chiếu secret dev trong **Variables & Secrets**. Sau deploy, cấp **Cloud Run Invoker** trên Send Mail và Checkout cho danh tính backend hoặc worker cần gọi. Stripe Webhook tiếp nhận callback công khai sau khi có xác minh chữ ký.

[Deploy Cloud Run functions](https://docs.cloud.google.com/run/docs/deploy-functions) · [Gắn secrets vào Cloud Run](https://docs.cloud.google.com/run/docs/configuring/services/secrets)

Ollama dev đã triển khai trên Cloud Run. Xem [thông tin kết nối, trigger và smoke test](../../infrastructure/cloud-run/ai/README.md). Cấu hình tài nguyên của revision thử nghiệm có thể khác cấu hình Cloud Build. Send Mail Function (`veloaxis-send-mail-dev`) đã triển khai trên Cloud Run qua Cloud Build trigger `deploy-veloaxis-send-mail-dev` (`infrastructure/cloud-run/mail/cloudbuild.yaml`, Private IAM, runtime account `veloaxis-mail-dev`, gắn secret `veloaxis-mailtrap-live-token` vào biến `MAILTRAP_API_TOKEN`, chế độ `MAILTRAP_MODE=live` với sender `no-reply@veloaxis.liems.io.vn`) và đã nối vào `MAIL_FUNCTION_URL` của Backend VM (`veloaxis-api.service`) với quyền `Cloud Run Invoker`. Hai Stripe Payment Functions (`veloaxis-payment-checkout-dev` Private IAM qua trigger `deploy-veloaxis-payment-checkout-dev` với secret `veloaxis-stripe-test-secret-key` → `STRIPE_SECRET_KEY`, và `veloaxis-payment-webhook-dev` Public HTTPS qua trigger `deploy-veloaxis-payment-webhook-dev` với secret `veloaxis-stripe-webhook-secret` → `STRIPE_WEBHOOK_SECRET`, đã đăng ký endpoint trên Stripe Sandbox) đã triển khai và qua kiểm thử. Danh sách [URL dịch vụ đã triển khai](../architecture/infrastructure-design.md#url-dịch-vụ-đã-triển-khai) gồm Backend API (`https://veloaxis-api.liems.io.vn`), Frontend Web (`https://veloaxis.liems.io.vn/`, `https://veloaxis-web-375864115023.asia-southeast1.run.app/`), Send Mail Function (`https://veloaxis-send-mail-dev-375864115023.asia-southeast1.run.app`), Stripe Checkout Function (`https://veloaxis-payment-checkout-dev-375864115023.asia-southeast1.run.app`), Stripe Webhook Function (`https://veloaxis-payment-webhook-dev-375864115023.asia-southeast1.run.app`) và Ollama AI (`https://veloaxis-ai-dev-375864115023.asia-southeast1.run.app`).

## 4. CI/CD và IaC

- GitHub Actions chạy check PR theo path; deploy từ commit được duyệt, không từ PR chưa merge.
- Cloud Build sở hữu deployment frontend từ repository; không có pipeline thứ hai triển khai cùng service.
- Backend VPS, từng function và AI release độc lập theo dependency/contracts. Pipeline sử dụng WIF/short-lived credentials, không key tĩnh.
- Terraform quản lý tài nguyên versioned, dev/demo tách state/quyền. Plan trước apply; không đưa secret value vào state/log/Git; không tự tái tạo VPS chung với Minecraft. Không dùng Terraform thay Alembic.
- Chi tiết network, IAM, resource layout lấy từ architecture/infrastructure-design.md; không tự thay đổi public/private access để chữa lỗi kết nối.

## 5. Kiểm tra và rollback

| Kiểm tra sau release | Kết quả cần thấy |
|---|---|
| Web và API | HTTPS, health/readiness, catalog, auth, không expose internal |
| PostgreSQL/GCS | Schema đúng head, quyền đúng, ảnh truy cập đúng |
| Stripe | Test session, webhook, đối soát, tồn/đơn không lặp |
| Mailtrap | Sandbox nhận nội dung đúng đơn, lỗi mail không đảo payment |
| AI | Hai kênh đúng quyền/giá/tồn/báo cáo; latency thực |
| Vận hành | Log không secret, worker chạy, budget/alert, backup |

Lỗi: dừng rollout, giữ log/request ID và trạng thái; rollback code về release SHA/Cloud Run revision trước nếu schema/contract tương thích. Nếu schema không tương thích, dừng và thực hiện forward-fix hoặc phương án restore đã kiểm chứng; không downgrade mù. Không xóa DB, bucket, payment event để sửa lỗi.

Trước demo, kiểm tra YC01–YC07, các ca AT, tài khoản OAuth thử, Stripe test và Mailtrap Sandbox riêng. Dùng [catalog thật đã xác minh](catalog-data.md) với danh tính và giao dịch thử tách biệt. Không dùng tiền thật, secrets thật trên màn hình demo.

### Điều kiện tích hợp Staff, voucher và Stripe

- Đối chiếu [hợp đồng tích hợp](../architecture/integration-design.md) và revision đang nhận traffic. Triển khai hỗ trợ `STAFF_INVITED` và `VOUCHER_GRANTED` ở Function trước khi bật gửi từ FastAPI. Theo [báo cáo Khánh 02](../team/report/02-phan-van-khanh-rp.md), Mail Function dev dùng Live, có thể gửi thư thật cả khi Stripe đang test. Tách kiểm tra bằng hộp Gmail được phép khỏi bộ test tự động.
- Kiểm tra cấu hình URL Function và danh tính gọi, đường nhận sự kiện `/internal/v1/payment-events`, worker xử lý sự kiện, hết hạn đơn, phát voucher và gửi thư. Kiểm tra trùng sự kiện, hoàn trả lượt và tồn, trạng thái chờ đối soát và trường hợp worker khởi động lại. Không bật phát hành hoặc thanh toán nếu các bước tương ứng chưa qua nghiệm thu.

### Workflow backend thủ công

Chạy `backend-deploy.yml` bằng **Run workflow** từ nhánh `main`. Cấu hình GitHub Environment `dev`, WIF, tên project/VM/zone và quyền IAP/SSH cho danh tính deploy. Trên VM, chạy bootstrap với tài khoản deploy, cài unit Nginx/systemd sau khi kiểm tra TLS, và tạo `/etc/veloaxis/api.env`. Workflow yêu cầu tài khoản deploy được quyền restart riêng `veloaxis-api.service`. Script kiểm tra readiness và quay lại release trước nếu bản mới lỗi. Migration chạy theo quy trình review riêng.
