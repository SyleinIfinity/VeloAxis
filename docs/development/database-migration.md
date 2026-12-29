# Nâng cấp PostgreSQL của VeloAxis

## 1. Lịch sử và quyết định chuyển đổi

Dùng một lịch sử Alembic cho backend. Thứ tự được xác định bởi `down_revision`, giữ nguyên mã của các revision đã áp dụng. Mô hình đích là [ERD v9](../architecture/erd-v9/ERD-v9.md).

```text
0006 → 0007 → 0008 → 0001_erd_v5 → 0009_integrity → 0010_erd_v6 → 0011_erd_v7 → 0012_customer_notifications → 0013_order_settlement → 0014_inventory_stocktakes
```

- `0006` đọc [SQL đóng băng](../../backend/alembic/sql/0006.sql) từ bản trước commit `2701fd5`. Chỉ thay đường dẫn đầu vào của revision cũ. Giữ nguyên nội dung hai revision `0007` và `0008` trên dev.
- `0001_erd_v5` dùng [baseline v5](../../backend/alembic/sql/0001_erd_v5.sql). Migration kiểm tra danh sách bảng và view, khóa các bảng cũ trước khi xét dữ liệu. Chỉ thay các bảng thuộc bản cũ đã xác nhận trống, không dùng CASCADE. Dừng khi schema lạ, còn dữ liệu hoặc không lấy được khóa.
- `0009_integrity` bổ sung bảo vệ mã định danh, kiểm tra biến động kho và chỉ mục đơn được giao. Có thể hạ riêng bước này về `0001_erd_v5` trên bản thử. Không hạ tự động qua ranh giới hai mô hình tài khoản.
- `0010_erd_v6` yêu cầu logo hợp lệ trước khi thêm ràng buộc bắt buộc cho thương hiệu. Kiểm kê và gắn ảnh BRAND công khai, READY, chưa xóa cho từng hãng trước khi chạy. Chỉ hạ revision khi chưa có phiên tư vấn trực tiếp.
- `0011_erd_v7` thêm hai bảng giỏ trống. Downgrade sẽ dừng khi đã có giỏ. Không chạy lại snapshot để nâng cấp.
- `0012_customer_notifications` là mở rộng Task 05 đã được người dùng cho phép: inbox D05 tách read_at khỏi trạng thái gửi email; không backfill từ mail cũ. Upgrade giữ nguyên dữ liệu v7; downgrade dừng nếu còn thông báo để tránh mất lịch sử. Chỉ chạy trên DB test cô lập trong quá trình triển khai, môi trường chung cần leader review/phê duyệt.
- `0013_order_settlement` hỗ trợ biên nhận COD đủ tiền, trạng thái RETURNED và REFUNDED, lịch sử giao nhận C06 và yêu cầu hoàn D06. Đơn COD cũ không tự sinh khoản thu. Hạ phiên bản sẽ dừng khi còn dữ liệu mới. Đối chiếu head với người tích hợp trước khi áp dụng, chỉ kiểm thử trên PostgreSQL riêng.
- `0014_inventory_stocktakes` kế thừa 0013, thêm `stocktakes`, `stocktake_items`, `seq_stocktake_code`, trigger bảo vệ mã phiếu và `stock_movements.stocktake_id` có thể trống. Biến động cũ không bị gán phiếu. Khi triển khai, xác nhận quyền đọc và ghi hai bảng mới, quyền sử dụng sequence của tài khoản ứng dụng và kiểm tra khóa ghép C05 → C09. Hạ xuống 0013 chỉ khi chưa có phiếu. Downgrade chặn nếu đã có dữ liệu, kể cả phiếu bị từ chối.
- [Createdb.sql](../../infrastructure/postgres/Createdb.sql) là ảnh chụp độc lập tại head, có `alembic_version`. Dùng cho DB hoàn toàn trống khi cần bootstrap bằng SQL. Chọn một cách khởi tạo, ưu tiên Alembic. Không chạy lại SQL trên DB đã có bảng.

| Trạng thái DB | Thao tác |
|---|---|
| DB mới hoặc chuỗi cũ hoàn toàn trống | Kiểm tra URL và chạy Alembic trên DB cô lập. Mọi thay đổi trong transaction PostgreSQL |
| `0011_erd_v7` đến `0013_order_settlement` | Sao lưu và thử trên bản sao trước. Áp dụng tuần tự các revision còn thiếu tới 0014, rồi kiểm tra `alembic current`, `alembic check` và 46 bảng, 504 cột, 91 FK cùng 8 chỉ mục duy nhất có điều kiện. Không suy ra trạng thái DB đã deploy từ file SQL. |
| Đã ghi `0001_erd_v5` | So baseline, thử nâng lên head trên bản sao. Sửa sai lệch dữ liệu có đối chiếu nếu constraint từ chối |
| Đã có bảng nhưng thiếu revision | Dừng để so sánh schema và lịch sử. Không tự stamp, không chạy lại SQL |
| `0008` có dữ liệu | Giữ nguyên DB nguồn, chuyển dữ liệu sang DB v7 riêng theo quy trình dưới đây |

### Chuyển đổi dữ liệu cũ có kiểm soát

1. Sao lưu và thử khôi phục sang PostgreSQL cô lập. Ghi phiên bản, danh sách bảng, số dòng, tổng tiền đã thu, tồn thực, tồn giữ, voucher theo trạng thái và số đơn. Chốt thời điểm dừng ghi trước chuyển đổi chính thức.
2. Khởi tạo DB đích trống bằng Alembic tới `0011_erd_v7`. Lập ánh xạ ID nguồn và đích theo [nhóm tài khoản trong ERD v7](../architecture/erd-v7/ERD-v7.md). USER/CUSTOMER sang customers, STAFF/ADMIN sang internal_accounts. Không gộp hai tài khoản bằng email. Tách riêng hồ sơ mua hàng cũ của nhân viên nếu có, yêu cầu xác nhận trường hợp mơ hồ.
3. Chuẩn hóa email và tên đăng nhập, kiểm tra trùng trong từng nhóm tài khoản. Giữ ID hợp lệ và xử lý dữ liệu chưa rõ chủ trước khi nhập. Không tự gán tác nhân SYSTEM, mã vạch hoặc mã khuyến mãi cho dữ liệu thiếu thông tin.
4. Bảo toàn ID catalog, SKU, mã đã cấp, chủ ảnh, địa chỉ, đơn và lịch sử, lần thử thanh toán và khóa chống lặp. Đối chiếu chủ đơn với chủ voucher. Chỉ tăng các sequence vượt số đã cấp sau khi kiểm tra dữ liệu. Không tái kích hoạt phiên, OTP hay lời mời cũ. Không gửi lại thư hay xử lý lại giao dịch khi thử chuyển.
5. Đối chiếu cột ID dạng TEXT của danh mục và SKU, chủ sở hữu ảnh và liên kết giữa E05, đơn hàng và ví. Chỉ điền `voucher_redemptions.customer_id` khi cả hai cùng chủ. Kiểm tra logo cho từng hãng. Giữ ID phiên và tin nhắn AI F02–F03, tách riêng tư vấn nhân viên H01–H03. Không tự chuyển tin nhắn AI thành tin nhắn nhân viên. Giỏ I01–I02 ban đầu trống, không nhập giỏ trình duyệt qua migration.
6. Sau khi đối chiếu dữ liệu nhập ở 0011, nâng lần lượt qua 0012, 0013 và 0014 trên bản cô lập. Kiểm tra lịch sử phân công, hội thoại, nhật ký, lời mời và hàng đợi email trước khi cho ghi. Thử hai tài khoản trùng email trên hai ứng dụng, xác minh độc lập quyền và phiên. Kiểm tra khả năng đọc đơn COD cũ và các tình huống nghiệm thu ở [ERD v9](../architecture/erd-v9/ERD-v9.md).
7. Kiểm kê chênh lệch theo bảng ánh xạ, so tổng tiền, tồn, số đơn và các trường hợp phân quyền. Chỉ chuyển kết nối sau khi đối chiếu đạt và được phê duyệt. Giữ DB nguồn để khôi phục. Nếu đích đã nhận ghi mới, cần đối soát phần phát sinh trước khi quay lại.

Chưa có tác vụ ETL tự động cho dữ liệu thật. Các trường hợp chưa rõ chủ thể phải được xử lý trước khi nhập. Không xóa bản ghi để qua kiểm tra.

## 2. Quy trình thay schema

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

Các lệnh trên chỉ dùng ở local. Cần phê duyệt, bản sao lưu đã kiểm tra và quyền migrator riêng trước khi nâng cấp môi trường dùng chung.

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

## Cloud SQL ngày 29/12/2026

Lúc 19 giờ 21 phút (giờ Việt Nam), `veloaxis_lab.public` đã nâng từ `0011_erd_v7` qua `0012_customer_notifications`, `0013_order_settlement` đến `0014_inventory_stocktakes` trong một giao dịch. Bản sao lưu `veloaxis-20261229T121721Z.dump` được giữ riêng ngoài Git. Trước khi nâng cấp, đã khôi phục bản sao và chạy thử cùng tập lệnh do Alembic sinh trên PostgreSQL 17 cô lập.

- Sau khi kết nối lại, `alembic current --check-heads` và `alembic check` đều đạt. Cấu trúc khớp [ERD v9](../architecture/erd-v9/ERD-v9.md) và bản khởi tạo độc lập từ `Createdb.sql` với 46 bảng nghiệp vụ, 504 cột, 91 khóa ngoại và 8 chỉ mục duy nhất có điều kiện.
- Đối chiếu đủ 237 dòng trên các cột cũ của 42 bảng nghiệp vụ. Dữ liệu giữ nguyên, gồm 17 sản phẩm, 34 SKU, 364 đơn vị tồn, 1 đơn và 1 giao dịch. Bốn bảng mới trống. Schema `legacy_0007` giữ nguyên 32 bảng.
- Đã kiểm tra quyền trên các bảng mới và sequence của tài khoản kết nối. API đang chạy trả HTTP 200 cho `/api/v1/health/live`, `/api/v1/health/ready` và `/api/v1/products`. Đợt này chỉ nâng cấp cơ sở dữ liệu. Việc phát hành FastAPI, worker và Backoffice dùng tính năng mới là bước riêng.

## Lịch sử chuyển Cloud SQL veloaxis_lab ngày 27–28/12/2026

Ngày 28/12/2026, `veloaxis_lab.public` đã nâng từ v6 lên `0011_erd_v7` với 42 bảng nghiệp vụ, 464 cột và 83 FK.

Trước đó, `public` đã chuyển từ `0007` sang `0010_erd_v6`. Giữ tên DB và URL. Backend phụ thuộc bảng `users` cũ không dùng được sau khi tách tài khoản. Người dùng đăng nhập lại vì phiên và mã xác thực cũ không được chuyển.

- Đã thử khôi phục pg_dump trên PostgreSQL 17 cô lập. [Mẫu ETL một lần](../../infrastructure/postgres/migrations/0007_to_v6.sql.in) chỉ mô tả bộ dữ liệu đã duyệt. Tuyệt đối không chạy lại trên DB đang hoạt động. Khi tái hiện trên bản sao 0007, ghép phần giữa BEGIN và COMMIT của Createdb.sql tại revision 0010 vào vị trí `-- V6_SNAPSHOT_BODY`, chạy toàn bộ trong một transaction. Dừng nếu dữ liệu hay quyền sở hữu đối tượng thay đổi.
- Đã chuyển bảng và view cũ sang `legacy_0007`, thu hồi quyền schema của PUBLIC. Loại tài khoản mâu thuẫn theo xác nhận của chủ dự án. Bản sao lưu riêng trước thao tác vẫn chứa tài khoản đó. Giữ UUID, hash mật khẩu, hai khách, một liên kết Google và một Admin hợp lệ. Thời gian xác minh lấy mốc chuyển đổi do nguồn chỉ lưu cờ verified.
- Giữ 12 danh mục, 12 hãng, 17 sản phẩm, 34 SKU với list_price gốc, 365 đơn vị tồn. Ghi nhận IMPORT đầu kỳ. Nguồn thiếu người tạo và sửa nên dùng Admin hợp lệ làm người nhập dữ liệu. Ảnh trùng trong một sản phẩm được nhóm thành ảnh chung. 12 ảnh chữ tạm trong `frontend/public/brands` cần thay bằng logo chính thức. Khi triển khai phải cung cấp thư mục tài nguyên tĩnh cho backend hoặc chuyển tệp sang GCS và cập nhật metadata.
- Phục hồi khi cần bằng cách dừng ghi, sao lưu trạng thái hiện tại, restore dump trước chuyển đổi vào DB riêng, loại tài khoản đã bị xóa, vô hiệu hóa phiên và mã cũ, đối chiếu các thay đổi phát sinh rồi chuyển cấu hình và backend tương ứng. Không chạy downgrade xuyên qua hai mô hình tài khoản.
