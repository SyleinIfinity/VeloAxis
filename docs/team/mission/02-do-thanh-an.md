# 02 · Đỗ Thành An — Admin: Gộp Danh mục & Thương hiệu (2 tab) và Dọn Sidebar

**Deadline** · Hoàn thành trọn cụm Admin (`02` → `03` → `04`) trước **22:00 ngày 25/12/2026**.

**Nhánh làm việc** · Tạo từ `dev`: `feature/02-do-thanh-an-admin-taxonomy` *(làm xong nhiệm vụ 02 rồi tiếp nối sang [03](03-do-thanh-an.md) và [04](04-do-thanh-an.md))*.

**Mục tiêu** · Tinh gọn thanh điều hướng Admin bằng cách gộp **Danh mục** và **Thương hiệu** vào **1 trang duy nhất chia 2 tab**, giữ gọn giao diện và loại bỏ hiển thị mã kỹ thuật thừa.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/02-do-thanh-an-rp.md`

## Đọc trước

- [Đỗ Thành An · 01](../report/01-do-thanh-an-rp.md) — cấu trúc `AdminLayout`, `AdminRoutes`, `AdminPages`, `AdminStore` hiện có.
- [Admin Design](../../design/admin-design.md) — nguyên tắc bố cục và hiển thị quản trị.

## Công việc

1. **Gộp mục Sidebar trong `AdminLayout.tsx`:**
   - Gộp 2 mục *Danh mục* và *Thương hiệu* thành **1 mục duy nhất**: **Danh mục & Thương hiệu** (route `/admin/catalog`).
   - Thanh điều hướng còn gọn 5 mục: *Tổng quan*, *Danh mục & Thương hiệu*, *Sản phẩm*, *Đơn hàng*, *Trợ lý AI*.
   - Giữ redirect tương thích: `/admin/categories` → `/admin/catalog?tab=categories` và `/admin/brands` → `/admin/catalog?tab=brands`.
2. **Trang 2 tab (`Danh mục` | `Thương hiệu`):**
   - Dùng tab chuẩn có đồng bộ URL (`?tab=categories` / `?tab=brands`) để reload không mất tab đang mở.
   - **Tab Danh mục:** giữ tìm kiếm, lọc theo loại (Xe đạp / Phụ kiện), phân cấp danh mục cha–con, thêm/sửa và ẩn/hiện (chặn vòng lặp cha–con).
   - **Tab Thương hiệu:** giữ tìm kiếm, thêm/sửa và xác nhận ẩn/hiện.
3. **Chuẩn hóa thông tin hiển thị:**
   - Không hiển thị các mã ID nội bộ / `slug` thô thành cột chính gây rối mắt; chỉ hiện tên, loại, danh mục cha, số sản phẩm, trạng thái và thao tác.
   - `slug` tự sinh từ tên khi tạo mới, chỉ để ở mục tùy chọn nếu cần chỉnh.

## Nghiệm thu

- Kiểm tra chuyển qua lại 2 tab, reload giữ đúng tab, mở `/admin/categories` và `/admin/brands` chuyển hướng đúng.
- Kiểm tra thêm/sửa/ẩn hiện cả Danh mục và Thương hiệu, bố cục gọn ở `390px` và `1440px`, không tràn ngang.
- Chạy `npm --prefix frontend run lint` và `npm --prefix frontend run build` đạt; nộp báo cáo `docs/team/report/02-do-thanh-an-rp.md` và mở PR vào `dev`.
