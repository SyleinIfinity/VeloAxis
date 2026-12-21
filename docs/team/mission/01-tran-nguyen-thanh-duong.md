# 01 · Trần Nguyễn Thanh Dương — Đặt hàng và kết quả thanh toán

**Đọc trước** · [Báo cáo 01 của Võ Hoàng Định](../report/01-vo-hoang-dinh-rp.md), mục **Phối hợp tiếp**, để nhận đúng SKU và số lượng từ Mua ngay. Xem [nhiệm vụ của Dũng](01-huynh-minh-dung.md) về xác minh email và [nhiệm vụ của Bin](01-nguyen-luong-bin.md) về thanh toán tiếp.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/01-tran-nguyen-thanh-duong-rp.md`

## Nhiệm vụ frontend

| Khu vực | Cần thực hiện |
|---|---|
| Mua ngay → `/checkout` | Phối hợp Định nhận đúng SKU và số lượng, phối hợp Dũng giữ lựa chọn qua đăng nhập và xác minh email. Nếu thiếu sản phẩm, hướng dẫn quay lại catalog. |
| Thông tin nhận hàng | Nhập họ tên, điện thoại, địa chỉ và ghi chú tùy chọn. Hiển thị email đã xác minh. Báo lỗi cạnh trường và giữ dữ liệu khi sửa. |
| Xác nhận đặt hàng | Hiển thị ảnh, tên, biến thể, số lượng, đơn giá, tạm tính, phí giao hàng và tổng tiền. Nếu giá đổi, hiển thị giá cũ/mới và yêu cầu xác nhận lại. Chặn đặt khi thiếu tồn hoặc ngừng bán. |
| Chuyển sang Stripe | Khóa nút khi tạo đơn và phiên thanh toán. Khi đã có đơn nhưng chuyển hướng lỗi, cho mở lại đơn đó. Không tạo đơn trùng hoặc nhập thông tin thẻ trên VeloAxis. |
| `/checkout/result/:id` | Hiển thị mã đơn, tổng tiền và kết quả theo dữ liệu Backend. Phân biệt đang xác nhận, thành công, thất bại, đã hủy, hết hạn và cần đối soát. Có đường dẫn đến chi tiết đơn. |

## Nghiệm thu

- Thử mua R1 Xanh/M, số lượng 2 khi chưa đăng nhập. Sau xác thực, checkout giữ đúng lựa chọn. Thử thêm giá đổi, hết hàng và bấm đặt hai lần.
- Rời Stripe không tự hủy đơn. Khi kết quả chưa rõ, kiểm tra lại có giới hạn và khóa thanh toán lại. Chỉ cho tiếp tục khi Backend cho phép.
- Dùng chung dữ liệu đơn mẫu và thao tác tiếp tục thanh toán với [Bin](01-nguyen-luong-bin.md). Mô phỏng Stripe local khi chưa có API. PR kèm ảnh desktop/mobile, kết quả kiểm tra và phần chờ tích hợp.

[Storefront](../../design/storefront-design.md) · [Design System](../../design/design-system.md) · [API](../../architecture/api-design.md)
