# 03 · Nguyễn Lương Bin — Giỏ hàng, đặt hàng, thanh toán và vận hành đơn

[Nhiệm vụ](../mission/03-nguyen-luong-bin.md) · Nhánh `feature/03-nguyen-luong-bin-cart-orders-payments` từ `dev` tại `29adcd2`

## Đã làm

- Bảy [API giỏ cá nhân](../../architecture/api-design.md#gio-hang) dùng phiên Customer, CSRF và `X-Cart-Version`. Gộp theo số lượng lớn hơn, giữ lựa chọn cũ, trả ID đồng bộ và lý do từ chối. Khi có `cart_version`, đối chiếu toàn bộ lựa chọn, giá, tồn và voucher. Xóa đúng dòng đã đặt trong giao dịch tạo đơn. Phát lại cùng khóa trả đơn cũ trước khi đọc giỏ.
- Checkout dùng Catalog công khai, xác minh email từ hồ sơ, chuẩn hóa điện thoại, kiểm tra tỉnh và phường hoặc lấy địa chỉ đã lưu đúng chủ. Tách dữ liệu Customer, Staff và Admin, lý do công khai và ghi chú nội bộ. Bổ sung lịch sử gửi thư cho Admin, khóa phân công đơn kết thúc, kiểm tra người hủy và lý do.
- [Migration 0013](../../../backend/alembic/versions/0013_order_settlement.py), [ERD](../../architecture/erd-v7/ERD-v7.md) và SQL khởi tạo hỗ trợ khoản thu COD, sự kiện giao nhận và hoàn tiền. Admin xác nhận thu đủ khi đang giao hoặc đã hoàn tất. Chỉ ghi một thư COD sau khi đủ cả hai điều kiện. Giao lại giữ nguyên tồn. Biên nhận hàng hoàn chỉ cộng phần bán được qua dịch vụ kho.
- Stripe kiểm tra lại sau yêu cầu đóng phiên, giữ đơn khi thiếu bằng chứng, hỗ trợ liên kết lại và lưu yêu cầu hoàn toàn bộ kèm người yêu cầu, số tiền, mã hoàn, lịch sử đối soát. Chỉ ghi REFUNDED sau xác nhận khớp. [Giới hạn tích hợp](../../architecture/integration-design.md#bin03-stripe).
- Đã sinh OpenAPI, TypeScript client và cập nhật tối thiểu phần sử dụng API trên hai ứng dụng. Không đổi luồng đăng nhập, đăng ký hay mã Payment Function.

## Chạy và xem

- Dùng [hướng dẫn local](../../development/local-setup.md) với PostgreSQL 17 riêng trên loopback, DB trống `veloaxis_test`. Đặt `APP_ENV=test` và `TEST_DATABASE_URL` trỏ vào DB này. Trong `backend/`, chạy `uv run --locked python -m scripts.isolated_db`, sau đó `uv run --locked python -m scripts.seed_erd_v7 --test`.
- Chạy riêng `uv run --locked pytest -q tests/unit/test_checkout_03.py tests/integration/test_cart_orders_03.py tests/integration/test_migration_path.py`. Từ gốc chạy `make contracts`, `make contracts-check`, `make check` trên DB test mới cho một lượt toàn bộ.
- [API và payload](../../architecture/api-design.md#4-checkoutorderpayment) · [Ma trận quyền](../../architecture/api-permissions.md) · [Ca kiểm thử xuyên suốt](../../../backend/tests/integration/test_cart_orders_03.py).

## Kiểm tra lại PR #31

### Đối soát sau khi thanh toán bất đồng bộ thất bại

[Review trên `442866f`](https://github.com/SyleinIfinity/VeloAxis/pull/31#pullrequestreview-6532039097) xác nhận bốn ca trước đã đạt. Với [lỗi P1 mới](https://github.com/SyleinIfinity/VeloAxis/pull/31#discussion_r5075220690), đã tái hiện việc mở được phiên thứ hai, hủy được đơn và nhả hàng quá hạn sau khi Stripe trả `complete/paid` cho giao dịch đã ghi `ASYNC_PAYMENT_FAILED`.

- [Dịch vụ thanh toán](../../../backend/app/modules/payments/service.py) lưu bằng chứng và lý do `PAID_AFTER_ASYNC_FAILURE` cùng giao dịch với cờ `review_required`. Đơn hiển thị `REVIEW_REQUIRED`, cả hai quyền thanh toán lại và hủy đều tắt. Hai API trả 409. Worker giữ tồn và voucher cho đến khi mâu thuẫn được xử lý.
- Nếu khách đã mở phiên khác trong lúc chờ Stripe trả lời, giao dịch cũ giữ trạng thái `FAILED` cùng cờ đối soát để tuân thủ giới hạn một phiên hoạt động trên mỗi đơn. Cờ này vẫn chặn thao tác trên toàn đơn.
- [Bốn ca hồi quy](../../../backend/tests/integration/test_cart_orders_03.py) kiểm tra riêng thanh toán lại, hủy, hết hạn và trường hợp đã có phiên khác. Đã thử đối soát lặp, webhook lặp và kết quả cũ đến sau. Không phát sinh thêm khoản thu, biến động tồn, lượt dùng voucher hoặc thư xác nhận. Khi chỉ có `complete/unpaid` sau thất bại cuối cùng, quy tắc thử lại, hủy và hết hạn vẫn giữ nguyên.

Trên PostgreSQL 17 cô lập với Stripe giả lập, bộ kiểm thử giỏ và đơn đạt **36/36**. `make check` đạt **227/227 pytest**, Ruff cho backend và Functions, ESLint, TypeScript và build Storefront cùng Backoffice. `make contracts-check` đạt, không đổi hợp đồng API. Khoản thu có bằng chứng mâu thuẫn vẫn cần được kiểm tra thủ công.

### Bốn yêu cầu trên `0a07b87`

Đã tái hiện [ba lỗi P1 và một lỗi P2](https://github.com/SyleinIfinity/VeloAxis/pull/31#pullrequestreview-6531418125) trên bản ghép nhánh Mission 03 tại `0a07b87` với `dev` tại `a897c75` sau PR #30. Giữ nguyên phần Catalog, Media, voucher và thông báo từ `dev`.

- [Hết hạn đơn](https://github.com/SyleinIfinity/VeloAxis/pull/31#discussion_r5074722681) — Worker phân trang theo hạn thanh toán và ID. Với `limit=50`, 50 đơn chưa xác định được kết quả tạo phiên vẫn giữ tồn. Đơn thứ 51 hết hạn, trả tồn và voucher đúng một lần qua hai lượt chạy.
- [Ngày thu tiền](https://github.com/SyleinIfinity/VeloAxis/pull/31#discussion_r5074722689) — Khi đối soát trước, giờ kiểm tra chỉ là mốc tạm cho đến khi webhook hợp lệ xác nhận thời điểm thu. Backend cập nhật `payments.paid_at` và `orders.paid_at` trong cùng giao dịch. Đã thử cả hai thứ tự, chênh 24 giờ, sai Intent, sự kiện lặp và thất bại đến muộn. Tồn, voucher, doanh thu và thư xác nhận chỉ ghi nhận một lần.
- [Thanh toán bất đồng bộ](https://github.com/SyleinIfinity/VeloAxis/pull/31#discussion_r5074722697) — Chỉ đánh dấu thất bại cuối cùng khi webhook khớp giao dịch, đơn, phiên và thông tin thanh toán. Đơn có thể thử lại, hủy hoặc hết hạn theo quy tắc hiện có. Bằng chứng chưa đủ giữ giao dịch ở `REVIEW_REQUIRED`, giữ tồn và voucher cả khi đối soát trả `complete/unpaid`.
- [Gửi lại đơn](https://github.com/SyleinIfinity/VeloAxis/pull/31#discussion_r5074722704) — Tra khách hàng, khóa và nội dung trước khi gọi danh mục địa giới. Khi dịch vụ lỗi, gửi lại cùng nội dung trả đúng ID, đổi nội dung trả 409 và đơn mới trả 503. Không giữ khóa DB khi tra địa giới. Kiểm tra lại sau khi khóa khách hàng để tránh tạo trùng, giữ tồn, giữ voucher hoặc xóa giỏ lần nữa.

Đã kiểm tra trên PostgreSQL 17 cô lập với Stripe và địa giới giả lập. [Bộ kiểm thử giỏ và đơn](../../../backend/tests/integration/test_cart_orders_03.py) đạt **32/32**, gồm 17 ca bổ sung. `make check` đạt **223/223 pytest**, Ruff cho backend và Functions, ESLint, TypeScript và build Storefront cùng Backoffice. `make contracts-check` đạt, sinh lại OpenAPI và TypeScript client khớp bản ghép. Chạy riêng unittest Python 3.12 cho Payment **3/3**, SendMail **5/5** và Playwright trên Edge với `playwright.split.config.ts` **5/5**.

**Chờ tích hợp** với các đầu mối phụ trách UI giỏ hàng, Payment Function cho hoàn tiền và tìm phiên chỉ bằng Intent hoặc metadata, cùng báo cáo doanh thu sau hoàn tiền. Chưa gọi Stripe thật hoặc triển khai lên môi trường dùng chung.

## Kiểm tra trước khi ghép PR #30

- PostgreSQL 17 tạm, dữ liệu seed, danh mục địa giới và Stripe giả lập. Xác minh migration trước khi nối COD, đối chiếu SQL, ORM và đường nâng/hạ. Đơn COD cũ không tự ghi thu, khoản thu thiếu bị từ chối, downgrade có dữ liệu mới bị chặn.
- `make check` đạt Ruff cho backend và Functions, **180/180 pytest**, ESLint, TypeScript, build Storefront và Backoffice. Trong đó có hai phiên cùng ghi giỏ, tranh SKU cuối, khôi phục giỏ sau lỗi, replay, COD cả hai thứ tự, doanh thu ghi một lần, webhook khi hủy, phản hồi đóng phiên chưa rõ, mất phiên, hoàn tiền lặp, quyền và nhận lại một phần.
- `make contracts-check` đạt khi đối chiếu OpenAPI và TypeScript client đã sinh với kết quả sinh lại. `make test-web-split` trên Edge đạt **5/5**, đã dừng thủ công hai tiến trình Vite sau kiểm thử để Playwright hoàn tất dọn dẹp. Hai bộ unittest cô lập Python 3.12 đạt Payment **3/3**, SendMail **5/5**.
- Không chạy với tiền thật, nhà cung cấp thật hoặc DB dùng chung. Chưa kiểm chứng đồng bộ giỏ trên trình duyệt, chức năng hoàn trên Function hay doanh thu trong trợ lý Admin.

## Phối hợp tiếp

- **Tích hợp** cần rà revision 0013, `api/router.py`, `jobs/__main__.py` và hợp đồng mới trước khi merge. Registry đã nạp models của Payments. Không cần biến môi trường mới. Chưa chạy migration trên DB chung hoặc triển khai lên máy chủ.
- **Storefront** cần nối giỏ sau đăng nhập, xóa cục bộ đúng `synced_variant_ids`, xóa cache tài khoản khi đăng xuất và gửi `cart_version` khi mua từ giỏ. Hiện Storefront vẫn dùng giỏ cục bộ theo phạm vi đã chốt.
- **Dương** có thể gọi `orders.service.customer_orders` sau khi kiểm tra quyền quản trị và `unassign_staff` trong giao dịch thu hồi nhân viên. Checkout gọi `users.service.normalize_phone` và kiểm tra thêm đầu số vì hàm chung hiện chỉ giới hạn độ dài. **Mạnh** dùng `customer_order_status` với ID khách từ phiên.
- **Khánh** đối chiếu `orders.settled_payment_id` với `payments.paid_amount`, `paid_at`, `status` và D06 cho báo cáo. Chờ API nhận hàng hoàn chuyên biệt. Tạm gọi `inventory.adjust_stock` trong savepoint cùng kết nối để commit bên kho không tách giao dịch nhận lại. Một biên nhận chốt số thực nhận và số bán lại.
- **Định** xác nhận quy tắc giữ lượt voucher đã dùng khi giao thất bại. Thư COD và giao thất bại đi qua outbox hiện có. Worker hiện chỉ gửi thư giao thất bại khi đơn còn SHIPPING.
- **Chủ Payment Function** cần bổ sung tra phiên khi chỉ có Intent hoặc metadata và triển khai [RefundPayment v1](../../../contracts/commands/refund-payment.v1.schema.json). Hiện có thể đối soát bằng mã phiên Stripe. Quy tắc đề xuất cho Admin là hoàn toàn bộ một lần khi COMPLETED hoặc RETURNED. Khi chưa rõ kết quả, chỉ tra lại cùng yêu cầu.
