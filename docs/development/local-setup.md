# Local Development

## 1. Công cụ

| Công cụ | Quy ước |
|---|---|
| Git, Make | Làm việc từ root monorepo |
| Python + uv | Python 3.12.14, thiết lập ở backend/.python-version và backend/pyproject.toml |
| Node.js + npm | Node 22.24.0, thiết lập ở frontend/.nvmrc và frontend/package.json |
| Docker + Compose | Chạy app tùy chọn, PostgreSQL test cô lập |
| DBeaver | Kết nối trực tiếp Cloud SQL dev qua TLS |
| Google Cloud CLI | ADC/IAM cho GCS và functions |

Phiên bản runtime chỉ chốt sau khi bootstrap kiểm chứng dependency trên máy nhóm và môi trường deploy. Dùng chung lockfile; không dựa vào Python/npm global.

## 2. Môi trường

| Môi trường | API và Web | Dữ liệu / tích hợp |
|---|---|---|
| dev mặc định | Local API và React; API dev trên VPS cho test end-to-end | Cloud SQL for PostgreSQL và GCS dev; mock payment/mail/AI cho test local không tích hợp |
| test/CI | Local/container | PostgreSQL riêng, mock provider, bucket test nếu cần |
| demo | VPS + Cloud Run | Database, bucket, secrets, Stripe test và Mailtrap Sandbox riêng |

Không reset, truncate hoặc seed phá hủy dữ liệu shared dev/demo. Test thay đổi schema trên DB local trước; cập nhật shared DB theo database-migration.md.

## 3. Cấu hình

| Biến/nhóm cấu hình chuẩn (`Mục 10`) | Nơi dùng |
|---|---|
| `APP_ENV` (`dev`/`test`/`demo`), `DATABASE_URL` | Backend/worker (`backend/.env.example`) |
| `PUBLIC_API_URL`, `PUBLIC_WEB_URL`, `PUBLIC_WEB_ORIGINS` | Backend, liên kết cho khách và origin Storefront được duyệt (HTTPS trong `demo`, loopback cho `dev`/`test`) |
| `BACKOFFICE_URL` | Backend, origin Backoffice tách biệt hoàn toàn với `PUBLIC_WEB_URL` (mặc định local `http://127.0.0.1:5180`) |
| `SESSION_COOKIE_NAME`, `INTERNAL_SESSION_COOKIE_NAME`, `SESSION_TTL_HOURS`, `GUEST_CHAT_COOKIE_NAME`, `OAUTH_STATE_COOKIE_NAME`, `OAUTH_STATE_TTL_SECONDS`, `COOKIE_SECURE` | Backend, phiên tách biệt khách hàng / nội bộ và kiểm soát cookie HTTPS |
| `GCS_BUCKET`, `GCS_SIGNER_SERVICE_ACCOUNT`, `GCS_CREDENTIALS_PATH` | Backend, tên thuần của [bucket ảnh shared dev](../architecture/infrastructure-design.md#bucket-ảnh-shared-dev) (không có `gs://`), SA ký V4 URL |
| `CHECKOUT_FUNCTION_URL`, `MAIL_FUNCTION_URL`, `PAYMENT_WEBHOOK_SERVICE_ACCOUNT`, `PAYMENT_EVENT_AUDIENCE` | Backend/worker, origin Cloud Run private (không có path) và định danh OIDC xác thực webhook |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_CLIENT_FILE`, `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | Backend, OAuth Storefront |
| `PROVINCES_API_URL`, `PROVINCES_TIMEOUT_SECONDS`, `PROVINCES_CACHE_TTL_SECONDS`, `OLLAMA_URL`, `OLLAMA_MODEL`, `GOOGLE_APPLICATION_CREDENTIALS` | Backend, tích hợp địa giới, AI và ADC local |
| `STRIPE_SECRET_KEY`, `CHECKOUT_SUCCESS_URL`, `CHECKOUT_CANCEL_URL` | Checkout Function (`functions/payment/.env.example`; key đặt trong Secret Manager) |
| `STRIPE_WEBHOOK_SECRET`, `PAYMENT_EVENT_URL`, `PAYMENT_EVENT_AUDIENCE` | Webhook Function (`functions/payment/.env.example`; secret đặt trong Secret Manager) |
| `MAILTRAP_MODE`, `MAILTRAP_API_TOKEN`, `MAILTRAP_INBOX_ID`, `MAILTRAP_FROM_EMAIL`, `MAILTRAP_FROM_NAME` | Mail Function (`functions/send-mail/.env.example`; token đặt trong Secret Manager) |
| `VELOAXIS_API_TARGET` | Đích FastAPI cho Vite của từng app, mặc định `http://127.0.0.1:8000` (không đóng gói vào bundle) |
| `VITE_CATALOG_MODE` | Storefront dùng `api`. Chỉ dùng `fixture` khi xem thử dữ liệu mẫu |
| `VITE_STOREFRONT_URL` | Backoffice dùng để mở lại cửa hàng, mặc định local `http://127.0.0.1:5173` |
| `API_UPSTREAM` | Origin của API trong Nginx của mỗi image, không thêm `/api/v1` hoặc dấu `/` cuối |

Toàn bộ trường trên `app.core.config.Settings` được kiểm tra đồng bộ 100% với `backend/.env.example` và không chứa secret thật trong mọi `.env.example` thông qua `backend/tests/unit/test_env_config.py`. Hàm `Settings.validate_deployment_config()` kiểm tra tiền phát hành cho `demo` (HTTPS, tách origin Storefront/Backoffice, cặp OAuth, `GCS_BUCKET`, webhook OIDC). Bảo vệ `.env`, token, DB credentials, TLS cert/private key; cấp quyền từng thành viên. ADC/impersonation được cấp IAM đúng bucket; không trao file key service account qua nhóm chat.

### Tệp xác thực local

Thư mục `secret/` nằm ở gốc monorepo, cùng cấp với `backend/` và `frontend/`. Git bỏ qua thư mục này. Thành viên chạy giao diện với dữ liệu mẫu hoặc chạy test không cần các tệp dưới đây.

| Đường dẫn từ gốc repo | Mục đích |
|---|---|
| `secret/google-oauth.json` | OAuth Client loại Web của Google, dành cho [đăng ký và đăng nhập](../architecture/integration-design.md#1-auth-googlefacebook). |
| `secret/veloaxis-build-dev.json` | Khóa service account dùng cho Cloud Build / gọi thử Ollama trên Cloud Run. [Cấu hình Cloud Run](../../infrastructure/cloud-run/ai/README.md). |
| `secret/veloaxis-media-dev.json` | Khóa service account dùng cho thao tác object GCS và ký V4 Signed GET URL trên bucket shared dev. |

Trên Linux, đặt quyền `700` cho thư mục và `600` cho tệp. Giữ `.env` riêng từng ứng dụng. Không đưa JSON vào `frontend/public/`, biến `VITE_*`, image, CI hoặc PR. Có thể kiểm tra bằng `git check-ignore -v secret/*.json` mà không mở tệp.

Backend chính chưa tự đọc hai tệp này. Việc lưu JSON chưa kích hoạt đăng nhập Google hoặc kết nối Ollama. Dùng danh tính riêng cho GCS và các dịch vụ khác theo quyền được cấp.

## 4. Kết nối PostgreSQL dev

Nhóm trưởng đã kiểm tra kết nối DBeaver tới database mặc định `postgres` trên Cloud SQL. `veloaxis_dev` là tên dự kiến cho database nghiệp vụ. Kiểm tra trong mục **Databases** trước khi đổi tên database trong cấu hình.

1. Trong Cloud SQL Console, sao chép **Public IP address** của instance. Tại **Connections → Networking → Authorized networks**, thêm IPv4 công cộng của máy được phép kết nối dưới dạng `/32`.
2. Tại **Connections → Security**, dùng **Allow only SSL connections**. Với CA riêng của instance, tải `server-ca.pem`.
3. Trong DBeaver, chọn PostgreSQL, nhập Public IP của Cloud SQL, cổng `5432`, tên database và tài khoản PostgreSQL được cấp. Trong menu **SSH, SSL, …**, thêm **SSL**, chọn `verify-ca` và chọn `server-ca.pem` ở ô **CA Certificate**. Bấm **Test Connection**.

Lưu `DATABASE_URL` trong `backend/.env`. Với client dựa trên libpq, `sslmode=verify-ca` cần CA tại `~/.postgresql/root.crt` trên Linux/macOS, `%APPDATA%\postgresql\root.crt` trên Windows, hoặc đường dẫn qua `PGSSLROOTCERT`. Cấu hình CA của DBeaver chỉ áp dụng cho DBeaver.

## 5. Kết nối GCS dev

1. Trong Cloud Console, mở bucket dev và vào **Permissions**. Xác nhận **Uniform bucket-level access** và **Public access prevention**. Kiểm tra thời hạn Soft Delete ở tab **Protection**.
2. Trong **Permissions**, tìm `veloaxis-media-dev` và kiểm tra role **Storage Object User**. Nếu chưa có, chọn **Grant access**, điền `veloaxis-media-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com` ở **New principals**, chọn **Storage Object User**, bấm **Save**.
3. Khi bàn giao, dùng **Grant access** cho email Google của từng thành viên. Cấp **Storage Object Viewer** cho người chỉ đọc, hoặc **Storage Object User** cho người cần thêm, sửa và xóa ảnh mẫu. Thành viên vào **Buckets** bằng Console có thể cần thêm quyền liệt kê bucket ở cấp project.
4. Trong **Objects → Upload**, tải một ảnh mẫu vào `smoke/<tên-riêng>/`, mở hoặc tải xuống để đối chiếu tệp, rồi xóa đúng object vừa tạo. Thử bằng danh tính thành viên cần kiểm tra để xác nhận quyền thực tế.
5. Khi bootstrap backend, đặt `GCS_BUCKET` theo bucket đã ghi và dùng [Application Default Credentials](https://docs.cloud.google.com/docs/authentication/provide-credentials-adc) với danh tính dev đã được cấp quyền. Sau khi cấu hình danh tính runtime, kiểm tra lại thao tác object bằng chính runtime đó.

Thao tác Console kiểm tra quyền trên bucket. Kiểm tra signed GET và quyền cấp link thực hiện theo [Integration Design](../architecture/integration-design.md#2-gcs) sau khi có adapter.

## 6. Chạy dự án

Chạy các lệnh từ root monorepo. Sao chép mẫu của từng thành phần nếu chưa có file local:

| File mẫu | File local | Cấu hình |
|---|---|---|
| `backend/.env.example` | `backend/.env` | Backend, Alembic, Cloud SQL, GCS, session cookies, serverless URLs và OAuth |
| `backend/.env.test.example` | `backend/.env.test` | Docker Compose PostgreSQL test cô lập (`veloaxis_test`) |
| `frontend/apps/storefront/.env.example` | `frontend/apps/storefront/.env` | Proxy Vite và chế độ catalog Storefront |
| `frontend/apps/backoffice/.env.example` | `frontend/apps/backoffice/.env` | Proxy Vite và liên kết về Storefront |
| `functions/payment/.env.example` | `functions/payment/.env` | Local test cho Checkout & Webhook Functions (production dùng Secret Manager) |
| `functions/send-mail/.env.example` | `functions/send-mail/.env` | Local test cho Send-Mail Function (production dùng Secret Manager) |

Backend ưu tiên biến môi trường của tiến trình. Đặt thông tin xác thực và chuỗi kết nối DB trong env backend. Các function duy trì mẫu env riêng theo deployable.

Từ gốc repo, tạo PostgreSQL test riêng. Dùng mật khẩu và cổng khớp với `backend/.env.test` của Compose. Ứng dụng FastAPI chạy thử chỉ nhận URL test trong tiến trình do lệnh cuối khởi động.

```bash
make setup
cp -n backend/.env.test.example backend/.env.test
make test-db-up
export APP_ENV=test
export TEST_DATABASE_URL=postgresql://veloaxis_test:veloaxis_local_only@127.0.0.1:25432/veloaxis_test
export PUBLIC_WEB_URL=http://127.0.0.1:5173 BACKOFFICE_URL=http://127.0.0.1:5180
export MAIL_FUNCTION_URL= CHECKOUT_FUNCTION_URL= OLLAMA_URL=
(
  set -e
  cd backend
  uv run --locked python -m scripts.isolated_db
  uv run --locked python -m scripts.seed_erd_v7 --test
  uv run --locked pytest
) && DATABASE_URL="$TEST_DATABASE_URL" make dev-api
```

DB test cũ đã khởi tạo bằng SQL nhưng thiếu revision cần đối chiếu trước khi chạy. Xem [quy trình migration](database-migration.md). Không chạy seed trên Cloud SQL.

Chạy `make dev-storefront` tại terminal thứ hai và `make dev-backoffice` tại terminal thứ ba. Mở [cửa hàng](http://127.0.0.1:5173) và [đăng nhập nội bộ](http://127.0.0.1:5180/login). `make dev-web` vẫn mở Storefront. Có thể thêm `VELOAXIS_API_TARGET=http://127.0.0.1:5210` trước mỗi lệnh nếu FastAPI local của bạn chạy ở 5210. Khởi động lại Vite và FastAPI khi thay đổi biến môi trường.

Dùng cùng tên host cho cả phiên thử. Hai cổng localhost dùng chung cookie jar. Vite lọc cookie phiên theo ứng dụng. Không đưa tài khoản hay secret vào biến `VITE_*`. Kiểm tra FastAPI tại `/api/v1/health/live` và `/docs` trên cổng API. Khi chạy ở chế độ dev có bản build tĩnh, FastAPI chỉ phục vụ thêm Storefront. Backoffice luôn chạy riêng.

## 7. Kiểm tra và phát triển tích hợp

| Lệnh | Kết quả |
|---|---|
| `make build-storefront`, `make build-backoffice` | Kiểm tra TypeScript và build riêng mỗi app |
| `make test-web-split` | Playwright dùng hai cổng 5273, 5280 và API giả lập. Cài trước với `npm --prefix tests/e2e ci` và `(cd tests/e2e && npx playwright install chromium)` |
| `make check` | Ruff, pytest và build hai app. Chỉ chạy với DB test cô lập qua `TEST_DATABASE_URL` |
| `make contracts` | Xuất OpenAPI và sinh lại kiểu TypeScript từ contract |
| `make storage-check` | Thử liệt kê object qua ADC với bucket đã cấu hình |
| `make dev-functions` | Khởi động HTTP mock tại `127.0.0.1:8081` |
| `make test-db-down` | Dừng PostgreSQL test |

Pytest chỉ dùng `TEST_DATABASE_URL` do tiến trình cung cấp. Thiếu biến thì bỏ qua các test cần DB. URL sai đích làm test thất bại. Chỉ chấp nhận PostgreSQL loopback với tên `veloaxis_test`, không chấp nhận tham số kết nối bổ sung. Hai test migration tạo và xóa DB tạm có tên ngẫu nhiên trên cùng PostgreSQL cô lập, tự bỏ qua nếu user không có CREATEDB. E2E account và voucher dùng lần lượt `ACCOUNT_E2E_DATABASE_URL` và `VOUCHERS_E2E_DATABASE_URL`, tên cố định `veloaxis_account03_e2e_test` và `veloaxis_vouchers04_e2e_test`. Scripts E2E sẽ dọn dữ liệu fixture riêng sau khi chạy Alembic.

Mock functions nhận các command Checkout và Send Mail theo JSON Schema. `POST /mock/payment-events` kiểm tra payload sự kiện đã chuẩn hóa cho phát triển local. Payload trả từ mock có `mock: true`. Mock chỉ chạy trên loopback, lưu phiên trong bộ nhớ và không gọi provider.

Stripe/Mailtrap được thử trên Google Cloud khi triển khai nghiệp vụ. Luồng E2E dùng API dev được deploy cùng phiên bản schema/contracts; webhook không trỏ về localhost. Local mock không được coi là thanh toán hoặc email thật. Google/Facebook test callback phải đăng ký chính xác; nếu localhost không đáp ứng điều kiện provider, dùng origin HTTPS dev đã cấu hình.

## 8. Kiểm tra trình duyệt

Cài dependencies trong `tests/e2e`, chạy `npx playwright install chromium` rồi `npm test` trong thư mục đó. Playwright tự chạy FastAPI và Vite local để mở trang VeloAxis và gọi health API qua proxy. `E2E_BASE_URL` có thể trỏ tới môi trường kiểm thử khác đã được cấp quyền.
