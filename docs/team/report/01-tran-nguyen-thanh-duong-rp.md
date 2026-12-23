# 01 · Trần Nguyễn Thanh Dương — Đặt hàng và kết quả thanh toán

[Nhiệm vụ](../mission/01-tran-nguyen-thanh-duong.md) · Nhánh `feature/checkout-payment-result`, đã gộp `dev` tại `76ba55f` (có PR #9)

## Đã làm

Toàn bộ chạy bằng dữ liệu mẫu local. Chưa nối API hoặc Stripe.

- **Mua ngay → checkout:** giữ đúng SKU và số lượng qua đăng nhập và xác minh email. Thiếu hoặc sai lựa chọn thì hướng dẫn quay lại catalog.
- **`/checkout`:** form nhận hàng có lỗi cạnh trường, email đã xác minh, tóm tắt đơn và tổng tiền (phí giao hàng demo 0). Giá đổi phải xác nhận lại; hết hàng hoặc ngừng bán thì chặn đặt.
- **Chống đơn trùng:** khóa nút khi đang gửi; mỗi nội dung đơn giữ một `Idempotency-Key`, và form được khôi phục khi bấm Back. Nếu key trỏ tới đơn đã kết thúc thì báo cho khách và chỉ tạo đơn mới khi họ bấm **Đặt đơn mới**. Chuyển hướng lỗi thì mở lại đúng đơn đã tạo, form bị khóa. Đổi nội dung đơn (ví dụ địa chỉ) sẽ tạo đơn khác, đơn chờ trước đó vẫn còn.
- **Thanh toán giả lập** `/checkout/mock-payment/:id` thay cho Stripe, không thu thông tin thẻ.
- **`/checkout/result/:id`:** đang xác nhận, thành công, thất bại, đã hủy, hết hạn, cần đối soát. Tự kiểm tra lại tối đa 5 lần, sau đó kiểm tra thủ công.
- **`features/orders`:** kiểu dữ liệu và `OrderRepository` theo API Design §4, bản local. `seedSampleOrders(ownerId)` nạp 10 đơn mẫu (đủ bảy trạng thái đơn; thanh toán trừ `CREATING`) vào kho, không tự nạp.
- **Sửa file của phần khác:** `ProductDetailPage` (bỏ hộp thoại, chuyển sang checkout), `LoginPage`, `RegisterPage`, `AccountPage`, `LocalAccount` (quay lại checkout, thêm `id` hồ sơ mẫu), `App`, `product-detail.spec.ts`, `playwright.catalog.config.ts`. Khi gộp PR #9, giữ giao diện và hành vi của `dev`; đăng ký qua mạng xã hội vẫn về trang tài khoản và có thêm nút **Quay lại thanh toán**.

## Chạy và xem

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

- Mở `/products/veloaxis-r1`, chọn **Xanh**, số lượng 2, bấm **Mua ngay**, đăng nhập `demo` / `VeloAxis123!`.
- Trang thanh toán giả có nút chọn từng kết quả.
- Thử lỗi: `/checkout?variant_id=r1-green-m&quantity=2&mock=price_changed` (hoặc `out_of_stock`, `unavailable`, `redirect_error`), rồi đăng nhập. `price_changed` và `redirect_error` chỉ báo lỗi một lần trong mỗi tab; sau `price_changed`, giá mẫu cao hơn 500.000 ₫ đến hết tab.

## Kiểm tra

- `npm --prefix frontend run lint` và `npm --prefix frontend run build` (gồm typecheck) đạt.
- Playwright local **62/62 đạt** (`npm --prefix tests/e2e test -- --config playwright.catalog.config.ts`), gồm đăng ký và đăng nhập Google/Facebook từ checkout.
- Kiểm tra bản build production: checkout và trang kết quả báo chưa kết nối, trang thanh toán giả không tồn tại.
- Xem giao diện ở 390 px và 1440 px: không tràn ngang, không có lỗi JavaScript.
- Chưa chạy E2E với backend, Stripe hoặc email thật. Fixture không chứng minh AT-11 đến AT-17 đã đạt.

## Phối hợp tiếp

- **Nguyễn Lương Bin:** làm `/account/orders/:id` (link "Chi tiết đơn" hiện ra trang 404) và thêm `cancel` vào `OrderRepository`. Để có dữ liệu, gọi `await seedSampleOrders(profile.id)` trong chế độ mẫu; tiếp tục thanh toán bằng `startCheckout(orderId)`.
- **Định:** PR #10 còn mở và cũng sửa `ProductDetailPage`; cần giữ điều hướng Mua ngay sang checkout khi gộp. CSS `.handoff-dialog` không còn được dùng.
- **Tích hợp API:** thay `getOrderRepository` bằng generated client khi có OpenAPI. Đơn cũ trả về từ cùng key hiện được mở lại; backend cần giữ đúng quy tắc idempotency.
- **Hạn chế bản mẫu:** tải lại trang làm mất phiên đăng nhập; đơn vẫn còn trong tab, đăng nhập lại đúng phương thức sẽ thấy.
