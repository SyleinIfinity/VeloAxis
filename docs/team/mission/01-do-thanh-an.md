# Đỗ Thành An — Giao diện quản trị

## Nhiệm vụ frontend

Thiết kế và triển khai giao diện Admin P0 trong ứng dụng React của VeloAxis. Dùng chung layout Admin gồm sidebar, topbar, vùng nội dung, menu tài khoản và thao tác đăng xuất.

| Trang | Nội dung cần làm |
|---|---|
| Tổng quan `/admin` | Chọn kỳ báo cáo, xem số đơn, tổng tiền đã thu, tình trạng tồn và đơn gần đây. |
| Danh mục `/admin/categories` và thương hiệu `/admin/brands` | Danh sách, tìm kiếm, tạo/sửa, ảnh đại diện hoặc logo theo đặc tả và trạng thái hiển thị. |
| Sản phẩm `/admin/products` | Danh sách mẫu xe đạp và phụ kiện, bộ lọc, trạng thái, số SKU, giá và tồn. |
| Chi tiết sản phẩm `/admin/products/:id` | Form thông tin mẫu, gallery, biến thể/SKU, giá và giảm giá. Hiển thị tồn thực, tồn đang giữ và tồn khả dụng theo SKU, kèm thao tác cập nhật kho được phép. |
| Đơn hàng `/admin/orders` và chi tiết `/admin/orders/:id` | Danh sách và lọc đơn, thông tin người nhận, các dòng hàng, lịch sử xử lý và thao tác chuyển trạng thái hợp lệ. Hiển thị riêng trạng thái đơn, thanh toán và email. |
| Trợ lý Admin `/admin/assistant` | Hội thoại, câu hỏi gợi ý, bảng kết quả và thời điểm hoặc kỳ truy vấn. Phạm vi là tra cứu chỉ đọc. |

## Yêu cầu bàn giao

- Theo đặc tả Admin và Design System. Mỗi nút, nhãn và dòng chú thích phải phục vụ thao tác hoặc thông tin cần thiết. Hạn chế nội dung lặp và không lấy chức năng trong ảnh minh họa làm yêu cầu.
- Dùng chung bảng, form và nhãn trạng thái giữa các màn. Tồn kho nằm trong Product Editor. Với đơn hàng, chỉ hiện thao tác phù hợp trạng thái và quyền do backend cung cấp.
- Bàn giao PR với danh sách route, ảnh chụp desktop/mobile và các trạng thái đã thử, gồm tải dữ liệu, dữ liệu trống, lỗi và thao tác bị vô hiệu hóa. Dùng dữ liệu mẫu local cho phần chưa có API và ghi rõ chỗ cần tích hợp.

[Đặc tả Admin](../../design/admin-design.md) · [Design System](../../design/design-system.md) · [Yêu cầu chức năng](../../requirements/functional-requirements.md)
