# 01 · Nguyễn Thành Mạnh — Khởi tạo cơ sở dữ liệu CloudDB (PostgreSQL)

[Nhiệm vụ 01](https://www.google.com/search?q=..%2Fmission%2F02-nguyen-thanh-manh.md) · Nhánh hoặc PR: `feature/02-nguyen-thanh-manh-cloudDB`

## Đã làm

- Khởi tạo thành công cấu trúc bảng trên CloudDB (PostgreSQL) bằng script `Createdb.sql`, ghi nhận phiên bản Alembic `0006`. Toàn bộ thao tác thực hiện trong một transaction (`BEGIN ... COMMIT`) để tự động `ROLLBACK` nếu phát sinh lỗi.
- Tạo đầy đủ **26 bảng** trên schema `public`:
  - **Phiên bản schema:** `alembic_version`.
  - **Tài khoản, xác thực, địa chỉ & nhật ký:** `users`, `social_identities`, `auth_sessions`, `auth_challenges`, `user_addresses`, `audit_logs`.
  - **Hình ảnh, danh mục & sản phẩm:** `media_assets`, `brands`, `categories`, `products`, `product_variants`, `product_images`, `favorites`.
  - **Kho & giữ hàng:** `inventories`, `inventory_reservations`, `stock_movements`.
  - **Đơn hàng & thanh toán:** `orders`, `order_items`, `order_status_history`, `payments`, `payment_events`.
  - **Email & hội thoại:** `email_outbox`, `email_attempts`, `chat_sessions`, `chat_messages`.
- Thiết lập khóa chính, ràng buộc `UNIQUE`, ràng buộc `CHECK`, khóa ngoại, 4 sequence `GENERATED ALWAYS AS IDENTITY`, 7 chỉ mục bổ sung và **2 view** (`order_details`, `variants`).
- Chạy `roles.sql` khởi tạo 2 group role ở trạng thái `NOLOGIN`: `veloaxis_runtime` và `veloaxis_readonly` (chưa cấp quyền bảng).
- **Lưu ý dữ liệu:** Chỉ khởi tạo cấu trúc schema và phiên bản Alembic, không tạo dữ liệu mẫu hay user/role đăng nhập ứng dụng.

## Chạy và xem

1. Kết nối tới database PostgreSQL UTF-8 trống có sẵn schema `public` (bằng DBeaver hoặc client cấu hình qua `PGHOST`, `PGDATABASE`, `PGUSER` cùng TLS/authentication đã duyệt). Tài khoản thực thi cần quyền `USAGE` và `CREATE` trên schema `public`.
2. Chạy toàn bộ `Createdb.sql` một lần bằng chế độ **Execute SQL Script**.
3. Chạy `roles.sql` để tạo sẵn các group role.
4. Kiểm tra lại danh sách bảng, view trong schema `public` và bản ghi `version_num = '0006'` trong bảng `public.alembic_version`.

## Kiểm tra

- Đã chạy thành công `Createdb.sql` và `roles.sql` trên CloudDB (PostgreSQL), không phát sinh lỗi `ROLLBACK`.
- **Chưa kiểm chứng:** Chưa chạy các bản migration Alembic sau `0006`, chưa cấp quyền truy cập bảng cho `veloaxis_runtime`/`veloaxis_readonly`, chưa cấu hình backup tự động (`backup.sh`) và kiểm thử restore trên database `veloaxis_restore_*`.

## Phối hợp tiếp

- **Backend / DevOps** · Rà soát lại schema và các migration tiếp theo sau `0006` trước khi cấp quyền bảng và gán membership cho `veloaxis_runtime` và `veloaxis_readonly`.
- **Vận hành DB** · Cấu hình `BACKUP_DIR`, thông tin xác thực dịch vụ để lên lịch `backup.sh` và kiểm thử quy trình restore trên database `veloaxis_restore_*`.
- **Tích hợp API** · Kết nối ứng dụng vào CloudDB bằng biến môi trường và cài đặt TLS/authentication đã phê duyệt.
