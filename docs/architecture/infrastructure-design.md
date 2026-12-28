# Infrastructure Design

## 1. Môi trường

| Môi trường | App | Data | Provider |
|---|---|---|---|
| Shared dev | Local API/Web, API dev VPS nhận callback | Cloud SQL for PostgreSQL + dev bucket | Function dev, Stripe test, [Mailtrap Live theo báo cáo Khánh 02](../team/report/02-phan-van-khanh-rp.md). Kiểm tra chế độ trước khi gọi |
| Test/CI | Container, test runner | PostgreSQL tạm, mock hoặc test bucket | Mock/sandbox cô lập |
| Demo | API VPS, frontend Cloud Run | PostgreSQL veloaxis_demo + demo bucket | Function/demo credentials riêng |

Cloud SQL dev đang vận hành cơ sở dữ liệu `veloaxis_lab` (đã nâng cấp lên **ERD v7 / Alembic `0011_erd_v7`**, giữ schema sao lưu `legacy_0007`). Không dùng DB/bucket dev/demo cho local test reset, không dùng dữ liệu/tiền thật.

### Bucket ảnh shared dev

| Thuộc tính | Giá trị trên Google Cloud Console |
|---|---|
| Tên bucket | `project-84b5210a-eac2-48b6-a76-veloaxis-dev-media` |
| Vị trí | `asia-southeast1` (Singapore) |
| Storage class | Standard |
| Public access | Not public |
| Bảo vệ dữ liệu | Soft Delete |

Bucket đã được tạo để lưu ảnh sản phẩm, ảnh danh mục và avatar. Danh sách object đang trống tại thời điểm xác nhận. Trong **Permissions**, cần xác nhận Uniform bucket-level access và Public access prevention. Trong **Protection**, cần xác nhận thời hạn Soft Delete. Quy trình cấp quyền và kiểm tra nằm trong [Local Setup](../development/local-setup.md#5-kết-nối-gcs-dev).

## 2. Deployment và mạng

```mermaid
flowchart TD
    I["Khách hàng"] -->|"HTTPS"| W["Cloud Run Storefront"]
    O["Staff / Admin"] -->|"Truy cập nội bộ"| BO["Cloud Run Backoffice"]
    BO -->|"Direct VPC egress"| N
    W -->|"Direct VPC egress"| N["GCE private Nginx"]
    N -->|"Loopback"| A["FastAPI systemd"]
    A -->|"Kết nối DB được cấp quyền"| D[("PostgreSQL")]
    S["Stripe"] -->|"Public HTTPS"| H["Webhook Run"]
    H -->|"VPC + service auth"| N
    A -->|"HTTPS + IAM"| F["Checkout / Mail / AI Run"]
    A --> G["GCS private"]
```

- Mỗi web dùng Nginx riêng, phục vụ bản build tương ứng và proxy nhóm `/api/v1` theo [kiến trúc frontend](frontend-architecture.md). Cả hai chặn `/internal/v1`. Trên host API, tách riêng đường nhận sự kiện thanh toán theo [hướng dẫn triển khai](../development/deployment-guide.md). Local Vite dùng /api/v1. Proxy giữ host/scheme có kiểm soát cho callback/cookie.
- Direct VPC egress từ Web và Webhook; private DNS + TLS Nginx (CA tin cậy), firewall giới hạn source subnet/service tags và port. Hai web dùng danh sách đường dẫn riêng, internal listener/route riêng, kiểm tra service identity. FastAPI bind loopback sau Nginx.
- BASE_URL browser = origin frontend + /api/v1; local = Vite proxy. Thành viên truy cập API qua SSH/IAP được cấp quyền hoặc HTTPS API có xác thực nếu được duyệt.
- Kết nối trực tiếp Cloud SQL dev dùng Public IP, TCP `5432`, TLS và Authorized networks theo IPv4 `/32`. Cấp tài khoản riêng cho thành viên và tách role migrator, runtime, readonly. Thao tác DBeaver được ghi trong [Local Setup](../development/local-setup.md#4-kết-nối-postgresql-dev).

## 3. Dịch vụ

| Deployable | Tên đề xuất | Quyền truy cập |
|---|---|---|
| GCE | veloaxis-api.service | Private Nginx; session/internal service auth |
| GCE | veloaxis-worker.service + timers | Outbox, reconcile, expiry, cleanup |
| GCE | veloaxis-backup.service/.timer | DB backup ra storage độc lập |
| Cloud Run | veloaxis-web | Public HTTPS |
| Cloud Run | veloaxis-backoffice | Cấu hình dự kiến, mặc định private IAM. Chưa triển khai từ bản thử |
| Cloud Run | veloaxis-payment-checkout | Private IAM |
| Cloud Run | veloaxis-payment-webhook | Public HTTPS, signature |
| Cloud Run | veloaxis-send-mail | Private IAM |
| Cloud Run | veloaxis-ai | Private IAM, Ollama |

Thêm suffix dev/demo. VPS đang có Minecraft, tách service user, thư mục, port và giới hạn CPU/RAM. Đo tải trước khi đặt API/worker chung VPS.

### URL dịch vụ đã triển khai

| Thành phần | URL hiện tại | Ghi chú |
|---|---|---|
| Backend API | `https://veloaxis-api.liems.io.vn` | API HTTPS trên VM (Nginx proxy `/api/v1/`) |
| Frontend Web (tên miền chính) | `https://veloaxis.liems.io.vn/` | Cloud Run `veloaxis-web` gắn custom domain |
| Frontend Web (Cloud Run) | `https://veloaxis-web-375864115023.asia-southeast1.run.app/` | URL mặc định của Cloud Run `veloaxis-web` |
| Send Mail Function (dev) | `https://veloaxis-send-mail-dev-375864115023.asia-southeast1.run.app` | Private IAM (`veloaxis-mail-dev`); Cloud Build trigger `deploy-veloaxis-send-mail-dev`; `MAILTRAP_MODE=live` (`no-reply@veloaxis.liems.io.vn`) |
| Stripe Checkout Function (dev) | `https://veloaxis-payment-checkout-dev-375864115023.asia-southeast1.run.app` | Private IAM (`veloaxis-stripe-checkout-dev`); Cloud Build trigger `deploy-veloaxis-payment-checkout-dev`; Stripe Sandbox VND |
| Stripe Webhook Function (dev) | `https://veloaxis-payment-webhook-dev-375864115023.asia-southeast1.run.app` | Public HTTPS (`veloaxis-stripe-webhook-dev`), xác minh `Stripe-Signature`; Cloud Build trigger `deploy-veloaxis-payment-webhook-dev` |
| Ollama AI (dev) | `https://veloaxis-ai-dev-375864115023.asia-southeast1.run.app` | Private IAM; xem [cấu hình AI](../../infrastructure/cloud-run/ai/README.md) |

AI thử CPU inference: 2 vCPU, 6 GiB RAM, concurrency 1, min instances 0, max 1, timeout 180s; model bake vào image đã pin, kiểm tra cold start, RAM/latency. Nếu không đạt warm target, đánh giá 4 vCPU/8 GiB hoặc cấu hình khác sau benchmark; xác nhận vùng, quota, chi phí. Không đảm bảo free tier/credit đủ.

## 4. IAM và secrets

### Service accounts dev đã tạo

Project ID: `project-84b5210a-eac2-48b6-a76`. Bốn tài khoản media, mail, checkout và webhook hiển thị **Enabled** và **No keys** tại lần kiểm tra trên Console. Tài khoản Cloud Build có khóa riêng cho [thử nghiệm local](../development/local-setup.md#tệp-xác-thực-local).

| Email service account | Dùng cho | Role cần xác nhận hoặc cấp trên tài nguyên đích |
|---|---|---|
| `veloaxis-build-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com` | [Cloud Build cho Ollama](../../infrastructure/cloud-run/ai/README.md) | Ghi image vào Artifact Registry, triển khai Cloud Run, ghi log và sử dụng service account của dịch vụ đích |
| `veloaxis-media-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com` | Thao tác object ảnh | `roles/storage.objectUser` trên bucket ảnh shared dev |
| `veloaxis-mail-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com` | Send Mail Function | `roles/secretmanager.secretAccessor` trên secret `veloaxis-mailtrap-live-token` (Mailtrap Live/Sandbox) |
| `veloaxis-stripe-checkout-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com` | Stripe Checkout Function | `roles/secretmanager.secretAccessor` trên secret `veloaxis-stripe-test-secret-key` (Stripe Test API key) |
| `veloaxis-stripe-webhook-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com` | Stripe Webhook Function | `roles/secretmanager.secretAccessor` trên secret `veloaxis-stripe-webhook-secret` (Stripe Webhook signing secret) |

Ảnh Console xác nhận các tài khoản đã được tạo. Binding trên bucket cần đối chiếu ở tab **Permissions**. Quyền thành viên, binding Secret Manager và việc gắn tài khoản vào runtime được kiểm tra khi bàn giao hoặc triển khai. Thành viên dùng email Google cá nhân được cấp quyền theo nhiệm vụ.

### Quyền theo runtime

| Identity | Quyền tối thiểu |
|---|---|
| API runtime | Đọc/ghi ảnh trong bucket của môi trường; gọi signer qua IAM Credentials; invoke Checkout/AI; đọc secret API |
| Worker runtime | Xóa object khi chạy cleanup theo thiết kế Media; invoke Mail/Checkout; DB job role và secret liên quan |
| GCS signer | Đọc object trong bucket của môi trường để cấp signed GET |
| Checkout runtime | Stripe key checkout/inspect/expire |
| Webhook runtime | Stripe webhook secret; gọi internal API theo identity allowlist |
| Mail runtime | Mailtrap token |
| AI runtime | Chạy inference, không DB/GCS/payment quyền |
| Web runtime | VPC tới Nginx, không DB/secret provider |
| CI deploy | Quyền deploy theo môi trường, WIF/short-lived credentials |

Compute Engine nếu dùng chung VM identity, các tiến trình trên VM có thể dùng chung service account gắn VM; tách runtime identity thực sự bằng workload/impersonation có điều kiện hoặc VM riêng nếu cần cô lập mạnh. Không coi systemd user là IAM boundary. Không chia sẻ key JSON; Secret Manager và env file server permission hạn chế. Stripe webhook và internal service token verify riêng; browser không chứa provider secrets.

## 5. IaC và môi trường local

```text
infrastructure/
├── terraform/         # modules, envs/dev, envs/demo
├── compute-engine/    # systemd, nginx, release, bootstrap
├── cloud-run/         # web, backoffice, checkout, webhook, mail, ai
└── postgres/          # Createdb.sql (ERD v7), role, migrations, backup/restore policy
```

Terraform VPC/subnet/firewall, bucket, IAM, VM/disk, Cloud Run, Artifact Registry, Secret Manager (resource, không secret value trong state), ngân sách/alert. Remote state bảo vệ, khóa/cấp quyền riêng dev/demo; migration chỉ qua Alembic. Không tự tái tạo VM Minecraft dùng chung; import/quản lý tài nguyên hiện có hoặc tách scope có duyệt.

Compose cung cấp PostgreSQL test cô lập. Chạy FastAPI, Storefront và Backoffice theo [Local Setup](../development/local-setup.md). Xem `make help` để biết lệnh có sẵn. Không reset hoặc migrate DB dùng chung khi chưa duyệt.

## 6. CI/CD

Tất cả 5 workflow CI (`.github/workflows/*-ci.yml`) chạy trên cả `pull_request` lẫn `push` vào `main` và `dev`, sử dụng quyền tối thiểu `contents: read` và nhóm `concurrency` hủy lượt chạy cũ:

| Workflow | Phạm vi & kiểm tra tự động |
|---|---|
| `backend-ci.yml` | Ruff strict lint/format, `isolated_db` + `seed_erd_v7 --test` trên PostgreSQL 17 cô lập (`veloaxis_test`), toàn bộ `pytest -v` (unit, AST architecture, API/serverless contracts, env/CI config, transactions, migration path, ERD v7 E2E) |
| `frontend-ci.yml` | Matrix build độc lập `[storefront, backoffice]` + `tsc --noEmit`, `eslint` (khóa ranh giới workspace), Playwright `split` + `account-live` + `vouchers-live` trên DB cô lập |
| `contracts-ci.yml` | Kiểm thử `test_function_contracts`, `test_api_contracts`, `test_serverless_contracts`, `test_api_permissions` và `make contracts-check` (0 drift cho `openapi.json` & `schema.ts`) |
| `functions-ci.yml` | Ruff trên `functions/`, `test_mock_functions`, `test_serverless_contracts`, `test_architecture_rules` và unittest trong venv Python 3.12 cô lập cho `payment` & `send-mail` |
| `infrastructure-ci.yml` | `terraform fmt -check`, `terraform validate`, `bash -n` toàn bộ script trong `infrastructure/` và `scripts/`, `make test-db-config`, `test_ci_cd_configs.py` và `test_env_config.py` |
| `backend-deploy.yml` | Chạy thủ công (`workflow_dispatch`) chỉ trên `main`; chạy job `pre-deploy-gate` (Ruff + `pytest tests/unit`) trước khi dùng WIF đẩy release SHA lên VM |

Cloud Build sở hữu triển khai tách biệt từng dịch vụ trên Cloud Run (`web/cloudbuild.yaml` public cho `veloaxis-web`, `backoffice/cloudbuild.yaml` private IAM cho `veloaxis-backoffice`, `checkout`, `webhook`, `mail`, `ai`). Release VPS theo commit SHA tại `/opt/veloaxis/api/releases/<sha>` và symlink `current`, kiểm tra `/api/v1/health/ready` và tự rollback code khi lỗi. Không rollback schema tùy tiện; WIF cho CI, không dùng static SA key.

## 7. Vận hành

- Health liveness và readiness DB; theo dõi CPU/RAM/disk, request latency, lỗi, worker backlog, payment review, mail unknown, AI latency/quota.
- Backup DB định kỳ, đề xuất mỗi ngày + trước migration; mã hóa, bucket backup độc lập quyền, retention 7 ngày dev/14 ngày demo đề xuất; thử restore sang DB riêng.
- Kiểm tra điều kiện Google/Facebook, Stripe Sandbox VND/expires, chế độ Mailtrap theo môi trường, VPC HTTPS, provider callback và AI benchmark trước chia việc. Kiểm chứng GCS theo [Local Setup](../development/local-setup.md#5-kết-nối-gcs-dev) và [Integration Design](integration-design.md#2-gcs).
- Xác nhận trạng thái provision/deploy, cấu hình tài nguyên, region và chi phí trên GCP.
