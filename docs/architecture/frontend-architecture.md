# Kiến trúc frontend VeloAxis

Theo [ADR-0008](../adr/0008-storefront-and-backoffice.md) và [module-boundaries.md](module-boundaries.md), frontend gồm hai ứng dụng React/Vite độc lập trong cùng `npm workspaces`, dùng chung một FastAPI và một PostgreSQL. Mỗi app sở hữu router, cache TanStack Query, cấu hình, CSS riêng, Dockerfile và Nginx.

CSS theo vai trò nằm ở `layouts/admin/admin.css` và `layouts/staff/staff.css`. Khối xác thực nội bộ dùng `AuthCard` và `layouts/office-auth.css`. `CardLayout` nhận nội dung và lớp CSS từ nơi sử dụng. Các tab Staff dùng chung `StaffPanel` để xử lý tải, lỗi và dữ liệu rỗng, gọi API qua `features/staff/api.ts`. Không nhập CSS Admin từ trang Staff hay Storefront.

## 1. Cấu trúc

```text
frontend/
├── apps/
│   ├── storefront/              # Khách vãng lai và Customer
│   │   └── src/
│   │       ├── app/             # App.tsx (Storefront router & providers)
│   │       ├── layouts/         # StorefrontLayout, AuthLayout, AccountLayout
│   │       ├── pages/           # storefront/, auth/, account/, checkout/
│   │       ├── features/        # auth/, account/, catalog/, cart/, checkout/, orders/, vouchers/, chatbot/
│   │       ├── shared/          # ui/ (icons, ProductCard, States)
│   │       ├── assets/
│   │       └── styles/
│   │
│   └── backoffice/              # Staff và Admin
│       └── src/
│           ├── app/             # App.tsx, AdminRoutes.tsx (lazy), config.ts
│           ├── layouts/         # OfficeAuthLayout, office-auth.css, admin/, staff/
│           ├── pages/
│           │   ├── auth/        # InternalAuthPages, StaffActivatePage
│           │   ├── staff/       # StaffPortalPage, OrdersPanel, InventoryPanel, VouchersPanel
│           │   └── admin/       # DashboardPage, OrdersPage, VouchersPage, StaffPage, AssistantPage, CatalogProducts, CatalogTaxonomy, AdminNotFound
│           ├── features/        # auth/, staff/, admin/catalog/, admin/components/
│           ├── shared/          # components/CardLayout.tsx
│           └── styles/          # backoffice.css
│
├── packages/
│   ├── api-client/              # openapi-fetch và kiểu sinh từ OpenAPI
│   ├── config/                  # TypeScript, Vite và proxy local
│   ├── design-tokens/           # Font, màu, kiểu form chung
│   ├── domain/                  # Kiểu và hàm catalog, đơn hàng, dữ liệu preview
│   ├── ui/                      # Trường nhập, mật khẩu, ảnh, trạng thái tải/lỗi
│   └── utils/                   # Định dạng VND
├── public/                      # Logo, font và tài nguyên tĩnh
├── package.json
└── package-lock.json
```

### Cấu trúc chuẩn một Feature (ví dụ `storefront/src/features/orders/`)

```text
features/orders/
├── api/                         # repository.ts, accountApi.ts, localRepository.ts, queries.ts
├── components/                  # OrderActions.tsx, OrderInfo.tsx, Reorder.tsx, orders.css
├── hooks/                       # useOrders.ts
└── index.ts                     # Barrel export của feature
```

### Quy tắc phân chia

| Thành phần | Quy định |
|---|---|
| `pages/` | Mỗi màn hình một entry, ghép các component và feature |
| `features/` | Đóng gói nghiệp vụ cụ thể (`api/`, `components/`, `hooks/`, `index.ts`) |
| `components/` | Tập trung hiển thị và tương tác |
| `hooks/` | Quản lý trạng thái và điều phối query/mutation |
| `api/` | Gọi backend qua `@veloaxis/api-client` |
| `shared/` | Dùng chung trong nội bộ một ứng dụng |
| `packages/` | Dùng chung giữa Storefront và Backoffice; không import chéo giữa `apps/` |
| `design-tokens/` | Màu sắc, typography, spacing, form tokens dùng chung |

Cài dependency một lần tại `frontend/`. Import phần dùng chung qua `@veloaxis/*`. Không chứa dữ liệu mẫu mock trong đường chạy thật của Backoffice; các trang Admin gọi trực tiếp API và hiển thị `Loading` / `ErrorState` rõ ràng thay vì trả mảng rỗng.

## 2. Route map

| Ứng dụng | Đường dẫn | Quyền và chức năng |
|---|---|---|
| Storefront | `/`, `/products`, `/products/:slug` | Xem, lọc, tìm kiếm, chọn biến thể, giỏ hàng và tư vấn |
| Storefront | `/promotions`, `/khuyen-mai` | Xem đợt công khai, đăng nhập để thu thập |
| Storefront | `/login`, `/register`, `/forgot-password`, `/reset-password` | Xác thực khách, Google/Facebook khi cấu hình |
| Storefront | `/account`, `/account/address`, `/account/favorites`, `/account/vouchers` | Hồ sơ, địa chỉ, yêu thích, ví voucher cá nhân |
| Storefront | `/account/orders`, `/account/orders/:id`, `/account/orders/:id/tracking` | Đơn của khách, chi tiết, theo dõi, hủy và thanh toán lại khi đủ điều kiện |
| Storefront | `/checkout`, `/checkout/result/:id` | Địa chỉ, voucher, xác nhận giá và trạng thái đơn sau Stripe |
| Backoffice | `/`, `/login` | Chưa có phiên vào đăng nhập nội bộ. Staff vào `/staff`, Admin vào `/admin` |
| Backoffice | `/staff/activate`, `/forgot-password`, `/reset-password` | Kích hoạt theo lời mời, khôi phục nội bộ. Không có đăng ký tự do hay social |
| Backoffice | `/staff` | Staff hoặc Admin xem đơn được phân công, tra tồn và báo chênh lệch, vận hành đợt voucher. Riêng Staff có tab Kiểm kê kho để gửi và xem phiếu của mình |
| Backoffice | `/admin`, `/admin/categories`, `/admin/brands` | Admin xem tổng quan và nhật ký, quản lý danh mục, thương hiệu |
| Backoffice | `/admin/products`, `/admin/products/new`, `/admin/products/:id` | Admin tạo và sửa sản phẩm, SKU, ảnh và kho |
| Backoffice | `/admin/stocktakes` | Admin tìm theo mã hoặc trạng thái, duyệt trọn phiếu hoặc từ chối kèm lý do. Dùng chung component trong `features/inventory` và CSS riêng của mỗi vai trò tại `layouts/{admin,staff}/stocktakes.css`. |
| Backoffice | `/admin/orders`, `/admin/vouchers`, `/admin/staff`, `/admin/assistant` | Admin quản lý đơn, chương trình và đợt phát hành, nhân sự, yêu cầu xử lý và trợ lý nội bộ |

Backoffice nhận thêm các đường dẫn cũ `/internal/login`, `/internal/forgot-password`, `/internal/reset-password` trên chính host nội bộ. Trang nhận token xóa tham số khỏi URL sau khi đọc. Storefront không chuyển tiếp token sang host khác. Xem thêm [thiết kế Admin](../design/admin-design.md).

## 3. State và API

| Phạm vi | Storefront | Backoffice |
|---|---|---|
| Danh tính | `AuthProvider`, mã KH | `InternalAuthProvider`, mã NV hoặc QT |
| Cookie HttpOnly | `veloaxis_session` | `veloaxis_internal_session` |
| Kiểm tra phiên | `GET /api/v1/me` | `GET /api/v1/internal/me` |
| API qua proxy | Public và Customer | `internal`, `staff`, `operations`, `admin` dưới `/api/v1/` |
| Email | `PUBLIC_WEB_URL` | `BACKOFFICE_URL` |

- Hai app dùng đường dẫn tương đối `/api/v1` với proxy Vite hoặc Nginx. Cả hai được dùng `/api/v1/media` theo quyền. Chặn `/internal/v1/*` dành cho dịch vụ. FastAPI tách CORS theo nhóm route, kiểm tra phiên và quyền ở server.
- Trình duyệt dùng chung cookie giữa các cổng trên cùng host. Proxy Vite lọc cookie phiên mặc định của app còn lại. Môi trường triển khai dùng hai host riêng, không đặt Domain chung. Đăng xuất chỉ xóa phiên và cache của app tương ứng.
- Client dùng `packages/api-client/generated/schema.ts` do `make contracts` sinh ra. Không lưu secret hoặc token đăng nhập vào `localStorage`.
- Checkout gửi `Idempotency-Key` cho cả tạo đơn (`POST /api/v1/orders`) và khởi tạo phiên thanh toán (`POST /api/v1/orders/{order_id}/checkout`), đồng thời xác minh origin `https://checkout.stripe.com` trước khi chuyển hướng.
- Backoffice tách route quản trị qua lazy import (`AdminRoutes.tsx`). Staff mở trang Admin sẽ thấy thông báo thiếu quyền. Phiên nội bộ không cấp quyền mua hàng dù trùng email với khách.

## 4. Kiểm thử

Theo [Local Setup](../development/local-setup.md), chạy `make test-web-split` để kiểm tra router, liên kết email, phân quyền giao diện và proxy bằng trình duyệt. Chạy `make build-storefront` và `make build-backoffice` để kiểm tra build độc lập từng ứng dụng, cùng các bộ Playwright E2E (`playwright.config.ts`, `playwright.account-live.config.ts`, `playwright.vouchers.config.ts`).
