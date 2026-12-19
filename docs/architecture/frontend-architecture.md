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
├── public/
├── tests/
├── package.json
├── package-lock.json
├── vite.config.ts
├── nginx.conf.template
└── Dockerfile
```

Cart feature P1, dùng Checkout hiện có. React Router, TanStack Query, React Hook Form/Zod, Tailwind CSS. Chọn design system khi thiết kế UI; chưa chốt màu/brand assets.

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
| /admin | Admin | Dashboard |
| /admin/categories, /admin/brands | Admin | Catalog metadata |
| /admin/products, /admin/products/:id | Admin | Mẫu, SKU, giá, ảnh, tồn, trạng thái |
| /admin/orders, /admin/orders/:id | Admin | Xử lý đơn, payment, email |
| /admin/assistant | Admin | Chatbot quản trị |

User chatbot widget ở Storefront. /cart, /register, /forgot-password và so sánh là P1.

## 3. State và API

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

Mobile/desktop, VND, tiếng Việt, keyboard, focus, label, empty/loading/error rõ. Admin form SKU phân biệt thuộc tính chung/riêng, chỉ bật publish khi đủ dữ liệu (backend xác minh). Checkout không có ô nhập thẻ, chuyển đến Stripe. E2E login 3 phương thức, catalog, checkout, lịch sử, chatbot và quyền; media lỗi vẫn giữ ảnh hiện tại.
