# Nghiệp vụ cửa hàng

[Tài khoản và đăng nhập](../integrations/social-login.md) · [Đối soát Stripe](../integrations/stripe-payment.md)

## 1. Khảo sát ba website bán xe đạp

Khảo sát ngày 17/12/2026 qua danh mục, trang sản phẩm và chính sách công khai. Lịch sử đơn sau đăng nhập, quản trị và tồn kho nội bộ chưa được khảo sát.

| Website | Tìm và chọn sản phẩm | Mua hàng, giao nhận và hậu mãi | Áp dụng cho đề tài |
| --- | --- | --- | --- |
| **Xedap.vn** | Tìm kiếm, lọc danh mục/hãng/giá, sắp xếp. Mẫu GIANT ATX 620 có ảnh, thông số, màu và cỡ. Hàng khuyến mãi có giá gốc, giá bán và tỷ lệ giảm. | Thêm giỏ từ luồng chọn mẫu. Trang đại lý mô tả đổi hoặc hoàn tiền khi lỗi từ nhà sản xuất/nhà cung cấp. [Danh mục](https://xedap.vn/shop/) · [GIANT ATX 620](https://xedap.vn/shop/xe-dap-dia-hinh-mtb-giant-atx-620-2022/?variantId=2221211335) · [Khuyến mãi](https://xedap.vn/chuong-trinh-khuyen-mai) · [Hậu mãi](https://xedap.vn/dai-ly-xe-dap-giant-tai-ha-noi/) | Cho chọn biến thể ở trang chi tiết. Giá và tình trạng bán có thể khác theo biến thể. |
| **Thế Giới Xe Đạp Việt** | Phân nhóm xe, lọc hãng trong từng nhóm, hiển thị giá gốc/giá giảm hoặc nhãn liên hệ. | Danh sách có nút thêm giỏ. Mẫu Trinx Free 1.0 có mua ngay và nhận tại cửa hàng. Website công bố giao tận nhà, COD, bảo hành và đổi trả trong 3 ngày. [Danh mục](https://thegioixedapviet.com/) · [Trinx Free 1.0](https://thegioixedapviet.com/xe-dap-duong-pho-trinx-free-10-banh-700c) · [Dịch vụ](https://thegioixedapviet.com/gioi-thieu) | Dùng chung quy tắc checkout cho giỏ và mua ngay. Nhãn liên hệ chỉ phương thức mua. |
| **Xe Đạp Thế Giới** | Phân loại xe, phụ kiện và đồ cho người đạp. Khi đặt, chọn mẫu và màu. | Đặt qua biểu mẫu hoặc hotline, nhân viên xác nhận trước khi giao. Có giao tận nhà, COD và đổi sản phẩm lỗi kỹ thuật theo điều kiện. [Cách mua](https://xedapthegioi.vn/cach-thuc-thanh-toan/) · [Giao xe](https://xedapthegioi.vn/dich-vu-giao-xe/) · [Đổi hàng](https://xedapthegioi.vn/chinh-sach-doi-hang/) | Thu đúng biến thể và thông tin nhận hàng. Hiển thị chính sách hậu mãi và kênh hỗ trợ. |

### Nhu cầu khách hàng và thông tin cần hiển thị

Tình huống rút ra từ danh mục và tư vấn công khai. Người mua xe đi học/đi làm lọc loại, ngân sách rồi xem cỡ, ảnh và phí giao. Người mua xe thể thao xem địa hình, hãng và cấu hình. Người mua săm, lốp hoặc phụ kiện kiểm tra kích thước và chuẩn lắp. Dùng danh mục và từ điển của Định cho bộ lọc chuyên sâu và tư vấn.

Trang chi tiết hiển thị tên, hãng, loại, ảnh, mô tả, thông số, màu/cỡ, giá VND, tình trạng biến thể và chính sách giao nhận/bảo hành. Hết hàng thì vẫn có thể xem và khóa nút mua. Ẩn sản phẩm thì loại khỏi danh mục, kết quả tìm và URL công khai.

## 2. Phạm vi chức năng và phân quyền

| Phạm vi | Chức năng |
| --- | --- |
| **Bắt buộc theo đề cuối kỳ** | Chờ đối chiếu đề gốc, nhất là hai nút mua, hai nhà cung cấp, lịch sử đơn và thao tác quản trị. |
| **Căn cứ phân công** | Danh mục xe và phụ kiện, tìm/xem sản phẩm, giỏ/mua ngay, đơn hàng, vai trò Admin/User, đăng nhập thường, Google/Facebook Login. Phối hợp Stripe và email sau thanh toán. |
| **Đề xuất cho bản đầu** | Lọc danh mục/hãng/giá, sắp theo giá hoặc mới nhất. Checkout sau đăng nhập, chốt giá và tồn theo SKU, giao tận nơi, lịch sử đơn, quản trị theo bảng dưới và công bố hướng dẫn đổi trả/bảo hành. |
| **Cần nhóm chốt hoặc mở rộng** | Đặt lại mật khẩu, COD/trả góp, checkout cho khách, nhận tại cửa hàng, tồn theo chi nhánh, tích hợp hãng vận chuyển, mã giảm giá, đổi trả/hoàn tiền tự phục vụ và bảo hành điện tử. |

### Bảng phân quyền đề xuất

| Thao tác | Khách chưa đăng nhập | User | Admin |
| --- | --- | --- | --- |
| Duyệt, tìm, lọc, xem sản phẩm đang công khai | Có | Có | Có |
| Tạo, sửa giỏ | Giỏ tạm trên thiết bị hoặc phiên | Giỏ của mình | Có nếu mua như User |
| Xác nhận đặt hàng và mở phiên thanh toán | Yêu cầu đăng nhập, giữ lựa chọn hợp lệ | Đơn của mình | Đơn của mình khi mua như User |
| Xem hồ sơ, liên kết nhà cung cấp, đăng xuất | Đăng nhập/đăng ký | Hồ sơ và phiên của mình | Hồ sơ và phiên của mình |
| Xem lịch sử và chi tiết đơn | — | Chỉ đơn của mình | Đơn cần xử lý qua chức năng quản trị |
| Yêu cầu hủy đơn | — | Đơn của mình nếu thỏa điều kiện | Có, theo trạng thái và có lý do |
| Quản lý danh mục, thương hiệu, sản phẩm, giá, tồn | — | — | Tạo, sửa, ẩn/hiện; điều chỉnh tồn có lý do |
| Quản lý đơn và tài khoản | — | — | Xem, lọc, chuyển trạng thái hợp lệ; khóa/mở khóa User theo quyền |
| Dùng chatbot | Dữ liệu sản phẩm công khai nếu mở cho khách | Dữ liệu công khai, cộng dữ liệu của mình nếu tính năng được duyệt | Chức năng quản trị đọc dữ liệu theo quyền |

FastAPI kiểm tra vai trò, trạng thái tài khoản và quyền sở hữu tại API. Lấy `user_id` từ phiên và truy vấn đơn của User theo cả mã đơn và chủ sở hữu. Admin dùng API quản trị riêng và được cấp quyền qua quy trình nhóm chốt. Khi sửa giá, tồn, trạng thái đơn hoặc tài khoản, ghi người thực hiện, thời điểm và lý do.

## 3. Quy trình mua hàng, tồn kho và trạng thái đơn

```mermaid
flowchart TD
    A["Chọn SKU, thêm giỏ hoặc mua ngay"] --> B["Đăng nhập và checkout"]
    B --> C["Chốt giá, tạo đơn chờ và giữ tồn"]
    C --> D["Thanh toán Stripe"]
    D -->|Đã đối soát thanh toán| E["Xác nhận đơn, trừ tồn và xếp email"]
    D -->|Đã xác minh hết hạn| F["Đóng đơn và giải phóng tồn"]
    E --> G["Chuẩn bị, giao và hoàn tất"]
```

- **Giỏ và mua ngay.** Dòng giỏ gồm `sku_id` và số lượng nguyên dương. Mua ngay mở checkout riêng cho SKU đã chọn. Khôi phục lựa chọn sau đăng nhập. Khi gộp giỏ khách và giỏ tài khoản, cộng số lượng theo SKU và báo dòng vượt tồn để khách sửa.
- **Giá.** Lưu VND bằng số nguyên. `list_price_vnd > 0`, `sale_price_vnd` rỗng hoặc `0 < sale_price_vnd < list_price_vnd`. Bản đầu chỉ bán mặt hàng có giá dương. Nếu nhóm thêm quà tặng hoặc đơn miễn phí, cần quy tắc áp dụng và nhánh xử lý đơn tổng bằng 0 riêng. Khuyến mãi áp dụng từ mốc bắt đầu đến trước mốc kết thúc. Dùng giá hiệu lực để lọc, sắp xếp và tính `% giảm = làm tròn(100 × (giá niêm yết − giá bán) / giá niêm yết)`. Ví dụ `8.000.000 → 6.000.000 VND` là `25%`.
- **Tồn theo SKU.** Ràng buộc `0 <= reserved <= on_hand` ở PostgreSQL. Tồn bán được là `on_hand - reserved`. Tạo đơn và tăng `reserved` trong cùng giao dịch, dùng khóa hàng hoặc cập nhật có điều kiện theo tồn bán được. Admin chỉ được điều chỉnh `on_hand` xuống mức còn đủ bù `reserved`, có lý do và thực hiện dưới cùng cơ chế đồng thời. Đơn đã trả giảm cả hai bộ đếm đúng một lần. Đóng đơn chưa trả chỉ giảm `reserved` đúng một lần.
- **Checkout.** Backend kiểm tra giá/tồn, địa chỉ phục vụ và tính phí. Nếu giá hoặc phí thay đổi, cho khách xác nhận lại. Khi hết hàng, cho sửa lựa chọn. Thu tên, số điện thoại, địa chỉ người nhận, email tài khoản đã xác minh và ghi chú nếu có. Lưu snapshot tên, SKU, biến thể, đơn giá, số lượng, người nhận, địa chỉ, phí và `total_vnd = subtotal_vnd + shipping_fee_vnd`. Nhận tại cửa hàng, nếu triển khai, cần chi nhánh phù hợp tồn và mốc sẵn sàng nhận.
- **Stripe và email.** Dùng khóa chống lặp khi chốt đơn. Lưu liên kết đơn–phiên Stripe và dùng lại phiên còn hoạt động khi khách thử lại trong hạn. Xác minh đã đóng phiên cũ trước khi tạo phiên mới. Trang thành công hiển thị đang xác minh cho đến khi backend đối soát mã đơn, phiên, số tiền, tiền tệ và kết quả thanh toán. Xử lý webhook lặp theo mã sự kiện và trạng thái đã ghi. Cập nhật thanh toán, đơn, tồn và yêu cầu gửi email trong cùng giao dịch. [Stripe Checkout Fulfillment](https://docs.stripe.com/checkout/fulfillment)

### Trạng thái đơn hàng đề xuất

| Mã | Hiển thị | Cách vào trạng thái và chuyển tiếp |
| --- | --- | --- |
| `PENDING_PAYMENT` | Chờ thanh toán | Đã giữ tồn. Sang `CONFIRMED` nếu đã trả. Trước khi hủy hoặc hết hạn, đóng phiên còn thu tiền và đối soát đơn chưa trả, không có thanh toán đang xử lý. |
| `CONFIRMED` | Đã xác nhận | Backend đã đối soát thanh toán. Admin bắt đầu chuẩn bị hàng để chuyển tiếp. |
| `PREPARING` | Đang chuẩn bị | Admin xác nhận soạn hàng. Chuyển sang `SHIPPING` khi bàn giao đơn vị giao. |
| `SHIPPING` | Đang giao | Có thời điểm bàn giao và mã vận đơn nếu có. Sang `COMPLETED` khi xác nhận đã giao. Sự cố giao hàng ghi nhận riêng cho Admin xử lý. |
| `COMPLETED` | Hoàn tất | Đã giao và có xác nhận. Yêu cầu đổi trả hoặc bảo hành sau đó gắn với mã đơn qua kênh hỗ trợ. |
| `CANCELLED` | Đã hủy | Đơn đủ điều kiện hủy. Ghi lý do, người yêu cầu, thời điểm và giải phóng tồn. |
| `EXPIRED` | Hết hạn thanh toán | Đã hết hạn giữ hàng và đủ điều kiện đóng đơn. Giải phóng tồn. |

`Payment` theo dõi mỗi lần thử với các trạng thái dự kiến `PENDING`, `PAID`, `FAILED`, `EXPIRED`. Nếu có tiền về sau khi đóng đơn, gắn cờ cho Admin đối soát thủ công, giữ nguyên trạng thái và tồn cho đến khi xử lý. Hủy đơn đã trả tiền, hoàn tiền và trả hàng cần luồng riêng.

**Dữ liệu để thiết kế.** `Product`, `ProductVariant`, `Category`, `Brand` phục vụ danh mục. `CartItem`, `Order`, `OrderItem`, `Payment`, `OrderStatusHistory` phục vụ đặt hàng. Lưu trạng thái trước và sau mỗi lần chuyển cùng thông tin quản trị ở mục 2. An nhận yêu cầu email tại mốc đã thanh toán. Mạnh dùng chung quy tắc hiển thị sản phẩm, giá, tồn và quyền truy cập.

## 4. Ca kiểm thử nghiệp vụ

| Ca thử | Kết quả mong đợi |
| --- | --- |
| Lọc theo giá với sản phẩm giảm giá, sau đó khuyến mãi hết hạn khi đang checkout | Danh mục lọc theo giá đang áp dụng. Checkout hiển thị giá mới và yêu cầu xác nhận lại, giữ nguyên giá lịch sử của đơn đã chốt. |
| Giá giảm bằng 0, âm hoặc bằng giá niêm yết | Bản đầu từ chối lưu. Để rỗng nếu mặt hàng không giảm giá. |
| Hai người cùng mua chiếc cuối hoặc Admin giảm `on_hand` xuống dưới `reserved` | Chỉ một đơn giữ được chiếc cuối. Từ chối điều chỉnh làm vi phạm ràng buộc tồn. |
| Quay về từ Stripe, webhook lặp hoặc thanh toán về sau khi hết hạn | Chỉ ghi nhận sau khi đối soát. Một thanh toán hợp lệ ghi tồn và xếp email một lần. Thanh toán về trễ cho đơn đã đóng được gắn cờ xử lý. |
| User truy cập đơn người khác hoặc thử thao tác Admin | Backend từ chối. Đơn và hồ sơ thuộc tài khoản khác không được trả về. |

Cần thống nhất phí và vùng giao, đổi trả, thời hạn giữ tồn, quy tắc giải phóng tồn và xử lý thanh toán về trễ. Theo dõi trạng thái đơn riêng với trạng thái từng lần thanh toán.
