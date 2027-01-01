# 04 · Trần Nguyễn Thanh Dương — Giỏ hàng, đặt hàng và theo dõi đơn

**Mục tiêu** · Khách chọn hàng, kiểm tra đúng người nhận và giá cuối, đặt đơn một lần rồi theo dõi được đơn đó. Sửa hai lỗi P0 ở `/checkout` trước. Tiếp theo đồng bộ giỏ theo tài khoản, hoàn thiện thanh toán và trang Đơn hàng của tôi.

**Nhánh** · `feature/04-tran-nguyen-thanh-duong-storefront-orders` từ `origin/dev` mới nhất. Tách thay đổi theo bước để có thể kiểm tra riêng hai lỗi P0.

**Bàn giao** · Một PR vào `dev` và một [báo cáo theo mẫu](../report/README.md) tại `docs/team/report/04-tran-nguyen-thanh-duong-rp.md` cho toàn bộ luồng mua hàng. Chưa chốt hạn mới.

| Thứ tự | Kết quả cần bàn giao | Phát hiện |
|---|---|---|
| [Giỏ hàng, báo giá và đặt hàng](#gio-dat-hang) | Giỏ theo tài khoản, đúng người nhận, báo giá còn hiệu lực và tạo đơn một lần. | 2 P0, 2 P1, 1 P2 |
| [Kết quả và theo dõi đơn](#don-da-tao) | Từ COD hoặc Stripe về đúng đơn, xem được khoản giảm và thao tác theo trạng thái. | 3 P1, 1 P2 |

**Căn cứ** · Rà soát Storefront ngày 29–30/12/2026, đối chiếu `c8fa798`. Hai lỗi P0 được tái hiện với API giả lập trên giao diện đã phát hành. Chưa có bằng chứng giao nhầm hoặc thu sai tiền trên hệ thống thật. Kiểm tra lại trên nhánh mới và giữ bằng chứng cho ca đã đạt.

## Đọc trước

- Trần Nguyễn Thanh Dương · [01](../report/01-tran-nguyen-thanh-duong-rp.md), [02](../report/02-tran-nguyen-thanh-duong-rp.md), [03](../report/03-tran-nguyen-thanh-duong-rp.md) — mua ngay, bản nháp, chống tạo trùng, sổ địa chỉ, số điện thoại và phiên bị thu hồi. Các báo cáo đầu dùng dữ liệu cục bộ.
- Nguyễn Lương Bin · [01](../report/01-nguyen-luong-bin-rp.md), [03](../report/03-nguyen-luong-bin-rp.md) — danh sách, hủy và mua lại, bảy thao tác giỏ, phiên bản, trạng thái COD, Stripe và điều kiện tiếp tục thanh toán.
- Võ Hoàng Định · [05](../report/05-vo-hoang-dinh-rp.md) — ví phân trang, điều kiện giữ và trả lượt. Huỳnh Minh Dũng · [05](../report/05-huynh-minh-dung-rp.md) — SKU còn bán, tồn và ảnh trong lịch sử đơn.
- Phan Văn Khánh · [03](../report/03-phan-van-khanh-rp.md) — URL trả về đã ghi nhận ở lần triển khai cũ. Đối chiếu [cấu hình mẫu hiện tại](../../../functions/payment/.env.example) và [thiết kế tích hợp](../../architecture/integration-design.md) với Khánh.
- [Thiết kế Storefront](../../design/storefront-design.md), [thiết kế API](../../architecture/api-design.md), [phân quyền](../../architecture/api-permissions.md) và [OpenAPI](../../../contracts/openapi/openapi.json). Các đường dẫn API bên dưới dùng tiền tố `/api/v1`.

## Phạm vi và phối hợp

Đường dẫn giao diện tính từ [Storefront](../../../frontend/apps/storefront/src/). Dương giữ toàn bộ bước chọn, gỡ và áp voucher tại checkout cùng màn hình sau đặt hàng.

| Đầu mối | Phần bàn giao giữa hai bên |
|---|---|
| [Mạnh · 03](03-nguyen-thanh-manh.md) | Mạnh giữ phiên, `AddressForm`, SKU, header, router và CSS gốc. Dương nhận `Address` vừa lưu, giữ `CartButton`, `CartDrawer` và cách gọi `addToCart`, `setCartOpen`, `useSelectedCartLines`, `removeOrdered` tương thích với nơi đang dùng. Thống nhất tuyến trả về nếu cần đổi router. |
| [Bin · 04](04-nguyen-luong-bin.md) | Bin giữ `features/vouchers/`, cung cấp `fetchWallet(status, page)` và khóa truy vấn theo khách. Dương thay đoạn tự đọc ví trong `CheckoutPage.tsx`, báo lỗi tại bộ chọn và làm mới ví sau khi giữ, dùng hoặc trả lượt. Bin kiểm tra luồng từ nhận mã đến xem đơn. |
| Khánh · thanh toán | Dương xử lý hiển thị và điều hướng. Chuyển cho Khánh ca thiếu mã đơn trên URL, phiên thanh toán cũ trả link muộn và phiên thứ hai chốt đơn khi còn đối soát. Khánh giữ phần backend và Payment Function. |

<a id="gio-dat-hang"></a>

## Giỏ hàng, báo giá và đặt hàng

**Tệp phụ trách** · [Giỏ hàng](../../../frontend/apps/storefront/src/features/cart/), [CheckoutPage](../../../frontend/apps/storefront/src/pages/checkout/CheckoutPage.tsx), [DeliveryAddress](../../../frontend/apps/storefront/src/features/checkout/DeliveryAddress.tsx), `CheckoutSummary.tsx`, `checkoutForm.ts`, `checkout.css` trong `features/checkout/`, [OrderRepository](../../../frontend/apps/storefront/src/features/orders/api/repository.ts), `localRepository.ts` và [mô hình đơn dùng chung](../../../frontend/packages/domain/order-model.ts) khi cần.

| Mức | Việc cần sửa | Nghiệm thu |
|---|---|---|
| P0 | **Đúng người nhận.** Khi vào trang hoặc vừa thêm địa chỉ đầu tiên, tên và điện thoại có thể lấy từ hồ sơ người đặt. Dùng trọn bản ghi địa chỉ vừa chọn. Hiện thẻ tên, số, nơi giao và nút **Đổi**. Bộ chọn phải phân biệt được hai người cùng nhà. | Dùng hồ sơ khác người nhận A. Thử mặc định, thêm đầu tiên, A → B → A, sửa tay, xóa địa chỉ đang chọn. Đối chiếu thẻ, dữ liệu báo giá và yêu cầu tạo đơn. Không âm thầm đổi người nhận khi tải lại dữ liệu. |
| P0 | **Chặn gửi tổng cũ.** Khi gặp `409 PRICE_CHANGED`, vô hiệu báo giá ngay, chặn cả nút đặt lẫn Enter. Giữ số cũ để so với số mới theo `variant_id` và yêu cầu xác nhận lại. | Ép tổng từ 1.450.000 ₫ lên 1.590.000 ₫, trì hoãn 1,3 giây. Bấm liên tục và Enter trong khi chờ hoặc khi báo giá lỗi đều không gửi thêm đơn. Hiện chênh 140.000 ₫. Sau xác nhận chỉ gửi tổng mới một lần. |
| P1 | **Giỏ theo tài khoản.** Thay việc dùng chung `veloaxis.cart` bằng giỏ máy chủ cho khách đăng nhập. Giữ giỏ vãng lai riêng. Tách Mua ngay khỏi các dòng đang chọn. | A đăng xuất rồi B đăng nhập trên cùng trình duyệt không thấy hàng của A. Thử gộp mất phản hồi, hai tab sửa cùng lúc, hàng bị từ chối và đơn lỗi. Chỉ các dòng mua thành công rời giỏ. |
| P1 | **Báo giá và voucher.** Đổi địa chỉ, SKU, số lượng, phiên bản giỏ hoặc mã đều phải lấy báo giá phù hợp. Giữ biểu mẫu và tiêu điểm, chỉ báo bận ở vùng tính tiền. | Đổi A → B nhanh, trả A sau B. Chỉ kết quả B được dùng. Sau 503 vẫn gỡ được mã và thử lại. Với `voucher_applied=false` khi có chọn mã, hiện lý do và chặn đặt đến khi đổi hoặc gỡ mã thành công. |
| P2 | **Bố cục giỏ và checkout.** Sửa lưới ba cột chứa bốn phần tử làm rơi giá và nút xóa. Đặt giá cạnh thông tin sản phẩm, tách xóa khỏi tăng giảm. Khi giỏ trống, ưu tiên một lối quay lại mua sắm. | Ở 320 và 390 px, tăng ABUS lên 2 vẫn đọc trọn 2.900.000 ₫. Bỏ chọn hết trả tạm tính về 0. Esc đóng giỏ và trả tiêu điểm. Ghi rõ COD trả khi nhận hàng, Stripe thử nghiệm khi dùng Test. Bỏ tên hạ tầng khỏi lời hướng dẫn. |

### Tái hiện và sửa hai lỗi chặn đặt hàng

Ở chế độ API, dùng Playwright với mẫu `**/api/v1/**` để chặn yêu cầu và trả dữ liệu kiểm thử trước khi mở trang. Đặt khách ở trạng thái đã xác minh email. Chọn một SKU còn hàng, mở **Mua ngay** tại `/checkout?variant_id=<ID biến thể>&quantity=1`, chọn COD để kiểm tra yêu cầu tạo đơn ngay trong trình duyệt. Đếm riêng số lần gọi `POST /orders` và `POST /checkout/quote`.

**Người nhận khác người đặt**

1. Trả hồ sơ có tên “Người đặt”, một địa chỉ mặc định có tên “Người nhận A” và số khác hồ sơ. Mở checkout, giữ nguyên lựa chọn và bấm đặt. Lặp lại từ sổ địa chỉ trống, lưu địa chỉ đầu tiên ngay tại checkout. Cả hai lần, so sánh tên, số và địa chỉ trên thẻ với dữ liệu gửi.
2. Trong `CheckoutForm`, thông tin hồ sơ được nạp trước khi địa chỉ về. Trong `DeliveryAddress.added`, lệnh `onSelect(address.id)` chạy khi hàm cha có thể vẫn đọc danh sách cũ. Dùng cùng một hàm nhận cả bản ghi cho lần nạp mặc định, chọn thủ công và thêm mới. Chỉ lấy tên hoặc số từ hồ sơ khi trường tương ứng của địa chỉ trống và khách chưa sửa.
3. Sửa riêng số người nhận, đổi voucher và chờ danh sách địa chỉ tải lại. Giữ số đã sửa. Chọn hẳn địa chỉ B thì hiển thị tên, số và nơi giao của B. Nếu bản ghi đã bị xóa, chặn đặt và cho chọn lại. Nút **Đổi** phải mở được bằng bàn phím, đóng xong trả tiêu điểm về nút.

**Giá đổi trong lúc đặt**

1. Trả báo giá 1.450.000 ₫. Với lần đặt đầu tiên trả HTTP 409 có `code=PRICE_CHANGED`, chưa kèm báo giá mới. Giữ yêu cầu báo giá tiếp theo trong 1,3 giây. Bấm nút đặt và nhấn Enter nhiều lần. Số yêu cầu tạo đơn phải giữ ở **1**.
2. `guard()` hiện bỏ khóa khi hàm đặt kết thúc, trong khi `quoteQuery.refetch()` vẫn đang chạy. Ngay lúc nhận 409, đánh dấu giá trước đó đã hết hiệu lực. Dùng chung điều kiện chặn ở `submit()` và nút xác nhận. Giữ nguyên biểu mẫu, cho xem giá cũ và báo **Đang cập nhật giá**. Nếu tải lại thất bại, hiện **Thử lại** và tiếp tục chặn đặt.
3. Trả 1.590.000 ₫. Hiện cả giá trước, giá mới và phần tăng 140.000 ₫ trong `CheckoutSummary`. Chỉ sau khi khách xác nhận lại mới có yêu cầu tạo đơn thứ **2**, với `expected_total=1590000`. Thử tiếp hai SKU trả về theo thứ tự đảo ngược. Ghép đơn giá cũ, đơn giá mới và dòng đặt bằng `variant_id` thay cho `quote.items[i]` và `previous.items[i]`.

### Dữ liệu cần giữ đúng khi đặt hàng

1. [AddressForm](../../../frontend/apps/storefront/src/features/account/AddressForm.tsx) đã gọi `saved(result)`. Giữ giao diện này với Mạnh. Hiển thị lỗi số điện thoại 422 tại đúng trường theo `details[].loc` nếu API trả lỗi trường. Giữ dữ liệu hợp lệ đã nhập.
2. [Hợp đồng checkout](../../../backend/app/modules/checkout/schemas.py) nhận một nguồn địa chỉ. Dùng địa chỉ lưu nguyên vẹn thì gửi `address_id` ở cả hai bước, bỏ `recipient` và `shipping_address`. Với địa chỉ nhập riêng hoặc người nhận đã sửa, gửi `shipping_address` khi báo giá, thêm `recipient` khi đặt và bỏ `address_id`. Sửa cả khóa truy vấn lẫn hàm `quote` đang bỏ qua địa chỉ.
3. Lấy giá, tồn, phí, mức giảm và tổng từ `POST /checkout/quote`. Gửi `expected_unit_price`, `expected_discount_amount` và `expected_total` khớp báo giá đã xác nhận khi `POST /orders`. Khóa đặt nếu thiếu hàng, báo giá lỗi hoặc phản hồi thuộc lựa chọn cũ. Không tự chuyển sang thanh toán đủ giá khi mã lỗi.
4. Giữ tối đa một mã. Dùng `id` của lượt trong ví làm `voucher_id`. Đọc đủ các trang `AVAILABLE` qua hàm của Bin, kể cả khi mã ở trang hai. Khi ví lỗi, có **Thử lại** và lựa chọn tiếp tục không dùng mã sau khi khách xác nhận và báo giá lại. Lưu bản nháp theo khách và lựa chọn trước khi đi nhận mã. Giữ đúng SKU và số lượng khi trở lại từ đăng nhập, OAuth hoặc xác minh email.
5. Dùng lại `Idempotency-Key` cho cùng nội dung khi mất phản hồi. Khi khách xác nhận nội dung mới, dùng khóa tương ứng với nội dung mới. Đã có ID đơn thì mở lại đúng đơn nếu chuyển sang thanh toán thất bại. Không tạo thêm đơn để sửa lỗi điều hướng.

### Đồng bộ giỏ

Gọi [API giỏ](../../../backend/app/modules/cart/router.py) qua [client của dự án](../../../frontend/packages/api-client/client.ts) khi có phiên khách. Mọi lệnh ghi giỏ gửi `mutationHeaders` và `X-Cart-Version` từ trường `version` mới nhất. Dùng giỏ trả về để cập nhật số lượng trên header, từng dòng, ô chọn và tạm tính. Khi đang chờ phiên, tránh hiển thị chớp giỏ của người trước.

| Thao tác trong ngăn giỏ | API | Dữ liệu và cách kiểm tra |
|---|---|---|
| Mở hoặc tải lại | `GET /me/cart` | Đọc `version`, `items`, `total_quantity`, `subtotal`. Dòng có `unavailable_reason` cần giải thích và cho bỏ khỏi giỏ. |
| Thêm SKU | `POST /me/cart/items` | Gửi `variant_id` và số lượng thêm. Cùng SKU chỉ có một dòng, tối đa 10. |
| Đổi số lượng hoặc chọn dòng | `PATCH /me/cart/items/{variant_id}` | Gửi `quantity` mới hoặc `selected`. Đổi số lượng và bỏ chọn phải giữ đúng trạng thái còn lại. |
| Chọn hoặc bỏ chọn tất cả | `PATCH /me/cart/selection` | Gửi `selected`. Chỉ đưa dòng hợp lệ và được chọn vào báo giá. |
| Xóa một dòng | `DELETE /me/cart/items/{variant_id}` | Không làm thay đổi lựa chọn của dòng khác. |
| Xóa toàn bộ | `DELETE /me/cart` | Chỉ gọi khi khách chủ động xóa hết. Khi đặt một số món, giữ nguyên phần còn lại. |
| Gộp giỏ vãng lai | `POST /me/cart/merge` | Gửi `items` gồm `variant_id`, `quantity`, `selected`. Nếu khách có 2 và máy chủ có 3 cùng SKU, kiểm tra kết quả là 3 và giữ lựa chọn trên máy chủ. |

- Trong `features/orders/api/repository.ts`, `mapErrorCode` đang xử lý chuỗi thông báo và có thể gom lỗi giỏ thành `NOT_ELIGIBLE`. Đọc `ApiError.code`, giữ riêng lỗi phiên bản, thay đổi lựa chọn, giá, tồn và voucher để gọi đúng cách phục hồi. Thử trả thông báo bằng tiếng Việt với mã lỗi giữ nguyên.
- Sau đăng nhập, đọc giỏ rồi gộp một lần. Chỉ bỏ các dòng cục bộ có trong `synced_variant_ids`, giải thích từng lý do trong `rejected` và cách ly phần chưa đồng bộ với khách tiếp theo. Mất phản hồi thì đọc lại trước khi thử tiếp. Đổi phiên phải hủy yêu cầu đang chờ, bỏ kết quả cũ và dọn dữ liệu gắn với người vừa thoát.
- Đặt từ giỏ phải gửi cùng `cart_version` trong báo giá và tạo đơn. Khi gặp `CART_VERSION_CONFLICT` hoặc `CART_SELECTION_CHANGED`, tải lại, giữ lựa chọn còn hợp lệ, báo thay đổi và xin xác nhận. Máy chủ đã xóa dòng đã mua trong giao dịch tạo đơn. Đọc lại giỏ để tránh trừ hai lần. Mua ngay bỏ `cart_version` và giữ nguyên giỏ.

<a id="don-da-tao"></a>

## Đơn đã tạo, kết quả thanh toán và theo dõi

**Tệp phụ trách** · [CheckoutResultPage](../../../frontend/apps/storefront/src/pages/checkout/CheckoutResultPage.tsx), [OrdersPage](../../../frontend/apps/storefront/src/pages/account/OrdersPage.tsx), [OrderDetailPage](../../../frontend/apps/storefront/src/pages/account/OrderDetailPage.tsx), [OrderTrackingPage](../../../frontend/apps/storefront/src/pages/account/OrderTrackingPage.tsx), [OrderSummary](../../../frontend/apps/storefront/src/features/checkout/OrderSummary.tsx) và [features/orders](../../../frontend/apps/storefront/src/features/orders/) gồm `components/`, `hooks/`, `index.ts`, `api/accountApi.ts` và `api/queries.ts`. Đặt CSS đơn hàng trong `components/orders.css`.

| Mức | Việc cần sửa | Nghiệm thu |
|---|---|---|
| P1 | **Trở về đúng đơn.** Trang danh sách đang bỏ qua `payment` và `order_id`. Đọc đúng đơn của khách, phân biệt đang xác nhận, đã thu, lỗi, hủy, hết hạn, cần đối soát, trả hàng và hoàn tiền. | Thử COD, Stripe Test thành công hoặc hủy, webhook đến trước và sau trình duyệt, tải lại và quay lui. Tên trạng thái và mã đơn khớp ở kết quả, danh sách và chi tiết. Không tự mở thêm phiên thanh toán. |
| P1 | **Lọc đủ tám trạng thái.** “Đang xử lý” chỉ gửi `CONFIRMED`, bỏ sót `PREPARING`. Bổ sung lối lọc `EXPIRED` và `RETURNED`. | Mở trực tiếp `/account/orders?status=PREPARING`, đổi trang, tìm theo mã rồi quay lại. Giữ đúng bộ lọc, tổng số và trang. Trên điện thoại, mục đang chọn nằm trong vùng nhìn thấy. |
| P1 | **Giải thích tổng tiền.** Chi tiết đang thiếu dòng giảm. Dùng chung phần trình bày tiền ở checkout và đơn đã tạo, đọc số liệu đã lưu cho đơn. | Tạm tính 1.450.000 ₫, giảm 100.000 ₫, phí 0 ₫ phải hiện tổng 1.350.000 ₫ kể cả khi đợt hết hạn. Ẩn dòng giảm khi bằng 0. Tách trạng thái đã trả hàng khỏi đã hoàn tiền. |
| P2 | **Theo dõi và thao tác.** Làm rõ mốc hiện tại, lịch sử và một hành động chính theo trạng thái. Đặt mã đơn ở dòng phụ có thể sao chép. | Ở 320 và 390 px vẫn đọc rõ mã, trạng thái và hành động. Đang giao ưu tiên **Theo dõi**, hoàn tất ưu tiên **Mua lại**, đơn chờ chỉ cho **Thanh toán** khi được phép. |

### Từ Stripe về Storefront

1. Đối chiếu với Khánh hai dạng URL đã ghi nhận. Cấu hình mẫu dùng `/account/orders?payment=success&order_id={ORDER_ID}` hoặc `payment=cancelled`. Báo cáo triển khai cũ dùng `session_id` hoặc `payment=cancel`. Xác nhận URL thực sự trả về và việc điền ID. Khi có ID đơn hợp lệ, mở `/checkout/result/:id` và đọc `GET /orders/{order_id}` trong phiên hiện tại. Nếu chỉ có mã phiên Stripe, thiếu ID hoặc còn nguyên biến mẫu, cho về **Đơn hàng của tôi** và báo điểm cần phối hợp. Không đoán đơn gần nhất.
2. Dùng chung `paymentView` và `canResumePayment` trên trang kết quả, thẻ đơn và chi tiết. Kiểm tra cả hai đường mở phiên trong [accountApi.ts](../../../frontend/apps/storefront/src/features/orders/api/accountApi.ts) và [queries.ts](../../../frontend/apps/storefront/src/features/orders/api/queries.ts). Giữ kiểm tra URL Stripe trước khi điều hướng. Tách khóa tạo đơn với khóa mở phiên thanh toán.
3. Sau lần chuyển sang Stripe khi đặt đơn, chỉ gọi lại `POST /orders/{order_id}/checkout` khi khách chủ động tiếp tục và còn đủ điều kiện. Hủy qua `POST /orders/{order_id}/cancel` sau khi khách xác nhận và `cancel_eligible=true`. Khóa gửi lặp, đọc lại đơn khi có xung đột, làm mới danh sách, chi tiết và ví theo đúng tài khoản.

| Tình huống kiểm thử | Giao diện và hành động đúng |
|---|---|
| COD vừa được xác nhận đặt, chưa có bằng chứng thu | Hiện **Đặt hàng thành công** và hướng dẫn trả tiền khi nhận. Không hiển thị đã thu hoặc nút Stripe. |
| URL ghi `payment=success` nhưng API còn xử lý | Hiện **Đang xác nhận thanh toán**. Sau lần tải đầu, giữ tối đa 5 lần tự kiểm tra cách nhau 3 giây. Dừng ngay khi có kết quả, đổi đơn, đổi tài khoản hoặc rời trang. Nếu hết lượt, báo đã dừng và giữ **Kiểm tra lại** cùng **Chi tiết đơn**. |
| Khách quay lại từ màn hình hủy Stripe | Đọc đơn lại. Chỉ hiện **Đã hủy** khi đơn thực sự là `CANCELLED`. Đóng trang Stripe không tự hủy đơn. |
| Đơn `PENDING_PAYMENT` và thanh toán `PENDING` hoặc `FAILED` | Chỉ cho tiếp tục khi `checkout_eligible=true`, còn hạn, không chờ hủy và không có mâu thuẫn. Nếu hết hạn trong lúc xem, đọc lại trước khi cho thao tác. |
| `REVIEW_REQUIRED` hoặc đang chờ xác nhận hủy | Nhắc khách không thanh toán thêm. Ẩn trả tiếp và hủy. Giả lập đang mở phiên B thì phiên A báo cần đối soát. Bỏ link B đến muộn. Nếu B thành công nhưng API vẫn cần kiểm tra, giữ cảnh báo và chuyển bằng chứng cho Khánh. |
| Đơn đã trả hàng, chưa xác nhận hoàn tiền | Hiện **Đã trả hàng**. Chỉ báo **Đã hoàn tiền** khi API xác nhận `REFUNDED`. |
| ID sai, đơn của khách khác, hoặc dịch vụ tạm lỗi | Với 404 hoặc ID sai, có lối **Đơn hàng của tôi**, không lộ nội dung đơn. Với lỗi mạng, giữ mã đơn và **Thử lại**. Cả hai trường hợp đều không tự tạo đơn hoặc mở phiên mới. |

### Danh sách, chi tiết và mua lại

- `GET /orders` hiện lọc theo một `status`. Dùng từng lựa chọn cho `PENDING_PAYMENT`, `CONFIRMED`, `PREPARING`, `SHIPPING`, `COMPLETED`, `CANCELLED`, `EXPIRED`, `RETURNED`. Nếu cần gộp trạng thái, thống nhất API lọc trước phân trang. Không lọc lại riêng năm đơn đang hiển thị.
- Dùng chung nhãn và thứ tự lịch sử ở chi tiết và theo dõi. Tách tiến độ giao hàng khỏi thu COD, đối soát và hoàn tiền. Chỉ hiển thị lý do công khai. [OrderDTO của khách](../../../backend/app/modules/orders/schemas.py) có `discount_amount`, chưa cung cấp chi tiết hoàn tiền hay `voucher_snapshot` của Admin. Chỉ hiển thị số đã thu, đã hoàn hoặc tên voucher khi có dữ liệu công khai tương ứng. Báo thiếu trường cho đầu mối API.
- Mở `/account/orders/:id` rồi `/account/orders/:id/tracking`. Đối chiếu mã hiển thị `number`, tổng, trạng thái và mốc mới nhất. Quay lại phải giữ từ khóa, bộ lọc và trang. Khi mua lại, kiểm tra giá, tồn và tình trạng bán theo `variant_id` lúc bấm hoặc gom truy vấn cho cả trang. Thử SKU đã ẩn, hết hàng và đơn chỉ còn một phần mua được. Cho khách chọn dòng còn bán, không tự thay SKU. Dùng lại `addToCart` nếu đưa hàng vào giỏ. Đổi tài khoản phải dừng đọc đơn cũ và loại bỏ kết quả đến muộn.

## Kiểm thử và bàn giao

| Dương chủ trì | Bằng chứng cần có |
|---|---|
| Hai ca P0 cùng Mạnh và Bin | Thêm `tests/e2e/split/checkout-orders-04.spec.ts` theo [cấu hình chạy ở chế độ API](../../../tests/e2e/playwright.split.config.ts). Chặn các yêu cầu trong trình duyệt, trả dữ liệu có kiểm soát và kiểm tra cả nội dung gửi, số lần gửi, trạng thái nút lẫn giá khách thấy. |
| Hồi quy checkout | Giữ các ca trong [checkout.spec.ts](../../../tests/e2e/specs/checkout.spec.ts) và [checkout-repository.spec.ts](../../../tests/e2e/specs/checkout-repository.spec.ts). Tệp thứ hai gọi `localRepository.ts`, nên cần chạy thêm hai ca P0 ở chế độ API để kiểm chứng dữ liệu gửi tới FastAPI. |
| Giỏ và đơn | Mở rộng [cart.spec.ts](../../../tests/e2e/specs/cart.spec.ts) và [account-orders.spec.ts](../../../tests/e2e/specs/account-orders.spec.ts). Kiểm tra đăng xuất, hai tab, đổi SKU, bỏ chọn, gộp, mất mạng, tạo đơn lặp, phân trang và mua lại. |
| Kết quả cùng Khánh | Thêm `tests/e2e/specs/checkout-result.spec.ts` cho các đường trả về, phản hồi muộn, hết hạn và đối soát. Kiểm tra cả luồng nhận mã của Bin đến đơn đã giảm. Ghi riêng phần mô phỏng và Stripe Test thực sự đã chạy. |

- Kiểm tra ở 320, 390, 500, 768 và 1440 px, bằng bàn phím và chạm. Chụp trước/sau cho giỏ, báo giá đổi và hành trình đơn. Phân biệt trình duyệt giả lập với thiết bị thật. Che dữ liệu cá nhân khi đính kèm vào PR.
- Dùng TypeScript strict, client đã sinh và dữ liệu kiểm thử riêng. Không sửa tay client, tự đổi hợp đồng, chạy migration, ghi thử trên DB chung, triển khai hoặc thu tiền thật. Khi sửa `packages/`, kiểm tra cả hai ứng dụng.

**Chạy kiểm thử** · Từ thư mục gốc repo, làm theo [hướng dẫn chạy local](../../development/local-setup.md) nếu chưa cài phụ thuộc. Chạy lần lượt sau khi thêm hai tệp kiểm thử mới.

```bash
npm --prefix tests/e2e test -- --config=playwright.split.config.ts checkout-orders-04.spec.ts
npm --prefix tests/e2e test -- --config=playwright.config.ts cart.spec.ts checkout.spec.ts checkout-repository.spec.ts account-orders.spec.ts checkout-result.spec.ts
make test-web-split
make check
```

Trong báo cáo, ghi kết quả theo luồng người nhận, giá đổi, đồng bộ giỏ, COD, Stripe và theo dõi. Với từng P0 ghi rõ dữ liệu trước và sau, số yêu cầu tạo đơn và kết quả trả về. Phân biệt ca chạy qua API giả lập với ca đã thử trên dịch vụ được phép. Ghi lệnh, ca chưa chạy, phần chờ tích hợp và liên kết PR.
