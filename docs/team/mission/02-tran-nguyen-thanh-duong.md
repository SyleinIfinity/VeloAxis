# 02 · Trần Nguyễn Thanh Dương — Design lại Xe đạp, Phụ kiện, Khuyến mãi, Giỏ hàng & Checkout

**Timeline** · Bắt đầu sau **12:00 ngày 24/12/2026** (pull từ nhánh của Võ Hoàng Định) và hoàn thành, push nhánh trước **17:00 ngày 24/12/2026**.

**Nhánh làm việc** · Tạo từ nhánh `feature/03-vo-hoang-dinh-account-modules` của Định sau 12:00: `feature/02-tran-nguyen-thanh-duong-shop-checkout` *(không sửa đè các phần Auth, Profile, Sổ địa chỉ, Đơn hàng của Dũng và Định để tránh conflict)*.

**Mục tiêu** · Thiết kế lại đồng bộ giao diện mua sắm và đặt hàng (**Xe đạp**, **Phụ kiện**, **Khuyến mãi**, **Giỏ hàng** và **Checkout**) giống với bộ ảnh mẫu trong `docs/team/pages/`, chạy và kiểm thử trên local (dùng [Createdb.sql](../../../infrastructure/postgres/Createdb.sql) khi cần đồng bộ dữ liệu) trước khi quyết định triển khai.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/02-tran-nguyen-thanh-duong-rp.md`

## Đọc trước

- [Trần Nguyễn Thanh Dương · 01](../report/01-tran-nguyen-thanh-duong-rp.md) — luồng Checkout, idempotency, quote và trang kết quả thanh toán hiện có.
- [Võ Hoàng Định · 02](../report/02-vo-hoang-dinh-rp.md) và [nhiệm vụ 03](03-vo-hoang-dinh.md) (kèm `03-vo-hoang-dinh-rp.md` khi Định bàn giao lúc 12:00) — tái sử dụng `ProductCard`, query `variant_id`, bộ chọn địa chỉ 2 cấp có tìm kiếm không dấu (`GET /api/v1/locations`) và API sổ địa chỉ (`GET /api/v1/me/addresses`).
- [Huỳnh Minh Dũng · nhiệm vụ 03](03-huynh-minh-dung.md) (kèm `03-huynh-minh-dung-rp.md` lúc 10:00) — header `StorefrontLayout`, phiên đăng nhập `UserMe` và `default_address`.
- **Ảnh giao diện mẫu bắt buộc bám theo:**
  - Danh mục & chi tiết: [02-products-all.png](../pages/02-products-all.png) · [03-products-bikes.png](../pages/03-products-bikes.png) · [04-products-gear.png](../pages/04-products-gear.png) · [05-products-sale.png](../pages/05-products-sale.png) · [06-product-detail-bike.png](../pages/06-product-detail-bike.png) · [07-product-detail-gear.png](../pages/07-product-detail-gear.png)
  - Giỏ hàng & đặt hàng: [16-cart-drawer.png](../pages/16-cart-drawer.png) · [15-checkout.png](../pages/15-checkout.png)

## 1. Design lại trang Xe đạp, Phụ kiện, Khuyến mãi & Chi tiết sản phẩm

Bám sát các mẫu `02`–`07` trong `docs/team/pages/`:

- **Trang danh mục (`CatalogPage`):**
  - Đồng bộ bố cục gọn gàng như ảnh cho cả 4 chế độ xem: **Tất cả sản phẩm**, **Xe đạp**, **Phụ kiện**, **Khuyến mãi**.
  - Bộ lọc gọn trên một thanh (tìm từ khóa, danh mục, khoảng giá, sắp xếp, lọc khuyến mãi / còn hàng), giữ trạng thái bộ lọc trên URL để reload/share không mất.
  - Thẻ sản phẩm đồng nhất hình ảnh 4:3, tên, giá bán/giá gốc/nhãn giảm giá, tình trạng tồn kho và mở đúng biến thể (`variant_id`).
- **Trang chi tiết sản phẩm (`ProductDetailPage`):**
  - Đồng bộ với [06-product-detail-bike.png](../pages/06-product-detail-bike.png) và [07-product-detail-gear.png](../pages/07-product-detail-gear.png): chọn màu, kích cỡ, số lượng, gallery ảnh, bảng thông số kỹ thuật gọn.
  - Bổ sung nút **Thêm vào giỏ** cạnh nút **Mua ngay** (và giữ nút yêu thích nếu Định đã gắn).

## 2. Giỏ hàng (Cart Drawer + Header)

Bám sát mẫu [16-cart-drawer.png](../pages/16-cart-drawer.png):

- Thêm nút **Giỏ hàng** kèm badge tổng số lượng lên header trong `StorefrontLayout` (giữ đồng nhất thanh điều hướng trên mọi trang).
- Ngăn kéo **Giỏ hàng** mở bên phải khi bấm nút Giỏ hàng hoặc sau khi bấm **Thêm vào giỏ**:
  - Liệt kê từng biến thể (ảnh, tên, màu/cỡ, đơn giá, thành tiền), nút tăng/giảm số lượng (chặn vượt tồn kho) và nút xóa món.
  - Hiển thị tạm tính, phí giao hàng và nút **Tiến hành đặt hàng** chuyển sang `/checkout`.
  - Lưu giỏ bền vững trong trình duyệt (localStorage) để reload không mất giỏ.

## 3. Design lại trang Checkout (`/checkout`)

Bám sát mẫu [15-checkout.png](../pages/15-checkout.png):

- **Hỗ trợ cả 2 nguồn đặt mua:**
  - **Mua ngay** (`/checkout?variant_id=...&quantity=...`) — chỉ đặt 1 dòng chọn trực tiếp, không xóa giỏ.
  - **Đặt từ giỏ hàng** (`/checkout`) — đặt nhiều dòng sản phẩm từ giỏ, xóa các dòng đã đặt sau khi tạo đơn thành công.
- **Địa chỉ nhận hàng (tái sử dụng từ phần Định lúc 12:00):**
  - Mặc định hiển thị gọn **1 dòng Địa chỉ mặc định** lấy từ sổ địa chỉ của tài khoản (kèm tên, SĐT, email đã xác minh).
  - Nút **Thay đổi** để chọn địa chỉ khác trong sổ hoặc **Thêm địa chỉ** khi sổ trống (dùng bộ chọn Tỉnh/Thành – Phường/Xã có tìm kiếm không dấu của Định). Hủy nhập giữ nguyên địa chỉ đang chọn; chọn địa chỉ khác chỉ áp dụng cho đơn này.
- **Phương thức thanh toán:**
  - Bổ sung khối chọn **Phương thức thanh toán** với 2 lựa chọn:
    1. **Thẻ qua Stripe** (mặc định).
    2. **Thanh toán khi nhận hàng (COD)** (lựa chọn bổ sung).
- Giữ nguyên cơ chế chống đặt trùng (`Idempotency-Key`), kiểm tra đổi giá/hết hàng và luồng xem kết quả đơn hàng.

## 4. Nghiệm thu & bàn giao lúc 17:00 (24/12)

- Kiểm tra đầy đủ trên local ở `390px` và `1440px` (không tràn ngang, không lỗi console), đối chiếu từng màn hình với `02`–`07`, `15`, `16` trong `docs/team/pages/`:
  - Lọc Xe đạp, Phụ kiện, Khuyến mãi, tìm kiếm, reload giữ query URL.
  - Thêm nhiều SKU vào giỏ → tăng/giảm/xóa → đặt hàng từ giỏ; và thử **Mua ngay** độc lập.
  - Checkout hiện địa chỉ mặc định, đổi/thêm địa chỉ bằng ô tìm kiếm tỉnh/phường không dấu, chuyển qua lại giữa **Stripe** và **COD**.
- Chạy `npm --prefix frontend run lint` và `npm --prefix frontend run build` (hoặc `make check`) đạt toàn bộ; cập nhật E2E liên quan.
- Push nhánh `feature/02-tran-nguyen-thanh-duong-shop-checkout`, nộp báo cáo `docs/team/report/02-tran-nguyen-thanh-duong-rp.md` và mở PR trước **17:00 ngày 24/12/2026**.
