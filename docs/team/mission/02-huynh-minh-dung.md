# 02 · Huỳnh Minh Dũng — Trang chủ và tài khoản

**Đọc trước** · [Báo cáo 01 của Võ Hoàng Định](../report/01-vo-hoang-dinh-rp.md) về thẻ sản phẩm và giá theo SKU. Phần tài khoản chưa có báo cáo 01 của Dũng, đối chiếu [nhiệm vụ 01](01-huynh-minh-dung.md) với giao diện hiện tại.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/02-huynh-minh-dung-rp.md`

| Khu vực | Cần sửa |
|---|---|
| Giao diện chung | Chuẩn hóa font tiếng Việt, tiêu đề, màu, icon và khoảng cách theo [Design System](../../design/design-system.md). Tăng cỡ chữ nhỏ và vùng bấm trên mobile. Chỉ hiện thông báo bản mẫu một lần ở chế độ local. |
| Header và footer | Khôi phục tìm kiếm trên mobile, làm rõ mục đang chọn và lối vào tài khoản. Nhóm liên kết footer theo chức năng, chỉ dẫn đến trang đã có. |
| [Trang chủ](../../design/mockups/TrangChu.png) | Cân lại ảnh, tiêu đề và nút khám phá trên mobile. Dùng ảnh đúng bối cảnh từng danh mục. Xử lý hàng cuối bị lệch khi có 5 danh mục hoặc 3 sản phẩm giảm giá. |
| [Đăng nhập](../../design/mockups/DangNhap.png) và đăng ký | Thu gọn bố cục, thêm logo Google/Facebook và nút hiện/ẩn mật khẩu. Hiện yêu cầu mật khẩu trước khi gửi. Sau khi gửi form trống, nhập tên hợp lệ phải hết viền đỏ và lỗi ở trường đó. |
| Hồ sơ | Gộp tên và avatar, bỏ cột trái trống, đặt trạng thái xác minh cạnh email. Làm rõ nút lưu, tách thao tác đăng xuất. |

## Nghiệm thu

- Dùng `ProductCard` của [Định](02-vo-hoang-dinh.md), truyền đúng SKU ưu đãi. Bấm ảnh, tên hoặc **Xem chi tiết** của R1 giảm giá đều phải mở đúng Xanh/M, giá 20.900.000 ₫ và ảnh tương ứng.
- Kiểm tra ở 320, 390, 768 và 1440 px. Đính kèm ảnh desktop và mobile trong PR. Giữ nguyên phạm vi chức năng của [Mission 01](01-huynh-minh-dung.md).
