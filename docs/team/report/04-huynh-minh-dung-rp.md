# 04 · Huỳnh Minh Dũng — API sản phẩm và kết nối Catalog

[Nhiệm vụ](../mission/04-huynh-minh-dung.md) · Nhánh `feature/04-huynh-minh-dung-products-api`

## Đã làm

- Public API dưới `/api/v1` gồm `GET /categories`, `/brands`, `/products`, `/products/{slug}` và `/variants`. Storefront dùng giá niêm yết, lọc theo SKU phù hợp và hiển thị còn/hết hàng. Giỏ hàng, yêu thích và mua lại tra lại SKU trước khi hiển thị.
- Admin API dưới `/api/v1/admin` gồm danh sách, tạo và sửa danh mục, thương hiệu, sản phẩm và SKU. Dùng `/products/{id}/{publish,hide,discontinue}` để đổi trạng thái, `PUT /products/{id}/images` để gắn asset đã có và `POST /variants/{id}/stock-adjustments` để chỉnh tồn. Thao tác ghi kiểm tra quyền, CSRF và phiên bản theo từng endpoint.
- Storefront và Admin Catalog mặc định dùng API. Đã sinh OpenAPI và kiểu TypeScript. Bộ test preview chọn fixture qua `VITE_CATALOG_MODE=fixture`.

## Chạy và xem

- Dùng DB PostgreSQL local có schema `0007`, chạy backend và frontend theo [Local Setup](../../development/local-setup.md). Đăng nhập Admin rồi mở `/admin/products`, `/admin/categories` và `/admin/brands`.
- Tạo nháp với danh mục phù hợp, thêm SKU, nhập tồn rồi công khai. Kiểm tra từ phiên khách tại `/products?kind=BIKE`. Ví dụ slug E2E gồm `catalog-live-390`, `catalog-live-768` và `catalog-live-1440`.

## Kiểm tra

- Alembic đạt `0007 (head)` trên PostgreSQL test cô lập. Pytest đạt 60/60, gồm vòng đời xe nhiều SKU, phụ kiện, quyền Admin, xung đột phiên bản, ghi tồn lặp đồng thời, lượng giữ từ đơn cũ và thay ảnh nguyên tử.
- Playwright với API thật đạt 5/5 và bộ Catalog preview đạt 79/79. Ba ca Catalog xác nhận Admin công khai, khách thấy sản phẩm và sản phẩm biến mất khi Admin ẩn ở 390, 768 và 1440 px. Ảnh test nằm ngoài repo trong thư mục kết quả Playwright.
- Ruff, ESLint, TypeScript và Vite build đều đạt. OpenAPI và kiểu TypeScript được tạo lại bằng hai lệnh trong target `make contracts` trên máy Windows.

## Phối hợp tiếp

- Bộ lọc `has_voucher` và `release_id` chờ service voucher của Võ Hoàng Định. Trong lúc chờ, danh sách công khai không suy ra ưu đãi từ giá cũ.
- Revision `0007` bắt buộc có danh mục khi tạo nháp và chưa có `request_key` ở `stock_movements`. API chống ghi tồn lặp bằng bản ghi audit cùng giao dịch và khóa dòng kho.
- Cần kiểm chứng URL ký ảnh với bucket và danh tính GCS được cấp quyền. Admin hiện gắn ảnh theo ID asset đã có. Checkout trực tiếp phụ thuộc phần API đơn hàng.
