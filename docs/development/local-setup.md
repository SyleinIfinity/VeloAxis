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

| Biến/nhóm cấu hình đề xuất | Nơi dùng |
|---|---|
| APP_ENV (dev/test/demo), DATABASE_URL | Backend/worker |
| PUBLIC_API_URL, PUBLIC_WEB_URL, PUBLIC_WEB_ORIGINS, API_PREFIX=/api/v1, SESSION_SECRET | Backend; xem [URL dịch vụ đã triển khai](../architecture/infrastructure-design.md#url-dịch-vụ-đã-triển-khai) |
| GCS_BUCKET | Tên thuần của [bucket ảnh shared dev](../architecture/infrastructure-design.md#bucket-ảnh-shared-dev), không có tiền tố `gs://` |
| GCS_SIGNER_SERVICE_ACCOUNT | Email service account ký URL, thiết lập khi tích hợp signed GET |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, FACEBOOK_APP_ID, FACEBOOK_APP_SECRET | Cấu hình OAuth phía backend khi tích hợp |
| CHECKOUT_FUNCTION_URL, MAIL_FUNCTION_URL, AI_SERVICE_URL | Backend/worker; service call có identity |
| INTEGRATION_MODE (mock/cloud) | Backend/test adapter |
| STRIPE_SECRET_KEY | Checkout Function |
| STRIPE_WEBHOOK_SECRET | Webhook Function |
| MAILTRAP_API_TOKEN, MAILTRAP_INBOX_ID | Mail Function |
| VITE_API_BASE_URL=/api/v1, API_UPSTREAM | Frontend; không secret (`API_UPSTREAM=https://veloaxis-api.liems.io.vn` cho Nginx Cloud Run) |

Bootstrap thống nhất tên biến trong mỗi .env.example; không lưu giá trị thật. Bảo vệ .env, token, DB credentials, TLS cert/private key; cấp quyền từng thành viên. ADC/impersonation được cấp IAM đúng bucket; không trao file key service account qua nhóm chat.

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
| `backend/.env.example` | `backend/.env` | Backend, Alembic, Cloud SQL và GCS |
| `backend/.env.test.example` | `backend/.env.test` | Docker Compose PostgreSQL test |
| `frontend/.env.example` | `frontend/.env` | Proxy local của Vite |

Backend ưu tiên biến môi trường của tiến trình. Đặt thông tin xác thực và chuỗi kết nối DB trong env backend. Các function duy trì mẫu env riêng theo deployable.

Để chạy với PostgreSQL test cô lập:

```bash
make setup
cp -n backend/.env.test.example backend/.env.test
make test-db-up
DATABASE_URL=postgresql://veloaxis_test:veloaxis_local_only@127.0.0.1:25432/veloaxis_test make dev-api
```

URL mẫu dùng đúng giá trị trong `backend/.env.test.example`. Nếu đổi mật khẩu hoặc cổng trong `backend/.env.test`, cập nhật URL tương ứng. Khi dùng Cloud SQL, đặt `DATABASE_URL` riêng trong `backend/.env` theo mục 4 và chạy `make dev-api`.

Trong terminal khác chạy `make dev-web` rồi mở `http://127.0.0.1:5173`. Vite proxy `/api/v1` đến `VELOAXIS_API_TARGET` trong `frontend/.env`, mặc định là `http://127.0.0.1:8000`. `GET /api/v1/health/live` kiểm tra tiến trình, `make db-check` kiểm tra kết nối DB qua readiness và `/docs` hiển thị OpenAPI của backend.

Catalog mặc định dùng API FastAPI. Cần schema PostgreSQL `0007` và phiên Admin cho các màn hình `/admin/products`, `/admin/categories` và `/admin/brands`. Chế độ preview dùng fixture khi đặt `VITE_CATALOG_MODE=fixture` trước khi khởi động Vite.

## 7. Kiểm tra và phát triển tích hợp

| Lệnh | Kết quả |
|---|---|
| `make check` | Ruff, pytest, ESLint, kiểm tra kiểu và build frontend |
| `make contracts` | Xuất OpenAPI và sinh lại kiểu TypeScript từ contract |
| `make storage-check` | Thử liệt kê object qua ADC với bucket đã cấu hình |
| `make dev-functions` | Khởi động HTTP mock tại `127.0.0.1:8081` |
| `make test-db-down` | Dừng PostgreSQL test |

Đặt `TEST_DATABASE_URL` trỏ đến PostgreSQL test cô lập khi muốn pytest chạy ca readiness với database thật. CI cung cấp database riêng. Alembic đã cấu hình và thư mục versions đang chờ migration nghiệp vụ đầu tiên sau khi schema được duyệt.

Mock functions nhận các command Checkout và Send Mail theo JSON Schema. `POST /mock/payment-events` kiểm tra payload sự kiện đã chuẩn hóa cho phát triển local. Payload trả từ mock có `mock: true`. Mock chỉ chạy trên loopback, lưu phiên trong bộ nhớ và không gọi provider.

Stripe/Mailtrap được thử trên Google Cloud khi triển khai nghiệp vụ. Luồng E2E dùng API dev được deploy cùng phiên bản schema/contracts; webhook không trỏ về localhost. Local mock không được coi là thanh toán hoặc email thật. Google/Facebook test callback phải đăng ký chính xác; nếu localhost không đáp ứng điều kiện provider, dùng origin HTTPS dev đã cấu hình.

## 8. Kiểm tra trình duyệt

Cài dependencies trong `tests/e2e`, chạy `npx playwright install chromium` rồi `npm test` trong thư mục đó. Playwright tự chạy FastAPI và Vite local để mở trang VeloAxis và gọi health API qua proxy. `E2E_BASE_URL` có thể trỏ tới môi trường kiểm thử khác đã được cấp quyền.
