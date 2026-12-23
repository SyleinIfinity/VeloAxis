# 01 · Nguyễn Lương Bin — Tài khoản và đơn hàng

[Nhiệm vụ 01](../mission/01-nguyen-luong-bin.md) · Nhánh `feature/account-orders`, dựa trên `feature/checkout-payment-result` tại `60d7366` đã gồm `dev` tại `76ba55f`.

## Đã làm

- `AccountLayout` dùng chung menu hồ sơ, đơn hàng và đăng xuất. Giữ form, avatar, xác minh email và lối quay lại checkout của [Dũng](02-huynh-minh-dung-rp.md).
- `/account/orders` hiển thị đơn của tài khoản hiện tại, mới nhất trước, 5 đơn mỗi trang. Tách trạng thái đơn và thanh toán, có tải, trống, lỗi và thử lại. Trang chi tiết hiển thị thông tin nhận hàng, các dòng SKU, đơn giá, thành tiền, phí giao hàng, tổng tiền và các mốc lịch sử đã lưu.
- Dùng chung kho đơn local, `startCheckout` và trang kết quả của [Dương](01-tran-nguyen-thanh-duong-rp.md). Tiếp tục đúng đơn khi còn hạn và được phép. Đến hạn thì đọc lại trạng thái. Hủy qua hộp thoại xác nhận, chặn gửi lặp và đồng bộ danh sách với chi tiết. Yêu cầu đang đối soát giữ nguyên lịch sử, khóa hủy và thanh toán lại.

## Chạy và xem

Từ gốc repo, chạy `npm --prefix frontend ci` nếu chưa cài gói, rồi `npm --prefix frontend run dev`. Mở <http://127.0.0.1:5173/account/orders> và đăng nhập bằng tài khoản mẫu hiển thị trên form. Vite dev mặc định bật cả catalog và tài khoản mẫu.

- `demo` có 10 đơn mẫu. Thử thanh toán tiếp hoặc hủy với `VA-SAMPLE01`, thử lại sau thất bại với `02` và gửi yêu cầu hủy đang chờ xử lý với `03`. Đơn `04` cần đối soát. Các đơn `05`–`10` lần lượt đã xác nhận, đang chuẩn bị, đang giao, hoàn thành, đã hủy và hết hạn.
- Đặt thử từ catalog, chọn **Rời trang** ở bước thanh toán mô phỏng rồi mở **Chi tiết đơn**. Đăng xuất và chọn Google để kiểm tra tài khoản khác. Hồ sơ mẫu giữ trong bộ nhớ, kho đơn mẫu giữ trong tab. Chỉ dùng dữ liệu giả.

## Kiểm tra

- `npm --prefix frontend run lint` và `npm --prefix frontend run build` (gồm TypeScript) đạt. Bản production mặc định yêu cầu đăng nhập khi mở đơn, không nạp đơn mẫu và không mở thanh toán mô phỏng.
- Playwright local đạt **75/75** trên Edge Chromium, gồm 13 ca mới. Đã thử 7 trạng thái đơn, phân trang, tải lỗi và thử lại, thời hạn, tiếp tục thanh toán trên cùng đơn, hủy lặp, hủy chờ đối soát, thanh toán hoàn tất khi đang xác nhận hủy, thay đổi hồ sơ/giá và truy cập sai tài khoản. Ca xác minh email từ checkout chọn tiêu đề cấp 1 để phân biệt với chân trang.
- Chạy lại bằng `npm --prefix tests/e2e ci` và `npm --prefix tests/e2e test -- --config playwright.catalog.config.ts --workers=3` khi cổng 5173 trống. Dùng Chromium của Playwright hoặc đặt `E2E_CHROMIUM_EXECUTABLE` trỏ tới trình duyệt Chromium có sẵn. Kiểm tra bố cục 320, 390, 768 và 1440 px. Ảnh desktop/mobile để ngoài repo cho PR.

## Phối hợp tiếp

- Dũng và Dương giữ chung menu, đường dẫn quay lại sau đăng nhập, kho đơn và luồng thanh toán. Khi review cần tính đến nhánh checkout làm nền.
- Khi có [API đơn hàng](../../architecture/api-design.md#4-checkoutorderpayment), thay nguồn local bằng client sinh từ OpenAPI, nối phân trang server và thống nhất cách trả trạng thái yêu cầu hủy HTTP 202 khi đọc lại đơn. `cancel_pending` chỉ là cờ của bản mẫu.
- Phạm vi kiểm tra là UI local cho FR-O02/O04, FR-P01/P03 và các tình huống AT-12/16/23/27. Chưa kiểm chứng phiên, phân quyền Backend, Stripe, đối soát và giải phóng tồn thực tế.
