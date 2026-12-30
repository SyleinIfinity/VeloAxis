# 04 · Trần Nguyễn Thanh Dương — Giỏ hàng, đặt hàng và theo dõi đơn

[Nhiệm vụ](../mission/04-tran-nguyen-thanh-duong.md) · Nhánh `feature/04-tran-nguyen-thanh-duong-storefront-orders`

## Đã làm

**P0 đúng người nhận.** Địa chỉ mặc định, địa chỉ vừa thêm và địa chỉ chọn tay đều điền trọn tên, số, nơi giao; thẻ có nút **Đổi**, bộ chọn hiện tên và số. Trước khi sửa, đơn gửi tên và số của người đặt; sau khi sửa, địa chỉ còn nguyên gửi `address_id`, đã sửa tay thì gửi `recipient` và `shipping_address`. Bản ghi bị xóa thì chặn đặt.

**P0 chặn gửi tổng cũ.** Trước khi sửa, sau `409 PRICE_CHANGED` nút đặt mở lại khi báo giá mới chưa về. Nay khóa cả nút và Enter, hiện giá cũ, giá mới, phần chênh và chờ xác nhận. Ca ép 1.450.000 ₫ lên 1.590.000 ₫: chỉ có 1 yêu cầu tạo đơn trong lúc chờ, yêu cầu thứ 2 sau xác nhận gửi `expected_total=1590000`.

**Giỏ theo tài khoản.** Khách đăng nhập dùng giỏ máy chủ. Giỏ vãng lai được gộp một lần; dòng bị từ chối và lần gộp mất phản hồi được giữ riêng theo tài khoản. Đặt từ giỏ gửi `cart_version`, Mua ngay không gửi. Có xử lý xung đột phiên bản và đổi lựa chọn.

**Báo giá và voucher.** Đọc đủ các trang ví bằng `fetchWallet`; ví lỗi có **Thử lại** hoặc tiếp tục không dùng mã; bản nháp giữ mã và phương thức; khóa đặt khi thiếu hàng; lỗi 422 của người nhận hiện tại đúng ô. Địa chỉ đã lưu bị máy chủ bác thì giữ biểu mẫu để đổi địa chỉ.

**Đơn đã tạo.** Đường về có `order_id` hợp lệ mở đúng trang kết quả, thiếu mã thì ở lại danh sách. Đủ 8 bộ lọc trạng thái; dòng giảm giá ở kết quả và chi tiết; lịch sử dùng chung có mốc hiện tại; mã đơn sao chép được; mỗi thẻ một hành động chính; Mua lại không cho chọn SKU hết hàng.

**Bố cục giỏ.** Giá nằm cạnh thông tin, nút xóa tách khỏi tăng giảm, giỏ trống ưu tiên quay lại mua sắm.

## Hai lỗi P0: trước và sau

Đo cùng một kịch bản trên `origin/dev` (`c2898ac`) và trên nhánh này, chế độ API với phản hồi giả lập. Hồ sơ là “Người đặt”, 0900000000; địa chỉ mặc định là “Người nhận A”, 0911111111.

**Đúng người nhận** (giữ nguyên lựa chọn rồi bấm đặt)

| | Trước | Sau |
|---|---|---|
| Biểu mẫu | Người đặt, 0900000000 | Người nhận A, 0911111111 |
| Số `POST /orders` | 1 | 1 |
| Người nhận trong yêu cầu | `recipient` là Người đặt, 0900000000, kèm `shipping_address` | `address_id` của Người nhận A |

Đơn giả lập trả 201 ở cả hai bản.

**Giá đổi trong lúc đặt** (lần đầu trả 409 `PRICE_CHANGED`, báo giá mới trễ 1,3 giây, bấm và nhấn Enter trong lúc chờ)

| | Trước | Sau |
|---|---|---|
| Số `POST /orders` trong lúc chờ | 2, cả hai gửi `expected_total=1450000` | 1 |
| Sau khi có giá 1.590.000 ₫ | | Hiện chênh 140.000 ₫; xác nhận xong mới có yêu cầu thứ 2 với `expected_total=1590000`, trả 201 |

Chạy riêng hai ca P0:

```bash
npm --prefix tests/e2e test -- --config=playwright.split.config.ts checkout-orders-04.spec.ts
```

## Sửa theo review PR #38

Sáu lỗi được tái hiện bằng `tests/e2e/split/regressions-04.spec.ts` (API giả lập) trước khi sửa: 23/24 ca đỏ, ca còn lại giữ hành vi khi máy chủ từ chối lần tăng thứ hai. Tự review thêm được một ca: địa chỉ bị máy chủ bác rồi sửa đúng dưới cùng ID vẫn bị khóa (test đỏ trước khi sửa). Sau khi sửa: 25/25.

| Mức | Lỗi | Cách sửa |
|---|---|---|
| P0 | Đổi tài khoản ở tab khác, đơn mang dữ liệu người trước | Biểu mẫu tách theo `user.id`; hỏi lại `/me` khi quay lại tab và ngay trước khi tạo đơn; phản hồi đến muộn không điều hướng |
| P0 | Cùng `address_id`, nội dung đã đổi | Đọc lại sổ trước khi gửi; bản ghi đổi thì khóa đặt đến khi chọn lại rồi báo giá lại; bị xóa hoặc 404 thì nạp lại sổ và khóa |
| P1 | Thêm hàng lúc đang xác minh phiên làm mất giỏ khách | Giữ thao tác chờ, ghi một lần khi biết chủ giỏ |
| P1 | Voucher bị từ chối vẫn đặt được | Báo giá có mã đó hết hiệu lực đến khi đổi hoặc bỏ mã |
| P1 | Chuyển sang Stripe khi đơn hết hạn hoặc đang xử lý | Đọc lại đơn và dùng `canResumePayment`; không đủ điều kiện thì bỏ link và cập nhật màn hình |
| P2 | Bấm tăng hai lần chỉ tăng một | Tính tăng giảm trên số lượng mới nhất trong hàng đợi |

Giới hạn: thao tác thêm đang chờ phiên chỉ nằm trong bộ nhớ, tải lại trang đúng lúc đó thì mất thao tác vừa bấm (giỏ cũ vẫn còn). Địa chỉ được đối chiếu ở trình duyệt ngay trước khi gửi; thay đổi xảy ra giữa lúc đối chiếu và lúc máy chủ tạo đơn thì cần kiểm phiên bản ở API (phần của Khánh).

## Ghép `dev` sau PR #37

Ghép `origin/dev` tại `1c7c9f6`, không xung đột. Theo phần phối hợp trong báo cáo 04 của Bin, checkout đọc ví bằng `walletKeys.checkout` và `fetchAvailableVouchers`; tạo và hủy đơn làm mới ví bằng `refreshWallet`. Dữ liệu ví giả trong test bổ sung `counts` và cỡ trang 100 theo hợp đồng.

Sau khi ghép: split 98/98, fixture 120/121 (`bootstrap.spec.ts`), 13/13 tình huống review trên FastAPI cục bộ, frontend `lint`, `typecheck`, `build` đạt. Các số liệu ở mục Kiểm tra là trước khi ghép.

## Chạy và xem

Từ gốc repo, sau khi cài phụ thuộc:

```bash
npm --prefix tests/e2e test -- --config=playwright.split.config.ts
npm --prefix tests/e2e test -- --config=playwright.config.ts
```

Cấu hình thứ hai gọi `make`. Máy không có `make` thì chạy Storefront với `VITE_ACCOUNT_MODE=local VITE_CATALOG_MODE=fixture` rồi đặt `E2E_BASE_URL` tới địa chỉ đó.

## Kiểm tra

- Cấu hình split (tương đương `make test-web-split`, **API giả lập trong trình duyệt**): 87/87. Test mới: `checkout-orders-04`, `cart-04`, `quote-voucher-04`, `checkout-result-04`, `regressions-04`.
- Sau đợt sửa theo review chạy lại: split, fixture, frontend `lint`, `typecheck`, `build`. Backend không sửa; pytest chạy lại trên PostgreSQL 18 tạm, DB mới, múi giờ UTC: 330/330. Kiểm tra Function là kết quả của đợt trước.
- Cấu hình fixture (kho đơn cục bộ, thanh toán mô phỏng): 107/108. Ca `bootstrap.spec.ts` cần backend chạy thật nên không đạt trên máy này. Có thêm `checkout-result.spec.ts` (đường về, phản hồi muộn, hết hạn, đối soát), mở rộng `cart.spec.ts` và `account-orders.spec.ts`.
- Sửa test cũ theo yêu cầu mới: nút **Đổi**, 8 bộ lọc trạng thái.
- Máy không có `make` nên chạy trực tiếp các lệnh của `make check` trên bản sao không có `.env`: ruff check và format đạt, `alembic check` không lệch, pytest 330/330, OpenAPI không đổi nội dung, frontend `lint`, `typecheck`, `build` đạt. PostgreSQL cục bộ bản 18 (CI dùng 17); chưa sinh lại TypeScript client vì OpenAPI không đổi.
- Test riêng của Payment và Send Mail Function: 3/3 và 5/5.
- Không tràn ngang ở 320, 390, 500, 768, 1440 px; thao tác chạm và bàn phím kiểm trên Chromium giả lập.
- Đối chiếu hợp đồng với FastAPI thật trên PostgreSQL 18 cục bộ (probe tạm, không lưu trong repo): mã lỗi giỏ, giá, địa chỉ, người nhận, voucher, gộp giỏ và `address_id` khớp cách Storefront xử lý.
- Chạy lại các tình huống review trên Chromium với FastAPI và PostgreSQL 18 cục bộ, dữ liệu giả (script tạm, không lưu trong repo): 13/13 đạt, gồm 11 ca của 6 lỗi, đổi giá `409` và mất phản hồi tạo đơn. Chỉ giả lập phản hồi mở Stripe; trạng thái đơn đọc từ backend thật.
- **Chưa kiểm:** các tình huống trên Firefox, Stripe Test, webhook từ Stripe (ca phản hồi muộn chỉ mô phỏng bằng cách đổi dữ liệu đơn), thiết bị thật, luồng nhận mã của Bin trên dịch vụ thật.
- **PR:** [#38](https://github.com/SyleinIfinity/VeloAxis/pull/38) vào `dev`.

## Phối hợp tiếp

- **Mạnh:** không sửa header, router, CSS gốc và `AddressForm`; bố cục giỏ nằm ở `features/cart/cart.css`. Quy tắc `.cart-line-end` trong `shop.css` nay không còn dùng, có thể xóa.
- **Khánh:** URL trả về trong báo cáo triển khai cũ dùng `session_id` và `payment=cancel`, không có mã đơn; Storefront chỉ đưa khách về danh sách. Cần cấu hình theo mẫu có `{ORDER_ID}` và xác nhận ID được điền.
- **Bin:** `OrderDTO` của khách chưa có trạng thái đang chờ hủy, chi tiết hoàn tiền và tên voucher nên chưa hiển thị. Phần còn lại từ báo cáo 03: phiên đã thu hồi vẫn hoàn tất được yêu cầu ghi giỏ và tạo đơn đang chạy.
