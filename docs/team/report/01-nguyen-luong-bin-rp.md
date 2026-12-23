# 01 · Nguyễn Lương Bin — Tài khoản và đơn hàng

[Nhiệm vụ 01](../mission/01-nguyen-luong-bin.md) · [PR #12](https://github.com/SyleinIfinity/VeloAxis/pull/12) · Nhánh PR `feature/account-orders`, nhánh sửa `fix/account-orders-pr-12`.

## Đã làm

- `AccountLayout` dùng chung menu hồ sơ, đơn hàng và đăng xuất. Giữ form, avatar, xác minh email và lối quay lại checkout của [Dũng](02-huynh-minh-dung-rp.md).
- `/account/orders` hiển thị đơn của tài khoản hiện tại, mới nhất trước, 5 đơn mỗi trang. Tách trạng thái đơn và thanh toán, có tải, trống, lỗi và thử lại. Trang chi tiết hiển thị thông tin nhận hàng, các dòng SKU, đơn giá, thành tiền, phí giao hàng, tổng tiền và các mốc lịch sử đã lưu.
- Dùng chung kho đơn local, `startCheckout` và trang kết quả của [Dương](01-tran-nguyen-thanh-duong-rp.md). Tiếp tục đúng đơn khi còn hạn và được phép. Đến hạn thì đọc lại trạng thái. Hủy qua hộp thoại xác nhận, chặn gửi lặp và đồng bộ danh sách với chi tiết. Yêu cầu đang đối soát giữ nguyên lịch sử, khóa hủy và thanh toán lại.
- Sửa theo review của PR #12 tại `7ba689a`. Dùng ảnh PNG của catalog cho R1 Xanh/M, mũ và bình nước. Tab đã lưu SVG cũ chỉ cập nhật đường dẫn ảnh, giữ nguyên SKU, giá, số lượng và lịch sử.
- Hai trang chi tiết đơn và kết quả thanh toán dùng chung `Reorder`. Đơn hết hạn có một sản phẩm mở đúng biến thể. Với nhiều sản phẩm, khách chọn từng dòng để về trang sản phẩm, tải lại giá và tồn hiện tại trước khi mua ngay.

## Chạy và xem

Từ gốc repo, chạy `npm --prefix frontend ci` nếu chưa cài gói, rồi `npm --prefix frontend run dev`. Mở <http://127.0.0.1:5173/account/orders> và đăng nhập bằng tài khoản mẫu hiển thị trên form. Vite dev mặc định bật cả catalog và tài khoản mẫu.

- `demo` có 10 đơn mẫu. Thử thanh toán tiếp hoặc hủy với `VA-SAMPLE01`, thử lại sau thất bại với `02` và gửi yêu cầu hủy đang chờ xử lý với `03`. Đơn `04` cần đối soát. Các đơn `05`–`10` lần lượt đã xác nhận, đang chuẩn bị, đang giao, hoàn thành, đã hủy và hết hạn.
- Mở `/account/orders/sample-10` và `/checkout/result/sample-10`. Bấm **Đặt lại** và lần lượt chọn R1 Xanh/M (`r1-green-m`) hoặc Bình nước Flow (`bottle-default`). Đối chiếu ảnh ở trang 2 của danh sách và cả hai ảnh trong chi tiết. Tổng đơn cũ vẫn là 21.080.000 ₫.
- Đặt thử từ catalog, chọn **Rời trang** ở bước thanh toán mô phỏng rồi mở **Chi tiết đơn**. Đăng xuất và chọn Google để kiểm tra tài khoản khác. Hồ sơ mẫu giữ trong bộ nhớ, kho đơn mẫu giữ trong tab. Chỉ dùng dữ liệu giả.

## Kiểm tra

- `npm --prefix frontend run lint` và `npm --prefix frontend run build` (gồm TypeScript) đạt. Bản production mặc định yêu cầu đăng nhập khi mở đơn, không nạp đơn mẫu và không mở thanh toán mô phỏng.
- Sau khi gộp `dev` tại `353b518` vào nhánh sửa (commit `9ead00b`), Playwright local đạt **93/93** trên Edge Chromium, gồm 17 ca trong `account-orders.spec.ts`. Đã thử 7 trạng thái đơn, phân trang, tải lỗi và thử lại, thời hạn, tiếp tục thanh toán, hủy lặp, hủy chờ đối soát và truy cập sai tài khoản.
- Năm ca mới kiểm tra ảnh tải thật ở danh sách và chi tiết của 10 đơn, tab có đường dẫn cũ, chọn từng sản phẩm ở hai trang và thay đổi giá/tồn. Khi giá R1 tăng và SKU hết hàng, trang sản phẩm hiển thị giá mới và khóa Mua ngay. Chi tiết đơn vẫn giữ giá đã đặt. Đã chụp danh sách, chi tiết và hộp chọn sản phẩm ở 390 và 1440 px.
- Chạy lại bằng `npm --prefix tests/e2e ci` và `npm --prefix tests/e2e test -- --config playwright.catalog.config.ts --workers=3` khi cổng 5173 trống. Dùng Chromium của Playwright hoặc đặt `E2E_CHROMIUM_EXECUTABLE` trỏ tới trình duyệt Chromium có sẵn. Kiểm tra bố cục 320, 390, 768 và 1440 px. Ảnh desktop/mobile để ngoài repo cho PR.

## Phối hợp tiếp

- Dùng chung menu và đường dẫn quay lại sau đăng nhập với Dũng, kho đơn và luồng thanh toán với Dương. Khi cập nhật catalog, giữ liên kết `variant_id` và kiểm tra ảnh của đơn cũ.
- Khi có [API đơn hàng](../../architecture/api-design.md#4-checkoutorderpayment), thay nguồn local bằng client sinh từ OpenAPI, nối phân trang server và thống nhất cách trả trạng thái yêu cầu hủy HTTP 202 khi đọc lại đơn. `cancel_pending` chỉ là cờ của bản mẫu.
- Phạm vi kiểm tra là UI local cho FR-O02/O04, FR-P01/P03 và các tình huống AT-12/16/23/27. Chưa kiểm chứng phiên, phân quyền Backend, Stripe, đối soát và giải phóng tồn thực tế.
