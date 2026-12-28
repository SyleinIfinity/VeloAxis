# Thông báo và email · Task 05

[Nhiệm vụ Định 05](../team/mission/05-vo-hoang-dinh.md) · [Phân quyền API](../architecture/api-permissions.md) · [OpenAPI](../../contracts/openapi/openapi.json).

## Hàng đợi và kết quả gửi

`notifications.service.enqueue_email` chỉ flush, dùng Session của bên gọi. Đơn/voucher, outbox và thông báo website cùng commit hoặc cùng rollback. Không gọi provider trong transaction. Worker `python -m app.jobs` kích hoạt lịch voucher dù chưa cấu hình mail; khi mail được cấu hình, hàng đợi mới được gửi. Hai lần chạy lịch đồng thời dùng khóa release/SKIP LOCKED và unique wallet để tránh cấp trùng.

Mỗi lần gửi ghi `EmailAttempt`. `PROVIDER_ACCEPTED` lưu mã provider và thời điểm chấp nhận, chưa có nghĩa là khách đã nhận/đọc. Function xác nhận `FAILED_PERMANENT` hoặc `RETRYABLE` phải khớp outbox ID. HTTP 429 của provider được SendMail v1 trả thành `RETRYABLE`: transport giữ kết quả này, attempt ghi `RETRYABLE/PROVIDER_RATE_LIMITED`, outbox dùng trạng thái thất bại đã có `FAILED_PERMANENT` để chờ retry thủ công (không thêm enum/schema mới). `next_attempt_at` đặt ít nhất một phút sau lần bị giới hạn; retry trước hạn trả 409 `MAIL_RETRY_NOT_DUE`. Sau hạn vẫn cần kiểm tra nguồn, quyền, khóa và audit; worker không tự xếp lại thư thất bại. Timeout, kết quả sai ID hoặc không xác định chuyển `OUTCOME_UNKNOWN`; lease SENDING hết hạn cũng chuyển UNKNOWN. Không tự gửi lại UNKNOWN hoặc ACCEPTED.

Admin dùng `/admin/email-outbox`, `/{delivery_id}`, `/{delivery_id}/attempts`: phân trang, lọc `event_type`, `status`, `source_id`, `related_code` (mã đơn chuẩn `VA-000128`/voucher/release), `since` và `until` có múi giờ, khoảng `[since,until)`. Nội dung đơn dùng chung `format_order_code()` với Storefront; tra cứu tách số đơn từ mã chuẩn và so với `orders.order_number`, không dùng mã `DH-128` cũ. Kết quả chỉ có metadata, email che bớt; không trả payload, token hay OTP. Retry POST `/{delivery_id}/retry` chỉ dành cho Admin; thư xác thực/lời mời vẫn dùng quy trình cấp lại riêng.

Voucher có route riêng `/operations/voucher-releases/{release_id}/deliveries/{delivery_id}/retry`: Admin hoặc Staff ACTIVE đang được giao đợt. Khóa release trước outbox, kiểm tra đúng nguồn, khách ACTIVE, email xác minh vẫn khớp đích và voucher AVAILABLE còn hiệu lực. Chỉ FAILED có lần thử xác nhận thất bại mới chuyển PENDING, ghi audit `EMAIL_RETRY_REQUESTED`; hai yêu cầu đồng thời cùng trả PENDING nhưng chỉ một audit/lượt xếp hàng. Không tạo voucher/email mới hoặc tăng issued_count. Worker gửi sau commit.

Kết thúc đợt hủy PENDING trong cùng transaction. Worker kiểm tra hiệu lực khi claim và kiểm tra lại ngay trước HTTP bằng dữ liệu mới từ DB. Không thể thu hồi thư đã gửi/đang được provider xử lý nếu đợt kết thúc sau lần kiểm tra cuối; ghi nhận kết quả thực, không thử lại mù.

## Bàn giao Bin · sự kiện đơn hàng

Public service `enqueue_order_business_event(db, *, order_id, event_type, source_event_id, settings=None)` không commit. Bin phải ghi **sự kiện đã xác minh bền vững** trong transaction đơn trước khi gọi; `source_event_id` do server lấy từ sự kiện đó, không lấy từ browser. Helper không tự chứng minh đã giao thất bại hay thu tiền; không mở endpoint để client khai đã thanh toán.

| Sự kiện nội bộ | Điều kiện tại helper | Chống lặp | SendMail v1 |
|---|---|---|---|
| ORDER_DELIVERY_FAILED | Đơn SHIPPING, caller đã xác nhận một lần giao thất bại | Theo order + source_event_id; cùng lần chỉ một thư | ORDER_STATUS_UPDATED + ghi chú công khai cố định |
| ORDER_COD_COLLECTED | Đơn COD + COMPLETED, caller đã ghi bằng chứng thu đủ | Một lần theo order, dù callback có ID mới | ORDER_PAYMENT_SUCCEEDED (template xác nhận thanh toán chung) |

Worker kiểm tra lại trạng thái nguồn trước gửi. Payload chỉ gồm mã đơn, tên khách, tổng tiền và trạng thái; ghi chú nội bộ `note/public_note` từ nguồn cũ bị bỏ, không chuyển vào thư. Không đổi contract/template của Khánh và không tạo sender riêng trong Orders.

`delivery_status_for_order(db, *, order_id, page=1, page_size=20)` trả `{items,total,page,page_size}`, chỉ đọc metadata. **Orders phải xác thực quyền chủ đơn/Staff được giao/Admin trước khi gọi** và giới hạn tham số giống API (page >= 1, page_size 1..100). Bin ghép vào chi tiết đơn, ghi sự kiện, commit rồi worker xử lý. Task này chưa sửa module Orders hay ghép UI lịch sử gửi.

ERD v7 chưa có ledger lần giao/thu COD chuyên biệt; Bin/leader cần thống nhất nguồn sự kiện có bằng chứng và chống lặp tại Orders. Không suy COD thành công từ payment_method hoặc redirect. Các ca tích hợp ở đây tạo sự kiện mẫu local và gọi helper, chưa chứng nhận luồng thu COD thực tế.

## Thông báo website · Dương

Migration `0012_customer_notifications` được người dùng cho phép bổ sung tối thiểu, sau `0011_erd_v7`; D05 có FK customer, source_key unique, nội dung công khai, read_at và created_at. Không sửa A04/G05 hoặc support_messages.read_at. Không tự backfill email cũ thành thông báo mới.

`GET /me/notifications?unread=true&page=1&page_size=20` lọc chủ sở hữu/unread trước phân trang, thứ tự created_at DESC, id DESC. `PATCH /me/notifications/{notification_id}` body `{"read":true}` và CSRF header chỉ đánh dấu thông báo của mình; sai chủ trả 404; gọi lại giữ read_at đầu tiên. Enqueue voucher/đơn tạo D05 cùng transaction; gửi thư, accepted và retry không ghi read_at.

Dương ghép danh sách/badge và thao tác đọc trên Storefront nếu được leader giao; Task 05 yêu cầu hai API, chưa thêm màn hình mới. Khánh có thể dùng outbox/attempt và các thống kê voucher, không dùng trạng thái đọc thay trạng thái gửi. Leader review migration/ERD/Createdb và thứ tự chạy trên môi trường chung; hiện chỉ kiểm tra DB local cô lập.
