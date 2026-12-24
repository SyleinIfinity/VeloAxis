# 03 · Huỳnh Minh Dũng — Đăng nhập, Đăng ký (FE + BE) & Hồ sơ tài khoản

[Nhiệm vụ 03](../mission/03-huynh-minh-dung.md) · [Báo cáo 02](02-huynh-minh-dung-rp.md) · Nhánh `feature/03-huynh-minh-dung-auth-profile`

## Đã làm

- **Backend Auth, Users & OAuth (`/api/v1`)** trong `backend/app/modules/auth/`, `backend/app/modules/users/` và `backend/app/integrations/oauth/`, bám nguyên schema `infrastructure/postgres/Createdb.sql`:
  - Chuẩn hóa đầu ra `UserMe` (kèm `DefaultAddress | null`, hiện để `default_address = None` chờ Định nối `user_addresses`) trong `backend/app/modules/users/schemas.py` và helper `build_user_me`.
  - Export dependency dùng chung `get_current_user` và `require_admin` trong `backend/app/modules/auth/dependencies.py`, kiểm tra phiên `auth_sessions` (token băm SHA-256) và trạng thái `ACTIVE` từ DB trên mỗi request.
  - Triển khai đầy đủ 6 nhóm endpoint:
    - `POST /api/v1/auth/register` (`201 UserMe`): validate server (`422`), chuẩn hóa `username`/`email`, chống trùng cả gọi đồng thời (`409`), băm mật khẩu Argon2id (`argon2-cffi`), tạo `CUSTOMER` (`email_verified = false`) + phiên `HttpOnly`.
    - `POST /api/v1/auth/login` (`200 UserMe`): đối chiếu Argon2id, thông báo lỗi chung `401`, rate limit `429` khi sai nhiều lần, chặn tài khoản khóa `403`, cấp cookie `HttpOnly`.
    - `GET /api/v1/auth/providers`: trả trạng thái bật/tắt `google` và `facebook` từ env hoặc `secret/google-oauth.json`.
    - `GET /api/v1/auth/{provider}` & `GET /api/v1/auth/{provider}/callback`: OAuth thật cho Google (có PKCE S256) và Facebook với `intent=login|register`, `state` một lần lưu `auth_challenges` (TTL 5 phút, gắn cookie trình duyệt), lọc `return_to` nội bộ, không tự gộp tài khoản theo email, hỗ trợ origin deploy `https://veloaxis.liems.io.vn` và `https://veloaxis-web-375864115023.asia-southeast1.run.app`.
    - `POST /api/v1/auth/logout` (`204`): thu hồi phiên trong `auth_sessions` và xóa cookie.
    - `GET /api/v1/me` & `PATCH /api/v1/me` (`200 UserMe`): cập nhật `full_name`, `phone`, `email` (đổi email tự đặt lại `email_verified = false`, chống trùng `409`).
  - Bật `allow_credentials=True` trong `CORSMiddleware` (giữ nguyên danh sách origin deploy) và thêm `argon2-cffi`, `httpx` vào `backend/pyproject.toml` / `backend/uv.lock`.
  - Cập nhật contract OpenAPI (`contracts/openapi/openapi.json`) và generated TypeScript client (`frontend/src/shared/api/generated/schema.ts`).
- **Frontend Auth & Hồ sơ tài khoản** theo mẫu `09-login.png`, `10-register.png`, `11-account-profile.png`:
  - Bỏ hoàn toàn `LocalAccountProvider`, thay bằng `AuthProvider` (`frontend/src/features/auth/AuthContext.tsx`) gọi trực tiếp `/api/v1/me`, `/api/v1/auth/*` với `credentials: "include"`.
  - Mở luôn route `/register` cho mọi môi trường trong `frontend/src/app/App.tsx`.
  - Chỉnh `RegisterPage.tsx` đủ 4 trường `full_name` (tối thiểu 2 ký tự), `username`, `email`, `password` (tối thiểu 8 ký tự, nút hiện/ẩn), thông báo lỗi ngay cạnh từng trường, tách biệt nút **Đăng ký bằng Google/Facebook** với **Đăng nhập với Google/Facebook** ở `LoginPage.tsx` (hiển thị theo `/api/v1/auth/providers`), giữ `return_to` nội bộ.
  - Redesign `AccountLayout.tsx` với đủ 4 mục menu (**Thông tin tài khoản** `/account`, **Sổ địa chỉ** `/account/address`, **Đơn hàng của tôi** `/account/orders`, **Sản phẩm yêu thích** `/account/favorites`) + nút **Đăng xuất** và route placeholder cho `/account/address`, `/account/favorites`.
  - Redesign `AccountPage.tsx` bám mẫu `11-account-profile.png`: khối tóm tắt avatar/tên/email + trạng thái xác minh, form nối `GET/PATCH /api/v1/me`, 1 dòng **Địa chỉ mặc định** từ `user.default_address` (hiển thị *"Chưa thêm"* + **+ Thêm** → `/account/address` khi `null`), giữ nút **Quay lại thanh toán** khi đi từ `/checkout`.
  - Phần Catalog/Checkout/Orders vẫn giữ nguồn dữ liệu mẫu cục bộ (`isLocalCatalog`) để không làm vỡ luồng của các nhánh khác cho tới khi Định và Dương nối API thật.

## Chạy và xem

1. Khởi động PostgreSQL cô lập và nạp `infrastructure/postgres/Createdb.sql`, cấu hình `DATABASE_URL` trong `backend/.env` (không commit `.env` hay `secret/*.json`).
2. Chạy backend: `cd backend && uv run --locked uvicorn app.main:app --reload --host 127.0.0.1`
3. Chạy frontend: `npm --prefix frontend run dev` và mở <http://127.0.0.1:5173>.
4. Kiểm thử luồng: `/register` → tạo tài khoản → tự vào `/account` → cập nhật họ tên/SĐT/email → **Đăng xuất** → vào `/account` bị chuyển về `/login` → đăng nhập lại.

## Kiểm tra

- **Backend lint & format**: `ruff check` và `ruff format --check` đạt toàn bộ trên `backend` (37 files) và `functions` (9 files).
- **Backend tests trên PostgreSQL 17 cô lập** (`backend/tests/integration/test_auth_profile.py` + toàn bộ `backend/tests`): **9/9 passed** (`pytest -v` với `TEST_DATABASE_URL` nối container `postgres-test` port `25432`, nạp `Createdb.sql`):
  - Vòng đời đăng ký (`201`, cookie `HttpOnly`) → `GET /me` → `PATCH /me` (reset `email_verified`) → `logout` (`204`) → dùng lại cookie cũ trả `401` → đăng nhập lại (`200`).
  - Validate `422`, trùng username/email (`409`) kể cả race condition 2 luồng song song (`[201, 409]`).
  - Sai mật khẩu `401` thông báo chung, rate limit `429` sau 5 lần sai, tài khoản khóa `403`, kiểm tra `require_admin`.
  - `GET /auth/providers`, chặn `return_to` ngoài hệ thống (`400`), chặn OAuth `state` sai/dùng lại (`400`), đăng ký/đăng nhập OAuth không tự gộp tài khoản theo email, giữ `return_to` và origin deploy.
- **Contracts**: `export_openapi` + `npm --prefix frontend run generate:api` khớp hoàn toàn.
- **Frontend lint, typecheck & build**: `npm --prefix frontend run lint` và `npm --prefix frontend run build` (`tsc --noEmit` + `vite build`) đều đạt.
- **Playwright E2E** (`specs/storefront-preview.spec.ts`, Chrome cài sẵn trên máy): **9/9 passed** (responsive 320/390/768/1440 px không tràn ngang, validate form đăng ký, báo trùng `409`, cập nhật hồ sơ, reset trạng thái xác minh email, đăng xuất).
- **Chưa kiểm chứng trực tiếp**: chưa bấm luồng OAuth thực tế trên Google/Facebook Console ở domain deploy (`https://veloaxis.liems.io.vn`) — cần đảm bảo redirect URI đã khai báo đúng trên Google Cloud Console / Meta App; các spec Playwright cũ của Checkout/Orders (`checkout.spec.ts`, `account-orders.spec.ts`) vẫn chờ cập nhật cùng đợt nối API Orders của Định/Dương.

## Phối hợp tiếp

- **Võ Hoàng Định (Nhiệm vụ 03)** — pull nhánh `feature/03-huynh-minh-dung-auth-profile`:
  - Import dependency auth từ `backend/app/modules/auth/dependencies.py`:
    - `def get_current_user(request: Request, db: Session = Depends(get_db)) -> User`
    - `def require_admin(current_user: User = Depends(get_current_user)) -> User`
  - Import DB session từ `backend/app/db/session.py`: `def get_db(request: Request) -> Iterator[Session]`
  - Khi nối `user_addresses`, truyền `default_address: DefaultAddress | None` vào `build_user_me(...)` trong `backend/app/modules/users/service.py` (`get_me`).
  - Thay 2 placeholder route `/account/address` và `/account/favorites` trong `frontend/src/app/App.tsx`; menu 4 mục trong `AccountLayout.tsx` và dòng **Địa chỉ mặc định** trong `AccountPage.tsx` đã chuẩn bị sẵn.
