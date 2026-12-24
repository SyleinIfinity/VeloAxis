# 04 · Đỗ Thành An — Admin: Redesign Quản lý Đơn hàng (Master-Detail đồng bộ Sản phẩm)

**Deadline** · Hoàn thành trọn cụm Admin (`02` → `03` → `04`) trước **22:00 ngày 25/12/2026**.

**Nhánh làm việc** · Tạo từ nhánh nhiệm vụ 03 (hoặc `dev` sau khi 03 merge): `feature/04-do-thanh-an-admin-orders-ux`

**Mục tiêu** · Thiết kế lại trang Quản lý Đơn hàng (`/admin/orders`) theo **đúng phong cách Master-Detail 2 cột** đồng nhất với trang Sản phẩm ([nhiệm vụ 03](03-do-thanh-an.md)), loại bỏ bảng table thuần và chuẩn hóa toàn bộ thông tin hiển thị + thao tác xử lý đơn ngay tại chỗ.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/04-do-thanh-an-rp.md`

## Đọc trước

- [Đỗ Thành An · 01](../report/01-do-thanh-an-rp.md) và [nhiệm vụ 03](03-do-thanh-an.md) (`03-do-thanh-an-rp.md` sau khi hoàn thành) — tái sử dụng chung component/CSS khung Master-Detail 2 cột, danh sách sidebar thu gọn và thẻ chi tiết bên phải.
- [Nguyễn Lương Bin · 01](../report/01-nguyen-luong-bin-rp.md) & [Trần Nguyễn Thanh Dương · 02](../report/02-tran-nguyen-thanh-duong-rp.md) — đồng bộ tên trạng thái đơn và 2 phương thức thanh toán (**Stripe** / **COD**).

## 1. Bố cục Master-Detail 2 cột (giống Sản phẩm)

- **Cột trái (Danh sách đơn thu gọn dạng sidebar — ~320–360px trên desktop):**
  - Ô tìm kiếm theo mã đơn / tên hoặc SĐT khách + thanh lọc nhanh theo trạng thái (*Tất cả*, *Chờ thanh toán*, *Cần xử lý*, *Đang giao*, *Hoàn tất*, *Đã hủy*).
  - Mỗi dòng đơn gọn gồm: **Mã đơn** (`VA-...`), thời gian đặt (`Asia/Ho_Chi_Minh`), tên khách hàng, tổng tiền VND, phương thức (**Stripe** / **COD**) và badge trạng thái đơn + thanh toán (đánh dấu nổi bật đơn cần đối soát / chờ xử lý).
  - Bấm chọn đơn nào mở chi tiết ngay ở vùng bên phải, giữ đồng bộ URL (`/admin/orders` hoặc `/admin/orders/:id`) để reload giữ đúng đơn đang chọn.
- **Vùng bên phải (Chi tiết đơn & Xử lý trực tiếp):**
  - **Header đơn gọn:** Mã đơn, trạng thái đơn, trạng thái thanh toán, phương thức (Stripe/COD) và **thanh nút hành động chính** theo đúng trạng thái hiện tại (*Xác nhận*, *Chuẩn bị hàng*, *Bắt đầu giao*, *Xác nhận giao & thu COD*, *Hủy đơn* có hộp thoại xác nhận + lý do).
  - **Danh sách sản phẩm trong đơn:** hiển thị thẻ sản phẩm kèm ảnh, tên, biến thể màu/cỡ, đơn giá snapshot, số lượng, thành tiền và tổng thanh toán.
  - **Thông tin người nhận & giao hàng:** tên, SĐT, email, địa chỉ giao hàng đầy đủ.
  - **Tiến trình & Thanh toán / Email:** timeline lịch sử trạng thái (mốc mới nhất ở trên, ghi rõ người thực hiện & lý do), thông tin các lần thanh toán / đối soát và nhật ký email gọn gàng.

## 2. Chuẩn hóa hiển thị

- **Không phơi mã UUID nội bộ** hay thông số kỹ thuật thô lên giao diện chính (chỉ dùng mã đơn đọc được `VA-...`).
- Tách bạch rõ phần đọc thông tin với nút thao tác chuyển trạng thái; giữ nguyên quy tắc nghiệp vụ (không cho chuyển ngược trạng thái, đơn hủy/hết hạn khóa thao tác giao, gửi lại email chỉ tạo log không thay đổi trạng thái thanh toán).
- Đồng bộ hoàn toàn màu sắc, bo góc, typography và responsive (`390px`, `768px`, `1440px`) với trang Sản phẩm ở nhiệm vụ 03.

## Nghiệm thu

- Thử lọc theo từng trạng thái, tìm kiếm, bấm chọn qua lại giữa các đơn ở cột trái → vùng phải cập nhật mượt, reload vẫn giữ đúng đơn.
- Thử luồng chuyển trạng thái từng bước cho cả đơn **Stripe** và **COD**, thử hủy đơn có lý do và kiểm tra timeline cập nhật ngay.
- Chạy `npm --prefix frontend run lint` và `npm --prefix frontend run build` đạt; nộp báo cáo `docs/team/report/04-do-thanh-an-rp.md` và mở PR vào `dev`.
