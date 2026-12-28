# ADR-0008 — Tách Storefront và Backoffice

**Status:** Accepted · 27/12/2026

## Bối cảnh

[ERD v7](../architecture/erd-v7/ERD-v7.md) tách tài khoản và phiên khách hàng (`customers` / `customer_sessions`) khỏi nhân sự nội bộ (`internal_accounts` / `internal_sessions`). Một người có thể dùng cùng email cho hai mục đích. Website bán hàng cần phát hành độc lập với công cụ vận hành và không tải mã quản trị.

## Quyết định

- Giữ monorepo, FastAPI và PostgreSQL theo [ADR-0001](0001-monorepo-and-modular-monolith.md). Giữ vai trò và nghiệp vụ theo [ADR-0007](0007-staff-and-vouchers.md). ADR này thay phần quy định một SPA của hai quyết định đó.
- Dùng `npm workspaces` tại `frontend/`. Storefront phục vụ khách. Backoffice phục vụ Staff và Admin, dùng chung xác thực nội bộ và phân quyền theo nghiệp vụ. Hai ứng dụng build riêng, dùng chung `frontend/packages/` (chặn import chéo bằng ESLint và `test_architecture_rules.py`) và một hợp đồng OpenAPI.
- Dùng hai origin. Cookie phiên chỉ thuộc host phát hành. FastAPI kiểm tra danh tính và quyền trên từng thao tác. Chỉ cho phép OAuth và mua hàng bằng tài khoản khách.
- Giữ service `veloaxis-web` cho Storefront. Chuẩn bị cấu hình riêng cho `veloaxis-backoffice`. Triển khai thật và cấu hình truy cập Cloud Run là bước độc lập sau khi duyệt.

## Hệ quả

Cần kiểm thử hai router, giới hạn proxy, đường dẫn trong email và hai phiên hoạt động đồng thời. Thay đổi package chung cần build cả hai ứng dụng. Cách tách này không yêu cầu thay đổi bảng, thêm backend hay đồng bộ dữ liệu giữa hai DB. Xem [kiến trúc frontend](../architecture/frontend-architecture.md) và [hướng dẫn triển khai](../development/deployment-guide.md).
