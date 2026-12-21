# 01 · Nguyễn Lương Bin — Tài khoản và đơn hàng

**Đọc trước** · Dũng và Dương chưa có báo cáo 01. Đối chiếu [hồ sơ của Dũng](01-huynh-minh-dung.md) và [luồng thanh toán của Dương](01-tran-nguyen-thanh-duong.md) để thống nhất menu tài khoản và cách mở lại đơn.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/01-nguyen-luong-bin-rp.md`

## Nhiệm vụ frontend

| Khu vực | Cần thực hiện |
|---|---|
| Khu vực tài khoản | Phối hợp Dũng tạo bố cục chung cho **Thông tin cá nhân**, **Đơn hàng của tôi** và **Đăng xuất**. Giữ lại form hồ sơ hiện có. |
| `/account/orders` | Liệt kê đơn của người đang đăng nhập. Hiển thị mã, ngày đặt, tóm tắt sản phẩm, tổng tiền, trạng thái đơn và thanh toán riêng. Có phân trang khi cần, trạng thái đang tải, chưa có đơn và lỗi tải lại. |
| `/account/orders/:id` | Hiển thị người nhận, địa chỉ, sản phẩm, SKU, số lượng, giá và chi phí đã lưu khi đặt. Dựng tiến trình theo lịch sử thực tế, gồm cả trường hợp hủy hoặc hết hạn. |
| Tiếp tục thanh toán | Dùng hạn thanh toán do Backend trả về. Phối hợp [Dương](01-tran-nguyen-thanh-duong.md) để tiếp tục thanh toán trên đúng đơn và trở về trang kết quả. |
| Hủy đơn | Chỉ hiện thao tác khi Backend cho phép. Có hộp thoại xác nhận, khóa gửi lặp và cập nhật cả danh sách lẫn chi tiết theo kết quả. Khi đang đối soát, chưa báo hủy thành công và không cho thanh toán lại. |

## Nghiệm thu

- Thử đơn chờ thanh toán, đã xác nhận, đang chuẩn bị, đang giao, hoàn thành, đã hủy và hết hạn. Kiểm tra cả trường hợp tiếp tục thanh toán và yêu cầu hủy đang chờ xử lý.
- Đổi hồ sơ hoặc giá catalog không làm thay đổi đơn cũ. Đăng xuất, đổi tài khoản hoặc mở đơn của người khác không để lộ dữ liệu đơn.
- Dùng chung dữ liệu đơn mẫu với Dương khi chưa có API. PR kèm ảnh desktop/mobile, kết quả kiểm tra và phần chờ tích hợp.

[Storefront](../../design/storefront-design.md) · [Design System](../../design/design-system.md) · [API](../../architecture/api-design.md)
