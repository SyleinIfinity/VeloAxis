# 05 · Phan Văn Khánh — Kho hàng, kiểm kê và báo cáo quản trị

[Nhiệm vụ](../mission/05-phan-van-khanh.md) · Nhánh `feature/05-phan-van-khanh-inventory-reporting` từ `dev` tại `03ac8b9`.

## Đã làm

- [Kho](../../../backend/app/modules/inventory/service.py) lọc và phân trang tại PostgreSQL. Staff xem các đơn giữ hàng được giao. Admin tra lịch sử BDK, đối chiếu số đếm và xác nhận chênh lệch có phiên bản, lý do và khóa chống lặp. Giữ, nhả và xuất theo SKU dùng chung giao dịch với đơn hàng.
- [Báo cáo](../../../backend/app/modules/reporting/service.py) tính tổng thu qua đúng giao dịch đã phân bổ theo giờ Việt Nam, tách TEST và LIVE. Có chi tiết theo kỳ và phương thức, trạng thái đơn, tỷ lệ hủy, mẫu bán chạy, voucher, nhân viên, SKU sắp hết và CSV. Đã đồng bộ [API và bộ lọc](../../architecture/api-design.md#quy-ước-báo-cáo), [quyền](../../architecture/api-permissions.md), OpenAPI và client TypeScript.

## Chạy và xem

Dùng [PostgreSQL test cô lập](../../development/local-setup.md) đã seed ERD v7. Từ `backend/` chạy `uv run --locked pytest -q tests/integration/stock_reporting`. Với phiên Backoffice, dùng tiền tố `/api/v1`.

- Staff thử `GET /staff/inventory?stock_status=LOW_STOCK&threshold=3`, rồi `GET /staff/inventory/{variant_id}/reservations` và `GET /staff/inventory/{variant_id}/count-preview?counted_on_hand=2`.
- Admin kiểm tra `GET /admin/inventory/movements?kind=ADJUST`. Đối chiếu `GET /admin/reports/summary` và `GET /admin/reports/export` với cùng `?from=2026-12-01&to=2027-01-01&group_by=day`. Ngày cuối không thuộc kỳ.

## Kiểm tra

- `make check` đạt 147 kiểm thử backend, gồm [23 ca mới](../../../backend/tests/integration/stock_reporting/), lint, kiểm tra kiểu và build cả hai web. Hai khách tranh SKU cuối chỉ tạo một đơn. Gửi đồng thời cùng khóa chỉ tạo một BDK. Đã thử hoàn tác, sai quyền, đổi phiên bản, ranh giới kỳ, nhiều lần thử Stripe, chuyển người phụ trách và đối chiếu CSV với hàm bàn giao.
- `make contracts`, `make contracts-check` (Git index tạm chứa hai file vừa sinh), `make test-functions`, `make test-web-split` (4 ca) và `alembic check` đều đạt. Dữ liệu kiểm thử cục bộ. Không đổi schema, Cloud SQL hoặc bản deploy.

## Phối hợp tiếp

- **Dũng** dùng `inventory.service.initialize_stock(db, variant_id=..., initial_stock=..., actor=...)` sau khi tạo SKU. **Bin** dùng `available_by_variant`, `reserve` và `finish(consume=True/False)`. Khi xử lý nhiều SKU, khóa theo ID tăng dần. Bên gọi quản lý commit và rollback.
- **Bin** cần bàn giao dữ liệu xác nhận COD và kết quả giao thất bại. D01 hiện chỉ cho ghi STRIPE. Đã thử COD chưa thu trên v7 và mô phỏng nhà cung cấp COD đã thu trong SELECT. Chưa kiểm chứng luồng thu COD thật. `preview_return` chỉ tính phần đạt, hỏng và còn thiếu trên dòng đã xuất. Chờ biên nhận bền vững để chống nhập trùng. Chưa tự cộng hàng hoàn hoặc lưu phiếu kiểm kê chờ duyệt.
- **Định** đối chiếu cấp theo `issued_at`, dùng theo `used_at`, tiền giảm theo khoản thu có lượt USED tương ứng. **Mạnh** dùng `inventory.service.in_stock_by_variant(db, variant_ids)` cho SKU Catalog đã cho phép. Thiếu khóa nghĩa là chưa biết tình trạng. Kênh Admin dùng `reporting.service.get_admin_chat_stats(db, admin=actor, query=ReportQuery.model_validate({"from":"2026-12-01","to":"2027-01-01"}))`. Chưa sửa chatbot hay giao diện Backoffice để tiêu thụ các trường mới.
