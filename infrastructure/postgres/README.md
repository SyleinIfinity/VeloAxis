# PostgreSQL Operations — VeloAxis ERD v9

## 1. Cấu trúc Schema (`Createdb.sql` · Alembic `0014_inventory_stocktakes`)

`Createdb.sql` khởi tạo đầy đủ mô hình **ERD v9** cho PostgreSQL 17:
- **46 bảng nghiệp vụ** chia theo **9 miền (`A–I`)** + `alembic_version`
- **504 cột dữ liệu** và **91 khóa ngoại (FK)** (gồm đầy đủ các FK ghép bảo toàn chủ sở hữu & miền nghiệp vụ: `B05 → B04`, `C02 → D01`, `C04 → C03`, `C05 → C04`, `C05 → C09 (stocktake_id, variant_id)`, `C06 → C02 (order_id, customer_id)`, `E05 → E04 (voucher_id, customer_id)`, `E05 → C02 (order_id, customer_id)` và `H03 → H02 (conversation_id, assignment_id)`)
- **8 chỉ mục duy nhất có điều kiện (`P1`):**
  1. `customer_addresses_one_default_per_customer_idx` (`A05`)
  2. `product_images_one_primary_per_product_idx` (`B05`)
  3. `payments_one_active_per_order_idx` (`D01`)
  4. `email_outbox_one_payment_succeeded_per_order_idx` (`D03`)
  5. `voucher_redemptions_one_active_per_voucher_idx` (`E05`)
  6. `staff_invitations_one_pending_per_staff_idx` (`G03`)
  7. `support_one_open_idx` (`H02`)
  8. `stock_movements_stocktake_uidx` (`C05`) chỉ áp dụng khi có phiếu kiểm kê
- **12 PostgreSQL sequences** sinh mã định danh nghiệp vụ không trùng lặp (`KH-`, `NV-`, `QT-`, `DM-`, `TH-`, `SP-`, `GD-`, `KM-`, `PH-`, `YC-`, `TV-`, `PKK-`) cùng `IDENTITY` cho mã đơn (`VA-`) và mã biến động kho (`BDK-`).
- **Tách hoàn toàn hai nhóm tài khoản:**
  - Miền **A (`A01–A05`)**: Khách hàng mua sắm (`customers`, `social_identities`, `customer_sessions`, `customer_challenges`, `customer_addresses`).
  - Miền **G (`G01–G05`)**: Tài khoản nội bộ (`internal_roles` với đúng 2 vai trò `STAFF`/`ADMIN`, `internal_accounts`, `staff_invitations`, `internal_sessions`, `internal_challenges`).
  - Cho phép cùng một địa chỉ Gmail xuất hiện độc lập ở cả `A01` và `G02` mà không xung đột phiên, mật khẩu hay thu hồi quyền.

[Lịch sử chuyển Cloud SQL và khôi phục](../../docs/development/database-migration.md).

Chi tiết đầy đủ xem tại [ERD-v9.md](../../docs/architecture/erd-v9/ERD-v9.md) và [database-design.md](../../docs/architecture/database-design.md).

Xem [quy trình chuyển đổi](../../docs/development/database-migration.md) và [DB test riêng](../../docs/development/local-setup.md). `Createdb.sql` có sẵn revision head. Chỉ dùng thay cho bước khởi tạo trên DB mới trống.

## 2. Chạy PostgreSQL cục bộ và nạp dữ liệu thử nghiệm

Giữ tên DB local `veloaxis_v5` để tương thích với cấu hình máy phát triển và điều kiện kiểm tra đích của script. Phiên bản schema do Alembic xác định. Với ERD v9, `alembic current` phải trả `0014_inventory_stocktakes` trước khi nạp dữ liệu.

```bash
docker run -d --name veloaxis-v5-local \
  -e POSTGRES_DB=veloaxis_v5 \
  -e POSTGRES_USER=veloaxis \
  -e POSTGRES_PASSWORD=veloaxis_v5_local \
  -p 127.0.0.1:25433:5432 \
  postgres:17

(
  set -e
  cd backend
  export APP_ENV=dev
  export DATABASE_URL=postgresql://veloaxis:veloaxis_v5_local@127.0.0.1:25433/veloaxis_v5
  uv run --locked alembic upgrade head
  uv run --locked python -m scripts.seed_erd_v7
)
```

- Lệnh `seed_erd_v7.py` nạp idempotent 12 danh mục (có ảnh bìa `cover_asset_id` trong `F01`), 12 thương hiệu, 17 sản phẩm (10 xe đạp, 7 phụ kiện), 32 biến thể SKU (`list_price`), tồn kho, 4 đợt voucher (3 `PUBLIC` + 1 `TARGETED`) và 3 tài khoản kiểm thử tách nhóm local (`G02`: `admin` `QT-000001`, `staff` `NV-000001`; `A01`: `khanh` `KH-000001`).
- **Sao lưu & khôi phục:** dùng `backup.sh` xuất ra thư mục riêng `BACKUP_DIR` và kiểm thử restore trên database tách biệt `veloaxis_restore_*`.
