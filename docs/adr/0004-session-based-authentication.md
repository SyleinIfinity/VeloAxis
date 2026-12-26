# ADR-0004 — Session-based Authentication

**Status:** Proposed

## Context

Một React SPA phục vụ Customer, Staff và Admin. Khách có đăng nhập thường và Google/Facebook. Staff kích hoạt qua [lời mời](../requirements/roles-and-vouchers.md), sau đó dùng tài khoản làm việc. Cần đăng xuất và thu hồi quyền nhất quán.

## Decision

- Đề xuất session opaque phía server, lưu hash token và trạng thái phiên trong PostgreSQL.
- Browser giữ cookie HttpOnly; Secure khi deploy HTTPS, SameSite phù hợp OAuth; CSRF cho mutation.
- FastAPI xác định quyền từ phiên và tài khoản hiện hành; frontend route guard chỉ phục vụ UX.

## Alternatives

- JWT access/refresh token: phù hợp distributed API nhưng tăng xử lý xoay vòng, thu hồi và quản lý token.
- Auth chỉ từ social provider: không đáp ứng đăng nhập username/password và quản lý phiên nội bộ.

## Consequences

- Logout, đình chỉ tài khoản và thay đổi quyền có thể thực thi tập trung.
- Thêm truy vấn phiên, quản lý TTL, CSRF và OAuth state; phải kiểm thử cookie/callback qua proxy.
- Cần nhóm duyệt chiến lược phiên trước khi triển khai auth.

**Thiết kế:** [API Design](../architecture/api-design.md) · [Integration Design](../architecture/integration-design.md).
