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

## 7. Bản xem trước trang chủ và tài khoản

- `/` dùng cùng dữ liệu, bộ lọc và thẻ sản phẩm với `/products`. Danh mục trống và nhóm giảm giá trống tự ẩn. Khi tích hợp, thay nguồn dữ liệu mẫu bằng API catalog.
- Trang chủ truyền SKU được hiển thị trên thẻ giảm giá vào `ProductCard`. Ba liên kết ảnh, tên và **Xem chi tiết** cùng mở `/products/:slug?variant_id=<id>`. Trang chi tiết chỉ chọn trước SKU thuộc sản phẩm hiện tại. Khi thiếu hoặc sai `variant_id`, trang giữ cách chọn mặc định. Đây là tham số điều hướng của frontend.
- Vite dev mặc định bật bản xem trước tài khoản. `VITE_ACCOUNT_MODE=local` bật tường minh, còn `VITE_ACCOUNT_MODE=off` tắt luồng mẫu và ẩn `/register`. Dùng `demo` / `VeloAxis123!` hoặc các nút Google, Facebook để thử hồ sơ mẫu. Tài khoản Facebook mẫu cần bổ sung email. Mã xác minh mẫu là `123456`. Thay đổi hồ sơ và avatar giữ trong bộ nhớ cho đến khi tải lại trang hoặc đăng xuất.
- `/register` kiểm tra biểu mẫu local và mô phỏng đăng ký bằng Google hoặc Facebook. Mỗi nhà cung cấp có danh tính mẫu đã đăng ký và danh tính mới. Chọn danh tính mới sẽ tạo tài khoản mẫu và mở hồ sơ. Chọn danh tính đã đăng ký sẽ báo trùng và dẫn đến `/login`, nơi chỉ đăng nhập được bằng danh tính đã có. Bản mẫu giữ mã danh tính đã đăng ký trong tab để có thể thử lại sau khi tải trang. Phiên đăng nhập và thông tin hồ sơ vẫn giữ trong bộ nhớ. Trường và quy tắc chính thức sẽ đối chiếu với contract P1 khi tích hợp.
- Các phần chờ tích hợp gồm đăng nhập và phiên thật, OAuth Google/Facebook, cập nhật hồ sơ, tải avatar qua media và gửi/xác minh email. Đối chiếu [API Design](../architecture/api-design.md#2-accountauthmedia) và [ADR 0004](../adr/0004-session-based-authentication.md) trước khi nối API.
- Chạy `npm test -- --config playwright.catalog.config.ts` trong `tests/e2e` để kiểm tra Storefront bằng dữ liệu local.
- Checkout mẫu bật khi cả tài khoản và catalog mẫu đều bật. Mua ngay mở `/checkout?variant_id=…&quantity=…`; thanh toán dùng trang mô phỏng thay Stripe, đơn lưu trong `sessionStorage` của tab. Thêm `&mock=price_changed|out_of_stock|unavailable|redirect_error` để thử lỗi.
- Menu tài khoản giữ form **Thông tin cá nhân**, thêm **Đơn hàng của tôi** và **Đăng xuất**. Mở liên kết đơn khi chưa có phiên sẽ về đúng trang sau đăng nhập. Đơn không thuộc tài khoản và mã không tồn tại cùng hiện thông báo không tìm thấy.
- Trong bản local, tài khoản `demo` có 10 đơn mẫu khi mở danh sách. Tài khoản mạng xã hội chỉ thấy đơn tự đặt. Danh sách xếp mới nhất trước, 5 đơn mỗi trang, giữ `?page=` khi quay lại từ chi tiết. Tải lại trang cần đăng nhập lại trong cùng tab.
- Chi tiết dùng dữ liệu lúc đặt và các mốc trong `history`. Khi đến `payment_deadline`, giao diện đọc lại trạng thái. Thử tiếp tục thanh toán hoặc hủy trên `sample-1`, hủy khi đang xử lý trên `sample-3` và xem đơn đã hoàn thành trên `sample-8`. Yêu cầu hủy chờ đối soát khóa cả hai thao tác và giữ nguyên lịch sử cho đến khi có kết quả.
