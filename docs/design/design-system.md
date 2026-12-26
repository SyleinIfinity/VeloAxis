# VeloAxis — Design System

**Phiên bản:** 0.1 — Đề xuất.

## 1. Định hướng

Thương hiệu xe đạp hiện đại, thể thao, cao cấp. Storefront ưu tiên ảnh lớn và sản phẩm; Admin ưu tiên mật độ thông tin, khả năng thao tác và đọc số liệu. Giao diện sáng, tiếng Việt, giá VND.

## 2. Design tokens

| Token | Giá trị | Sử dụng |
|---|---|---|
| brand-dark | #111827 | Chữ chính, header tối |
| brand-accent | #F97316 | Điểm nhấn thương hiệu |
| primary | #C2410C | Nút chính chữ trắng |
| surface | #FFFFFF | Card, nền nội dung |
| background | #F3F4F6 | Nền phụ |
| text-muted | #475569 | Chữ phụ |
| border | #CBD5E1 | Viền |
| success | #15803D | Thành công |
| warning | #B45309 | Cảnh báo |
| danger | #DC2626 | Lỗi |

- Font: Barlow Condensed cho tiêu đề thương hiệu nếu hỗ trợ tiếng Việt; Be Vietnam Pro cho nội dung và fallback tiêu đề.
- Cỡ chữ: 14–16px nội dung, 20–24px tiêu đề khối, 28–36px tiêu đề trang, 48–64px hero desktop.
- Spacing: 4, 8, 12, 16, 24, 32, 48, 64px. Radius: 4px control, 8px card.
- Dùng ảnh xe nhất quán góc chụp, ảnh sản phẩm tỷ lệ 4:3. Không nhúng chữ hoặc giá vào ảnh.

### Logo VeloAxis

<img src="../../frontend/public/media/brand/veloaxis.svg" width="112" height="112" alt="Logo VeloAxis với xe đạp và chữ đen trong vòng cam" />

- Header và footer dùng chung [logo SVG](../../frontend/public/media/brand/veloaxis.svg) liên kết về trang chủ. Giữ tỷ lệ 1:1 và nền tròn trắng trên bề mặt tối. Logo đã có tên thương hiệu, bỏ dòng chữ rời trong các mockup cũ.
- Tab trình duyệt dùng [favicon PNG 64 × 64](../../frontend/public/media/brand/veloaxis-64.png).

## 3. Layout

| Thành phần | Quy ước |
|---|---|
| Storefront | Header, main, footer, chatbot widget; khung tối đa 1440px |
| Auth | Hình thương hiệu bên trái, form bên phải; mobile chỉ ưu tiên form |
| Account | Menu tài khoản và nội dung |
| Checkout | Form và tóm tắt đơn |
| Staff và Admin | Sidebar theo quyền, topbar hiện vai trò, vùng nội dung |

Mobile dưới 640px: lưới 1–2 cột, form 1 cột, bộ lọc dạng drawer. Tablet 640–1023px: lưới 2 cột. Desktop từ 1024px: lưới catalog 3 cột, sidebar. Admin thu gọn menu, cuộn ngang bảng có kiểm soát; chatbot toàn màn hình trên mobile.

### Bố cục Admin

- Desktop có thể dùng sidebar tối rộng 240–260px, nền phụ sáng và vùng dữ liệu trắng. Nhóm menu theo công việc, đánh dấu mục hiện tại. Trên màn nhỏ, chuyển sidebar thành ngăn đóng/mở được.
- Đặt tiêu đề và hành động chính ở đầu trang, bộ lọc ngay trên bảng. Căn phải số tiền và số lượng. Tách trạng thái bán với tồn kho, trạng thái đơn với thanh toán và email. Mỗi nhãn có chữ dễ đọc.
- Form ngắn dùng ngăn bên hoặc hộp thoại. [Form sản phẩm](admin-design.md#3-sản-phẩm-và-sku) dùng danh sách và chi tiết, giữ nội dung chưa lưu và đánh dấu nhóm có lỗi. Voucher dùng cùng bố cục, phân biệt rõ lưu nháp và phát hành.
- Với bảng rộng, ưu tiên mã, tên, trạng thái và thao tác trên mobile. Giới hạn cuộn ngang trong bảng. Hộp thoại nhận focus khi mở và trả focus về nút gọi khi đóng.

## 4. Component dùng chung

- Button, Input, Select, Checkbox, FormField, Modal, Drawer, Tabs, Badge, Toast.
- ProductCard, Price, ImageGallery, VariantSelector, QuantityInput, StockBadge.
- DataTable, Pagination, FilterBar, StatCard, StatusBadge, OrderTimeline. Dùng lại ImageUploader và PriceInput khi nhiều form cùng cần.
- ChatPanel, ChatMessage, ProductSuggestion, chatbot data table.
- Loading/skeleton, EmptyState, ErrorState, ConfirmDialog.

## 5. Quy chuẩn tương tác

- Có keyboard navigation, focus rõ, label cho input, alt ảnh và thông báo lỗi cạnh trường.
- Độ tương phản chữ thường tối thiểu 4.5:1; không dùng màu làm tín hiệu duy nhất. Không đặt chữ trắng trên cam accent nếu không đạt chuẩn.
- Có loading, empty, error, disabled và retry phù hợp; chống submit lặp, giữ dữ liệu form khi lỗi.
- Tiền VND theo locale vi-VN; thời gian Asia/Ho_Chi_Minh. Trạng thái hiển thị nhãn tiếng Việt nhất quán.
- Tailwind CSS triển khai token tập trung; tái sử dụng component, không sao chép style riêng mỗi trang.
