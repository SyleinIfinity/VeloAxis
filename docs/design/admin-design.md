# VeloAxis — Giao diện quản trị

**Thiết kế đích 26/12/2026** · Kế thừa bố cục ở nhánh UI 02–04 của An và áp dụng [quyền, nhân sự và voucher](../requirements/roles-and-vouchers.md). [Nhiệm vụ 04 của Dũng](../team/mission/04-huynh-minh-dung.md) triển khai API sản phẩm và nối phần catalog.

## 1. Điều hướng

Staff và Admin đăng nhập tại `/login` của Backoffice bằng tài khoản nội bộ. Sau đăng nhập, mở trang quản trị được phép hoặc Tổng quan. Trong lúc kiểm tra phiên, chưa hiện dữ liệu riêng. Khi hết phiên, yêu cầu đăng nhập lại. Nếu thiếu quyền, báo rõ và cho quay về cửa hàng. Đăng xuất phải dọn dữ liệu riêng, kể cả hội thoại.

Sidebar Admin phân nhóm **Điều hành · Kinh doanh · Hàng hóa · Vận hành · Hệ thống**. Mission 04 bổ sung Khách hàng. Mission 05 gộp Danh mục & Thương hiệu và mở trang Kho riêng. Mission 06 tách Nhân viên, Yêu cầu & sự cố, Hàng đợi email, Nhật ký và Báo cáo. Staff có **Đơn được giao · Tra cứu kho · Kiểm kê kho · Voucher · Tư vấn trực tiếp**. Dùng chung khung và hiện đúng tên, vai trò, đường về cửa hàng và đăng xuất. Sau khi xác thực, Backoffice mở khu làm việc theo quyền. Tài khoản cửa hàng không có menu quản trị.

| Đường dẫn giao diện | Mục đích | Yêu cầu |
|---|---|---|
| `/admin` | Tổng quan đầu ca, liên kết các hàng chờ và đối chiếu cuối ca | FR-B03 |
| `/admin/catalog?tab=categories` | Cây danh mục xe, phụ kiện và ảnh bìa (redirect từ `/admin/categories`) | FR-C01, C04 |
| `/admin/catalog?tab=brands` | Thương hiệu và logo (redirect từ `/admin/brands`) | FR-C01, C04 |
| `/admin/products` | Danh sách mẫu, tìm SKU, chỉnh giá nhanh | FR-C01–05 |
| `/admin/products/new` | Tạo mẫu và lưu nháp | FR-C01, C05 |
| `/admin/products/:id` | Sửa mẫu, ảnh, SKU, giá, kho và trạng thái bán | FR-C01–05 |
| `/admin/orders` | Tìm và lọc đơn cần xử lý | FR-O03 |
| `/admin/orders/:id` | Xử lý đơn, theo dõi thanh toán và email | FR-O03–04, FR-P03, FR-M02 |
| `/admin/customers` | Tra cứu, lọc và phân trang hồ sơ khách | FR-A03–04 |
| `/admin/customers/:id` | Hồ sơ, lịch sử mua, khóa/mở tài khoản | FR-A03–04 |
| `/admin/staff`, `/admin/staff/:id` | Nhân viên, trạng thái lời mời và quyền làm việc | FR-A06–07 |
| `/admin/issues`, `/admin/issues/:id` | Tiếp nhận sự cố, mở nghiệp vụ liên quan, ghi kết quả và đóng | FR-A07, C03, O03 |
| `/admin/vouchers?tab=programs` hoặc `?tab=releases` | Chương trình tái sử dụng và đợt phát hành | FR-V01–03 |
| `/admin/vouchers/programs/:id`, `/admin/vouchers/releases/:id` | Soạn chương trình, lưu nháp, xác nhận và vận hành đợt | FR-V01–03 |
| `/admin/email-outbox`, `/admin/email-outbox/:id` | Hàng đợi email, lịch sử thử và retry được phép | FR-M02 |
| `/admin/audit-logs` | Nhật ký gần nhất, chỉ đọc dữ liệu nghiệp vụ an toàn | FR-B03 |
| `/admin/reports` | Báo cáo theo kỳ, TEST/LIVE và CSV cùng bộ lọc | FR-B03 |
| `/staff`, `/staff/orders/:id` | Hàng đợi và chi tiết được giao | FR-A07, FR-O03 |
| `/staff` → Tra cứu tồn kho | Xem tồn và báo chênh lệch | FR-C03 |
| `/staff` → Kiểm kê kho | Tìm SKU, nhập số đếm, gửi phiếu, xem quyết định và mã biến động từng dòng | FR-C03 |
| `/admin/inventory?tab=stock` | Tra tồn, giữ hàng, điều chỉnh theo chênh lệch hoặc số đếm | FR-C03 |
| `/admin/inventory?tab=stocktakes`, `/admin/inventory/stocktakes/:id` | Xem và duyệt phiếu (redirect từ `/admin/stocktakes`) | FR-C03 |
| `/admin/inventory?tab=movements` | Tra BDK, PKK, VA, SKU, loại và thời gian | FR-C03 |
| `/staff/vouchers` | Theo dõi đợt, tạm dừng cấp, xử lý thư lỗi | FR-V03 |
| `/admin/assistant` | Tra cứu số liệu bằng hội thoại chỉ đọc | FR-B03–04 |
| `/admin/support` | Lọc, xem và phân công cuộc tư vấn cho nhân viên | [Tư vấn trực tiếp](../architecture/api-design.md#8-tư-vấn-trực-tiếp) |

## 2. Danh mục và thương hiệu

Gộp danh mục và thương hiệu vào `/admin/catalog` với hai tab đồng bộ tham số URL; mặc định Danh mục. Đường dẫn cũ `/admin/categories` và `/admin/brands` chuyển hướng vào tab tương ứng. Dùng bảng có tìm kiếm, lọc loại danh mục, lọc trạng thái và phân trang khi cần; trên mobile trình bày từng dòng dưới dạng thẻ. Form thêm/sửa trong ngăn bên hoặc hộp thoại. Giữ bộ lọc sau khi lưu. Slug tự sinh từ tên lúc tạo, chỉ chỉnh trong Tùy chọn đường dẫn; giữ slug cũ khi sửa tên và báo lỗi nếu slug trùng hoặc không hợp lệ. Xác nhận khi ẩn/hiện và nêu ảnh hưởng đã biết.

| Màn hình | Cột chính | Form |
|---|---|---|
| Danh mục | Ảnh, tên, loại, danh mục cha, số sản phẩm, hiển thị, thao tác | Tên, slug, loại, cha cùng loại, mô tả, ảnh, thứ tự, hiển thị. Loại chính nó và các danh mục con khỏi danh sách chọn cha. |
| Thương hiệu | Logo, tên, quốc gia, số sản phẩm, hiển thị, thao tác | Tên, slug, logo, quốc gia, mô tả, hiển thị. Cho phép sản phẩm không có hãng. |

Ẩn danh mục ảnh hưởng đến sản phẩm thuộc nhánh đó. Chính sách ẩn thương hiệu còn chờ duyệt, không tự ẩn sản phẩm theo hãng.

## 3. Sản phẩm và SKU

**Danh sách và chi tiết (Mission 05)** · Cùng trang `/admin/products`, master–detail hai cột trên desktop (danh sách khoảng 320–360px), chuyển giữa danh sách và chi tiết trên màn hình hẹp. Tìm tên/SKU, lọc loại, danh mục, hãng, trạng thái. Mỗi thẻ có ảnh, tên, giá niêm yết hoặc khoảng giá, số SKU, tổng tồn khả dụng và trạng thái bán; hết hàng khác với ẩn/ngừng bán. Chọn một thẻ mở vùng xem chi tiết (ảnh bìa/gallery, thông tin nhận diện, thông số, thẻ SKU–giá–tồn). Link cảnh báo kho vẫn mở đúng SKU.

**Tạo và sửa** · Nút **Thêm mới** tách Xe đạp và Phụ kiện, không chọn lại loại trong form. Chỉnh sửa tại vùng chi tiết, với **Lưu thay đổi** và **Hủy** quay lại chế độ xem. Các khối liên tục thay cho stepper 5 tab; slug tự sinh từ tên khi tạo, chỉ chỉnh trong Tùy chọn đường dẫn. Không hiện id/slug thô ở danh sách hoặc đầu chi tiết.

| Khối | Nội dung và thao tác |
|---|---|
| Thông tin chung | Tên, danh mục theo loại đã chọn, hãng tùy chọn, model, năm, mô tả ngắn/chi tiết, bảo hành. |
| Thông số | Xe: dòng xe, khung, phuộc, phanh, truyền động, số tốc độ, bánh, lốp, trọng lượng, kích thước khung. Phụ kiện: loại, chất liệu, chuẩn gắn, kích thước, khối lượng và trường đặc thù theo nhóm. Giữ các thông số cũ, để trống dữ liệu chưa biết. |
| Hình ảnh | Chọn nhiều ảnh, xem trước, thông báo lỗi, thay ảnh, sắp xếp, chọn ảnh chính, nhập mô tả, gán ảnh theo SKU và gỡ khỏi gallery. Lỗi thay ảnh giữ nguyên ảnh cũ. |
| Biến thể, Giá & Tồn kho | Mã, màu, cỡ, cấu hình, ảnh, trạng thái; giá niêm yết, tồn thực/đang giữ/khả dụng. Thao tác giá và điều chỉnh kho qua hộp thoại xác định đúng SKU. Chặn trùng mã hoặc cấu hình; phụ kiện mới có một SKU mặc định. Không sửa trực tiếp lượng đang giữ. |

**Giá niêm yết** · Hộp sửa hiển thị SKU, màu, cỡ, số tiền cũ và mới, đơn vị VND. Nếu nhiều SKU, bắt buộc xác định đúng phiên bản. Giá nguyên dương. Lưu có kiểm tra phiên bản dữ liệu và ghi lịch sử. Bỏ ô giá giảm và lịch giảm khỏi sản phẩm. Chỉ tạo ưu đãi tại mục Voucher.

**Điều chỉnh kho** · Nhập tăng/giảm, số lượng và lý do. Xem trước tồn thực và khả dụng mới trước khi xác nhận. Khả dụng bằng tồn thực trừ đang giữ. Chặn giảm tồn thực xuống dưới lượng đang giữ.

**Xuất bản** · Bản nháp cho phép thiếu dữ liệu. Khi xuất bản, hiện danh sách trường cần sửa nếu thiếu tên, loại, danh mục, mô tả, ảnh hợp lệ hoặc ít nhất một SKU đang bán có giá và tồn hợp lệ. Mẫu hết hàng vẫn có thể hiển thị. Xác nhận trước khi ẩn hoặc ngừng bán mẫu/SKU. Không xóa vĩnh viễn dữ liệu giao dịch.

### Kết nối live (Mission 05)

- Danh mục hiển thị cây theo loại, loại trừ chính danh mục, hậu duệ và khác loại khi chọn cha. Tạo danh mục trước, rồi tải ảnh với ID đích; tạo hãng phải có logo đã tải, không gửi target khi chưa có hãng. Ảnh thay thế giữ bản cũ nếu upload lỗi. Việc gắn ảnh và thay dữ liệu dùng version; API là nguồn sự thật.
- Dùng form tạo xe hoặc phụ kiện riêng, nhập thông số theo tên, kiểu và giá trị (đơn vị trong khóa/giá trị theo schema), giữ trường cũ. Sinh tổ hợp màu/cỡ/tùy chọn và bỏ dòng không bán; lưu từng SKU độc lập với kiểm tra giá nguyên VND, mã, mã vạch và tổ hợp. Đổi giá xác nhận SKU và giá cũ/mới; chỉ nhập tồn ban đầu khi tạo.
- Thư viện upload thật qua `POST /media` bằng multipart với PRODUCT và đúng đích mẫu/SKU. Xem ảnh bằng `GET /media/{id}/raw`, không lưu URL ký. Lưu cả thư viện bằng version và asset ID, mô tả, thứ tự, SKU, một ảnh chính; tệp lỗi có thể thử riêng. Tối đa 50.
- Kho có ba tab. Dữ liệu tồn và tổng qua `X-Total-Count`, giữ hàng qua reservations, điều chỉnh số đếm qua count-preview với expected_version, lý do, idempotency_key. Phiếu kiểm kê dùng nguyên Stocktakes, Staff lập phiếu, Admin duyệt/từ chối; mở theo URL riêng. Biến động lọc tại API, không suy mã chứng từ từ lý do.

## 4. Đơn hàng

**Danh sách và chi tiết (Mission 04)** · Backoffice dùng Master–Detail, danh sách 344px ở màn rộng, chuyển từng màn ở màn hẹp. Tìm mã VA, tên, điện thoại, tên hàng, SKU; lọc đủ tám trạng thái và phân trang tại API. Không lọc phương thức, thanh toán, ngày hay người phụ trách trên riêng trang đang xem khi chưa có tham số API tương ứng. Chọn đơn cập nhật URL `/admin/orders/:id`; giữ bộ lọc, trang và vị trí cuộn trong phiên Admin khi quay lại. Không đưa từ khóa chứa thông tin cá nhân lên URL.

**Chi tiết** · Tách trạng thái đơn, trạng thái thanh toán, phương thức, tổng tiền và hành động. Hiện người nhận, điện thoại, địa chỉ, ghi chú, email, ảnh, SKU, màu/cỡ, số lượng, giá, voucher, phí giao và tổng tại thời điểm đặt. Không tự tính lại từ catalog. Phân công từ bộ chọn nhân viên ACTIVE có tìm kiếm, phân trang, xác nhận người cũ/mới và lý do; gửi phiên bản dữ liệu. Đơn đã đóng không được phân công.

| Trạng thái đơn | Thao tác |
|---|---|
| Chờ thanh toán | Xem giao dịch; yêu cầu hủy khi API báo đủ điều kiện. Không xác nhận Stripe bằng tay. |
| Đã xác nhận | Chuẩn bị hàng sau khi có khoản thu Stripe hợp lệ; COD chưa thu vẫn có thể chuẩn bị. |
| Đang chuẩn bị | Bắt đầu giao. |
| Đang giao | Xác nhận giao xong và xác nhận thu đủ COD là hai thao tác riêng. Có thể ghi giao thất bại, giao lại hoặc chờ nhận hàng hoàn. |
| Chờ nhận hàng hoàn | Chặn giao xong và thu COD; kiểm tra từng SKU với số nhận và số bán được. Chỉ số bán được nhập kho, chốt một lần qua API. |
| Hoàn thành | COD chưa thu vẫn còn thao tác xác nhận thu. Không cho phân công hoặc chuyển trạng thái. |
| Đã trả hàng, đã hủy, hết hạn | Không chuyển tiếp hoặc quay về bước trước; xem lịch sử, đối soát nếu cần. |

Backend quyết định trạng thái cuối. Hỏi xác nhận, tách lý do khách có thể đọc và ghi chú nội bộ; không tự đổi trạng thái trên trình duyệt. Với xung đột 409, mất mạng hoặc 5xx, đọc lại bản ghi trước khi mở thao tác tiếp. Stripe cần đối soát chặn giao hàng; chỉ gọi đối soát đúng giao dịch. Chưa mở thao tác hoàn tiền cho đến khi kiểm chứng Payment Function.

### Lịch sử, thanh toán và email

- **Tiến trình** · Mới nhất trước, thời điểm giờ Việt Nam, tác nhân, lý do và ghi chú nội bộ. Hàng hoàn hiển thị số thiếu, hỏng và bán được nếu dữ liệu có trong sự kiện. Lịch sử phân công đầy đủ và tên tác nhân Admin khác cần Backend bổ sung, không suy đoán từ UUID.
- **Thanh toán** · Mỗi lần thử có mã giao dịch, chế độ, thời điểm, tiền cần thu và tiền đã thu. Tách lịch sử hoàn tiền, không cộng lại khoản thu trên client.
- **Email** · Tra hàng đợi theo đúng đơn, phân trang, người nhận, số lần thử, thời điểm và trạng thái. Nhà cung cấp đã tiếp nhận không chứng minh khách đã nhận. Thao tác thử lại thư thuộc Mission 06.

### Khách hàng

- `/admin/customers` và `/admin/customers/:id` dùng danh sách phân trang, tìm kiếm và lọc trạng thái qua API. Hồ sơ và lịch sử mua mở theo ID, dùng mã khách/mã đơn trên UI; mở đơn và quay lại đúng hồ sơ, trang lịch sử.
- Chỉ Admin khóa/mở khách có trạng thái phù hợp với lý do và version. Cảnh báo thu hồi phiên khi khóa, không thay lịch sử mua và không chuyển khách sang Staff.

## 5. Tổng quan và trợ lý AI

**Tổng quan (Mission 06)** · Tải độc lập tổng đơn, phiếu chờ duyệt, SKU khả dụng từ 1 đến ngưỡng 3, sự cố OPEN/IN_REVIEW, thư FAILED_PERMANENT và OUTCOME_UNKNOWN. Số đếm từ tổng API hoặc danh sách không phân trang; nguồn lỗi báo lỗi riêng, không gán 0. Nhấn số mở đúng bộ lọc danh sách. Đơn chưa phân công, COD chưa thu, Stripe cần đối soát và hàng hoàn chưa có tổng riêng: chỉ mở danh sách có sẵn, ghi rõ phạm vi. Cuối ca kiểm tra cả phiếu đã ghi kết quả chưa đóng, phân công lại qua đơn hoặc đợt, đối chiếu báo cáo và audit. Không có API lưu biên bản giao ca.

**Trợ lý AI** · Trang hội thoại riêng, có ô nhập, gửi và câu hỏi gợi ý về catalog, kho, đơn và tổng thu. Hiện trả lời, bảng kết quả, đơn vị, kỳ và thời điểm truy vấn. Phân biệt đang xử lý, cần làm rõ, không có kết quả, lỗi và quá thời gian. Cho thử lại. Tách lịch sử khỏi chatbot cửa hàng. Chỉ tra cứu, không đổi dữ liệu, xử lý đơn, gửi thư hoặc chạy SQL tùy ý.

**Đối chiếu số liệu** · Hai màn dùng chung quy tắc BR-R01–05. Kỳ theo Asia/Ho_Chi_Minh, tuần bắt đầu thứ Hai. Phân biệt ngày tạo đơn và thời điểm thu. Chỉ cộng một lần mỗi đơn có khoản thu hợp lệ, tách tiền hàng và phí giao, tách Sandbox và live. Không diễn giải tổng thu thành lợi nhuận hoặc báo 0 khi tải lỗi.

## 6. Phạm vi demo và nghiệm thu

Các nhiệm vụ UI 01–04 có thể kiểm tra bằng dữ liệu cô lập. Nghiệm thu tích hợp dùng API và dữ liệu đã xác minh, không dùng nút đặt lại mẫu hoặc trạng thái giả.

| Ca thử | Kết quả mong đợi |
|---|---|
| Thêm xe nhiều cỡ và phụ kiện một SKU | Lưu nháp được, báo đúng trường thiếu khi xuất bản, sửa xong xuất hiện trong danh sách |
| Trùng SKU, giá không hợp lệ, thay ảnh lỗi | Giữ dữ liệu hợp lệ trước đó, chỉ rõ lỗi. Sửa giá một SKU không đổi SKU khác |
| Tồn thực 10, đang giữ 3 | Khả dụng 7, chặn giảm 8 |
| Đơn chờ thu, đã thu, cần đối soát, email lỗi | Đúng hành động từng trạng thái, không bỏ qua bước xử lý hoặc đảo khoản thu |
| Hai đơn đã thu 12 triệu/đơn, thêm một đơn chưa thu và nhiều lần thử | Cả hai màn báo 2 đơn đã thu và 24 triệu đồng |
| Hết phiên hoặc thiếu quyền | Không lộ dữ liệu quản trị hoặc lịch sử hội thoại |
| 320, 390, 768 và 1440 px | Điều hướng, sửa và xác nhận được bằng bàn phím. Chỉ bảng được cuộn ngang khi cần |

**Khi tích hợp** · Kiểm tra lại quyền thật, dữ liệu sau tải lại, đồng bộ giá với cửa hàng/chatbot và các [ca nghiệm thu liên nghiệp vụ](../requirements/business-processes.md#12-ca-nghiệm-thu-tích-hợp). Cần đối chiếu bộ lọc mã đơn/thanh toán, chuỗi dữ liệu biểu đồ và cảnh báo tồn với [thiết kế API](../architecture/api-design.md).

**Phạm vi live** · Mission 04 mới nối nghiệp vụ đơn hàng, khách hàng và phân quyền nội bộ qua FastAPI; các ca ghi trên môi trường cô lập. Mission 05 nối catalog/kho; Mission 06 nối điều hành, voucher, email, audit, báo cáo. Chưa nghiệm thu trên shared DB/GCS/worker thật; không chạy ghi dữ liệu kiểm thử trên shared.

## 7. Nhân viên

- Admin tìm theo tên, email hoặc trạng thái. **Mời nhân viên** mở form họ tên, username, Gmail và số điện thoại tùy chọn. Sau khi tạo xác nhận xếp hàng thư, không đồng nhất trạng thái liên kết với trạng thái giao thư; không hiển thị token. Chờ kích hoạt chỉ gửi lại hoặc thu hồi. Khóa, mở, thu hồi theo BP-15 có lý do/version và cảnh báo phiên cùng việc cần giao lại. Chưa có API đếm việc theo nhân viên hoặc trạng thái thư mời theo nhân viên, không hiển thị số giả.
- `/staff/activate` có form đặt và xác nhận mật khẩu. Nếu liên kết cũ, hết hạn hoặc bị hủy, hướng dẫn liên hệ Admin. Không hiển thị mật khẩu tạm.
- Admin phân công hoặc đổi nhân viên ở chi tiết đơn và đợt. Staff vào danh sách việc được giao sau đăng nhập, mở đơn để xem thông tin giao, tổng sau voucher và bước tiếp theo. Đơn vướng thanh toán chuyển Admin. Không có báo cáo tổng thu hay nút sửa giá, sửa tồn.
- Hai bên dùng cùng component danh sách và chi tiết. Khi bị thu hồi quyền, xóa dữ liệu riêng, điều hướng phù hợp. Ẩn thao tác ngoài quyền, luôn kiểm tra lại trên máy chủ.

## 8. Voucher

- Tab **Chương trình** cho soạn quy tắc, phạm vi, mức giảm, trần và đơn tối thiểu. **Lưu nháp** không gửi hoặc công bố. **Tạo đợt mới** từ chương trình cũ luôn mở bản nháp độc lập.
- Tab **Đợt phát hành** cho chọn công khai hoặc khách thân thiết, lịch, số lượt và người phụ trách. Đợt riêng có bộ lọc lịch sử mua, danh sách chọn, số nhận hợp lệ, cảnh báo trùng hoặc vượt quota. Xác nhận cuối hiển thị đúng kênh, thời điểm, điều kiện và số thư sẽ gửi.
- Theo dõi số đã cấp, đã giữ, đã dùng, hết hạn và kết quả chuyển thư. Tách thao tác tạm dừng cấp khỏi kết thúc. Staff chỉ thấy đợt được giao và các hành động được phép. Chặn gửi lại khi thư chưa rõ kết quả.
- Chi tiết đơn, lịch sử và báo cáo dùng giá tại thời điểm mua. Hiển thị tiền hàng, giảm voucher, phí và tổng thực thu riêng. Biểu đồ dùng cùng khoảng ngày và tổng với thẻ số liệu.

## 9. Sự cố, email, nhật ký và báo cáo (Mission 06)

Khi sửa đợt, khóa phát hành và phân công cho tới khi hủy sửa hoặc lưu xong. Hỏi trước khi bỏ thay đổi. Sau khi lưu, đọc lại đợt và chương trình rồi mới cho xác nhận. Nếu phiên bản đã thay đổi lúc xác nhận, yêu cầu đối chiếu lại và không tự gửi lại lệnh.

Bộ lọc thư giữ cả mã, loại sự kiện, trạng thái và hai mốc giờ trong cùng biểu mẫu. **Áp dụng bộ lọc** kiểm tra khoảng thời gian rồi mở trang 1. **Bỏ lọc** xóa cả giá trị đang nhập. URL của danh sách và chi tiết giữ bộ lọc đã áp dụng cùng số trang để quay lại đúng kết quả.

- **Sự cố:** danh sách theo trạng thái, ưu tiên OPEN; chi tiết nối đúng đơn qua ID và SKU qua mã tra được từ kho. Đọc danh sách lần nữa trước PATCH, chỉ tiến OPEN → IN_REVIEW → RESOLVED → CLOSED; API chưa có version/kiểm tra nguyên tử, cần Backend bổ sung. Không thay trạng thái đơn, tồn hay tiền từ cập nhật sự cố. Nếu SKU không tra được trong 1.000 bản ghi kho đầu hoặc không có tồn, ghi thiếu dữ liệu; không gọi API công khai của Storefront.
- **Voucher:** chương trình (cả tên/mã danh mục, mẫu, SKU) và đợt tách biệt. PUBLIC không chọn khách; TARGETED có xem trước theo kỳ xét mua riêng nhưng **chặn publish** tới khi Định xác nhận tiêu chí. Xác nhận PUBLIC hiển thị chương trình hiện hành, phạm vi, lịch, quota, không gửi thư tặng riêng. Đọc lại version đợt và chương trình, dùng khóa idempotency ổn định cho version. Backend chưa nhận version chương trình trong publish, nên chưa đảm bảo nguyên tử nếu chương trình đổi giữa hai request. Đợt đã phát hành giữ snapshot, sửa nháp không cấp ví. Phân công, pause/resume/end có xác nhận, lý do ở các chuyển trạng thái. Người nhận có metadata thư theo trang; trạng thái ví hiện chỉ có số tổng đợt.
- **Email:** lọc mã VA/PH/VX, sự kiện, trạng thái và khoảng giờ Việt Nam. Tải từng lần gửi và toàn bộ trang attempts trước khi xét retry; chỉ thất bại xác nhận, không có bằng chứng nhận, đã đến hạn. Kiểm tra lại nguồn khi có dữ liệu (đơn, đợt); backend quyết định nguồn, lease, voucher và quyền. Thư không rõ hoặc đã tiếp nhận không có nút retry. Không hiển thị payload; không cấp lại voucher hoặc mời lại nhân viên từ retry outbox.
- **Audit:** chỉ giới hạn 20/50/100/200 mục gần nhất. Hiện tác nhân nếu tra được, hành động, loại đối tượng và mã nghiệp vụ/trạng thái/version nằm trong allowlist. Không hiện JSON, lý do tự do, token, mật khẩu, địa chỉ email hay ID thô. Chưa có API tra Admin khác, lọc toàn bộ lịch sử hoặc phân trang.
- **Báo cáo:** chọn ngày đầu và ngày cuối bao gồm, gửi ngày kế tiếp làm mốc `to`; nhóm ngày/tháng/năm, TEST/LIVE, threshold, top_n. Tiền hiển thị đúng mode sát số liệu, theo dữ liệu API; không cộng hai chế độ. Tách thống kê theo kỳ và tồn tại thời điểm xem. Biểu đồ thanh có giá trị, phương thức, đơn vị và bảng thay thế; hỗ trợ tab focus. CSV lấy cùng bộ lọc kết quả đang hiển thị. Không link số liệu kỳ tới danh sách chưa hỗ trợ cả bộ lọc báo cáo.
- **Điều phối tư vấn** tại `/admin/support` dùng danh sách hội thoại theo trạng thái và quyền Admin. Trợ lý AI tại `/admin/assistant` có lịch sử và phạm vi riêng.
