# Kết nối Storefront và nhập sản phẩm thật

**[Võ Hoàng Định · 06](../team/mission/06-vo-hoang-dinh.md)** chuẩn bị bộ dữ liệu thật cho xe đạp và phụ kiện, sau đó thêm thương hiệu và danh mục qua Backoffice. Phần tạo sản phẩm, SKU, nhập tồn và thử thanh toán ở mục 2–3 thuộc đợt tiếp theo, sau khi người quản lý xác nhận giá và tồn. Storefront dùng API đọc từ [Dũng · 04](../team/mission/04-huynh-minh-dung.md).

## 1. Nối giao diện User

- Đọc [Dương · 02](../team/report/02-tran-nguyen-thanh-duong-rp.md) về giỏ và bộ lọc, [Định · 03](../team/report/03-vo-hoang-dinh-rp.md) về yêu thích và mua lại, [Định · 02](../team/report/02-vo-hoang-dinh-rp.md) để phân biệt tài nguyên mẫu và ảnh được phép dùng.
- Theo [API mục 3](../architecture/api-design.md#3-catalog), thay nguồn local tại trang chủ, tìm kiếm, xe đạp, phụ kiện, chi tiết. Giữ bộ lọc và biến thể trên URL. Trang Khuyến mãi lấy đợt công khai, dẫn tới sản phẩm theo `release_id`. Đợt riêng chỉ xuất hiện trong ví chủ sở hữu.
- Tra lại `variant_id` hàng loạt cho giỏ, yêu thích và mua lại. Báo rõ hàng bị ẩn, hết hoặc đổi giá. Giữ các dòng hợp lệ. Checkout gọi báo giá FastAPI trước khi xác nhận.
- Giữ chỗ ảnh khi tải, bỏ kết quả tìm cũ khi đổi bộ lọc, phân biệt không có kết quả với lỗi mạng, nút thử lại thực sự gọi API. Không thay lỗi bằng sản phẩm giả.

## 2. Duyệt nguồn và nhập

1. Lập bảng nhập có nguồn cho từng mẫu và SKU. Ghi hãng, dòng, đời, mã hãng nếu có, màu, cỡ, thông số theo loại, liên kết trang hãng/nhà phân phối, ngày đối chiếu, giá tham khảo và nguồn ảnh kèm quyền sử dụng. Không suy diễn cấu hình, sao chép mô tả hoặc tự lấy ảnh của nhà bán lẻ.
2. Tách giá tham khảo khỏi `list_price` của VeloAxis. Giá bán và tồn ban đầu do người quản lý xác nhận. Thiếu thông tin bắt buộc thì giữ nháp. Không lấy giá khuyến mãi nơi khác để tạo giá gạch hoặc tự đặt tồn. Giữ chứng từ nội bộ ngoài DTO công khai.
3. Chạy thử danh sách trên môi trường riêng. Ghép theo hãng + mã mẫu/đời + SKU ổn định, báo trùng, liệt kê mới/sửa/bỏ qua và kiểm tra ảnh. Chỉ ghi bằng API Admin được phân quyền. Tạo hãng và danh mục trước, sau đó nháp, biến thể, ảnh, điều chỉnh tồn có mã lần nhập, kiểm tra rồi xuất bản. Chạy lại cùng lô không nhân đôi SKU hay cộng tồn lần nữa.
4. Đối chiếu số dòng thành công, lỗi và giá từng SKU qua API công khai. Lỗi riêng giữ nháp, sửa rồi chạy lại. Nếu cần thu hồi, ẩn hàng và điều chỉnh tồn có lý do, giữ nguyên lịch sử đơn.

## 3. Phạm vi dữ liệu và thử thanh toán

Chuẩn bị xe có nguồn trong khoảng 10–20 triệu và ngoài khoảng để kiểm tra YC07, xe có nhiều cỡ, phụ kiện giá thấp đủ điều kiện thanh toán. Danh sách khảo sát dưới đây chỉ để chọn hàng, cần xác minh lại mẫu, giá và khả năng cung ứng trước khi nhập.

| Mẫu tham khảo | Nguồn kiểm chứng ban đầu | Mục đích |
|---|---|---|
| Chuông xe đạp tròn RingRing 1170 | [WeTrek](https://wetrek.vn/san-pham/chuong-xe-dap-tron.htm) | Thử một phụ kiện giá thấp |
| Túi treo khung xe đạp CBR tròn 1395 | [WeTrek](https://wetrek.vn/san-pham/tui-treo-khung-xe-dap-cbr-tron.htm) | Thử nhiều dòng và điều kiện theo SKU |
| Túi treo khung xe đạp Giant tam giác 1408 | [WeTrek](https://wetrek.vn/san-pham/tui-treo-khung-xe-dap-giant-tam-giac.htm) | Đối chiếu lọc theo hãng, phạm vi voucher |

Nghiệm thu từ Admin tới User trên desktop và mobile. Chọn đúng SKU, thử Stripe Sandbox với một phụ kiện, giỏ nhiều dòng, có và không có voucher. Kiểm tra [giới hạn tiền theo tài khoản Stripe](https://docs.stripe.com/currencies#minimum-and-maximum-charge-amounts) trên số cuối cùng. Nếu quá thấp, tăng số lượng hoặc chọn mẫu khác. Không sửa giá để vượt ngưỡng. Đối chiếu báo giá, đơn, phiên Stripe, kết quả thanh toán và tồn theo [luồng tích hợp](../architecture/integration-design.md). Không thu tiền thật.
