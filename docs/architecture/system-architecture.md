# VeloAxis — System Architecture

**Phiên bản 0.6 (ERD v7)** · Thiết kế và triển khai đồng bộ theo [phạm vi](../requirements/project-scope.md), [ranh giới module](module-boundaries.md) và [ma trận quyền API](api-permissions.md). Trạng thái nghiệm thu từng phần xem [báo cáo nhiệm vụ](../team/report/README.md).

## 1. Kiến trúc

Modular Monolith + Serverless trong một monorepo. FastAPI sở hữu nghiệp vụ và PostgreSQL; serverless chỉ thực hiện tích hợp bên ngoài. Hai ứng dụng React dùng chung FastAPI theo [ADR-0008](../adr/0008-storefront-and-backoffice.md).

```mermaid
flowchart TD
    U["Khách hàng"] --> W["Cloud Run · Storefront"]
    I["Staff / Admin"] --> O["Cloud Run · Backoffice"]
    O -->|"HTTPS / VPC"| B
    W -->|"HTTPS / VPC"| B["GCE: Nginx + FastAPI"]
    B --> D[("PostgreSQL")]
    B --> G["Cloud Storage"]
    B --> C["Checkout Function"]
    C --> S["Stripe"]
    U -->|"Checkout"| S
    S --> H["Webhook Function"]
    H -->|"VPC + service auth"| B
    D --> J["Outbox / reconciliation worker"]
    J --> M["Send Mail Function"]
    M --> T["Mailtrap"]
    B --> A["Cloud Run: Ollama"]
    U -->|"Signed GET ảnh"| G
```

Frontend dùng cùng origin /api/v1; local Vite proxy, demo Nginx Cloud Run proxy đến API private trên VPS. Thành viên truy cập API/DB được cấp phép qua tunnel hoặc endpoint HTTPS đã bảo vệ. Không mở trực tiếp cổng DB/Uvicorn.

## 2. Stack

| Thành phần | Lựa chọn |
|---|---|
| Backend | FastAPI, Python, SQLAlchemy 2.x, Alembic, Pydantic, uv |
| Frontend | React, TypeScript, Vite, React Router, TanStack Query, React Hook Form, Zod, Tailwind CSS |
| Data | PostgreSQL; GCS ảnh; pgvector chỉ P1 nếu cần |
| Tích hợp | Cloud Run functions: Stripe Checkout, Stripe Webhook, Mailtrap |
| AI | Ollama/Qwen3 4B Q4_K_M, một inference service riêng |
| Contract | OpenAPI + openapi-typescript + openapi-fetch, JSON Schema versioned cho functions |
| Quality | Ruff (strict lint + format) / Pytest (unit, AST architecture, integration, migration), ESLint (workspace boundaries) / TypeScript strict / Playwright E2E; CI GitHub Actions (`main`, `dev`), Cloud Build |
| Hạ tầng | GCE, Cloud Run, Terraform, Nginx, systemd, IAM, Secret Manager |

Thư viện bổ trợ là lựa chọn thiết kế, pin phiên bản khi bootstrap. Không thêm Redis, Kafka, Kubernetes, Elasticsearch hoặc tách microservices khi chưa cần.

## 3. Monorepo

```text
veloaxis/
├── backend/                 # FastAPI + Alembic
│   ├── .env.example
│   └── .env.test.example    # PostgreSQL test qua Docker Compose
├── frontend/
│   ├── apps/storefront/.env.example
│   ├── apps/backoffice/.env.example
│   └── packages/
├── functions/
│   ├── payment/             # Checkout / Webhook deploy độc lập
│   └── send-mail/
├── contracts/
│   ├── openapi/
│   ├── commands/
│   └── events/
├── infrastructure/
│   ├── terraform/
│   ├── compute-engine/
│   ├── cloud-run/
│   └── postgres/
├── knowledge/
├── docs/
│   ├── course/
│   ├── requirements/
│   ├── architecture/
│   ├── adr/
│   ├── development/
│   ├── testing/
│   ├── team/
│   └── report/
├── scripts/
├── tests/e2e/
├── .github/workflows/
├── compose.yaml
├── Makefile
├── AGENTS.md
└── README.md
```

FastAPI trong `backend/` quản lý dữ liệu theo [ERD v7](erd-v7/ERD-v7.md). Storefront và Backoffice nằm trong `frontend/apps/`. Mỗi thành phần triển khai có cấu hình và kiểm thử riêng, giao tiếp qua hợp đồng có phiên bản. Cấu hình AI nằm ở `infrastructure/cloud-run/ai/`. Giao diện chatbot tích hợp trong hai ứng dụng web.

## 4. Sở hữu dữ liệu và luồng

| Thành phần | Trách nhiệm | Không làm |
|---|---|---|
| Backend | Auth, nhân sự, catalog, giá/tồn, voucher, checkout, order, đối soát, media, báo cáo, điều phối chatbot | Không gửi thẻ hoặc secret sang browser |
| Frontend | UI, phiên, điều hướng, gọi API | Không chốt giá, quyền hay trạng thái thanh toán |
| Checkout Function | Tạo/đọc/đóng phiên Stripe theo yêu cầu xác thực | Không truy cập DB hoặc xác nhận đơn |
| Webhook Function | Nhận và xác thực sự kiện Stripe, chuyển thông tin đến Backend | Không sửa DB |
| Mail Function | Render template, gửi Mailtrap, trả kết quả | Không thay đổi Order |
| Worker | Đối soát, hết hạn giữ tồn, mail outbox, cleanup | Không tạo giao dịch ngoài quy tắc |
| AI Service | Inference; trả intent/đề xuất công cụ và diễn giải | Không có quyền DB/GCS, payment hoặc gửi mail |

Backend module owners và ranh giới tại [backend-architecture.md](backend-architecture.md); dữ liệu tại [database-design.md](database-design.md).

## 5. Các luồng quan trọng

| Luồng | Thành phần sử dụng chung |
|---|---|
| Admin → Staff → Auth | Tạo nhân viên chờ kích hoạt, gửi lời mời tới Gmail qua Mail Function, kích hoạt một lần, kiểm tra quyền trên mỗi yêu cầu |
| Admin → Staff → Customer | Admin phát hành voucher, Staff vận hành đợt được giao, khách nhận qua Khuyến mãi hoặc được tặng riêng qua Gmail |
| Voucher → Checkout | Kiểm tra ví, điều kiện và tổng sau giảm ở FastAPI. Giữ lượt cùng tồn, ghi dùng hoặc trả theo kết quả đối soát |
| Auth → Checkout | Session, user, email xác minh |
| Catalog → Storefront/Chatbot | Catalog query, pricing, inventory |
| Checkout → Payment | Snapshot sau giảm, giữ tồn và voucher, tạo attempt |
| Payment → Order/Inventory/Voucher/Email | Một transaction nghiệp vụ; outbox gửi sau commit |
| Avatar/Catalog → GCS | Media lifecycle dùng chung |
| [Dashboard và trợ lý Admin](../design/admin-design.md#5-tổng-quan-và-trợ-lý-ai) | Dùng chung truy vấn báo cáo, kỳ thống kê và quy tắc tính khoản thu |

## 6. Thiết kế và điểm chặn

| Tài liệu | Trách nhiệm |
|---|---|
| [backend-architecture.md](backend-architecture.md) | Module, ranh giới và transaction |
| [frontend-architecture.md](frontend-architecture.md) | Route, features, state, UX |
| [database-design.md](database-design.md) | ERD, data dictionary, khóa/ràng buộc |
| [api-design.md](api-design.md) | API, auth, DTO, lỗi |
| [integration-design.md](integration-design.md) | OAuth, GCS, Stripe, Mailtrap |
| [chatbot-design.md](chatbot-design.md) | AI pipeline, tools, scope |
| [infrastructure-design.md](infrastructure-design.md) | Môi trường, deploy, IAM, CI/CD |

Hợp đồng API/Serverless (`contracts/`), quy chuẩn kiến trúc (`test_architecture_rules.py`), cấu hình môi trường (`test_env_config.py`) và pipeline CI/CD (`test_ci_cd_configs.py`) được kiểm chứng tự động trên từng Pull Request vào `dev`/`main`. Không coi tài liệu thiết kế là kết quả kiểm thử khi chưa chạy lệnh kiểm chứng thực tế.

## 7. Phạm vi tích hợp 26/12/2026

Áp dụng [ma trận quyền và voucher](../requirements/roles-and-vouchers.md) cho Storefront, Backoffice và FastAPI. Nguồn sản phẩm, giá niêm yết, SKU và tồn dùng chung cho Admin, cửa hàng và chatbot.

| Phạm vi | Bàn giao |
|---|---|
| Catalog và quản trị | [Dũng 04](../team/mission/04-huynh-minh-dung.md) cung cấp API sản phẩm quản trị lẫn đọc công khai, nối Storefront và các màn hình quản trị |
| Khuyến mãi (Voucher) | [Khánh 04](../team/mission/04-phan-van-khanh.md) chuẩn hóa DB; [Định 04](../team/mission/04-vo-hoang-dinh.md) triển khai đầy đủ API voucher, thiết kế lại trang Khuyến mãi và nối API |
| Storefront và dữ liệu | Người nhận riêng nối API đọc, kiểm chứng và [nhập catalog thực](../development/catalog-data.md). Không thêm một bộ API sản phẩm khác |
| Checkout và thanh toán | FastAPI điều phối báo giá, giữ tồn, voucher, phiên Stripe, webhook, đối soát và email theo [thiết kế tích hợp](integration-design.md). Kế thừa API đơn cá nhân của Định và các Function đã triển khai |
| Nhân sự và voucher | Xác thực nội bộ riêng, dùng chung nghiệp vụ phân công, nhật ký và Mail Function. Tách quyền phát hành khỏi quyền vận hành |
