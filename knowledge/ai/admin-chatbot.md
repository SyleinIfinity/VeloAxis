# Chatbot quản trị

- Admin Chatbot (`POST /api/admin/chat`): thống kê catalog, tồn, đơn hàng, thanh toán, email; liệt kê dữ liệu cần kiểm tra. Chỉ đọc, không sửa/xóa, mua hàng, hủy đơn, gửi email hay tạo thanh toán.

## Công cụ theo quyền

Áp dụng [quyền và bộ lọc SKU dùng chung](chatbot-core.md) mỗi lượt gọi.

| Mã | Hàm và đầu vào chính | Kết quả hoặc giới hạn |
| --- | --- | --- |
| A1 | `catalog_stats(group_by, filters, unit)` | Đếm mẫu hoặc SKU, khoảng giá, tồn, nhóm theo danh mục/hãng/trạng thái |
| A2 | `audit_catalog(issue, filters, page)` | Mã sản phẩm hoặc SKU cần kiểm tra và lý do |
| A3 | `order_stats(period, status, time_basis)` | Số đơn theo ngày tạo, trạng thái hiện tại hoặc sự kiện chuyển trạng thái |
| A4 | `paid_summary(period, group_by)` | Số đơn đã đối soát, tổng thu VND, tiền hàng và phí giao |
| A5 | `payment_stats(period, status, metric)` | Số lần thanh toán, số đơn liên quan, trường hợp bất thường |
| A6 | `email_stats(period, environment, metric)` | Số yêu cầu, trạng thái gửi và số lần thử lại theo môi trường |

## Thống kê danh mục

- Đếm mẫu bằng `COUNT(DISTINCT product_id)`, đếm biến thể theo SKU; thống kê giá hiệu lực theo SKU. Đếm hiện/ẩn độc lập với tồn; mẫu ẩn còn hàng nếu ít nhất một SKU tồn bán được dương. Thiếu ảnh khi không có ảnh hợp lệ; thiếu mô tả khi NULL hoặc rỗng sau trim. Khi đồng hạng, nêu các trường hợp đồng hạng.

## Đơn hàng, thanh toán và email

- Thời gian: `Asia/Ho_Chi_Minh`, tuần bắt đầu thứ Hai, khoảng [từ, đến). Tháng hiện tại từ đầu tháng tới thời điểm hỏi. Nêu kỳ và đơn vị. So sánh hai kỳ tương ứng; kỳ gốc bằng 0 thì không tính phần trăm.
- Order: `PENDING_PAYMENT`, `CONFIRMED`, `PREPARING`, `SHIPPING`, `COMPLETED`, `CANCELLED`, `EXPIRED`. Phân biệt ngày tạo, trạng thái hiện tại và thời điểm chuyển trạng thái trong OrderStatusHistory. Đếm đơn duy nhất khi thống kê chuyển trạng thái. Đơn chờ quá thời lượng yêu cầu tính từ lúc bắt đầu chờ, không tự hủy hoặc suy hết hạn.
- Payment: `PENDING`, `PAID`, `FAILED`, `EXPIRED` (đối chiếu schema nhóm). Đếm lần thử riêng với số đơn; chỉ xác nhận đã thu khi đối soát đúng mã đơn, số tiền, tiền tệ. Tiền về sau khi đóng đơn hoặc nhiều khoản thu bất thường phải liệt kê để Admin kiểm tra, không tự sửa.
- Tổng thu = tổng tiền chốt của các đơn đã đối soát hợp lệ theo mốc thanh toán, đúng một lần mỗi đơn. Tách tiền hàng và phí giao; đây là tổng thu trước hoàn tiền, không phải lợi nhuận/doanh thu thuần. Không cộng trực tiếp sau khi join dòng hàng, webhook hoặc email; không dùng `SUM(DISTINCT total_vnd)` vì hai đơn có thể cùng giá trị.
- EmailOutbox/EmailAttempt: email xác nhận chỉ tạo sau xác nhận thanh toán. Đếm ID yêu cầu duy nhất theo trạng thái mới nhất; tách số lần gửi và số yêu cầu phải thử lại (có lần thử thứ hai trở đi trong kỳ). Tách Sandbox/gửi thật; chỉ xác nhận phát tới người nhận khi có sự kiện tương ứng.

Đối chiếu [vòng đời đơn](../domain/ecommerce-domain.md), [lần thử thanh toán](../integrations/stripe-payment.md) và [trạng thái gửi thư](../integrations/mailtrap-email.md) trước khi ánh xạ tên trạng thái.

**Ví dụ kiểm tra** — Hai đơn đã đối soát cùng giá 12 triệu đồng, một đơn nhận webhook lặp. Báo cáo phải đếm 2 đơn và tổng thu 24 triệu đồng.
