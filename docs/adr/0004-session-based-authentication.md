# ADR-0004 — Session-based Authentication

**Status:** Accepted · 27/12/2026

## Context

Storefront phục vụ khách hàng và Backoffice phục vụ Staff, Admin theo [ADR-0008](0008-storefront-and-backoffice.md). [ERD v7](../architecture/erd-v7/ERD-v7.md) tách hoàn toàn hai nhóm tài khoản (`customers` và `internal_accounts`) cùng bảng phiên và xác thực tương ứng (`customer_sessions`/`customer_challenges` và `internal_sessions`/`internal_challenges`). Khách có đăng nhập thường và Google/Facebook; Staff kích hoạt qua [lời mời](../requirements/roles-and-vouchers.md). Cần đăng xuất, thu hồi phiên và kiểm soát quyền nhất quán từ phía máy chủ.

## Decision

- Sử dụng session opaque phía server, lưu hash token (SHA-256) và trạng thái phiên (`expires_at`, `revoked_at`, `last_used_at`) trong PostgreSQL.
- Tách hai cookie HttpOnly độc lập theo hai ứng dụng web: `veloaxis_session` cho Storefront (Customer) và `veloaxis_internal_session` cho Backoffice (Staff/Admin); `Secure` trên HTTPS, `SameSite=lax`, kết hợp kiểm tra Origin + header `X-Requested-With: VeloAxis` cho mutation.
- FastAPI xác định danh tính và quyền từ phiên hiện hành qua dependency (`require_customer`, `require_staff_or_admin`, `require_admin`); phiên nội bộ không thể gọi API mua hàng/voucher khách hàng và ngược lại. Frontend route guard chỉ phục vụ UX.
- Cấm lưu token phiên hoặc bí mật xác thực trong `localStorage` (kiểm tra tự động bằng ESLint và `test_architecture_rules.py`).

## Alternatives

- JWT access/refresh token: phù hợp distributed API nhưng tăng độ phức tạp thu hồi tức thì khi đình chỉ Staff hoặc đổi mật khẩu.
- Auth chỉ từ social provider: không đáp ứng đăng nhập username/password và luồng tài khoản nội bộ không dùng Social Login.

## Consequences

- Logout, đổi mật khẩu, đình chỉ/thu hồi tài khoản Staff và quản lý nhiều phiên được thực thi tập trung ngay lập tức.
- Cần truy vấn phiên theo từng request, kiểm soát cookie qua proxy Vite/Nginx và tách origin Storefront/Backoffice theo [ADR-0008](0008-storefront-and-backoffice.md).

**Thiết kế:** [API Design](../architecture/api-design.md) · [API Permissions](../architecture/api-permissions.md) · [Integration Design](../architecture/integration-design.md).
