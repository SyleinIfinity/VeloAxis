# 04 · Phan Văn Khánh — Chuẩn hóa cấu trúc DB trên Cloud SQL & bổ sung Khuyến mãi (Voucher)

**Nhánh làm việc** · Tạo từ `dev`: `feature/04-phan-van-khanh-db-vouchers-catalog`

**Mục tiêu** · Chuẩn hóa lại cấu trúc cơ sở dữ liệu PostgreSQL trên Cloud SQL (`veloaxis_lab`) và đồng bộ kịch bản khởi tạo [Createdb.sql](../../../infrastructure/postgres/Createdb.sql) cùng chuỗi Alembic migration chuẩn tại `backend/alembic/versions/`, bổ sung đầy đủ hệ thống bảng **Khuyến mãi (Voucher)** và chuẩn hóa bảng **Catalog (Sản phẩm / Danh mục / Thương hiệu / SKU)** để làm nền tảng trực tiếp cho nhiệm vụ 04 của Võ Hoàng Định và Huỳnh Minh Dũng.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/04-phan-van-khanh-rp.md`

## Đọc trước

- [Thiết kế CSDL v0.3](../../architecture/database-design.md) — đặc biệt mục 4 (Catalog & SKU), mục 6 (Đơn hàng), mục 8 (Email Outbox) và mục 11 (Staff & Voucher).
- [Quy tắc phân quyền và voucher](../../requirements/roles-and-vouchers.md) — vòng đời chương trình, đợt phát hành, ví cá nhân và giữ lượt voucher.
- [Quy trình migration](../../development/database-migration.md) — nguyên tắc an toàn, bảo toàn dữ liệu hiện có, không reset/drop DB dùng chung.
- [Createdb.sql](../../../infrastructure/postgres/Createdb.sql) — schema baseline `0006` hiện hành trên `veloaxis_lab`.

## Nhiệm vụ

1. **Thiết lập chuỗi Alembic chuẩn trong `backend/alembic/versions/`:**
   - Tạo baseline revision `0006` khớp trạng thái hiện hành của `veloaxis_lab` (để DB mới chạy được từ đầu và DB `veloaxis_lab` đang ở `0006` nâng cấp thẳng lên `0007` không xung đột).
   - Tạo migration revision `0007_standardize_catalog_and_add_vouchers` có kiểm thử upgrade (và kiểm tra tính an toàn/tương thích ngược với dữ liệu hiện tại).

2. **Bổ sung đầy đủ cấu trúc Khuyến mãi (Voucher) vào DB:**
   - Tạo 5 bảng chuẩn hóa với đầy đủ PK, FK, `CHECK`, `UNIQUE` và partial unique index theo [database-design.md](../../architecture/database-design.md#11-bổ-sung-cho-staff-và-voucher):
     - `voucher_programs` — chương trình voucher tái sử dụng (`discount_type` `FIXED`/`PERCENT`, `discount_value`, `max_discount_amount`, `min_spend_amount`, `scope_type` `ALL`/`CATEGORY`/`PRODUCT`/`VARIANT`, `scope_ids`, `version`, `archived_at`, `created_by`, `created_at`, `updated_at`).
     - `voucher_releases` — đợt phát hành chụp bất biến `rule_snapshot` và `scope_snapshot`, kênh `PUBLIC`/`TARGETED`, thời gian `starts_at < ends_at`, hạn mức `0 <= issued_count <= quota`, trạng thái `DRAFT`/`SCHEDULED`/`ACTIVE`/`PAUSED`/`ENDED`, `assigned_staff_id`, `published_by`, `version`.
     - `voucher_recipients` — danh sách khách hàng được Admin duyệt cho đợt `TARGETED` (`UNIQUE(release_id, customer_id)`, trạng thái duyệt/gửi, lý do).
     - `user_vouchers` — ví voucher của từng khách (`UNIQUE(release_id, customer_id)`, trạng thái `AVAILABLE`/`HELD`/`USED`/`EXPIRED`, `issued_at`, `expires_at`).
     - `voucher_redemptions` — giữ/dùng lượt voucher gắn đơn hàng (`UNIQUE(order_id)`, trạng thái `HELD`/`USED`/`RELEASED`, partial unique index tối đa 1 bản ghi `HELD`/`USED` mỗi `voucher_id`).
   - Bổ sung các cột hỗ trợ voucher & vận hành trên `orders` (`subtotal_amount`, `discount_amount`, `voucher_snapshot`, `shipping_fee`, `assigned_staff_id`, `version`, `customer_email`, backfill an toàn cho đơn cũ).
   - Mở rộng `email_outbox` (`order_id` nullable, bổ sung `event_type`, `dedup_key`, `payload`, `voucher_id`, `invitation_id`, `environment`, `mail_mode`, `last_error_code`, `accepted_at`) để sẵn sàng xếp hàng gửi mail `VOUCHER_GRANTED` và `STAFF_INVITED`.

3. **Chuẩn hóa bảng Catalog phục vụ tạo, sửa, ẩn, công khai sản phẩm:**
   - `categories`: bổ sung `parent_id` (FK self), `kind` (`BIKE`/`ACCESSORY`), `slug` (unique), `description`, `sort_order`, `is_active`, `version`, `created_at`, `updated_at` (backfill từ dữ liệu hiện có).
   - `brands`: bổ sung `slug` (unique), `description`, `country`, `is_active`, `version`, `created_at`, `updated_at` (backfill từ dữ liệu hiện có).
   - `products`: bổ sung `kind` (`BIKE`/`ACCESSORY`), `slug` (unique), `model_name`, `model_year`, `short_description`, `source_info`, `warranty_months`, `status` (`DRAFT`/`ACTIVE`/`HIDDEN`/`DISCONTINUED`, mặc định `ACTIVE` cho dữ liệu đang bán hiện tại và `DRAFT` cho bản ghi tạo mới), `version`, `created_by`, `updated_by`, `created_at`, `updated_at`.
   - `product_variants`: bổ sung `sku` (unique), `option_values`, `option_key`, `specs`, `list_price` (backfill từ `original`/`price` > 0), `status` (`ACTIVE`/`HIDDEN`/`DISCONTINUED`), `version`, `created_at`, `updated_at`; giữ nguyên các cột cũ (`price`, `original`, `image`) và view `variants`, `order_details` để không làm gãy API hiện hành.
   - `inventories`: bổ sung `reserved` (`0 <= reserved <= stock`), `version`, `updated_at`.
   - Tạo đầy đủ index truy vấn cho voucher (`voucher_releases(channel, status, starts_at, ends_at)`, `user_vouchers(customer_id, status, expires_at)`, `voucher_redemptions(voucher_id) WHERE state IN ('HELD', 'USED')`) và catalog (`products(kind, status)`, `products(category, status)`, `product_variants(product, status)`, `product_variants(list_price)`).

4. **Áp dụng an toàn lên Cloud SQL `veloaxis_lab` & đồng bộ `Createdb.sql`:**
   - Kiểm tra dữ liệu hiện có trên `veloaxis_lab`, sao lưu trạng thái trước khi chạy migration.
   - Chạy `alembic upgrade head` lên `veloaxis_lab` (từ `0006` → `0007`), xác minh toàn bộ bảng mới, constraint, index và toàn vẹn dữ liệu cũ.
   - Cập nhật [Createdb.sql](../../../infrastructure/postgres/Createdb.sql) lên đúng phiên bản `0007` để thành viên dựng DB local mới khớp 100% với Cloud SQL.
   - Kiểm tra test backend hiện hành (`pytest`) và healthcheck để bảo đảm không gây hồi quy.

## Tiêu chí bàn giao

- `alembic heads` chỉ có đúng 1 head (`0007`), `alembic current` trên `veloaxis_lab` đạt `0007`.
- Toàn bộ 5 bảng voucher + các cột chuẩn hóa trên `categories`, `brands`, `products`, `product_variants`, `inventories`, `orders`, `email_outbox` tồn tại đúng ràng buộc trên Cloud SQL `veloaxis_lab`.
- Dữ liệu hiện có trên `veloaxis_lab` (users, products, variants, inventories, orders, addresses, favorites) được bảo toàn nguyên vẹn.
- [Createdb.sql](../../../infrastructure/postgres/Createdb.sql) đồng bộ với schema `0007`.
- Nộp báo cáo tại `docs/team/report/04-phan-van-khanh-rp.md`, tạo PR và merge vào `dev`.
