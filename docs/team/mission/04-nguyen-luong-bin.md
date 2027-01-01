# 04 · Nguyễn Lương Bin — Khuyến mãi, ví voucher và thông báo cá nhân

**Mục tiêu** · Khách vào `/promotions` nhận ưu đãi, mở `/account/vouchers` thấy mã vừa lưu, tìm đúng sản phẩm áp dụng và nhận thông báo của tài khoản mình. Làm phần đọc ví trước để Dương nối checkout, sau đó hoàn thiện trang khuyến mãi và hộp thông báo.

**Nhánh** · `feature/04-nguyen-luong-bin-storefront-vouchers-notifications` từ `origin/dev` mới nhất.

**Bàn giao** · Một PR vào `dev` và [báo cáo theo mẫu](../report/README.md) tại `docs/team/report/04-nguyen-luong-bin-rp.md`. Chưa chốt hạn mới.

**Căn cứ** · Rà soát Storefront ngày 29–30/12/2026, đối chiếu `c8fa798`. Firefox đã mở được ví thật từ Khuyến mãi, menu tài khoản và sau khi tải lại. Cả bốn tab đều trống. Lỗi trắng trang tái hiện khi giả lập API trả mảng cũ hoặc thiếu `counts`. Chưa thử nhận hay dùng mã thật. Hộp thông báo và tiêu đề tab được giao kèm tại đây để tránh trùng với phần tài khoản của Mạnh.

## Đọc trước

- Nguyễn Lương Bin · [01](../report/01-nguyen-luong-bin-rp.md), [03](../report/03-nguyen-luong-bin-rp.md) — điều hướng tài khoản, đơn của khách, thời điểm giữ, dùng và trả lượt voucher, các sự kiện phát sinh khi vận hành đơn.
- Võ Hoàng Định · [04](../report/04-vo-hoang-dinh-rp.md), [05](../report/05-vo-hoang-dinh-rp.md) — trang ưu đãi, nhận theo đợt, ví phân trang, điều kiện hiệu lực và hai API thông báo cá nhân. Đối chiếu [tích hợp voucher](../../development/voucher-integration.md) và [tích hợp thông báo](../../development/notifications-integration.md).
- Trần Nguyễn Thanh Dương · [02](../report/02-tran-nguyen-thanh-duong-rp.md), [03](../report/03-tran-nguyen-thanh-duong-rp.md) — đường vào checkout, địa chỉ và phiên bị thu hồi. [Nhiệm vụ 04](04-tran-nguyen-thanh-duong.md) giữ chọn mã và báo giá.
- Nguyễn Thành Mạnh · [nhiệm vụ 03](03-nguyen-thanh-manh.md) — trong lúc chờ báo cáo, đối chiếu trạng thái phiên, điểm gắn nút thông báo và lọc sản phẩm theo đợt. Huỳnh Minh Dũng · [05](../report/05-huynh-minh-dung-rp.md) — SKU đủ điều kiện hiển thị.
- [Thiết kế Storefront](../../design/storefront-design.md), [quy tắc voucher](../../requirements/roles-and-vouchers.md), [phân quyền](../../architecture/api-permissions.md) và [OpenAPI](../../../contracts/openapi/openapi.json). Các API dưới đây dùng tiền tố `/api/v1`.

## Phạm vi và phối hợp

Đường dẫn giao diện tính từ [Storefront](../../../frontend/apps/storefront/src/). Dùng lại [PromotionsPage](../../../frontend/apps/storefront/src/pages/storefront/PromotionsPage.tsx), [VouchersPage](../../../frontend/apps/storefront/src/pages/account/VouchersPage.tsx) và [features/vouchers](../../../frontend/apps/storefront/src/features/vouchers/) gồm `api.ts`, `VoucherCard.tsx`, `vouchers.css`. Thêm `features/notifications/` cho API, nút, hộp thông báo và CSS riêng của khách.

| Đầu mối | Bin bàn giao | Người phối hợp giữ |
|---|---|---|
| [Dương · 04](04-tran-nguyen-thanh-duong.md#gio-dat-hang) | Hàm đọc ví có kiểm tra phản hồi, khóa truy vấn theo khách và cách làm mới sau khi nhận, giữ, dùng hoặc trả lượt. | `CheckoutPage.tsx`, bộ chọn và gỡ mã, toàn bộ báo giá, kết quả thanh toán và chi tiết đơn. |
| [Mạnh · 03](03-nguyen-thanh-manh.md#khung-trang) | Nút thông báo, số chưa đọc, danh sách, thao tác đánh dấu, cách đóng và liên kết đích. Cung cấp khóa cần xóa khi đổi khách. | `AuthContext.tsx`, `StorefrontLayout.tsx`, `app/App.tsx`, CSS gốc, vị trí gắn nút và điều phối các lớp nổi. |
| [Mạnh · 03, sản phẩm](03-nguyen-thanh-manh.md#san-pham) | Liên kết `/products?release_id=…` từ ưu đãi và ví. | Lọc đúng SKU theo đợt, hiển thị giá niêm yết và điều hướng sản phẩm. |

<a id="vi-thong-bao"></a>

## Khuyến mãi, ví voucher và thông báo cá nhân

| Mức | Việc cần sửa | Nghiệm thu |
|---|---|---|
| P1 | **Khuyến mãi và ví.** Ngăn lỗi dữ liệu làm mất cả trang. Tách đang tải, chưa có ưu đãi, không khớp bộ lọc và lỗi dịch vụ. Loại đợt hết hạn khỏi “Sắp hết hạn”. | Thử 21 mã, bốn tab, đổi trang, hết lượt, kết thúc sớm và phản hồi sai cấu trúc. Luôn giữ khung trang cùng lối đi tiếp hoặc **Thử lại**. |
| P1 | **Thông báo cá nhân.** Backend đã có API, Storefront còn thiếu lối mở. Cung cấp nút có số chưa đọc và hộp thư truy cập được bằng chuột, chạm, bàn phím. | Đọc một mục chỉ giảm số chưa đọc một lần. Lỗi ghi vẫn giữ đúng trạng thái. Mở đúng ví hoặc đơn. Đổi từ A sang B khi đang tải không lộ nội dung hay số đếm của A. |
| P2 | **Tên thẻ trình duyệt.** Khuyến mãi và Ví đang giữ tên trang trước, như “Đăng nhập” hoặc “Đơn hàng của tôi”. Đặt tiêu đề riêng ngay khi vào từng trang. | Xác nhận `document.title` lần lượt là “Khuyến mãi \| VeloAxis” và “Ví voucher \| VeloAxis”. Thử mở trực tiếp, đi từ menu, quay lại, tải lại ở 390 và 1440 px, kể cả lúc tải lỗi. |

### Bước 1. Sửa lỗi ví trắng trang và bàn giao hàm đọc ví

**Tái hiện** · Trong [bài kiểm thử ví](../../../tests/e2e/split/voucher-wallet-05.spec.ts), giữ phiên khách đã đăng nhập. Mở `/promotions`, bấm **Ví voucher của tôi**. Chặn `GET /me/vouchers?status=AVAILABLE&page=1&page_size=20` và lần lượt trả HTTP 200 với `[]`, đối tượng thiếu `counts`, rồi dữ liệu ví trống hợp lệ bên dưới. Chạy lại khi mở thẳng `/account/vouchers` và sau F5.

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "page_size": 20,
  "counts": { "AVAILABLE": 0, "HELD": 0, "USED": 0, "EXPIRED": 0 }
}
```

**Chỗ gây lỗi** · Trong `VouchersPage.tsx`, biểu thức `query.data?.counts[tab.status]` vẫn truy cập trạng thái khi `data` tồn tại nhưng thiếu `counts`. Kiểm tra một lần trước khi trả dữ liệu cho trang ví và checkout. Hai phản hồi sai phải vào trạng thái lỗi có **Thử lại**. Khi thử lại nhận JSON hợp lệ, hiện bốn tab có số 0 và đường đi nhận mã. Kiểm tra header và menu tài khoản vẫn dùng được trong cả ba lần, không có lỗi dựng trang trong `pageerror`.

- Đặt kiểm tra dữ liệu tại [features/vouchers/api.ts](../../../frontend/apps/storefront/src/features/vouchers/api.ts). Giữ cách gọi `fetchWallet(status, page)`. Nếu cần, hỗ trợ thêm kích thước trang và tín hiệu hủy tùy chọn để checkout tái sử dụng. Kiểm tra `items`, `total`, `page`, `page_size`, `counts` và dữ liệu từng thẻ trước khi hiển thị.
- Với `GET /me/vouchers`, các tab **Dùng được**, **Đang giữ theo đơn**, **Đã dùng**, **Hết hạn** dùng số toàn ví từ `counts.AVAILABLE`, `HELD`, `USED`, `EXPIRED`. Đổi tab về trang 1. Thử 21 mã khả dụng ở cỡ trang 20, trang hai còn đúng một mã. Sau khi trạng thái đổi, bảo đảm khách vẫn ở trang hợp lệ.
- Hiện ví dùng khóa bắt đầu bằng `["vouchers"]`, checkout dùng `["me","vouchers"]`. Bàn giao cho Dương hàm tạo khóa chung trong `features/vouchers/`. Có thể dùng `["vouchers", customerId, "page", status, page, pageSize]` cho từng trang và `["vouchers", customerId, "checkout", "AVAILABLE"]` cho danh sách gộp. Làm mới theo `["vouchers", customerId]` sau khi nhận, giữ, dùng, hủy hoặc trả lượt. Mạnh dọn dữ liệu theo phiên. Bin hủy truy vấn cũ, bỏ phản hồi muộn và đóng phần chi tiết riêng khi đổi khách.
- Dùng mã thứ 21 để kiểm tra bàn giao. Cho ví có 20 mã ở trang đầu và một mã còn lại ở trang sau. Dương phải thấy mã cuối ở checkout dù đọc 20 hay 100 dòng mỗi lần. Nếu trang sau lỗi, cho thử lại và tránh trả một danh sách thiếu dưới dạng thành công. Kiểm tra cùng `id` trên thẻ đã chọn và `voucher_id` gửi báo giá.

| Phản hồi thử | Kết quả bắt buộc |
|---|---|
| 200 đúng cấu trúc, không có mã | Hiện trạng thái trống của tab, lối nhận thêm và đủ số đếm. Phân biệt chờ phiên với chờ tải ví. |
| 200 trả mảng cũ, thiếu `counts` hoặc thẻ sai cấu trúc | Giữ header, menu, lối về Khuyến mãi. Hiện lỗi trong vùng ví và cho thử lại. Hàm dùng chung phải báo lỗi cho checkout để tránh hiểu nhầm khách không có mã. |
| 401, 503 hoặc mất mạng | Hết phiên thì dùng luồng đăng nhập có đường quay lại. Lỗi tạm thời giữ phiên và có **Thử lại**. Không tự hiển thị ví rỗng. |

### Bước 2. Nhận ưu đãi và mở đúng sản phẩm

Ở lần đo 390×844, phần quảng bá cao 626 px làm thông báo trống bắt đầu tận vị trí 1.032 px. Thử hai tình huống riêng ngay tại `PromotionsPage.tsx`. Với `GET /promotions` trả `[]`, hiện lý do và **Xem sản phẩm** ngay dưới tiêu đề. Khi API còn đợt nhưng bộ lọc loại hết kết quả, giữ bộ lọc và hiện **Xóa bộ lọc**. Khi tải lỗi, ưu tiên **Thử lại**.

1. Dùng `GET /promotions` cho đợt công khai. Trình bày mức giảm cố định hoặc phần trăm, trần, giá trị đơn tối thiểu, phạm vi, lượt và hạn theo giờ Việt Nam. “Sắp hết hạn” cần thời gian còn lại lớn hơn 0 và tối đa 7 ngày. Thử đúng 0 giây, đúng 7 ngày, hơn 7 ngày và quay lại tab sau khi hết hạn.
2. Khi không có đợt, thu gọn phần quảng bá để khách thấy hành động chính trong màn hình đầu ở 390×844 và 1440×900. Dùng lại `VoucherCard` và `VoucherConditions` cho trang ví và khuyến mãi. Kiểm tra nhãn phụ từng đo khoảng 4,34∶1, nâng độ tương phản chữ thường lên ít nhất 4,5∶1. Giữ tiền và điều kiện dễ đọc ở 320 px.
3. Khi khách vãng lai bấm **Thu thập**, giữ đường quay về `/promotions?focus=<release_id>` qua `return_to`. Sau đăng nhập đưa tiêu điểm về đúng thẻ. Gọi `POST /promotions/{release_id}/claim` qua [client dùng chung](../../../frontend/packages/api-client/client.ts) với `mutationHeaders`. Khóa nút trong lúc gửi. Nhận mới 201 hoặc đã có 200 đều hiện **Đã lưu** trên đúng thẻ, thông báo cho trình đọc màn hình và làm mới ví. Gặp 409 thì tải lại trạng thái, giải thích hết lượt hoặc hết hạn. Mất phản hồi thì kiểm tra lại trước khi gửi tiếp.
4. Phân biệt `release_id` dùng để lọc sản phẩm, `id` của lượt trong ví là `voucher_id` gửi khi đặt, `voucher_code` là mã cá nhân. `promo_code` có thể trống. Không đưa mã cá nhân hoặc email vào URL. Đợt `TARGETED` chỉ hiện trong ví đúng khách sau khi được cấp. Không thêm ô nhập mã khi chưa có hợp đồng tra cứu.
5. Tạm dừng hoặc hết lượt cấp mới vẫn có thể dùng mã đã nhận còn hiệu lực. Khi kết thúc sớm, đọc trạng thái từ API, kiểm tra `AVAILABLE` chuyển `EXPIRED` và `HELD` hoặc `USED` vẫn gắn đúng đơn. Mã riêng dẫn đến sản phẩm áp dụng theo quyền của phiên. Đơn cũ giữ mức giảm đã chốt.

### Bước 3. Bàn giao nút và hộp thông báo cho Mạnh

Trong `features/notifications/`, tách hàm gọi API, nút có nhãn **Thông báo** kèm số chưa đọc và danh sách thông báo. Cung cấp cho Mạnh cách truyền trạng thái mở, đóng và trả tiêu điểm. Mạnh gắn nút cạnh tài khoản trên header. Chỉ đọc dữ liệu sau khi xác định được phiên khách. Ở màn hình nhỏ, giữ tiêu đề và nút đóng trong tầm nhìn, cuộn riêng danh sách. Mỗi dòng có tiêu đề, nội dung ngắn, thời điểm và dấu chưa đọc kèm nhãn chữ.

- Dùng [API thông báo](../../../backend/app/modules/notifications/router.py). `GET /me/notifications?page=1&page_size=20` lấy tất cả. Thêm `unread=true` để lấy mục chưa đọc và dùng `total` của truy vấn đó cho số trên nút. Bỏ hẳn tham số `unread` khi chọn **Tất cả** vì `unread=false` chỉ trả mục đã đọc.
- Đánh dấu qua `PATCH /me/notifications/{notification_id}` với `{"read":true}` và CSRF. Chống bấm lặp. Giữ `read_at` đầu tiên, đồng bộ danh sách và số đếm khi lưu thành công. Nếu lỗi, giữ hoặc phục hồi trạng thái trước đó và cho thử lại. Email đã gửi không đồng nghĩa đã đọc.
- Chỉ mở `target_path` nội bộ hợp lệ tới `/account/vouchers` hoặc `/account/orders/{id}`. Đường dẫn lỗi, đơn không còn truy cập được hoặc 404 phải có lối quay lại, không lộ dữ liệu của khách khác. Đảm bảo Esc trả tiêu điểm về nút mở và hộp thông báo không tranh tiêu điểm với giỏ hay menu tài khoản.

| Thử ngay trên giao diện | Kết quả mong đợi |
|---|---|
| Khách A có 21 thông báo chưa đọc, mở trang đầu 20 dòng | Nút hiện 21. Đổi qua **Chưa đọc**, mở trang sau vẫn thấy mục cuối. Khi đang tải, giữ trạng thái chờ riêng. Lỗi đọc có nút thử lại. |
| Bấm hai lần vào cùng một mục chưa đọc, sau đó quay lại | Chỉ một lần ghi thành công, số còn 20 và mục đã đọc vẫn xuất hiện trong **Tất cả**. Nếu trang cuối vừa hết mục, quay về trang hợp lệ. |
| Ép PATCH trả 503 rồi thử lại | Lần lỗi vẫn giữ mục chưa đọc và số đếm cũ. Lần thành công mới cập nhật. Mở mục đã đọc không trừ lần nữa. |
| Chuyển A → B khi danh sách hoặc PATCH của A còn chờ | Đóng hộp cũ, xóa số của A, chỉ tải theo B. Trả phản hồi của A sau cùng, giao diện B phải giữ nguyên. Thử B có ví và hộp thư đều trống. |

## Kiểm thử và bàn giao

- Mở rộng [voucher-wallet-05.spec.ts](../../../tests/e2e/split/voucher-wallet-05.spec.ts) với dữ liệu sai định dạng, chuyển trang và đổi phiên. Thêm `tests/e2e/specs/notifications.spec.ts` cho số chưa đọc, đích mở, ghi lỗi, bấm lặp và phản hồi đến muộn. Chạy [vouchers-live.spec.ts](../../../tests/e2e/specs/vouchers-live.spec.ts) bằng [cấu hình voucher](../../../tests/e2e/playwright.vouchers.config.ts) với PostgreSQL cô lập.
- Bin chủ trì luồng **nhận mã → mở ví → lọc đúng SKU → áp hoặc gỡ mã → xem đơn → mở thông báo** cùng Dương và Mạnh. Thử cả hai loại giảm, khách được tặng riêng, đợt tương lai, hết lượt và kết thúc sớm. Kiểm tra cùng mã ở trang hai của ví và checkout, mức giảm đã lưu trên đơn và số đếm sau khi đổi người.
- Dùng API thực trong ứng dụng và dữ liệu kiểm thử riêng cho ca ghi. Không đưa dữ liệu mẫu vào giao diện phát hành. Giữ TypeScript strict, dùng client đã sinh. Báo phần thiếu hợp đồng cho đầu mối API. Không sửa tay client, chạy migration, tạo dữ liệu trên DB chung hoặc triển khai.
- Kiểm tra 320, 390, 768 và 1440 px, bàn phím và chạm. Báo cáo kết quả từng luồng, phần giả lập, thiết bị thật đã thử, ca chưa kiểm chứng và liên kết PR. Đính kèm ảnh trước/sau đã che thông tin riêng vào PR.

**Chạy kiểm thử** · Từ thư mục gốc repo, làm theo [hướng dẫn chạy local](../../development/local-setup.md) nếu chưa cài phụ thuộc. Chạy lệnh thứ hai sau khi thêm tệp kiểm thử thông báo.

```bash
npm --prefix tests/e2e test -- --config=playwright.split.config.ts voucher-wallet-05.spec.ts
npm --prefix tests/e2e test -- --config=playwright.config.ts notifications.spec.ts
make test-web-split
make check
```

Riêng ca nhận mã qua FastAPI, chạy lệnh dưới khi `VOUCHERS_E2E_DATABASE_URL` trỏ tới PostgreSQL trên máy kiểm thử, database `veloaxis_vouchers04_e2e_test`. [Tập lệnh chuẩn bị](../../../backend/scripts/prepare_vouchers_e2e.py) sẽ tạo dữ liệu kiểm thử. Nếu chưa có DB cô lập, ghi rõ ca này chưa chạy và vẫn bàn giao kết quả các ca giả lập.

```bash
npm --prefix tests/e2e test -- --config=playwright.vouchers.config.ts vouchers-live.spec.ts
```
