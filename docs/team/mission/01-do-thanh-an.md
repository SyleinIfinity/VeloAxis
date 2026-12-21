# 01 · Đỗ Thành An — Giao diện quản trị VeloAxis

**Mục tiêu** · Thiết kế và triển khai Admin trong ứng dụng React hiện có. Ưu tiên luồng thêm xe đạp, thêm phụ kiện và sửa giá từng phiên bản (YC01). Toàn bộ nhiệm vụ chạy bằng dữ liệu mẫu local, không cần kết nối Backend, Cloud SQL, GCS, Stripe, Mailtrap hay Ollama.

**Đọc trước** · [Báo cáo 01 của Võ Hoàng Định](../report/01-vo-hoang-dinh-rp.md) về SKU, ảnh và giá trên cửa hàng. Đối chiếu [Admin Design](../../design/admin-design.md) và [Design System](../../design/design-system.md) trước khi dựng bố cục.

**Phối hợp** · Xem [nhiệm vụ của Bin](01-nguyen-luong-bin.md) và [Dương](01-tran-nguyen-thanh-duong.md) để dùng thống nhất mã đơn, trạng thái và số tiền. Xem [nhiệm vụ của Khánh](01-phan-van-khanh.md) để chuẩn bị câu trả lời mẫu cho trợ lý.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/01-do-thanh-an-rp.md`

## 1. Bố cục và điều hướng

- Dùng layout riêng cho `/admin`. Sidebar gồm Tổng quan, Danh mục, Thương hiệu, Sản phẩm, Đơn hàng và Trợ lý AI. Đánh dấu mục đang mở. Trên mobile, thu gọn thành menu đóng/mở được.
- Thanh trên cùng có tiêu đề, đường dẫn quay về danh sách khi xem chi tiết, tài khoản và đăng xuất mẫu. Dùng lại trang đăng nhập chung. Mô phỏng trường hợp chưa đăng nhập, hết phiên và không có quyền.
- Dùng tiếng Việt, tiền VND, ngày giờ Việt Nam. Ưu tiên bảng dễ quét, ảnh rõ, số tiền căn phải và một hành động chính nổi bật mỗi màn. Dùng chung kiểu nút, form, nhãn trạng thái và hộp xác nhận.
- Các nút phải thao tác được. Thay đổi dữ liệu mẫu phải phản ánh khi chuyển giữa các trang Admin trong cùng phiên. Không thêm menu trống, số liệu trang trí hoặc chú thích kỹ thuật vào giao diện.

## 2. Danh mục, thương hiệu và sản phẩm

| Màn hình | Nội dung và thao tác |
|---|---|
| Danh mục `/admin/categories` | Bảng ảnh, tên, loại, danh mục cha, trạng thái. Tìm kiếm, lọc, thêm/sửa trong ngăn bên hoặc hộp thoại. Form có tên, slug, loại, danh mục cha cùng loại, mô tả, ảnh, thứ tự và trạng thái. Chặn chọn chính nó hoặc danh mục con làm cha. |
| Thương hiệu `/admin/brands` | Bảng logo, tên, quốc gia và trạng thái. Tìm kiếm, thêm/sửa tên, slug, logo, quốc gia, mô tả. Xác nhận trước khi ẩn danh mục hoặc thương hiệu. |
| Sản phẩm `/admin/products` | Tìm tên hoặc SKU, lọc loại, danh mục, hãng và trạng thái. Hiện ảnh, tên mẫu, số SKU, giá hoặc khoảng giá, tồn khả dụng và trạng thái bán. Phân trang khi cần. Có lối vào thêm sản phẩm, sửa, chỉnh giá nhanh và xem kho. |

### Thêm và chỉnh sửa sản phẩm

Dùng chung form cho `/admin/products/new` và `/admin/products/:id`. Đặt **Lưu nháp** và **Xuất bản** ở đầu trang. Chia nội dung thành 5 tab, giữ dữ liệu đã nhập khi đổi tab.

| Tab | Yêu cầu |
|---|---|
| Thông tin chung | Tên, slug, loại xe đạp/phụ kiện, danh mục theo loại, hãng tùy chọn, model, năm, mô tả ngắn, mô tả chi tiết và bảo hành. |
| Thông số | Đổi trường theo danh mục. Xe có khung, phuộc, phanh, truyền động, bánh, lốp và trọng lượng. Phụ kiện có trường riêng như vòng đầu của mũ, độ sáng của đèn, chiều dài khóa. Hiện đơn vị phù hợp. |
| Hình ảnh | Chọn nhiều ảnh từ máy, xem trước, sắp xếp, chọn một ảnh chính, gán ảnh theo SKU, nhập mô tả ảnh và gỡ ảnh. Khi thay ảnh lỗi, giữ ảnh cũ và cho thử lại. |
| SKU và giá | Thêm/sửa mã SKU, màu, cỡ, cấu hình, ảnh, trạng thái và giá. Chặn trùng mã hoặc cấu hình. Sản phẩm một phiên bản dùng SKU mặc định. |
| Tồn kho | Mỗi SKU hiển thị tồn thực, đang giữ và khả dụng. Hộp thoại điều chỉnh tăng/giảm có số lượng, lý do và kết quả dự kiến. Không sửa lượng đang giữ hoặc giảm tồn thực xuống dưới lượng đang giữ. |

**Chỉnh giá nhanh** · Hiện rõ sản phẩm và SKU đang sửa. Giá niêm yết là số nguyên dương. Giá giảm phải lớn hơn 0 và thấp hơn giá niêm yết. Cho giảm ngay hoặc đặt đủ hai mốc bắt đầu và kết thúc hợp lệ. Hiện giá đang áp dụng và trạng thái lịch giảm.

**Xuất bản** · Cho lưu nháp khi thiếu dữ liệu. Khi xuất bản, chỉ rõ tab và trường còn thiếu gồm tên, loại, danh mục, mô tả, ảnh hợp lệ và ít nhất một SKU đang bán có giá, tồn hợp lệ. Phân biệt hết hàng với ẩn/ngừng bán. Xác nhận trước khi ẩn hoặc ngừng bán, không xóa vĩnh viễn.

## 3. Đơn hàng

- **Danh sách** `/admin/orders` — Tìm theo mã, lọc theo ngày, trạng thái đơn và thanh toán. Hiện mã, ngày đặt, khách hàng, tổng tiền, hai trạng thái riêng và cảnh báo cần đối soát. Mở chi tiết từ từng dòng.
- **Chi tiết** `/admin/orders/:id` — Hiện người nhận, địa chỉ, ghi chú, ảnh, SKU, số lượng, đơn giá, phí giao và tổng tiền tại thời điểm đặt. Sửa giá catalog không làm đổi đơn cũ.

| Khu vực | Yêu cầu |
|---|---|
| Tiến trình | Hiện lịch sử, thời điểm, người thực hiện và lý do nếu có. Chỉ cho chuyển từng bước từ **Đã xác nhận → Đang chuẩn bị → Đang giao → Hoàn thành**. Hỏi xác nhận trước khi chuyển. |
| Hủy đơn | Chỉ cho yêu cầu hủy đơn chưa thu khi đủ điều kiện. Minh họa đang kiểm tra, hủy thành công, không thể hủy và đơn hết hạn. |
| Thanh toán | Liệt kê từng lần thử với thời điểm, số tiền và kết quả. Mô phỏng yêu cầu đối soát khi có bất thường. Không cho tự đánh dấu đã thu, hoàn tiền hay sửa tổng tiền. |
| Email | Hiện người nhận, số lần gửi, thời điểm và trạng thái chờ gửi, đang gửi, nhà cung cấp đã tiếp nhận, lỗi hoặc chưa rõ kết quả. Lỗi email không làm đổi trạng thái thanh toán. |

## 4. Tổng quan và trợ lý AI

- **Tổng quan** `/admin` — Chọn hôm nay, tuần, tháng hoặc khoảng ngày. Hiện số đơn, số đơn đã thu, tổng thu, số mẫu và SKU. Có biểu đồ thu theo thời gian, đơn gần đây và cảnh báo tồn hiện tại. Bấm vào đơn hoặc SKU để mở đúng chi tiết.
- **Trợ lý AI** `/admin/assistant` — Khung hội thoại, ô nhập, gửi, câu hỏi gợi ý về sản phẩm, tồn kho, đơn và tổng thu. Dùng phản hồi mẫu có bảng, kỳ báo cáo và thời điểm truy vấn. Hiện trạng thái đang xử lý, không có dữ liệu, lỗi và thử lại. Chỉ cho tra cứu.
- Dùng cùng dữ liệu cho hai trang. Tính tổng thu theo thời điểm thu, mỗi đơn đã thu hợp lệ chỉ tính một lần. Phân biệt lỗi tải với kết quả bằng 0.

## 5. Kiểm tra và bàn giao

- [ ] Tạo một xe nhiều màu/cỡ và một phụ kiện có SKU mặc định. Thử xuất bản thiếu ảnh, sửa lỗi rồi xuất bản. Chỉnh giá một SKU và kiểm tra lại danh sách.
- [ ] Thử trùng SKU, lịch giảm sai và thay ảnh lỗi. Với tồn thực 10, đang giữ 3, phải hiện khả dụng 7 và chặn giảm 8.
- [ ] Xử lý một đơn đến hoàn thành. Thử đơn chờ thanh toán, đơn cần đối soát và đơn đã thu nhưng gửi email lỗi.
- [ ] Với hai đơn đã thu 12 triệu đồng mỗi đơn và một đơn chưa thu, Dashboard và trợ lý cùng báo 24 triệu đồng dù có nhiều lần thử thanh toán.
- [ ] Kiểm tra ở 320, 390, 768 và 1440 px. Chỉ bảng được cuộn ngang khi cần. Kiểm tra bàn phím, trạng thái tải, trống, lỗi, thử lại và chống bấm lưu lặp.
- [ ] Ghi cách mở Admin local, dữ liệu mẫu, các bước thử và kết quả vào báo cáo 01. Gắn báo cáo và ảnh desktop/mobile trực tiếp vào PR. Không lưu ảnh bàn giao trong repo.
