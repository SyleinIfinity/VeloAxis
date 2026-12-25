# 03 · Đỗ Thành An — Admin: Redesign Quản lý Sản phẩm (Master-Detail & Thêm mới 2 nhánh)

**Deadline** · Hoàn thành trọn cụm Admin (`02` → `03` → `04`) trước **22:00 ngày 25/12/2026**.

**Nhánh làm việc** · Tạo từ nhánh nhiệm vụ 02 (hoặc `dev` sau khi 02 merge): `feature/03-do-thanh-an-admin-products-ux`

**Mục tiêu** · Loại bỏ bố cục bảng (table) thuần và kiểu form nhập liệu rời rạc/sơ sài ở trang Quản lý Sản phẩm; chuyển sang bố cục **Master-Detail 2 cột** trực quan, nút **Thêm mới** tách 2 nhánh (Xe đạp / Phụ kiện) và chuẩn hóa thông tin hiển thị.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/03-do-thanh-an-rp.md`

## Đọc trước

- [Đỗ Thành An · 01](../report/01-do-thanh-an-rp.md) và [nhiệm vụ 02](02-do-thanh-an.md) (`02-do-thanh-an-rp.md` sau khi hoàn thành).
- [Admin Design](../../design/admin-design.md) — quy tắc hiển thị thông số theo loại sản phẩm, giá, biến thể SKU và tồn kho.

## 1. Bố cục Master-Detail 2 cột (thay table thuần)

- **Cột trái (Danh sách thu gọn dạng sidebar — ~320–360px trên desktop):**
  - Thanh tìm kiếm + lọc nhanh gọn (Tất cả / Xe đạp / Phụ kiện / Trạng thái).
  - Mỗi mục sản phẩm là 1 thẻ gọn gồm: ảnh thumbnail vuông/4:3, tên sản phẩm, khoảng giá VND, tổng tồn khả dụng và chấm/badge trạng thái (*Đang bán*, *Bản nháp*, *Đang ẩn*).
  - Bấm chọn sản phẩm nào thì highlight ngay và mở chi tiết ở vùng bên phải (không phải nhảy trang qua lại); trên mobile tự chuyển sang chế độ danh sách ↔ chi tiết gọn gàng.
- **Vùng bên phải (Xem chi tiết trực quan & Cập nhật tại chỗ):**
  - **Mặc định mở ở chế độ Xem chi tiết đẹp (không phơi ngay 1 form input khô khan):**
    - Phần đầu: ảnh bìa lớn + dải thumbnail gallery, tên sản phẩm, danh mục, thương hiệu, trạng thái, khoảng giá, tổng tồn và nút **Chỉnh sửa** / **Xuất bản** / **Ẩn**.
    - Khối **Thông số kỹ thuật**: trình bày dạng bảng/thẻ đọc rõ ràng (nhãn – giá trị) theo đúng nhóm Xe đạp hoặc Phụ kiện.
    - Khối **Biến thể, Giá & Tồn kho**: hiện danh sách màu/cỡ, giá niêm yết, giá khuyến mãi, tồn thực/đang giữ/khả dụng kèm thao tác cập nhật giá & điều chỉnh tồn nhanh ngay tại chỗ.
  - Khi bấm **Chỉnh sửa**: chuyển sang form cập nhật gọn gàng ngay trong vùng phải (hoặc drawer/panel), có nút **Lưu thay đổi** và **Hủy** quay lại chế độ xem.

## 2. Nút "Thêm mới" tách 2 nhánh rõ ràng

- Đổi nút *"Thêm sản phẩm"* thành nút gọn **"Thêm mới"** có menu chọn 2 nhánh:
  1. **Thêm xe đạp** — mở biểu mẫu/cấu hình thông số riêng cho **Xe đạp** (dòng xe, chất liệu khung, phuộc, phanh, bộ truyền động, cỡ bánh, lốp, trọng lượng, kích thước khung...).
  2. **Thêm phụ kiện** — mở biểu mẫu/cấu hình thông số riêng cho **Phụ kiện** (loại phụ kiện, chất liệu, chuẩn gắn, kích thước/trọng lượng, thông số đặc thù như chu vi đầu / lumen / dung tích...).
- Không bắt người quản trị chọn lại "Loại sản phẩm" sau khi đã chọn đúng nhánh từ nút **Thêm mới**.

## 3. Chuẩn hóa thông tin hiển thị (bỏ cảm giác form thô)

- **Không hiển thị mã kỹ thuật thô** (`id`, `slug`) lên danh sách hay phần đầu chi tiết; `slug` tự sinh từ tên sản phẩm (chỉ cho chỉnh khi mở mục *Tùy chọn đường dẫn* nếu cần).
- Bỏ bố cục stepper 5 tab rời rạc kiểu form nhập liệu thô như bản cũ (`/admin/products/new`); gom thành các khối thông tin liền mạch, phân cấp thị giác rõ ràng (tiêu đề nhóm, khoảng thở, thẻ tóm tắt giá/tồn/ảnh trực quan).
- Giữ đầy đủ nghiệp vụ đã làm ở Task 01: ảnh bìa + nhiều ảnh gallery, SKU/giá/lịch giảm giá, tăng/giảm tồn kho không thấp hơn lượng đang giữ, lưu nháp/xuất bản.

## Nghiệm thu

- Thử chọn liên tiếp nhiều sản phẩm ở cột trái → vùng phải cập nhật tức thì; thử chuyển Xem ↔ Sửa, sửa giá/tồn, thêm ảnh.
- Thử nút **Thêm mới → Thêm xe đạp** và **Thêm mới → Thêm phụ kiện**: đúng bộ thông số từng loại, không hiện mã/slug thừa.
- Kiểm tra responsive `390px`, `768px`, `1440px`, không tràn ngang, không lỗi console.
- Chạy `npm --prefix frontend run lint` và `npm --prefix frontend run build` đạt; nộp báo cáo `docs/team/report/03-do-thanh-an-rp.md` và mở PR vào `dev`.
