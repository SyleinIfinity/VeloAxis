# ADR-0002 — Google Cloud Deployment

**Status:** Accepted

## Context

VeloAxis cần API ổn định, frontend triển khai từ repository và tích hợp serverless; nhóm đã có VPS chạy Minecraft.

## Decision

- FastAPI trên Compute Engine bằng systemd và Nginx; React trên Cloud Run qua repository.
- Worker chạy độc lập với web process trên VPS; Cloud Run functions và AI có vòng đời triển khai riêng.
- Quản lý hạ tầng bằng Terraform; CI theo phạm vi, release độc lập.

## Alternatives

- Toàn bộ trên VPS: đơn giản mạng nội bộ nhưng khó cách ly tài nguyên và release.
- Toàn bộ trên Cloud Run: giảm quản trị VM nhưng cần thiết kế lại cách chạy worker và kết nối DB.

## Consequences

- Tận dụng hạ tầng hiện có nếu đủ tài nguyên; không ảnh hưởng Minecraft hoặc mở trực tiếp cổng Uvicorn/DB.
- Phương án mạng đề xuất: frontend proxy /api/v1 tới API private qua VPC/TLS; cần kiểm chứng kết nối và bảo vệ internal API.
- Vị trí DB, năng lực VPS và chi phí phải xác nhận trước provision; chưa chốt cấu hình máy ảo.

**Thiết kế:** [Infrastructure Design](../architecture/infrastructure-design.md).
