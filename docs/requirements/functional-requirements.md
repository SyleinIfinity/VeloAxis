# Functional Requirements — v0.3

Mức ưu tiên và chính sách theo [Project Scope](project-scope.md). Chức năng tuân thủ [Business Rules](business-rules.md); luồng và ca nghiệm thu nằm ở [Business Processes](business-processes.md).

## 1. Tài khoản và phân quyền

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-A01 | Đăng nhập username/password và đăng xuất; từ chối thông tin sai | P0 |
| FR-A02 | Đăng nhập thực bằng cả Google và Facebook; nhận diện đúng tài khoản khi quay lại | P0 |
| FR-A03 | Cập nhật tên, điện thoại và avatar. Email đã lưu chỉ đọc. Tài khoản thiếu email được bổ sung lần đầu và xác minh bằng OTP. | P0 |
| FR-A04 | Phân quyền Customer/Staff/Admin, kiểm tra trạng thái tài khoản và quyền sở hữu | P0 |
| FR-A05 | Đăng ký thường, đổi/reset mật khẩu và liên kết phương thức login sau xác thực | P1 |

Nhóm đã giao phần đăng ký thường của FR-A05 cùng với đăng ký Google/Facebook trong [nhiệm vụ 03 của Dũng](../team/mission/03-huynh-minh-dung.md). Đăng ký OTP, thiết lập, đổi và khôi phục mật khẩu, liên kết Google/Facebook được giao trong [nhiệm vụ 02 của Bin](../team/mission/02-nguyen-luong-bin.md).

## 2. Catalog

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-C01 | Admin quản lý danh mục, hãng, mẫu xe/phụ kiện, thông số theo loại | P0 |
| FR-C02 | Quản lý SKU, biến thể, giá niêm yết VND và lịch sử thay đổi giá | P0 |
| FR-C03 | Nhập/điều chỉnh tồn, xem tồn thực, đang giữ và khả dụng. Staff lập phiếu kiểm kê theo SKU. Admin duyệt hoặc từ chối toàn phiếu | P0 |
| FR-C04 | Quản lý ảnh danh mục, ảnh chính, gallery trên GCS | P0 |
| FR-C05 | Lưu nháp, xuất bản, ẩn/ngừng bán mẫu và SKU | P0 |

## 3. Cửa hàng

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-S01 | Hiển thị danh sách/chi tiết, ảnh, giá, thông số, trạng thái còn/hết, chọn SKU | P0 |
| FR-S02 | Tìm theo tên/từ khóa; lọc danh mục, hãng, khoảng giá niêm yết, voucher công khai, còn hàng | P0 |
| FR-S03 | Quản lý giỏ, cập nhật số lượng, chọn/xóa mặt hàng | P1 |
| FR-S04 | So sánh sản phẩm và lọc thuộc tính nâng cao | P1 |

## 4. Checkout và đơn hàng

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-O01 | Buy Now, nhập thông tin nhận hàng, xác nhận tiền, kiểm tra catalog/giá/tồn/voucher, tạo đơn và giữ đồng thời tồn cùng voucher | P0 |
| FR-O02 | Xem đơn cá nhân, chi tiết, lịch sử và tiếp tục thanh toán khi hợp lệ | P0 |
| FR-O03 | Admin và Staff trong phạm vi được giao xem, lọc và chuyển trạng thái xử lý đơn, lưu lịch sử | P0 |
| FR-O04 | Hủy hoặc hết hạn đơn chưa thu tiền; xác minh và giải phóng tồn an toàn | P0 |
| FR-O05 | Checkout nhiều SKU từ giỏ, tất cả dòng hợp lệ hoặc không tạo đơn | P1 |

## 5. Thanh toán

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-P01 | Tạo Stripe Checkout Session từ đơn đã chốt; hiển thị trạng thái thực sau quay về | P0 |
| FR-P02 | Xác thực webhook, đối soát và ghi nhận khoản thu, đơn, giữ tồn, yêu cầu email nhất quán | P0 |
| FR-P03 | Quản lý lần thử, retry, hết hạn và giao dịch bất thường; Admin xem trường hợp cần đối soát | P0 |
| FR-P04 | Hoàn tiền nếu chính sách đổi trả được duyệt riêng | P1 |

## 6. Email

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-M01 | Gửi xác nhận đơn qua Mailtrap sau khoản thu hợp lệ, nội dung theo snapshot | P0 |
| FR-M02 | Theo dõi yêu cầu, kết quả gửi, retry hữu hạn, lỗi cần xử lý | P0 |
| FR-M03 | Xác minh email bổ sung khi social login thiếu email đáng tin cậy; test bằng Sandbox | P0 có điều kiện |
| FR-M04 | Thông báo bổ sung về đăng ký và giao hàng ngoài các thư P0 | P1 |

## 7. Hai chatbot và báo cáo

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B01 | User Chatbot tìm hàng có voucher công khai và xe 10–20 triệu, hỗ trợ bộ lọc giá/tồn hiện hành | P0 |
| FR-B02 | Tư vấn loại xe, nhu cầu, ngân sách, thông số; hỏi tiếp và dẫn đến sản phẩm | P0 |
| FR-B03 | Admin Dashboard/Chatbot thống kê mẫu, SKU, tồn, đơn và tổng thu | P0 |
| FR-B04 | Hai kênh cách ly quyền, lịch sử và ngữ cảnh; chỉ đọc, giới hạn truy vấn, xử lý lỗi truy xuất | P0 |
| FR-B05 | User Chatbot so sánh, tư vấn cỡ và tương thích có nguồn | P1 |
| FR-B06 | Admin Chatbot audit catalog, thống kê bất thường thanh toán và email | P1 |

## 8. Nhân sự, voucher và dữ liệu cửa hàng

Theo [quyền và quy trình nhận voucher](roles-and-vouchers.md). Các yêu cầu này là phạm vi nhóm bổ sung.

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-A06 | Admin tạo Staff, gửi lại hoặc hủy lời mời, khóa, mở lại, thu hồi. Nhân viên kích hoạt bằng liên kết dùng một lần qua Gmail | P0 |
| FR-A07 | Phân công đơn và đợt voucher, kiểm tra phạm vi từng thao tác, lưu nhật ký và vô hiệu quyền đã thu hồi | P0 |
| FR-V01 | Admin soạn, lưu nháp và tái dùng chương trình qua các đợt độc lập, phát hành ngay hoặc theo lịch | P0 |
| FR-V02 | Admin phát hành công khai trên Khuyến mãi hoặc chọn khách thân thiết theo lịch sử mua và tặng riêng qua Gmail | P0 |
| FR-V03 | Staff quản lý đợt được giao, theo dõi hạn mức, tạm dừng cấp mới và xử lý lỗi gửi theo quyền | P0 |
| FR-V04 | User thu thập, xem ví, chọn hoặc bỏ voucher khi báo giá. Giữ, sử dụng và trả lượt gắn với đơn | P0 |
| FR-M05 | Gửi lời mời và thông báo voucher qua Mail Function. Theo dõi từng thư, không tạo lại người dùng hoặc voucher khi gửi lại | P0 |
| FR-S05 | Nối API công khai vào storefront, nhập xe và phụ kiện có nguồn kiểm chứng, gồm phụ kiện giá thấp cho Stripe Sandbox | P0 |

## 9. Nghiệm thu

Đối chiếu [bảng màn hình Admin theo mã FR](../design/admin-design.md#1-điều-hướng) khi giao việc và kiểm tra giao diện. Các ca thử bằng dữ liệu mẫu chỉ kiểm chứng UI.

Đủ YC01–YC07 và chức năng P0 đã duyệt; kiểm thử các luồng liên nghiệp vụ, không đánh giá riêng từng nút giao diện. Chi tiết và fixture ở [business-processes.md](business-processes.md).
