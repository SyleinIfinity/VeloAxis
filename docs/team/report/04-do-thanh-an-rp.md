# 04 · Đỗ Thành An — Admin: Redesign Quản lý Đơn hàng (Master–Detail đồng bộ Sản phẩm)

[Nhiệm vụ](../mission/04-do-thanh-an.md) · `feature/04-do-thanh-an-admin-orders-ux`

## Đã làm

- Dùng lại AdminMasterDetail và CSS Task 03 cho `/admin/orders`. Sidebar có thẻ đơn (mã VA, thời điểm, khách, tổng tiền, phương thức và hai trạng thái), tìm mã/tên/SĐT/email (không phân biệt dấu), lọc nhanh theo trạng thái, bổ sung phương thức/thanh toán/ngày đặt theo giờ Việt Nam. Chọn đơn đồng bộ URL, giữ bộ lọc; reload URL chi tiết mở đúng đơn. Responsive dùng chung breakpoint Task 03.
- Cột phải hiển thị header và thao tác hợp lệ, ảnh/sản phẩm/màu/cỡ/số lượng/giá snapshot, tổng thanh toán, người nhận, địa chỉ/email/điện thoại, timeline mới nhất trước, giao dịch và nhật ký email. Không hiện UUID/slug thô.
- Tách điều kiện và cập nhật đơn mẫu vào model orders dùng chung với AdminStore. Stripe chỉ chuyển xử lý sau khoản thu hợp lệ; không cho Admin tự đánh dấu Stripe đã thu. COD theo checkout hiện có: đơn mới CONFIRMED, tiền PENDING; trước khi chuẩn bị có thể hủy nếu đủ điều kiện, giao đến COMPLETED mới xác nhận thu đủ COD và ghi khoản thu một lần. Không thêm trạng thái hoặc đổi contract.
- Hủy có lý do, kiểm tra lại eligibility và trạng thái tại store, khóa thao tác lặp/lùi/nhảy bước, không hủy đơn đã thu/đã giao; yêu cầu hủy có giao dịch chưa rõ giữ trạng thái đơn và lịch sử, chờ đối soát. Đối soát không tự xác nhận thu. Gửi lại email chỉ tạo log QUEUED mẫu khi lần mới nhất lỗi/chưa rõ, không thay đổi thanh toán hoặc gửi thật.
- Bổ sung ba đơn COD mẫu (VA-COD01–03) chỉ trong Admin, tự thêm các mẫu còn thiếu vào snapshot cũ mà không reset dữ liệu Task 01–03; fixture Stripe cũ giữ nguyên, phương thức thiếu mặc định Stripe. Dashboard/trợ lý dùng cùng điều kiện khoản thu hợp lệ, không tính COD chưa thu.
- Cập nhật thiết kế Admin, giữ API/backend, schema, dependencies, dữ liệu checkout customer và GCS nguyên trạng. Chỉ mô phỏng bằng AdminStore/sessionStorage; không thay đổi đơn, thanh toán, tồn kho hoặc email thật.

## Chạy và xem

- Tại root: `npm --prefix frontend run dev`, đăng nhập theo luồng Admin hiện có.
- `/admin/orders`: chọn đơn, lọc nhanh hoặc lọc thêm, xem và xử lý tại chỗ. `/admin/orders/sample-5`: bắt đầu luồng Stripe đã xác nhận. `/admin/orders/admin-cod-1`: COD từ đã xác nhận đến giao và thu. `/admin/orders/sample-3`: yêu cầu hủy giao dịch đang xử lý, kiểm tra cảnh báo chờ đối soát.
- Trạng thái đơn/ảnh/giá/tổng ở đây là mẫu; không cần kết nối DB để chạy logic kiểm thử.

## Kiểm tra

- Git diff check: PASS.
- ESLint: PASS.
- TypeScript typecheck: PASS.
- Vite production build: PASS (2.46s).
- Unit test: 32/32 PASS, gồm:
  - Task 02: 7/7.
  - Task 03: 11/11.
  - Task 04: 14/14.
- Chưa kiểm thử giao diện và responsive thực tế.
- Chưa kiểm thử tích hợp Backend, Database,
  Stripe và Mailtrap thật.

## Phối hợp tiếp

- Cập nhật kết quả build thực tế trên máy dự án; nghiệm thu UI theo mission khi môi trường sẵn sàng. Mở PR vào dev sau khi Task 02/03 merge (hoặc theo thứ tự PR phụ thuộc của nhóm).
- Tích hợp API đơn hàng, thanh toán, giao/thu COD, tồn kho, email cần phối hợp người phụ trách Backend theo contract hiện hành. Không dùng logic preview thay cho phân quyền, đối soát provider hoặc transaction thực.
