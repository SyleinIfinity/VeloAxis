# VeloAxis — Storefront Design

**Phiên bản:** 0.3 — Thiết kế đích.

## 1. Điều hướng

Trang chủ · Xe đạp · Phụ kiện · Khuyến mãi · Tìm kiếm · Tài khoản. Xe đạp và Phụ kiện dùng chung catalog. Khuyến mãi mở trang thu thập voucher công khai. Menu tài khoản chỉ dành cho khách. Nhân viên và quản trị viên vào Backoffice trên host riêng. User Chatbot xuất hiện trên Storefront; giữ giao diện giỏ hiện có khi nối API, nghiệm thu mua ngay trước rồi kiểm tra giỏ nhiều SKU ở P1.

## 2. Danh sách màn hình

| Route | Bố cục và chức năng |
|---|---|
| / | Hero ảnh xe, CTA khám phá, danh mục, sản phẩm nổi bật và voucher công khai từ API |
| /products | Tiêu đề, bộ lọc, tìm kiếm, sắp xếp, lưới sản phẩm, phân trang |
| /products/:slug | Breadcrumb, gallery, tên/hãng, giá, màu/cỡ/cấu hình, số lượng, tồn, Mua ngay, thông số |
| /promotions | Đợt công khai, điều kiện, hạn nhận, thu thập và xem sản phẩm áp dụng |
| /account/vouchers | Ví cá nhân, gồm voucher công khai đã nhận và lượt được tặng riêng |
| /login | Username/password, Google, Facebook; lỗi xác thực |
| /account | Avatar, tên, email, điện thoại, xác minh email khi cần, đăng xuất |
| /account/orders | Danh sách đơn cá nhân, mã, ngày, tổng, trạng thái |
| /account/orders/:id | Snapshot hàng, người nhận, tiền, tiến trình đơn, tiếp tục thanh toán/hủy nếu hợp lệ |
| /checkout | Sản phẩm/SKU/số lượng, thông tin nhận hàng, tổng tiền, xác nhận và chuyển Stripe |
| /checkout/result/:id | Kết quả thực, mã đơn, chờ đối soát/thành công/thất bại, liên kết chi tiết |

Mockup tham chiếu:

- [TrangChu.png](mockups/TrangChu.png): trang chủ.
- [XeDap.png](mockups/XeDap.png): catalog xe đạp; tái sử dụng bố cục cho phụ kiện và danh sách SKU áp dụng voucher.
- [ChiTietSanPhamXeDap.png](mockups/ChiTietSanPhamXeDap.png): chi tiết sản phẩm; tái sử dụng cho phụ kiện.
- [DangNhap.png](mockups/DangNhap.png): đăng nhập.

Các màn hình tài khoản, đơn hàng, checkout và User Chatbot triển khai theo bảng đặc tả và [Design System](design-system.md), không có mockup riêng.

## 3. Catalog và lựa chọn sản phẩm

- Bộ lọc P0: từ khóa, loại/danh mục, hãng, giá niêm yết, có voucher, còn hàng. Đồng bộ điều kiện với URL; có xóa lọc và trạng thái không có kết quả.
- ProductCard: ảnh chính, hãng/tên, giá niêm yết hoặc “từ”/khoảng giá, voucher công khai khi có, còn/hết hàng.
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

FR-A01–04, FR-S01–02, FR-O01–02/04, FR-P01/03, FR-B01–02/04. Kiểm tra desktop/mobile, 3 phương thức login, SKU hết hàng, giá đổi, checkout hủy/quay về và chatbot không có dữ liệu. Kiểm tra thêm ví và Khuyến mãi theo FR-V02, FR-V04.

## 7. Khuyến mãi, ví và thanh toán

- Tab **Khuyến mãi** hiển thị từng đợt công khai, mức giảm tối đa, đơn tối thiểu, sản phẩm áp dụng và hạn. Nút **Thu thập** đưa khách chưa đăng nhập quay lại đúng đợt sau xác thực. Khi nhận thành công đổi thành **Đã lưu**. Báo hết lượt hoặc hết hạn nếu trạng thái thay đổi lúc nhận.
- **Voucher của tôi** phân nhóm dùng được, đang giữ theo đơn, đã dùng, hết hạn. Thư tặng mở ví sau đăng nhập đúng tài khoản. Không để mã riêng hoặc email trong URL. Chọn **Xem sản phẩm áp dụng** để lọc đúng SKU.
- Thẻ sản phẩm hiển thị giá niêm yết. Nhãn ưu đãi mở điều kiện nhận. Ảnh, tên và nút xem chi tiết cùng mở `/products/:slug?variant_id=…`. Không tự chọn SKU khác khi ID sai.
- Trong checkout, chọn địa chỉ, phương thức và tối đa một voucher. Hiện lý do chưa áp dụng được. Chọn, bỏ, đổi lượng hoặc đổi địa chỉ đều gọi lại báo giá. Hiển thị tiền hàng, giảm, phí và tổng trước khi xác nhận. Không tự chuyển sang thanh toán đủ giá nếu voucher lỗi.
- Sau Stripe, đọc đơn qua API. Trạng thái chờ cho phép tải lại. Tiếp tục hoặc hủy tùy quyền trên đơn. Xem [bàn giao kết nối và nhập hàng](../development/catalog-data.md).
