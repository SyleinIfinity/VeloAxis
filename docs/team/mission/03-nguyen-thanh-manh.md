# 03 · Nguyễn Thành Mạnh — Tài khoản, đơn hàng, điều hướng và sản phẩm trên Storefront

**Phạm vi** · Mạnh phụ trách **frontend Storefront và kiểm thử giao diện**. Làm lần lượt tài khoản, hai thay đổi ở Đơn hàng của tôi, khung điều hướng, rồi trang chủ và sản phẩm. Các yêu cầu mới về hồ sơ và đơn hàng nằm trong cùng Mission 03.

**Phần Khánh phụ trách** · [Khánh 06](06-phan-van-khanh.md) xử lý ràng buộc email, lọc nhóm trạng thái, OpenAPI và client sinh từ hợp đồng. Mạnh chỉ nối frontend và kiểm thử giao diện. Giữ nguyên FastAPI, DB, migration, hợp đồng và mã sinh.

**Nhánh** · `feature/03-nguyen-thanh-manh-storefront` từ `origin/dev` mới nhất. Mốc đối chiếu ngày 30/12/2026 là `7326509`, sau khi ghép #37 của Bin và #38 của Dương. Tách thay đổi theo bốn bước dưới đây. Dùng `ChatWidget` hiện có nếu 02 chưa ghép. Không cần kéo nhánh riêng của thành viên khác.

**Bàn giao** · Mở PR riêng vào `dev` và cập nhật một [báo cáo theo mẫu](../report/README.md) tại `docs/team/report/03-nguyen-thanh-manh-rp.md` cho cả bốn bước. Chưa chốt hạn mới.

| Thứ tự | Kết quả cần bàn giao | Phát hiện ban đầu |
|---|---|---|
| [Phiên và tài khoản](#tai-khoan) | Hồ sơ mặc định chỉ xem, chỉnh sửa có chủ đích, email đã có chỉ đọc, đổi avatar, sửa biểu tượng mật khẩu, tìm và chọn địa giới trong cùng ô. Giữ các luồng đăng nhập và yêu thích. | 4 P1, 1 P2 ban đầu và yêu cầu về chế độ sửa, email |
| [Đơn hàng của tôi](#don-hang) | Gộp ba trạng thái vào tab **Lịch sử** và ẩn **Theo dõi đơn** khi đơn đã kết thúc ở cả danh sách và chi tiết. | Bổ sung sau #38 |
| [Khung và điều hướng](#khung-trang) | Mở nhanh các mục tài khoản, tìm kiếm và duyệt danh mục trên cả máy tính và điện thoại. | 1 P1, 1 P2 |
| [Trang chủ và sản phẩm](#san-pham) | Từ trang chủ, danh mục, yêu thích hoặc liên kết trực tiếp đều mở đúng biến thể, giá, ảnh và tồn. | 5 P1, 1 P2 |

**Cách kiểm tra** · 13 phát hiện ban đầu gồm 10 P1 và 3 P2 tại `c8fa798` ngày 29–30/12/2026. Các yêu cầu bổ sung về hồ sơ và đơn hàng cũng cần nghiệm thu trong 03. Kiểm tra lại trên nhánh mới. Nếu ca nào đã đạt, giữ hành vi và bổ sung bằng chứng. Dùng API thực trên ứng dụng và giả lập trong kiểm thử cô lập để tái hiện lỗi, phản hồi chậm hoặc dữ liệu hiếm.

## Các ca đã kiểm tra lại trên `7326509`

Chạy cục bộ với Chromium và API giả lập. Ưu tiên xử lý hai ca đầu khi sửa phiên, sau đó hoàn thiện theo thứ tự bàn giao.

| Cách tái hiện | Kết quả hiện tại | Điều kiện đạt |
|---|---|---|
| A mở `/products?release_id=<đợt riêng>`, vào tài khoản, đăng xuất rồi bấm Quay lại trong 30 giây. API giả lập chỉ trả sản phẩm khớp cho A. | Vẫn hiện kết quả lọc của A, không gọi lại `GET /products`. | Khách vãng lai hoặc B nhận kết quả theo quyền của mình. Không hiện thoáng qua kết quả cũ. Xem [quy tắc lọc ưu đãi](#loc-uu-dai). |
| Vào `/account/vouchers` khi `GET /me` trả 503. | Bị chuyển sang `/login`. | Giữ URL, báo chưa xác minh được phiên và cho thử lại. Khi máy chủ trả 401 mới yêu cầu đăng nhập. |
| Mở `/account`, kiểm tra các trường và avatar. | Tên, điện thoại và email sửa được ngay. Avatar chỉ hiển thị, chưa có nút chọn tệp. | Bấm **Chỉnh sửa** mới sửa được tên và số điện thoại. Email đã có luôn chỉ đọc. Avatar có nút camera riêng. |
| Mở đăng nhập, đăng ký và thiết lập mật khẩu. | Bấm nút vẫn đổi kiểu ô nhập nhưng biểu tượng mắt co thành nét nhỏ. | Cả hai trạng thái của biểu tượng rõ ràng và có nhãn phù hợp ở từng ô. |
| Mở danh sách và chi tiết đơn `COMPLETED`. | Có chín tab tính cả **Tất cả**. Cả hai trang vẫn hiện liên kết theo dõi. | Còn bảy tab, giữ riêng **Hoàn tất**. Đơn hoàn thành chỉ hiện các thao tác còn phù hợp. |
| Mở thêm địa chỉ và gõ `da nang`. | Có hai ô tìm và hai ô chọn rời. | Mỗi cấp địa giới chỉ có một ô để tìm và chọn. |
| Rê chuột lên avatar đã đăng nhập. | Chưa có menu nhanh, bấm vào dẫn thẳng tới hồ sơ. | Menu mở bằng rê chuột, chạm hoặc bấm lần đầu. |
| Chọn **10 – 20 triệu** trong danh mục xe. | URL và API dùng `price_min=10000001`. | Cận dưới là `10000000`, cận trên là `20000000`. Giá đúng 10 triệu và 20 triệu đều có mặt. |

## Đọc trước

- [Nguyễn Lương Bin · 04](../report/04-nguyen-luong-bin-rp.md) — đối chiếu `NotificationButton`, các khóa truy vấn theo khách, đường dẫn quay lại đúng thẻ ưu đãi, nút **Dùng ngay** và hành vi của hộp thư khi nhấn Esc.
- [Trần Nguyễn Thanh Dương · 04](../report/04-tran-nguyen-thanh-duong-rp.md) — đối chiếu thao tác thêm hàng chờ xác thực, nhận địa chỉ từ biểu mẫu, xác minh lại người nhận, báo giá theo ví, lỗi giá đổi, đường về từ Stripe và các ca hồi quy khi đổi tài khoản ở thẻ khác. Phần [Đơn hàng của tôi](#don-hang) dưới đây thay quy tắc tách tám bộ lọc và hiển thị liên kết theo dõi ở bản 04.
- Nguyễn Thành Mạnh · [báo cáo 01](../report/01_nguyen_thanh_manh_rp.md) ghi nhận dữ liệu ở mốc cũ. Đối chiếu [nhiệm vụ 02](02-nguyen-thanh-manh.md) về phiên chat, vị trí widget và liên kết tới SKU trong lúc chờ báo cáo 02.
- Huỳnh Minh Dũng · [02](../report/02-huynh-minh-dung-rp.md), [03](../report/03-huynh-minh-dung-rp.md), [04](../report/04-huynh-minh-dung-rp.md), [05](../report/05-huynh-minh-dung-rp.md) — giao diện trang chủ, phiên OAuth, dữ liệu SKU công khai, ảnh và thời hạn URL.
- Trần Nguyễn Thanh Dương · [02](../report/02-tran-nguyen-thanh-duong-rp.md), [03](../report/03-tran-nguyen-thanh-duong-rp.md) — biểu mẫu địa chỉ dùng chung, số điện thoại, avatar, yêu thích và phiên khách khi bị khóa.
- Nguyễn Lương Bin · [02](../report/02-nguyen-luong-bin-rp.md), [03](../report/03-nguyen-luong-bin-rp.md) — OTP, liên kết tài khoản, xác minh, điểm chuyển từ SKU sang giỏ hoặc mua ngay, phân biệt trạng thái đơn với trạng thái hoàn tiền.
- Võ Hoàng Định · [04](../report/04-vo-hoang-dinh-rp.md), [05](../report/05-vo-hoang-dinh-rp.md) — lọc ưu đãi trên cùng SKU, ví phân trang và thông báo theo khách.
- [Đỗ Thành An · nhiệm vụ 05](05-do-thanh-an.md) — chuyển các trường hợp thiếu ảnh hoặc thông số theo SKU cho người phụ trách nhập liệu Admin.
- [Thiết kế Storefront](../../design/storefront-design.md), [hệ thống thiết kế](../../design/design-system.md), [API](../../architecture/api-design.md), [phân quyền](../../architecture/api-permissions.md) và [OpenAPI](../../../contracts/openapi/openapi.json). Các API viết gọn dùng tiền tố `/api/v1`.

## Phạm vi và phối hợp

Các tệp giao diện dưới đây tính từ [Storefront](../../../frontend/apps/storefront/src/). `packages/` tính từ [frontend/packages](../../../frontend/packages/). Phân biệt đang tải, không có dữ liệu, hết hàng và dịch vụ gặp lỗi.

| Phần đã có trên `dev` | Mạnh phụ trách trong 03 | Giữ nguyên trách nhiệm của phần đã có |
|---|---|---|
| [ChatWidget](../../../frontend/apps/storefront/src/features/chatbot/ChatWidget.tsx) | Giữ điểm gắn, tín hiệu xác thực và khả năng mở đúng SKU từ liên kết. | [Mạnh · 02](02-nguyen-thanh-manh.md) xử lý tin, lịch sử, giao diện chat, API tư vấn và Backoffice. |
| [Chuông thông báo](../../../frontend/apps/storefront/src/features/notifications/NotificationButton.tsx), [ví](../../../frontend/apps/storefront/src/features/vouchers/api.ts) và khuyến mãi của Bin | Điều phối lớp mở trên header, dọn dữ liệu đúng chủ, giữ đích đăng nhập và lọc danh mục theo đợt. | Bin đã gắn chuông, xử lý số chưa đọc và hộp thư, nhận ưu đãi và phân trang ví. Giữ `features/notifications/`, `features/vouchers/`, `PromotionsPage.tsx` và `VouchersPage.tsx`. |
| [Giỏ](../../../frontend/apps/storefront/src/features/cart/CartDrawer.tsx), [địa chỉ giao hàng](../../../frontend/apps/storefront/src/features/checkout/DeliveryAddress.tsx) và [checkout](../../../frontend/apps/storefront/src/pages/checkout/CheckoutPage.tsx) của Dương | Cung cấp `useAuth()`, biểu mẫu trả đủ `Address`, SKU và số lượng, điểm gắn nút và ngăn giỏ. | Dương đã xử lý đồng bộ giỏ, chọn người nhận, đọc ví qua `walletKeys.checkout` và `fetchAvailableVouchers`, tính lại báo giá, đặt đơn và làm mới ví qua `refreshWallet`. Giữ `features/cart/`, `features/checkout/` và `pages/checkout/`. |
| Đơn hàng sau khi Dương bàn giao #38 | Mạnh sửa bộ lọc **Lịch sử**, điều kiện hiện **Theo dõi đơn** ở danh sách và chi tiết, kiểu hiển thị và phần gọi API danh sách liên quan. Giữ đường dẫn và tiêu điểm khi quay lại. | Giữ nghiệp vụ tạo đơn, hủy, mua lại, thanh toán, đối soát và dữ liệu tiến trình. Khánh cung cấp phần lọc nhóm trên máy chủ. |

Nếu gặp lỗi thuộc vùng đã bàn giao, ghi đường dẫn, bước tái hiện, yêu cầu API và kết quả mong đợi cho Khánh xử lý khi tích hợp. Không tự sửa chéo, đổi hợp đồng hoặc xử lý xung đột thay nhánh khác.

<a id="tai-khoan"></a>

## Phiên đăng nhập và tài khoản khách

**Tệp phụ trách** · `features/auth/`, `features/account/`, `layouts/AccountLayout.tsx`, `layouts/AuthLayout.tsx`, `layouts/account.css`, `pages/auth/` và ba trang `AccountPage.tsx`, `AddressesPage.tsx`, `FavoritesPage.tsx` trong `pages/account/`.

| Mức | Phần việc | Nghiệm thu |
|---|---|---|
| P1 | **Phiên, đăng nhập, đăng ký và khôi phục.** Giữ giao diện gọi `useAuth()` tương thích. Tách đang tải, khách vãng lai, đã đăng nhập và lỗi tạm thời. | Với `GET /me` trả 401, trang công khai vẫn xem được, trang cần tài khoản đưa về đăng nhập và giữ đích quay lại. Với 503, giữ trang và cho Thử lại. Lỗi `GET /auth/providers` có thông báo riêng, giữ lối đăng nhập thường. Không hiện “Đang tải sản phẩm” lúc chờ tài khoản. |
| P1 | **Sổ địa chỉ.** Dùng chung [AddressForm](../../../frontend/apps/storefront/src/features/account/AddressForm.tsx) và [LocationSelector](../../../frontend/apps/storefront/src/features/account/LocationSelector.tsx) ở tài khoản và khi thêm từ checkout. Dùng `GET /locations`. | Đúng hai ô địa giới, mỗi ô vừa gõ vừa chọn. Gõ `da nang` tìm được Đà Nẵng, chọn bằng chạm hoặc ↑ ↓ Enter. Xóa hoặc đổi tỉnh phải bỏ phường cũ. Không lưu chuỗi tự gõ chưa chọn. Giữ dữ liệu khi lỗi, nút Lưu vẫn dùng được trên điện thoại. Trả đủ `saved(address)` sau khi lưu. |
| P1 | **Khả năng đọc.** Sửa mục đang chọn bị trắng chữ trên nền trắng khi rê chuột, nhãn OTP, mật khẩu, lỗi và tiêu điểm. Thu gọn menu tài khoản ở màn hình hẹp. | Đọc được tên mục và nhận ra mục đang chọn ở mọi trạng thái. Chữ thường đạt tối thiểu 4,5∶1 trên nền thực. Tab được qua biểu mẫu, lỗi đầu tiên nhận tiêu điểm. |
| P1 | **Hồ sơ.** Tách chế độ xem và chỉnh sửa theo [quy tắc hồ sơ](#ho-so). | Chỉ bấm **Chỉnh sửa** mới nhập được họ tên và điện thoại. Hủy không gửi yêu cầu. Email đã có không thể chỉnh sửa. |
| P1 | **Avatar.** Đặt nút camera có tên **Đổi ảnh đại diện** trên ảnh hoặc chữ cái mặc định. Cho chọn tệp, xem trước, xác nhận thay ảnh, hủy hoặc gỡ ảnh. | Dùng `POST /media` với `purpose=AVATAR`, rồi `PATCH /me/avatar` với `asset_id`, gỡ bằng `asset_id=null`. Khi lỗi giữ ảnh cũ. Khi thành công cập nhật cả hồ sơ và header, gỡ về chữ cái. Thử JPEG, PNG, WebP, tệp quá 5 MiB hoặc 25 triệu điểm ảnh. Backend dọn ảnh cũ. |
| P2 | **Yêu thích.** Giữ lối xem sản phẩm khi danh sách trống, cho hoàn tác bỏ lưu và dùng chung [bộ chọn SKU của trang sản phẩm](#san-pham). | Thử có hàng, hết hàng, danh mục ẩn, bỏ lưu lỗi và hoàn tác. Mở lại vẫn đúng món, đúng SKU, không nhân đôi dòng. |

### Đổi phiên mà không lẫn dữ liệu

[AuthContext](../../../frontend/apps/storefront/src/features/auth/AuthContext.tsx) hiện dùng `query.data ?? null` và `query.isPending`. [fetchMe](../../../frontend/apps/storefront/src/features/auth/api.ts) trả `null` cho 401 và ném lỗi khi dịch vụ hỏng. Hiện lỗi tải đầu có thể bị hiểu là khách vãng lai. `setUser` và `logout` còn thiếu nhóm thông báo, còn lần tải lại `/me` có thể đổi chủ mà không đi qua `setUser`.

1. Giữ `AUTH_ME_QUERY_KEY`, `user`, `isLoading`, `setUser`, `refreshUser` và `logout` tương thích. Bổ sung trạng thái lỗi và **Thử lại** cho lần chưa xác nhận được chủ. Khi chờ hoặc gặp 503, không cho đồng bộ nhầm vào giỏ khách, không chuyển sang đăng nhập hay để trang kẹt ở khung tải. Danh mục công khai vẫn dùng được.
2. Xử lý đổi chủ ở một nơi cho đăng nhập, đăng xuất, 401, bị khóa và dữ liệu tải lại. Thử tài khoản đổi ở thẻ khác rồi quay lại trước cả 30 giây cache. Phối hợp với lần kiểm tra chủ đã có trong checkout, tránh gọi lại `/me` trên mọi lần chuyển trang. Cập nhật ảnh hoặc tên cùng khách phải giữ nguyên giỏ, ví và hội thoại.
3. Khi chủ đổi, đóng menu và lớp dữ liệu riêng, hủy truy vấn cũ và dọn phần thuộc người trước. Dùng `inboxKeys.customer(id)` của [hộp thư](../../../frontend/apps/storefront/src/features/notifications/api.ts), `walletKeys.customer(id)` gồm cả trang ví và ví checkout, `["promotions", id]`, địa chỉ, yêu thích, đơn và báo giá. Đối chiếu cấu trúc khóa thật của từng nhóm, nhất là `["orders", …]`. Chặn phản hồi muộn của A ghi đè dữ liệu hoặc đăng xuất B. Không xóa toàn bộ bộ nhớ trình duyệt, giỏ khách, bản nháp hay khóa chống tạo đơn trùng.
4. Khi tài khoản chưa xác định, [CartSync](../../../frontend/apps/storefront/src/features/cart/serverCart.tsx) phải giữ được thao tác thêm đang chờ. Khi xác minh xong, thử cả 401 và khách đã đăng nhập, mỗi lần bấm chỉ thêm một lần vào đúng giỏ. Giữ thao tác trong cùng trang, ghi rõ giới hạn khi tải lại trình duyệt giữa lúc chờ.

<a id="ho-so"></a>

### Hồ sơ cá nhân, email và mật khẩu

Trong [AccountPage](../../../frontend/apps/storefront/src/pages/account/AccountPage.tsx), tách phần hiển thị khỏi dữ liệu đang sửa. Nút camera, sổ địa chỉ, liên kết đăng nhập và xác minh email có thao tác riêng.

| Trạng thái | Yêu cầu giao diện và dữ liệu |
|---|---|
| Vừa mở hoặc tải lại | Hiện thông tin dạng chỉ đọc. Đặt nút bút chì **Chỉnh sửa** cạnh tiêu đề hồ sơ, có tên cho trình đọc màn hình. Chưa hiện **Lưu thay đổi** hoặc **Hủy**. |
| Bấm **Chỉnh sửa** | Tạo bản nháp từ hồ sơ hiện tại, đưa tiêu điểm vào họ tên. Chỉ mở **Họ và tên** và **Số điện thoại**. Mã khách hàng và email đã lưu luôn chỉ đọc, kể cả tài khoản Google hoặc Facebook. |
| Bấm **Hủy** | Bỏ bản nháp, khôi phục thông tin vừa lưu, quay về chế độ xem và trả tiêu điểm cho **Chỉnh sửa**. Không gọi `PATCH /me`. |
| Bấm **Lưu thay đổi** | Chỉ gửi trường thay đổi trong `full_name`, `phone` qua [updateMeAccount](../../../frontend/apps/storefront/src/features/auth/api.ts). Không gửi khóa `email`, kể cả giá trị cũ, chuỗi rỗng hoặc `null`. Chặn gửi lặp. Thành công dùng phản hồi cập nhật hồ sơ và header rồi về chế độ xem. Khi lỗi giữ bản nháp, hiện lỗi tại trường và cho thử lại. |

- **Email đã có** · Hiện địa chỉ và trạng thái xác minh một lần. Gỡ ô nhập email, kiểm tra định dạng và cảnh báo đổi email khỏi form sửa hồ sơ. Giữ nút xác minh cho email chưa xác minh. Nếu phiên khác đã bổ sung email trước và API trả `409 EMAIL_READ_ONLY`, đọc lại `GET /me`, hiển thị email hiện tại và giữ phần tên, điện thoại chưa lưu.
- **Tài khoản chưa có email** · Giữ lối bổ sung email lần đầu riêng cho tài khoản mạng xã hội đang thiếu email. Chỉ hiện khi máy chủ xác nhận chưa có địa chỉ. Dùng luồng hiện có, xác minh xong quay lại checkout đúng SKU và số lượng. Sau khi đã có email, ẩn lối bổ sung. Không mở lại quyền đổi email trong hồ sơ.
- **Icon hiện và ẩn mật khẩu** · Sửa một lần ở [PasswordField](../../../frontend/packages/ui/PasswordField.tsx) và CSS liên quan. [storefront.css](../../../frontend/apps/storefront/src/storefront.css) ghi đè `display: grid` của `.eye-icon` trong [forms.css](../../../frontend/packages/design-tokens/forms.css). Gỡ xung đột, kiểm tra cả hình mắt và mắt gạch chéo. Từng ô bật tắt độc lập, giữ giá trị, nhãn **Hiện/Ẩn** và tiêu điểm. Thử đăng nhập, đăng ký, thiết lập, đổi, nhập lại và đặt lại mật khẩu bằng chuột, bàn phím và cảm ứng.

- **Đích trở về.** Dùng [returnPath](../../../frontend/apps/storefront/src/features/auth/returnPath.ts) cho `state.from` và `return_to`. Giữ tham số của đường dẫn nội bộ hợp lệ qua đăng nhập thường, OAuth và xác minh email. Thử `/promotions?focus=<id>`, `/products?release_id=<id>`, `/checkout?variant_id=<id>&quantity=2`, `/checkout/result/:id`, `/account/orders?order_id=<id>` và `/account/orders/:id/tracking`. Quay lại đúng thẻ ưu đãi, khách tự bấm nhận. Không tự gửi lại thao tác ghi hoặc mở đường dẫn ngoài.
- **OTP và liên kết.** Bỏ mã cũ khi đổi tài khoản hoặc khi bắt đầu lượt xác minh khác. Giữ hạn gửi lại của máy chủ. Liên kết khôi phục thiếu hoặc hết hạn có lối xin lại. Tách đăng nhập Google/Facebook khỏi liên kết trong hồ sơ, không cho gỡ cách đăng nhập cuối cùng. Giữ đường dẫn và lựa chọn mua khi xác minh email xong.
- **Địa chỉ và điện thoại.** Hồ sơ hiện một dòng địa chỉ mặc định hoặc **Chưa thêm** kèm **Thêm**. Sổ địa chỉ trống không dựng bản ghi mẫu. Mở form khi bấm **+** hoặc Sửa, giữ luồng chọn mặc định, xóa và tải lại. Dùng `type="tel"`, đối chiếu quy tắc trong [users/phone.py](../../../backend/app/modules/users/phone.py). Thử `0…`, `+84…`, khoảng trắng, sai độ dài, bỏ trống. Phân biệt số tùy chọn trong hồ sơ với số nhận hàng. Hiện đúng lỗi 422 kể cả `detail` dạng mảng ngay tại trường sai.

### Biểu mẫu dùng chung với checkout

- Dùng dữ liệu tỉnh kèm danh sách `wards` từ `GET /locations`. Giữ cách tìm không dấu của `locationSearchKey`. Khi đổi tỉnh, xóa cả mã phường và từ khóa phường cũ. Có trạng thái đang tải, rỗng, lỗi, thử lại và nhãn hỗ trợ bàn phím. Esc lần đầu đóng danh sách đang mở, giữ form và dữ liệu. Thử sửa địa chỉ cũ và thêm mới từ checkout trên màn hình 320 px.
- Giữ `saved(address): Promise<void>`. Truyền một lần bản ghi [AddressDTO](../../../backend/app/modules/users/account_schemas.py) do máy chủ trả về, đủ `id`, tên và điện thoại người nhận, địa chỉ chi tiết, mã và tên tỉnh/phường, `is_default` và `created_at`. Chờ nơi gọi xử lý xong rồi đóng. Khi lỗi hoặc khi đã đổi khách, tránh gọi callback với dữ liệu cũ.
- Sổ địa chỉ tải lại hồ sơ và danh sách. Ở checkout, `DeliveryAddress.added` đã cập nhật danh sách và chọn bản ghi vừa thêm. Thử lưu người nhận khác chủ tài khoản, đổi nội dung cùng ID hoặc xóa ở thẻ khác và quay lại đặt. Giữ cơ chế yêu cầu chọn lại, báo giá lại của Dương. Không lấy địa chỉ mặc định ghi đè lựa chọn của khách.

<a id="don-hang"></a>

## Đơn hàng của tôi

**Mạnh sửa frontend sau #38** · Tập trung vào [OrdersPage](../../../frontend/apps/storefront/src/pages/account/OrdersPage.tsx), [OrderDetailPage](../../../frontend/apps/storefront/src/pages/account/OrderDetailPage.tsx) và [orders.css](../../../frontend/apps/storefront/src/features/orders/components/orders.css). Giữ cách hiển thị tiến trình, chi tiết thanh toán và các thao tác nghiệp vụ đã bàn giao.

### Một tab Lịch sử cho ba trạng thái

Trên `/account/orders`, hiển thị bảy tab theo thứ tự **Tất cả · Chờ thanh toán · Đã xác nhận · Đang chuẩn bị · Đang giao · Hoàn tất · Lịch sử**.

- Chọn **Lịch sử** để xem ngay một danh sách chung gồm **Đã hủy** (`CANCELLED`), **Hết hạn** (`EXPIRED`) và **Đã trả hàng** (`RETURNED`). Xếp mới nhất trước, xen kẽ theo thời gian. Không chia thêm tab hoặc buộc khách chọn tiếp một trạng thái. **Hoàn tất** (`COMPLETED`) vẫn là tab riêng. **Tất cả** vẫn bao gồm mọi đơn.
- Mỗi thẻ và trang chi tiết giữ đúng nhãn trạng thái của đơn. **Lịch sử** chỉ là tên bộ lọc trên giao diện. Không thêm trạng thái đơn mới, không suy ra đã hoàn tiền từ `RETURNED`.
- Khi đổi tab hoặc từ khóa, về trang 1. Lưu bộ lọc, từ khóa và trang trên URL. Mở chi tiết rồi quay lại hoặc tải lại phải khôi phục đúng danh sách. Đường dẫn cũ lọc riêng một trong ba trạng thái đưa về **Lịch sử**. Sau khi đổi kích thước, xoay điện thoại hoặc tải phông, tab đang chọn phải nhìn thấy trọn vẹn.

**Hợp đồng của Khánh** · Khi chọn **Lịch sử**, gọi `GET /api/v1/orders?status_group=history&page=1&page_size=5` và thêm `q` khi tìm kiếm. Dùng `total` API trả về. Với tab khác bỏ `status_group`, chỉ gửi `status` nếu có lọc riêng. Gửi cả hai trả 422. Nối qua [accountApi.ts](../../../frontend/apps/storefront/src/features/orders/api/accountApi.ts) và [queries.ts](../../../frontend/apps/storefront/src/features/orders/api/queries.ts). Tách cache theo khách, bộ lọc, từ khóa và trang. Tránh lọc lại 5 đơn của **Tất cả**, ghép ba danh sách hoặc gửi `status=HISTORY`.

Trong Playwright, thử 7 đơn lịch sử xen kẽ, trang một có 5 đơn, trang hai có 2. Kiểm tra cả từ khóa ở trang hai và đổi khách. Nếu môi trường chưa chạy API mới, ghi rõ phiên bản được thử, tránh hiển thị nhầm toàn bộ đơn khi server cũ bỏ qua tham số. Chỉ dùng dữ liệu giả lập trong kiểm thử.

### Khi nào hiện Theo dõi đơn

Dùng chung một điều kiện theo `order.status` cho cả danh sách và chi tiết. Hiện tại biến `tracking` ở danh sách chỉ đổi kiểu nút, còn hai trang vẫn tạo liên kết theo dõi. Cần bỏ hẳn liên kết khỏi giao diện và thứ tự Tab khi hành động không còn phù hợp.

| Trạng thái đơn | Hành vi mong đợi |
|---|---|
| `COMPLETED` | Ẩn **Theo dõi đơn** và **Theo dõi đơn hàng →**. Giữ **Xem chi tiết**, ưu tiên **Mua lại** khi đủ điều kiện. Khách vẫn xem được tiến trình đã hoàn tất tại chi tiết. |
| `CANCELLED`, `EXPIRED`, `RETURNED` | Ẩn theo dõi ở mọi tab, kể cả **Tất cả**. Giữ chi tiết, lý do công khai và thông tin hoàn tiền nếu API có trả. |
| `CONFIRMED`, `PREPARING`, `SHIPPING` | Giữ lối theo dõi. Ưu tiên **Theo dõi đơn** khi đang giao. |
| `PENDING_PAYMENT` | Giữ hành vi hiện có cho đơn chờ, ưu tiên thanh toán khi API cho phép. Không suy ra đơn hoàn thành chỉ vì đã thanh toán. |

Khi tải lại dữ liệu và đơn chuyển từ `SHIPPING` sang `COMPLETED`, nút theo dõi phải biến mất mà không cần F5. Giữ đường dẫn theo dõi cũ để liên kết đã lưu vẫn mở được tiến trình của đúng chủ đơn.

<a id="khung-trang"></a>

## Khung trang, điều hướng và giao diện dùng chung

**Tệp phụ trách** · [StorefrontLayout.tsx](../../../frontend/apps/storefront/src/layouts/StorefrontLayout.tsx), `layouts/storefront/`, `app/App.tsx`, `main.tsx`, `styles.css`, `storefront.css`, `shop.css`, `shared/ui/States.tsx`, `shared/ui/icons.tsx`, `packages/design-tokens/` và `FormField.tsx`, `PasswordField.tsx`, `NewPasswordFields.tsx`, `States.tsx` trong `packages/ui/`.

| Mức | Phần việc | Nghiệm thu |
|---|---|---|
| P1 | **Điều hướng chung.** Với khách đã đăng nhập, rê chuột, chạm hoặc bấm lần đầu vào avatar mở menu ngay tại chỗ. Giữ menu khi di chuột từ avatar sang các mục. Tách xem tất cả xe khỏi nút mở danh mục con. | Từ trang sản phẩm vào thẳng **Hồ sơ** `/account`, **Sổ địa chỉ** `/account/address`, **Đơn hàng** `/account/orders`. Chỉ chuyển sau khi chọn. Người chưa đăng nhập còn lối đăng nhập. Danh mục con dùng được trên điện thoại. Hỗ trợ Enter, Space, Tab, Esc, bấm ngoài, `aria-expanded` và trả tiêu điểm. |
| P2 | **Tìm kiếm, trang 404 và chân trang.** Đổi nhãn Mở/Đóng, lấy tiêu điểm khi mở, giữ từ khóa khi tìm và cho Esc đóng hẳn. | Giữ liên kết đến nội dung chính và nút Khám phá sản phẩm ở 404. Mọi liên kết cuối trang bấm được khi có chat. Chỉ hiển thị chính sách giao lắp, chọn cỡ và đổi trả đã được duyệt. |

### Điều phối header sau #37 và #38

1. Tổ chức một chỗ quản lý tìm kiếm, danh mục xe, menu tài khoản và hộp thư. Mở mục mới thì đóng mục cũ. Chuyển trang, bấm ngoài hoặc Esc đóng đúng lớp. Esc trả tiêu điểm về nút mở. Khi đi từ avatar sang menu không bị mất menu. Lần bấm đầu sau khi rê chuột vẫn thấy lựa chọn. Khi dùng bàn phím hoặc chạm, không phụ thuộc vào hover.
2. Giữ một `NotificationButton` cạnh avatar, dùng `open` và `onOpenChange` có sẵn để điều phối hai chiều. Chỉ khách đã đăng nhập thấy chuông. Giữ tiêu điểm sau khi đánh dấu đã đọc, đường dẫn ví và chi tiết đơn theo quy tắc của hộp thư. Chuông và trang **Chưa đọc** đầu tiên đã dùng chung truy vấn. Không tạo thêm bộ đếm thời gian hay gọi lại API để tự đếm.
3. Giữ một `CartButton`, một `CartDrawer` và một `ChatWidget` tại layout chung, kể cả khi chuyển breakpoint. `CartSync` nằm trong `CartDrawer` và hoạt động cả khi giỏ đóng. Không gắn lại layout theo URL hoặc tạo thêm bản mobile. Dùng `useCartOpen` để đóng menu khi ngăn giỏ mở từ header hoặc thẻ sản phẩm. Trong hộp thoại giỏ và địa chỉ, phím Tab và thao tác chạm chỉ tác động vào hộp đang mở.
4. Thử mở hộp thư → avatar → tìm kiếm → thêm nhanh → đóng giỏ → quay lại sản phẩm. Kiểm tra menu không chồng, nhãn đúng trạng thái, các dòng đã chọn còn nguyên và chat cùng khách không mất tin. Thử lại bằng Tab, Enter, Space, Esc và màn hình cảm ứng.

### Quy tắc giao diện áp dụng cho mọi trang trong nhiệm vụ này

- Kiểm tra trên màn hình thực sau khi CSS được áp dụng. Độ tương phản của số lượng giỏ từng đo khoảng 3,22∶1, gợi ý tìm kiếm và OTP 3,3–3,4∶1. Chữ thường cần đạt tối thiểu 4,5∶1 trên nền thực. Sửa nền, chữ, liên kết và trạng thái mặc định, rê chuột, đang chọn, tiêu điểm, lỗi. Kiểm tra biến `--color-brand-hover`, `.cart-badge`, `.eye-icon`, `.field-error`, phông của `textarea` và nút hiện mật khẩu. Nhắm vùng chạm 44×44 px cho thao tác chính.
- Bố cục giỏ do `features/cart/cart.css` quản lý. Trong `shop.css`, rà lại hai chỗ có `.cart-line-end` đã hết dùng, gỡ riêng bộ chọn thừa và giữ `.cart-line-info` cùng các kiểu còn dùng. So lại giỏ ở 320 và 390 px. Tránh để CSS gốc thay đổi bố cục ví, hộp thư, checkout và các trang đơn.
- Tách CSS theo vai trò và theo tính năng. Tách các khối lặp như biểu mẫu, thẻ, bộ chọn SKU và trạng thái tải/rỗng/lỗi thành component có thể dùng lại. Dùng `packages/` cho phần thật sự chung giữa hai ứng dụng. Đổi thành phần dùng chung phải kiểm tra cả Backoffice. Không nhập CSS Admin hoặc Staff vào Storefront.

<a id="san-pham"></a>

## Trang chủ, danh mục và chi tiết sản phẩm

**Tệp phụ trách** · Ba trang `HomePage.tsx`, `CatalogPage.tsx`, `ProductDetailPage.tsx` trong `pages/storefront/`, `features/catalog/`, [ProductCard.tsx](../../../frontend/apps/storefront/src/shared/ui/ProductCard.tsx), [ProductImage.tsx](../../../frontend/packages/ui/ProductImage.tsx) và `catalog.ts`, `categories.ts`, `products.ts` trong `packages/domain/`.

| Mức | Phần việc | Nghiệm thu |
|---|---|---|
| P1 | **Trang chủ.** Đã thấy 12 danh mục cùng báo thiếu ảnh, giá xe Dahon tràn thẻ ở 390 px và mất chữ số giá khóa ABUS ở 320 px. | Thiếu ảnh thì dùng tên và biểu tượng gọn, giữ đúng liên kết. Để thẻ đủ rộng, tên và giá có thể tách dòng. Đọc đủ giá 8 chữ số và ký hiệu tiền kể cả khi tăng cỡ chữ. Ẩn khối ưu đãi khi thực sự trống. |
| P1 | **Đúng ảnh và thông tin.** Năm phụ kiện đang cùng dùng một ảnh. Dahon Mariner D8 và Giant Escape 2 Disc có thể hiện chung ảnh xe có giỏ. | Ưu tiên ảnh đúng SKU, sau đó ảnh chung của mẫu. Không lấy ảnh riêng của SKU khác. Đối chiếu ảnh trên thẻ, chi tiết, chat, yêu thích và giỏ. Phân biệt thiếu ảnh với tải lỗi. Chuyển danh sách SKU sai ảnh hoặc thiếu nguồn cho Dũng và An. |
| P1 | **Tìm và lọc.** Trên điện thoại, đưa số kết quả, Lọc và Sắp xếp lên đầu. Có lựa chọn màu, cỡ, nhãn gỡ riêng cho từ khóa, giá, hãng, danh mục, `color`, `size`, `release_id` và các điều kiện đang dùng. | Mở thẳng `?size=L`, gỡ cỡ nhưng giữ từ khóa. Xóa điều kiện tại trang xe vẫn giữ `kind=BIKE`. Xem tất cả là hành động riêng. Đổi lọc về trang 1. Quay lại hoặc tải lại giữ URL và lựa chọn. Thử tìm SKU, giá 700.000–800.000 ₫ và đúng hai cận 10–20 triệu. |
| P1 | **Lỗi từng phần.** Danh sách về 200 nhưng hãng về 503 từng làm mất cả sản phẩm. Tách truy vấn hãng, danh mục, sản phẩm và ưu đãi. Dùng lại kết quả danh mục ở header và trang chủ. | Hãng lỗi vẫn mở được sản phẩm, thử lại đúng vùng lỗi. Khi đang lọc lại, có trạng thái cập nhật và tránh thao tác theo kết quả cũ. Danh sách rỗng có lối gỡ lọc. |
| P1 | **Thẻ, chi tiết và SKU.** Thêm nhanh từng tự chọn mẫu rẻ nhất. Mở hai SKU cùng màu, cùng cỡ nhưng khác tùy chọn có thể hiện sai mẫu. Túi Topeak cỡ L từng ghi dung tích cỡ M. | Một cấu hình hợp lệ có thể thêm ngay. Nhiều cấu hình thì cho chọn. Nếu SKU rẻ nhất hết mà SKU khác còn, sản phẩm vẫn còn hàng. Không tự đổi SKU trong liên kết. Thử mã bị ẩn, hết hàng và tổ hợp không tồn tại. Mọi lối thêm giỏ, mua ngay, yêu thích đều giữ đúng lựa chọn. |
| P2 | **Tải ảnh.** Lần đo trước ghi nhận khoảng 10,23 MB ảnh khi cuộn hết danh mục. | Giữ tỉ lệ, đặt kích thước ảnh, ưu tiên ảnh đầu màn hình và tải dần ảnh ngoài vùng nhìn. Dùng `srcset` và `sizes` với kích thước ảnh thực có. Đo 3 lượt không cache ở 390 và 1440 px trên cùng dữ liệu. So trung vị byte ảnh trước và sau, kiểm tra ảnh chi tiết vẫn rõ khi phóng to. |

<a id="loc-uu-dai"></a>

### Từ ví và khuyến mãi đến đúng biến thể

1. [Thẻ khuyến mãi](../../../frontend/apps/storefront/src/features/vouchers/VoucherCard.tsx) và [Dùng ngay trong ví](../../../frontend/apps/storefront/src/pages/account/VouchersPage.tsx) đã mở `/products?release_id=<id>`. `parseFilter` và `liveCatalog.list` đã chuyển tham số sang `GET /products`. Bổ sung nhãn bộ lọc để gỡ riêng đợt, giữ điều kiện còn lại khi sắp xếp, phân trang và quay lại. Khi đợt hết hạn hoặc không có sản phẩm khớp, giải thích kết quả rỗng và cho bỏ lọc. Không tự chuyển sang tất cả sản phẩm.
2. [API danh mục](../../../backend/app/modules/catalog/router.py) lấy khách hiện tại. Theo [quy tắc khớp đợt](../../../backend/app/modules/vouchers/repository.py), kết quả với cùng `release_id` có thể khác theo người giữ voucher. [CatalogPage](../../../frontend/apps/storefront/src/pages/storefront/CatalogPage.tsx) đang dùng `["catalog", filter]`. Với truy vấn theo đợt, chờ xác định chủ, phân biệt cache theo khách hoặc khách vãng lai và loại kết quả cũ khi đổi phiên. Kiểm tra lại sau khi ví đổi trạng thái. Không làm chậm danh mục công khai thông thường.
3. Giữ dữ liệu `matched_variant_ids`, `has_voucher` và `variants[].public_release_ids` mà [bộ chuyển đổi hiện tại](../../../frontend/apps/storefront/src/features/catalog/api/live.ts) bỏ qua. Lấy giá, tồn và ảnh của tập SKU khớp. Thử hai biến thể của cùng mẫu, chỉ bản L áp dụng. Nếu API chỉ trả L, cả ảnh và tên phải tiếp tục mở đúng `variant_id` của L. Khi đổi sang M, không giữ nhãn ưu đãi của L. Chỉ báo đủ điều kiện thanh toán khi có kết quả từ checkout.
4. Phân biệt `release_id` của đợt dùng để lọc, `voucher_id` của lượt trong ví dùng để báo giá và `voucher_code` để hiển thị. Tránh tự nhận, áp hay trừ tiền trên thẻ sản phẩm. Khi thông tin đợt riêng không còn được API xác nhận, không suy ra ưu đãi từ URL.

### Từ SKU sang giỏ và mua ngay

| Thao tác | Điểm nối với phần Dương đã làm | Nghiệm thu |
|---|---|---|
| Thêm vào giỏ | Dùng `addToCart(variantId, quantity)`, `MAX_PER_SKU` và `setCartOpen` trong [cart.ts](../../../frontend/apps/storefront/src/features/cart/cart.ts). | Kiểm tra số lượng, tồn và cấu hình trước khi gọi. Một thao tác thêm đúng một lần. Thử khách vãng lai, đã đăng nhập và `/me` trả chậm. Giữ dòng đã bỏ chọn. Không tự ghi bộ nhớ hoặc gọi thêm API gộp giỏ. |
| Đặt từ giỏ | Giữ `/checkout` để Dương đọc các dòng đã chọn và phiên bản giỏ. | Đổi bố cục, đóng mở ngăn giỏ, đăng nhập và quay lại đều không nhân đôi thao tác. Kiểm tra lại khi giá hoặc tồn thay đổi. |
| Mua ngay | Giữ `/checkout?variant_id=<id>&quantity=<số lượng>`. | Chỉ mua cấu hình được chọn. Đăng nhập xong vẫn đúng biến thể và số lượng. Giỏ hiện có không thay đổi. Không tự tạo đơn, gắn phiên bản giỏ hoặc gửi giá qua URL. |

### Nguồn dữ liệu và hình ảnh

- Ở [bộ chuyển đổi Catalog](../../../frontend/apps/storefront/src/features/catalog/api/live.ts), dùng `variant_id` để chọn và liên kết, `sku` để hiển thị. Giữ `product_code` và cả tên lẫn giá trị trong `option_values`. Thử `id ≠ sku`, hai màu cùng cỡ và hai cấu hình trùng màu, cỡ. URL, thông số, ảnh, giá và kho phải khớp. Nếu mẫu có nhiều giá, dùng “Từ” hoặc khoảng giá đúng tập biến thể. Chỉ gắn nhãn **Có voucher** khi API xác nhận, không tự trừ giá.
- Kiểm tra nguồn ảnh, đơn vị và tên thông số theo từng loại hàng. Chỉ hiện hướng dẫn chọn cỡ, dữ liệu tương thích và bảo hành có căn cứ. Tại lần rà soát, cả 17 sản phẩm chưa có số tháng bảo hành. Đây là dữ liệu cần đối chiếu, không điền số phỏng đoán. Tách ảnh trang trí khỏi cây trợ năng, đặt tên có nghĩa cho ảnh mang thông tin. Không lưu URL ký tạm làm định danh ảnh.
- Thử danh mục hoặc hãng bị ẩn, ưu đãi kết thúc và SKU đổi trạng thái khi đang xem. Giữ nguyên quy tắc hiển thị công khai của API. Số lượng sản phẩm trong lần rà soát dùng để tái hiện, không cố định vào giao diện.

## Kiểm thử và bàn giao

**Cập nhật các ca đang chạy trên `dev`** · Thay các kỳ vọng cũ về sửa email và chín tab bằng quy tắc mới. Giữ kiểm tra phân quyền, người nhận, luồng thanh toán và điều hướng.

- [storefront-preview.spec.ts](../../../tests/e2e/specs/storefront-preview.spec.ts) đang đổi email rồi chờ mất xác minh. Thay bằng ca **Xem → Chỉnh sửa → Hủy** và **Chỉnh sửa → Lưu**. Kiểm tra Hủy gửi 0 yêu cầu, Lưu gửi đúng 1 yêu cầu `PATCH /me` không chứa `email` và giữ trạng thái xác minh. Thử lỗi lưu, đổi avatar và bật tắt từng ô mật khẩu. Trong `checkout.spec.ts` giữ ca tài khoản mạng xã hội chưa có email bổ sung lần đầu, xác minh và quay lại đúng đơn đang mua.
- [account-orders.spec.ts](../../../tests/e2e/specs/account-orders.spec.ts) đang đếm chín nút và chọn **Đã trả hàng** riêng. Chuyển sang bảy tab và **Lịch sử**. Trong [dữ liệu kiểm thử](../../../tests/e2e/fixtures/accountApi.ts), tạo ít nhất bảy đơn thuộc ba trạng thái, xen thêm đơn đã hoàn thành và đang giao. Kiểm tra tổng đúng, hai trang không trùng hoặc thiếu, từng đơn giữ nhãn gốc. Thử tìm kiếm, quay lại từ chi tiết, đường dẫn cũ, phông tải chậm và xoay màn hình.
- Kiểm tra nút theo dõi ở cả thẻ đơn và trang chi tiết cho từng trạng thái. Thử **Đã thanh toán + Đang giao** vẫn còn theo dõi, **Đã thanh toán + Hoàn tất** không còn. Xác nhận vẫn xem được tiến trình cũ và mua lại khi hợp lệ.

- Biểu mẫu mới thay cặp tìm kiếm và `select`. Chuyển bước nhập địa giới trong `tests/e2e/specs/account-modules.spec.ts`, `account-live.spec.ts`, `cart.spec.ts` và `tests/e2e/split/checkout-orders-04.spec.ts` sang gõ và chọn bằng chuột hoặc bàn phím. Giữ kiểm tra mã tỉnh/phường, đổi tỉnh, người nhận, dữ liệu đơn và tiêu điểm.
- Hai ca đổi tài khoản trong `tests/e2e/specs/checkout.spec.ts` đang bấm `.header-account` rồi đăng xuất. Cập nhật để mở menu và chọn đúng mục. Giữ kiểm tra tài khoản khác không thấy đơn cũ.
- Tạo `tests/e2e/split/storefront-03.spec.ts` cho các điểm nối mới. Dùng [mockShop](../../../tests/e2e/fixtures/shopApi.ts) với API giả lập. Kiểm tra kết quả hiển thị và số lần gọi API, gồm `/me` chậm hoặc 503, A → B, quay lại trang lọc voucher riêng sau đăng xuất, chuông cạnh menu, giỏ chờ xác thực và mua ngay đúng SKU. Thử cả khi phản hồi cũ về sau phản hồi mới.

| Phạm vi | Cần chứng minh |
|---|---|
| Phiên, tài khoản | Bổ sung ca trong `tests/e2e/specs/account-modules.spec.ts` và `account-live.spec.ts`. Từ trang sản phẩm vào sổ địa chỉ, gõ không dấu, lưu, chọn mặc định, mở lại. Kiểm tra nơi gọi checkout nhận đủ địa chỉ và nơi đọc ảnh cập nhật sau khi thay. |
| Điều hướng và hiển thị | Kiểm tra `storefront-preview.spec.ts`, `bootstrap.spec.ts` và `tests/e2e/split/web-apps.spec.ts`. Dùng chuột, chạm, Tab, Enter, Space và Esc. Thử 320, 390, 500, 768 và 1440 px, kể cả khi bàn phím ảo mở. Phân biệt kết quả giả lập với điện thoại thật. |
| Sản phẩm | Kiểm tra `catalog.spec.ts`, `catalog-live.spec.ts`, `product-detail.spec.ts`. Đi từ trang chủ, kết quả lọc, yêu thích và liên kết chứa `variant_id` đến cùng SKU. Khi ghép với nhiệm vụ 02, thử lại từ thẻ chat. Kiểm tra giá, ảnh, các phương án hết hàng và dòng được thêm vào giỏ. |

- Giữ kiểu TypeScript chặt, dùng client đã sinh. Báo rõ thao tác, API và trường dữ liệu cần phối hợp nếu thiếu hỗ trợ từ backend. Không sửa tay client sinh tự động hoặc thay hợp đồng trong nhánh giao diện.
- Dùng dữ liệu kiểm thử riêng cho các ca ghi, đổi khách và lỗi dịch vụ. Không đưa dữ liệu khách thật vào kiểm thử tự động, không tự chạy migration, seed trên DB chung hoặc triển khai.
- Từ gốc repo chạy `npm --prefix tests/e2e test -- --config=playwright.config.ts`, `make test-web-split` và `make check`. Kiểm tra lại cả hai ứng dụng nếu sửa `packages/`.
- Cấu hình mặc định bỏ qua các tệp `*-live.spec.ts`. Với DB cô lập theo [hướng dẫn local](../../development/local-setup.md), chạy `npm --prefix tests/e2e test -- --config=playwright.account-live.config.ts` cho tài khoản và `npm --prefix tests/e2e test -- --config=playwright.vouchers.config.ts` cho ví. Hai cấu hình dùng lần lượt `ACCOUNT_E2E_DATABASE_URL` và `VOUCHERS_E2E_DATABASE_URL`. `playwright.catalog.config.ts` chỉ chạy giao diện với dữ liệu kiểm thử. Chỉ báo đạt `catalog-live.spec.ts` khi đã có môi trường Admin và Storefront cô lập chạy đúng tệp. Ghi rõ trường hợp chưa chạy.
- Nộp một báo cáo 03 theo bốn bước. Ghi cách tái hiện, kết quả trước/sau, bộ kiểm thử, phần cần phối hợp và liên kết PR. Đính kèm ảnh máy tính và điện thoại đã che thông tin cá nhân vào PR, không đưa ảnh bàn giao vào repo.
