# Huỳnh Minh Dũng — Trang chủ và tài khoản

**Đọc trước** · [Báo cáo 01 của Võ Hoàng Định](../report/01-vo-hoang-dinh-rp.md) về cách dùng chung `StorefrontLayout`, `ProductCard` và bộ lọc khuyến mãi trên trang chủ.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/01-huynh-minh-dung-rp.md`

## Nhiệm vụ frontend

| Trang | Nội dung cần làm | Tham chiếu |
|---|---|---|
| Đăng nhập `/login` | Form tên đăng nhập và mật khẩu, nút **Đăng nhập**, **Google**, **Facebook** và thông báo lỗi xác thực. Hiển thị liên kết **Đăng ký** khi màn đăng ký được mở trong môi trường đó. | [Mockup đăng nhập](../../design/mockups/DangNhap.png) |
| Đăng ký `/register` | Thiết kế form, nút **Đăng ký**, liên kết quay về **Đăng nhập** và vị trí báo lỗi theo trường. Đăng ký thường vẫn thuộc P1. Phần giao lần này là giao diện local, các trường chính thức và hợp đồng API sẽ đối chiếu khi tích hợp. | [Bố cục Auth trong Design System](../../design/design-system.md#3-layout) |
| Trang chủ `/` | Hero và nút dẫn đến catalog xe đạp, các danh mục, sản phẩm nổi bật hoặc đang giảm giá. Thẻ sản phẩm dẫn đến trang chi tiết chung. Chỉ hiển thị nhóm nội dung có dữ liệu. | [Mockup trang chủ](../../design/mockups/TrangChu.png) |
| Thông tin cá nhân `/account` | Hiển thị và chỉnh sửa họ tên, email, điện thoại và avatar. Có **Lưu thay đổi**, **Đăng xuất** và thao tác xác minh email khi backend yêu cầu. | [Đặc tả Storefront](../../design/storefront-design.md#2-danh-sách-màn-hình) |

## Yêu cầu bàn giao


- Mỗi nút, liên kết và nhãn phải phục vụ một thao tác hoặc thông tin trong phạm vi đã chốt. Giữ nhãn trường, trạng thái và thông báo lỗi cần thiết để người dùng đi tiếp. Bỏ chú thích lặp lại, số liệu minh họa không có nguồn và thao tác chỉ xuất hiện trong ảnh mẫu.
- Dùng chung header, footer, thẻ sản phẩm và các thành phần đã có. Dũng và Định thống nhất đường dẫn từ trang chủ sang catalog và chi tiết, cùng các thuộc tính thẻ sản phẩm dùng ở cả hai phần.
- Tiêu chí bàn giao gồm giao diện desktop/mobile, điều hướng và thao tác có thể kiểm tra, trạng thái trống/lỗi phù hợp. Dùng dữ liệu mẫu local nếu API chưa có và ghi rõ chỗ chờ tích hợp trong PR.

[Design System](../../design/design-system.md) · [Yêu cầu chức năng](../../requirements/functional-requirements.md)
