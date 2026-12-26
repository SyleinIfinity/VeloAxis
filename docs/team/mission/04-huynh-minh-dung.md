# 04 · Huỳnh Minh Dũng — Backend API Sản phẩm (CRUD, Trạng thái) & Nối API tới Frontend

**Nhánh làm việc** · Tạo từ `dev` (sau khi PR `04-phan-van-khanh` chuẩn hóa DB merge vào `dev`): `feature/04-huynh-minh-dung-products-api`

**Mục tiêu** · Xây dựng trọn bộ **Backend API cho Sản phẩm, Biến thể (SKU), Danh mục, Thương hiệu và Tồn kho** (đầy đủ tạo, sửa, xuất bản/công khai, ẩn, ngừng bán, quản lý ảnh và điều chỉnh tồn kho) trên FastAPI + PostgreSQL, sau đó **nối hoàn chỉnh API thật tới Frontend** (cả Storefront lẫn màn hình quản trị).

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/04-huynh-minh-dung-rp.md`

## Đọc trước

- [Phan Văn Khánh · nhiệm vụ 04](04-phan-van-khanh.md) và báo cáo `docs/team/report/04-phan-van-khanh-rp.md` — schema chuẩn hóa bảng `categories`, `brands`, `products`, `product_variants`, `product_images`, `inventories` ở revision `0007`.
- [Thiết kế API — mục 3 Catalog](../../architecture/api-design.md#3-catalog) — hợp đồng endpoint Public và Admin, mã lỗi, quy tắc `version` và `list_price`.
- [Thiết kế CSDL — mục 4 Catalog và SKU](../../architecture/database-design.md#4-catalog-và-sku) và [mục 5 Kho và giữ tồn](../../architecture/database-design.md#5-kho-và-giữ-tồn).
- [Thiết kế Storefront](../../design/storefront-design.md#3-catalog-và-lựa-chọn-sản-phẩm) và [Thiết kế Admin](../../design/admin-design.md).
- [Huỳnh Minh Dũng · 03](../report/03-huynh-minh-dung-rp.md) — dependency xác thực session, quyền Admin và quy ước router/schema hiện có.

## 1. Backend API Sản phẩm & Catalog (`backend/app/modules/catalog/`)

Triển khai đầy đủ models, repository, service và router dưới `/api/v1`:

### 1.1. Public API (Đọc cửa hàng, tìm kiếm, lọc và chi tiết SKU)

| Endpoint | Quyền | Yêu cầu cụ thể |
|---|---|---|
| `GET /api/v1/categories` | Public | Trả danh sách/cây danh mục đang hoạt động (`is_active = true`), hỗ trợ lọc theo `kind` (`BIKE`/`ACCESSORY`), kèm ảnh bìa. |
| `GET /api/v1/brands` | Public | Trả danh sách thương hiệu đang hoạt động (`is_active = true`), kèm logo và quốc gia. |
| `GET /api/v1/products` | Public | Lọc theo `q` (tên/SKU, không phân biệt hoa thường), `kind` (`BIKE`/`ACCESSORY`), `category_id`, `brand_id`, `price_min`, `price_max` (theo `list_price`), `in_stock`, `color`, `size`, `has_voucher`, `release_id`, `sort` (`newest`, `price_asc`, `price_desc`, `name_asc`), phân trang `page`, `page_size` (max 100). Chỉ trả sản phẩm `status = ACTIVE` thuộc danh mục đang `is_active = true` và có ít nhất 1 SKU `ACTIVE`. Trả `ProductSummary`: `id`, `slug`, `name`, `kind`, `brand`, `category`, `primary_image`, `price_min`, `price_max`, `in_stock`, `matched_variant_ids`, `has_voucher`. |
| `GET /api/v1/products/{slug}` | Public | Trả `ProductDetail` đầy đủ: mô tả, `specs`, `warranty_months`, danh sách `images` và danh sách `variants` (`ACTIVE`, gồm `id`, `sku`, `color`, `size`, `option_values`, `specs`, `list_price`, `in_stock`). Sản phẩm `DRAFT`/`HIDDEN`/`DISCONTINUED` hoặc không tồn tại trả `404`. **Không lộ** số tồn kho nội bộ (`on_hand`/`reserved`) hay SKU bị ẩn. |
| `GET /api/v1/variants` | Public | Nhận tham số lặp `variant_id` (phục vụ giỏ hàng, yêu thích, mua lại). Chỉ trả các SKU đang công khai kèm thông tin sản phẩm, ảnh, `list_price` và `in_stock`. |

### 1.2. Admin API (Tạo, sửa, công khai, ẩn, ngừng bán, ảnh & tồn kho)

Mọi endpoint dưới `/api/v1/admin/*` yêu cầu phiên **Admin** hợp lệ (`401` nếu chưa đăng nhập, `403` nếu không phải Admin) và kiểm tra CSRF/Origin cho thao tác ghi:

| Endpoint | Yêu cầu & ràng buộc nghiệp vụ |
|---|---|
| `GET /api/v1/admin/categories`, `POST /api/v1/admin/categories`, `PATCH /api/v1/admin/categories/{id}` | Liệt kê (cả ẩn/hiện), tạo mới (`201`), cập nhật tên/slug/parent/cover/sort_order/`is_active` kèm `version`. Chặn trùng slug (`409`), chặn vòng lặp cây danh mục cha-con, chặn đổi `parent_id` khác `kind`. |
| `GET /api/v1/admin/brands`, `POST /api/v1/admin/brands`, `PATCH /api/v1/admin/brands/{id}` | Liệt kê, tạo mới (`201`), cập nhật tên/slug/country/logo/`is_active` kèm `version`. Chặn trùng tên/slug (`409`). |
| `GET /api/v1/admin/products` | Liệt kê quản trị có lọc `q` (tên/SKU), `kind`, `status` (`DRAFT`/`ACTIVE`/`HIDDEN`/`DISCONTINUED`), `category_id`, `brand_id`, phân trang. Trả đủ `status`, `version`, tổng số SKU và tổng tồn `on_hand`/`reserved`/`available`. |
| `POST /api/v1/admin/products` | Tạo sản phẩm mới ở trạng thái nháp (`DRAFT`), trả `201` kèm `id` và `version`. Kiểm tra `slug` duy nhất, `kind` khớp `category` nếu có. |
| `GET /api/v1/admin/products/{id}` & `PATCH /api/v1/admin/products/{id}` | Xem chi tiết quản trị (gồm mọi SKU kể cả ẩn, tồn kho chi tiết, `version`) và sửa thông tin chung, `specs`, `warranty_months`, `category_id`, `brand_id`. Bắt buộc kiểm tra `version` (lệch trả `409 VERSION_CONFLICT`). |
| `POST /api/v1/admin/products/{id}/publish` | **Công khai** sản phẩm (`status → ACTIVE`), yêu cầu `version`. Bắt buộc kiểm tra: sản phẩm đã gắn `category` khớp `kind` và có ít nhất **1 SKU `ACTIVE`** với `list_price > 0`; thiếu điều kiện trả `422` kèm chi tiết lỗi. |
| `POST /api/v1/admin/products/{id}/hide` | **Ẩn** sản phẩm (`status → HIDDEN`), yêu cầu `version`. Sản phẩm lập tức biến mất khỏi Public API nhưng giữ nguyên ID và lịch sử đơn hàng. |
| `POST /api/v1/admin/products/{id}/discontinue` | **Ngừng bán** sản phẩm (`status → DISCONTINUED`), yêu cầu `version`. Không cho xóa cứng sản phẩm/SKU đã từng phát sinh đơn hàng. |
| `POST /api/v1/admin/products/{id}/variants` & `PATCH /api/v1/admin/variants/{id}` | Thêm SKU (`201`, tự khởi tạo dòng `inventories` tồn 0) và sửa `list_price` (nguyên dương VND, từ chối giảm giá trực tiếp), `color`, `size`, `option_values`, `specs`, `status` (`ACTIVE`/`HIDDEN`/`DISCONTINUED`) kèm `version`. Chặn trùng `sku` hoặc trùng tổ hợp `(product, option_key)` (`409`). Đồng bộ cột `price`/`original` = `list_price` để giữ tương thích với các module hiện hành. |
| `PUT /api/v1/admin/products/{id}/images` | Cập nhật nguyên tử danh sách ảnh (`asset_ids`, `variant_id?`, `sort_order`, `is_primary`, `alt_text`), đảm bảo tối đa 1 ảnh `is_primary` mỗi sản phẩm. |
| `POST /api/v1/admin/variants/{id}/stock-adjustments` | Điều chỉnh tồn kho (`delta_on_hand`, `reason`, `idempotency_key`). Kiểm tra chống lặp theo `idempotency_key`, không cho tồn thực giảm dưới lượng đang giữ (`on_hand + delta >= reserved`), ghi append-only vào `stock_movements`. |

- Xuất lại OpenAPI (`make contracts`) và sinh generated TypeScript client cho Frontend.

## 2. Nối API Sản phẩm tới Frontend

1. **Storefront (Khách hàng):**
   - Nối **Trang chủ** (`HomePage`), trang **Xe đạp** (`kind=BIKE`), trang **Phụ kiện** (`kind=ACCESSORY`), trang **Tìm kiếm / Catalog** (`/products`) và **Chi tiết sản phẩm** (`/products/:slug`) vào API `/api/v1/categories`, `/api/v1/brands`, `/api/v1/products`, `/api/v1/products/{slug}` thay cho dữ liệu mẫu tĩnh.
   - Đảm bảo trang **Xe đạp** chỉ hiển thị `BIKE`, trang **Phụ kiện** chỉ hiển thị `ACCESSORY` (không trộn lẫn).
   - Đồng bộ bộ lọc (từ khóa, danh mục, hãng, khoảng giá niêm yết, còn hàng, sắp xếp, phân trang) với URL query string.
   - Chọn biến thể (màu/size) trên trang chi tiết cập nhật đúng ảnh, `list_price`, trạng thái còn/hết hàng và `variant_id` trên URL; nối giỏ hàng/yêu thích đọc thông tin SKU thực từ `GET /api/v1/variants`.
2. **Khu vực Quản trị Sản phẩm (`/admin/products`, `/admin/categories`, `/admin/brands`):**
   - Nối toàn bộ thao tác danh sách, tạo mới, sửa thông tin/SKU, **Công khai (Publish)**, **Ẩn (Hide)**, **Ngừng bán (Discontinue)** và **Điều chỉnh tồn kho** vào `/api/v1/admin/*`.
   - Hiển thị đầy đủ trạng thái tải (loading), rỗng (empty), thông báo lỗi rõ ràng (bao gồm `409 VERSION_CONFLICT` hoặc lỗi thiếu SKU khi công khai) và nút thử lại.
   - Tuyệt đối **không rơi về dữ liệu mẫu** khi API lỗi; lưu xong tải lại trang hoặc đăng nhập ở phiên khác phải giữ đúng dữ liệu từ PostgreSQL.

## Nghiệm thu và báo cáo

- Viết test backend phủ đủ vòng đời 1 xe đạp nhiều SKU và 1 phụ kiện: tạo nháp (`DRAFT`) → thêm SKU → chỉnh tồn → công khai (`ACTIVE`, thấy ở Public API) → ẩn (`HIDDEN`, biến mất ở Public API) → ngừng bán (`DISCONTINUED`).
- Kiểm tra đủ lỗi nghiệp vụ: thiếu phiên (`401`), không phải Admin (`403`), trùng slug/SKU (`409`), xung đột `version` (`409`), công khai khi chưa có SKU `ACTIVE` (`422`), giảm tồn dưới lượng đang giữ (`409`/`422`), chặn xóa cứng SKU đã tham chiếu đơn.
- Chạy `pytest`, `make contracts`, `npm run lint`, `npm run typecheck`, `npm run build`.
- Kiểm tra UI Storefront và Admin trên 3 kích thước `390px`, `768px`, `1440px`.
- Nộp báo cáo tại `docs/team/report/04-huynh-minh-dung-rp.md` theo [mẫu chung](../report/README.md), kèm danh sách endpoint đã nối, ví dụ ID/slug và bằng chứng kiểm thử trong PR vào `dev`.
