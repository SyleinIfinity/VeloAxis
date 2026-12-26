# 04 · Phan Văn Khánh — Chuẩn hóa cấu trúc DB trên Cloud SQL & bổ sung Khuyến mãi (Voucher)

[Nhiệm vụ 04](../mission/04-phan-van-khanh.md) · Nhánh `feature/04-phan-van-khanh-db-vouchers-catalog`

## Đã làm

- **Thiết lập chuỗi Alembic migration chuẩn trong `backend/alembic/versions/`:**
  - Tạo baseline [0006_baseline.py](../../../backend/alembic/versions/0006_baseline.py) khớp trạng thái `0006` hiện có trên `veloaxis_lab` (hỗ trợ dựng mới từ DB trống và bỏ qua an toàn khi bảng đã tồn tại).
  - Tạo migration [0007_standardize_catalog_and_add_vouchers.py](../../../backend/alembic/versions/0007_standardize_catalog_and_add_vouchers.py) nâng cấp từ `0006` → `0007` (1 head duy nhất).
- **Bổ sung đầy đủ hệ thống bảng Khuyến mãi (Voucher v0.3) lên Cloud SQL `veloaxis_lab`:**
  - `voucher_programs`: chương trình tái sử dụng (`discount_type` `FIXED`/`PERCENT`, `discount_value > 0`, `max_discount_amount` bắt buộc cho `PERCENT`, `min_spend_amount >= 0`, `scope_type` `ALL`/`CATEGORY`/`PRODUCT`/`VARIANT`, `scope_ids`, `version`, `archived_at`, `created_by`).
  - `voucher_releases`: đợt phát hành (`program_id`, `code` unique nullable, `title`, `rule_snapshot`, `scope_snapshot`, `channel` `PUBLIC`/`TARGETED`, `starts_at < ends_at`, `0 <= issued_count <= quota`, `audience_filter`, `status` `DRAFT`/`SCHEDULED`/`ACTIVE`/`PAUSED`/`ENDED`, `assigned_staff_id`, `published_by`, `version`).
  - `voucher_recipients`: danh sách khách hàng duyệt cho đợt `TARGETED` (`UNIQUE(release_id, customer_id)`, `status` `SELECTED`/`GRANTED`/`SKIPPED`/`FAILED`).
  - `user_vouchers`: ví voucher từng khách (`UNIQUE(release_id, customer_id)`, `status` `AVAILABLE`/`HELD`/`USED`/`EXPIRED`, `expires_at > issued_at`).
  - `voucher_redemptions`: giữ/chốt/hoàn lượt voucher gắn đơn hàng (`UNIQUE(order_id)`, partial unique index `voucher_redemptions_one_active_per_voucher_idx` đảm bảo tối đa 1 bản ghi `HELD`/`USED` mỗi `voucher_id`, ràng buộc không đồng thời `released_at` và `used_at`).
  - Mở rộng `orders` (`subtotal_amount`, `discount_amount`, `shipping_fee`, `voucher_snapshot`, `customer_email`, `assigned_staff_id`, `version` + ràng buộc `total = subtotal_amount - discount_amount + shipping_fee`) và `email_outbox` (`order_id` nullable, `event_type`, `dedup_key`, `payload`, `voucher_id`, `environment`, `mail_mode`, `provider_message_id`, `accepted_at`, `last_error_code`).
- **Chuẩn hóa bảng Catalog phục vụ API sản phẩm (tạo, sửa, ẩn, công khai):**
  - `categories`: thêm `parent_id`, `kind` (`BIKE`/`ACCESSORY`), `slug` (unique), `description`, `sort_order`, `is_active`, `version`, `created_at`, `updated_at`; backfill chính xác 5 danh mục `BIKE` và 7 danh mục `ACCESSORY`.
  - `brands`: thêm `slug` (unique), `description`, `country`, `is_active`, `version`, `created_at`, `updated_at`.
  - `products`: thêm `kind`, `slug` (unique), `model_name`, `model_year`, `short_description`, `source_info`, `warranty_months`, `status` (`DRAFT`/`ACTIVE`/`HIDDEN`/`DISCONTINUED`, default `DRAFT` cho bản ghi mới, backfill `ACTIVE` cho 17 sản phẩm hiện có), `version`, `created_by`, `updated_by`, `created_at`, `updated_at`.
  - `product_variants`: thêm `sku` (unique), `option_values`, `option_key` (`UNIQUE(product, option_key)`), `specs`, `list_price` (`> 0`, backfill từ `GREATEST(original, price)`), `status` (`ACTIVE`/`HIDDEN`/`DISCONTINUED`), `version`, `created_at`, `updated_at`; giữ nguyên cột `price`/`original` và view `variants`, `order_details` để không làm gãy API hiện hành.
  - `inventories`: thêm `reserved` (`0 <= reserved <= stock`), `version`, `updated_at`.
- **Đồng bộ kịch bản khởi tạo DB:** cập nhật [Createdb.sql](../../../infrastructure/postgres/Createdb.sql) lên đúng phiên bản `0007`.

## Chạy và xem

```bash
cd backend
PGSSLROOTCERT="<đường-dẫn-server-ca.pem>" uv run --locked alembic heads
PGSSLROOTCERT="<đường-dẫn-server-ca.pem>" uv run --locked alembic current
```

- Với PostgreSQL local trống: chạy `infrastructure/postgres/Createdb.sql` hoặc `uv run --locked alembic upgrade head` để đạt đúng schema `0007`.

## Kiểm tra

- **Migration trên Cloud SQL `veloaxis_lab`:** `alembic upgrade head` chạy thành công từ `0006` → `0007 (head)` (chỉ có 1 head).
- **Đối chiếu schema & dữ liệu sau migration trên `veloaxis_lab`:**
  - `alembic_version`: `0007`.
  - 5 bảng voucher mới: `user_vouchers`, `voucher_programs`, `voucher_recipients`, `voucher_redemptions`, `voucher_releases`.
  - `categories`: 5 `BIKE`, 7 `ACCESSORY` (12/12 bảo toàn).
  - `products`: 10 `BIKE` (`ACTIVE`), 7 `ACCESSORY` (`ACTIVE`) (17/17 bảo toàn).
  - `product_variants`: 34 `ACTIVE`, `list_price` từ `220.000 ₫` đến `28.900.000 ₫` (34/34 bảo toàn).
  - View `variants` trả 34 dòng, view `order_details` hoạt động bình thường.
  - Cột mới trên `orders` (`assigned_staff_id`, `customer_email`, `discount_amount`, `shipping_fee`, `subtotal_amount`, `version`, `voucher_snapshot`) và `email_outbox` (`dedup_key`, `event_type`, `payload`, `voucher_id`) đầy đủ.
- **Kiểm tra chất lượng mã backend:** `ruff check`, `ruff format --check`, `pytest` đều đạt.

## Phối hợp tiếp

- **Võ Hoàng Định ([Nhiệm vụ 04](../mission/04-vo-hoang-dinh.md)):** Pull nhánh `dev` (đã có migration `0007` và `Createdb.sql` mới) để triển khai đầy đủ Backend API Khuyến mãi, thiết kế lại trang Khuyến mãi và nối API.
- **Huỳnh Minh Dũng ([Nhiệm vụ 04](../mission/04-huynh-minh-dung.md)):** Pull nhánh `dev` để triển khai đầy đủ Backend API Sản phẩm (`DRAFT`/`ACTIVE`/`HIDDEN`/`DISCONTINUED`, `list_price`, `version`) và nối API tới Frontend.
