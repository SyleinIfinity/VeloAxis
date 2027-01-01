# Deployment Guide

Quy trình triển khai đề xuất. Nhóm trưởng đã tạo Cloud SQL dev và kiểm tra kết nối bằng DBeaver. Không chạy các bước ảnh hưởng VPS/DB thật khi chưa được cấp quyền.

## 1. Thứ tự thiết lập

| Bước | Việc thực hiện | Điều kiện hoàn thành |
|---|---|---|
| 1 | Kiểm tra VPS đang chạy Minecraft: CPU/RAM/disk, port, service, backup | Không ảnh hưởng server hiện tại; thiếu tài nguyên thì tách VM |
| 2 | Chuẩn bị database nghiệp vụ và role trên Cloud SQL dev; tạo môi trường demo riêng | Kiểm tra database đích và quyền. Kết nối trực tiếp dev dùng TLS từ IPv4 được cấp trong Authorized networks. |
| 3 | Dùng [bucket dev đã tạo](../architecture/infrastructure-design.md#bucket-ảnh-shared-dev), cấp IAM theo [Local Setup](local-setup.md#5-kết-nối-gcs-dev), tạo bucket demo và chuẩn bị Secret Manager | Xác nhận cấu hình truy cập, đọc/ghi ảnh thử bằng danh tính được cấp |
| 4 | Triển khai Backend dev và worker bằng systemd, Nginx | Health/readiness, log, kết nối DB/GCS |
| 5 | Build hai web độc lập từ cùng monorepo | Giữ service Storefront và tách Backoffice, kiểm tra hai proxy theo phạm vi |
| 6 | Tích hợp OAuth, Stripe Checkout/Webhook và Mailtrap Function | Callback đúng môi trường; test Sandbox, đối soát và email |
| 7 | Triển khai veloaxis-ai Cloud Run | Private IAM, model Qwen3 đúng artifact, đo RAM/latency/cost |
| 8 | Release demo | Dữ liệu, secrets riêng; chạy smoke/AT trước bảo vệ |

Cloud SQL dev, bucket GCS dev và bốn [service account dev](../architecture/infrastructure-design.md#service-accounts-dev-đã-tạo) đã có. Quyền được kiểm tra khi bàn giao và Cloud Functions được triển khai khi bắt đầu nghiệp vụ tương ứng.

## 2. Release Backend (VPS)

Trên VM API (`https://veloaxis-api.liems.io.vn`), đối chiếu cấu hình systemd và Nginx thực tế trước khi phát hành. Cấu hình cũ chỉ mô tả `/api/v1/`. Để nhận sự kiện từ [Webhook Function của Khánh 03](../team/report/03-phan-van-khanh-rp.md), định tuyến riêng `POST /internal/v1/payment-events` tới FastAPI trên host API và xác thực danh tính dịch vụ theo [thiết kế tích hợp](../architecture/integration-design.md#7-quyền-và-contract-checks). Không mở toàn bộ prefix nội bộ hoặc proxy qua SPA.

Cấu hình `PUBLIC_WEB_URL` và `PUBLIC_WEB_ORIGINS` cho Storefront. Đặt `BACKOFFICE_URL` bằng origin HTTPS chính xác của cổng nội bộ. Không dùng chung một origin cho hai app. FastAPI dùng đường dẫn API để chọn danh sách CORS, đồng thời kiểm tra cookie và quyền.

1. Build/test commit được duyệt; backup DB nếu có migration.
2. Đưa release vào /opt/veloaxis/api/releases/<commit-sha>/; cài dependency từ lockfile.
3. Nạp cấu hình server ngoài repo (`/etc/veloaxis/api.env`, quyền `0600`), xác nhận `APP_ENV`, DB đích và chạy kiểm tra tiền phát hành `uv run --locked python -c "from app.core.config import Settings; issues = Settings().validate_deployment_config(); assert not issues, issues"` trước khi chuyển symlink.
4. Người phụ trách áp dụng migration đúng một lần (xem database-migration.md).
5. Cập nhật symlink current, restart đúng service API và worker (`veloaxis-api.service`, `veloaxis-worker.service`); không restart Minecraft hoặc toàn bộ máy.

### Ma trận cấu hình và Secret theo deployable (`Mục 10`)

| Deployable | Nguồn cấu hình thường | Nguồn Secret | Lưu ý bắt buộc |
|---|---|---|---|
| Backend API & Worker (VM) | `/etc/veloaxis/api.env` (tham chiếu `backend/.env.example`) | File `0600` trên VM + ADC từ VM service account (không cần `GOOGLE_APPLICATION_CREDENTIALS`) | `PUBLIC_WEB_URL != BACKOFFICE_URL`; đặt đủ `MAIL_FUNCTION_URL`, `CHECKOUT_FUNCTION_URL`, `PAYMENT_WEBHOOK_SERVICE_ACCOUNT`, `PAYMENT_EVENT_AUDIENCE` |
| Storefront (`veloaxis-web`) | Build arg `VITE_CATALOG_MODE=api`; runtime env `API_UPSTREAM` | Không giữ secret | Không chứa biến `VITE_*` nhạy cảm |
| Backoffice (`veloaxis-backoffice`) | Build arg `VITE_STOREFRONT_URL`; runtime env `API_UPSTREAM` | Không giữ secret; truy cập qua Private IAM/IAP | Không proxy `/api/v1/auth/*` của khách hoặc `/internal/v1/*` |
| Checkout (`veloaxis-payment-checkout`) | `APP_ENV`, `CHECKOUT_SUCCESS_URL`, `CHECKOUT_CANCEL_URL` | Secret Manager: `STRIPE_SECRET_KEY` | Private IAM; chỉ nhận OIDC từ Backend/Worker |
| Webhook (`veloaxis-payment-webhook`) | `APP_ENV`, `PAYMENT_EVENT_URL`, `PAYMENT_EVENT_AUDIENCE` | Secret Manager: `STRIPE_WEBHOOK_SECRET` | Public HTTPS; xác minh chữ ký Stripe và gửi OIDC ID token tới Backend |
| Send-Mail (`veloaxis-send-mail`) | `APP_ENV`, `MAILTRAP_MODE`, `MAILTRAP_FROM_EMAIL`, `MAILTRAP_FROM_NAME`, (`MAILTRAP_INBOX_ID` khi sandbox) | Secret Manager: `MAILTRAP_API_TOKEN` | Private IAM; không cấp quyền truy cập PostgreSQL |
6. Kiểm tra liveness/readiness, logs, API qua Nginx, auth, catalog, job backlog.
7. Lưu commit SHA, migration revision, thời điểm và kết quả release.

Tách systemd user, thư mục, port, tài nguyên; Uvicorn loopback; Nginx chỉ expose route được phép. Worker xử lý outbox, reconciliation, expiry, cleanup; không phụ thuộc tiến trình HTTP. systemd user không tự tạo IAM isolation trên cùng VM.

Khi triển khai phần Media trên Compute Engine, xác nhận danh tính ADC thực tế của backend và worker, bucket đích và quyền ký URL theo [Integration Design](../architecture/integration-design.md#2-gcs). Với ADC lấy từ metadata server, kiểm tra service account gắn với VM và access scope của VM trước khi chạy smoke test.

## 3. Cloud Run và functions

| Deployable | Build source | Quyền |
|---|---|---|
| veloaxis-web | `frontend/apps/storefront/Dockerfile` | Storefront public HTTPS |
| veloaxis-backoffice | `frontend/apps/backoffice/Dockerfile` | Cấu hình mới mặc định private IAM |
| veloaxis-payment-checkout | functions/payment/ (entrypoint checkout) | Private IAM |
| veloaxis-payment-webhook | functions/payment/ (entrypoint webhook) | Public HTTPS, verify Stripe signature |
| veloaxis-send-mail | functions/send-mail | Private IAM |
| veloaxis-ai | infrastructure/cloud-run/ai | Private IAM |

### Phát hành hai ứng dụng web

Cấu hình triển khai tách hai web đã sẵn sàng trong repository. Các bước dưới đây áp dụng khi có quyết định đưa sang môi trường thật.

1. Giữ tên service `veloaxis-web`, domain khách và đường dẫn trigger [web/cloudbuild.yaml](../../infrastructure/cloud-run/web/cloudbuild.yaml). Build từ gốc monorepo với context `frontend/`. Không dùng Dockerfile của SPA cũ.
2. Tạo trigger độc lập cho [backoffice/cloudbuild.yaml](../../infrastructure/cloud-run/backoffice/cloudbuild.yaml) và image riêng. Kiểm tra `_SERVICE` khác `veloaxis-web`. Đặt `_STOREFRONT_URL` là origin cửa hàng. Cả hai trigger dùng `_REGION`, `_IMAGE`, `_API_UPSTREAM` của đúng môi trường. API upstream phải là origin, ví dụ `https://veloaxis-api.liems.io.vn`, không có đường dẫn hay dấu gạch chéo cuối.
3. Backoffice mặc định `--no-allow-unauthenticated`. Trước khi gửi lời mời, cấu hình đường truy cập có xác thực cho trình duyệt, chẳng hạn IAP, và thử bằng tài khoản được cấp quyền. Đăng nhập FastAPI không tự cấp quyền gọi Cloud Run private. Tên miền `office.veloaxis.liems.io.vn` chỉ là đề xuất.
4. Sau khi xác nhận DNS, TLS và quyền truy cập, cấu hình `BACKOFFICE_URL` trên API, kiểm tra lời mời mới và cả hai loại email đặt lại mật khẩu. Gửi lại lời mời cũ nếu còn trỏ về website khách. Giữ OAuth, Stripe và liên kết voucher khách trên Storefront.
5. Thử đồng thời hai phiên, xác nhận `/admin` bị chặn với Staff, kiểm tra proxy chéo và `/internal/v1/` bị từ chối. Rollback riêng revision của từng service. Khi thay đổi package chung hoặc lockfile, kiểm thử cả hai app.

### Các dịch vụ tích hợp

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

### Phát hành checkout, lịch sử đơn và hoàn tiền

Các thành phần phải dùng [cùng hợp đồng](../architecture/api-design.md). Bộ thay đổi này dùng lại schema v9 và các biến hiện có.

1. Đóng gói Checkout Function cùng `checkout/`, `webhook/`, `common/` và `contracts/commands/` theo [Cloud Build](../../infrastructure/cloud-run/checkout/cloudbuild.yaml). Triển khai dịch vụ riêng tư trước khi bật hoàn tiền. Giữ quyền gọi cho danh tính Backend và Worker. Kiểm tra bằng khóa TEST trong Secret Manager.
2. Đặt `CHECKOUT_SUCCESS_URL` và `CHECKOUT_CANCEL_URL` theo [mẫu](../../functions/payment/.env.example) trên cùng origin HTTPS của Storefront. Kiểm tra khi quay về, query có `payment=success` hoặc `payment=cancelled` cùng `order_id` là UUID thực của đơn. Trạng thái vẫn đọc từ API. Cập nhật cả Webhook Function và đối chiếu `APP_ENV` với Checkout Function cùng FastAPI để sự kiện đúng môi trường được tiếp nhận.
3. Phát hành đồng bộ Storefront, API và Worker. Web mới gửi `X-Expected-Customer-Id` khi báo giá và tạo đơn, kèm `address_version` từ báo giá nếu dùng địa chỉ lưu. API mới sẽ từ chối yêu cầu của tab cũ thiếu các trường này. Yêu cầu khách tải lại trang nếu cần. Chưa bật tab Lịch sử khi backend cũ còn bỏ qua `status_group`.
4. Trên môi trường TEST tách biệt, kiểm tra hai trang lịch sử, đổi phiên và địa chỉ khi gửi đơn, quay về sau thanh toán hoặc hủy, mất mã phiên và webhook lặp. Với hoàn tiền cần thử cả trường hợp mất phản hồi. Xác nhận D06 chỉ có một khoản hoàn, lần thử sau chỉ tra cứu. Xem [quy tắc đối soát](../architecture/integration-design.md#bin03-stripe) trước khi cho phép xử lý đơn có mâu thuẫn.

### Workflow backend thủ công

Chạy `backend-deploy.yml` bằng **Run workflow** từ nhánh `main`. Cấu hình GitHub Environment `dev`, WIF, tên project/VM/zone và quyền IAP/SSH cho danh tính deploy. Trên VM, chạy bootstrap với tài khoản deploy, cài unit Nginx/systemd sau khi kiểm tra TLS, và tạo `/etc/veloaxis/api.env`. Workflow yêu cầu tài khoản deploy được quyền restart riêng `veloaxis-api.service`. Script kiểm tra readiness và quay lại release trước nếu bản mới lỗi. Migration chạy theo quy trình review riêng.

## Worker và tài nguyên tĩnh

1. Trước khi phát hành, CI kiểm tra schema, dữ liệu kiểm thử, Alembic và toàn bộ pytest trên PostgreSQL 17 riêng. Không chạy seed kiểm thử trên DB chung. API và worker kiểm tra cấu hình khi khởi động.
2. Gói backend lấy từ commit và cần chứa `frontend/public` cho các ảnh có khóa `public/...`. Kiểm tra ảnh thương hiệu và sản phẩm đã được theo dõi trong commit. Ảnh tải lên đang dùng `.local_media` trong backend, có thể mất khi đổi release. Chưa chuyển luồng upload sang GCS.
3. Trên VM đã được phép triển khai, cài unit `infrastructure/compute-engine/systemd/veloaxis-worker.service`, nạp lại systemd và chỉ bật worker sau khi xác nhận đúng DB, môi trường, danh tính dịch vụ và URL. Unit chạy `python -m app.jobs` trong backend của release hiện hành với `/etc/veloaxis/api.env`. Deploy và rollback chỉ khởi động lại worker đã bật. Khi quay lại bản chưa có entrypoint này, dừng và tắt worker trước.
4. Theo dõi `journalctl -u veloaxis-worker.service`. Thiếu `CHECKOUT_FUNCTION_URL` thì bỏ qua đối soát. Thiếu `MAIL_FUNCTION_URL` thì bỏ qua gửi thư. Job hết hạn vẫn kiểm tra các đơn có thể nhả giữ an toàn.
5. Với `REVIEW_REQUIRED` hoặc lần tạo phiên mất phản hồi chưa có mã phiên, đối chiếu trên Stripe bằng mã giao dịch và đơn. Không tạo lần thu tiền mới hay tự nhả kho khi chưa xác nhận. Với email `OUTCOME_UNKNOWN`, kiểm tra kết quả phía nhà cung cấp trước khi quyết định gửi lại. Worker không tự gửi lại những thư này.
