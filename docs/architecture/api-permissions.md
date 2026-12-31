# Ma trận phân quyền API FastAPI của VeloAxis

Đối chiếu quyền trên [ERD v9](erd-v9/ERD-v9.md) với các router FastAPI. Tổng cộng **145 thao tác**, trong đó có **143 thao tác trong OpenAPI** và **2 route ẩn** là `/internal/v1/payment-events` xác thực dịch vụ OIDC và `/api/v1/auth/staff/activate` tương thích ngược. Kiểm chứng tự động qua `backend/tests/unit/test_api_permissions.py`.

## Quy ước đọc bảng

- ✅ / ✓: Có quyền trên phạm vi toàn hệ thống hoặc công khai.
- ❌ / —: Không có quyền (`401` chưa đăng nhập hoặc `403`/`404` không đủ quyền).
- 👤 / **Riêng**: Chỉ dữ liệu cá nhân của chính phiên hiện tại.
- 📋 / **Giao**: Chỉ dữ liệu được phân công cho nhân viên `STAFF` (`ADMIN` xem toàn bộ).
- 🌐 / **Mở**: Cho phép bắt đầu luồng công khai, vẫn kiểm tra điều kiện token/OTP/OAuth/CORS của từng thao tác.

## Các điểm kiểm soát bảo mật đã áp dụng

1. **Thanh toán nội bộ (`POST /internal/v1/payment-events`):** Đã gắn dependency `require_payment_webhook_service` tại [service_auth.py](../../backend/app/core/service_auth.py) xác minh Google OIDC Bearer JWT (email service account khớp `PAYMENT_WEBHOOK_SERVICE_ACCOUNT`, `email_verified=true`, audience khớp `PAYMENT_EVENT_AUDIENCE`/`PUBLIC_API_URL`). Ẩn khỏi OpenAPI công khai và chặn ở proxy web. Không có endpoint cho ADMIN tự xác nhận Stripe đã thu tiền.
2. Cả `GET /api/v1/media/{asset_id}/url` và `/raw` yêu cầu ảnh còn ở trạng thái `READY`. Khách vãng lai chỉ xem ảnh đã gắn vào mục đang hiển thị công khai. Chủ tài khoản hoặc `ADMIN` có thể xem avatar riêng tư. Người mua và nhân viên được giao đơn có thể xem ảnh đã lưu trong lịch sử đơn của họ. `ADMIN` có thể xem trước ảnh. Truy cập ngoài phạm vi trả `404`. [Kiểm tra quyền Media](../../backend/app/modules/media/service.py)
3. **Đơn hàng và voucher theo phân công:** `STAFF` chỉ xử lý đơn được giao và chỉ xem/tạm dừng đợt voucher được giao; kiểm tra lại người phụ trách và `version` dưới khóa dòng khi ghi. `ADMIN` quản lý phân công, phát hành, tiếp tục, kết thúc và đối soát.
4. **Tách biệt tài khoản Khách hàng (`A01`) và Nội bộ (`G02`):** Cookie `veloaxis_session` và `veloaxis_internal_session` độc lập theo hai origin (`PUBLIC_WEB_URL` vs `BACKOFFICE_URL`). Chỉ `ADMIN` tạo/mời `STAFF`, kích hoạt bắt buộc mã mời hợp lệ `G03`. Không cấp quyền mua hàng hay OAuth cho tài khoản nội bộ.
5. **Chatbot:** Khách vãng lai và User dùng `/api/v1/chat` (cookie khách vãng lai hoặc phiên khách hàng); cookie nội bộ không đọc được lịch sử chat khách hàng. `/api/v1/admin/chat` chỉ dành cho `ADMIN`.

---

## Quyền khóa tài khoản khách hàng

Chỉ ADMIN được chuyển tài khoản khách hàng giữa `ACTIVE` và `SUSPENDED` qua `PATCH /api/v1/admin/customers/{customer_id}`. Không dùng thao tác này để khôi phục `REVOKED`, đổi vai trò hay sửa tài khoản nội bộ. Chưa có màn hình quản lý.

- FastAPI kiểm tra quyền, khóa dòng khách hàng, kiểm tra phiên bản, yêu cầu lý do và ghi nhật ký người thực hiện cùng trạng thái trước và sau.
- Khi khóa, thu hồi các phiên và mã xác thực còn hiệu lực trong cùng giao dịch. Mở khóa yêu cầu đăng nhập lại. Giữ lịch sử đơn và thanh toán.
- Kiểm thử nghiệm thu phải từ chối khách, USER và STAFF. Hiện tại `get_current_customer` đã từ chối phiên của tài khoản bị khóa hoặc thu hồi, kể cả khi cookie còn hạn.

## 1. Tổng hợp ma trận quyền theo nhóm nghiệp vụ

### 1.1. Authentication và Account

| API / Nghiệp vụ | Guest | User | Staff | Admin |
|---|:---:|:---:|:---:|:---:|
| Đăng ký khách hàng | 🌐 | 🌐 | 🌐 | 🌐 |
| Đăng nhập khách hàng | 🌐 | 🌐 | 🌐 | 🌐 |
| Google/Facebook OAuth | 🌐 | 🌐 | 🌐 | 🌐 |
| Đăng nhập nội bộ | 🌐 | 🌐 | 🌐 | 🌐 |
| Kích hoạt tài khoản bằng token mời | 🌐 | 🌐 | 🌐 | 🌐 |
| Xem, sửa hồ sơ khách | ❌ | 👤 | ❌ | ❌ |
| Xem hồ sơ nội bộ | ❌ | ❌ | 👤 | 👤 |
| Đổi mật khẩu khách hàng | ❌ | 👤 | ❌ | ❌ |
| Đổi mật khẩu nội bộ | ❌ | ❌ | 👤 | 👤 |
| Liên kết tài khoản Social | ❌ | 👤 | ❌ | ❌ |
| Quản lý sổ địa chỉ | ❌ | 👤 | ❌ | ❌ |
| Quản lý yêu thích | ❌ | 👤 | ❌ | ❌ |
| Upload ảnh đại diện | ❌ | 👤 | 👤 | 👤 |

### 1.2. Sản phẩm và kho hàng

| API / Nghiệp vụ | Guest | User | Staff | Admin |
|---|:---:|:---:|:---:|:---:|
| GET sản phẩm | ✅ | ✅ | ✅ | ✅ |
| GET chi tiết sản phẩm | ✅ | ✅ | ✅ | ✅ |
| GET danh mục, thương hiệu | ✅ | ✅ | ✅ | ✅ |
| GET biến thể SKU | ✅ | ✅ | ✅ | ✅ |
| GET danh sách sản phẩm quản trị | ❌ | ❌ | ❌ | ✅ |
| POST tạo sản phẩm | ❌ | ❌ | ❌ | ✅ |
| PATCH sản phẩm | ❌ | ❌ | ❌ | ✅ |
| Công khai, ẩn, ngừng bán | ❌ | ❌ | ❌ | ✅ |
| Tạo, sửa SKU | ❌ | ❌ | ❌ | ✅ |
| Thay đổi giá bán | ❌ | ❌ | ❌ | ✅ |
| Quản lý hình ảnh sản phẩm | ❌ | ❌ | ❌ | ✅ |
| Tra cứu tồn kho nội bộ | ❌ | ❌ | ✅ | ✅ |
| Xem số lượng giữ theo đơn | ❌ | ❌ | 📋 | ✅ |
| Đối chiếu số đếm thực tế | ❌ | ❌ | ✅ | ✅ |
| Lập phiếu kiểm kê | ❌ | ❌ | ✅ | ❌ |
| Xem danh sách và chi tiết phiếu kiểm kê | ❌ | ❌ | 👤 | ✅ |
| Duyệt hoặc từ chối phiếu kiểm kê của người khác | ❌ | ❌ | ❌ | ✅ |
| Tra lịch sử biến động kho và người thực hiện | ❌ | ❌ | ❌ | ✅ |
| Báo cáo chênh lệch kho | ❌ | ❌ | ✅ | ✅ |
| Điều chỉnh số lượng tồn kho | ❌ | ❌ | ❌ | ✅ |

### 1.3. Voucher và khuyến mãi

| API / Nghiệp vụ | Guest | User | Staff | Admin |
|---|:---:|:---:|:---:|:---:|
| Xem khuyến mãi công khai | ✅ | ✅ | ✅ | ✅ |
| Thu thập voucher | ❌ | 👤 | ❌ | ❌ |
| Xem ví voucher | ❌ | 👤 | ❌ | ❌ |
| Kiểm tra voucher khi mua | ❌ | 👤 | ❌ | ❌ |
| Tạo chương trình voucher | ❌ | ❌ | ❌ | ✅ |
| Chỉnh sửa chương trình nháp | ❌ | ❌ | ❌ | ✅ |
| Tái sử dụng chương trình | ❌ | ❌ | ❌ | ✅ |
| Tạo đợt phát hành | ❌ | ❌ | ❌ | ✅ |
| Chọn khách hàng thân thiết | ❌ | ❌ | ❌ | ✅ |
| Phát hành voucher | ❌ | ❌ | ❌ | ✅ |
| Phân công nhân viên quản lý | ❌ | ❌ | ❌ | ✅ |
| Theo dõi đợt phát hành | ❌ | ❌ | 📋 | ✅ |
| Tạm dừng đợt phát hành | ❌ | ❌ | 📋 | ✅ |
| Tiếp tục hoặc kết thúc đợt | ❌ | ❌ | ❌ | ✅ |

### 1.4. Đơn hàng và thanh toán

| API / Nghiệp vụ | Guest | User | Staff | Admin |
|---|:---:|:---:|:---:|:---:|
| Tính báo giá Checkout | ❌ | 👤 | ❌ | ❌ |
| Tạo đơn hàng | ❌ | 👤 | ❌ | ❌ |
| Khởi tạo Stripe Checkout | ❌ | 👤 | ❌ | ❌ |
| Xem đơn hàng cá nhân | ❌ | 👤 | ❌ | ❌ |
| Hủy đơn cá nhân đủ điều kiện | ❌ | 👤 | ❌ | ❌ |
| Xem đơn hàng vận hành | ❌ | ❌ | 📋 | ✅ |
| Xem chi tiết đơn vận hành | ❌ | ❌ | 📋 | ✅ |
| Chuyển trạng thái giao hàng | ❌ | ❌ | 📋 | ✅ |
| Báo cáo sự cố đơn hàng | ❌ | ❌ | 📋 | ✅ |
| Phân công đơn hàng | ❌ | ❌ | ❌ | ✅ |
| Hủy đơn vận hành | ❌ | ❌ | ❌ | ✅ |
| Đối soát thanh toán | ❌ | ❌ | ❌ | ✅ |
| Tự xác nhận Stripe đã thu tiền | ❌ | ❌ | ❌ | ❌ |
| Xử lý sự cố | ❌ | ❌ | ❌ | ✅ |

### 1.5. Nhân sự, báo cáo và AI

| API / Nghiệp vụ | Guest | User | Staff | Admin |
|---|:---:|:---:|:---:|:---:|
| Xem danh sách nhân viên | ❌ | ❌ | ❌ | ✅ |
| Tạo nhân viên | ❌ | ❌ | ❌ | ✅ |
| Gửi lại thư mời kích hoạt | ❌ | ❌ | ❌ | ✅ |
| Khóa, thu hồi tài khoản Staff | ❌ | ❌ | ❌ | ✅ |
| Chatbot tư vấn công khai | ✅ | ✅ | ✅ | ✅ |
| Lịch sử chat khách hàng | 👤 | 👤 | ❌ | ❌ |
| Chatbot quản trị | ❌ | ❌ | ❌ | ✅ |
| Báo cáo toàn cửa hàng và xuất CSV | ❌ | ❌ | ❌ | ✅ |
| Xem Audit Log | ❌ | ❌ | ❌ | ✅ |

---

## 2. Chi tiết các thao tác FastAPI (kèm liên kết mã nguồn)

### 2.1. Sản phẩm, kho, ảnh và tiện ích công khai

| Phương thức và đường dẫn | Khách | USER | STAFF | ADMIN | Phạm vi và mã nguồn |
|---|:---:|:---:|:---:|:---:|---|
| `GET /api/v1/health/live` | Mở | Mở | Mở | Mở | [Công khai](../../backend/app/api/health.py#L17) |
| `GET /api/v1/health/ready` | Mở | Mở | Mở | Mở | [Công khai](../../backend/app/api/health.py#L22) |
| `GET /api/v1/locations` | Mở | Mở | Mở | Mở | [Công khai](../../backend/app/modules/users/account_router.py#L18) |
| `GET /api/v1/categories` | Mở | Mở | Mở | Mở | [Công khai](../../backend/app/modules/catalog/router.py#L32) |
| `GET /api/v1/brands` | Mở | Mở | Mở | Mở | [Công khai](../../backend/app/modules/catalog/router.py#L37) |
| `GET /api/v1/products` | Mở | Mở | Mở | Mở | [Công khai](../../backend/app/modules/catalog/router.py#L42) |
| `GET /api/v1/products/{slug}` | Mở | Mở | Mở | Mở | [Công khai](../../backend/app/modules/catalog/router.py#L54) |
| `GET /api/v1/variants` | Mở | Mở | Mở | Mở | [Công khai](../../backend/app/modules/catalog/router.py#L62) |
| `GET /api/v1/staff/inventory` | — | — | ✓ | ✓ | [Tra theo SKU, mã vạch, tên, mã mẫu và ngưỡng khả dụng](../../backend/app/modules/inventory/router.py#L39) |
| `GET /api/v1/staff/inventory/{variant_id}/reservations` | — | — | Giao | ✓ | [Các đơn đang giữ SKU, giới hạn theo người phụ trách](../../backend/app/modules/inventory/router.py#L52) |
| `GET /api/v1/staff/inventory/{variant_id}/count-preview` | — | — | ✓ | ✓ | [Xem chênh lệch, không ghi số tồn](../../backend/app/modules/inventory/router.py#L62) |
| `GET /api/v1/staff/inventory/stocktakes` | — | — | Riêng | ✓ | [Tra phiếu theo mã và trạng thái](../../backend/app/modules/inventory/router.py#L91) |
| `GET /api/v1/staff/inventory/stocktakes/{stocktake_id}` | — | — | Riêng | ✓ | [Đối chiếu từng SKU và biến động](../../backend/app/modules/inventory/router.py#L101) |
| `POST /api/v1/staff/inventory/stocktakes` | — | — | ✓ | — | [Lập phiếu chờ duyệt](../../backend/app/modules/inventory/router.py#L106) |
| `POST /api/v1/admin/inventory/stocktakes/{stocktake_id}/review` | — | — | — | ✓ | [Duyệt toàn phiếu hoặc từ chối kèm lý do](../../backend/app/modules/inventory/router.py#L114) |
| `GET /api/v1/admin/inventory/movements` | — | — | — | ✓ | [Biến động BDK, phiếu PKK, SKU, đơn và người thực hiện](../../backend/app/modules/inventory/router.py#L72) |
| `POST /api/v1/staff/inventory/{variant_id}/issues` | — | — | ✓ | ✓ | [Báo cáo chênh lệch kho](../../backend/app/modules/operations/router.py#L25) |
| `GET /api/v1/admin/categories` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L71) |
| `POST /api/v1/admin/categories` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L76) |
| `PATCH /api/v1/admin/categories/{id}` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L83) |
| `GET /api/v1/admin/brands` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L88) |
| `POST /api/v1/admin/brands` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L93) |
| `PATCH /api/v1/admin/brands/{id}` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L98) |
| `GET /api/v1/admin/products` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L103) |
| `GET /api/v1/admin/products/{id}` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L122) |
| `POST /api/v1/admin/products` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L127) |
| `PATCH /api/v1/admin/products/{id}` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L134) |
| `POST /api/v1/admin/products/{id}/publish` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L139) |
| `POST /api/v1/admin/products/{id}/hide` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L144) |
| `POST /api/v1/admin/products/{id}/discontinue` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L149) |
| `POST /api/v1/admin/products/{id}/variants` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L156) |
| `PATCH /api/v1/admin/variants/{id}` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L166) |
| `PUT /api/v1/admin/products/{id}/images` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/catalog/router.py#L171) |
| `POST /api/v1/admin/variants/{id}/stock-adjustments` | — | — | — | ✓ | [Điều chỉnh trực tiếp từng SKU, độc lập với việc duyệt phiếu](../../backend/app/modules/inventory/router.py#L81) |

### 2.2. Tài khoản, nhân sự và hồ sơ

| Phương thức và đường dẫn | Khách | USER | STAFF | ADMIN | Phạm vi và mã nguồn |
|---|:---:|:---:|:---:|:---:|---|
| `POST /api/v1/auth/register/send-otp` | Mở | Mở | Mở | Mở | [Luồng khách hàng](../../backend/app/modules/auth/router.py#L139) |
| `POST /api/v1/auth/password/forgot` | Mở | Mở | Mở | Mở | [Luồng khách hàng](../../backend/app/modules/auth/router.py#L149) |
| `POST /api/v1/auth/password/reset` | Mở | Mở | Mở | Mở | [Luồng khách hàng · cần token](../../backend/app/modules/auth/router.py#L169) |
| `POST /api/v1/auth/register` | Mở | Mở | Mở | Mở | [Luồng khách hàng · cần OTP](../../backend/app/modules/auth/router.py#L179) |
| `POST /api/v1/auth/login` | Mở | Mở | Mở | Mở | [Luồng khách hàng](../../backend/app/modules/auth/router.py#L203) |
| `GET /api/v1/auth/providers` | Mở | Mở | Mở | Mở | [Luồng khách hàng](../../backend/app/modules/auth/router.py#L229) |
| `GET /api/v1/auth/{provider}` | Mở | Mở | Mở | Mở | [Đăng nhập/đăng ký; liên kết cần phiên khách](../../backend/app/modules/auth/router.py#L238) |
| `GET /api/v1/auth/{provider}/callback` | Mở | Mở | Mở | Mở | [Đăng nhập/đăng ký; liên kết cần phiên khách](../../backend/app/modules/auth/router.py#L280) |
| `POST /api/v1/auth/logout` | Mở | Mở | Mở | Mở | [Chỉ thu hồi phiên khách](../../backend/app/modules/auth/router.py#L321) |
| `POST /api/v1/internal/auth/login` | Mở | Mở | Mở | Mở | [Luồng nội bộ](../../backend/app/modules/auth/router.py#L342) |
| `POST /api/v1/internal/auth/logout` | Mở | Mở | Mở | Mở | [Chỉ thu hồi phiên nội bộ](../../backend/app/modules/auth/router.py#L373) |
| `POST /api/v1/internal/auth/password/forgot` | Mở | Mở | Mở | Mở | [Luồng nội bộ](../../backend/app/modules/auth/router.py#L392) |
| `POST /api/v1/internal/auth/password/reset` | Mở | Mở | Mở | Mở | [Luồng nội bộ · cần token](../../backend/app/modules/auth/router.py#L413) |
| `GET /api/v1/me` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/users/router.py#L14) |
| `PATCH /api/v1/me` | — | Riêng | — | — | [Tên, điện thoại và bổ sung email lần đầu](../../backend/app/modules/users/router.py#L41) |
| `GET /api/v1/internal/me` | — | — | Riêng | Riêng | [Phiên nội bộ còn hiệu lực](../../backend/app/modules/users/router.py#L36) |
| `DELETE /api/v1/me/social/{provider}` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/auth/security_router.py#L56) |
| `POST /api/v1/me/password/send-otp` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/auth/security_router.py#L65) |
| `POST /api/v1/me/password` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/auth/security_router.py#L77) |
| `POST /api/v1/me/email/verification` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/auth/security_router.py#L89) |
| `POST /api/v1/me/email/verify` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/auth/security_router.py#L101) |
| `POST /api/v1/internal/me/password` | — | — | Riêng | Riêng | [Phiên nội bộ còn hiệu lực](../../backend/app/modules/auth/security_router.py#L110) |
| `GET /api/v1/me/addresses` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/users/account_router.py#L23) |
| `POST /api/v1/me/addresses` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/users/account_router.py#L30) |
| `PUT /api/v1/me/addresses/{address_id}` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/users/account_router.py#L42) |
| `PUT /api/v1/me/addresses/{address_id}/default` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/users/account_router.py#L53) |
| `DELETE /api/v1/me/addresses/{address_id}` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/users/account_router.py#L64) |
| `GET /api/v1/me/favorites` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/users/account_router.py#L74) |
| `POST /api/v1/me/favorites/{variant_id}` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/users/account_router.py#L81) |
| `DELETE /api/v1/me/favorites/{variant_id}` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/users/account_router.py#L91) |
| `GET /api/v1/admin/staff` | — | — | — | ✓ | [Chỉ quản lý nhân viên STAFF](../../backend/app/modules/staff/router.py#L33) |
| `POST /api/v1/admin/staff` | — | — | — | ✓ | [Chỉ quản lý nhân viên STAFF](../../backend/app/modules/staff/router.py#L45) |
| `POST /api/v1/admin/staff/{staff_id}/invitations` | — | — | — | ✓ | [Chỉ quản lý nhân viên STAFF](../../backend/app/modules/staff/router.py#L62) |
| `PATCH /api/v1/admin/staff/{staff_id}` | — | — | — | ✓ | [Chỉ quản lý nhân viên STAFF](../../backend/app/modules/staff/router.py#L79) |
| `GET /api/v1/admin/customers` | — | — | — | ✓ | [Quản lý khách hàng](../../backend/app/modules/users/admin_router.py#L23) |
| `GET /api/v1/admin/customers/{customer_id}` | — | — | — | ✓ | [Quản lý khách hàng](../../backend/app/modules/users/admin_router.py#L37) |
| `GET /api/v1/admin/customers/{customer_id}/orders` | — | — | — | ✓ | [Lịch sử mua theo ID khách](../../backend/app/modules/users/admin_router.py#L46) |
| `PATCH /api/v1/admin/customers/{customer_id}` | — | — | — | ✓ | [Khóa, mở khóa; CSRF, version, lý do](../../backend/app/modules/users/admin_router.py#L61) |
| `GET /api/v1/admin/staff/{staff_id}` | — | — | — | ✓ | [Chỉ quản lý nhân viên STAFF](../../backend/app/modules/staff/router.py#L46) |
| `PATCH /api/v1/me/avatar` | — | Riêng | — | — | [Tài khoản khách hiện tại](../../backend/app/modules/users/router.py#L51) |
| `POST /api/v1/internal/auth/staff/activate` | Mở | Mở | Mở | Mở | [Token mời STAFF](../../backend/app/modules/staff/router.py#L95) |
| `POST /api/v1/auth/staff/activate` | Mở | Mở | Mở | Mở | [Token mời STAFF (tương thích, ẩn OpenAPI)](../../backend/app/modules/staff/router.py#L104) |
| `POST /api/v1/media` | — | Riêng | Riêng | ✓ | [Avatar cá nhân; ADMIN thêm ảnh danh mục/thương hiệu/sản phẩm](../../backend/app/modules/media/router.py#L44) |
| `GET /api/v1/media/{asset_id}/url` | Mở | Mở | Mở | Mở | [Công khai cho PUBLIC_CATALOG; avatar PRIVATE kiểm tra chủ/ADMIN](../../backend/app/modules/media/router.py#L153) |
| `GET /api/v1/media/{asset_id}/raw` | Mở | Mở | Mở | Mở | [Công khai cho PUBLIC_CATALOG; avatar PRIVATE kiểm tra chủ/ADMIN](../../backend/app/modules/media/router.py#L172) |

### 2.3. Khuyến mãi và ví voucher

| Phương thức và đường dẫn | Khách | USER | STAFF | ADMIN | Phạm vi và mã nguồn |
|---|:---:|:---:|:---:|:---:|---|
| `GET /api/v1/promotions` | Mở | Mở | Mở | Mở | [Công khai, cá nhân hóa theo phiên khách](../../backend/app/modules/vouchers/router.py#L64) |
| `GET /api/v1/promotions/{release_id}` | Mở | Mở | Mở | Mở | [Công khai, cá nhân hóa theo phiên khách](../../backend/app/modules/vouchers/router.py#L74) |
| `POST /api/v1/promotions/{release_id}/claim` | — | Riêng | — | — | [Ví khách hàng](../../backend/app/modules/vouchers/router.py#L85) |
| `GET /api/v1/me/vouchers` | — | Riêng | — | — | [Ví khách hàng](../../backend/app/modules/vouchers/router.py#L104) |
| `POST /api/v1/vouchers/validate` | — | Riêng | — | — | [Ví khách hàng](../../backend/app/modules/vouchers/router.py#L115) |
| `GET /api/v1/admin/voucher-programs` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L124) |
| `POST /api/v1/admin/voucher-programs` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L139) |
| `GET /api/v1/admin/voucher-programs/{program_id}` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L153) |
| `PATCH /api/v1/admin/voucher-programs/{program_id}` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L162) |
| `POST /api/v1/admin/voucher-programs/{program_id}/releases` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L176) |
| `GET /api/v1/admin/voucher-releases` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L193) |
| `GET /api/v1/admin/voucher-releases/{release_id}` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L206) |
| `PATCH /api/v1/admin/voucher-releases/{release_id}` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L215) |
| `PATCH /api/v1/admin/voucher-releases/{release_id}/assignment` | — | — | — | ✓ | [Phân công cho STAFF hoạt động](../../backend/app/modules/vouchers/router.py#L232) |
| `POST /api/v1/admin/voucher-releases/{release_id}/audience-preview` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L249) |
| `POST /api/v1/admin/voucher-releases/{release_id}/publish` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L260) |
| `POST /api/v1/admin/voucher-releases/{release_id}/resume` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L284) |
| `POST /api/v1/admin/voucher-releases/{release_id}/end` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/vouchers/router.py#L308) |
| `GET /api/v1/operations/voucher-releases` | — | — | Giao | ✓ | [Theo người phụ trách với STAFF](../../backend/app/modules/vouchers/router.py#L332) |
| `GET /api/v1/operations/voucher-releases/{release_id}` | — | — | Giao | ✓ | [Theo người phụ trách với STAFF](../../backend/app/modules/vouchers/router.py#L345) |
| `POST /api/v1/operations/voucher-releases/{release_id}/pause` | — | — | Giao | ✓ | [Theo người phụ trách với STAFF](../../backend/app/modules/vouchers/router.py#L358) |

### 2.4. Đơn hàng, thanh toán và sự cố

| Phương thức và đường dẫn | Khách | USER | STAFF | ADMIN | Phạm vi và mã nguồn |
|---|:---:|:---:|:---:|:---:|---|
| `GET /api/v1/me/cart` | — | Riêng | — | — | Giỏ tài khoản |
| `POST /api/v1/me/cart/items` | — | Riêng | — | — | Giỏ tài khoản |
| `PATCH /api/v1/me/cart/items/{variant_id}` | — | Riêng | — | — | Giỏ tài khoản |
| `DELETE /api/v1/me/cart/items/{variant_id}` | — | Riêng | — | — | Giỏ tài khoản |
| `PATCH /api/v1/me/cart/selection` | — | Riêng | — | — | Giỏ tài khoản |
| `DELETE /api/v1/me/cart` | — | Riêng | — | — | Giỏ tài khoản |
| `POST /api/v1/me/cart/merge` | — | Riêng | — | — | Giỏ tài khoản |
| `POST /api/v1/admin/orders/{order_id}/cod-confirmation` | — | — | — | ✓ | Vận hành đơn, thanh toán |
| `POST /api/v1/admin/orders/{order_id}/delivery-failures` | — | — | — | ✓ | Vận hành đơn, thanh toán |
| `POST /api/v1/admin/orders/{order_id}/return-inspection` | — | — | — | ✓ | Vận hành đơn, thanh toán |
| `POST /api/v1/admin/payments/{payment_id}/refund` | — | — | — | ✓ | Vận hành đơn, thanh toán |
| `POST /api/v1/checkout/quote` | — | Riêng | — | — | [Báo giá theo phiên, đối chiếu X-Expected-Customer-Id](../../backend/app/modules/orders/customer_router.py#L72) |
| `POST /api/v1/orders` | — | Riêng | — | — | [Idempotency-Key, X-Expected-Customer-Id và phiên bản địa chỉ đã lưu](../../backend/app/modules/orders/customer_router.py#L90) |
| `GET /api/v1/orders` | — | Riêng | — | — | [Đơn của khách, gồm bộ lọc status_group=history](../../backend/app/modules/orders/customer_router.py#L110) |
| `GET /api/v1/orders/{order_id}` | — | Riêng | — | — | [Đơn của khách](../../backend/app/modules/orders/customer_router.py#L136) |
| `POST /api/v1/orders/{order_id}/checkout` | — | Riêng | — | — | [Tạo hoặc tiếp tục phiên Stripe chưa có mâu thuẫn](../../backend/app/modules/orders/customer_router.py#L154) |
| `POST /api/v1/orders/{order_id}/cancel` | — | Riêng | — | — | [Hủy đơn khi đủ điều kiện an toàn](../../backend/app/modules/orders/customer_router.py#L182) |
| `GET /api/v1/staff/orders` | — | — | Giao | ✓ | [Theo người phụ trách với STAFF](../../backend/app/modules/orders/operations_router.py#L38) |
| `GET /api/v1/staff/orders/{order_id}` | — | — | Giao | ✓ | [Theo người phụ trách với STAFF](../../backend/app/modules/orders/operations_router.py#L57) |
| `POST /api/v1/staff/orders/{order_id}/transitions` | — | — | Giao | ✓ | [Theo trình tự giao hàng](../../backend/app/modules/orders/operations_router.py#L71) |
| `POST /api/v1/staff/orders/{order_id}/issues` | — | — | Giao | ✓ | [Báo sự cố đơn hàng](../../backend/app/modules/orders/operations_router.py#L92) |
| `GET /api/v1/admin/orders` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/orders/admin_router.py#L36) |
| `GET /api/v1/admin/orders/{order_id}` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/orders/admin_router.py#L50) |
| `PATCH /api/v1/admin/orders/{order_id}/assignment` | — | — | — | ✓ | [Phân công cho STAFF hoạt động](../../backend/app/modules/orders/admin_router.py#L62) |
| `POST /api/v1/admin/orders/{order_id}/transitions` | — | — | — | ✓ | [Theo trình tự giao hàng](../../backend/app/modules/orders/admin_router.py#L83) |
| `POST /api/v1/admin/orders/{order_id}/cancel` | — | — | — | ✓ | [Hủy đơn khi đủ điều kiện an toàn](../../backend/app/modules/orders/admin_router.py#L104) |
| `POST /api/v1/admin/payments/{payment_id}/reconcile` | — | — | — | ✓ | [Đối soát qua nhà cung cấp Stripe](../../backend/app/modules/orders/admin_router.py#L119) |
| `GET /api/v1/admin/issues` | — | — | — | ✓ | [Danh sách sự cố đơn/kho](../../backend/app/modules/operations/router.py#L43) |
| `PATCH /api/v1/admin/issues/{issue_id}` | — | — | — | ✓ | [Xử lý/đóng sự cố đơn/kho](../../backend/app/modules/operations/router.py#L53) |
| `POST /internal/v1/payment-events` | — | — | — | — | [Chỉ Webhook Function qua OIDC Service Auth (ẩn OpenAPI)](../../backend/app/modules/payments/events_router.py#L24) |

### 2.5. Chatbot, báo cáo và nhật ký

| Phương thức và đường dẫn | Khách | USER | STAFF | ADMIN | Phạm vi và mã nguồn |
|---|:---:|:---:|:---:|:---:|---|
| `POST /api/v1/chat` | Mở | Mở | Mở | Mở | [Phiên khách hoặc cookie khách vãng lai](../../backend/app/modules/chatbot/router.py#L59) |
| `GET /api/v1/chat/sessions/{session_id}` | 👤 | 👤 | — | — | [Đúng chủ phiên khách / cookie khách vãng lai](../../backend/app/modules/chatbot/router.py#L80) |
| `POST /api/v1/admin/chat` | — | — | — | ✓ | [Phiên tư vấn quản trị riêng](../../backend/app/modules/chatbot/router.py#L104) |
| `GET /api/v1/admin/support/conversations` | — | — | — | ✓ | [Mọi cuộc tư vấn, chỉ giám sát tin nhắn](api-design.md#8-tư-vấn-trực-tiếp), phân trang và tổng chưa đọc |
| `GET /api/v1/admin/support/conversations/{key}` | — | — | — | ✓ | Giám sát và phân công |
| `PATCH /api/v1/admin/support/conversations/{key}/assignment` | — | — | — | ✓ | Giám sát và phân công |
| `GET /api/v1/admin/support/conversations/{key}/messages` | — | — | — | ✓ | Giám sát và phân công |
| `GET /api/v1/staff/support/conversations` | — | — | ✓ | — | [Hàng chờ chung và các cuộc đang phụ trách](api-design.md#8-tư-vấn-trực-tiếp), phân trang và tổng chưa đọc |
| `GET /api/v1/staff/support/conversations/{key}` | — | — | ✓ | — | Chỉ cuộc ACTIVE đang được giao |
| `POST /api/v1/staff/support/conversations/{key}/accept` | — | — | ✓ | — | Chỉ nhận cuộc WAITING |
| `POST /api/v1/staff/support/conversations/{key}/close` | — | — | ✓ | — | Chỉ cuộc ACTIVE đang được giao |
| `GET /api/v1/staff/support/conversations/{key}/messages` | — | — | ✓ | — | Chỉ cuộc ACTIVE đang được giao |
| `POST /api/v1/staff/support/conversations/{key}/messages` | — | — | ✓ | — | Chỉ cuộc ACTIVE đang được giao |
| `PATCH /api/v1/staff/support/conversations/{key}/read` | — | — | ✓ | — | Chỉ cuộc ACTIVE đang được giao |
| `GET /api/v1/support/conversations` | 👤 | 👤 | — | — | [Đúng tài khoản hoặc cookie tư vấn](api-design.md#8-tư-vấn-trực-tiếp), phân trang và tổng chưa đọc |
| `POST /api/v1/support/conversations` | 👤 | 👤 | — | — | Đúng chủ hoặc cookie tư vấn |
| `GET /api/v1/support/conversations/{key}` | 👤 | 👤 | — | — | Đúng chủ hoặc cookie tư vấn |
| `POST /api/v1/support/conversations/{key}/close` | 👤 | 👤 | — | — | Đúng chủ hoặc cookie tư vấn |
| `GET /api/v1/support/conversations/{key}/messages` | 👤 | 👤 | — | — | Đúng chủ hoặc cookie tư vấn |
| `POST /api/v1/support/conversations/{key}/messages` | 👤 | 👤 | — | — | Đúng chủ hoặc cookie tư vấn |
| `PATCH /api/v1/support/conversations/{key}/read` | 👤 | 👤 | — | — | Đúng chủ hoặc cookie tư vấn |
| `POST /api/v1/chat/guest` | ✓ | ✓ | — | — | Cookie trước lần gửi đầu |
| `DELETE /api/v1/chat/sessions/{session_id}` | 👤 | 👤 | — | — | Lưu trữ đúng chủ |
| `GET /api/v1/admin/chat/sessions/{session_id}` | — | — | — | 👤 | Admin tạo phiên |
| `DELETE /api/v1/admin/chat/sessions/{session_id}` | — | — | — | 👤 | Admin tạo phiên |
| `GET /api/v1/admin/reports/summary` | — | — | — | ✓ | [Báo cáo theo kỳ và số liệu hiện tại](../../backend/app/modules/reporting/router.py#L23) |
| `GET /api/v1/admin/reports/export` | — | — | — | ✓ | [Xuất CSV cùng bộ lọc và cách tính](../../backend/app/modules/reporting/router.py#L28) |
| `GET /api/v1/admin/audit-logs` | — | — | — | ✓ | [Toàn cửa hàng](../../backend/app/modules/audit/router.py#L18) |

### Giỏ hàng cá nhân

Chỉ phiên Customer được gọi [bảy thao tác giỏ cá nhân](api-design.md#gio-hang). Khách vãng lai dùng giỏ cục bộ. Phiên Staff và Admin không cấp quyền đọc hoặc sửa giỏ khách hàng. Không có API tra giỏ theo ID khách.


### Task 05 · Theo dõi thư và thông báo cá nhân

| API | Khách vãng lai | Customer | Staff | Admin | Quy tắc |
|---|---|---|---|---|---|
| `GET /api/v1/admin/email-outbox` | — | — | — | Có | Lọc sự kiện, mã/ID nguồn, trạng thái, thời gian; phân trang; không payload |
| `GET /api/v1/admin/email-outbox/{delivery_id}` | — | — | — | Có | Email che bớt; không OTP/token |
| `GET /api/v1/admin/email-outbox/{delivery_id}/attempts` | — | — | — | Có | Phân trang từng lần thử |
| `POST /api/v1/admin/email-outbox/{delivery_id}/retry` | — | — | — | Có | CSRF; thất bại xác nhận, nguồn còn hiệu lực; audit |
| `GET /api/v1/admin/voucher-releases/{release_id}/recipients` | — | — | — | Có | Phân trang mọi kết quả chọn/cấp/bỏ qua |
| `GET /api/v1/operations/voucher-releases/{release_id}/recipients` | — | — | Được giao | Có | Sai phạm vi trả 404; email che bớt |
| `POST /api/v1/operations/voucher-releases/{release_id}/deliveries/{delivery_id}/retry` | — | — | Được giao | Có | CSRF; cùng đợt, voucher, email; không cấp thêm lượt |
| `GET /api/v1/me/notifications` | — | Riêng | — | — | Lọc chủ sở hữu, unread trước phân trang |
| `PATCH /api/v1/me/notifications/{notification_id}` | — | Riêng | — | — | CSRF; read=true; giữ thời điểm đọc đầu; sai chủ trả 404 |

`GET /api/v1/me/vouchers` trả `{items,total,page,page_size,counts}`; lọc chủ sở hữu và trạng thái hiệu lực trước phân trang. API retry trả PENDING sau khi commit; worker gửi ngoài transaction. Không gửi lại UNKNOWN/ACCEPTED; email xác thực/lời mời tiếp tục dùng luồng cấp lại riêng.
