# Business Rules — v0.3

Quy tắc áp dụng cho phạm vi và chính sách đề xuất tại [Project Scope](project-scope.md). P1 chỉ áp dụng khi chức năng tương ứng được duyệt.

## 1. Tài khoản

| ID | Quy tắc |
|---|---|
| BR-A01 | Một tài khoản hỗ trợ nhiều phương thức xác thực. Username duy nhất sau chuẩn hóa; danh tính social duy nhất theo cặp provider + định danh ổn định. |
| BR-A02 | Không tự liên kết vì trùng email; cần chứng minh quyền sở hữu tài khoản trước khi liên kết. |
| BR-A03 | [Customer, Staff, Admin](roles-and-vouchers.md) có phạm vi riêng. Visitor chưa đăng nhập. Đăng ký thường và social chỉ tạo Customer. |
| BR-A04 | Chỉ tài khoản hoạt động được sử dụng phiên; logout chấm dứt phiên tương ứng, quyền được kiểm tra mỗi yêu cầu. |
| BR-A05 | Customer chỉ xem/sửa hồ sơ, đơn và hội thoại của mình theo quyền được cấp. |
| BR-A06 | Checkout yêu cầu login, email nhận thư đã xác minh và đủ tên, điện thoại, địa chỉ người nhận. Sandbox chỉ kiểm chứng luồng với tài khoản test; không chứng minh giao email thật. |

## 2. Danh mục và sản phẩm

| ID | Quy tắc |
|---|---|
| BR-C01 | Cây danh mục không có vòng lặp. Mỗi mẫu có danh mục chính. |
| BR-C02 | Product là mẫu/model; phân loại xe hoặc phụ kiện có thuộc tính riêng. Cho phép hãng không thương hiệu. |
| BR-C03 | Mẫu bán được có ít nhất một SKU; mẫu không biến thể dùng SKU mặc định. Chỉ tạo tổ hợp thực sự bán. |
| BR-C04 | Mã SKU duy nhất; không trùng cấu hình trong cùng mẫu. Định danh không đổi khi chỉnh tên/giá. |
| BR-C05 | Xuất bản khi đủ tên, loại, danh mục, mô tả, ảnh hợp lệ và ít nhất một SKU đang bán có giá/tồn hợp lệ; bản nháp có thể thiếu. |
| BR-C06 | Mẫu công khai hết hàng vẫn xem được; SKU hết tồn không đặt mua được. |
| BR-C07 | Mẫu/danh mục ẩn, SKU ngừng bán hoặc ẩn không xuất hiện trong kết quả công khai hay được đặt mới. |
| BR-C08 | Không xóa cứng mẫu/SKU đã được giao dịch tham chiếu. |

### Thuộc tính nghiệp vụ

| Nhóm | Thông tin cần hỗ trợ |
|---|---|
| Chung | Tên, mã/slug, hãng, danh mục, model/đời, mô tả, bảo hành, trạng thái, nguồn |
| SKU | Mã, màu, cỡ, cấu hình, giá, tồn, trạng thái |
| Xe đạp | Loại xe, vật liệu khung, cỡ khung, bánh, lốp, phanh, truyền động, phuộc, trọng lượng, bảng cỡ nếu có |
| Phụ kiện | Loại, vật liệu, kích thước, trọng lượng, chuẩn lắp; thông số riêng theo nhóm (mũ: vòng đầu, đèn: lumen, khóa: chiều dài...) |
| Tương thích | Đúng model/đời, kích thước, chuẩn lắp, điều kiện đầu chuyển và nguồn xác minh |

Chuẩn hóa đơn vị; thông số chưa biết phải đánh dấu chưa xác định, không thay bằng 0 hoặc suy diễn. Tham khảo từ điển thuộc tính trong knowledge/domain/bike-and-accessory-domain.md.

## 3. Hình ảnh

| ID | Quy tắc |
|---|---|
| BR-I01 | File trên GCS; PostgreSQL giữ định danh object, metadata và liên kết; không lưu binary hoặc URL ký tạm làm định danh vĩnh viễn. |
| BR-I02 | Phân loại avatar, ảnh đại diện danh mục, ảnh chính và gallery có thứ tự. Ảnh riêng của SKU là tùy chọn. Mỗi thương hiệu bắt buộc có một logo hiện hành theo ERD v7. Mỗi đối tượng có tối đa một ảnh chính. |
| BR-I03 | Chỉ liên kết ảnh khi upload và kiểm tra hợp lệ; lỗi giữ ảnh cũ. |
| BR-I04 | Không xóa ảnh đang được tham chiếu; dọn file mồ côi theo chính sách. |
| BR-I05 | Chỉ chủ hoặc Admin có quyền tương ứng được upload/thay ảnh. Avatar theo quyền; ảnh công khai đọc có kiểm soát. |

## 4. Giá và khuyến mãi

| ID | Quy tắc |
|---|---|
| BR-G01 | Giá theo SKU, nguyên VND; giá niêm yết > 0. |
| BR-G02 | Chỉ Admin sửa giá niêm yết theo SKU có ghi lịch sử. Ưu đãi chỉ qua [chương trình và đợt voucher](roles-and-vouchers.md), không nhập giá khuyến mãi hay lịch giảm trên SKU. |
| BR-G03 | Chỉ Admin phát hành. Lưu nháp không cấp lượt. Tách đợt công khai khỏi đợt tặng riêng và tách lịch sử giữa các lần tái sử dụng. |
| BR-G04 | Catalog, giỏ và chatbot hiển thị giá niêm yết của SKU khớp cùng điều kiện. Tổng sau voucher chỉ do FastAPI tính khi báo giá và xác nhận đơn. |
| BR-G05 | Khoảng giá gồm hai cận. Tính tiền, làm tròn và điều kiện dùng theo [BP-09](roles-and-vouchers.md). |
| BR-G06 | Giá đã chốt của đơn còn hiệu lực/lịch sử không thay đổi khi sửa catalog. |

## 5. Tồn kho

| ID | Quy tắc |
|---|---|
| BR-INV01 | Một kho, tồn theo SKU; 0 ≤ tồn đang giữ ≤ tồn thực tế. |
| BR-INV02 | Tồn khả dụng = tồn thực tế − tồn đang giữ. Admin không điều chỉnh thấp hơn lượng đang giữ. |
| BR-INV03 | Thêm giỏ không giữ tồn; tạo đơn giữ đủ tất cả dòng hoặc không tạo đơn; kiểm tra được mua đồng thời. |
| BR-INV04 | Khoản thu phân bổ hợp lệ làm giảm tồn thực tế và lượng đang giữ cùng số lượng. |
| BR-INV05 | Hủy/hết hạn an toàn giải phóng lượng giữ, không giảm tồn thực tế. |
| BR-INV06 | Không giải phóng khi phiên còn có khả năng thu, kể cả hết thời hạn giữ dự kiến hoặc kết quả chưa rõ. |
| BR-INV07 | Mỗi lần giữ theo đơn chỉ được tiêu thụ hoặc giải phóng đúng một lần; ghi dấu vết thay đổi. |
| BR-INV08 | Chỉ Staff lập phiếu cho 1–100 SKU riêng biệt. Lưu số đếm, tồn, lượng giữ và phiên bản tại lúc gửi. Không điều chỉnh khi lập. |
| BR-INV09 | Chỉ Admin khác người lập mới được quyết định. Duyệt trọn phiếu một lần khi mọi SKU còn khớp. Từ chối phải nêu lý do và không đổi kho. |
| BR-INV10 | Mỗi dòng được duyệt có chênh lệch sinh đúng một biến động theo cặp phiếu và SKU. Giữ nguyên lượng đang giữ. Nếu kho đã đổi, chặn duyệt toàn bộ, giữ phiếu chờ xử lý. |

## 6. Checkout và đơn hàng

| ID | Quy tắc |
|---|---|
| BR-CART01 | Một giỏ mỗi khách, mỗi SKU một dòng từ 1 đến 10. Gộp giỏ sau đăng nhập lấy số lượng lớn hơn khi trùng SKU và ưu tiên lựa chọn của tài khoản. |
| BR-CART02 | Chỉ đặt những dòng đã chọn. Kiểm tra phiên bản, giá và tồn trước khi tạo đơn. Xóa các dòng đã đặt trong cùng giao dịch, giữ dòng chưa chọn. Mua ngay không sửa giỏ. |
| BR-O01 | Buy Now và giỏ dùng chung Checkout; mỗi dòng có SKU, số lượng nguyên dương. |
| BR-O02 | Kiểm tra trạng thái, giá, tồn ngay khi tạo đơn; thay đổi giá yêu cầu xác nhận lại; mặt hàng không đủ điều kiện thì từ chối. |
| BR-O03 | Tiền hàng = Σ(số lượng × giá đơn vị đã chốt). Tổng = tiền hàng − giảm voucher + phí giao hàng. Demo đề xuất phí 0. Không tin tổng client. |
| BR-O04 | Đơn thuộc một Customer, có ít nhất một dòng; lưu mã, tên/SKU/cấu hình, giá, số lượng, tổng, người nhận, địa chỉ, email và thời điểm theo snapshot. |
| BR-O05 | Yêu cầu tạo đơn lặp không tạo đơn/giữ tồn ngoài ý muốn. Không sửa dòng hoặc giá khi đang thanh toán. |
| BR-O06 | Chỉ khoản thu đối soát hợp lệ xác nhận đơn; Admin không tự đánh dấu đã thu. |
| BR-O07 | Chỉ hủy/hết hạn đơn chưa thu khi xác minh không còn phiên có thể thu. Hết hạn đơn thì đặt lại theo giá/tồn mới. |
| BR-O08 | Chuyển trạng thái đúng vòng đời; lưu thời điểm, tác nhân, lý do. |
| BR-O09 | Ẩn sản phẩm ngăn đặt mới, không làm mất hiệu lực đơn đã chốt trong thời hạn hợp lệ. |

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT
    PENDING_PAYMENT --> CONFIRMED: Khoản thu hợp lệ
    PENDING_PAYMENT --> CANCELLED: Hủy an toàn
    PENDING_PAYMENT --> EXPIRED: Hết hạn an toàn
    CONFIRMED --> PREPARING
    PREPARING --> SHIPPING
    SHIPPING --> COMPLETED
```

## 7. Thanh toán

| ID | Quy tắc |
|---|---|
| BR-P01 | Stripe Checkout thu theo tổng và tiền tệ đã chốt; VeloAxis không nhận dữ liệu thẻ. Demo dùng Sandbox. |
| BR-P02 | Một đơn có nhiều attempt, tối đa một phiên có thể thu tại cùng thời điểm và một khoản thu phân bổ hợp lệ. |
| BR-P03 | Xác thực webhook, đối soát nguồn, mã đơn/payment, số tiền, tiền tệ, trạng thái thu thực. Session completed không tự đồng nghĩa đã thu. |
| BR-P04 | URL success/cancel chỉ điều hướng, không quyết định kết quả. |
| BR-P05 | Dedupe theo event và khoản thu/đơn; không xác nhận, trừ tồn, cộng tổng thu hoặc tạo mail lặp; không hạ trạng thái đã thu vì event cũ. |
| BR-P06 | Thu muộn, thu trùng, sai lệch hoặc tạo phiên không rõ kết quả: lưu chứng cứ, báo đối soát; không tự mở lại đơn đã đóng, xuất tồn, gửi mail hay hoàn tiền. |
| BR-P07 | Retry trong phiên còn hợp lệ; chỉ tạo attempt mới khi đơn còn giữ tồn và phiên trước không thể thu. |
| BR-P08 | Hoàn tiền là quy trình riêng, không tự hủy đơn/nhập lại tồn (P1 nếu duyệt). |

| Payment attempt | Ý nghĩa |
|---|---|
| CREATING | Đang tạo phiên |
| PENDING | Chờ thanh toán |
| PROCESSING | Provider chưa chốt kết quả |
| SUCCEEDED | Khoản thu đã xác thực, không lùi trạng thái |
| FAILED | Thất bại cuối cùng |
| EXPIRED | Phiên hết hạn theo chứng cứ |
| CANCELLED | Phiên đóng hợp lệ |
| REVIEW_REQUIRED | Không rõ/sai lệch cần đối soát |

Khoản thu thật nhưng chưa phân bổ hợp lệ vào đơn vẫn phải được ghi nhận và có cờ đối soát; không tính vào tổng thu đơn hợp lệ. Payment SUCCEEDED khác Order CONFIRMED.

## 8. Email

| ID | Quy tắc |
|---|---|
| BR-M01 | Email xác nhận đơn chỉ phát sinh sau khoản thu hợp lệ; nội dung lấy snapshot đơn, mã đơn, dòng hàng, tổng và thời điểm thu. Email xác minh là sự kiện riêng. |
| BR-M02 | Một yêu cầu email xác nhận cho mỗi đơn; ID yêu cầu độc lập với Stripe event ID. |
| BR-M03 | Gửi sau khi ghi nhận nghiệp vụ; lỗi mail không đảo ngược thanh toán. |
| BR-M04 | Lỗi tạm retry hữu hạn; lỗi vĩnh viễn hoặc hết lượt báo Admin; kết quả không rõ chờ đối soát, không retry mù. |
| BR-M05 | Phân biệt pending, sending, provider_accepted, failed_permanent, outcome_unknown; provider_accepted không đồng nghĩa delivered. |
| BR-M06 | Sandbox không gửi tới khách thật; email chỉ chứa thông tin cần thiết, không chứa dữ liệu thẻ/secret. |

## 9. Chatbot

| ID | Quy tắc |
|---|---|
| BR-B01 | Hai kênh cách ly quyền, lịch sử theo người/phiên; Admin ở kênh User cũng chỉ có quyền công khai. |
| BR-B02 | User chỉ thấy catalog công khai, trạng thái còn/hết, không thấy giá nhập, tồn chính xác, dữ liệu quản trị hoặc đơn người khác. |
| BR-B03 | Dữ liệu hiện hành là nguồn giá/tồn/trạng thái; các điều kiện màu, cỡ, giá, tồn phải khớp cùng SKU. |
| BR-B04 | Tư vấn theo nguồn xác minh đúng model; thiếu thông tin hỏi lại, không bịa SKU, giá, URL, chính sách, tương thích. |
| BR-B05 | Hai kênh chỉ đọc nghiệp vụ; không tự tạo đơn, thanh toán, đổi giá/tồn hoặc gửi mail; không chạy truy vấn tùy ý do model sinh. |
| BR-B06 | Lỗi truy xuất phải báo giới hạn, không suy hết hàng hoặc tổng thu bằng 0. Ngoài phạm vi cửa hàng thì từ chối phù hợp. |
| BR-B07 | Quyền kiểm tra mỗi yêu cầu và thao tác; hội thoại không cấp thêm quyền. Hỏi nối tiếp giữ đúng SKU và tra lại giá hiện hành. |

## 10. Báo cáo

| ID | Quy tắc |
|---|---|
| BR-R01 | Phân biệt số mẫu, SKU, đơn, attempt và yêu cầu mail/lượt gửi. |
| BR-R02 | Tổng thu tính đúng một lần mỗi đơn có khoản thu phân bổ hợp lệ theo thời điểm thu; không tính đơn chưa thu hoặc khoản bất thường chưa phân bổ. |
| BR-R03 | Tổng thu trước hoàn tiền không phải lợi nhuận/doanh thu thuần; tách tiền hàng, giảm voucher và phí giao. |
| BR-R04 | Múi giờ Asia/Ho_Chi_Minh, tuần bắt đầu thứ Hai; kỳ [từ, đến). Phân biệt thời điểm tạo đơn, chuyển trạng thái, thanh toán. |
| BR-R05 | Dashboard và Admin Chatbot dùng cùng quy tắc; tách Sandbox/live, không gọi provider_accepted là delivered. |

## 11. Bất biến liên nghiệp vụ

| ID | Quy tắc |
|---|---|
| BR-X01 | Tạo đơn, giữ tồn và giữ voucher nếu có thành công cùng nhau hoặc không thực hiện cả hai. |
| BR-X02 | Ghi nhận khoản thu phân bổ hợp lệ, xác nhận đơn, tiêu thụ giữ tồn, ghi dùng voucher và tạo yêu cầu email nhất quán; không ghi nhận hoàn tất xử lý webhook trước khi commit. |
| BR-X03 | Giao hàng và hoàn tất không trừ tồn lần hai. |
| BR-X04 | Sửa sản phẩm, giá, hồ sơ hoặc địa chỉ không làm thay đổi lịch sử giao dịch. |
