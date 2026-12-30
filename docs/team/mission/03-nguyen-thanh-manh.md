# 03 · Nguyễn Thành Mạnh — Tài khoản, điều hướng và sản phẩm trên Storefront

**Phạm vi** · Hoàn thiện hành trình khách hàng từ đăng nhập và cập nhật địa chỉ đến tìm sản phẩm, chọn đúng SKU và thêm vào giỏ hoặc mua ngay. Làm phần tài khoản trước, tiếp đến khung điều hướng, sau cùng là trang chủ và sản phẩm.

**Nhánh** · `feature/03-nguyen-thanh-manh-storefront` từ `origin/dev` mới nhất. Tách thay đổi theo từng bước trên nhánh này. Có thể bắt đầu với `useAuth()` và `ChatWidget` đang có trên `dev`.

**Bàn giao** · Mở PR riêng vào `dev` và cập nhật một [báo cáo theo mẫu](../report/README.md) tại `docs/team/report/03-nguyen-thanh-manh-rp.md` cho cả ba bước. Chưa chốt hạn mới.

| Thứ tự | Kết quả cần bàn giao | Phát hiện giao diện |
|---|---|---|
| [Phiên và tài khoản](#tai-khoan) | Đăng nhập và khôi phục đúng trang, cập nhật hồ sơ, chọn địa chỉ và lưu yêu thích. | 4 P1, 1 P2 |
| [Khung và điều hướng](#khung-trang) | Mở nhanh các mục tài khoản, tìm kiếm và duyệt danh mục trên cả máy tính và điện thoại. | 1 P1, 1 P2 |
| [Trang chủ và sản phẩm](#san-pham) | Từ trang chủ, danh mục, yêu thích hoặc liên kết trực tiếp đều mở đúng biến thể, giá, ảnh và tồn. | 5 P1, 1 P2 |

**Cách kiểm tra** · 13 phát hiện giao diện gồm 10 P1 và 3 P2, theo lần rà soát Storefront tại `c8fa798` ngày 29–30/12/2026. Kiểm tra lại trên nhánh mới. Nếu ca nào đã đạt, giữ hành vi và bổ sung bằng chứng. Dùng API thực trên ứng dụng và giả lập trong kiểm thử cô lập để tái hiện lỗi, phản hồi chậm hoặc dữ liệu hiếm.

## Đọc trước

- Nguyễn Thành Mạnh · [báo cáo 01](../report/01_nguyen_thanh_manh_rp.md) ghi nhận dữ liệu ở mốc cũ. Đối chiếu [nhiệm vụ 02](02-nguyen-thanh-manh.md) về phiên chat, vị trí widget và liên kết tới SKU trong lúc chờ báo cáo 02.
- Huỳnh Minh Dũng · [02](../report/02-huynh-minh-dung-rp.md), [03](../report/03-huynh-minh-dung-rp.md), [04](../report/04-huynh-minh-dung-rp.md), [05](../report/05-huynh-minh-dung-rp.md) — giao diện trang chủ, phiên OAuth, dữ liệu SKU công khai, ảnh và thời hạn URL.
- Trần Nguyễn Thanh Dương · [02](../report/02-tran-nguyen-thanh-duong-rp.md), [03](../report/03-tran-nguyen-thanh-duong-rp.md) — biểu mẫu địa chỉ dùng chung, số điện thoại, avatar, yêu thích và phiên khách khi bị khóa.
- Nguyễn Lương Bin · [02](../report/02-nguyen-luong-bin-rp.md), [03](../report/03-nguyen-luong-bin-rp.md) — OTP, liên kết tài khoản, xác minh và điểm chuyển từ SKU sang giỏ hoặc mua ngay.
- Võ Hoàng Định · [04](../report/04-vo-hoang-dinh-rp.md), [05](../report/05-vo-hoang-dinh-rp.md) — lọc ưu đãi trên cùng SKU, ví phân trang và thông báo theo khách.
- [Đỗ Thành An · nhiệm vụ 05](05-do-thanh-an.md) — chuyển các trường hợp thiếu ảnh hoặc thông số theo SKU cho người phụ trách nhập liệu Admin.
- [Thiết kế Storefront](../../design/storefront-design.md), [hệ thống thiết kế](../../design/design-system.md), [API](../../architecture/api-design.md), [phân quyền](../../architecture/api-permissions.md) và [OpenAPI](../../../contracts/openapi/openapi.json). Các API viết gọn dùng tiền tố `/api/v1`.

## Phạm vi và phối hợp

Các tệp giao diện dưới đây tính từ [Storefront](../../../frontend/apps/storefront/src/). `packages/` tính từ [frontend/packages](../../../frontend/packages/). Phân biệt đang tải, không có dữ liệu, hết hàng và dịch vụ gặp lỗi.

| Phần việc | Mạnh bàn giao | Người phụ trách phần liên quan tiếp tục |
|---|---|---|
| Chat và tư vấn | Giữ `useAuth()` tương thích. Chỉ gắn một `ChatWidget` ở `StorefrontLayout.tsx`. Mở đúng trang chi tiết theo `variant_id`. | [Mạnh · 02](02-nguyen-thanh-manh.md) xử lý dữ liệu, giao diện và CSS riêng của chat, API tư vấn và Backoffice. |
| Giỏ và checkout | Cung cấp `useAuth()`, biểu mẫu trả đủ `Address`, SKU đã chọn và vị trí gắn `CartButton` / `CartDrawer`. | [Dương · 04](04-tran-nguyen-thanh-duong.md#gio-dat-hang) nhận địa chỉ trong `DeliveryAddress.tsx`, phụ trách giỏ, người nhận, chọn voucher và báo giá trong `CheckoutPage.tsx`. |
| Khuyến mãi, ví và thông báo | Xử lý bộ lọc `release_id`. Khi đổi khách, dọn truy vấn ví, khuyến mãi và thông báo. Gắn nút thông báo cạnh tài khoản trong `StorefrontLayout.tsx`, kiểm tra đóng menu khi mở hộp thư và trả tiêu điểm khi nhấn Esc. | [Bin · 04](04-nguyen-luong-bin.md) cung cấp nút, số chưa đọc, hộp thư, khóa truy vấn và liên kết ưu đãi. Bin giữ trang Khuyến mãi, ví, tiêu đề hai trang và API voucher. |
| Đơn đã tạo | Cung cấp cách hiển thị SKU, ảnh, lối vào Đơn hàng và giữ đường dẫn trả về sau đăng nhập. | [Dương · 04](04-tran-nguyen-thanh-duong.md#don-da-tao) xử lý kết quả thanh toán, trạng thái, danh sách, chi tiết, theo dõi và mua lại. |

<a id="tai-khoan"></a>

## Phiên đăng nhập và tài khoản khách

**Tệp phụ trách** · `features/auth/`, `features/account/`, `layouts/AccountLayout.tsx`, `layouts/AuthLayout.tsx`, `layouts/account.css`, `pages/auth/` và ba trang `AccountPage.tsx`, `AddressesPage.tsx`, `FavoritesPage.tsx` trong `pages/account/`.

| Mức | Phần việc | Nghiệm thu |
|---|---|---|
| P1 | **Phiên, đăng nhập, đăng ký và khôi phục.** Giữ giao diện gọi `useAuth()` tương thích. Tách đang tải, khách vãng lai, đã đăng nhập và lỗi tạm thời. | Với `GET /me` trả 401, trang công khai vẫn xem được, trang cần tài khoản đưa về đăng nhập và giữ đích quay lại. Với 503, giữ trang và cho Thử lại. Lỗi `GET /auth/providers` có thông báo riêng, giữ lối đăng nhập thường. Không hiện “Đang tải sản phẩm” lúc chờ tài khoản. |
| P1 | **Sổ địa chỉ.** Dùng chung [AddressForm](../../../frontend/apps/storefront/src/features/account/AddressForm.tsx) và [LocationSelector](../../../frontend/apps/storefront/src/features/account/LocationSelector.tsx) ở tài khoản và khi thêm từ checkout. Dùng `GET /locations`. | Đúng hai ô địa giới, mỗi ô vừa gõ vừa chọn. Gõ `da nang` tìm được Đà Nẵng, chọn bằng chạm hoặc ↑ ↓ Enter. Xóa hoặc đổi tỉnh phải bỏ phường cũ. Không lưu chuỗi tự gõ chưa chọn. Giữ dữ liệu khi lỗi, nút Lưu vẫn dùng được trên điện thoại. Trả đủ `saved(address)` sau khi lưu. |
| P1 | **Khả năng đọc.** Sửa mục đang chọn bị trắng chữ trên nền trắng khi rê chuột, nhãn OTP, mật khẩu, lỗi và tiêu điểm. Thu gọn menu tài khoản ở màn hình hẹp. | Đọc được tên mục và nhận ra mục đang chọn ở mọi trạng thái. Chữ thường đạt tối thiểu 4,5∶1 trên nền thực. Tab được qua biểu mẫu, lỗi đầu tiên nhận tiêu điểm. |
| P1 | **Hồ sơ và avatar.** Xem trước, tải ảnh qua `POST /media` với `purpose=AVATAR`, sau đó `PATCH /me/avatar` với `asset_id`. Gỡ bằng `asset_id=null`. | Tải hoặc gắn lỗi vẫn giữ ảnh cũ. Thành công cập nhật cả hồ sơ và header, gỡ về chữ cái. Thử JPEG, PNG, WebP và tệp quá 5 MiB hoặc 25 triệu điểm ảnh. Để backend quản lý ảnh cũ. |
| P2 | **Yêu thích.** Giữ lối xem sản phẩm khi danh sách trống, cho hoàn tác bỏ lưu và dùng chung [bộ chọn SKU của trang sản phẩm](#san-pham). | Thử có hàng, hết hàng, danh mục ẩn, bỏ lưu lỗi và hoàn tác. Mở lại vẫn đúng món, đúng SKU, không nhân đôi dòng. |

- **Phiên và dữ liệu riêng.** Trong [API xác thực](../../../frontend/apps/storefront/src/features/auth/api.ts), `fetchMe` đã phân biệt 401 với lỗi máy chủ. Giữ cách phân biệt này khi hiển thị. `fetchAuthProviders` cần phân biệt lỗi tải với cả hai nhà cung cấp bị tắt. Khi đăng xuất, hết phiên, tài khoản bị khóa hoặc đổi người, hủy truy vấn cũ, dọn dữ liệu theo chủ sở hữu và báo cho giỏ, chat, ví, thông báo, đơn hàng. Khi chờ xác minh danh tính, không hiện dữ liệu người trước.
- **OTP và liên kết.** Đổi email thì bỏ OTP cũ. Giữ hạn gửi lại của máy chủ. Liên kết khôi phục thiếu hoặc hết hạn có lối xin lại. Tách đăng nhập Google/Facebook khỏi liên kết trong hồ sơ, không cho gỡ cách đăng nhập cuối cùng. Giữ đường dẫn và lựa chọn mua khi xác minh email xong.
- **Địa chỉ và điện thoại.** Hồ sơ hiện một dòng địa chỉ mặc định hoặc **Chưa thêm** kèm **Thêm**. Sổ địa chỉ trống không dựng bản ghi mẫu. Mở form khi bấm **+** hoặc Sửa, giữ luồng chọn mặc định, xóa và tải lại. Dùng `type="tel"`, đối chiếu quy tắc trong [users/phone.py](../../../backend/app/modules/users/phone.py). Thử `0…`, `+84…`, khoảng trắng, sai độ dài, bỏ trống. Phân biệt số tùy chọn trong hồ sơ với số nhận hàng. Hiện đúng lỗi 422 kể cả `detail` dạng mảng ngay tại trường sai.

<a id="khung-trang"></a>

## Khung trang, điều hướng và giao diện dùng chung

**Tệp phụ trách** · [StorefrontLayout.tsx](../../../frontend/apps/storefront/src/layouts/StorefrontLayout.tsx), `layouts/storefront/`, `app/App.tsx`, `main.tsx`, `styles.css`, `storefront.css`, `shop.css`, `shared/ui/States.tsx`, `shared/ui/icons.tsx`, `packages/design-tokens/` và `FormField.tsx`, `PasswordField.tsx`, `NewPasswordFields.tsx`, `States.tsx` trong `packages/ui/`.

| Mức | Phần việc | Nghiệm thu |
|---|---|---|
| P1 | **Điều hướng chung.** Với khách đã đăng nhập, rê chuột, chạm hoặc bấm lần đầu vào avatar mở menu ngay tại chỗ. Giữ menu khi di chuột từ avatar sang các mục. Tách xem tất cả xe khỏi nút mở danh mục con. | Từ trang sản phẩm vào thẳng **Hồ sơ** `/account`, **Sổ địa chỉ** `/account/address`, **Đơn hàng** `/account/orders`. Chỉ chuyển sau khi chọn. Người chưa đăng nhập còn lối đăng nhập. Danh mục con dùng được trên điện thoại. Hỗ trợ Enter, Space, Tab, Esc, bấm ngoài, `aria-expanded` và trả tiêu điểm. |
| P2 | **Tìm kiếm, trang 404 và chân trang.** Đổi nhãn Mở/Đóng, lấy tiêu điểm khi mở, giữ từ khóa khi tìm và cho Esc đóng hẳn. | Giữ liên kết đến nội dung chính và nút Khám phá sản phẩm ở 404. Mọi liên kết cuối trang bấm được khi có chat. Chỉ hiển thị chính sách giao lắp, chọn cỡ và đổi trả đã được duyệt. |

**Quy tắc giao diện áp dụng cho mọi trang trong nhiệm vụ này**

- Kiểm tra trên màn hình thực sau khi CSS được áp dụng. Độ tương phản của số lượng giỏ từng đo khoảng 3,22∶1, gợi ý tìm kiếm và OTP 3,3–3,4∶1. Chữ thường cần đạt tối thiểu 4,5∶1 trên nền thực. Sửa nền, chữ, liên kết và trạng thái mặc định, rê chuột, đang chọn, tiêu điểm, lỗi. Kiểm tra biến `--color-brand-hover`, `.cart-badge`, `.eye-icon`, `.field-error`, phông của `textarea` và nút hiện mật khẩu. Nhắm vùng chạm 44×44 px cho thao tác chính.
- Mạnh giữ điểm gắn menu, chat, giỏ và thông báo trong Storefront. Mỗi thành phần chỉ gắn một lần. Khi hộp thoại mở, quản lý tiêu điểm và không để lớp nổi nhận nhầm thao tác. Khi một phần tải lỗi, khách vẫn điều hướng được.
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

**Điểm cần giữ khi nối API**

- Ở [bộ chuyển đổi Catalog](../../../frontend/apps/storefront/src/features/catalog/api/live.ts), dùng `variant_id` để chọn và liên kết, `sku` để hiển thị. Giữ `product_code` và cả tên lẫn giá trị trong `option_values`. Thử `id ≠ sku`, hai màu cùng cỡ và hai cấu hình trùng màu, cỡ. URL, thông số, ảnh, giá và kho phải khớp. Nếu mẫu có nhiều giá, dùng “Từ” hoặc khoảng giá đúng tập biến thể. Chỉ gắn nhãn **Có voucher** khi API xác nhận, không tự trừ giá.
- Kiểm tra nguồn ảnh, đơn vị và tên thông số theo từng loại hàng. Chỉ hiện hướng dẫn chọn cỡ, dữ liệu tương thích và bảo hành có căn cứ. Tại lần rà soát, cả 17 sản phẩm chưa có số tháng bảo hành. Đây là dữ liệu cần đối chiếu, không điền số phỏng đoán. Tách ảnh trang trí khỏi cây trợ năng, đặt tên có nghĩa cho ảnh mang thông tin. Không lưu URL ký tạm làm định danh ảnh.
- Thử danh mục hoặc hãng bị ẩn, ưu đãi kết thúc và SKU đổi trạng thái khi đang xem. Giữ nguyên quy tắc hiển thị công khai của API. Số lượng sản phẩm trong lần rà soát dùng để tái hiện, không cố định vào giao diện.

## Kiểm thử và bàn giao

| Phạm vi | Cần chứng minh |
|---|---|
| Phiên, tài khoản | Bổ sung ca trong `tests/e2e/specs/account-modules.spec.ts` và `account-live.spec.ts`. Từ trang sản phẩm vào sổ địa chỉ, gõ không dấu, lưu, chọn mặc định, mở lại. Kiểm tra nơi gọi checkout nhận đủ địa chỉ và nơi đọc ảnh cập nhật sau khi thay. |
| Điều hướng và hiển thị | Kiểm tra `storefront-preview.spec.ts`, `bootstrap.spec.ts` và `tests/e2e/split/web-apps.spec.ts`. Dùng chuột, chạm, Tab, Enter, Space và Esc. Thử 320, 390, 500, 768 và 1440 px, kể cả khi bàn phím ảo mở. Phân biệt kết quả giả lập với điện thoại thật. |
| Sản phẩm | Kiểm tra `catalog.spec.ts`, `catalog-live.spec.ts`, `product-detail.spec.ts`. Đi từ trang chủ, kết quả lọc, yêu thích và liên kết chứa `variant_id` đến cùng SKU. Khi ghép với nhiệm vụ 02, thử lại từ thẻ chat. Kiểm tra giá, ảnh, các phương án hết hàng và dòng được thêm vào giỏ. |

- Giữ kiểu TypeScript chặt, dùng client đã sinh. Báo rõ thao tác, API và trường dữ liệu cần phối hợp nếu thiếu hỗ trợ từ backend. Không sửa tay client sinh tự động hoặc thay hợp đồng trong nhánh giao diện.
- Dùng dữ liệu kiểm thử riêng cho các ca ghi, đổi khách và lỗi dịch vụ. Không đưa dữ liệu khách thật vào kiểm thử tự động, không tự chạy migration, seed trên DB chung hoặc triển khai.
- Chạy kiểm thử theo phạm vi, `make test-web-split` và `make check`. Kiểm tra lại cả hai ứng dụng nếu sửa `packages/`. Ghi vào báo cáo kết quả từng luồng, bước tái hiện, ca chưa chạy, phần chờ người khác và liên kết PR. Đính kèm ảnh trước/sau đã che thông tin cá nhân vào PR, không đưa ảnh bàn giao vào repo.
