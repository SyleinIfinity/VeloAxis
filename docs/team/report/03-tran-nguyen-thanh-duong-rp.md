# 03 · Trần Nguyễn Thanh Dương — Hồ sơ khách hàng và quản lý tài khoản

[Nhiệm vụ](../mission/03-tran-nguyen-thanh-duong.md) · Nhánh `feature/03-tran-nguyen-thanh-duong-accounts`

## Đã làm

- **Số điện thoại:** một quy tắc chung (`users/phone.py`) cho hồ sơ, `recipient_phone`, số nhân viên và người nhận ở checkout. Nhận `0…` hoặc `+84…` (di động theo đầu số đang cấp, cố định 02), bỏ khoảng trắng, dấu chấm, gạch nối, lưu dạng `0…`; sai trả `422`.
- **Khóa, mở khách hàng:** `PATCH /api/v1/admin/customers/{id}` chỉ cho Admin, có lý do và `version`, chỉ `ACTIVE ↔ SUSPENDED`, ghi `audit_logs`, thu hồi phiên và mã xác thực.
- **Quản lý khách hàng:** danh sách (tìm theo mã, tên, email; lọc; phân trang), chi tiết, lịch sử mua theo ID. Không trả dữ liệu xác thực.
- **Staff:** thêm `GET /api/v1/admin/staff/{id}` và trường `invitation_status`.
- **Sửa khe hở khi khóa Staff:** trước đây vẫn gán được đơn hoặc đợt voucher cho người đang bị khóa trong giao dịch khác. Nay luồng phân công khóa chia sẻ dòng nhân viên, luồng khóa tài khoản khóa dòng đơn và đợt voucher.
- **Sửa deadlock khi khóa Staff giữa ca:** nhân viên đang chuyển trạng thái đơn hoặc tạm dừng đợt voucher đúng lúc bị khóa thì PostgreSQL báo `deadlock detected`. Luồng khóa Staff nay dùng `FOR NO KEY UPDATE`, không chặn bản ghi lịch sử tham chiếu tới nhân viên mà vẫn chặn phân công đồng thời.
- **Yêu thích:** đọc và thêm theo điều kiện công khai của Catalog; SKU không công khai trả `404`.
- **Ảnh đại diện:** `PATCH /api/v1/me/avatar` (`asset_id` hoặc `null`), kiểm tra chủ sở hữu, chỉ xóa ảnh cũ sau commit; xóa lỗi giữ `DELETE_PENDING` để thử lại.
- Cập nhật OpenAPI, TypeScript client, ma trận quyền và API design. Không thêm migration hay dependency.

## Sửa theo review PR #32

- Hợp nhất `dev` sau PR #31; ghép khóa nhân viên vào `assign_order`, sinh lại OpenAPI và TypeScript client.
- **Khóa khách đồng thời với lưu hồ sơ, đổi avatar:** `get_current_customer` commit `last_used_at` ngay để mọi giao dịch khóa theo thứ tự khách → phiên; hai luồng ghi khóa và kiểm tra lại trạng thái, trả `403`.
- **Số điện thoại:** checkout và hồ sơ dùng chung `normalize_vn_phone` với đầu số chặt.
- **Khóa Staff:** gỡ đơn bằng `orders.service.unassign_staff` (lý do 234–255 ký tự không còn tràn cột); `INVITED` không tạm khóa được (`409`); lý do được bỏ khoảng trắng; trạng thái không đổi trả `409`.
- **Yêu thích:** dùng ảnh do `get_public_skus` trả về, ưu tiên ảnh của biến thể.
- **Lịch sử mua:** dùng `orders.service.customer_orders`.

## Sửa theo review PR #32, vòng 2

- **Phiên bị thu hồi vẫn ghi được:** các route ghi địa chỉ, yêu thích, hồ sơ và avatar dùng `get_locked_customer` (khóa dòng khách, kiểm tra lại phiên), trả `401` kể cả khi tài khoản đã được mở lại.
- **Đổi mật khẩu nội bộ đồng thời với khóa Staff:** khóa theo thứ tự tài khoản → phiên, hoãn ghi `last_used_at`.
- **Kích hoạt đồng thời với thu hồi, gửi lại lời mời:** khóa tài khoản trước, lời mời sau.
- Test checkout không gọi mạng ngoài; sửa kiểu trả về lịch sử mua trong API design.
- **Chưa xử lý, ngoài phạm vi review:** phiên đã thu hồi vẫn hoàn tất được yêu cầu đang chạy ở giỏ hàng (`200`) và đặt đơn COD (`201`), đã thử trên DB cục bộ. Hệ quả của việc commit sớm khi xác thực; cần dùng `get_locked_customer` cho các route ghi của `cart/` và `orders/` (Bin). Tải ảnh chưa thử.

## Chạy và xem

Chạy API với database đã migrate, đăng nhập Admin rồi gọi `/api/v1/admin/customers`. Test: đặt `TEST_DATABASE_URL` tới PostgreSQL cô lập tên `veloaxis_test`, chạy `python -m scripts.isolated_db`, `python -m scripts.seed_erd_v7 --test`, rồi `pytest`.

## Kiểm tra

- `pytest`: 297/297 đạt (sau khi hợp nhất `dev`) trên PostgreSQL 18 cục bộ, database mới, múi giờ UTC (CI dùng PostgreSQL 17). Test mới: `tests/unit/test_phone.py`, `tests/integration/test_accounts_03.py`.
- `ruff check`, `ruff format --check`, frontend `lint`, `typecheck`, `build`: đạt (máy không có `make`, chạy từng lệnh tương đương).
- Database cục bộ để múi giờ `Asia/Ho_Chi_Minh` làm một test thông báo của nhiệm vụ 05 lỗi do so chuỗi thời gian; đặt UTC thì đạt.
- **Chưa kiểm chứng:** GCS thật (test dùng kho giả), màn hình frontend cho các API mới, E2E trên trình duyệt.

## Phối hợp tiếp

- **Bin:** đã sửa một đoạn `orders/service.py::assign_order` (khóa nhân viên trước đơn). Dùng lại `normalize_vn_phone`, `require_address(db, owner, address_id)`; email đã xác minh là `email` khi `email_verified_at` khác null. `checkout/service.py::_recipient_phone` nay dùng quy tắc chung.
- **Định:** đã sửa `vouchers/service.py` (`check_staff` khóa chia sẻ, gọi trước khi khóa đợt).
- **Người phụ trách auth:** đổi `get_current_customer` từ `flush` sang `commit`. `get_current_internal` không còn `flush` sớm; thêm `get_locked_customer`, sửa `locked_internal_account`.
- **Mạnh:** chưa có dịch vụ tư vấn trực tiếp nên chưa trả cuộc trò chuyện về hàng chờ khi khóa Staff.
- **Frontend:** lỗi `422` của số điện thoại địa chỉ là mảng `detail` của Pydantic, cần kiểm tra cách hiển thị. Hồ sơ cũ có số sai phải sửa số mới lưu lại được.
