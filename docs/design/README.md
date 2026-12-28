# VeloAxis — UI/UX Design

**Phiên bản:** 0.3 — Thiết kế đích, xem [quyền theo vai trò](../requirements/roles-and-vouchers.md).

## 1. Phạm vi

[Storefront và Backoffice](../architecture/frontend-architecture.md) dùng chung nhận diện thương hiệu. Mỗi ứng dụng có router và bố cục riêng. Backoffice phục vụ Staff và Admin.

| Tài liệu | Nội dung |
|---|---|
| [design-system.md](design-system.md) | Nhận diện, design tokens, component, responsive |
| [storefront-design.md](storefront-design.md) | Trang công khai, tài khoản, checkout, User Chatbot |
| [admin-design.md](admin-design.md) | Admin và Staff, danh sách và chi tiết, nhân sự, voucher, đơn hàng, Dashboard và trợ lý AI |

## 2. Danh mục mockup

| Mockup | Màn hình |
|---|---|
| [TrangChu.png](mockups/TrangChu.png) | Trang chủ |
| [XeDap.png](mockups/XeDap.png) | Danh sách xe đạp |
| [ChiTietSanPhamXeDap.png](mockups/ChiTietSanPhamXeDap.png) | Chi tiết xe đạp |
| [DangNhap.png](mockups/DangNhap.png) | Đăng nhập |

Bốn ảnh trên dành cho Storefront. Với Admin, dùng [đặc tả màn hình](admin-design.md) và [quy chuẩn bố cục](design-system.md#3-layout) để triển khai khi chưa có mockup riêng.

## 3. Quy ước triển khai

- Mockup là tham chiếu bố cục, không phải nguồn yêu cầu hay dữ liệu thật.
- Ưu tiên P0; không tự bổ sung đánh giá hoặc hoàn tiền từ hình mẫu.
- Bản local dùng dữ liệu mẫu nhất quán để thử thao tác. Khi tích hợp, lấy giá, tồn, số liệu, trạng thái và quyền từ hệ thống theo requirements. Ghi rõ phần mô phỏng trong báo cáo.
- Khi có xung đột: [requirements](../requirements/project-scope.md) → [architecture](../architecture/frontend-architecture.md) → tài liệu design → mockup. Thay đổi nghiệp vụ phải được duyệt riêng.
