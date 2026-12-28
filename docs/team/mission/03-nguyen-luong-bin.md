# 03 · Nguyễn Lương Bin — Giỏ hàng, đặt hàng, thanh toán và vận hành đơn

**Deadline 1** · **18h00 ngày 29/12/2026** (giờ Việt Nam)

**Nhánh** · `feature/03-nguyen-luong-bin-cart-orders-payments` từ `dev`

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/03-nguyen-luong-bin-rp.md`

**Phạm vi** · `backend/app/modules/cart/`, `checkout/`, `pricing/`, `orders/`, `payments/`, `backend/app/jobs/order_expiry.py` và `backend/app/integrations/stripe/`. Giữ một đầu mối sửa các router, schema và dịch vụ đơn hàng. Nên chia thành các PR nối tiếp theo các phần dưới đây.

## Đọc trước

- [Nguyễn Lương Bin · 02](../report/02-nguyen-luong-bin-rp.md) — xác minh email. [Nguyễn Lương Bin · 01](../report/01-nguyen-luong-bin-rp.md) — đơn của khách và thanh toán tiếp.
- [Trần Nguyễn Thanh Dương · 02](../report/02-tran-nguyen-thanh-duong-rp.md) — giỏ cục bộ và checkout. [Võ Hoàng Định · 03](../report/03-vo-hoang-dinh-rp.md) — địa chỉ, quyền xem và hủy đơn.
- [Phan Văn Khánh · 03](../report/03-phan-van-khanh-rp.md) — Stripe Checkout, webhook và đối soát. [Võ Hoàng Định · 04](../report/04-vo-hoang-dinh-rp.md) — giữ và sử dụng voucher.
- [Hợp đồng giỏ hàng](../../architecture/api-design.md#gio-hang), [ERD hiện hành](../../architecture/erd-v7/ERD-v7.md) và [tích hợp thanh toán](../../architecture/integration-design.md).

## Phối hợp và bàn giao

- Nhận điều kiện bán từ Dũng, dữ liệu người nhận và email xác minh từ Dương, tồn kho từ Khánh, voucher và gửi thư từ Định. Đối chiếu giá, tồn và ưu đãi cho cả mua ngay lẫn đặt từ giỏ.
- Giữ cùng đầu mối sửa `orders/customer_router.py`, `orders/schemas.py` và `orders/service.py`. Cung cấp cho Dương truy vấn đơn theo ID khách và hàm gỡ phân công Staff. Khánh cần số tiền và thời điểm thu thực tế. Mạnh nhận trạng thái đơn qua dịch vụ chỉ đọc.
- Kiểm thử migration COD trên DB cô lập trước khi nối API. Với Stripe, không dùng redirect làm bằng chứng thu tiền. Ghi rõ hợp đồng Function và thay đổi schema cần thiết để đóng phiên, đối soát hoặc hoàn tiền. Khi đã thu tiền, chuyển sang đối soát thay vì tự hủy.
- Khi giao thất bại, báo Định gửi thư và phối hợp quyết định hoàn lượt voucher. Khánh chỉ cộng tồn sau khi kho kiểm nhận. Không ghi thẳng vào bảng kho hay tự gửi email trong giao dịch.

## Công việc theo thứ tự thực hiện

### Kiểm tra đầu vào khi báo giá và tạo đơn

| Ưu tiên | Vấn đề | Cần sửa |
|---|---|---|
| Làm trước | Chưa xác minh email vẫn đặt hàng được. | Bắt buộc tài khoản khách hàng đã xác minh email (`email_verified_at IS NOT NULL`) trước khi cho phép tạo đơn (`POST /api/v1/orders`). |
| Làm trước | Cho phép sử dụng email tùy ý hoặc email giả khi đặt hàng. | Không nhận email tùy ý từ client để làm email nhận thông báo đơn hàng. Luôn lấy email đã xác minh từ hồ sơ khách hàng hiện tại để lưu snapshot trên đơn. |
| Làm trước | Cho phép số điện thoại người nhận không hợp lệ. | Dùng chung bộ kiểm tra của hồ sơ và sổ địa chỉ cho `recipient.phone`. Chấp nhận số Việt Nam hợp lệ bắt đầu bằng `0` hoặc `+84`. Chuẩn hóa trước khi lưu và trả `422` nếu không hợp lệ. |
| Làm trước | Cho phép thiếu tỉnh, thành phố, phường, xã. | Bắt buộc đầy đủ `province_code`, `ward_code` hợp lệ (đối chiếu danh mục địa giới hành chính 2 cấp) và địa chỉ chi tiết khi tạo đơn. Trả `422` nếu thiếu hoặc sai mã. |
| Làm trước | Sản phẩm thuộc danh mục đã ẩn vẫn đặt được. | Dùng chung điều kiện hiển thị công khai của Catalog tại báo giá (`POST /api/v1/checkout/quote`) và đặt hàng (`POST /api/v1/orders`). Từ chối bằng `409 PRODUCT_UNAVAILABLE` nếu sản phẩm, SKU hoặc danh mục đã bị ẩn/ngừng bán. |

### Xác nhận thu tiền và xử lý giao dịch Stripe

| Ưu tiên | Vấn đề | Cần sửa |
|---|---|---|
| Làm trước | Đơn COD hoàn tất nhưng thanh toán vẫn `PENDING`. | [Ràng buộc hiện tại](../../../infrastructure/postgres/Createdb.sql#L623) chỉ cho phép Stripe. Trước khi sửa API, cập nhật ERD, schema và migration để hỗ trợ khoản thu COD. Chỉ khi có xác nhận đã thu đủ tiền mới ghi `SUCCEEDED`, `paid_amount`, `paid_at` và `settled_payment_id` trong cùng giao dịch. Không suy ra đã thu tiền từ `COMPLETED`. |
| Tiếp theo | Thiếu thông báo xác nhận thu tiền COD. | Khi đơn COD đã hoàn tất và có xác nhận thu đủ tiền, ghi đúng một yêu cầu vào `email_outbox` trong cùng giao dịch ghi nhận điều kiện cuối cùng. Worker chỉ gửi thư sau khi giao dịch đã commit thành công. |
| Tiếp theo | Stripe có thể đã tạo phiên nhưng backend bị gián đoạn trước khi lưu `session_id`. Tạo lại ngay có thể dẫn đến hai phiên cho một đơn. | Xử lý rõ trường hợp lần thử thanh toán bị gián đoạn trước khi lưu `session_id` (đánh dấu `REVIEW_REQUIRED`, hỗ trợ đối soát/liên kết lại theo `intent_id` hoặc metadata đơn hàng, không tự đoán trạng thái). |
| Tiếp theo | Khi hủy đơn hoặc hết thời gian giữ hàng, khách có thể vẫn còn phiên Stripe đang mở. | Khi hủy hoặc hết hạn đơn, gọi `inspect_checkout_session` ngoài khóa DB. Nếu phiên còn mở và chưa thu tiền, gọi `expire_checkout_session` rồi kiểm tra lại. Chỉ hủy hoặc cho đơn hết hạn và nhả kho, voucher khi xác nhận phiên đã đóng và chưa thu tiền. Nếu kết quả chưa rõ, giữ nguyên đơn, tồn kho và voucher để đối soát. |
| Tiếp theo | Chưa có luồng hoàn tiền cho đơn đã thanh toán. | Với đơn Stripe đủ điều kiện hoàn tiền, dùng cùng khóa chống lặp cho các lần thử lại của một yêu cầu. Lưu mã hoàn tiền, số tiền, người yêu cầu và lịch sử đối soát. Chỉ ghi `REFUNDED` khi Stripe xác nhận thành công. Nếu chưa rõ kết quả, đối soát yêu cầu cũ trước khi xử lý tiếp. |

### Giỏ hàng

Đã có [hai bảng `carts` và `cart_items`](../../architecture/erd-v7/ERD-v7.md) và [ORM](../../../backend/app/modules/cart/models.py). [Storefront](../../../frontend/apps/storefront/src/features/cart/cart.ts) vẫn lưu giỏ trong `localStorage`. Khi đổi thiết bị, khách chưa thể tải lại giỏ đã lưu trên trình duyệt cũ. Backend còn thiếu bảy API theo [hợp đồng giỏ hàng](../../architecture/api-design.md#gio-hang).

- **Quyền và đồng bộ** — Chỉ phiên Customer được thao tác trên giỏ của mình. Không lấy ID khách từ client. Guest dùng giỏ cục bộ. Xóa cache tài khoản khi đăng xuất. Kiểm tra `X-Cart-Version` khi ghi, trả `409` nếu hai thiết bị sửa cùng phiên bản. Không cộng trùng khi thử lại.

| Ưu tiên | Thao tác và API còn thiếu | Kết quả cần đạt |
|---|---|---|
| Tiếp theo | **Xem giỏ hàng** `GET /me/cart` | Trả phiên bản, từng SKU, ảnh, giá hiện tại, số lượng, trạng thái chọn, lý do không thể mua và tạm tính các dòng hợp lệ đã chọn. Giỏ chưa tạo trả rỗng, phiên bản 0. |
| Tiếp theo | **Thêm sản phẩm** `POST /me/cart/items` | Thêm SKU hoặc cộng số lượng vào dòng trùng. Cùng mẫu khác màu hoặc cỡ là các SKU riêng. Kiểm tra tồn và giới hạn 1–10 mỗi SKU, báo lỗi thay vì tự cắt số lượng. |
| Tiếp theo | **Sửa số lượng hoặc chọn từng dòng** `PATCH /me/cart/items/{variant_id}` | Đặt số lượng tuyệt đối hoặc đổi trạng thái chọn. Cho phép giảm số lượng, bỏ chọn khi thiếu tồn. |
| Tiếp theo | **Xóa một dòng** `DELETE /me/cart/items/{variant_id}` | Xóa một dòng của chính mình, kể cả SKU đã bị ẩn hoặc ngừng bán. |
| Tiếp theo | **Chọn hoặc bỏ chọn tất cả** `PATCH /me/cart/selection` | Chọn toàn bộ dòng hợp lệ hoặc bỏ chọn tất cả. |
| Tiếp theo | **Xóa toàn bộ giỏ** `DELETE /me/cart` | Xóa toàn bộ dòng sau khi xác nhận, giữ giỏ và cập nhật phiên bản khi có thay đổi. |
| Tiếp theo | **Gộp giỏ sau đăng nhập** `POST /me/cart/merge` | Khi đăng nhập, gộp giỏ khách vãng lai. Trùng SKU thì lấy số lượng lớn hơn và giữ lựa chọn của tài khoản. Chỉ xóa dòng cục bộ đã đồng bộ, báo rõ dòng bị từ chối. |

### Nối giỏ hàng với luồng đặt hàng

- **Báo giá và tạo đơn** — Giỏ không giữ tồn hoặc tiêu voucher. Với đơn từ giỏ, `POST /checkout/quote` và `POST /orders` phải đối chiếu phiên bản, dòng đã chọn, giá, tồn, danh mục và voucher. Không âm thầm bỏ qua dòng đã chọn nhưng không còn hợp lệ.
- **Sau khi đặt** — Tạo đơn, giữ tồn và xóa đúng dòng đã đặt trong cùng giao dịch. Tạo đơn thất bại phải giữ nguyên giỏ. Gửi lại cùng khóa tạo đơn không xóa hàng vừa thêm. Thanh toán lỗi sau khi đã tạo đơn thì tiếp tục trên đơn cũ. Mua ngay không sửa giỏ.

### Phân quyền, phân công, hủy đơn và giao hàng

| Ưu tiên | Vấn đề | Cần sửa |
|---|---|---|
| Tiếp theo | API chi tiết đơn dùng chung cấu trúc phản hồi cho khách, Staff và Admin dù mỗi vai trò cần xem dữ liệu khác nhau. | Tách riêng DTO đơn hàng theo vai trò: Customer chỉ thấy thông tin đơn cá nhân, Staff chỉ thấy dữ liệu vận hành/giao hàng được phân công (không lộ chi tiết giao dịch nhạy cảm), Admin thấy đầy đủ thanh toán, email và đối soát. |
| Tiếp theo | Chưa phân biệt lý do công khai và ghi chú nội bộ. | Tách lý do công khai khỏi ghi chú nội bộ của Staff/Admin trong lịch sử và DTO đơn hàng. API khách hàng, email và thông báo gửi khách chỉ dùng nội dung công khai. |
| Tiếp theo | Cho phép thay đổi phân công sau khi đơn hoàn tất. | Chặn thay đổi nhân viên phụ trách (`PATCH /api/v1/admin/orders/{id}/assignment`) khi đơn đã ở trạng thái kết thúc (`COMPLETED`, `CANCELLED`, `EXPIRED`) bằng `409`. |
| Tiếp theo | Thiếu lý do hủy đơn do người thao tác cung cấp. | Staff chỉ báo sự cố hoặc đề nghị hủy đơn được giao. Chỉ Admin được hủy theo nghiệp vụ vận hành và phải nhập lý do. Khách có thể ghi lý do khi tự hủy đơn đủ điều kiện. Lưu người hủy và lý do trong lịch sử và nhật ký. Tách ghi chú nội bộ khỏi lý do hiển thị cho khách. |
| Tiếp theo | Thiếu quy trình giao hàng thất bại và hoàn kho. | Ghi lịch sử giao thất bại và phân biệt giao lại với hoàn hàng. Chỉ cộng lại tồn bán được qua module `inventory` sau khi kho xác nhận đã nhận lại và kiểm tra hàng. Ghi nhận đúng một lần theo số lượng đạt yêu cầu. |
| Tiếp theo | Thiếu quy tắc xử lý voucher khi giao hàng thất bại. | Thống nhất quy tắc giữ nguyên đã dùng hay hoàn lượt voucher về ví khách khi đơn giao thất bại, áp dụng nhất quán giữa `orders` và `vouchers` trong cùng transaction. |

### Địa chỉ đã lưu, lịch sử gửi thư và kiểm thử hồi quy

| Ưu tiên | Vấn đề | Cần sửa |
|---|---|---|
| Sau cùng | Chưa hỗ trợ đặt hàng trực tiếp bằng ID địa chỉ đã lưu. | Hỗ trợ nhận `address_id` (thuộc sở hữu khách hàng) trong `POST /api/v1/checkout/quote` và `POST /api/v1/orders` để lấy trực tiếp snapshot người nhận và địa chỉ từ `customer_addresses`. |
| Sau cùng | Chưa có tổng hợp trạng thái gửi email trong chi tiết quản trị. | Bổ sung danh sách/tóm tắt trạng thái gửi email (`email_outbox`, `email_attempts`, số lần thử, lỗi gần nhất) trong `GET /api/v1/admin/orders/{id}`. |
| Sau cùng | Thiếu kiểm thử hồi quy xuyên suốt luồng đặt hàng, thanh toán và xử lý đơn. | Viết kiểm thử đơn vị và tích hợp cho email, điện thoại, mã địa giới, địa chỉ đã lưu, danh mục ẩn, thu và đối soát COD/Stripe, hoàn tiền, dữ liệu theo vai trò, phân công, hủy đơn, giao thất bại, hoàn kho, voucher và email. Kiểm tra cả doanh thu sau xác nhận thu tiền. |

Nhóm đơn hàng kiểm thử từ lúc tạo đơn đến khi xác nhận thu tiền. Nhóm báo cáo kiểm tra số tiền đó có được tính đúng một lần trên dashboard và trong câu trả lời của trợ lý Admin hay không.

## Nghiệm thu

- Kiểm thử hai thiết bị sửa giỏ, mua một phần, tranh SKU cuối, địa chỉ sai chủ, email chưa xác minh, danh mục bị ẩn, webhook đến khi hủy, mất phiên, hoàn tiền lặp, phân quyền và giao trả một phần. Đối chiếu tồn, voucher, email và doanh thu trước và sau mỗi ca. Dùng Stripe giả lập trong CI.
- Thử cả hai thứ tự giao hàng và xác nhận thu COD, kể cả khi nhận sự kiện lặp. Kiểm tra cập nhật giỏ chỉ tăng phiên bản một lần khi dữ liệu thực sự thay đổi. Khi gộp giỏ, chỉ xóa dòng cục bộ đã đồng bộ thành công.

## Khi mở PR vào `dev`

- API viết tắt dùng tiền tố `/api/v1`. Làm theo thứ tự ưu tiên trong nhiệm vụ, xác minh các ca còn nghi vấn. Giữ nguyên đăng nhập, đăng ký. Phần rà soát toàn hệ thống về sự cố và nhật ký làm sau.
- Chỉ sửa module được giao. Thống nhất đầu vào, kết quả và lỗi với bên sử dụng trước khi tích hợp. Bên khởi tạo quản lý giao dịch, hàm được gọi dùng chung phiên DB và không tự commit.
- Báo đầu mối tích hợp các thay đổi chung trong `backend/app/` ở `api/router.py`, `db/registry.py`, `core/config.py`, `jobs/__main__.py` và các file cấu hình mẫu. Phối hợp thứ tự migration, ERD, `Createdb.sql`, tài liệu API và kiểm thử hợp đồng. Không tự chạy migration trên DB chung hoặc đưa thông tin xác thực vào PR.
- Viết test theo chức năng trong file riêng trên DB cô lập. Bên cung cấp thử quy tắc nội bộ, bên gọi thử cả luồng, gồm truy cập sai quyền, yêu cầu lặp, thao tác đồng thời và mất kết nối khi có liên quan.
- Cập nhật nhánh từ `dev`. Khi đổi API, chạy `make contracts`, đưa file sinh ra vào PR và kiểm tra bằng `make contracts-check`. Nếu xung đột, sinh lại từ các router đã hợp nhất. Chạy `make check` và ghi kết quả, ca chưa kiểm chứng và phần bàn giao trong báo cáo.
