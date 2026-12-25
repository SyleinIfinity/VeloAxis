# 03 · Đỗ Thành An — Admin: Redesign Quản lý Sản phẩm (Master-Detail & Thêm mới 2 nhánh)

[Nhiệm vụ](../mission/03-do-thanh-an.md) · `feature/03-do-thanh-an-admin-products-ux`

## Đã làm

- Bố cục Master–Detail: sidebar danh sách sản phẩm có ảnh, tên, khoảng giá VND, số SKU, tồn khả dụng, trạng thái và tìm kiếm/bộ lọc. Cột phải xem chi tiết, chọn ảnh gallery, đọc thông số, giá và tồn theo SKU; có chế độ sửa tại chỗ.
- Thêm mới tách Xe đạp và Phụ kiện; form theo nhóm thông số phù hợp, không yêu cầu chọn lại loại; có lưu nháp, xuất bản, lưu thay đổi và hủy. Slug tự sinh khi tạo và chỉ chỉnh trong Tùy chọn đường dẫn. Giữ slug hiện có khi đổi tên sản phẩm.
- Giữ nghiệp vụ ảnh bìa/gallery, thay ảnh lỗi không ghi đè ảnh cũ, gán ảnh SKU, kiểm tra trùng SKU/cấu hình, giá nguyên VND, lịch giảm giờ Việt Nam, điều chỉnh tồn có lý do và không giảm dưới tồn đang giữ. Hỗ trợ ẩn, ngừng bán và xuất bản sau xác nhận/kiểm tra dữ liệu. SKU có tồn đang giữ không được xóa trong biểu mẫu.
- Link từ cảnh báo tồn kho mở đúng SKU trong chi tiết; CSS cho chế độ danh sách/chi tiết trên màn hình hẹp; tách component AdminMasterDetail để Task 04 có thể dùng lại.
- Cập nhật `docs/design/admin-design.md`. Giữ nguyên AdminStore/fixture và sessionStorage preview của Task 01–02; logic giá/tồn dùng chung, không thay backend, API, DB, dependencies hay dữ liệu thật.

## Chạy và xem

- Tại root dự án: `npm --prefix frontend run dev`, đăng nhập theo luồng admin hiện có.
- `/admin/products`: chọn sản phẩm hoặc lọc danh sách, xem giá/tồn. `/admin/products/new?kind=BIKE` hoặc `/admin/products/new?kind=ACCESSORY`: biểu mẫu thêm mới. `/admin/products/:id?edit=1`: chỉnh sửa.
- Dữ liệu cập nhật chỉ là dữ liệu mẫu trong phiên hiện tại, không ghi PostgreSQL hoặc GCS.

## Kiểm tra

- ESLint: PASS.
- TypeScript typecheck: PASS.
- Vite production build: PASS (2.51s).
- Unit test: 18/18 PASS, gồm 7 test Task 02
  và 11 test Task 03.
- Chưa kiểm thử giao diện và responsive thực tế.
- Chưa kiểm thử tích hợp backend/database.

## Phối hợp tiếp

- Chạy lại build trên máy Windows, sau đó kiểm tra các luồng nghiệm thu UI khi môi trường sẵn sàng. Cần mở PR vào `dev` sau khi kiểm tra và cập nhật kết quả thật.
- Task 04 có thể dùng `frontend/src/features/admin/components/AdminMasterDetail.tsx` và CSS master–detail chung; trang Đơn hàng chưa thay đổi.
- Admin vẫn dùng preview, không tự coi thao tác client là nghiệp vụ thật; tích hợp API/DB cần phối hợp với người phụ trách theo contract.
