# Tích hợp voucher theo ERD v7

[ERD v7](../architecture/erd-v7/ERD-v7.md) tách khách hàng (`A01 customers`, cookie `veloaxis_session`) và tài khoản nội bộ (`G02 internal_accounts`, cookie `veloaxis_internal_session`). Ví dùng bảng `customer_vouchers` (`E04`, mã `VX-`). `voucher_redemptions` (`E05`) dùng `customer_id`, `status` và hai FK ghép `F1`/`F2`. `audit_logs` ghi chuẩn 12 cột (`actor_type='INTERNAL'`).

Phạm vi [04](../team/mission/04-vo-hoang-dinh.md) và [05 · Võ Hoàng Định](../team/mission/05-vo-hoang-dinh.md). Backend quyết định quyền, hạn, lượt và tiền giảm. `/promotions`, `/khuyen-mai`, `/account/vouchers` luôn gọi API thật, kể cả khi Catalog chạy preview local.

## API và định danh

Xem schema sinh từ FastAPI tại `/docs` hoặc [OpenAPI](../../contracts/openapi/openapi.json). `program_id` là chương trình có thể sửa; `release_id` là đợt đã chụp quy tắc; `voucher_id` là lượt của một khách trong ví. Checkout gửi `voucher_id`.

- Public: `GET /api/v1/promotions`, `GET /api/v1/promotions/{release_id}`. Không trả đợt riêng/nháp/dừng; cờ đã nhận theo session có `Cache-Control: private, no-store`. Chi tiết trả tối đa 100 SKU active trong `applicable_variants`, kèm `applicable_variants_total`; link đầy đủ dùng `/products?release_id=...`.
- Customer: `POST /promotions/{release_id}/claim` (201 mới, 200 đã nhận); `GET /me/vouchers?status=...&page=1&page_size=20` trả `{items,total,page,page_size,counts}` (lọc chủ sở hữu/hiệu lực trước phân trang; thứ tự AVAILABLE trước, expires_at, id); `POST /vouchers/validate`. Mutation cần cookie session, `X-Requested-With: VeloAxis` và Origin hợp lệ.
- Admin: `GET/POST /admin/voucher-programs`, `GET/PATCH /admin/voucher-programs/{id}`; tạo nháp `POST /admin/voucher-programs/{id}/releases`; `GET /admin/voucher-releases`, `GET/PATCH /admin/voucher-releases/{id}`; hậu tố `/assignment`, `/audience-preview`, `/publish`, `/resume`, `/end` theo OpenAPI. PATCH cập nhật từng phần và kiểm tra `version`.
- Operations: `GET /operations/voucher-releases`, `GET /operations/voucher-releases/{id}`, `POST /operations/voucher-releases/{id}/pause`. Admin xem tất cả; Staff chỉ xem đợt được giao, email che. Danh sách có `total/page/page_size`; chi tiết thống kê toàn đợt, `recipient_total/selected_count/skipped_count` và 20 bản ghi đầu. Dùng `GET /admin/voucher-releases/{id}/recipients` hoặc `/operations/voucher-releases/{id}/recipients?page=...&page_size=...` để lấy đủ danh sách, gồm SELECTED/GRANTED/SKIPPED và lý do. Email được che cho cả hai vai trò.
- Publish cần `Idempotency-Key` tối đa 160 ký tự, body `version`, `customer_ids` (TARGETED), `audience_filter` tùy chọn. Hash khóa/dấu yêu cầu lưu bền trong audit cùng transaction. Retry dùng đúng khóa/body ban đầu; cùng khóa khác body trả `IDEMPOTENCY_CONFLICT`. Quota cấp không giảm khi hoàn lượt giữ.

Cookie còn trong trình duyệt nhưng phiên không hợp lệ/hết hạn/thu hồi hoặc tài khoản bị khóa không chặn trang công khai: optional auth trả guest khi gặp 401/403, bỏ cờ cá nhân và không truy cập được scope TARGETED từ ví cũ. API ví và mutation vẫn dùng auth bắt buộc; lỗi hạ tầng 503 không bị đổi thành guest. Menu Ví chỉ dành cho CUSTOMER; Admin/Staff mở URL trực tiếp thấy thông báo quyền, không gọi API ví. Audit publish cũ thiếu trường key được bỏ qua khi tìm bản ghi idempotency.

## Ghép Catalog

Catalog gọi `public_catalog_vouchers(db, release_id=None, customer_id=None)` qua public service voucher để lấy ánh xạ SKU → các release được phép xem. Kết quả PUBLIC chỉ gồm đợt đang nhận được, còn lượt; áp dụng phạm vi snapshot ALL/CATEGORY/PRODUCT/VARIANT. Bộ lọc `release_id`/`has_voucher` ghép cùng các điều kiện SKU về giá, màu, cỡ, tồn trước khi đếm và phân trang; vẫn dùng list_price, không tự giảm giá.

Khi khách mở link `release_id` cụ thể từ ví của mình, service cho xem sản phẩm thuộc lượt AVAILABLE còn hạn của chính phiên đó, gồm TARGETED hoặc PUBLIC đã hết lượt cấp/tạm dừng. Không đưa voucher riêng vào tìm kiếm chung hay has_voucher. Phiên khác không thấy kết quả riêng; phản hồi danh sách dùng `private, no-store`. Frontend Khuyến mãi và Ví dùng API Catalog thật; đã bỏ nhánh chờ trả rỗng từ PR #26.

Các thao tác tạo/sửa chương trình, nháp, phân công, phát hành và pause/resume/end ghi audit cùng transaction. Email Staff được che cả ở GET chi tiết lẫn phản hồi pause.

## Ghép Checkout và Orders

Gọi public service từ `app.modules.vouchers.service`, dùng **cùng Session/transaction** của đơn. Các hàm không commit, không gọi provider:

```python
lines = [QuoteLineInput(variant_id=sku, product_id="", category_id=None,
                        unit_list_price=0, quantity=quantity)]
result = evaluate_voucher_discount(db, customer_id=customer_id,
                                   voucher_id=voucher_id, lines=lines)
amount, snapshot = hold_voucher_for_order(db, customer_id=customer_id,
    voucher_id=voucher_id, order_id=order_id, lines=lines)
# Caller lưu amount/voucher_snapshot trong cùng transaction đơn.
mark_voucher_used(db, order_id=order_id)  # Sau bằng chứng thu tiền hợp lệ.
release_voucher_redemption(db, order_id=order_id)  # Sau hủy/đối soát an toàn.
```

Validate và evaluate dùng chung một quy tắc. Giá/category/product do Catalog public service đọc từ DB, bỏ metadata/giá caller gửi. Chỉ SKU ACTIVE + sản phẩm ACTIVE + danh mục active mới được tính; min spend tính trên dòng hợp lệ theo snapshot, không giảm phí ship. Caller không dùng các trường giá trong QuoteLineInput làm nguồn tin cậy.

Khóa **order → release → customer_voucher → redemption**. Caller quản lý quyền, bằng chứng thu tiền, cập nhật đơn/tồn và commit/rollback. Giữ lặp cùng đơn trả tiền giảm và snapshot đã lưu trên đơn; không tính lại sau khi đợt kết thúc. HELD/USED không bị hết hiệu lực do kết thúc đợt sớm. Hoàn HELD sau khi kết thúc hiển thị EXPIRED theo cùng quy tắc ví, không tạo lại lượt quota. USED không tự hoàn.

## Lịch phát hành Task 05

TARGETED tương lai chỉ lưu danh sách SELECTED, chưa ghi ví/outbox/inbox và chưa tăng issued_count. Đến giờ, worker khóa đợt, kiểm tra lại khách/email/audience/quota, xử lý riêng từng người; lỗi một người không hủy cả đợt. Bản ghi trùng và ID không tồn tại được lưu kết quả bỏ qua trong audit publish (không chèn FK giả), cùng xuất ở API recipients. Danh sách được sắp ổn định; quota cấp theo customer_id.

Khi worker chuyển `SCHEDULED` sang `ACTIVE` hoặc `ENDED`, tăng `version` đúng một lần cùng transaction. Chạy lặp không tăng nữa; hai worker dùng khóa đợt nên không ghi đè phiên bản. Admin đang giữ dữ liệu cũ phải tải lại khi nhận `VERSION_CONFLICT`.

Phản hồi ví đã đổi từ array sang object phân trang. Backend và Storefront phải phát hành phối hợp từ cùng commit đã duyệt: chuẩn bị hai artifact, backup và phê duyệt migration trước; trong cửa sổ bảo trì ngắn, tạm ngừng truy cập luồng ví/Checkout và dừng worker, người phụ trách nâng schema, phát hành Backend rồi chuyển ngay Storefront tương ứng, smoke test rồi mở lại luồng/worker; yêu cầu tải lại các tab Storefront đã mở và kiểm tra cache/index để tránh dùng bundle cũ. Không để Storefront cũ nhận object hoặc Storefront mới nhận array. Khi quay lui, quay lui cặp Backend/Storefront trong cùng cửa sổ, giữ bảng inbox mới; không tự downgrade/xóa dữ liệu. Rollout không có cửa sổ bảo trì cần một release tương thích cả hai response trước, phải được thống nhất riêng; Task 05 không tự thêm contract khác hoặc deploy môi trường chung.

Pause chặn cấp mới nhưng voucher đã nhận còn hạn vẫn dùng được. Resume đợt còn SELECTED đưa lại scheduler để cấp đúng một lần; đợt hết hạn bỏ qua người chưa cấp. Kết thúc sớm khiến AVAILABLE hiển thị EXPIRED và loại khỏi filter AVAILABLE ngay; hủy mail PENDING, recheck trước gửi. Xem [tích hợp thông báo](notifications-integration.md) cho retry/attempt/inbox.

## Vai trò và migration

ERD v7 tách customers và internal_accounts. Không còn áp dụng hướng dẫn users.role/0008 của bản cũ. Chuỗi head hiện tại: `0006 → 0007 → 0008 → 0001_erd_v5 → 0009_integrity → 0010_erd_v6 → 0011_erd_v7 → 0012_customer_notifications`. D05 là mở rộng tối thiểu được người dùng cho phép; Createdb snapshot ở head chỉ dùng DB trống. Không tự chạy trên shared/dev/demo. Xem [quy trình migration](database-migration.md).

## Phụ thuộc cần ghép tiếp

| Người/phần | Bàn giao Task 05 |
|---|---|
| Dũng · Catalog | Validate/Checkout đọc chung public_catalog để áp dụng đúng SKU active. Giữ public contract khi thay điều kiện visibility, không tự giảm giá trên card. |
| Bin · Orders/Checkout | Dùng evaluate/hold/use/release cùng Session và snapshot đơn. Ghép sự kiện giao thất bại/thu COD đã xác minh qua notification service, lịch sử gửi theo order; xem điều kiện và source_event_id trong tài liệu thông báo. |
| Dương · nội bộ/UI | Staff ACTIVE chỉ vận hành đợt được giao; service kiểm tra lại trạng thái. Dev đã có revoke Staff thu hồi assignment (staff/service.py). Cần giữ cách khóa/revoke này khi ghép màn hình và nghiệm thu toàn luồng. Ví/Checkout Storefront đã cập nhật consumer response phân trang. |
| Khánh · Mail/báo cáo | Giữ SendMail v1; business transport bảo toàn accepted/provider ID/confirmed failure/unknown. Thống kê release có issued/held/used/expired/selected/skipped; recipient API phân trang. Không dùng accepted thay read_at. |
| Leader · hạ tầng | Review D05 + migration/ERD/Createdb và consumer API mới. Worker kích hoạt lịch độc lập cấu hình mail, gửi sau commit; cần triển khai worker theo quy trình được duyệt. |

Chưa coi helper và fake mail là nghiệm thu gửi mail thật hoặc thu COD thực tế; các call site thuộc Orders do Bin ghép tiếp.
