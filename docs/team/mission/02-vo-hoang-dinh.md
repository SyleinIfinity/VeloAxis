# 02 · Võ Hoàng Định — Catalog và chi tiết sản phẩm

**Đọc trước** · [Báo cáo 01 của Võ Hoàng Định](../report/01-vo-hoang-dinh-rp.md) để rà lại dữ liệu mẫu, các ca kiểm thử và phần Mua ngay còn chờ tích hợp. Đối chiếu [nhiệm vụ 02 của Dũng](02-huynh-minh-dung.md) khi sửa thẻ dùng chung.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/02-vo-hoang-dinh-rp.md`

| Khu vực | Cần sửa |
|---|---|
| Ảnh và dữ liệu mẫu | Thay SVG lặp bằng ảnh riêng đúng dòng xe, phụ kiện và màu SKU. Sửa R1 Đen/M đang hiện xe cam. Phân biệt các mẫu bằng thông số và mô tả phù hợp. |
| `ProductCard` dùng chung | Đồng nhất ảnh 4:3, làm rõ tên, giá bán, giá gốc, ưu đãi và tồn kho. Thay mô tả lặp bằng đặc điểm nổi bật. Tăng cỡ chữ 9–11 px trên mobile theo [Design System](../../design/design-system.md). |
| [Xe đạp](../../design/mockups/XeDap.png) và phụ kiện | Thu gọn banner, dùng ảnh đúng nhóm hàng, bỏ khẩu hiệu thừa. Gộp điều hướng trùng, chỉ hiện danh mục và bộ lọc phù hợp. Ẩn phân trang khi chỉ có một trang. |
| Bộ lọc | Hiện điều kiện đang áp dụng và cho phép xóa từng điều kiện. Dùng ngăn lọc trên mobile/tablet, bỏ tiêu đề lặp, giữ nút **Xem kết quả** trong tầm nhìn. Sửa nút **Bộ lọc** bị xuống dòng ở 320 px. |
| [Chi tiết](../../design/mockups/ChiTietSanPhamXeDap.png) | Bổ sung ảnh cận cảnh, làm rõ màu/cỡ đang chọn và tổ hợp hết hàng. Đồng bộ ảnh, giá, tồn và nút **Mua ngay** theo SKU. Gọn bảng thông số, bỏ câu chú thích lặp. |

## Nghiệm thu

- Phối hợp [Dũng](02-huynh-minh-dung.md) giữ SKU qua cả ba liên kết trên thẻ. Mở R1 giảm giá phải chọn sẵn Xanh/M, đúng ảnh và giá 20.900.000 ₫. Kiểm tra cả khi thiếu hoặc sai SKU.
- Kiểm tra ở 320, 390, 768 và 1440 px. Đính kèm ảnh desktop và mobile trong PR. Giữ nguyên phạm vi chức năng của [Mission 01](01-vo-hoang-dinh.md).
