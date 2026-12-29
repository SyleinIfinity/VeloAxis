# 05 · Phan Văn Khánh — Kho hàng, kiểm kê và báo cáo quản trị

[Nhiệm vụ](../mission/05-phan-van-khanh.md) · Nhánh `feature/05-phan-van-khanh-inventory-reporting` từ `dev` tại `03ac8b9`.

## Đã làm

- [Kho](../../../backend/app/modules/inventory/service.py) lọc và phân trang tại PostgreSQL. Staff xem các đơn giữ hàng được giao. Admin tra lịch sử BDK, đối chiếu số đếm và xác nhận chênh lệch có phiên bản, lý do và khóa chống lặp. Giữ, nhả và xuất theo SKU dùng chung giao dịch với đơn hàng.
- [Phiếu kiểm kê](../../../backend/app/modules/inventory/stocktake_service.py) lưu số đếm và phiên bản từng SKU. Staff chỉ lập và tra phiếu của mình. Admin xem toàn bộ và xác nhận một lần cho cả phiếu. Duyệt ghi biến động cho từng SKU lệch. Từ chối bắt buộc ghi lý do và giữ nguyên tồn. Nhật ký lưu người thực hiện.
- [ERD v9](../../architecture/erd-v9/ERD-v9.md) và [sơ đồ PNG](../../architecture/erd-v9/ERD-v9.png) thể hiện 46 bảng, 504 cột, 91 khóa ngoại. [Migration 0014](../../../backend/alembic/versions/0014_inventory_stocktakes.py) nối C08, C09 với G02, C01 và C05 sau `0013_order_settlement`. Đã đồng bộ `Createdb.sql`.
- [Báo cáo](../../../backend/app/modules/reporting/service.py) tính tổng thu qua đúng giao dịch đã phân bổ theo giờ Việt Nam, tách TEST và LIVE. Có chi tiết theo kỳ và phương thức, trạng thái đơn, tỷ lệ hủy, mẫu bán chạy, voucher, nhân viên, SKU sắp hết và CSV. Đã đồng bộ [API và bộ lọc](../../architecture/api-design.md#quy-ước-báo-cáo), [quyền](../../architecture/api-permissions.md), OpenAPI và client TypeScript.

## Chạy và xem

Dùng [PostgreSQL test cô lập](../../development/local-setup.md) đã nâng đến `0014_inventory_stocktakes` và nạp dữ liệu bằng `python -m scripts.seed_erd_v7 --test`. Từ `backend/` chạy `uv run --locked pytest -q tests/integration/stock_reporting`. Với phiên Backoffice, dùng tiền tố `/api/v1`.

- Staff mở `/staff` → **Kiểm kê kho**, chọn SKU, điền số đếm và lý do rồi gửi. Ghi lại mã `PKK-` và kiểm tra tồn chưa thay đổi.
- Admin vào `/admin/stocktakes`, tìm mã phiếu, đối chiếu từng dòng và duyệt hoặc từ chối. Xem lại mã `BDK-` trên từng dòng lệch đã duyệt. Nếu kho đã đổi, từ chối kèm lý do và yêu cầu Staff đếm lại.
- Staff thử `GET /staff/inventory?stock_status=LOW_STOCK&threshold=3`, rồi `GET /staff/inventory/{variant_id}/reservations` và `GET /staff/inventory/{variant_id}/count-preview?counted_on_hand=2`.
- Admin kiểm tra `GET /admin/inventory/movements?kind=ADJUST`. Đối chiếu `GET /admin/reports/summary` và `GET /admin/reports/export` với cùng `?from=2026-12-01&to=2027-01-01&group_by=day`. Ngày cuối không thuộc kỳ.

## Kiểm tra

- Sau khi gộp `origin/dev` tại `81d8192`, `make check` đạt 330 kiểm thử backend, gồm [31 ca kho và báo cáo](../../../backend/tests/integration/stock_reporting/), lint, kiểm tra kiểu và build cả hai web. Hai khách tranh SKU cuối chỉ tạo một đơn. Gửi đồng thời cùng khóa chỉ tạo một BDK. Đã thử hoàn tác, sai quyền, đổi phiên bản, ranh giới kỳ, nhiều lần thử Stripe, chuyển người phụ trách và đối chiếu CSV với hàm bàn giao.
- `make contracts-check`, `make test-functions` (8 ca), `make test-web-split` (8 ca, gồm [3 ca kiểm kê](../../../tests/e2e/split/stocktakes-05.spec.ts)) và `alembic check` đều đạt. Trên PostgreSQL 17 cô lập, cấu trúc khởi tạo bằng SQL khớp với Alembic. Đã thử hạ về 0013 khi chưa có phiếu và xác nhận bị chặn khi đã có phiếu.
- Đã chạy thêm trên trình duyệt máy tính và màn hình 390 px với Backoffice, FastAPI và PostgreSQL cục bộ. Duyệt phiếu ba dòng chỉ sinh hai biến động cho hai SKU lệch. Từ chối giữ nguyên tồn. Kho thay đổi trước khi gửi hoặc duyệt trả 409. Hai phiên cùng quyết định không ghi trùng.
- Ngày 29/12/2026, đã [nâng Cloud SQL `veloaxis_lab` lên 0014](../../development/database-migration.md#cloud-sql-ngày-29122026) sau khi sao lưu, khôi phục và thử trên bản sao. Đối chiếu đủ 237 dòng của 42 bảng cũ, kiểm tra quyền bảng và sequence mới. Alembic khớp một head, API hiện tại trả 200 ở hai đường dẫn sức khỏe và danh sách sản phẩm. Chưa triển khai phiên bản mới của backend, worker hoặc Backoffice.

## Phối hợp tiếp

- **Dũng** dùng `inventory.service.initialize_stock(db, variant_id=..., initial_stock=..., actor=...)` sau khi tạo SKU. **Bin** dùng `available_by_variant`, `reserve` và `finish(consume=True/False)`. Khi xử lý nhiều SKU, khóa theo ID tăng dần. Bên gọi quản lý commit và rollback.
- **Bin** đã tích hợp xác nhận COD và nhận hàng hoàn. [Kiểm thử đơn hàng](../../../backend/tests/integration/test_cart_orders_03.py) xác nhận chỉ tính COD khi đã ghi thu và chỉ nhập lại hàng đạt kiểm tra một lần khi gửi lại biên nhận. Biên nhận lưu trong `order_status_history` với sự kiện `RETURN_RECEIVED`.
- **Định** đối chiếu cấp theo `issued_at`, dùng theo `used_at`, tiền giảm theo khoản thu có lượt USED tương ứng. **Mạnh** dùng `inventory.service.in_stock_by_variant(db, variant_ids)` cho SKU Catalog đã cho phép. Thiếu khóa nghĩa là chưa biết tình trạng. Kênh Admin dùng `reporting.service.get_admin_chat_stats(db, admin=actor, query=ReportQuery.model_validate({"from":"2026-12-01","to":"2027-01-01"}))`. Chưa tích hợp hàm báo cáo vào chatbot hoặc dashboard.
