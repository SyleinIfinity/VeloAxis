# VeloAxis — Storefront Design

**Phiên bản:** 0.2 — Thiết kế phạm vi P0.

## 1. Điều hướng

Trang chủ · Xe đạp · Phụ kiện · Khuyến mãi · Tìm kiếm · Tài khoản. Ba mục sản phẩm dùng chung catalog với bộ lọc tương ứng. User Chatbot xuất hiện trên Storefront; giỏ hàng chỉ thêm ở P1.

## 2. Danh sách màn hình

| Route | Bố cục và chức năng |
|---|---|
| / | Hero ảnh xe, CTA khám phá, danh mục, sản phẩm nổi bật/giảm giá từ dữ liệu thực |
| /products | Tiêu đề, bộ lọc, tìm kiếm, sắp xếp, lưới sản phẩm, phân trang |
| /products/:slug | Breadcrumb, gallery, tên/hãng, giá, màu/cỡ/cấu hình, số lượng, tồn, Mua ngay, thông số |
| /login | Username/password, Google, Facebook; lỗi xác thực |
| /account | Avatar, tên, email, điện thoại, xác minh email khi cần, đăng xuất |
| /account/orders | Danh sách đơn cá nhân, mã, ngày, tổng, trạng thái |
| /account/orders/:id | Snapshot hàng, người nhận, tiền, tiến trình đơn, tiếp tục thanh toán/hủy nếu hợp lệ |
| /checkout | Sản phẩm/SKU/số lượng, thông tin nhận hàng, tổng tiền, xác nhận và chuyển Stripe |
| /checkout/result/:id | Kết quả thực, mã đơn, chờ đối soát/thành công/thất bại, liên kết chi tiết |

Mockup tham chiếu:

- [TrangChu.png](mockups/TrangChu.png): trang chủ.
- [XeDap.png](mockups/XeDap.png): catalog xe đạp; tái sử dụng bố cục cho phụ kiện và khuyến mãi.
- [ChiTietSanPhamXeDap.png](mockups/ChiTietSanPhamXeDap.png): chi tiết sản phẩm; tái sử dụng cho phụ kiện.
- [DangNhap.png](mockups/DangNhap.png): đăng nhập.

Các màn hình tài khoản, đơn hàng, checkout và User Chatbot triển khai theo bảng đặc tả và [Design System](design-system.md), không có mockup riêng.

## 3. Catalog và lựa chọn sản phẩm

- Bộ lọc P0: từ khóa, loại/danh mục, hãng, giá, giảm giá, còn hàng. Đồng bộ điều kiện với URL; có xóa lọc và trạng thái không có kết quả.
- ProductCard: ảnh chính, hãng/tên, giá hiệu lực hoặc “từ”/khoảng giá, giảm giá khi có, còn/hết hàng.
- Detail: chọn đúng SKU trước khi mua; cập nhật ảnh, giá và trạng thái theo SKU. Vô hiệu hóa tổ hợp không bán/hết hàng; không hiển thị số tồn nội bộ.
- Thông số chia theo xe đạp/phụ kiện, không tự suy diễn dữ liệu chưa biết.

## 4. Luồng mua hàng

Catalog → Chi tiết → Chọn SKU → Mua ngay → Đăng nhập nếu cần → Checkout → Stripe → Kết quả → Chi tiết đơn.

- Trở lại checkout sau login với lựa chọn hợp lệ; xác minh email nếu backend yêu cầu.
- Backend chốt giá/tồn/tổng tiền. Khi giá hoặc tồn đổi, hiển thị thay đổi và yêu cầu xác nhận lại.
- Không nhập thẻ trên VeloAxis. Khóa nút khi đang tạo đơn/phiên.
- Stripe redirect không quyết định đã thu tiền; hiển thị chờ xác nhận khi chưa rõ. Chỉ cho retry/hủy khi API xác nhận đủ điều kiện.
- Lịch sử đơn dùng snapshot, không thay đổi theo giá/catalog hiện tại.

## 5. User Chatbot

- Widget mở/thu gọn, nhập câu hỏi, hội thoại và gợi ý: “Xe từ 10–20 triệu”, “Sản phẩm đang giảm giá”, “Tư vấn xe đi làm”.
- Kết quả sản phẩm có ảnh, tên, giá, còn/hết, liên kết chi tiết; giá/tồn theo dữ liệu truy xuất thực.
- Chỉ đọc catalog công khai; không đặt hàng hộ, không xem tồn chính xác hoặc đơn cá nhân P0. Có trạng thái đang xử lý, lỗi truy xuất và câu hỏi làm rõ.

## 6. Nghiệm thu UI

FR-A01–04, FR-S01–02, FR-O01–02/04, FR-P01/03, FR-B01–02/04. Kiểm tra desktop/mobile, 3 phương thức login, SKU hết hàng, giá đổi, checkout hủy/quay về và chatbot không có dữ liệu. Đăng ký, reset mật khẩu, giỏ hàng và so sánh để P1.
