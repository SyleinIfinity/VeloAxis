# Database Design — PostgreSQL (ERD v9)

Mô hình chuẩn hóa **ERD v9** (**46 bảng nghiệp vụ · 91 khóa ngoại · 504 cột · 8 chỉ mục duy nhất có điều kiện `P1`**), đối chiếu giữa [Createdb.sql](../../infrastructure/postgres/Createdb.sql), Alembic head `0014_inventory_stocktakes` và [Sơ đồ ERD v9](erd-v9/ERD-v9.md) ([PNG](erd-v9/ERD-v9.png)).

## 1. Quy ước khóa & Mã định danh nghiệp vụ (Business Codes)

- **Khóa nội bộ:** UUID cho thực thể nghiệp vụ mới, giữ khóa catalog dạng `TEXT` ổn định, `BIGINT IDENTITY` cho bảng lịch sử lớn (`audit_logs`, `stock_movements`, `order_status_history`, `order_assignments`, `chat_messages`). Tiền tệ dùng `BIGINT` nguyên VND; thời gian dùng `TIMESTAMPTZ` UTC (hiển thị `Asia/Ho_Chi_Minh`).
- **Mã định danh nghiệp vụ (sinh bằng PostgreSQL `SEQUENCE`/`IDENTITY` hoặc random an toàn, bất biến sau khi cấp):**

| Miền | Bảng | Cột vật lý | Định dạng / Ví dụ | Ràng buộc |
|---|---|---|---|---|
| A01 | `customers` | `customer_code` | `KH-000001` | `UNIQUE NOT NULL` |
| G01 | `internal_roles` | `role_code` | `STAFF` / `ADMIN` | PK |
| G02 | `internal_accounts` | `employee_code` | `NV-000001`, `QT-000001` | `UNIQUE NOT NULL` |
| B01 | `categories` | `category_code` | `DM-0001` | `UNIQUE NOT NULL` |
| B02 | `brands` | `brand_code` | `TH-0001` | `UNIQUE NOT NULL` |
| B03 | `products` | `product_code` | `SP-000001` | `UNIQUE NOT NULL` |
| B04 | `product_variants` | `sku` / `barcode` | `GNT-CTD3-BLK-M` / GTIN-EAN | `sku UNIQUE NOT NULL`, `barcode UNIQUE NULL` |
| C02 | `orders` | `order_number` | `VA-020261` | `BIGINT IDENTITY UNIQUE NOT NULL` |
| C05 | `stock_movements` | `id` | `BDK-000001` | `BIGINT IDENTITY PK` |
| C08 | `stocktakes` | `stocktake_code` | `PKK-000001` | `UNIQUE NOT NULL`, `seq_stocktake_code` và trigger bất biến |
| D01 | `payments` | `transaction_code` | `GD-000001` | `UNIQUE NOT NULL` |
| E01 | `voucher_programs` | `program_code` | `KM-000001` | `UNIQUE NOT NULL` |
| E02 | `voucher_releases` | `code` / `promo_code` | `PH-000001` / `VELO10` | `code UNIQUE NOT NULL`, `promo_code UNIQUE NULL` *(bắt buộc NULL với TARGETED)* |
| E04 | `customer_vouchers` | `voucher_code` | `VX-7K9M-2Q8P` | `UNIQUE NOT NULL` (ngẫu nhiên an toàn) |
| F04 | `operational_issues` | `issue_code` | `YC-000001` | `UNIQUE NOT NULL` |
| H01 | `support_conversations` | `conversation_code` | `TV-000001` | `UNIQUE NOT NULL` |

### Kiểm soát tính toàn vẹn

- Mã tra cứu bắt buộc phải có nội dung, không có khoảng trắng ở hai đầu. Mã do hệ thống cấp, số đơn và số biến động kho được bảo vệ khi cập nhật. SKU do cửa hàng quản lý, barcode và promo code tùy chọn không thuộc nhóm mã tự sinh.
- C05 khóa cặp biến động tồn thực và tồn giữ theo loại nghiệp vụ. Nhập chỉ tăng tồn thực, điều chỉnh chỉ đổi tồn thực, giữ và nhả chỉ đổi tồn giữ, xuất giảm hai số lượng bằng nhau.
- Truy vấn đơn theo nhân viên dùng chỉ mục `(assigned_staff_id, created_at DESC, id DESC)` cho đơn đã phân công.
- [Kiểm thử cấu trúc](../../backend/tests/integration/test_schema.py) đối chiếu kiểu và nullability từng cột theo thứ tự từ điển ERD, nhóm PK, FK, UNIQUE và P1. Alembic kiểm tra thêm ORM. [Kiểm thử migration](../../backend/tests/integration/test_migration_path.py) so sánh SQL độc lập với đường nâng cấp. Xem [cách nâng cấp](../development/database-migration.md).

## 2. Tổng quan 9 miền (46 bảng)

### A · Khách hàng & mua sắm (5 bảng: `A01–A05`)
- Tách hoàn toàn khỏi nhân viên/quản trị. Một Gmail có thể tồn tại đồng thời ở `A01` và `G02` với vòng đời, mật khẩu và phiên hoàn toàn độc lập.
- `customers` (`A01`): `customer_code` (`KH-`), `status` (`ACTIVE | SUSPENDED`), `email_verified_at`, `avatar_asset_id`.
- `social_identities` (`A02`): **chỉ dành cho khách hàng** (`GOOGLE`/`FACEBOOK`), `UNIQUE(provider, provider_user_id)` và `UNIQUE(customer_id, provider)`.
- `customer_sessions` (`A03`): cookie riêng `veloaxis_session`, lưu `token_hash`, `csrf_token_hash`, `revoked_at`, `last_used_at`.
- `customer_challenges` (`A04`): OTP đăng ký, xác minh email, đổi/đặt lại mật khẩu, OAuth state (`failed_attempts`, `consumed_at`, `revoked_at`).
- `customer_addresses` (`A05`): sổ địa chỉ giao hàng có `recipient_name`, `recipient_phone`, `province_code/name`, `ward_code/name`, `address_line`; partial unique `P1` tối đa 1 địa chỉ mặc định mỗi khách.

### G · Tài khoản nội bộ & phân quyền Staff/Admin (5 bảng: `G01–G05`)
- `internal_roles` (`G01`): đúng 2 vai trò cố định `STAFF`, `ADMIN`.
- `internal_accounts` (`G02`): `employee_code` (`NV-` / `QT-`), `role_code`, `created_by`, `status` (`INVITED | ACTIVE | SUSPENDED | REVOKED`), `password_hash NULL` khi còn `INVITED` và bắt buộc khác `NULL` khi đã `ACTIVE`.
- `staff_invitations` (`G03`): lời mời kích hoạt một lần qua Gmail (`recipient_email`, `token_hash`, `expires_at`, `activated_at`, `revoked_at`); partial unique `P1` tối đa 1 lời mời đang chờ mỗi tài khoản nội bộ.
- `internal_sessions` (`G04`): cookie riêng `veloaxis_internal_session` — tách hẳn `A03`, thu hồi Staff chỉ đóng `G04` và giữ nguyên phiên mua hàng `A03`.
- `internal_challenges` (`G05`): đặt lại mật khẩu nội bộ — chỉ phát sinh cho tài khoản nội bộ `ACTIVE` (chặn nhân viên `INVITED` bỏ qua liên kết kích hoạt `G03`).

### B · Sản phẩm & biến thể (6 bảng: `B01–B06`)
- B02 bắt buộc có `logo_asset_id`. Trigger kiểm tra ảnh BRAND công khai, READY và ngăn xóa mềm ảnh đang dùng.
- `categories` (`B01`), `brands` (`B02`), `products` (`B03`): trạng thái `DRAFT | ACTIVE | HIDDEN | DISCONTINUED`, người tạo/cập nhật tham chiếu `G02 internal_accounts`.
- `product_variants` (`B04`): **duy nhất `list_price` > 0**, hỗ trợ `barcode UNIQUE NULL`, cho phép `color`/`size NULL`, định danh cấu hình bằng `UNIQUE(product_id, option_key)`.
- `product_images` (`B05`): FK ghép `(product_id, variant_id) → product_variants(product_id, id)`; partial unique `P1` tối đa 1 ảnh chính mỗi sản phẩm.
- `favorites` (`B06`): `(customer_id, variant_id)` PK ghép — chỉ khách hàng lưu yêu thích.

### C · Đơn hàng & tồn kho (9 bảng, `C01–C09`)
- `inventories` (`C01`): `on_hand`, `reserved`, `CHECK (0 <= reserved <= on_hand)`, `version`.
- `orders` (`C02`): tách rõ `customer_id → A01` và `assigned_staff_id → G02`; `order_number` (`VA-`), `payment_deadline NOT NULL`, `settled_payment_id` với FK ghép `F3 (id, settled_payment_id) → payments(order_id, id)` và `U4 (id, customer_id)`.
- `order_items` (`C03`, 8 cột, lưu snapshot `unit_price`) ↔ `inventory_reservations` (`C04`): quan hệ **`1 — 0..1`** theo khóa ghép `(order_id, variant_id)`.
- `stock_movements` (`C05`): `internal_account_id → G02`, loại `IMPORT | ADJUST | RESERVE | RELEASE | CONSUME`.
- `order_status_history` (`C06`): phân biệt 3 chủ thể `actor_type IN ('CUSTOMER', 'INTERNAL', 'SYSTEM')` với FK ghép `F3 (order_id, customer_id) → orders(id, customer_id)` chống khách khác ghi trạng thái chéo đơn.
- `order_assignments` (`C07`): lịch sử phân công đơn giữa các tài khoản nội bộ `G02`.

- `stocktakes` (C08) lưu phiếu và quyết định. `submitted_by` bắt buộc và `reviewed_by` tùy trạng thái đều tham chiếu G02. Khi chờ duyệt, cả người duyệt, thời điểm và ghi chú phải trống. Quyết định cần người khác người lập. Từ chối cần lý do.
- `stocktake_items` (C09) dùng PK ghép `(stocktake_id, variant_id)` liên kết C08 và C01. Từng dòng lưu phiên bản, tồn, lượng giữ và số đếm. Khi duyệt, toàn bộ SKU phải còn khớp phiên bản và số dư tại thời điểm lập.
- C05 liên kết C09 qua FK ghép `(stocktake_id, variant_id)`. P1 chỉ áp dụng cho biến động có `stocktake_id`. Mỗi dòng lệch đã duyệt chỉ sinh một `ADJUST` và dòng khớp không tăng phiên bản. Khi từ chối, tồn kho giữ nguyên. Nếu giao dịch thất bại, toàn bộ thay đổi trong lần xử lý đó được hoàn tác. Xem [quy trình kiểm kê](../requirements/business-processes.md#kiểm-kê-kho-bp-06).
- Khi nhận hàng hoàn, C06 lưu sự kiện `RETURN_RECEIVED` và chi tiết kiểm nhận trong `details`. C02 có thể chuyển `RETURNED`. Chỉ hàng đạt yêu cầu được nhập lại. Không dùng phiếu kiểm kê để cộng lại lô hàng hoàn.

### D · Thanh toán và thông báo (6 bảng, `D01–D06`)
- `payments` (`D01`): quan hệ **`1 — N`** từ `orders` (`transaction_code GD-...`), partial unique `P1` tối đa 1 giao dịch đang mở hoặc chờ đối soát mỗi đơn.
- `payment_events` (`D02`): hỗ trợ webhook đến sớm (`payment_id NULL`), chống lặp `UNIQUE(provider, environment, payment_mode, provider_event_id)`.
- `email_outbox` (`D03`) & `email_attempts` (`D04`): nối đúng 1 trong **5 nguồn** (`order_id`, `customer_challenge_id`, `invitation_id`, `voucher_id`, `internal_challenge_id`) qua `CHECK (num_nonnulls(...) = 1)`, `dedup_key UNIQUE`, partial unique `P1` cho `ORDER_PAYMENT_SUCCEEDED` mỗi đơn.

- `customer_notifications` (D05) gắn từng thông báo với A01, chống trùng qua `source_key` và lưu thời điểm đọc độc lập với email.
- `payment_refunds` (D06) dùng `payment_id` làm PK kiêm FK đến D01. `requested_by` trỏ tới G02. D01 hỗ trợ COD đã thu đủ và hoàn tiền Stripe khi được xác nhận.

### E · Chương trình Voucher (5 bảng: `E01–E05`)
- Chỉ khách hàng (`A01`) được sở hữu và sử dụng voucher; quản trị và phân công thuộc `G02`.
- `voucher_programs` (`E01`) → `voucher_releases` (`E02`, `code PH-`, `promo_code`) → `voucher_recipients` (`E03`, surrogate `id UUID PK` + `U1(release_id, customer_id)` + `selected_by → G02`) & `customer_vouchers` (`E04`, `voucher_code VX-`, `U1(release_id, customer_id)`, `U3(id, customer_id)`) → `voucher_redemptions` (`E05`, thêm `customer_id NOT NULL` cùng 2 FK ghép `F1(voucher_id, customer_id)` & `F2(order_id, customer_id)` bảo đảm ở tầng DB chủ voucher trùng chủ đơn + partial unique `P1` tối đa 1 lượt `HELD`/`USED` mỗi `voucher_id`).

### F · Dữ liệu hỗ trợ (5 bảng: `F01–F05`)
- `media_assets` (`F01`): ràng buộc XOR chủ sở hữu (`customer_id` chỉ cho `AVATAR`, `internal_account_id` cho catalog & avatar nội bộ).
- `chat_sessions` (`F02`, 10 cột): tách 3 chủ thể theo phạm vi (`USER` thuộc khách `customer_id` hoặc khách vãng lai `guest_token_hash`; `ADMIN` bắt buộc thuộc `internal_account_id`).
- `chat_messages` (`F03`): lưu `references` JSONB, `model_name`, `latency_ms`, `request_id`.
- `operational_issues` (`F04`): mã `YC-...`, `reported_by` & `resolved_by` tham chiếu `G02`, XOR `order_id` / `variant_id`.
- `audit_logs` (`F05`, 12 cột): phân biệt rõ `actor_type` (`CUSTOMER | INTERNAL | SYSTEM`), `customer_id`, `internal_account_id`, `actor_role`, `entity_type`, `entity_id NOT NULL`, `changes` JSONB, `reason`, `request_id NOT NULL`.

### H · Tư vấn trực tiếp
- H01 lưu chủ phiên khách hoặc mã băm của khách vãng lai. Liên kết tới phiên AI là tùy chọn và được đặt NULL khi xóa phiên AI.
- H02 giữ lịch sử giao việc. H03 chống gửi trùng theo phiên và kiểm tra phân công qua FK ghép. API cần kiểm tra chủ phiên, quyền STAFF đang nhận, trạng thái và đồng ý chuyển từ AI trước khi ghi.

### I · Giỏ hàng (I01–I02)

- `carts.customer_id` duy nhất trỏ tới A01. Khách chưa thêm hàng có thể chưa có giỏ. Phiên bản giỏ được kiểm tra khi ghi.
- `cart_items` dùng khóa chính ghép `(cart_id, variant_id)`, tham chiếu B04, lưu số lượng 1–10 và trạng thái chọn. Không lưu giá hay giữ tồn. Xem [hợp đồng dự kiến](api-design.md#gio-hang).

## 3. Tổng hợp 7 chỉ mục duy nhất có điều kiện (`P1`)

| Bảng | Chỉ mục | Cột | Điều kiện `WHERE` |
|---|---|---|---|
| `customer_addresses` | `customer_addresses_one_default_per_customer_idx` | `customer_id` | `is_default = true` |
| `product_images` | `product_images_one_primary_per_product_idx` | `product_id` | `is_primary = true` |
| `payments` | `payments_one_active_per_order_idx` | `order_id` | `status IN ('CREATING', 'PENDING', 'PROCESSING', 'REVIEW_REQUIRED')` |
| `email_outbox` | `email_outbox_one_payment_succeeded_per_order_idx` | `order_id` | `event_type = 'ORDER_PAYMENT_SUCCEEDED'` |
| `voucher_redemptions` | `voucher_redemptions_one_active_per_voucher_idx` | `voucher_id` | `status IN ('HELD', 'USED')` |
| `staff_invitations` | `staff_invitations_one_pending_per_staff_idx` | `internal_account_id` | `activated_at IS NULL AND revoked_at IS NULL` |
| `support_assignments` | `support_one_open_idx` | `conversation_id` | `ended_at IS NULL` |
