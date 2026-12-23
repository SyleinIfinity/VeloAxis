# 03 · Võ Hoàng Định — Hoàn thiện trang Tài khoản & Backend (Sổ địa chỉ, Đơn hàng, Yêu thích)

**Timeline** · Bắt đầu sau **10:00 ngày 24/12/2026** (pull từ nhánh của Dũng) và hoàn thành, push nhánh trước **12:00 ngày 24/12/2026**.

**Nhánh làm việc** · Tạo từ nhánh `feature/03-huynh-minh-dung-auth-profile` của Dũng sau 10:00: `feature/03-vo-hoang-dinh-account-modules` *(không sửa đè logic auth/profile của Dũng để tránh conflict)*.

**Mục tiêu** · Hoàn thiện toàn bộ các trang còn lại trong khu vực `/account` (**Sổ địa chỉ**, **Đơn hàng của tôi**, **Chi tiết & Theo dõi đơn hàng**, **Sản phẩm yêu thích**) đồng bộ giao diện với bản mẫu và viết Backend API thật tương ứng cho môi trường deploy (`https://veloaxis.liems.io.vn/` và `https://veloaxis-api.liems.io.vn`).

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/03-vo-hoang-dinh-rp.md`

## Đọc trước

- [Huỳnh Minh Dũng · nhiệm vụ 03](03-huynh-minh-dung.md) và báo cáo `docs/team/report/03-huynh-minh-dung-rp.md` (nộp lúc 10:00) — tái sử dụng dependency `get_current_user`, schema `UserMe` (trường `default_address`), `AccountLayout` và generated API client.
- [Võ Hoàng Định · 02](../report/02-vo-hoang-dinh-rp.md) — catalog, `ProductCard` và query `variant_id`.
- [Nguyễn Lương Bin · 01](../report/01-nguyen-luong-bin-rp.md) — cấu trúc `OrdersPage`, `OrderDetailPage`, `Reorder` hiện có.
- [Trần Nguyễn Thanh Dương · 01](../report/01-tran-nguyen-thanh-duong-rp.md) — `OrderRepository` và `CheckoutResultPage`.
- Khởi tạo PostgreSQL local bằng [Createdb.sql](../../../infrastructure/postgres/Createdb.sql) để đồng nhất schema với `veloaxis_lab` trên Cloud SQL (chạy & kiểm thử local trước khi quyết định triển khai).
- **Ảnh giao diện mẫu bắt buộc bám theo:** [12-account-address.png](../pages/12-account-address.png) · [13-account-orders.png](../pages/13-account-orders.png) · [14-account-favorites.png](../pages/14-account-favorites.png) · [17-order-detail.png](../pages/17-order-detail.png) · [18-order-tracking.png](../pages/18-order-tracking.png).

## 1. Sổ địa chỉ (`/account/address`) — Backend + Frontend

### Backend (`backend/app/modules/users/` & `backend/app/integrations/`)

| Endpoint | Yêu cầu cụ thể |
|---|---|
| `GET /api/v1/locations` | Tải và cache danh mục hành chính Việt Nam 2 cấp (Tỉnh/Thành phố – Phường/Xã từ `PROVINCES_API_URL`, giữ mã dạng chuỗi có số `0` đầu). |
| `GET /api/v1/me/addresses` | Trả danh sách địa chỉ của đúng `user_id` hiện tại (địa chỉ mặc định xếp đầu). |
| `POST /api/v1/me/addresses` | Kiểm tra hợp lệ `address_line`, `province_code`, `ward_code` đối chiếu danh mục 2 cấp trước khi ghi bảng `user_addresses`. Địa chỉ đầu tiên tự đặt mặc định. |
| `PUT /api/v1/me/addresses/{id}` & `DELETE /api/v1/me/addresses/{id}` | Giới hạn đúng chủ phiên (`403`/`404` nếu khác chủ). Nếu xóa địa chỉ mặc định thì tự chuyển mặc định sang địa chỉ gần nhất còn lại. |
| `PUT /api/v1/me/addresses/{id}/default` | Đặt địa chỉ làm mặc định; bảo đảm tối đa 1 địa chỉ mặc định mỗi tài khoản (khóa theo user / partial unique index). |

- Nối `default_address` vào `GET /api/v1/me` (từ phần Dũng bàn giao) để trang Hồ sơ `/account` hiển thị đúng dòng địa chỉ mặc định.

### Frontend theo mẫu [12-account-address.png](../pages/12-account-address.png)

- Hiển thị danh sách địa chỉ đã lưu (tài khoản mới chưa có địa chỉ thì hiện trạng thái trống, không chèn dữ liệu giả).
- Nút **+** mở form thêm địa chỉ; hỗ trợ sửa, xóa và **Đặt mặc định**.
- Ô chọn **Tỉnh/Thành phố** và **Phường/Xã** cho phép **nhập tìm kiếm không dấu**; đổi tỉnh tự xóa lựa chọn phường/xã cũ. Thiết kế component chọn địa chỉ gọn để tái sử dụng cho `/checkout`.

## 2. Đơn hàng của tôi, Chi tiết & Theo dõi (`/account/orders*`) — Backend + Frontend

### Backend (`backend/app/modules/orders/`)

| Endpoint | Yêu cầu cụ thể |
|---|---|
| `GET /api/v1/orders` | Trả đơn hàng của chính `user_id` hiện tại, mới nhất trước. Hỗ trợ query `status` (lọc trạng thái), `q` (tìm mã đơn hoặc tên sản phẩm không dấu), `page` và `page_size`. |
| `GET /api/v1/orders/{id}` | Trả chi tiết đơn gồm các dòng `items` (SKU, tên, màu/cỡ, ảnh, đơn giá, số lượng), thông tin nhận hàng, trạng thái thanh toán và `history` các mốc trạng thái. Chặn truy cập đơn của tài khoản khác. |
| `POST /api/v1/orders/{id}/cancel` | Chỉ cho hủy ở trạng thái hợp lệ (chờ thanh toán / COD chưa giao), chặn gửi lặp, ghi `order_status_history` và trả trạng thái đơn mới nhất. |

### Frontend theo mẫu [13-account-orders.png](../pages/13-account-orders.png), [17-order-detail.png](../pages/17-order-detail.png), [18-order-tracking.png](../pages/18-order-tracking.png)

- Nâng cấp `OrdersPage` (kế thừa phần của Bin):
  - Thêm **ô tìm kiếm** (mã đơn / tên sản phẩm không dấu) và **thanh tab lọc trạng thái** (*Tất cả*, *Chờ thanh toán*, *Đang xử lý*, *Đang giao*, *Hoàn tất*, *Đã hủy*), lưu bộ lọc và trang trên URL.
  - Thẻ đơn gọn theo góc nhìn khách mua, có nút **Mua lại** và **Xem chi tiết**.
- Nối `OrderDetailPage` (`/account/orders/:id`) gọi API thật, giữ thao tác thanh toán tiếp / hủy đơn / mua lại.
- Bổ sung trang **Theo dõi đơn hàng** (`/account/orders/:id/tracking`) theo mẫu [18-order-tracking.png](../pages/18-order-tracking.png) hiển thị các mốc `history` (mốc mới nhất ở trên) và danh sách sản phẩm trong đơn.

## 3. Sản phẩm yêu thích (`/account/favorites`) — Backend + Frontend

### Backend (`backend/app/modules/users/`)

- `GET /api/v1/me/favorites` — danh sách biến thể đã lưu của tài khoản hiện tại (kèm tên, giá hiện tại, ảnh, tồn kho).
- `POST /api/v1/me/favorites/{variant_id}` & `DELETE /api/v1/me/favorites/{variant_id}` — lưu/bỏ lưu vào bảng `favorites` khóa theo `(owner, sku)`, idempotent.

### Frontend theo mẫu [14-account-favorites.png](../pages/14-account-favorites.png)

- Tạo trang `/account/favorites` hiển thị sản phẩm đã lưu, nút bỏ yêu thích và liên kết mở chi tiết đúng `variant_id`.
- Bổ sung nút lưu/bỏ lưu yêu thích trên `ProductDetailPage` (và `ProductCard` nếu phù hợp).

## 4. Nghiệm thu & bàn giao lúc 12:00 (24/12)

- Kiểm thử trên PostgreSQL cô lập:
  - **Sổ địa chỉ:** thêm địa chỉ đầu tự mặc định → thêm địa chỉ thứ hai → đổi mặc định → xóa mặc định tự chuyển → kiểm tra `GET /api/v1/me` trả đúng `default_address` → tài khoản khác sửa/xóa bị chặn.
  - **Đơn hàng:** lọc theo từng tab trạng thái, tìm kiếm không dấu, phân trang, xem chi tiết + tracking, hủy đơn hợp lệ/không hợp lệ, truy cập đơn tài khoản khác bị chặn.
  - **Yêu thích:** lưu → liệt kê → bỏ lưu → kiểm tra trùng không lỗi.
- Kiểm tra giao diện ở `390px` và `1440px` đối chiếu với các ảnh trong `docs/team/pages/`, không tràn ngang.
- Chạy `make contracts` và `make check` đạt toàn bộ; nộp báo cáo `docs/team/report/03-vo-hoang-dinh-rp.md`, push nhánh và nhắn **Trần Nguyễn Thanh Dương** lúc **12:00** để Dương pull về làm tiếp [nhiệm vụ 02](02-tran-nguyen-thanh-duong.md) (12:00–17:00).
