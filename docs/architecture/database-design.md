# Database Design — PostgreSQL

Mô hình đích v0.3. DDL hiện hành ở [Createdb.sql](../../infrastructure/postgres/Createdb.sql) khác thiết kế này. Đối chiếu [quy trình migration](../development/database-migration.md) trước thay đổi. Không suy ra cấu trúc Cloud SQL chỉ từ nhãn 0006.

## 1. Quy ước

- ID mới mặc định UUID. Giữ khóa catalog dạng text theo DDL hiện hành, FK cùng kiểu với khóa tham chiếu. Giá/tiền: BIGINT nguyên VND; số lượng: INTEGER; timestamp: TIMESTAMPTZ UTC, hiển thị Asia/Ho_Chi_Minh.
- Ký hiệu: `id` mặc định UUID PK, `ct` = created_at mặc định now(), `ut` = updated_at; `?` nullable; trường không đánh dấu ? là NOT NULL. `v(n)` = VARCHAR(n), `txt` = TEXT, `j` = JSONB được validate theo schema. `enum` hiện thực CHECK hoặc native enum thống nhất trong migration.
- FK mặc định RESTRICT với dữ liệu nghiệp vụ; không cascade đơn/payment/audit. Chỉ purge session/challenge/chat theo retention; chat message cascade khi purge session.
- Tiền, số lượng, FK, uniqueness, enum có constraint DB; bất biến đa bảng/chu trình danh mục được service thực thi trong transaction. Tính tồn khả dụng từ tồn thực và số đang giữ.

## 2. ERD theo miền

```mermaid
erDiagram
    USERS ||--o{ STAFF_INVITATIONS : activates
    USERS ||--o{ SOCIAL_IDENTITIES : links
    USERS ||--o{ AUTH_SESSIONS : owns
    USERS ||--o{ AUTH_CHALLENGES : verifies
    USERS o|--o{ MEDIA_ASSETS : uploads
    MEDIA_ASSETS o|--o{ USERS : avatar
    CATEGORIES o|--o{ CATEGORIES : parent
    CATEGORIES ||--o{ PRODUCTS : contains
    BRANDS o|--o{ PRODUCTS : makes
    MEDIA_ASSETS o|--o{ CATEGORIES : cover
    PRODUCTS ||--o{ PRODUCT_VARIANTS : has
    PRODUCTS ||--o{ PRODUCT_IMAGES : displays
    MEDIA_ASSETS ||--o{ PRODUCT_IMAGES : stores
    PRODUCT_VARIANTS ||--|| INVENTORIES : stocks
```

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    VOUCHER_PROGRAMS ||--o{ VOUCHER_RELEASES : launches
    VOUCHER_RELEASES ||--o{ USER_VOUCHERS : grants
    USERS ||--o{ USER_VOUCHERS : collects
    USER_VOUCHERS ||--o{ VOUCHER_REDEMPTIONS : reserves
    ORDERS ||--o| VOUCHER_REDEMPTIONS : applies
    ORDERS ||--|{ ORDER_ITEMS : contains
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : snapshot
    ORDER_ITEMS ||--|| INVENTORY_RESERVATIONS : holds
    PRODUCT_VARIANTS ||--o{ STOCK_MOVEMENTS : changes
    ORDERS ||--o{ ORDER_STATUS_HISTORY : tracks
    ORDERS ||--o{ PAYMENTS : attempts
    PAYMENTS o|--o{ PAYMENT_EVENTS : receives
    ORDERS o|--o{ EMAIL_OUTBOX : notifies
    AUTH_CHALLENGES o|--o{ EMAIL_OUTBOX : verifies
    EMAIL_OUTBOX ||--o{ EMAIL_ATTEMPTS : tries
```

```mermaid
erDiagram
    USERS o|--o{ CHAT_SESSIONS : owns
    CHAT_SESSIONS ||--o{ CHAT_MESSAGES : contains
    USERS o|--o{ AUDIT_LOGS : acts
```

Draft có thể có 0 SKU; khi xuất bản cần ít nhất một SKU đang bán. Chat session chỉ thuộc user hoặc guest. Quan hệ FK và optional reference đầy đủ bên dưới.

## 3. Tài khoản và media

| Bảng | Cột | Ràng buộc |
|---|---|---|
| users | id, username v(50)?, email v(254)?, password_hash txt?, full_name v(150)?, phone v(20)?, role enum, status enum, version int, avatar_asset_id?, email_verified_at?, last_login_at?, ct, ut | Unique username/email chuẩn hóa khi có; role CUSTOMER/STAFF/ADMIN, status INVITED/ACTIVE/SUSPENDED/REVOKED; email_verified_at chỉ khi email có; local login cần username + hash; social có thể chưa có; avatar FK |
| social_identities | id, user_id FK, provider enum, provider_user_id v(255), provider_email v(254)?, provider_email_verified bool?, ct, last_used_at? | UNIQUE(provider, provider_user_id), UNIQUE(user_id, provider); GOOGLE/FACEBOOK; không lưu provider access token P0 |
| auth_sessions | id, user_id FK, token_hash v(128), csrf_token_hash v(128), expires_at, revoked_at?, last_used_at, ct | UNIQUE(token_hash); expires_at > ct, revoke/role kiểm tra khi auth |
| auth_challenges | id, user_id FK?, kind enum, target_email v(254)?, token_hash v(128), context j?, expires_at, consumed_at?, failed_attempts int default 0, ct | Unique token hash; EMAIL_VERIFY/OAUTH_STATE; P1 PASSWORD_RESET; OAuth state có context ràng buộc browser/provider, dữ liệu nhạy cảm ngắn hạn mã hóa; token một lần |
| media_assets | id, bucket v(255), object_key txt, generation v(32)?, original_filename v(255)?, content_type v(100)?, size_bytes bigint?, width int?, height int?, checksum v(128)?, purpose enum, target_id uuid, visibility enum, status enum, uploaded_by FK, ct, ut, deleted_at? | UNIQUE(bucket,object_key); purpose AVATAR/CATEGORY/PRODUCT/BRAND; visibility PRIVATE/PUBLIC_CATALOG; ready cần generation, MIME, size/dimensions > 0 |

Media status: PENDING, READY, FAILED, DELETE_PENDING, DELETED. Ảnh READY chưa đồng nghĩa public: đối tượng liên kết phải đang được phép hiển thị. User.avatar_asset_id chỉ AVATAR của user; category/brand/product kiểm tra đúng purpose + target_id; target_id là liên kết polymorphic do service kiểm chứng, không thay FK liên kết ảnh.

## 4. Catalog và SKU

| Bảng | Cột | Ràng buộc |
|---|---|---|
| categories | id, parent_id FK self?, kind enum, name v(150), slug v(180), description txt?, cover_asset_id FK?, sort_order int default 0, is_active bool default true, version int, ct, ut | Slug unique; BIKE/ACCESSORY; cây không vòng, parent cùng loại |
| brands | id, name v(150), slug v(180), description txt?, logo_asset_id FK?, country v(100)?, is_active bool default true, version int, ct, ut | Slug unique; brand_id nullable cho hàng không hãng |
| products | id, category_id FK?, brand_id FK?, kind enum, slug v(220), name v(200), model_name v(120)?, model_year smallint?, short_description v(500)?, description txt?, specifications j default {}, source_info j?, warranty_months int?, status enum, version int default 1, created_by FK, updated_by FK, ct, ut | Slug unique, category bắt buộc khi xuất bản, kind khớp category. DRAFT/ACTIVE/HIDDEN/DISCONTINUED; warranty ≥ 0; version optimistic lock |
| product_variants | id, product_id FK, sku v(80), color v(80)?, size v(80)?, option_values j default {}, option_key v(255), specifications j default {}, list_price bigint, status enum, version int, ct, ut | SKU unique, UNIQUE(product_id, option_key chuẩn hóa), list_price > 0, ACTIVE/HIDDEN/DISCONTINUED |
| product_images | id, product_id FK, variant_id FK?, asset_id FK, alt_text v(255)?, sort_order int, is_primary bool default false, ct | UNIQUE(product_id, asset_id); UNIQUE(product_id, sort_order); partial unique 1 primary/product; variant thuộc chính product |

Thuộc tính chung và thuộc tính biến thể dùng JSONB có schema theo kind/category; màu/cỡ/SKU và giá ở cột riêng để lọc. Variant chỉ override các thông số cho phép; không trộn 2 SKU. option_key được chuẩn hóa từ màu, cỡ, cấu hình, mặc định DEFAULT cho SKU đơn. Chỉ lưu giá niêm yết. Quyền hưởng khuyến mãi thuộc ví và đợt voucher. Public query lọc tất cả tổ tiên active, product ACTIVE, variant ACTIVE; mặc định ẩn thương hiệu khỏi danh sách hãng, giữ sản phẩm đang bán theo [thiết kế Admin](../design/admin-design.md).

### Schema thông số

| Loại | Product (chung) | SKU (biến thể) |
|---|---|---|
| Xe | bicycle_type, frame_material, fork_type, brake_type, drivetrain, speeds, wheel_diameter, tire_spec, weight_kg?, size_chart?, compatible_standards? | frame_size, wheel_diameter override?, tire_spec override?, color, drivetrain override?, weight_kg? |
| Phụ kiện | accessory_type, material, mount_standard?, compatible_standards?, dimensions_mm?, weight_g?, source_ref | color, size, option_values, head_circumference_cm?, lumen?, battery_type?, lock_length_cm? |

Đơn vị cm/mm/kg/g thống nhất; không biết = null/missing, không gán 0. Size chart/compatibility phải có model/đời và nguồn. Validate schema riêng từng nhóm phụ kiện; chỉ trường cần cho publish bắt buộc theo quy tắc catalog, không bắt mọi thông số khảo sát.

## 5. Kho và giữ tồn

| Bảng | Cột | Ràng buộc |
|---|---|---|
| inventories | variant_id PK/FK, on_hand int default 0, reserved int default 0, version int default 1, ut | CHECK 0 ≤ reserved ≤ on_hand; một inventory/SKU |
| inventory_reservations | id, order_item_id FK unique, variant_id FK, quantity int, status enum, expires_at, released_at?, consumed_at?, ct, ut | qty > 0, khớp order item và SKU; RESERVED/CONSUMED/RELEASED; chỉ một kết thúc |
| stock_movements | id, variant_id FK, reservation_id FK?, actor_user_id FK?, kind enum, delta_on_hand int, delta_reserved int, reason v(255), request_key v(128), ct | Unique request_key cho một movement; IMPORT/ADJUST/RESERVE/CONSUME/RELEASE; delta phù hợp kind |

Khi tạo đơn, giữ đủ tất cả dòng trong transaction. Consume: on_hand và reserved cùng giảm qty. Release: chỉ reserved giảm. reserved phải bằng tổng lượng reservation RESERVED (đối chiếu/job audit); stock_movements append-only. Không release chỉ vì expires_at; cần payment an toàn.

## 6. Đơn hàng

| Bảng | Cột | Ràng buộc |
|---|---|---|
| orders | id, order_number v(40), user_id FK, status enum, customer_name v(150), customer_email v(254), customer_phone v(20), shipping_address j, assigned_staff_id FK?, version int, subtotal_amount bigint, discount_amount bigint default 0, voucher_snapshot j?, shipping_fee bigint default 0, total_amount bigint, currency char(3) default VND, idempotency_key v(128), request_hash v(128), payment_deadline, allocated_payment_id FK?, paid_at?, ct, ut | Unique order_number, UNIQUE(user_id,idempotency_key), allocated_payment_id unique; payment phải thuộc order; total=subtotal−discount+shipping, 0≤discount≤subtotal, total>0, subtotal>0, shipping≥0, currency VND; paid_at cùng allocation |
| order_items | id, order_id FK, variant_id FK, product_name v(200), sku v(80), variant_snapshot j, image_asset_id FK?, unit_list_price bigint, unit_price bigint, quantity int, ct | UNIQUE(order_id,variant_id); Đơn mới có unit_list_price = unit_price > 0, quantity > 0. Tổng dòng = unit_price × quantity. Chỉ trừ voucher một lần ở cấp đơn, bảo toàn snapshot cũ |
| order_status_history | id, order_id FK, from_status enum?, to_status enum, actor_user_id FK?, reason v(255), ct | Append-only; trạng thái theo state machine |

Order enum: PENDING_PAYMENT, CONFIRMED, PREPARING, SHIPPING, COMPLETED, CANCELLED, EXPIRED. Với Stripe, CONFIRMED trở đi cần allocated_payment_id; PENDING/CANCELLED/EXPIRED không có khoản phân bổ. Tổng subtotal đối chiếu các dòng trong transaction. Shipping JSON: country VN, province, ward, street_address, note?; không tự thay khi profile đổi. Dùng sổ địa chỉ hiện có, chụp địa chỉ nhận riêng từng đơn. Payment deadline đề xuất 35 phút từ tạo đơn, gồm tối đa 5 phút khởi tạo và ít nhất 30 phút cho Session. requested_expires_at lưu cố định theo attempt để retry cùng tham số; đối chiếu hạn thực provider. Không tự gia hạn; trạng thái chưa rõ vẫn giữ tồn đến khi an toàn. Chính sách chờ duyệt theo integration-design.

## 7. Thanh toán

| Bảng | Cột | Ràng buộc |
|---|---|---|
| payments | id, order_id FK, provider enum, environment enum, payment_mode enum, expected_amount bigint, paid_amount bigint?, currency char(3), status enum, review_required bool default false, review_reason txt?, session_id v(255)?, intent_id v(255)?, idempotency_key v(128), requested_expires_at, provider_expires_at?, paid_at?, last_error_code v(80)?, ct, ut | Provider STRIPE, environment theo APP_ENV, payment_mode TEST/LIVE (P0 TEST), unique provider/env/mode/session_id, intent_id, idempotency_key khi có; expected>0, paid≥0; partial unique một attempt hoạt động/không rõ mỗi order |
| payment_events | id, payment_id FK?, provider enum, environment enum, payment_mode enum, provider_event_id v(255), event_type v(120), object_id v(255), event_created_at, received_at, status enum, payload j, attempts int default 0, next_attempt_at?, lease_until?, processed_at?, error_code v(80)? | UNIQUE(provider,environment,payment_mode,provider_event_id); RECEIVED/PROCESSING/PROCESSED/REVIEW_REQUIRED; chỉ payload cần thiết, không secret/thẻ |

Partial unique active: CREATING/PENDING/PROCESSING/REVIEW_REQUIRED. Khoản thu thực tế SUCCEEDED có thể có cờ review nếu chưa phân bổ (thu trùng/thu muộn); không unique SUCCEEDED/order để giữ bằng chứng. Allocation duy nhất nằm ở orders. REVIEW_REQUIRED status chặn phiên mới khi kết quả còn mơ hồ; review_required flag dùng cho khoản thu đã xác minh nhưng bất thường. Các trạng thái còn lại FAILED/EXPIRED/CANCELLED. Tạo FK orders.allocated_payment_id sau payments; enforce cùng order bằng FK composite (allocated_payment_id,id) → payments(id,order_id) với unique tương ứng.

## 8. Email

| Bảng | Cột | Ràng buộc |
|---|---|---|
| email_outbox | id, order_id FK?, challenge_id FK?, invitation_id FK?, voucher_id FK?, event_type enum, dedup_key v(160), recipient v(254), payload j, environment enum, mail_mode enum, status enum, attempt_count int default 0, next_attempt_at, lease_until?, lease_token v(128)?, provider_message_id v(255)?, accepted_at?, last_error_code v(80)?, ct, ut | UNIQUE(dedup_key); đúng một nguồn order, challenge, invitation hoặc voucher. Hỗ trợ STAFF_INVITED và VOUCHER_GRANTED; environment theo APP_ENV, mail_mode SANDBOX/LIVE, partial unique order_id + event_type cho xác nhận |
| email_attempts | id, outbox_id FK, attempt_no int, status enum, provider_message_id v(255)?, error_code v(80)?, started_at, finished_at? | UNIQUE(outbox_id,attempt_no); attempts ghi dấu vết REQUESTED/ACCEPTED/RETRYABLE/FAILED/UNKNOWN |

Outbox status: PENDING, SENDING, PROVIDER_ACCEPTED, FAILED_PERMANENT, OUTCOME_UNKNOWN. Payload xác nhận snapshot, không token/thẻ; với email xác minh và lời mời, token một lần lưu hash phía challenge hoặc invitation và phần cần gửi lưu mã hóa ngắn hạn, xóa sau gửi/hết hạn. Email lease hết khi đang SENDING phải đối soát/đánh unknown, không tự resend.

## 9. Chat và audit

| Bảng | Cột | Ràng buộc |
|---|---|---|
| chat_sessions | id, user_id FK?, guest_token_hash v(128)?, scope enum, title v(200)?, context j, status enum, expires_at, ct, ut | XOR user/guest; ADMIN cần user Admin được kiểm tra mỗi request; USER/ADMIN; ACTIVE/ARCHIVED |
| chat_messages | id, session_id FK, role enum, content txt, references j?, model_name v(100)?, latency_ms int?, request_id v(100)?, ct | USER/ASSISTANT; references gồm SKU/order trong phạm vi cho phép, không lưu secrets; dedupe request gửi lặp theo session/role/request_id khi có |
| audit_logs | id, actor_user_id FK?, action v(100), entity_type v(80), entity_id uuid?, changes j, request_id v(100), ct | Append-only; lọc PII/token/secret; thay đổi admin và nghiệp vụ cần kiểm tra |

## 10. Index, migration, mở rộng

| Nhóm | Index chính (ngoài PK/unique) |
|---|---|
| Auth | auth_sessions(user_id,expires_at), auth_challenges(expires_at) |
| Catalog | categories(parent_id), products(category_id,status), products(brand_id), variants(product_id,status), variants(list_price), images(product_id) |
| Kho/order | reservations(status,expires_at), movements(variant_id,ct), orders(user_id,ct), orders(status,payment_deadline), orders(paid_at), items(variant_id), history(order_id,ct) |
| Payment/mail | payments(order_id,status), payment_events(status,next_attempt_at), outbox(status,next_attempt_at), attempts(outbox_id) |
| Chat/audit | sessions(user_id,scope,ut), sessions(guest_token_hash,scope), messages(session_id,ct), audit(entity_type,entity_id,ct) |

Lọc hiệu lực voucher theo thời điểm truy vấn và đo trước khi tối ưu chỉ mục. Migration theo thứ tự users/media (FK vòng thêm sau), catalog, inventory, order/payment (FK vòng thêm sau), mail, chat/audit. Test ràng buộc và restore; không reset DB shared. P1: carts/cart_items, refunds/returns, knowledge_chunks + vector; chỉ thêm khi scope duyệt.

## 11. Bổ sung cho Staff và voucher

| Quan hệ đích | Dữ liệu và bất biến |
|---|---|
| staff_invitations | id, user_id, invited_by, token_hash duy nhất, expires_at, consumed_at?, revoked_at?, ct. Tối đa một lời mời chưa dùng/chưa thu hồi mỗi tài khoản. Thu hồi bản trước khi cấp lại |
| voucher_programs | id, name, description, rule, scope, version, archived_at?, created_by. Quy tắc FIXED theo VND hoặc PERCENT kèm cap, min_spend, phạm vi và các ID hợp lệ theo loại |
| voucher_releases | id, program_id, rule_snapshot, scope_snapshot, channel, starts_at, ends_at, quota, issued_count, audience_filter?, status, assigned_staff_id?, published_by?, version. DRAFT/SCHEDULED/ACTIVE/PAUSED/ENDED. Đầu trước cuối, 0 ≤ issued_count ≤ quota. Quy tắc và phạm vi bất biến sau phát hành |
| voucher_recipients | release_id, customer_id, selected_by, selected_at, status, reason?. Khóa duy nhất theo đợt và khách. Chỉ dùng cho danh sách riêng được Admin duyệt |
| user_vouchers | id, release_id, customer_id, issued_at, expires_at, status. UNIQUE(release_id,customer_id). Khóa đợt khi cấp và tăng issued_count cùng commit. Thư lỗi không tạo bản ghi mới |
| voucher_redemptions | id, voucher_id, order_id unique, amount, state, held_at, released_at?, used_at?. Partial unique theo voucher_id cho HELD hoặc USED. Giữ lịch sử RELEASED. Chủ đơn trùng chủ ví |
| operational_issues | id, order_id? hoặc variant_id?, actor_id, reason, status, ct. Đúng một đối tượng, dùng cho yêu cầu Staff chuyển Admin |
| audit_logs | Bổ sung vai trò tại thời điểm thao tác. ID đích hỗ trợ cả khóa catalog dạng text. Ghi thay đổi giá, điều chỉnh tồn, cấp quyền, phân công và phát hành |

Chỉ mục cho đơn và đợt theo người phụ trách, ví theo khách và trạng thái, đợt theo kênh và thời gian. Snapshot đơn lưu mã đợt, nội dung điều kiện và số giảm. Tổng dòng theo giá niêm yết, khoản giảm ghi một lần cấp đơn. Theo [quy tắc voucher](../requirements/roles-and-vouchers.md), không cập nhật đơn cũ khi sửa chương trình.
