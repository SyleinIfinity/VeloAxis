# ADR-0003 — Shared PostgreSQL and GCS

**Status:** Accepted

## Context

Các thành viên cần phát triển local trên cùng catalog, ảnh và dữ liệu mẫu; dữ liệu riêng lẻ dễ lệch giữa các chức năng.

## Decision

- PostgreSQL dev trên Cloud SQL và GCS dev trên Google Cloud từ bootstrap, dùng chung trong nhóm.
- PostgreSQL là nguồn dữ liệu nghiệp vụ; GCS lưu object ảnh, DB quản lý metadata và liên kết.
- Một lịch sử Alembic; test/CI và demo cách ly khỏi shared dev.

## Alternatives

- DB và ảnh local từng máy: làm việc độc lập nhưng khó đồng bộ dữ liệu.
- Lưu ảnh trực tiếp trong DB: đồng bộ giao dịch dễ hơn nhưng tăng kích thước DB và chi phí phục vụ ảnh.

## Consequences

- Có dữ liệu nhất quán cho tích hợp, nhưng phụ thuộc mạng và có thể xung đột khi sửa schema.
- Cấp quyền riêng, kiểm soát migration, backup trước thay đổi; cấm reset shared DB từ test.
- Bucket dev đã được tạo riêng tư. Thiết kế cấp signed URL và các bước kiểm chứng quyền được mô tả trong [Integration Design](../architecture/integration-design.md#2-gcs).

**Thiết kế:** [Database](../architecture/database-design.md) · [Infrastructure](../architecture/infrastructure-design.md).
