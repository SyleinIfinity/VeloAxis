# 03 · Huỳnh Minh Dũng — Đăng nhập, Đăng ký (FE + BE) & Hồ sơ tài khoản

**Timeline** · Hoàn thành và push nhánh trước **10:00 ngày 24/12/2026** để Võ Hoàng Định pull về làm tiếp từ 10:00 đến 12:00.

**Nhánh làm việc** · Tạo từ `dev`: `feature/03-huynh-minh-dung-auth-profile`

**Mục tiêu** · Làm trọn luồng **Đăng nhập / Đăng ký (Frontend + Backend) → Đăng nhập thành công vào trang Hồ sơ cá nhân (`/account`) được thiết kế lại đồng nhất** với bản mẫu, hoạt động trên môi trường deploy (`https://veloaxis.liems.io.vn/` và `https://veloaxis-api.liems.io.vn`). Ngoài [YC03–YC04](../../requirements/project-scope.md), làm luôn phần **đăng ký thường** của [FR-A05](../../requirements/functional-requirements.md#1-tài-khoản-và-phân-quyền). Đổi/reset mật khẩu và liên kết tài khoản để sau.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/03-huynh-minh-dung-rp.md`

## Đọc trước

- [Huỳnh Minh Dũng · 02](../report/02-huynh-minh-dung-rp.md) — giao diện đăng nhập, đăng ký social và hồ sơ hiện có.
- [Nguyễn Lương Bin · 01](../report/01-nguyen-luong-bin-rp.md) — `AccountLayout` đang dùng chung menu tài khoản và lối vào đơn hàng.
- [Trần Nguyễn Thanh Dương · 01](../report/01-tran-nguyen-thanh-duong-rp.md) — giữ `return_to` (`/checkout?variant_id=...&quantity=...`) qua đăng nhập và xác minh email.
- [Nguyễn Thành Mạnh · nhiệm vụ 01](01-nguyen-thanh-manh.md) — chưa có báo cáo; khởi tạo PostgreSQL local bằng [Createdb.sql](../../../infrastructure/postgres/Createdb.sql) (đồng nhất với `veloaxis_lab` trên Cloud SQL) và đối chiếu [Database Design](../../architecture/database-design.md#3-tài-khoản-và-media).
- **Ảnh giao diện mẫu bắt buộc bám theo:** [09-login.png](../pages/09-login.png) · [10-register.png](../pages/10-register.png) · [11-account-profile.png](../pages/11-account-profile.png).

## 1. Design lại trang Đăng ký & đồng bộ Đăng nhập (Frontend)

- Mở route `/register` cho cả bản deploy (bỏ điều kiện `isLocalAccount` trong `frontend/src/app/App.tsx`).
- Chỉnh [RegisterPage.tsx](../../../frontend/src/pages/auth/RegisterPage.tsx) theo đúng mẫu [10-register.png](../pages/10-register.png):
  - Bổ sung trường **Họ và tên (`full_name`)** (bắt buộc, tối thiểu 2 ký tự) ngay trên `username` và `email`.
  - Giữ đủ trường: `full_name`, `username`, `email`, `password` (tối thiểu 8 ký tự), nút hiện/ẩn mật khẩu, thông báo lỗi ngay cạnh từng trường.
  - Giữ 2 nút **Đăng ký bằng Google** / **Đăng ký bằng Facebook** tách biệt với **Đăng nhập bằng Google** / **Facebook** ở [09-login.png](../pages/09-login.png).
- Bỏ hoàn toàn dữ liệu mock `LocalAccountProvider` cho luồng thật; giữ chuyển hướng `return_to` (chỉ nhận đường dẫn nội bộ hợp lệ, bảo toàn `variant_id` và `quantity`).

## 2. Backend Đăng nhập, Đăng ký, Đăng xuất & Hồ sơ (`/api/v1`)

Triển khai trong `backend/app/modules/auth/`, `backend/app/modules/users/` và `backend/app/integrations/oauth/` theo [API Design](../../architecture/api-design.md#2-accountauthmedia) và [Integration Design](../../architecture/integration-design.md#1-auth-googlefacebook).

### Chuẩn hóa đầu ra `UserMe` (dùng chung cho Dũng và Định)

Mọi API trả về thông tin người dùng đều trả đúng 1 schema Pydantic `UserMe`:

```json
{
  "id": "uuid",
  "username": "string",
  "full_name": "string",
  "email": "string | null",
  "email_verified": true,
  "phone": "string",
  "role": "CUSTOMER | ADMIN",
  "status": "ACTIVE | SUSPENDED",
  "avatar_url": "string | null",
  "default_address": {
    "id": "uuid",
    "address_line": "string",
    "province_code": "string",
    "province_name": "string",
    "ward_code": "string",
    "ward_name": "string"
  }
}
```

- `default_address` để `null` khi chưa có địa chỉ mặc định (Định sẽ nối dữ liệu từ `user_addresses` trong nhiệm vụ kế tiếp).
- Export dependency dùng chung `get_current_user` (và `require_admin`) trong `backend/app/modules/auth/dependencies.py` để Định tái sử dụng ngay cho Sổ địa chỉ, Đơn hàng và Yêu thích.

### Danh sách endpoint bắt buộc

| Endpoint | Yêu cầu cụ thể |
|---|---|
| `POST /api/v1/auth/register` | Nhận `{ full_name, username, email, password }`. Validate phía server (`422`), chuẩn hóa username/email, xử lý trùng kể cả gọi đồng thời (`409`). Băm mật khẩu (Argon2/bcrypt), tạo `CUSTOMER`, `email_verified = false`, tạo phiên lưu `auth_sessions`, set cookie `HttpOnly` và trả `201 UserMe`. |
| `POST /api/v1/auth/login` | Nhận `{ username, password }`. Đối chiếu mật khẩu băm, chỉ nhận tài khoản `ACTIVE`. Sai thông tin trả `401` với thông báo chung, có giới hạn số lần sai. Tạo phiên, set cookie `HttpOnly` và trả `200 UserMe`. |
| `GET /api/v1/auth/providers` | Trả trạng thái bật/tắt của `google` và `facebook` từ cấu hình backend để frontend hiển thị đúng nút. |
| `GET /api/v1/auth/{provider}` & `GET /api/v1/auth/{provider}/callback` | OAuth thật cho Google và Facebook với `intent=login\|register` và `return_to` nội bộ cho phép. Lưu `state` một lần (ràng buộc cookie/provider/expiry 5 phút). `register`: tạo `CUSTOMER` + `social_identities` trong cùng transaction, từ chối nếu trùng danh tính hoặc email. `login`: chỉ nhận danh tính đã đăng ký. Không tự gộp tài khoản theo email. Hỗ trợ origin deploy `https://veloaxis.liems.io.vn` và `https://veloaxis-web-375864115023.asia-southeast1.run.app`. |
| `POST /api/v1/auth/logout` | Thu hồi phiên hiện tại trong `auth_sessions`, xóa cookie và trả `204`. Phiên cũ không gọi lại được `/me`. |
| `GET /api/v1/me` & `PATCH /api/v1/me` | Kiểm tra phiên + trạng thái `ACTIVE` từ DB mỗi request. `PATCH` cho phép cập nhật `full_name`, `phone`, `email` (đổi email thì reset `email_verified = false`), trả `200 UserMe`. |

## 3. Design lại trang Hồ sơ tài khoản (`/account`)

Bám sát mẫu [11-account-profile.png](../pages/11-account-profile.png):

- Trong [AccountLayout.tsx](../../../frontend/src/layouts/AccountLayout.tsx), chuẩn bị sẵn menu tài khoản đồng nhất 4 mục + nút đăng xuất để Định tiếp nối không bị conflict:
  1. **Thông tin tài khoản** (`/account`)
  2. **Sổ địa chỉ** (`/account/address`)
  3. **Đơn hàng của tôi** (`/account/orders`)
  4. **Sản phẩm yêu thích** (`/account/favorites`)
  5. Nút **Đăng xuất** (gọi `POST /api/v1/auth/logout`)
- Trong [AccountPage.tsx](../../../frontend/src/pages/account/AccountPage.tsx):
  - Hiển thị và cho sửa **Họ và tên**, **Số điện thoại**, **Email** (kèm trạng thái đã/chưa xác minh) nối trực tiếp `GET/PATCH /api/v1/me`.
  - Hiển thị **1 dòng Địa chỉ mặc định** từ `user.default_address`: nếu chưa có thì hiện *"Chưa thêm"* + nút **Thêm** chuyển sang `/account/address`.
  - Giữ nút **Quay lại thanh toán** khi khách đi từ `/checkout` sang xác minh email.

## 4. Nghiệm thu & bàn giao lúc 10:00 (24/12)

- Kiểm thử trên PostgreSQL cô lập: **đăng ký → đăng nhập → `GET/PATCH /api/v1/me` → đăng xuất → `/me` trả `401` → đăng nhập lại**, kèm các ca trùng username/email (`409`), sai mật khẩu (`401`), tài khoản khóa, OAuth `state` sai/dùng lại, `return_to` ngoài hệ thống.
- Chạy `make contracts` (cập nhật `contracts/openapi/openapi.json` và generated TypeScript client) và `make check` đạt toàn bộ.
- Không commit `secret/*.json` hay `.env` thật lên Git.
- Push nhánh `feature/03-huynh-minh-dung-auth-profile`, nộp báo cáo `docs/team/report/03-huynh-minh-dung-rp.md` và nhắn cho **Định** tên nhánh + chữ ký hàm `get_current_user` ngay lúc **10:00** để Định pull về làm tiếp.
