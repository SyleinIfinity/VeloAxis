# Frontend Architecture

Một React SPA (TypeScript/Vite) cho Storefront và Admin. Tách layout, feature và quyền; Backend mới là nơi quyết định quyền.

## 1. Cấu trúc

```text
frontend/
├── src/
│   ├── app/          # router, providers, config
│   ├── layouts/      # storefront, admin, auth
│   ├── pages/
│   │   ├── storefront/
│   │   ├── auth/
│   │   ├── account/
│   │   ├── checkout/
│   │   └── admin/
│   ├── features/
│   │   ├── auth/
│   │   ├── account/
│   │   ├── catalog/
│   │   ├── product-management/
│   │   ├── inventory/
│   │   ├── media/
│   │   ├── checkout/
│   │   ├── orders/
│   │   ├── reporting/
│   │   └── chatbot/{shared,user,admin}/
│   ├── shared/      # api/generated, UI, hooks, utilities
│   └── main.tsx
├── public/          # media/brand, fonts, storefront, catalog
├── tests/
├── package.json
├── package-lock.json
├── vite.config.ts
├── nginx.conf.template
└── Dockerfile
```

Cart feature P1, dùng Checkout hiện có. React Router, TanStack Query, React Hook Form/Zod, Tailwind CSS. Tham chiếu [Design System đề xuất](../design/design-system.md) cho cả hai layout.

`StorefrontLayout` dùng chung `StoreLogo` cho đầu và cuối trang. [Logo VeloAxis](../design/design-system.md#logo-veloaxis) và favicon là tài nguyên tĩnh của frontend, tách khỏi ảnh sản phẩm và logo hãng do Admin quản lý trên GCS.

## 2. Route map

| Route | Quyền | Chức năng |
|---|---|---|
| /, /products | Public | Trang chủ/catalog, lọc/sắp xếp |
| /products/:slug | Public | Gallery, thông số, SKU, giá, mua ngay |
| /login | Public | Thường, Google, Facebook |
| /account | Customer | Hồ sơ/avatar/email |
| /account/orders, /account/orders/:id | Customer | Theo dõi, retry/hủy nếu hợp lệ |
| /checkout | Customer | Mặt hàng, địa chỉ, xác nhận giá |
| /checkout/result/:id | Customer | Đọc trạng thái đơn sau Stripe |
| /admin | Admin | Tổng quan theo kỳ, đơn gần đây và tồn hiện tại |
| /admin/categories, /admin/brands | Admin | Danh sách và form thêm/sửa trong ngăn bên |
| /admin/products | Admin | Danh sách mẫu, tìm SKU, chỉnh giá nhanh |
| /admin/products/new, /admin/products/:id | Admin | Dùng chung ProductEditor để tạo nháp, sửa và xuất bản |
| /admin/orders, /admin/orders/:id | Admin | Lọc đơn, tiến trình, thanh toán và email |
| /admin/assistant | Admin | Trợ lý chỉ đọc, dùng số liệu cùng Dashboard |

Các route `/admin` dùng AdminLayout riêng và đăng nhập chung qua `/login`. Tách đường dẫn tạo mới khỏi ID sản phẩm. Kho nằm trong ProductEditor, thanh toán và email nằm trong chi tiết đơn. Xem [đặc tả Admin](../design/admin-design.md).

User chatbot widget ở Storefront. /cart, /register, /forgot-password và so sánh là P1.

## 3. State và API

- Bản Admin local dùng chung dữ liệu mẫu giữa danh sách, chi tiết, Dashboard và trợ lý trong phiên. Giữ bộ lọc khi quay lại, cập nhật các màn liên quan sau thao tác. Tách dữ liệu mẫu khỏi nguồn dữ liệu tích hợp.
- Server state: TanStack Query, cache theo filter và user/scope; invalidate sau save giá/tồn/ảnh/đơn; clear private cache khi logout/chuyển user.
- URL query: category, brand, q, price_min/max, sale_only, in_stock, page, sort. Các điều kiện áp dụng cùng SKU.
- Form/local state: React Hook Form + Zod; validation UX không thay validation Backend.
- Session: HttpOnly cookie, GET /api/v1/me xác định role; CSRF token cho thao tác thay đổi. Không lưu access token/secret vào localStorage. Route guard chỉ UX.
- OpenAPI generated client; cùng origin /api/v1; Vite proxy local, Nginx proxy demo.
- Checkout gửi SKU/quantity + giá khách vừa xác nhận; server chốt tiền; idempotency key giữ ổn định cho một lần xác nhận. Khi 409 giá/tồn đổi, refresh quote và yêu cầu xác nhận lại.
- Sau Stripe result, poll đơn với giới hạn/backoff; trạng thái không rõ hiển thị chờ đối soát, không suy đã thu từ URL.
- Ảnh: URL có hạn từ backend; refresh khi hết hạn, placeholder lỗi; không lưu signed URL như object ID.
- Chat: tách cache/hội thoại user/admin, hủy request UI khi rời trang, không retry gửi vô hạn; thẻ sản phẩm/bảng số liệu lấy DTO đã xác minh.

## 4. UX và kiểm thử

Mobile/desktop, VND, tiếng Việt, keyboard, focus, label, empty/loading/error rõ. Form Admin cho lưu nháp, chỉ rõ trường thiếu theo tab và chặn xuất bản khi chưa hợp lệ. Xem [ca thử UI local](../design/admin-design.md#6-phạm-vi-demo-và-nghiệm-thu). Checkout không có ô nhập thẻ, chuyển đến Stripe. E2E login 3 phương thức, catalog, checkout, lịch sử, chatbot và quyền; media lỗi vẫn giữ ảnh hiện tại.
