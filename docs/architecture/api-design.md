# API Design

Đối chiếu [ma trận API và quyền](api-permissions.md) và [ranh giới module](module-boundaries.md) để xem toàn bộ route thực tế. Các bảng đặc tả bên dưới có cả API dự kiến.

Hợp đồng mức thiết kế P0. FastAPI/Pydantic → OpenAPI export → generated TypeScript client. Không sửa client generated. JSON Schema riêng cho commands/events liên dịch vụ; version v1. P1 thêm endpoint sau khi scope duyệt.

Đối chiếu [giao diện Admin](../design/admin-design.md#6-phạm-vi-demo-và-nghiệm-thu) khi tích hợp. `/admin/products/new` là đường dẫn React, thao tác tạo nháp dùng `POST /api/v1/admin/products`. Tìm đơn theo mã, lọc theo thanh toán, biểu đồ theo thời gian và cảnh báo tồn được mô phỏng trong nhiệm vụ UI. Khi nối dashboard, xem [quy ước báo cáo](#quy-ước-báo-cáo) cho các tham số và trường dữ liệu đã có ở backend.

## Trạng thái triển khai

FastAPI (`app/main.py`) có **145 thao tác API**. Trong đó, **143 thao tác OpenAPI** được xuất sang `contracts/openapi/openapi.json` và `frontend/packages/api-client/generated/schema.ts`. Hai thao tác ẩn gồm `POST /internal/v1/payment-events` xác thực dịch vụ bằng OIDC và `POST /api/v1/auth/staff/activate` để tương thích ngược. Mã nguồn sử dụng [ERD v9](erd-v9/ERD-v9.md) tại `0014_inventory_stocktakes`.

- **Tách hoàn toàn xác thực Khách hàng (`A01–A04`) & Nội bộ (`G01–G05`):**
  - Khách hàng: `/api/v1/auth/*` (đăng nhập, đăng ký OTP, Google/Facebook OAuth, quên/đặt lại mật khẩu) + `/api/v1/me` (trả `UserMe` với `customer_code KH-`, `role: "CUSTOMER"`), dùng cookie `veloaxis_session`.
  - Nội bộ (Staff/Admin): `/api/v1/internal/auth/login`, `/api/v1/internal/auth/logout`, `/api/v1/internal/auth/staff/activate`, `/api/v1/internal/auth/password/forgot`, `/api/v1/internal/auth/password/reset`, `/api/v1/internal/me` (trả `InternalMe` với `employee_code NV-/QT-`, `role: "STAFF" | "ADMIN"`), `/api/v1/internal/me/password`, dùng cookie tách biệt `veloaxis_internal_session`.
  - Phiên nội bộ không thể gọi API đặt hàng/voucher khách hàng (`401`); phiên khách hàng không thể gọi API `/staff/*` hay `/admin/*` (`401`); cùng một trình duyệt có thể đăng nhập đồng thời hai phiên độc lập.
- **Mã nghiệp vụ trả về trên DTO:** `UserMe.customer_code` (`KH-`), `InternalMe.employee_code` / `StaffDTO.employee_code` (`NV-` / `QT-`), `CategoryDTO.category_code` (`DM-`), `BrandDTO.brand_code` (`TH-`), `ProductSummaryDTO/DetailDTO.product_code` (`SP-`), `PublicVariantDTO.barcode`, `OrderDTO.number` (`VA-`), `PaymentAttemptDTO.transaction_code` (`GD-`), `VoucherProgramDTO.program_code` (`KM-`), `VoucherReleaseDTO.release_code` (`PH-`) & `promo_code`, `UserVoucherDTO.voucher_code` (`VX-`), `IssueDTO.issue_code` (`YC-`), `InventoryAdjustmentDTO.movement_code` (`BDK-`).
- **Sổ địa chỉ (`A05`):** `AddressInput` và `AddressDTO` hỗ trợ `recipient_name` và `recipient_phone` để đặt hàng cho người thân.
- **Nhật ký hệ thống (`F05`):** `AuditLogDTO` phân tách rõ `actor_type` (`CUSTOMER | INTERNAL | SYSTEM`), `customer_id`, `internal_account_id`, `actor_role`, `request_id`.

## 1. Quy ước

- Public/customer/staff/admin dùng prefix `/api/v1`; internal prefix `/internal/v1`, không proxy từ frontend. OpenAPI xuất với `title="VeloAxis API"`, `version="0.6.0"`; các route nội bộ và route tương thích cũ được đánh dấu `include_in_schema=False`.
- ID là chuỗi opaque với client, giữ ID catalog dạng text hiện có, UUID cho tài nguyên mới phù hợp; slug public product; VND integer, UTC ISO 8601; enum uppercase theo `database-design.md`. Pagination `page=1`, `page_size=20` (max `100`), sort allowlist và phân trang ở mức SQL (`OFFSET/LIMIT` + `COUNT(*)`), danh sách đơn hàng sắp theo `created_at DESC, id DESC`.
- Response resource trực tiếp; list `{items, page, page_size, total}`. `204` không body. Mọi phản hồi đều đính kèm header `X-Request-ID`.
- Error envelope thống nhất `{code, message, details?, request_id}` trên toàn bộ lỗi HTTP và validation (`app/core/exceptions.py`):
  - `400` request không hợp lệ, `401` chưa xác thực, `403` thiếu quyền, `404` resource không thấy/không thuộc quyền, `409` trạng thái/giá/tồn conflict, `422` `VALIDATION_ERROR`, `429` rate limit, `503` phụ thuộc lỗi.
  - Mọi lỗi `422` đều loại bỏ trường `input` gốc của Pydantic trên toàn bộ endpoint để không phản chiếu PII/mật khẩu, giữ danh sách `{loc, msg, type}` trong `details` (và tương thích `detail`). Không trả lỗi provider thô.
  - `frontend/packages/api-client/client.ts` parse đầy đủ `code`, `message`, `details`, `requestId` vào `ApiError`.
- Customer/Staff/Admin session cookie HttpOnly/Secure/SameSite phù hợp OAuth; CSRF cho mutation, kiểm tra origin. `GET /me` và `GET /internal/me` lấy quyền từ server. Session là điều kiện chung, áp dụng thêm [ma trận quyền](../requirements/roles-and-vouchers.md) theo nghiệp vụ. Callback OAuth và webhook có cơ chế xác thực riêng. Internal service auth tách user session.

## 2. Account/auth/media

| Method + path (prefix /api/v1) | Quyền | Input → Output |
|---|---|---|
| GET /auth/csrf | Public | → csrf_token (ràng buộc phiên/browser) |
| POST /auth/register/send-otp | Public | email → gửi mã 6 số, 409 nếu đã dùng, 429 kèm Retry-After nếu quá hạn mức. |
| POST /auth/register | Public | username, email, otp_code, password, confirm_password → 201 UserMe (CUSTOMER, full_name null, email_verified true) kèm cookie. Sai mã 400, dữ liệu không hợp lệ 422, username/email trùng 409. |
| POST /auth/password/forgot | Public | email → 200 với cùng thông báo dù email không khớp, không hợp lệ hoặc bị giới hạn. |
| POST /auth/password/reset | Public | token, new_password, confirm_password → 200, thu hồi mọi phiên và mã thay đổi mật khẩu. Liên kết không còn hiệu lực trả 400. |
| POST /auth/login | Public | username,password → UserMe + session |
| GET /auth/{provider} | Public hoặc Session | Google/Facebook, `intent=login` hoặc `register`, return_to nội bộ. `intent=link` yêu cầu phiên đăng nhập. |
| GET /auth/{provider}/callback | Public | Xác minh callback, lấy mục đích từ state đã lưu → [đăng ký, đăng nhập hoặc liên kết](integration-design.md#1-auth-googlefacebook). Liên kết thành công về `/account?linked={provider}`, danh tính đã thuộc tài khoản khác trả 409 |
| POST /auth/logout | Session | revoke → 204 |
| GET /me | Session | → UserMe |
| PATCH /me | Session + CSRF | Chỉ gửi `full_name` và `phone` thay đổi. Nếu tài khoản chưa có email, được bổ sung một lần và xác minh bằng OTP. Đổi hoặc xóa email đã có trả `409 EMAIL_READ_ONLY`, kể cả email chưa xác minh. Khi nhận lỗi này, web tải lại `GET /me`, hiển thị email đã lưu và giữ phần tên, điện thoại đang sửa nếu vẫn cùng tài khoản. Client cũ gửi lại cùng email sau chuẩn hóa vẫn giữ xác minh. |
| POST /me/email/verification | Session + CSRF | Gửi mã đến email hiện tại chưa xác minh. |
| POST /me/email/verify | Session + CSRF | otp_code → UserMe đã xác minh email. |
| DELETE /me/social/{provider} | Session + CSRF | → UserMe. Từ chối gỡ cách đăng nhập cuối cùng (400). |
| POST /me/password/send-otp | Session + CSRF | Gửi OTP đến email đã xác minh. |
| POST /me/password | Session + CSRF | otp_code, new_password, confirm_password → UserMe. Khi đã có mật khẩu cần current_password, khi đặt lần đầu có thể chọn new_username. Thu hồi các phiên khác. |
| POST /media | Session + CSRF | Multipart gồm file, purpose và target_id. Tạo hãng mới dùng `BRAND` và bỏ trống target_id. Avatar chọn phiên theo Origin đã được cho phép. → 201 MediaDTO |
| PATCH /me/avatar | Session | asset_id hoặc null → UserMe |
| GET /media/{id}/url | Public hoặc session | → id, url, expires_at; `redirect=true` trả 307 |
| GET /media/{id}/raw | Public hoặc session | → 307 tới URL GCS đã ký hoặc 200 với ảnh cũ phục vụ từ tệp |

Khi tải avatar, Origin Storefront yêu cầu phiên khách hàng và Origin Backoffice yêu cầu phiên nội bộ. Nếu Origin không xác định được ứng dụng, yêu cầu chỉ được chấp nhận khi có đúng một phiên hợp lệ. Hai phiên mà thiếu ngữ cảnh phân biệt trả `403`.

[Nhiệm vụ 02 của Bin](../team/mission/02-nguyen-luong-bin.md) bổ sung `has_password` và `linked_providers` (google/facebook) vào UserMe, cho phép full_name null. Giữ id, username, email, email_verified, phone, role, status, avatar_url và default_address. Các thao tác ghi cần phiên ở bảng trên dùng `X-Requested-With: VeloAxis` và kiểm tra Origin. Mã OTP theo email và mục đích có hiệu lực 5 phút, tối đa 5 lần sai. Giãn cách gửi 60 giây, tối đa 5 lượt mỗi giờ. Mã mới thay mã cũ.

`MediaDTO` gồm id, purpose, target_id, status, width, height, content_type, size_bytes và url. Backend đọc tối đa 5 MiB + 1 byte để kiểm tra giới hạn, nhận PNG, JPEG và WebP giải mã được với tổng tối đa 25 triệu pixel. Tệp lỗi trả 422, lỗi lưu tệp trả 503. Chỉ gắn ảnh `READY`; URL trả trong DTO trỏ về API, và API cấp URL GCS đã ký trong 15 phút sau khi kiểm tra quyền.

### Sổ địa chỉ và yêu thích — nhiệm vụ 03 Võ Hoàng Định

Phạm vi được giao tại [Mission 03](../team/mission/03-vo-hoang-dinh.md). Các mutation mới dưới đây và `/orders/{id}/cancel` yêu cầu session cùng header `X-Requested-With: VeloAxis`; kiểm tra Origin khi có và dùng CORS allowlist. Tiếp tục dùng auth/profile của Dũng.

| Method + path | Input → Output |
|---|---|
| GET /locations | Public → `Province[] {code,name,wards:[{code,name}]}`; mã tỉnh 2 chữ số, phường 5 chữ số dạng chuỗi. |
| GET /me/addresses | Session → `AddressDTO[]`, mặc định trước, rồi mới nhất. |
| POST /me/addresses | `address_line` (3–300), `province_code`, `ward_code` → 201 AddressDTO; địa chỉ đầu tự mặc định. |
| PUT /me/addresses/{address_id} | Cùng payload thêm → AddressDTO, chỉ chủ sở hữu. |
| DELETE /me/addresses/{address_id} | → 204; xóa mặc định chuyển sang địa chỉ mới nhất còn lại. |
| PUT /me/addresses/{address_id}/default | → AddressDTO; khóa user và partial unique index chống nhiều mặc định. |
| GET /me/favorites | Session → `FavoriteDTO[] {variant_id,product_slug,product_name,color,size,image,unit_price,list_price,in_stock}`. |
| POST /me/favorites/{variant_id} | → 204, lưu idempotent theo owner/SKU, SKU không tồn tại trả 404. |
| DELETE /me/favorites/{variant_id} | → 204, bỏ lưu idempotent. |

AddressDTO gồm `id,address_line,province_code,province_name,ward_code,ward_name,is_default,created_at`; GET/PATCH `/me` trả `default_address` tương ứng hoặc null. Danh mục lấy từ `PROVINCES_API_URL` v2 hai cấp (không district), timeout `PROVINCES_TIMEOUT_SECONDS`, cache mỗi process `PROVINCES_CACHE_TTL_SECONDS`. Mã số upstream được pad về chuỗi giữ số 0 đầu; dữ liệu trống/sai cấu trúc/hết cache mà provider lỗi trả 503, không ghi địa chỉ khi không xác minh được. Không gọi provider trong transaction DB.

Theo schema `Createdb.sql` hiện có, tên tỉnh/phường được giữ trong nhãn địa chỉ đầy đủ; favorites lấy giá hiện hành và chỉ công khai `in_stock` (stock trừ giữ hàng `held`), không trả tồn chính xác. Trường image dùng đường dẫn ảnh hiện có; GCS asset-only cần nối dịch vụ media đã xác thực khi tích hợp.

Các thao tác địa chỉ và yêu thích ở trên chỉ dành cho Customer. Giá `unit_price` hiển thị ở yêu thích bằng `list_price` cho catalog mới. Quyền hưởng voucher được tính khi báo giá.

### Tài khoản nhân viên và quyền vận hành

`UserMe.role` đích nhận `CUSTOMER`, `STAFF`, `ADMIN`. Xem [ma trận và quy trình](../requirements/roles-and-vouchers.md). FastAPI áp dụng dependency theo tác vụ và kiểm tra người được phân công ở service. Thiếu phiên trả 401, sai quyền 403, tài nguyên ngoài phạm vi 404. Không nhận role qua đăng ký hoặc sửa hồ sơ.

| Method + path | Quyền | Hợp đồng đích |
|---|---|---|
| GET /admin/staff, GET /admin/staff/{id} | Admin | StaffDTO gồm id, tên, username, email, status, version, hạn mời, tình trạng lời mời (PENDING, EXPIRED, ACTIVATED, REVOKED). Danh sách lọc q, status, phân trang |
| POST /admin/staff | Admin | full_name, username, email, Idempotency-Key → 201 StaffDTO ở INVITED và outbox. Trùng tài khoản khác trả 409 |
| POST /admin/staff/{id}/invitations | Admin | Gửi lại khi còn chờ, hủy mã cũ, 202 hoặc 429 |
| GET /admin/customers, GET /admin/customers/{id} | Admin | Mã khách, tên, username, email, số điện thoại, status, version. Danh sách lọc q (mã, tên, email), status, phân trang. Không trả thông tin xác thực |
| GET /admin/customers/{id}/orders | Admin | AdminOrderPageDTO theo đúng ID khách, phân trang |
| PATCH /admin/customers/{id} | Admin | status (ACTIVE hoặc SUSPENDED), reason, version → khách hàng. Sai version, trùng trạng thái hoặc REVOKED trả 409. Thu hồi phiên và mã |
| POST /auth/staff/activate | Người có lời mời | token, password, confirm_password → 204. Kiểm tra và tiêu thụ một lần, không tạo thêm user |
| PATCH /admin/staff/{id} | Admin | status, reason, version → StaffDTO theo BP-15, từ chối thay vai trò |
| GET /admin/issues, PATCH /admin/issues/{id} | Admin | Xem yêu cầu về đơn hoặc kho, ghi kết quả xử lý và đóng. Việc thay đổi đơn, tồn vẫn qua API nghiệp vụ |
| GET /staff/orders, GET /staff/orders/{id} | Staff | Chỉ đơn được giao, dữ liệu giao hàng cần thiết, trạng thái thu, không trả chi tiết giao dịch |
| POST /staff/orders/{id}/transitions | Staff | to_status, version, reason → bước hợp lệ, kiểm tra lại phân công |
| POST /staff/orders/{id}/issues | Staff | reason → ghi yêu cầu hỗ trợ cho Admin |
| PATCH /admin/orders/{id}/assignment | Admin | staff_id hoặc null, version → phân công lại và ghi lịch sử |

### Kho và kiểm kê

| Phương thức và đường dẫn | Quyền | Cách sử dụng |
|---|---|---|
| GET /staff/inventory | Staff, Admin | `q` tìm tên, mã mẫu, SKU hoặc mã vạch. `stock_status=OUT_OF_STOCK` là 0 khả dụng, `LOW_STOCK` từ 1 đến `threshold` (mặc định 3), `IN_STOCK` lớn hơn 0. Sắp theo SKU. Giữ mảng cũ cho Backoffice, tổng trong header `X-Total-Count`. `page=1`, riêng danh sách này mặc định `page_size=100`. |
| GET /staff/inventory/{variant_id}/reservations | Staff, Admin | Phân trang các dòng RESERVED kèm mã đơn, SKU, số lượng, lúc giữ và hạn. Staff chỉ thấy đơn được giao nên tổng các dòng có thể nhỏ hơn số đang giữ toàn kho. |
| GET /staff/inventory/{variant_id}/count-preview | Staff, Admin | Nhập `counted_on_hand` để xem tồn thực, lượng giữ, chênh lệch, `expected_version` và `can_adjust`. Chưa ghi sổ. |
| POST /staff/inventory/stocktakes | Staff | Gửi `reason` (3–200 ký tự), `idempotency_key` (8–120) và `items` gồm 1–100 dòng `{variant_id, expected_version, counted_on_hand}`, mỗi SKU một lần. Trả chi tiết phiếu `PENDING`, chưa thay đổi tồn. |
| GET /staff/inventory/stocktakes | Staff, Admin | Staff chỉ xem phiếu đã lập. Admin xem toàn kho. Lọc `stocktake_code=PKK-000001`, `status=PENDING`, `APPROVED` hoặc `REJECTED`. Phân trang `page` và `page_size` (mặc định 20, tối đa 100). |
| GET /staff/inventory/stocktakes/{stocktake_id} | Staff, Admin | Phạm vi như danh sách. Dùng UUID của phiếu. Trả tồn lúc gửi, số đếm, lượng giữ, chênh lệch, cờ `stale` và `movement_code` của từng dòng. Phiếu ngoài phạm vi trả 404. |
| POST /admin/inventory/stocktakes/{stocktake_id}/review | Admin | `decision` nhận `APPROVE` hoặc `REJECT`. `note` dài 3–200 ký tự, bắt buộc khi từ chối. Người lập không được xử lý. Trả chi tiết kèm quyết định và người xử lý. |
| POST /staff/inventory/{variant_id}/issues | Staff, Admin | Báo chênh lệch kèm lý do cho Admin. Xử lý yêu cầu không tự đổi tồn. |
| POST /admin/variants/{id}/stock-adjustments | Admin | Gửi `delta_on_hand`, `reason`, `idempotency_key`. Khi kiểm kê, gửi cả `counted_on_hand` và `expected_version` từ bước xem trước. |
| GET /admin/inventory/movements | Admin | Phân trang theo thời gian và ID giảm dần. Lọc `movement_code=BDK-000001`, `stocktake_code=PKK-000001`, `sku`, `order_code=VA-020261`, `kind` và khoảng `[from,to)` dạng ISO 8601 có múi giờ. Trả thay đổi tồn thực, lượng giữ, lý do và nhân sự nếu có. |

**Điều chỉnh trực tiếp.** Backend khóa SKU, kiểm tra phiên bản và tính lại chênh lệch. Số đếm phải khớp tồn thực cộng phần điều chỉnh và không được thấp hơn lượng giữ. Chênh lệch bằng 0 không cần ghi sổ. Gửi lại cùng khóa và nội dung cho cùng SKU trả mã biến động đã tạo cùng số dư hiện tại. Đổi nội dung, sai phiên bản hoặc thiếu hàng trả 409. Tải lại trước khi lập yêu cầu mới.

**Phiếu kiểm kê.** Cùng người lập, khóa và nội dung trả về phiếu đã tạo. Admin duyệt trọn phiếu trong một giao dịch. Cập nhật số tồn theo chênh lệch từng SKU, giữ nguyên số đang giữ, mỗi dòng lệch sinh một biến động. `REJECTED` giữ nguyên tồn. Lặp đúng quyết định, người duyệt và ghi chú trả về kết quả hiện tại. Sửa nội dung khi dùng lại khóa hoặc xử lý khác quyết định đã chốt trả 409.

Nếu số liệu thay đổi trước lúc gửi hoặc duyệt, HTTP 409 `STOCKTAKE_STALE` kèm `details.variant_ids` chỉ ra SKU phải đếm lại. Phiếu đã gửi tiếp tục ở `PENDING`. Admin từ chối kèm lý do để Staff lập phiếu mới. Số đếm thấp hơn lượng đang giữ cần báo chênh lệch. Không tự cập nhật phiên bản rồi gửi lại.

**Hoàn hàng.** Từ `0013_order_settlement`, module đơn hàng lưu biên nhận hàng hoàn bằng sự kiện `RETURN_RECEIVED` trong `order_status_history`. Chỉ nhập lại số lượng đạt kiểm tra. Giao thất bại hoặc giao lại chưa làm tăng tồn.

### Voucher

| Method + path | Quyền | Hợp đồng đích |
|---|---|---|
| GET /promotions, GET /promotions/{id} | Public | Chỉ đợt PUBLIC đang mở cấp. Trả điều kiện, phạm vi, hạn và liên kết tới SKU phù hợp. Không trả người nhận |
| POST /promotions/{id}/claim | Customer | Nhận vào ví theo session. Trả 201 khi cấp mới, 200 khi đã nhận, 409 hết lượt/không còn hiệu lực |
| GET /me/vouchers | Customer | Ví của mình, lọc trạng thái, hạn và điều kiện, gồm cả lượt tặng riêng |
| GET/POST /admin/voucher-programs, GET/PATCH /admin/voucher-programs/{id} | Admin | Xem, soạn, sửa quy tắc hoặc lưu trữ chương trình |
| POST /admin/voucher-programs/{id}/releases | Admin | Tạo đợt DRAFT mới, channel, starts_at, ends_at, quota, scope, staff_id? |
| GET /admin/voucher-releases, GET/PATCH /admin/voucher-releases/{id} | Admin | Danh sách, chi tiết, sửa nháp kèm version. Khi đã phát hành chỉ cho đổi phân công qua endpoint assignment |
| PATCH /admin/voucher-releases/{id}/assignment | Admin | staff_id hoặc null, version. Kiểm tra Staff đang hoạt động |
| POST /admin/voucher-releases/{id}/audience-preview | Admin | TARGETED. Khoảng thời gian, ngưỡng số đơn/tổng chi → danh sách chọn, tổng số và cảnh báo vượt quota. Không gửi thư |
| POST /admin/voucher-releases/{id}/publish | Admin | version, danh sách customer_ids đã duyệt nếu TARGETED, Idempotency-Key. Chốt điều kiện và lịch, từ chối vượt quota hoặc sai kênh |
| POST /admin/voucher-releases/{id}/resume, POST /admin/voucher-releases/{id}/end | Admin | version, reason. Không mở lại đợt đã kết thúc |
| GET /operations/voucher-releases, GET /operations/voucher-releases/{id} | Admin, Staff được giao | Theo dõi cấp/giữ/dùng và lỗi gửi. Staff chỉ xem thông tin đã che |
| POST /operations/voucher-releases/{id}/pause | Admin, Staff được giao | version, reason. Chỉ dừng cấp mới |
| POST /operations/voucher-releases/{id}/deliveries/{delivery_id}/retry | Admin, Staff được giao | Chỉ khi xác định lỗi và còn điều kiện gửi. Không nhận email đích mới, không tạo voucher mới |

Phân biệt `program_id`, `release_id` và `voucher_id` thuộc ví. Client gửi `voucher_id` khi checkout. Trạng thái ví và quyền sở hữu do máy chủ xác định. Các thao tác phát hành, cấp, gửi và chuyển bước có khóa chống lặp cùng kiểm soát phiên bản khi cập nhật.

## 3. Catalog

| Method + path | Quyền | Input/Output |
|---|---|---|
| GET /categories | Public | Cây active, cover |
| GET /brands | Public | Hãng active |
| GET /products | Public | q, kind (BIKE/ACCESSORY), category_id, brand_id, price_min/max, has_voucher, release_id, in_stock, color, size, sort, page, page_size → trang ProductSummary |
| GET /variants | Public | Tham số variant_id lặp cho giỏ, yêu thích, mua lại. Chỉ trả SKU công khai cùng mẫu, ảnh, giá và còn/hết. ID bị thiếu coi là không còn bán |
| GET /products/{slug} | Public | → ProductDetail và danh sách SKU hiển thị. Ẩn hoặc không tồn tại trả 404 |
| GET/POST /admin/categories | Admin | List/create |
| PATCH /admin/categories/{id} | Admin | Tên, slug, parent, cover, active |
| GET/POST /admin/brands | Admin | Danh sách hoặc tạo hãng với `logo_asset_id` bắt buộc. Tải logo BRAND trước rồi dùng ID ảnh trả về. |
| PATCH /admin/brands/{id} | Admin | Tên, logo, active. Có thể tải logo mới với `target_id` là ID hãng. |
| GET/POST /admin/products | Admin | GET lọc q (tên/SKU), kind, status, category_id, brand_id, page, page_size. POST kind, name, thông tin tùy chọn → 201 nháp có id, version |
| GET/PATCH /admin/products/{id} | Admin | Detail/update, version bắt buộc |
| POST /admin/products/{id}/variants | Admin | SKU, option, specs, giá |
| PATCH /admin/variants/{id} | Admin | Giá/thuộc tính/trạng thái |
| PUT /admin/products/{id}/images | Admin | version, images [{asset_id, variant_id?, sort_order, is_primary, alt_text?}]; thay danh sách nguyên tử |
| POST /admin/products/{id}/publish | Admin | version → AdminProduct |
| POST /admin/products/{id}/hide | Admin | → ProductDetail |
| POST /admin/products/{id}/discontinue | Admin | → ProductDetail |
| POST /admin/variants/{id}/stock-adjustments | Admin | delta_on_hand, reason, idempotency key → InventoryDTO |

Khi bỏ trống `sort_order`, API dùng vị trí bắt đầu từ 0 hoặc số trống kế tiếp, ưu tiên giữ các thứ tự đã nhập. Thứ tự nhập trùng trả `422` tại `details[].loc` dạng `["body", "images", chỉ_số, "sort_order"]` và giữ gallery cũ.

`ProductSummary` gồm id, slug, name, kind, brand, primary_image, price_min/max theo giá niêm yết các SKU khớp, in_stock, matched_variant_ids, has_voucher. `ProductDetail` thêm description, specs, images và variants [{id,sku,color,size,options,specs,list_price,in_stock,public_release_ids}]. Chỉ đợt công khai đang nhận mới ảnh hưởng bộ lọc voucher. Giá, màu, size, tồn và voucher phải khớp cùng SKU. Admin DTO thêm tồn on_hand/reserved/available, nguồn, status, version. Public không lộ tồn chính xác, SKU ẩn, thông tin nội bộ hoặc lượt tặng riêng.

- Các thao tác tạo trả 201 kèm ID. Cập nhật trả 200 kèm dữ liệu mới. Cập nhật danh mục, hãng, mẫu, SKU, ảnh và trạng thái có version. Xung đột `409 VERSION_CONFLICT`, trùng SKU hoặc cấu hình trả 409, sai dữ liệu 422 kèm trường. Không xóa cứng SKU đã tham chiếu. Dùng PATCH trạng thái hoặc thao tác ngừng bán.
- Xuất bản yêu cầu tên, loại, danh mục cùng loại có cả nhánh đang hiển thị, mô tả có nội dung, ảnh công khai hợp lệ và ít nhất một SKU đang bán có giá dương và bản ghi tồn hợp lệ (có thể bằng 0). Nếu xuất bản hoặc sửa mẫu đang bán làm mất điều kiện, API trả `422 CATALOG_PUBLICATION_INVALID` với trường thiếu trong `details[].loc`. Ẩn danh mục loại cả nhánh khỏi Catalog và giữ trạng thái sản phẩm.
- Giá SKU chỉ nhận `list_price` nguyên dương. Từ chối trường giảm trực tiếp. Lọc và sắp xếp giá theo niêm yết. Nối `has_voucher` và `release_id` qua service voucher. Nếu chưa triển khai, không quảng bá ưu đãi hoặc lọc ngầm theo giá cũ.

<a id="gio-hang"></a>

### Giỏ hàng khách hàng · FR-S03 · P1

ERD-v7 đã có I01–I02. Bảy thao tác dưới đây có trong OpenAPI của nhánh Bin 03. Dùng prefix `/api/v1` và phiên Customer. Không nhận ID khách từ client. Bảo vệ CSRF khi ghi.

| Method | Path | Nghiệp vụ |
|---|---|---|
| GET | `/me/cart` | Đọc giỏ của phiên hiện tại, trả giỏ trống phiên bản 0 nếu chưa có. Không tạo dữ liệu khi đọc. |
| POST | `/me/cart/items` | Thêm `variant_id` với `quantity`. SKU trùng cộng số lượng, chọn dòng vừa thêm. |
| PATCH | `/me/cart/items/{variant_id}` | Đặt số lượng tuyệt đối hoặc đổi `selected`. Yêu cầu ít nhất một trường. |
| DELETE | `/me/cart/items/{variant_id}` | Xóa một dòng của chính mình, kể cả SKU ẩn. |
| PATCH | `/me/cart/selection` | Chọn tất cả dòng hợp lệ hoặc bỏ chọn toàn bộ theo `selected`. |
| DELETE | `/me/cart` | Xóa mọi dòng sau khi người dùng xác nhận, giữ bản ghi giỏ và phiên bản. |
| POST | `/me/cart/merge` | Sau đăng nhập, gộp các dòng khách vãng lai vào giỏ tài khoản. |

**Quy tắc xử lý**

1. Trả `200` với `version`, danh sách dòng, ảnh, biến thể, giá hiện tại, số lượng, trạng thái chọn, lý do không thể mua, tổng số lượng và tạm tính các dòng hợp lệ đã chọn. Dòng không khả dụng vẫn được phép bỏ chọn hoặc xóa. Không âm thầm bỏ qua dòng đã chọn khi đặt.
2. Ghi kèm `X-Cart-Version`. Khóa giỏ, đối chiếu phiên bản và tăng đúng một lần nếu có thay đổi. Khi tạo đồng thời, dùng khóa duy nhất khách hàng để xử lý tranh chấp. Sai phiên bản trả `409 CART_VERSION_CONFLICT`, tải lại trước khi sửa. Không tự gửi lại thao tác cộng với phiên bản mới.
3. Từ chối SKU ẩn, sản phẩm hoặc danh mục ngừng bán, thiếu tồn khi thêm, chọn hoặc tăng số lượng. Số lượng nguyên 1–10 mỗi SKU sau gộp. Trả `422` khi sai giới hạn, `409` khi không còn khả dụng, `404` nếu dòng không thuộc giỏ. Cho phép giảm số lượng để khắc phục thiếu tồn.
4. Giỏ khách vãng lai lưu riêng trên trình duyệt. Khi gộp, dùng số lượng lớn hơn nếu trùng SKU và giữ lựa chọn của tài khoản. Trả chi tiết dòng bị từ chối. Chỉ xóa dòng cục bộ đã đồng bộ thành công. Đăng xuất phải xóa cache tài khoản, không nhập giỏ tài khoản vào giỏ khách.
5. Với nguồn giỏ, bổ sung `cart_version` vào quote và tạo đơn. Đối chiếu SKU, số lượng và lựa chọn với giỏ của phiên. Kiểm tra lại giá, tồn và voucher. Tạo đơn, giữ tồn và xóa các dòng đã mua cùng giao dịch. Rollback giữ nguyên giỏ. Khi phát lại cùng Idempotency-Key, trả đơn cũ trước khi kiểm tra giỏ để tránh xóa hàng vừa thêm. Thanh toán thất bại sau khi tạo đơn thì tiếp tục trên đơn cũ. Mua ngay không sửa giỏ.

`POST /me/cart/merge` nhận `{items: [{variant_id, quantity, selected?}]}`. Kết quả gồm `version`, `items`, `total_quantity`, `subtotal`, `synced_variant_ids` và `rejected` với `variant_id`, `reason`. Chỉ xóa dòng cục bộ nếu ID thuộc `synced_variant_ids` và dòng chưa đổi trong lúc gửi. `Cache-Control: private, no-store` áp dụng cho giỏ tài khoản. Client cần xóa cache theo tài khoản khi đăng xuất.

## 4. Checkout/order/payment

| Method + path | Quyền | Input/Output |
|---|---|---|
| POST /checkout/quote | Customer | `X-Expected-Customer-Id`, items [{variant_id,quantity,expected_unit_price?}], cart_version?, shipping_address? hoặc address_id?, voucher_id? → giá từng dòng, eligible_subtotal, subtotal, discount_amount, shipping_fee, total, currency, lý do không áp được và `address_version` nếu dùng sổ địa chỉ |
| POST /orders | Customer | `X-Expected-Customer-Id`, `Idempotency-Key`, items và expected_unit_price từng dòng, cart_version?, cặp recipient + shipping_address hoặc cặp address_id + address_version, voucher_id?, expected_discount_amount?, expected_total?, payment_method=STRIPE hoặc COD → 201 OrderDTO |
| GET /orders | Customer | Đơn của mình, `status` hoặc `status_group=history`, `q`, `page`, `page_size` → items, total, page, page_size |
| GET /orders/{id} | Customer | Chi tiết và history |
| POST /orders/{id}/checkout | Customer | Idempotency-Key → payment_id, status, checkout_url?, expires_at?, 409 khi cần đối soát, dùng lại phiên còn mở |
| POST /orders/{id}/cancel | Customer | Body tùy chọn `{reason}` → trạng thái hiện hành, 409 nếu chưa đủ bằng chứng đóng phiên |
| GET /admin/orders | Admin | Filter status,q,page,page_size |
| GET /admin/orders/{id} | Admin | AdminOrderDTO, gồm payments, refunds và deliveries (20 thư mới nhất, số lần thử và lỗi gần nhất) |
| POST /admin/orders/{id}/transitions | Admin | to_status, version, reason, internal_note? → AdminOrderDTO |
| POST /admin/orders/{id}/cancel | Admin | Bắt buộc reason, tùy chọn internal_note |
| POST /admin/payments/{id}/reconcile | Admin | Tra nhà cung cấp, query session_id hoặc intent_id tùy chọn khi thiếu định danh |
| POST /admin/orders/{id}/cod-confirmation | Admin | paid_amount nguyên VND, paid_at? có múi giờ, mặc định thời điểm xác nhận |
| POST /admin/orders/{id}/delivery-failures | Admin | version, reason, internal_note?, action = REDELIVER hoặc RETURN |
| POST /admin/orders/{id}/return-inspection | Admin | version, reason, internal_note?, received và sellable là hai map SKU → số lượng |
| POST /admin/payments/{id}/refund | Admin | reason → RefundDTO của khoản thu Stripe TEST đã hoàn tất giao hoặc nhận lại hàng |

Báo giá không giữ tồn hoặc voucher. Khi tạo đơn, FastAPI tính lại, cùng khóa và nội dung trả lại đơn cũ, khác nội dung trả 409. Giá đổi, hết tồn, hàng ẩn, voucher không hợp lệ hoặc đang giữ trả 409 với mã PRICE_CHANGED, OUT_OF_STOCK, PRODUCT_UNAVAILABLE, VOUCHER_UNAVAILABLE hoặc VOUCHER_HELD. Khi có thay đổi, client yêu cầu báo giá mới và xác nhận lại trước khi tạo đơn. Tổng ngoài giới hạn thanh toán trả 422. Đơn lưu snapshot dòng, người nhận, địa chỉ, email, tiền hàng, giảm, phí, tổng, voucher, phương thức và hạn thanh toán. OrderDTO của khách trả số tiền giảm cùng lịch sử công khai và các thao tác còn hợp lệ. Không cho sửa sau khi đặt. UI đọc lại đơn theo chủ sau redirect.

### Hồ sơ, báo giá và xác nhận đơn

- Hai lệnh báo giá và tạo đơn cần header `X-Expected-Customer-Id` là UUID từ `GET /me` của người mở checkout. Thiếu hoặc sai định dạng trả 422. Cookie xác định danh tính, header chỉ để kiểm tra đúng người. Nếu cookie đã chuyển sang khách khác, trả `409 CUSTOMER_CHANGED`. Phiên hết hạn hoặc bị thu hồi trả 401. Đọc lại tài khoản và giỏ trước khi tiếp tục, không tự gửi lại đơn dưới phiên khác.
- Với địa chỉ đã lưu, giữ nguyên `address_version` từ báo giá. Bản này bao gồm chủ sở hữu, địa chỉ, người nhận, số liên hệ và địa danh đã xác thực. Thiếu phiên bản khi tạo đơn mới hoặc dữ liệu thay đổi sau báo giá trả `409 ADDRESS_CHANGED`. Tải sổ, yêu cầu chọn lại và báo giá mới. Với địa chỉ nhập trực tiếp, gửi cả người nhận và nơi giao, bỏ `address_id` cùng `address_version`.
- Khi mất phản hồi, gửi lại nguyên nội dung và khóa của lần trước. Nếu đơn đã ghi thành công, API trả đơn đó kể cả khi địa chỉ đã bị xóa. Khi khách xác nhận nội dung mới, dùng khóa mới.
- Tab **Lịch sử** gọi `GET /api/v1/orders?status_group=history&page=1&page_size=5`. API lọc người mua, ba trạng thái `CANCELLED`, `EXPIRED`, `RETURNED` và từ khóa trước khi đếm và phân trang. Sắp theo `created_at DESC, id DESC`. Giữ nguyên trạng thái mỗi đơn. `COMPLETED` vẫn có tab riêng. Gửi đồng thời `status` và `status_group` hoặc một nhóm lạ trả 422.

### Quyền và sự kiện đơn hàng

- `POST /orders` yêu cầu email đã xác minh, trả `403 EMAIL_NOT_VERIFIED` khi thiếu. Không gửi `recipient.email`. Máy chủ lưu email hồ sơ, tên và điện thoại người nhận, tên tỉnh và phường từ danh mục hai cấp. Sai số điện thoại, địa chỉ hoặc cặp mã trả 422. Địa chỉ không thuộc khách trả 404. Bỏ `cart_version` khi mua ngay.
- Customer chỉ xem đơn của mình. Staff thao tác đơn được giao, xem thông tin giao hàng và tiến độ, báo sự cố qua `POST /staff/orders/{id}/issues`. Admin xem thêm email, thanh toán và đối soát. `reason` hiển thị cho khách, `internal_note` chỉ ở DTO nội bộ. Đơn hoàn tất, đã hủy, hết hạn hoặc đã nhận lại hàng khóa phân công.
- COD xuất tồn và dùng voucher khi sang SHIPPING. Admin xác nhận thu đủ khi SHIPPING hoặc COMPLETED. Thao tác lặp trả lại cùng khoản thu. Ghi thư COD một lần khi đủ cả hai điều kiện. Không tự ghi thu khi hoàn tất giao hàng.
- REDELIVER tiếp tục SHIPPING. RETURN khóa bước hoàn tất, chờ kho xác nhận. Biên nhận duy nhất có thể ghi một phần, với 0 ≤ số bán lại ≤ số nhận ≤ số đã giao. Kho chỉ cộng phần đạt kiểm tra. Đơn chuyển RETURNED, giữ lượt voucher đã dùng. Không tự hoàn tiền.
- Khi nhận `checkout_url`, Storefront xác minh đích Stripe và đọc lại trạng thái đơn. Chỉ chuyển hướng nếu đơn vẫn được phép thanh toán và khách còn ở màn hình đã yêu cầu. Nếu đường dẫn đổi trước khi React đóng màn hình, bỏ qua cả liên kết lẫn lỗi đến muộn. Rời trang không hủy đơn.
- Stripe phải đối soát trước khi nhả hàng. Lưu ý [giới hạn của Payment Function và hợp đồng hoàn tiền](integration-design.md#bin03-stripe).

## 5. Chatbot/report

| Method + path | Quyền | Input/Output |
|---|---|---|
| POST /chat | Public/Customer | {session_id?,message,request_id?} → ChatResponse |
| POST /chat/guest | Public | Cấp cookie HttpOnly trước lần gửi đầu để thử lại với cùng request_id |
| GET /chat/sessions/{id} | Owner/guest | Hội thoại USER |
| DELETE /chat/sessions/{id} | Owner/guest | Archive |
| POST /admin/chat | Admin | Cùng schema, scope ADMIN |
| GET /admin/chat/sessions/{id} | Admin owner | Hội thoại ADMIN |
| DELETE /admin/chat/sessions/{id} | Admin owner | Archive |
| GET /admin/reports/summary | Admin | Tổng quan, đơn theo trạng thái, thu theo kỳ và phương thức, sản phẩm bán chạy, hiệu quả voucher và kết quả xử lý đơn của nhân viên |
| GET /admin/reports/export | Admin | CSV UTF-8 có BOM, dùng cùng bộ lọc và DTO tổng hợp như màn hình |

`ChatResponse` gồm `session_id`, `reply`, `products`, `stats`, `sources`, `queried_at` và `destination`. Backend dựng thẻ từ danh mục công khai, tồn kho và điều kiện voucher. Admin dùng dịch vụ báo cáo nội bộ. Cookie khách vãng lai độc lập với tài khoản.

Web tạo một `request_id` cho mỗi lượt gửi và dùng lại chính mã đó khi thử lại. Cùng mã, cùng phiên và cùng nội dung trả câu trả lời đã lưu. Nội dung khác trả 409. Phiên sai chủ, sai kênh, hết hạn hoặc đã lưu trữ trả 404. Lượt mới vượt 10 lượt/phút trong cùng phiên trả 429. Xem [thứ tự kiểm tra trước khi gọi Ollama](chatbot-design.md#1-thành-phần-và-luồng).

### Quy ước báo cáo

- Ví dụ `GET /api/v1/admin/reports/summary?from=2026-12-01&to=2027-01-01&group_by=day&payment_mode=TEST` lấy tháng 12 theo `Asia/Ho_Chi_Minh`. Khoảng ngày gồm `from` và dừng trước `to`. Bỏ cả hai để lấy toàn kỳ. Thiếu một mốc, sai định dạng `YYYY-MM-DD` hoặc kỳ rỗng trả 422. `group_by` nhận `day`, `month` (mặc định) hoặc `year`. Kỳ không có khoản thu không sinh dòng biểu đồ.
- `total_orders` đếm đơn tạo trong kỳ, phân theo trạng thái hiện tại. Tỷ lệ hủy bằng số đơn CANCELLED chia cho tất cả đơn tạo trong kỳ, nhân 100 và làm tròn hai chữ số. Mẫu số bằng 0 trả `null`. EXPIRED không tính là hủy.
- `paid_revenue_vnd` cộng `paid_amount` theo `payments.paid_at`. Chỉ lấy giao dịch `settled_payment_id` của đúng đơn, đã ghi thời điểm thu trên đơn, trạng thái `SUCCEEDED`, không chờ đối soát, đúng phương thức, môi trường, chế độ và đủ tiền VND. Tách `payment_mode=TEST` (mặc định) và `LIVE`. Tiền hàng trước giảm trừ giảm giá rồi cộng phí giao phải khớp tổng thu. COD chỉ được tính sau khi Admin xác nhận thu đủ tiền và hệ thống ghi khoản thu vào D01. Giao dịch đã chuyển sang `REFUNDED` bị loại khỏi tổng.
- `top_products` cộng số lượng trên các dòng đơn có khoản thu hợp lệ trong kỳ, gộp theo mẫu. Giá trị dòng dùng giá lúc đặt. Mỗi đơn chỉ tính một lần cho một mẫu dù mua nhiều SKU.
- Voucher tính riêng lượt cấp theo `issued_at`, lượt USED theo `used_at`, tiền giảm thực tế theo khoản thu trong kỳ có lượt USED khớp tiền giảm trên đơn. Các con số có thể thuộc các nhóm đơn khác nhau. `payment_mode` chỉ lọc chỉ số dùng khoản thu.
- `staff_performance` quy mỗi đơn có sự kiện COMPLETED hoặc CANCELLED trong kỳ cho người nhận phân công gần nhất tại thời điểm sự kiện cuối đó. Bỏ qua đơn không có người phụ trách. `top_n` giới hạn từng bảng xếp hạng sản phẩm, đợt voucher và nhân viên (mặc định 10, tối đa 100), không giới hạn tổng.
- Danh mục, thương hiệu, mẫu, SKU, tồn, đợt đang mở, nhân viên, khách và yêu cầu đang mở lấy tại thời điểm truy vấn `as_of`. `threshold` dùng cùng định nghĩa sắp hết với kho. `low_stock_skus` đếm toàn bộ SKU sắp hết, `low_stock_items` liệt kê tối đa `top_n` SKU có ít hàng nhất, loại SKU đã hết. Mỗi lần xuất CSV đọc lại dữ liệu hiện tại.

## 6. Service contracts

| Route | Caller → Receiver | Schema |
|---|---|---|
| POST /internal/v1/payment-events | Webhook → Backend | VerifiedPaymentEvent v1 |
| POST /v1/checkout/sessions | Backend → Checkout Function | CreateCheckout v1 |
| POST /v1/checkout/session-status | Backend → Checkout Function | InspectCheckout v1 |
| POST /v1/checkout/session-expire | Backend → Checkout Function | ExpireCheckout v1 |
| POST /v1/checkout/refunds | Backend → Checkout Function | [RefundPayment v1](../../contracts/commands/refund-payment.v1.schema.json), hoàn toàn phần Stripe TEST hoặc tra cứu |
| POST /v1/send-mail | Worker → Mail Function | SendMail v1 |

Webhook Function nhận callback công khai của Stripe và gọi API nội bộ bằng danh tính dịch vụ. FastAPI lưu sự kiện và áp dụng kết quả trong cùng giao dịch trước khi xác nhận. Worker đối soát các lần thanh toán cần kiểm tra lại theo [quy tắc tích hợp](integration-design.md).

## 7. Contract checks

Backend export contracts/openapi/openapi.json. Frontend generate client; CI kiểm tra drift. Function schema ở contracts/commands và contracts/events; producer/consumer test cùng fixture, thay đổi tương thích trước deploy. DTO chi tiết và OpenAPI chính xác sinh khi implementation; bản này chưa là file OpenAPI thực thi.

## 8. Tư vấn trực tiếp

Khách tạo cuộc bằng `POST /api/v1/support/conversations`. Trường `chat_session_id` tùy chọn liên kết phiên AI của đúng chủ, không chuyển nội dung AI sang cho nhân viên. Khách vãng lai dùng cookie HttpOnly riêng. Đường dẫn chi tiết dùng UUID `{key}`, giao diện hiển thị mã TV.

| API danh sách | Phạm vi |
|---|---|
| `GET /api/v1/support/conversations` | Tài khoản khách hiện tại hoặc cookie tư vấn của khách vãng lai |
| `GET /api/v1/staff/support/conversations` | Hàng chờ chung và cuộc Staff đang phụ trách |
| `GET /api/v1/admin/support/conversations` | Tất cả các cuộc tư vấn, bao gồm cuộc đã đóng |

Cả ba API nhận `status` tùy chọn (`WAITING`, `ACTIVE`, `CLOSED`). Truy vấn `?status=WAITING&page=1&page_size=10` trả đối tượng gồm `items`, `page`, `page_size`, `total` và `unread_total`. Các quy tắc áp dụng cho cả ba vai trò.

- Chỉ cần gửi `page` hoặc `page_size` để bật phân trang. Mặc định trang 1, 20 dòng. Trang phải dương, kích thước 1–100. Sai tham số trả 422. Trang vượt cuối có `items: []` và giữ nguyên tổng.
- Hai tổng chỉ bao gồm các cuộc mà người gọi nhìn thấy sau khi lọc trạng thái. `unread_total` tính trên mọi trang. Với khách và Staff, chỉ đếm tin chưa đọc từ phía bên kia. Admin giám sát tổng số tin chưa được bên nhận đọc, không đánh dấu đã đọc thay họ.
- Lọc `WAITING` ưu tiên cuộc vào hàng chờ trước. Các bộ lọc còn lại ưu tiên hoạt động gần nhất, dùng thời điểm vào hàng chờ nếu chưa có tin. Khi trùng thời điểm, sắp theo UUID tăng dần. Vị trí có thể thay đổi khi có tin mới. Web tra lại `GET /{key}` nếu cuộc đang mở chuyển sang trang khác và dừng hiển thị khi mất quyền.
- Để tương thích trong lúc nâng cấp, bỏ cả hai tham số vẫn nhận mảng tối đa 100 cuộc theo thời gian vào hàng chờ giảm dần. Web mới đọc được cả hai dạng phản hồi.

Staff nhận việc qua `POST /{key}/accept`. Admin phân công qua `PATCH /{key}/assignment` kèm `staff_id` và `reason`. Cả hai gửi `version` hiện tại, xung đột trả 409. Khi thao tác thành công trong Hàng chờ, web chuyển sang Đang tư vấn và mở đúng cuộc vừa nhận hoặc phân công.

`GET /{key}/messages?after=...` trả tối đa 50 tin theo ID tăng dần. Mỗi lần đọc kiểm tra lại quyền. Admin chỉ giám sát và có nhật ký. Khách và Staff gửi bằng POST với `idempotency_key` UUID, đánh dấu đã đọc bằng `PATCH /{key}/read` đến ID `through` và kết thúc bằng `POST /{key}/close` kèm `version`. Thay người hoặc khóa nhân viên giữ lịch sử và thu hồi quyền của người cũ.
