# Tích hợp voucher theo ERD v7

[ERD v7](../architecture/erd-v7/ERD-v7.md) tách khách hàng (`A01 customers`, cookie `veloaxis_session`) và tài khoản nội bộ (`G02 internal_accounts`, cookie `veloaxis_internal_session`). Ví dùng bảng `customer_vouchers` (`E04`, mã `VX-`). `voucher_redemptions` (`E05`) dùng `customer_id`, `status` và hai FK ghép `F1`/`F2`. `audit_logs` ghi chuẩn 12 cột (`actor_type='INTERNAL'`).

Phạm vi của [04 · Võ Hoàng Định](../team/mission/04-vo-hoang-dinh.md). Backend quyết định quyền, hạn, lượt và tiền giảm. `/promotions`, `/khuyen-mai`, `/account/vouchers` luôn gọi API thật, kể cả khi Catalog chạy preview local.

## API và định danh

Xem schema sinh từ FastAPI tại `/docs` hoặc [OpenAPI](../../contracts/openapi/openapi.json). `program_id` là chương trình có thể sửa; `release_id` là đợt đã chụp quy tắc; `voucher_id` là lượt của một khách trong ví. Checkout gửi `voucher_id`.

- Public: `GET /api/v1/promotions`, `GET /api/v1/promotions/{release_id}`. Không trả đợt riêng/nháp/dừng; cờ đã nhận theo session có `Cache-Control: private, no-store`. Chi tiết trả tối đa 100 SKU active trong `applicable_variants`, kèm `applicable_variants_total`; link đầy đủ dùng `/products?release_id=...`.
- Customer: `POST /promotions/{release_id}/claim` (201 mới, 200 đã nhận); `GET /me/vouchers?status=...`; `POST /vouchers/validate`. Mutation cần cookie session, `X-Requested-With: VeloAxis` và Origin hợp lệ.
- Admin: `GET/POST /admin/voucher-programs`, `GET/PATCH /admin/voucher-programs/{id}`; tạo nháp `POST /admin/voucher-programs/{id}/releases`; `GET /admin/voucher-releases`, `GET/PATCH /admin/voucher-releases/{id}`; hậu tố `/assignment`, `/audience-preview`, `/publish`, `/resume`, `/end` theo OpenAPI. PATCH cập nhật từng phần và kiểm tra `version`.
- Operations: `GET /operations/voucher-releases`, `GET /operations/voucher-releases/{id}`, `POST /operations/voucher-releases/{id}/pause`. Admin xem tất cả; Staff chỉ xem đợt được giao, email che. Danh sách có `total/page/page_size`; chi tiết thống kê toàn đợt và tối đa 200 bản ghi nhận/gửi.
- Publish cần `Idempotency-Key` tối đa 160 ký tự, body `version`, `customer_ids` (TARGETED), `audience_filter` tùy chọn. Hash khóa/dấu yêu cầu lưu bền trong audit cùng transaction. Retry dùng đúng khóa/body ban đầu; cùng khóa khác body trả `IDEMPOTENCY_CONFLICT`. Quota cấp không giảm khi hoàn lượt giữ.

Cookie còn trong trình duyệt nhưng phiên không hợp lệ/hết hạn/thu hồi hoặc tài khoản bị khóa không chặn trang công khai: optional auth trả guest khi gặp 401/403, bỏ cờ cá nhân và không truy cập được scope TARGETED từ ví cũ. API ví và mutation vẫn dùng auth bắt buộc; lỗi hạ tầng 503 không bị đổi thành guest. Menu Ví chỉ dành cho CUSTOMER; Admin/Staff mở URL trực tiếp thấy thông báo quyền, không gọi API ví. Audit publish cũ thiếu trường key được bỏ qua khi tìm bản ghi idempotency.

## Ghép Catalog

Catalog gọi `public_catalog_vouchers(db, release_id=None, customer_id=None)` qua public service voucher để lấy ánh xạ SKU → các release được phép xem. Kết quả PUBLIC chỉ gồm đợt đang nhận được, còn lượt; áp dụng phạm vi snapshot ALL/CATEGORY/PRODUCT/VARIANT. Bộ lọc `release_id`/`has_voucher` ghép cùng các điều kiện SKU về giá, màu, cỡ, tồn trước khi đếm và phân trang; vẫn dùng list_price, không tự giảm giá.

Khi khách mở link `release_id` cụ thể từ ví của mình, service cho xem sản phẩm thuộc lượt AVAILABLE còn hạn của chính phiên đó, gồm TARGETED hoặc PUBLIC đã hết lượt cấp/tạm dừng. Không đưa voucher riêng vào tìm kiếm chung hay has_voucher. Phiên khác không thấy kết quả riêng; phản hồi danh sách dùng `private, no-store`. Frontend Khuyến mãi và Ví dùng API Catalog thật; đã bỏ nhánh chờ trả rỗng từ PR #26.

Các thao tác tạo/sửa chương trình, nháp, phân công, phát hành và pause/resume/end ghi audit cùng transaction. Email Staff được che cả ở GET chi tiết lẫn phản hồi pause.

## Ghép Checkout và Orders

Gọi public service từ `app.modules.vouchers.service`, dùng **cùng Session/transaction** của đơn. Các hàm không commit, không gọi provider:

```python
redemption = hold_voucher_for_order(db, customer_id, voucher_id, order_id, items)
# redemption.amount là tiền giảm VND; lưu tiền và voucher_snapshot của đơn
# trong cùng transaction trước khi commit.
mark_voucher_used(db, order_id)  # Chỉ sau bằng chứng thu tiền hợp lệ.
release_voucher_redemption(db, order_id)  # Chỉ sau hủy/đối soát an toàn.
```

`items` là danh sách `BasketItem(variant_id, quantity)` Checkout chuẩn hóa từ giỏ/đơn; không nhận giá client. Giảm trên `list_price × quantity` của dòng active thuộc phạm vi, không giảm phí ship. Khóa theo **order → release → user_voucher → redemption**. Caller khóa đơn trước phối hợp khác; chịu trách nhiệm bằng chứng thu tiền, số tiền, cập nhật đơn/tồn và commit/rollback. Chốt theo snapshot đã giữ, không tính lại từ chương trình đã sửa hoặc redirect.

Giữ lặp cùng đơn trả redemption cũ; một lượt chỉ có một HELD/USED. Đơn RELEASED không mở lại; có thể giữ voucher AVAILABLE cho đơn mới. USED không tự hoàn. Hoàn sau hết hạn về EXPIRED. Endpoint hủy đơn khách đã ghép hoàn voucher **sau** chốt bảo vệ thanh toán/tồn; phiên Stripe bất định tiếp tục bị chặn.

## Vai trò và migration

Người dùng đã cho phép migration tối thiểu `0008`. Chuỗi duy nhất `0006 → 0007 → 0008`; thêm `users.role`, backfill Admin, mặc định CUSTOMER; không suy STAFF từ assignment. Giữ tương thích auth cũ: `users.admin=true` ưu tiên ADMIN qua helper `user_role`; tài khoản thường dùng `role=STAFF` hoặc CUSTOMER. `role=ADMIN` đòi `admin=true`; gỡ Admin đổi cả hai cùng transaction. Đăng ký/hồ sơ không nhận role từ client.

`Createdb.sql` là snapshot **0008 cho DB trống**. DB 0007 có dữ liệu cần người phụ trách chạy `alembic upgrade head` sau review/backup; không chạy lại snapshot, không tự stamp. Downgrade 0008 chặn khi còn STAFF. Chưa thay đổi shared/dev/demo.

Kiểm tra hồi quy trên DB account E2E local cũ phát hiện `users.name` vẫn NOT NULL, khác snapshot/auth đăng ký mới không nhập tên; luồng OTP đăng ký bị chặn. Sau đồng bộ dev a21daa7, bộ E2E Catalog/tài khoản đạt 5/5 trên DB test mới khởi tạo 0008, gồm OTP đăng ký/đổi/reset mật khẩu. Revision 0008 chỉ bổ sung vai trò, không tự sửa drift auth ở DB cũ. Khánh/Bin cần đối chiếu migration trước khi dùng lại DB cũ để nghiệm thu đăng ký.

## Phụ thuộc cần ghép tiếp

| Người/phần | Việc cần ghép |
|---|---|
| Dũng · Catalog 04 | Đã nối public service voucher cho release_id/has_voucher và badge/SKU release IDs trên nền PR #26 tại a21daa7. Review điểm ghép; giữ chung public contract khi thay Catalog, không tái tính giá giảm ở card/detail. |
| Dương · Checkout/Orders | Chọn ví, validate/hold lúc quote/tạo đơn; snapshot giảm; chốt/hoàn theo bằng chứng thu tiền. DTO/UI đơn cần discount_amount/voucher_snapshot và shipping_fee thật thay công thức legacy suy phí từ tổng. |
| Bin/người phụ trách Mail | Contract send-mail.v1 chưa có VOUCHER_GRANTED. TARGETED đã ghi recipients + ví + outbox cùng transaction, dedup key và payload voucher/release/title/expiry; mail_mode=MOCK, không gọi mạng. Cần template/contract, worker, retry rồi mới gửi thật. Endpoint retry delivery trong thiết kế chung chưa thuộc bảng nhiệm vụ này, chưa triển khai. |
| Leader/worker | SCHEDULED mở theo thời gian tại đọc/claim, chưa thêm scheduler. TARGETED cấp ví khi publish, chưa dùng trước starts_at; outbox available_at=starts_at. Worker cần recheck tài khoản/email/audience đúng giờ gửi theo BP-16, không tạo thêm lượt. |
| Khánh/leader | Review/apply 0008 shared, cấp STAFF theo quy trình duyệt. Audience chỉ tính completed COD có payment thu đủ, bỏ Stripe mock/test; schema chưa có Stripe live/completed_at nên cửa sổ dùng orders.created. Chốt nguồn hoàn tất/thu COD khi ghép Orders. |

Chưa coi các phụ thuộc này là nghiệm thu end-to-end thanh toán hoặc gửi mail thật.
