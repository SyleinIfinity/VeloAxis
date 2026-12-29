# Vai trò và chương trình voucher

Áp dụng cho thiết kế ngày 26/12/2026. Phạm vi đã chọn gồm ba vai trò, mời nhân viên qua Gmail, chỉ khuyến mãi bằng voucher, hai kênh nhận và tái sử dụng chương trình. Ma trận và quy tắc chi tiết dưới đây là phương án triển khai đề xuất. Đây là thiết kế đích để phân công.

## 1. Ma trận quyền

User là khách mua hàng, mã API `CUSTOMER` để giữ tương thích. `STAFF` là nhân viên, `ADMIN` là quản trị viên. Visitor là khách chưa đăng nhập. Mỗi tài khoản có một vai trò. Tài khoản làm việc và tài khoản mua hàng tách biệt. Mọi vai trò đều được đọc nội dung công khai.

| Nghiệp vụ | Visitor | User | Staff | Admin |
|---|---|---|---|---|
| Xem, tìm xe/phụ kiện, xem voucher công khai, chat tư vấn | Có | Có | Có | Có |
| Đăng ký thường hoặc social | Tạo User | — | — | — |
| Hồ sơ, mật khẩu, đăng xuất | — | Cá nhân | Cá nhân, giữ email công việc | Cá nhân |
| Địa chỉ, yêu thích, giỏ, mua, xem/hủy đơn trước thu, tiếp tục trả tiền | — | Của mình | — | — |
| Thu thập, xem ví, áp voucher | — | Của mình | — | — |
| Hãng, danh mục, sản phẩm, SKU, ảnh, giá niêm yết | — | — | Tra cứu hàng và tồn | Tạo, sửa, xuất bản, ẩn, ngừng bán |
| Tồn kho | Còn/hết | Còn/hết | Xem, báo chênh lệch, gửi và xem phiếu kiểm kê của mình | Xem, điều chỉnh có lý do, duyệt hoặc từ chối phiếu của nhân viên |
| Phân công và xem chi tiết đơn vận hành | — | — | Chỉ đơn được giao, thông tin cần giao | Toàn bộ, phân công lại |
| Chuẩn bị, giao, hoàn tất | — | — | Đơn được giao, đúng bước | Đúng bước |
| Hủy nghiệp vụ, yêu cầu đối soát, xử lý ngoại lệ | — | — | Chuyển yêu cầu lên Admin | Theo điều kiện an toàn |
| Tạo, sửa, lưu trữ hoặc tái sử dụng chương trình voucher | — | — | Xem chương trình được giao | Có |
| Chọn khách, đặt hạn mức, phát hành, lên lịch, tiếp tục hoặc kết thúc đợt | — | — | — | Có |
| Vận hành đợt đã phát hành | — | — | Xem hạn mức, tra trạng thái đã che email, tạm dừng cấp mới có lý do, xử lý lỗi gửi xác định trong đợt được giao | Toàn bộ |
| Tạm khóa hoặc mở lại tài khoản khách hàng | — | — | — | Có, phải ghi lý do và nhật ký |
| Tạo, gửi lại lời mời, khóa, mở lại, thu hồi tài khoản nhân viên | — | — | — | Chỉ quản lý Staff |
| Tổng thu, báo cáo toàn cửa hàng, chatbot quản trị, nhật ký toàn hệ thống | — | — | — | Chỉ đọc |

Dấu — là từ chối. FastAPI chỉ cho phép hành động đã khai báo sau khi kiểm tra phiên, trạng thái tài khoản, vai trò và phạm vi bản ghi ở mỗi yêu cầu. Truy vấn danh sách, số đếm, tìm kiếm, chi tiết và thao tác ghi dùng cùng phạm vi. Kiểm tra lại quyền khi lưu. Ghi nhật ký người, thời điểm, lý do, đối tượng và thay đổi cần thiết. Không ai được tự đánh dấu Stripe đã thu, tự nâng quyền, sửa lịch sử hoặc tự cấp voucher riêng ngoài luồng.

## 2. BP-15 · Admin tạo tài khoản nhân viên

1. Admin nhập họ tên, tên đăng nhập và địa chỉ Gmail nhận lời mời. FastAPI chuẩn hóa, kiểm tra trùng, cố định `STAFF` và tạo tài khoản `INVITED` cùng lời mời và yêu cầu gửi thư trong một giao dịch. Email đã có tài khoản trả xung đột. Không tự chuyển User thành Staff.
2. Mail Function gửi tới Gmail tên đăng nhập, liên kết kích hoạt một lần và thời hạn. Nhân viên tự đặt mật khẩu. Không gửi mật khẩu, không tạo tài khoản Google hay cấp quyền IAM. Bảng lời mời chỉ lưu dấu băm của mã. [Outbox](../architecture/database-design.md#8-email) giữ phần cần gửi dưới dạng mã hóa ngắn hạn. Dùng hạn cấu hình, không ghi URL đầy đủ vào log hoặc lịch sử gửi.
3. Mở trang chỉ hiển thị form. Khi xác nhận hợp lệ, tiêu thụ mã một lần, xác minh email, đặt mật khẩu, chuyển `ACTIVE` và cho đăng nhập qua `/login` của Backoffice. Lời mời đã dùng, hết hạn, bị thu hồi hoặc tài khoản bị khóa không kích hoạt được.
4. Admin có thể gửi lại cho tài khoản đang chờ. Vô hiệu mã cũ, giới hạn tần suất và lưu trạng thái gửi. Mail lỗi vẫn giữ tài khoản chờ. Hủy lời mời hoặc thu hồi nhân sự chuyển `REVOKED`. Tạm khóa `SUSPENDED` có thể mở lại về `ACTIVE` nếu đã kích hoạt. Thu hồi hoặc khóa phải chấm dứt phiên, hủy mã còn hiệu lực, trả việc về hàng chờ để phân công lại và giữ lịch sử. Không cho đăng nhập qua đăng ký social hoặc reset để bỏ qua kích hoạt.

## 3. BP-05 · Chương trình và đợt phát hành

- **Chương trình** là bộ quy tắc tái sử dụng do Admin soạn và lưu nháp. Gồm tên, mô tả, phạm vi toàn cửa hàng hoặc danh mục/sản phẩm/SKU, mức chi tối thiểu trên hàng đủ điều kiện, giảm số tiền cố định hoặc phần trăm có trần. Lưu nháp không hiển thị, không gửi mail.
- **Đợt phát hành** tham chiếu chương trình và chụp lại quy tắc, phạm vi, kênh, thời gian, hạn mức, người phụ trách. Mỗi đợt chỉ có một kênh. Admin xem trước rồi xác nhận phát hành ngay hoặc đặt lịch. Thời gian lưu UTC, hiển thị giờ Việt Nam, hiệu lực từ đầu kỳ đến trước cuối kỳ.
- **Tái sử dụng** tạo đợt nháp mới từ chương trình với mã đợt, lịch, hạn mức và danh sách nhận riêng. Không sao chép người nhận, lượt dùng hoặc lệnh gửi cũ. Sửa hoặc lưu trữ chương trình không đổi đợt đã phát hành. Đợt kết thúc không mở lại.
- **Vận hành** gồm nháp → đã lên lịch → đang phát hành → kết thúc. Phát hành ngay bỏ qua lịch. Staff được giao có thể tạm dừng cấp mới. Chỉ Admin tiếp tục trong hạn. Tạm dừng cấp mới vẫn cho dùng voucher đã nhận còn hạn. Kết thúc chặn nhận và áp mới. Đơn đã giữ thành công tiếp tục theo snapshot. Ghi lý do và lịch sử mọi thay đổi.
- **Hạn mức đề xuất** là số voucher được cấp trong đợt, tối đa một voucher mỗi User mỗi đợt. Hết lượt cấp thì khóa nút nhận, không vô hiệu lượt đã cấp. Hai lần nhận đồng thời chỉ tạo một bản ghi. Giữ hoặc dùng không giảm hạn mức cấp lần hai.

## 4. BP-16 · Hai cách nhận

| Kênh | Cách cấp | Kết quả |
|---|---|---|
| `PUBLIC` | Admin phát hành trên tab Khuyến mãi. Visitor đăng nhập rồi quay về đúng đợt. User bấm **Thu thập**. FastAPI kiểm tra thời gian, hạn mức và người nhận. | Ghi vào ví cá nhân. Bấm lại trả voucher đã nhận, kể cả khi đã hết lượt cấp. |
| `TARGETED` | Admin lọc khách theo số đơn hoàn tất đã thu hợp lệ và/hoặc tổng đã thu của các đơn đó trong kỳ. Loại đơn hủy, giao dịch trùng và đơn thử khi chọn khách thật. Xem trước người nhận đủ điều kiện và còn email xác minh, xác nhận danh sách trước khi gửi. | Cấp riêng vào ví từng User và gửi thông báo tới Gmail đã xác minh, liên kết mở ví sau đăng nhập. Người khác nhận link chuyển tiếp không dùng được. Không công khai đợt, danh sách hoặc điều kiện khách thân thiết. |

Admin đặt ngưỡng, khoảng thời gian và chọn người nhận cho từng đợt riêng. Khi đến lịch, kiểm tra lại tài khoản, email và hạn mức. Ghi kết quả từng người, bỏ qua trùng hoặc không hợp lệ, báo số lượng và lý do. Gửi thư sau commit. Gửi lại chỉ dùng đúng voucher và người nhận cũ khi đã xác minh còn phù hợp. Không phát thêm lượt nếu thư lỗi. Hiển thị riêng kết quả nhà cung cấp nhận yêu cầu. Chỉ báo thư đã tới Gmail khi có xác nhận phát thư.

## 5. BP-09 và BP-10 · Dùng voucher

1. Mặc định đề xuất một voucher mỗi đơn, không cộng dồn. Khách chọn hoặc bỏ voucher trong ví. FastAPI kiểm tra chủ sở hữu, hiệu lực, trạng thái, SKU và số tiền tối thiểu. Báo giá không giữ voucher, không trừ tồn.
2. Gọi E là tổng giá niêm yết nhân số lượng của **các dòng đủ điều kiện**. E phải dương và đạt ngưỡng. Giảm cố định bằng min(E, số tiền). Giảm phần trăm bằng min(E, trần, floor(E × tỷ lệ phần trăm / 100)). Dùng số nguyên VND, tỷ lệ lớn hơn 0 và tối đa 100. Tổng thu = tổng tiền hàng − giảm + phí giao. Không giảm phí vận chuyển. Nếu tổng ngoài hạn mức Stripe, yêu cầu đổi lựa chọn và báo giá lại.
3. Ví chuyển `AVAILABLE → HELD` cùng giao dịch tạo đơn và giữ tồn. Nếu kiểm tra lại thất bại, trả lý do và yêu cầu xác nhận, không tự bỏ voucher hoặc thu giá cao hơn. Cùng voucher không được giữ cho hai đơn. Thanh toán lại cùng đơn dùng đúng lượt giữ.
4. Khoản thu Stripe hợp lệ chuyển `HELD → USED` đúng một lần. Khi hủy/hết hạn an toàn, trả về `AVAILABLE` nếu còn hiệu lực, nếu không chuyển `EXPIRED`. Chưa rõ kết quả thì giữ nguyên. Không thu hồi lượt đã dùng bằng cách sửa chương trình.
5. Ví hiển thị trạng thái và thời hạn theo từng đợt. Tách số đã cấp, đang giữ, đã dùng, hết hạn và kết quả gửi mail. Ví dụ với hai dòng 80.000 ₫ và 40.000 ₫, chỉ dòng đầu đủ điều kiện giảm 10% với trần 5.000 ₫, phí 0 thì Stripe thu 115.000 ₫.

## 6. YC07 và công khai ưu đãi

Giá lọc, khoảng giá và giá trên thẻ luôn là giá niêm yết của cùng SKU. Với câu hỏi “đang giảm giá”, trả sản phẩm thuộc phạm vi voucher công khai đang nhận được, kèm mức giảm, điều kiện, hạn và liên kết thu thập. Nêu rõ cần áp voucher và ngưỡng chi nếu có. Không gạch giá niêm yết, không tự trừ tiền, không tính voucher riêng vào kết quả chung. Kiểm tra cách minh chứng YC07 với giảng viên trước nghiệm thu vì ưu đãi có điều kiện khác mô hình hạ giá trực tiếp.
