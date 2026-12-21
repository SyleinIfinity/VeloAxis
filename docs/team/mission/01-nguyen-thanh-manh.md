# Nguyễn Thành Mạnh — Khởi tạo cơ sở dữ liệu Cloud SQL

**Đọc trước** · Chưa có báo cáo migration trước đó. Đối chiếu [thiết kế dữ liệu](../../architecture/database-design.md) và [quy trình migration](../../development/database-migration.md) trước khi tạo schema.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/01-nguyen-thanh-manh-rp.md`

## Nhiệm vụ

Chuẩn bị cơ sở dữ liệu PostgreSQL `veloaxis_dev` trên Cloud SQL instance `veloaxis-dev-db` và bàn giao migration khởi tạo schema P0.

1. Kiểm tra mục **Databases** trong Cloud SQL Console. Nếu chưa có `veloaxis_dev`, tạo database này bằng quyền được nhóm trưởng cấp. Nếu đã có, dùng database hiện tại và kiểm tra trạng thái trước khi chạy migration.
2. Rà [thiết kế database](../../architecture/database-design.md) với nhóm trưởng để chốt schema P0. Tạo SQLAlchemy models và migration gốc trong `backend/alembic/versions/`. Địa chỉ giao hàng nằm trong `orders.shipping_address` theo từng đơn. Bảng sổ địa chỉ `user_addresses` thuộc P1.
3. Chạy migration từ PostgreSQL test trống. Kiểm tra khóa chính, khóa ngoại, ràng buộc, index và một Alembic head. Đưa model, migration và kết quả kiểm tra vào PR.
4. Sau khi PR được duyệt, phối hợp nhóm trưởng xác nhận backup và revision đích. Áp dụng migration lên `veloaxis_dev` bằng tài khoản migrator được cấp. Kiểm tra lại revision và kết nối backend sau khi áp dụng.

## Yêu cầu bàn giao

- Ghi tên instance, tên database, Alembic revision và kết quả kiểm thử local và shared dev trong PR.
- Schema được tạo qua Alembic. DBeaver có thể dùng để xem bảng và kiểm tra kết nối.
- Tách quyền migrator và runtime. Chuỗi kết nối nằm trong `backend/.env` của người được cấp quyền. PR ghi biến cần thiết và tài liệu kết nối, tránh ghi giá trị thông tin xác thực.

[Quy trình migration](../../development/database-migration.md) · [Kết nối Cloud SQL dev](../../development/local-setup.md#4-kết-nối-postgresql-dev)
