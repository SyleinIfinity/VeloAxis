# API Design

Hợp đồng mức thiết kế P0. FastAPI/Pydantic → OpenAPI export → generated TypeScript client. Không sửa client generated. JSON Schema riêng cho commands/events liên dịch vụ; version v1. P1 thêm endpoint sau khi scope duyệt.

Đối chiếu [giao diện Admin](../design/admin-design.md#6-phạm-vi-demo-và-nghiệm-thu) khi tích hợp. `/admin/products/new` là đường dẫn React, thao tác tạo nháp dùng `POST /api/v1/admin/products`. Tìm đơn theo mã, lọc theo thanh toán, biểu đồ theo thời gian và cảnh báo tồn được mô phỏng trong nhiệm vụ UI. Các tham số và trường dữ liệu bổ sung còn chờ thống nhất.

## 1. Quy ước

- Public/customer/admin dùng prefix /api/v1; internal prefix /internal/v1, không proxy từ frontend.
- UUID cho resource ID; slug public product; VND integer, UTC ISO 8601; enum uppercase theo database-design. Pagination page=1, page_size=20 (max 100), sort allowlist.
- Response resource trực tiếp; list {items, page, page_size, total}. 204 không body.
- Error {code, message, details?, request_id}; 400 request không hợp lệ, 401 chưa xác thực, 403 thiếu quyền, 404 resource không thấy/không thuộc quyền, 409 trạng thái/giá/tồn conflict, 422 validation, 429 rate limit, 503 phụ thuộc lỗi. Không trả lỗi provider thô.
- Customer/Admin session cookie HttpOnly/Secure/SameSite phù hợp OAuth; CSRF cho mutation, kiểm tra origin. GET /me lấy quyền từ server. Callback OAuth và webhook có cơ chế xác thực riêng. Internal service auth tách user session.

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
| PATCH /me | Session + CSRF | full_name, phone, email → UserMe. Đổi email hủy xác minh và các mã gắn với email cũ. |
| POST /me/email/verification | Session + CSRF | Gửi mã đến email hiện tại chưa xác minh. |
| POST /me/email/verify | Session + CSRF | otp_code → UserMe đã xác minh email. |
| DELETE /me/social/{provider} | Session + CSRF | → UserMe. Từ chối gỡ cách đăng nhập cuối cùng (400). |
| POST /me/password/send-otp | Session + CSRF | Gửi OTP đến email đã xác minh. |
| POST /me/password | Session + CSRF | otp_code, new_password, confirm_password → UserMe. Khi đã có mật khẩu cần current_password, khi đặt lần đầu có thể chọn new_username. Thu hồi các phiên khác. |
| POST /media | Session | multipart file, purpose, target_id (đối tượng cần ảnh); Admin catalog/own avatar → MediaDTO |
| PATCH /me/avatar | Session | asset_id hoặc null → UserMe |
| GET /media/{id}/url | Public hoặc session | → URL, expiry nếu được phép |

[Nhiệm vụ 02 của Bin](../team/mission/02-nguyen-luong-bin.md) bổ sung `has_password` và `linked_providers` (google/facebook) vào UserMe, cho phép full_name null. Giữ id, username, email, email_verified, phone, role, status, avatar_url và default_address. Các thao tác ghi cần phiên ở bảng trên dùng `X-Requested-With: VeloAxis` và kiểm tra Origin. Mã OTP theo email và mục đích có hiệu lực 5 phút, tối đa 5 lần sai. Giãn cách gửi 60 giây, tối đa 5 lượt mỗi giờ. Mã mới thay mã cũ.

MediaDTO: id,purpose,target_id,status,width,height,content_type, size_bytes, url?,expires_at?. Chỉ READY được attach; không nhận uploader/object key từ client.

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

## 3. Catalog

| Method + path | Quyền | Input/Output |
|---|---|---|
| GET /categories | Public | Cây active, cover |
| GET /brands | Public | Hãng active |
| GET /products | Public | q, kind, category_id, brand_id, price_min/max, sale_only, in_stock, color,size, sort,page → ProductSummary[] |
| GET /products/{slug} | Public | → ProductDetail |
| GET/POST /admin/categories | Admin | List/create |
| PATCH /admin/categories/{id} | Admin | Tên, slug, parent, cover, active |
| GET/POST /admin/brands | Admin | List/create |
| PATCH /admin/brands/{id} | Admin | Tên, logo, active |
| GET/POST /admin/products | Admin | List/create draft |
| GET/PATCH /admin/products/{id} | Admin | Detail/update, version bắt buộc |
| POST /admin/products/{id}/variants | Admin | SKU, option, specs, giá |
| PATCH /admin/variants/{id} | Admin | Giá/thuộc tính/trạng thái |
| PUT /admin/products/{id}/images | Admin | asset_ids, variant_id?, sort, primary, alt; thay danh sách nguyên tử |
| POST /admin/products/{id}/publish | Admin | → ProductDetail |
| POST /admin/products/{id}/hide | Admin | → ProductDetail |
| POST /admin/products/{id}/discontinue | Admin | → ProductDetail |
| POST /admin/variants/{id}/stock-adjustments | Admin | delta_on_hand, reason, idempotency key → InventoryDTO |

ProductSummary: id,slug,name,kind,brand,primary_image, price_min/max của SKU khớp bộ lọc, sale flag, in_stock, matched_variant_ids. ProductDetail thêm description, spec theo loại, images, variants [{id,sku,color,size,options,specs,list_price,effective_price,is_on_sale,in_stock}]. Admin DTO thêm inventory on_hand/reserved/available, status, sale dates, version. Không trả tồn chính xác, giá nhập hoặc SKU ẩn cho public.

## 4. Checkout/order/payment

| Method + path | Quyền | Input/Output |
|---|---|---|
| POST /checkout/quote | Customer | items [{variant_id,quantity}], shipping_address → quote, giá/tồn, tổng |
| POST /orders | Customer | Idempotency-Key header; items, expected_unit_price mỗi dòng, recipient/address → OrderDTO |
| GET /orders | Customer | Danh sách của mình |
| GET /orders/{id} | Customer | Chi tiết và history |
| POST /orders/{id}/checkout | Customer | → payment_id, status, checkout_url?, expires_at? |
| POST /orders/{id}/cancel | Customer | Yêu cầu hủy → trạng thái hiện hành hoặc 202 đang đối soát |
| GET /admin/orders | Admin | Filter status,date,page |
| GET /admin/orders/{id} | Admin | Order + attempts, mail summary |
| POST /admin/orders/{id}/transitions | Admin | to_status, reason → OrderDTO |
| POST /admin/orders/{id}/cancel | Admin | Hủy an toàn |
| POST /admin/payments/{id}/reconcile | Admin | Đối soát nguồn provider, không tự đặt SUCCEEDED |

Quote không giữ tồn. Order create chốt snapshot server; key lặp cùng payload trả cùng đơn; cùng key khác payload 409. Giá đổi: PRICE_CHANGED + quote mới; tồn thiếu OUT_OF_STOCK; ẩn PRODUCT_UNAVAILABLE. OrderDTO gồm id,number,status,items snapshot, totals, currency, recipient/address, payment_deadline, payment_status, paid_at?, history,cancel/checkout eligibility. Không cho đổi giá/địa chỉ sau tạo. Payment DTO không trả secrets; UI poll GET order.

Hiện thực đọc/hủy của Mission 03 dùng schema local `Createdb.sql`, không thêm migration:

- `GET /orders`: `status`, `q` (mã hoặc tên sản phẩm, không phân biệt dấu/hoa thường), `page>=1`, `page_size=20` (1–100); trả `{items,page,page_size,total}` mới nhất trước. `CONFIRMED`/`PREPARING` lọc `paid,confirmed`; `CANCELLED` gồm `cancelled,expired` để dùng 6 tab UI. Tất cả truy vấn giới hạn owner theo session; chi tiết/hủy khác chủ trả 404.
- State DB `pending,paid,confirmed,shipping,completed,cancelled,expired` ánh xạ `PENDING_PAYMENT,CONFIRMED,CONFIRMED,SHIPPING,COMPLETED,CANCELLED,EXPIRED`. History mới nhất trước. DTO bổ sung `payment_method` (`stripe|cod`), `stripe_mode` (`mock|test|null`), `paid_at` nullable; deadline COD là chuỗi rỗng.
- Recipient/address, dòng hàng và giá lấy snapshot đơn. Schema hiện chưa có cột email snapshot; trả `email=""`, không thay bằng email hồ sơ hiện tại. Checkout cần thống nhất bổ sung snapshot qua migration được duyệt nếu yêu cầu email lịch sử.
- Hủy khóa order → payment → reservations. Chỉ `pending` hoặc COD `confirmed`; đơn đã hủy trả lại trạng thái hiện tại, không thêm history/release lần hai. Chỉ release `held`, không cộng lại tồn on-hand. `sold` hoặc trạng thái giao/hoàn tất/đã thu bị chặn 409.
- Có payment attempt chưa xác minh đóng (`creating,pending,processing,review_required`, phiên failed còn session hoặc đã có paid_at) → 409 và giữ đơn/giữ hàng. Chấp nhận không có attempt, attempt `cancelled/expired` đã ghi nhận đóng, hoặc `failed` không có session/paid_at. Luồng provider inspect/expire và 202 cần đối soát chờ module Checkout/Payment; không suy đã đóng từ thời gian hoặc redirect.
- Eligibility phản ánh cả reservation `sold`, không chỉ state đơn/payment. Attempt `failed` còn session hoặc `pending` thiếu session được hiển thị `REVIEW_REQUIRED`, không mở thanh toán lại hoặc cho hủy trước khi đối soát. GET không khóa reservation; thao tác hủy kiểm tra lại dưới khóa.
- `/orders/{id}/checkout` chưa hiện thực backend trong nhiệm vụ này; giao diện giữ nút thanh toán tiếp và báo chờ kết nối khi endpoint chưa có. Sau tích hợp cần thay adapter tạm bằng generated client của endpoint checkout. Trang tài khoản luôn đọc API; checkout mẫu cũ vẫn tách riêng.

## 5. Chatbot/report

| Method + path | Quyền | Input/Output |
|---|---|---|
| POST /chat | Public/Customer | {session_id?,message,request_id} → ChatResponse |
| GET /chat/sessions/{id} | Owner/guest | Hội thoại USER |
| DELETE /chat/sessions/{id} | Owner/guest | Archive |
| POST /admin/chat | Admin | Cùng schema, scope ADMIN |
| GET /admin/chat/sessions/{id} | Admin owner | Hội thoại ADMIN |
| DELETE /admin/chat/sessions/{id} | Admin owner | Archive |
| GET /admin/reports/summary | Admin | from,to → số mẫu/SKU/tồn/đơn/tổng thu theo kỳ |

ChatResponse = {session_id,reply,products[],stats?,sources[],queried_at,warning?}; thẻ/bảng do backend dựng; không nhận role, tool hoặc raw SQL từ client. Session guest cookie riêng; API không tự chuyển scope.

## 6. Service contracts

| Route | Caller → Receiver | Schema |
|---|---|---|
| POST /internal/v1/payment-events | Webhook → Backend | VerifiedPaymentEvent v1 |
| POST /v1/checkout/sessions | Backend → Checkout Function | CreateCheckout v1 |
| POST /v1/checkout/session-status | Backend → Checkout Function | InspectCheckout v1 |
| POST /v1/checkout/session-expire | Backend → Checkout Function | ExpireCheckout v1 |
| POST /v1/send-mail | Worker → Mail Function | SendMail v1 |

Authenticated internal route ACK sau khi lưu event bền vững; worker đối soát và commit nghiệp vụ. Payload version và các trường cụ thể tại [integration-design.md](integration-design.md). Public POST Stripe webhook đặt riêng tại Webhook Function.

## 7. Contract checks

Backend export contracts/openapi/openapi.json. Frontend generate client; CI kiểm tra drift. Function schema ở contracts/commands và contracts/events; producer/consumer test cùng fixture, thay đổi tương thích trước deploy. DTO chi tiết và OpenAPI chính xác sinh khi implementation; bản này chưa là file OpenAPI thực thi.
