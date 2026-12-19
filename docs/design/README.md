# VeloAxis — UI/UX Design

**Phiên bản:** 0.2 — Đề xuất thiết kế, chờ duyệt.

## 1. Phạm vi

VeloAxis sử dụng một ứng dụng React cho Storefront và Admin, chung nhận diện thương hiệu nhưng tách bố cục theo vai trò.

| Tài liệu | Nội dung |
|---|---|
| [design-system.md](design-system.md) | Nhận diện, design tokens, component, responsive |
| [storefront-design.md](storefront-design.md) | Trang công khai, tài khoản, checkout, User Chatbot |
| [admin-design.md](admin-design.md) | Dashboard, catalog, kho, đơn, Admin Chatbot |

## 2. Danh mục mockup

| Mockup | Màn hình |
|---|---|
| [TrangChu.png](mockups/TrangChu.png) | Trang chủ |
| [XeDap.png](mockups/XeDap.png) | Danh sách xe đạp |
| [ChiTietSanPhamXeDap.png](mockups/ChiTietSanPhamXeDap.png) | Chi tiết xe đạp |
| [DangNhap.png](mockups/DangNhap.png) | Đăng nhập |

Chỉ duy trì bốn ảnh trên. Các màn hình còn lại triển khai theo đặc tả và Design System; không yêu cầu mockup riêng.

## 3. Quy ước triển khai

- Mockup là tham chiếu bố cục, không phải nguồn yêu cầu hay dữ liệu thật.
- Ưu tiên P0; không tự bổ sung wishlist, đánh giá, sổ địa chỉ, voucher hoặc hoàn tiền từ hình mẫu.
- Giá, số liệu, trạng thái, nội dung và quyền theo requirements và API; bỏ nội dung minh họa không có dữ liệu.
- Khi có xung đột: [requirements](../requirements/project-scope.md) → [architecture](../architecture/frontend-architecture.md) → tài liệu design → mockup. Thay đổi nghiệp vụ phải được duyệt riêng.