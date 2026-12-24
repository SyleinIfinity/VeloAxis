# 02 · Nguyễn Lương Bin — Đăng ký OTP, liên kết đăng nhập và quản lý mật khẩu

[Nhiệm vụ 02](../mission/02-nguyen-luong-bin.md) · Nhánh `feature/02-nguyen-luong-bin-auth-otp-linking` → `dev`

## Đã làm

- Đối chiếu [Bin 01](01-nguyen-luong-bin-rp.md), [Dũng 03](03-huynh-minh-dung-rp.md) và [Định 03](03-vo-hoang-dinh-rp.md). Dùng nền `dev` tại `7475f10`, gộp commit Mailtrap `3250341` của nhóm. Giữ nguyên file nhiệm vụ của SyleinIfinity từ `043b169`.
- FR-A01–05, BR-A01–06. Đăng ký bằng OTP 6 số, xác nhận mật khẩu, cấp cookie HttpOnly. Tên hồ sơ có thể trống. Header, hồ sơ và admin hiển thị username dự phòng. Checkout vẫn cần tên người nhận.
- Liên kết Google/Facebook theo đúng phiên, trình duyệt và danh tính. Chặn gộp theo email, gỡ phương thức cuối cùng và dùng lại state. Hỗ trợ xác minh email hồ sơ cho tài khoản Social thiếu email đã xác minh.
- Thiết lập mật khẩu lần đầu và tùy chọn username, đổi mật khẩu bằng mật khẩu hiện tại và OTP, khôi phục bằng liên kết HTTPS một lần. Đổi mật khẩu thu hồi các phiên khác, khôi phục thu hồi toàn bộ phiên. Đổi email hủy các mã cũ.
- [API và UserMe](../../architecture/api-design.md#2-accountauthmedia) đã sinh lại OpenAPI và TypeScript. Các thao tác bảo mật và PATCH /me dùng cơ chế CSRF của nhóm. Mail Function nhận SendMail v1 sau khi Backend kết thúc transaction.

## Chạy và xem

- Dùng PostgreSQL 17 cô lập, nạp [Createdb.sql](../../../infrastructure/postgres/Createdb.sql) của nhánh này cho DB trống. Cần `users.name` nullable. Với DB cũ còn NOT NULL, nhờ người quản lý DB xác nhận migration trước khi chạy. Không nạp lại SQL lên DB dùng chung.
- Cấu hình theo [backend/.env.example](../../../backend/.env.example). Đặt `MAIL_FUNCTION_URL` là origin HTTPS của Mail Function riêng tư có đủ 5 mẫu, cấp quyền Invoker cho service identity theo quy trình của nhóm. Cấu hình Mailtrap tại Function. Dùng `make dev-api` và `make dev-web`. Trình nhận thư giả trong E2E chỉ chạy khi kiểm thử.
- Thử `/register` → `/account` → liên kết hoặc gỡ → đặt hoặc đổi mật khẩu. Từ `/login` mở `/forgot-password`. Liên kết gửi qua email dùng `https://veloaxis.liems.io.vn/reset-password`, có hiệu lực 15 phút. Mỗi OTP có hiệu lực 5 phút, tối đa 5 lần sai, cách nhau 60 giây giữa hai lần gửi và tối đa 5 lượt mỗi giờ.

## Kiểm tra

- `make contracts` đạt, chạy lại cho cùng nội dung. `make check` đạt Ruff, pytest **58/58** không bỏ qua ca nào, ESLint, TypeScript và Vite build. Đặt `TEST_DATABASE_URL` tới PostgreSQL test riêng trên loopback, tên DB kết thúc bằng `_test`. Fixture xóa dữ liệu test trước khi chạy.
- [Kiểm thử tích hợp](../../../backend/tests/integration/test_auth_profile.py) bao phủ đủ sáu tình huống nghiệm thu, gồm cả hai provider, tranh chấp danh tính 409, xác thực phiên, giới hạn gửi, mã hết hạn, đăng ký, khôi phục và gỡ liên kết đồng thời. Kiểm tra ẩn dữ liệu nhạy cảm trong lỗi 422. Riêng `functions/send-mail` đạt **5/5** với HTTP Mailtrap mô phỏng.
- Playwright Edge Chromium với `npm --prefix tests/e2e test -- --config=playwright.account.config.ts --workers=2` đạt **50/50**. Bộ mặc định với `E2E_BASE_URL=http://127.0.0.1:5173` đạt **88/88**, gồm checkout và bootstrap. Hai bộ có ca trùng. TypeScript strict đạt với các fixture và spec đã sửa.
- `playwright.account-live.config.ts` đạt **2/2** với API, cookie và PostgreSQL thật. Đặt `ACCOUNT_E2E_DATABASE_URL` đến DB riêng `veloaxis_account03_e2e_test` trên loopback. Dùng cổng 5174, 8011 và trình nhận SendMail thử nghiệm 18082. Đã chạy từ đăng ký đến đổi mật khẩu, quên mật khẩu và đăng nhập lại. Ảnh 390/1440 px dùng dữ liệu giả, lưu ngoài repo.

## Phối hợp tiếp

- Người phụ trách triển khai cần kiểm tra callback Google/Meta, quyền gọi Mail Function, cấu hình Mailtrap và nhận thư thật trên domain được duyệt. Chưa dùng khóa thật, chạy migration shared hoặc deploy.
- Liên kết khôi phục được gửi sau phản hồi bằng tác vụ trong tiến trình. Nếu tiến trình dừng, người dùng cần yêu cầu lại sau hạn chờ. Chưa có hàng đợi bền vững cho email xác thực.
