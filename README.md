# VeloAxis

Website bán xe đạp và phụ kiện của nhóm Băng Đảng Hai Bánh — Đồ án cuối kỳ, lớp A.

## Tech Stack

| Thành phần | Công nghệ |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL |
| Media | Google Cloud Storage |
| Integrations | Stripe, Mailtrap, Google/Facebook OAuth |
| AI | Ollama, Qwen3 4B Q4_K_M |
| Deployment | Compute Engine, Cloud Run, Terraform |

## Repository

Monorepo theo kiến trúc Modular Monolith + Serverless. Các thư mục chính đã có trong repo:

| Thư mục | Trách nhiệm |
|---|---|
| `backend/` | API và nghiệp vụ |
| `frontend/apps/storefront/` | Website mua hàng cho khách |
| `frontend/apps/backoffice/` | Cổng làm việc cho Staff và Admin |
| `frontend/packages/` | Client OpenAPI, UI, kiểu dữ liệu, định dạng và cấu hình chung |
| `secret/` | [Tệp xác thực local](docs/development/local-setup.md#tệp-xác-thực-local) trên máy được cấp quyền, Git bỏ qua thư mục này |
| `functions/` | Stripe Checkout/Webhook và Mailtrap |
| `contracts/` | OpenAPI, commands và events |
| `infrastructure/` | IaC, systemd, Nginx, Cloud Run, PostgreSQL |
| [`deploy/`](deploy/README.md) | Cấu hình và phát hành riêng backend HTTPS trên VM hiện tại |
| `scripts/` | Tự động hóa phát triển và triển khai |
| `tests/e2e/` | Kiểm thử xuyên hệ thống |
| `.github/` | Workflow CI/CD và mẫu issue |
| [docs/](docs/README.md) | Yêu cầu, thiết kế, ADR và hướng dẫn |
| [knowledge/](knowledge/README.md) | Kiến thức tham khảo |

Thư mục đang trống dùng `.gitkeep` để Git theo dõi. Xóa file này khi thêm nội dung vào thư mục.

## Getting Started

Công cụ: Git, GNU Make, Python + uv, Node.js + npm, Docker Compose và Google Cloud CLI. Phiên bản runtime được pin tại từng ứng dụng sau khi kiểm chứng.

- Development: chạy ứng dụng local, kết nối Cloud SQL và bucket GCS dev đã tạo theo [Local Setup](docs/development/local-setup.md).
- Test/CI: dùng PostgreSQL cô lập, không dùng dữ liệu hay credentials shared dev/demo.

Dự án dùng [hai ứng dụng web](docs/architecture/frontend-architecture.md) trên cùng FastAPI và PostgreSQL [ERD v9](docs/architecture/erd-v9/ERD-v9.md). Chọn DB local đúng schema theo [Local Setup](docs/development/local-setup.md) rồi chạy `make setup`. Mở từng tiến trình ở một terminal.

| Lệnh | URL mặc định |
|---|---|
| `make dev-api` | http://127.0.0.1:8000/docs |
| `make dev-storefront` hoặc `make dev-web` | http://127.0.0.1:5173 |
| `make dev-backoffice` | http://127.0.0.1:5180/login |

Chạy `make build-storefront` và `make build-backoffice` để kiểm tra từng app.

[Functions](functions/README.md) có mock local và các entrypoint riêng cho Stripe Checkout, Stripe Webhook và Mailtrap Sandbox. Cấu hình Cloud Build, Terraform và Compute Engine nằm trong `infrastructure/`.

Xem [Local Setup](docs/development/local-setup.md) để biết cấu hình và hướng dẫn chi tiết.

## Development Workflow

- Làm việc trên nhánh riêng, tuân thủ Conventional Commits và review Pull Request trước merge.
- Đọc yêu cầu, thiết kế và ADR liên quan trước khi thực hiện nhiệm vụ.
- AI Coding Agent tuân thủ [AGENTS.md](AGENTS.md).
- Không commit secrets, tự thay đổi shared schema hoặc deploy khi chưa được phép.

Chi tiết: [Git Workflow](docs/development/git-workflow.md) · [Coding Standards](docs/development/coding-standards.md).

## Team

| Họ tên | MSSV | Vai trò |
|---|---|---|
| Phan Văn Khánh | 23115053122114 | Nhóm trưởng |
| Huỳnh Minh Dũng | 23115053122108 | Thành viên |
| Võ Hoàng Định | 23115053122107 | Thành viên |
| Nguyễn Thành Mạnh | 23115053122120 | Thành viên |
| Đỗ Thành An | 23115053122301 | Thành viên |
| Trần Nguyễn Thanh Dương | 22115053122110 | Thành viên |
| Nguyễn Lương Bin | 23115053122303 | Thành viên |
