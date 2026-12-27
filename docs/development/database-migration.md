# Database Migration

## 1. Nguyên tắc

- PostgreSQL là nguồn dữ liệu chuẩn. Một SQLAlchemy registry và một lịch sử Alembic tại backend/alembic/versions/.
- Không dùng create_all cho shared/dev/demo, không tạo/sửa bảng trực tiếp bằng DBeaver/SQL tay ngoài migration có review.
- Shared dev một database và GCS dùng chung, mỗi thành viên có quyền riêng. Runtime role không có quyền DDL; migrator chỉ cấp cho người phụ trách. Test/local có DB riêng.
- Khóa mới ưu tiên UUID, FK giữ đúng kiểu của bảng đích kể cả mã SKU text, VND BIGINT, timestamp TIMESTAMPTZ, enum thống nhất theo database-design.md. Không phát sinh cột mới chỉ để đáp ứng một màn hình.

### Đối chiếu trước thay đổi đầu tiên

- Tại `32b114d`, SQL chính ghi 0006 nhưng chưa có chuỗi Alembic trong repo. Bản imports cùng số có khác biệt. So cấu trúc được phép đọc trên bản sao với [SQL chính](../../infrastructure/postgres/README.md). Chốt baseline tái tạo được, không tự stamp theo số hoặc chạy lại Createdb.sql trên DB có dữ liệu.
- Roles PostgreSQL tách khỏi vai trò ứng dụng. Kiểm tra bảng roles thực tế, nếu có thì đối chiếu khóa và giá trị trước khi ánh xạ. Chuyển cờ admin sang một nguồn vai trò duy nhất, bảo toàn Admin, ánh xạ người dùng thường sang CUSTOMER, không tự suy ra Staff.
- Giữ tương thích khóa product/variant text mà yêu thích và đơn đã tham chiếu. Đối chiếu cặp price/original, xác minh giá niêm yết thực trước khi chuyển sang list_price. Không tự biến giá cũ thành voucher hoặc viết lại đơn lịch sử.
- Tách trạng thái chuẩn bị hàng, snapshot địa chỉ/email và giảm giá. Chuyển từ unique payment mỗi order sang nhiều lần thử với tối đa một lần chưa kết thúc và một phân bổ. Cập nhật đồng thời truy vấn đọc/hủy. Chuyển khóa outbox sang theo sự kiện và nguồn, bổ sung lời mời, ví và ràng buộc giữ lượt. Kiểm tra lịch sử cũ sau nâng cấp.

## 2. Quy trình thay schema

Task 04 voucher bổ sung revision **0008** sau 0007 để thêm vai trò STAFF, đã được người giao việc cho phép. Snapshot `Createdb.sql` hiện là 0008 cho DB trống. Admin được bảo toàn khi nâng cấp; chi tiết tương thích và giới hạn downgrade ở [hướng dẫn tích hợp voucher](voucher-integration.md#vai-trò-và-migration). Chỉ người phụ trách migration áp dụng lên shared sau review/backup.

1. Đối chiếu schema và báo thay đổi model, khóa, index, DTO, consumer.
2. Cập nhật SQLAlchemy model trong module sở hữu, đăng ký metadata; tạo revision trên DB local/test đúng migration head.
3. Rà lại revision: kiểu, nullable/default, FK, unique/check/index, backfill và chính sách xóa; autogenerate chỉ là bản nháp.
4. Test upgrade từ DB trống và schema trước; kiểm tra dữ liệu cũ và luồng liên quan. Test downgrade nếu có thể đảo an toàn, hoặc ghi rõ không đảo được.
5. Commit model + migration + test cùng PR; đảm bảo chỉ một head trước merge. Nếu migration song song gây nhiều head, xử lý dependency/merge revision có review, không sửa migration đã áp dụng.
6. Người phụ trách backup shared dev, xác nhận DB đích + revision, áp dụng một lần và smoke test. Demo chỉ migrate trong release được duyệt.

Ví dụ thao tác local sau khi bootstrap:

```bash
cd backend
uv run alembic current
uv run alembic heads
uv run alembic revision --autogenerate -m "add catalog variants"
# Rà revision rồi kiểm thử DB local/test riêng.
uv run alembic upgrade head
uv run alembic current
```

Không chạy lệnh upgrade trên DB shared bằng ví dụ này; make migrate-dev là luồng riêng có xác nhận, backup và quyền migrator.

## 3. Thay đổi an toàn

| Tình huống | Cách xử lý |
|---|---|
| Thêm cột bắt buộc khi bảng có dữ liệu | Thêm nullable hoặc default phù hợp, backfill, kiểm tra rồi thêm NOT NULL |
| Đổi tên/xóa cột | Đánh giá consumer, dùng thay đổi tương thích nhiều bước nếu cần |
| Unique/FK | Tìm dữ liệu vi phạm trước khi thêm constraint |
| Index | Đo truy vấn, đánh giá locking khi bảng lớn |
| Migration thất bại | Dừng release, kiểm tra trạng thái; rollback transaction nếu còn, hoặc sửa tiến tới/restore theo kế hoạch đã thử |

Không sửa/xóa migration lịch sử đã áp dụng. Không downgrade mù để rollback app. Không xóa dữ liệu giao dịch để làm migration chạy được.

## 4. Seed và dữ liệu mẫu

- Seed theo ID/mã ổn định; chạy lặp không nhân đôi dữ liệu. Phân tách fixture test và seed demo.
- Tài khoản kiểm thử tách khỏi dữ liệu khách thật. Catalog dùng cho cửa hàng và demo phải theo [hướng dẫn nhập sản phẩm thật](catalog-data.md). Chỉ dùng fixture sản phẩm giả trong test cô lập.
- Fixture kiểm thử giá A–G theo AT-01–AT-08 trong business-processes.md; không hardcode fixture thành logic chatbot.
- Seed account lấy mật khẩu từ secret/cấu hình riêng, không commit mật khẩu thật. Không ghi đè giao dịch/tồn hoặc tài khoản do thành viên đã tạo khi seed lại.
- Backup trước migrate shared/demo; thử restore sang DB khác, không ghi đè môi trường đang chạy.

## 5. Tiêu chí bàn giao bootstrap

- Alembic từ DB trống đến head thành công; chỉ một head.
- Seed chạy lặp không tạo trùng; các FK/check/unique cần thiết hoạt động.
- Dev role/tunnel và DB readiness chạy được; CI test dùng DB cô lập.
- Có người chịu trách nhiệm migration/backup và hướng dẫn khôi phục.
