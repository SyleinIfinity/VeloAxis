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
| POST /auth/register | Public | username, email, password → 201 UserMe (CUSTOMER). Dữ liệu không hợp lệ trả 422, username/email trùng trả 409. |
| POST /auth/login | Public | username,password → UserMe + session |
| GET /auth/{provider} | Public | Google/Facebook, `intent=login` hoặc `intent=register`, return_to trong danh sách cho phép → redirect |
| GET /auth/{provider}/callback | Public | Xác minh callback, lấy mục đích từ state đã lưu → [đăng ký hoặc đăng nhập](integration-design.md#1-auth-googlefacebook) và chuyển hướng |
| POST /auth/logout | Session | revoke → 204 |
| GET /me | Session | → UserMe |
| PATCH /me | Session | full_name,phone → UserMe |
| POST /me/email/verification | Session | email → challenge ID, expiry |
| POST /me/email/verify | Session | challenge_id, token → UserMe |
| POST /media | Session | multipart file, purpose, target_id (đối tượng cần ảnh); Admin catalog/own avatar → MediaDTO |
| PATCH /me/avatar | Session | asset_id hoặc null → UserMe |
| GET /media/{id}/url | Public hoặc session | → URL, expiry nếu được phép |

UserMe: id, username?, full_name,email?, email_verified,phone?,role,status,avatar?. MediaDTO: id,purpose,target_id,status,width,height,content_type, size_bytes, url?,expires_at?. Chỉ READY được attach; không nhận uploader/object key từ client. Đổi/reset mật khẩu và liên kết tài khoản để sau.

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
