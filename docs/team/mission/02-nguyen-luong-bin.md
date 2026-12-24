# 02 · Nguyễn Lương Bin — Đăng ký OTP, Liên kết Tài khoản (Thường ↔ Social) & Quản lý Mật khẩu

**Deadline** · Hoàn thành và push nhánh trước **11:00 ngày 25/12/2026**.

**Nhánh làm việc** · Tạo từ `dev` (hoặc ghép thêm nhánh `feature/mailtrap-live-sending` đã có `functions/send-mail` 5 loại email): `feature/02-nguyen-luong-bin-auth-otp-linking`

**Mục tiêu** · Hoàn thiện luồng tài khoản cho môi trường deploy (`https://veloaxis.liems.io.vn/` và `https://veloaxis-api.liems.io.vn`):
1. Sửa form `/register`: bỏ yêu cầu nhập `Họ và tên` quá sớm (`users.name` đã chuyển sang `NULLABLE` trên `veloaxis_lab`), bổ sung **Nhập lại mật khẩu** và **Gửi / Nhập mã OTP 6 số** qua Mailtrap.
2. Liên kết 2 chiều **Tài khoản thường ↔ Google / Facebook** trong trang `/account`.
3. Hỗ trợ **Thiết lập mật khẩu** (cho tài khoản tạo từ Social), **Đổi mật khẩu (OTP)** và **Quên / Khôi phục mật khẩu (link HTTPS)**.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/02-nguyen-luong-bin-rp.md`

## Đọc trước

- [Nguyễn Lương Bin · 01](../report/01-nguyen-luong-bin-rp.md) — phần tài khoản & đơn hàng đã làm.
- [Huỳnh Minh Dũng · 03](../report/03-huynh-minh-dung-rp.md) — Backend `modules/auth`, `modules/users`, `AuthContext`, `LoginPage`, `RegisterPage`, `AccountPage` hiện có.
- [Võ Hoàng Định · 03](../report/03-vo-hoang-dinh-rp.md) — `customer_mutation` (chống CSRF), `UserMe.default_address`, kiểm thử `account-live.spec.ts`.
- Nhánh `feature/mailtrap-live-sending` — [functions/send-mail/main.py](../../../functions/send-mail/main.py) và [send-mail.v1.schema.json](../../../contracts/commands/send-mail.v1.schema.json) đã hỗ trợ 5 loại email (`EMAIL_VERIFY`, `PASSWORD_CHANGE_OTP`, `PASSWORD_RESET`, `ORDER_PAYMENT_SUCCEEDED`, `ORDER_STATUS_UPDATED`) ở cả chế độ `sandbox` và `live`.

## 1. Cập nhật Schema & `UserMe` (Backend)

- Cập nhật `backend/app/modules/users/models.py`: `name: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)` khớp với `veloaxis_lab` và `Createdb.sql`.
- Mở rộng `UserMe` trong `backend/app/modules/users/schemas.py`:
  - `full_name: str | None`
  - `has_password: bool` (`user.password is not None`)
  - `linked_providers: list[Literal["google", "facebook"]]` (đọc từ `social_identities`)
- Kiểm tra toàn bộ Frontend (Header, `AccountPage`, `AdminLayout`) dùng fallback `(user.full_name || user.username)` khi `full_name` là `null` để không lỗi giao diện.

## 2. Đăng ký bằng OTP (FE + BE)

- **Backend (`backend/app/modules/auth/` & `backend/app/integrations/mail/`):**
  - `POST /api/v1/auth/register/send-otp` `{ email }`: kiểm tra email hợp lệ, chưa tồn tại (`409`), rate limit **60 giây/lần** (tối đa 5 lần/giờ), sinh OTP 6 số, lưu `SHA-256(f"register:{email}:{otp}")` vào `auth_challenges` (`kind="REGISTER_OTP"`, TTL 5 phút, `context={"email", "attempts": 0}`), gửi qua Mailtrap (`EMAIL_VERIFY`).
  - `POST /api/v1/auth/register` `{ username, email, otp_code, password, confirm_password }`: kiểm tra `password == confirm_password` (`422`), tiêu thụ OTP atomic một lần (`used_at`, quá 5 lần sai vô hiệu hóa challenge), tạo user với `name = None`, `verified = True`, băm mật khẩu Argon2id, cấp cookie phiên và trả `201 UserMe`.
- **Frontend (`/register`):**
  - Bỏ trường **Họ và tên**.
  - Đủ các trường: **Tên đăng nhập**, **Email** + nút **Gửi mã OTP** (đếm ngược 60s), **Mã OTP (6 số)**, **Mật khẩu**, **Nhập lại mật khẩu** (có hiện/ẩn cả 2 ô).

## 3. Liên kết 2 chiều Thường ↔ Social & Quản lý mật khẩu (FE + BE)

| Endpoint | Quyền | Yêu cầu |
|---|---|---|
| `GET /api/v1/auth/{provider}?intent=link` | Session | Lưu `OAUTH_STATE` kèm `user_id` hiện tại + cookie trình duyệt → callback xác minh danh tính, kiểm tra `UNIQUE(provider, subject)` (`409` nếu đã thuộc người khác), gắn `social_identities` cho `current_user.id` → quay về `/account?linked={provider}`. |
| `DELETE /api/v1/me/social/{provider}` | Session + CSRF | **Unlink Guard:** chỉ cho gỡ nếu `has_password == True` hoặc còn ít nhất 1 provider khác; nếu là phương thức duy nhất trả `400` yêu cầu đặt mật khẩu trước. |
| `POST /api/v1/me/password/send-otp` | Session + CSRF | Yêu cầu email đã xác minh; gửi OTP 6 số (`PASSWORD_CHANGE_OTP`, TTL 5 phút) lưu `auth_challenges`. |
| `POST /api/v1/me/password` | Session + CSRF | `{ otp_code, new_password, confirm_password, current_password?, new_username? }`. Nếu `has_password=True` bắt kiểm tra `current_password` và xóa các phiên cũ khác; nếu `has_password=False` (tài khoản Social) cho đặt mật khẩu lần đầu (+ tùy chọn đổi `username` từ `google_...`). |
| `POST /api/v1/auth/password/forgot` | Public | `{ email }` → luôn trả `200` thông báo chung (chống dò email). Nếu tồn tại email hợp lệ thì tạo `PASSWORD_RESET` (TTL 15 phút) và gửi link HTTPS `https://veloaxis.liems.io.vn/reset-password?token=...`. |
| `POST /api/v1/auth/password/reset` | Public | `{ token, new_password, confirm_password }` → tiêu thụ token 1 lần, cập nhật mật khẩu (chạy được cho cả tài khoản thường & Social) và xóa toàn bộ `auth_sessions` cũ. |

- **Quy tắc chống chiếm tài khoản:** KHÔNG tự động gộp khi đăng nhập Social trùng email chưa liên kết — trả mã lỗi hướng dẫn đăng nhập bằng mật khẩu rồi vào `/account` để liên kết.
- **Frontend:**
  - `/login`: thêm link **Quên mật khẩu?** → `/forgot-password`.
  - Tạo `/forgot-password` và `/reset-password` gọn theo `AuthLayout`.
  - `/account`: thêm 2 khối gọn dưới form hồ sơ: **Liên kết đăng nhập** (Google / Facebook: Liên kết / Hủy liên kết) và **Mật khẩu** (Thiết lập mật khẩu nếu `has_password=false`, hoặc Đổi mật khẩu bằng OTP nếu `has_password=true`).

## 4. Nghiệm thu

- Kiểm thử tích hợp trên PostgreSQL cô lập đủ 6 kịch bản: đăng ký OTP (`name=NULL`, `verified=True`, chặn dùng lại OTP), liên kết Google/Facebook vào tài khoản thường, chặn chiếm danh tính `409`, tài khoản Social đặt mật khẩu bằng OTP rồi đăng nhập thường, khôi phục mật khẩu qua link HTTPS + thu hồi phiên cũ, chặn gỡ phương thức đăng nhập cuối cùng.
- Chạy `make contracts` và `make check` đạt toàn bộ; không commit `.env` thật hay `secret/*.json`.
- Nộp báo cáo `docs/team/report/02-nguyen-luong-bin-rp.md` và mở PR vào `dev`.
