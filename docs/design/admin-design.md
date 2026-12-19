# VeloAxis — Admin Design

**Phiên bản:** 0.2 — Thiết kế phạm vi P0.

## 1. Layout và điều hướng

Sidebar: Tổng quan · Danh mục · Thương hiệu · Sản phẩm · Tồn kho (trong quản lý sản phẩm) · Đơn hàng · AI Assistant. Topbar: tiêu đề trang, tài khoản, đăng xuất. Chỉ Admin truy cập; backend kiểm tra quyền từng thao tác.

## 2. Danh sách màn hình

| Route | Bố cục và chức năng |
|---|---|
| /admin | Bộ lọc kỳ báo cáo, thẻ số liệu, biểu đồ tổng thu/đơn, cảnh báo tồn và đơn gần đây |
| /admin/categories | Bảng danh mục, tạo/sửa tên, loại, ảnh đại diện, trạng thái |
| /admin/brands | Bảng thương hiệu, tạo/sửa, trạng thái |
| /admin/products | Tìm/lọc theo loại, hãng, trạng thái; bảng mẫu, số SKU, giá, tồn, ảnh |
| /admin/products/:id | Editor thông tin chung, thông số, ảnh, SKU, giá và kho; tạo/sửa mẫu |
| /admin/orders | Bảng mã đơn, ngày, khách, tổng, trạng thái đơn/payment; tìm/lọc |
| /admin/orders/:id | Snapshot, tiến trình, payment attempts, yêu cầu email, thao tác hợp lệ |
| /admin/assistant | Hội thoại, câu hỏi nhanh, bảng số liệu, thời điểm/kỳ truy vấn |

Admin không có mockup riêng; triển khai theo [Design System](design-system.md) và đặc tả trên. Danh mục/hãng dùng bảng và form chung; kho dùng khối SKU/inventory trong Product Editor.

## 3. Catalog Editor

- Thông tin chung: tên, slug, loại, danh mục, hãng, mô tả và thông số theo loại.
- Media: upload, preview, ảnh chính, sắp xếp gallery; chỉ thay ảnh cũ khi ảnh mới hợp lệ.
- SKU: mã, màu/cỡ/cấu hình, giá niêm yết, giá giảm/lịch giảm, trạng thái; hiển thị tồn thực/đang giữ/khả dụng.
- Kho: điều chỉnh theo số lượng tăng/giảm và lý do; không giảm dưới lượng giữ.
- Lưu nháp, xuất bản, ẩn/ngừng bán; báo trường thiếu khi publish. Không xóa cứng dữ liệu đã phát sinh giao dịch.
- Giá và tồn hiển thị theo SKU; bảng mẫu có thể tổng hợp nhưng không giả định mỗi mẫu chỉ có một SKU.

## 4. Quản lý đơn

- Tách trạng thái đơn, payment và email. Hiển thị lý do, lịch sử và các trường hợp cần đối soát.
- Đơn: Chờ thanh toán → Đã xác nhận → Đang chuẩn bị → Đang giao → Hoàn tất; có Hủy/Hết hạn khi đủ điều kiện.
- Hiển thị thao tác chuyển trạng thái dựa trên API; xác nhận thao tác quan trọng, ghi lý do khi cần.
- Không có nút tự đánh dấu đã thanh toán, hoàn tiền P0 hoặc chỉnh sửa giá đơn đã chốt.
- Email provider_accepted là nhà cung cấp đã tiếp nhận, không phải khách đã nhận.

## 5. Dashboard và Admin Chatbot

- Phân biệt số mẫu, SKU, tồn thực/giữ/khả dụng, số đơn và tổng thu hợp lệ; tổng thu không phải lợi nhuận.
- Kỳ thống kê dùng Asia/Ho_Chi_Minh, phân biệt ngày tạo đơn và thời điểm thu; tách Sandbox/live.
- Chatbot dùng chung định nghĩa báo cáo và kỳ dữ liệu với dashboard, hỗ trợ hỏi về catalog, tồn, đơn, tổng thu.
- Chỉ đọc qua truy vấn được kiểm soát; không thực thi SQL tùy ý, đổi giá/tồn, xử lý đơn hoặc gửi mail bằng chat. Cách ly lịch sử với User Chatbot.

## 6. Nghiệm thu UI

FR-C01–05, FR-O03–04, FR-P03, FR-M02, FR-B03–04. Kiểm tra tạo mẫu xe/phụ kiện, thêm SKU, sửa giá, upload ảnh lỗi, giữ tồn, publish thiếu dữ liệu, xử lý đơn sai trạng thái và quyền truy cập trái phép.
