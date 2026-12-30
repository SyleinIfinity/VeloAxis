# 04 · Trần Nguyễn Thanh Dương — Giỏ hàng, đặt hàng và theo dõi đơn

[Nhiệm vụ](../mission/04-tran-nguyen-thanh-duong.md) · Nhánh `feature/04-tran-nguyen-thanh-duong-storefront-orders`

## Đã làm

**P0 đúng người nhận.** Địa chỉ mặc định, địa chỉ vừa thêm và địa chỉ chọn tay đều điền trọn tên, số, nơi giao; thẻ có nút **Đổi**, bộ chọn hiện tên và số. Trước khi sửa, đơn gửi tên và số của người đặt; sau khi sửa, địa chỉ còn nguyên gửi `address_id`, đã sửa tay thì gửi `recipient` và `shipping_address`. Bản ghi bị xóa thì chặn đặt.

**P0 chặn gửi tổng cũ.** Trước khi sửa, sau `409 PRICE_CHANGED` nút đặt mở lại khi báo giá mới chưa về. Nay khóa cả nút và Enter, hiện giá cũ, giá mới, phần chênh và chờ xác nhận. Ca ép 1.450.000 ₫ lên 1.590.000 ₫: chỉ có 1 yêu cầu tạo đơn trong lúc chờ, yêu cầu thứ 2 sau xác nhận gửi `expected_total=1590000`.

**Giỏ theo tài khoản.** Khách đăng nhập dùng giỏ máy chủ. Giỏ vãng lai được gộp một lần; dòng bị từ chối và lần gộp mất phản hồi được giữ riêng theo tài khoản. Đặt từ giỏ gửi `cart_version`, Mua ngay không gửi. Có xử lý xung đột phiên bản và đổi lựa chọn.

**Báo giá và voucher.** Đọc đủ các trang ví bằng `fetchWallet`; ví lỗi có **Thử lại** hoặc tiếp tục không dùng mã; bản nháp giữ mã và phương thức; khóa đặt khi thiếu hàng; lỗi 422 của người nhận hiện tại đúng ô.

**Đơn đã tạo.** Đường về có `order_id` hợp lệ mở đúng trang kết quả, thiếu mã thì ở lại danh sách. Đủ 8 bộ lọc trạng thái; dòng giảm giá ở kết quả và chi tiết; lịch sử dùng chung có mốc hiện tại; mã đơn sao chép được; mỗi thẻ một hành động chính; Mua lại không cho chọn SKU hết hàng.

**Bố cục giỏ.** Giá nằm cạnh thông tin, nút xóa tách khỏi tăng giảm, giỏ trống ưu tiên quay lại mua sắm.

## Chạy và xem

Từ gốc repo, sau khi cài phụ thuộc:

```bash
npm --prefix tests/e2e test -- --config=playwright.split.config.ts
npm --prefix tests/e2e test -- --config=playwright.config.ts
```

Cấu hình thứ hai gọi `make`. Máy không có `make` thì chạy Storefront với `VITE_ACCOUNT_MODE=local VITE_CATALOG_MODE=fixture` rồi đặt `E2E_BASE_URL` tới địa chỉ đó.

## Kiểm tra

- Cấu hình split (chế độ API, **API giả lập trong trình duyệt**): 47/47. Test mới: `checkout-orders-04`, `cart-04`, `quote-voucher-04`, `checkout-result-04`.
- Cấu hình fixture: 100/101. Ca `bootstrap.spec.ts` cần backend chạy thật nên không đạt trên máy này. Có thêm `checkout-result.spec.ts`, mở rộng `cart.spec.ts` và `account-orders.spec.ts`.
- Sửa test cũ theo yêu cầu mới: nút **Đổi**, 8 bộ lọc trạng thái.
- `npm run lint`, `typecheck`, `build` cho cả hai ứng dụng đạt. Không tràn ngang ở 320, 390, 500, 768, 1440 px (Chromium giả lập).
- **Chưa kiểm:** backend FastAPI thật, Stripe Test, webhook, thiết bị thật, `make check`, `make test-web-split`.

## Phối hợp tiếp

- **Mạnh:** có sửa `layouts/StorefrontLayout.tsx` (gắn `CartSync`) và `shop.css` (bố cục giỏ). `AddressForm` giữ nguyên giao diện.
- **Khánh:** URL trả về trong báo cáo triển khai cũ dùng `session_id` và `payment=cancel`, không có mã đơn; Storefront chỉ đưa khách về danh sách. Cần cấu hình theo mẫu có `{ORDER_ID}` và xác nhận ID được điền.
- **Bin:** `OrderDTO` của khách chưa có trạng thái đang chờ hủy, chi tiết hoàn tiền và tên voucher nên chưa hiển thị. Phần còn lại từ báo cáo 03: phiên đã thu hồi vẫn hoàn tất được yêu cầu ghi giỏ và tạo đơn đang chạy.
