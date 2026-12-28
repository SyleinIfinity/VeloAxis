# Architecture Decision Records

ADR ghi lý do lựa chọn kiến trúc, phương án thay thế và hệ quả; không thay thế Requirements hoặc Architecture.

| ID | Quyết định | Trạng thái |
|---|---|---|
| [0001](0001-monorepo-and-modular-monolith.md) | Monorepo + Modular Monolith | Accepted |
| [0002](0002-cloud-deployment-strategy.md) | Triển khai trên Google Cloud | Accepted |
| [0003](0003-shared-postgresql-and-gcs.md) | PostgreSQL và GCS dev dùng chung | Accepted |
| [0004](0004-session-based-authentication.md) | Session-based Authentication (tách phiên Customer / Internal) | Accepted |
| [0005](0005-serverless-integrations.md) | Stripe và Mailtrap qua Serverless | Accepted |
| [0006](0006-shared-ai-inference.md) | Hai chatbot dùng chung AI inference | Accepted |
| [0007](0007-staff-and-vouchers.md) | Vai trò Staff và voucher theo đợt | Accepted |
| [0008](0008-storefront-and-backoffice.md) | Storefront và Backoffice trên cùng API | Accepted |

## Phạm vi hiện hành

[ERD v7](../architecture/erd-v7/ERD-v7.md) mô tả dữ liệu của hai ứng dụng. [ADR-0008](0008-storefront-and-backoffice.md) thay phần dùng chung một SPA trong ADR-0001 và ADR-0007. Quyết định về monorepo, FastAPI, vai trò và voucher vẫn có hiệu lực. Xem [ma trận API](../architecture/api-permissions.md) để kiểm tra quyền đã triển khai.

## Quy ước

- `Proposed`: chờ duyệt; `Accepted`: chủ trương đã chốt; `Superseded`: được thay thế bằng ADR mới.
- Accepted không đồng nghĩa đã triển khai, kiểm thử hoặc duyệt mọi thông số kỹ thuật.
- Khi thay đổi quyết định đã chốt, tạo ADR mới có liên kết đến ADR cũ; cập nhật trạng thái cũ và tài liệu liên quan trong cùng PR.
- Chi tiết nghiệp vụ tại [requirements/](../requirements/); thiết kế tại [architecture/](../architecture/); quy trình tại [development/](../development/).
