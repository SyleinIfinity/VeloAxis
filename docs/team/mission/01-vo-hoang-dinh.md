# Võ Hoàng Định — Catalog và chi tiết sản phẩm

**Đọc trước** · Nhiệm vụ đầu tiên về catalog. Đối chiếu [đặc tả Storefront](../../design/storefront-design.md) về bộ lọc và lựa chọn SKU.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/01-vo-hoang-dinh-rp.md`

## Nhiệm vụ frontend

| Trang | Nội dung cần làm | Tham chiếu |
|---|---|---|
| Xe đạp | Dùng `/products` với bộ lọc danh mục xe. Có tìm kiếm, sắp xếp, phân trang và bộ lọc theo đặc tả. Thẻ sản phẩm hiển thị ảnh, tên, giá, giảm giá và tình trạng còn/hết khi có dữ liệu. | [Mockup danh sách xe đạp](../../design/mockups/XeDap.png) |
| Chi tiết sản phẩm `/products/:slug` | Dùng chung cho xe và phụ kiện. Hiển thị gallery, tên, giá, thông số, biến thể/SKU, số lượng và trạng thái còn/hết. Chọn SKU cập nhật giá, ảnh và tình trạng. Nút **Mua ngay** chỉ dùng được với lựa chọn hợp lệ. | [Mockup chi tiết xe đạp](../../design/mockups/ChiTietSanPhamXeDap.png) |
| Phụ kiện | Dùng lại màn `/products` với bộ lọc danh mục phụ kiện. Chỉ hiện bộ lọc và thuộc tính có ý nghĩa với phụ kiện, chẳng hạn kích cỡ mũ khi dữ liệu có hỗ trợ. | [Bố cục catalog](../../design/mockups/XeDap.png) · [Đặc tả Catalog](../../design/storefront-design.md#3-catalog-và-lựa-chọn-sản-phẩm) |

## Yêu cầu bàn giao


- Mỗi nút, liên kết và nhãn phải phục vụ một thao tác hoặc thông tin trong phạm vi đã chốt. Giữ nhãn trường, trạng thái và thông báo lỗi cần thiết để người dùng đi tiếp. Bỏ chú thích lặp lại, số liệu minh họa không có nguồn và thao tác chỉ xuất hiện trong ảnh mẫu.
- Dùng chung header, footer, thẻ sản phẩm và các thành phần đã có. Dũng và Định thống nhất đường dẫn từ trang chủ sang catalog và chi tiết, cùng các thuộc tính thẻ sản phẩm dùng ở cả hai phần.
- Tiêu chí bàn giao gồm giao diện desktop/mobile, điều hướng và thao tác có thể kiểm tra, trạng thái trống/lỗi phù hợp. Dùng dữ liệu mẫu local nếu API chưa có và ghi rõ chỗ chờ tích hợp trong PR.

[Design System](../../design/design-system.md) · [Yêu cầu chức năng](../../requirements/functional-requirements.md)
