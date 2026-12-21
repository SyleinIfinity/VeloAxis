# VeloAxis — System Architecture

**Phiên bản:** 0.1 · Thiết kế đề xuất trên Requirements v0.2. Chưa triển khai. Các chính sách còn mở giữ nguyên trạng thái chờ duyệt.

## 1. Kiến trúc

Modular Monolith + Serverless trong một monorepo. FastAPI sở hữu nghiệp vụ và PostgreSQL; serverless chỉ thực hiện tích hợp bên ngoài. React là một ứng dụng cho khách và quản trị.

```mermaid
flowchart TD
    U["Browser: Customer/Admin"] --> W["Cloud Run: React + Nginx"]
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
| Contract | OpenAPI + TypeScript client (Hey API đề xuất), JSON Schema versioned cho functions |
| Quality | Ruff/Pytest, ESLint/Prettier/Vitest/Playwright; CI GitHub Actions, Cloud Build |
| Hạ tầng | GCE, Cloud Run, Terraform, Nginx, systemd, IAM, Secret Manager |

Thư viện bổ trợ là lựa chọn thiết kế, pin phiên bản khi bootstrap. Không thêm Redis, Kafka, Kubernetes, Elasticsearch hoặc tách microservices khi chưa cần.

## 3. Monorepo

```text
veloaxis/
├── backend/                 # FastAPI + Alembic
│   ├── .env.example
│   └── .env.test.example    # PostgreSQL test qua Docker Compose
├── frontend/                # React chung Admin/User
│   └── .env.example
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

Chuẩn hóa tên root backend/frontend thay cho apps/api, apps/web của V2. Mỗi deployable có dependency lock/pin, cấu hình và test riêng. Không import source giữa deployable; dùng hợp đồng versioned. AI deployment config nằm ở infrastructure/cloud-run/ai; không có app chatbot React riêng.

## 4. Sở hữu dữ liệu và luồng

| Thành phần | Trách nhiệm | Không làm |
|---|---|---|
| Backend | Auth, catalog, giá/tồn, checkout, order, đối soát, media, báo cáo, điều phối chatbot | Không gửi thẻ hoặc secret sang browser |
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
| Auth → Checkout | Session, user, email xác minh |
| Catalog → Storefront/Chatbot | Catalog query, pricing, inventory |
| Checkout → Payment | Snapshot order + giữ tồn + attempt |
| Payment → Order/Inventory/Email | Một transaction nghiệp vụ; outbox gửi sau commit |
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

Trước bootstrap: xác nhận tên thư mục, baseline SKU/giữ tồn (đề xuất deadline 35 phút, gồm 5 phút khởi tạo và ít nhất 30 phút cho Session)/phí giao/Buy Now, session cookie, quyền ảnh. Trước tích hợp: kiểm chứng provider và hạn phiên, OAuth callback, thiết bị/hạ tầng, quota. Trước phân công: chốt schema, API/contract và migration ownership. Không coi mô hình thiết kế là kết quả kiểm thử.
