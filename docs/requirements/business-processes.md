# Business Processes — v0.3

Các luồng tuân thủ [Business Rules](business-rules.md), mức ưu tiên theo [Project Scope](project-scope.md). Phần đăng ký thường đã được giao trong [FR-A05](functional-requirements.md#1-tài-khoản-và-phân-quyền). Giỏ, reset mật khẩu, hoàn tiền và chức năng AI nâng cao chỉ áp dụng nếu P1 được duyệt.

## 1. Danh sách quy trình

| ID | Quy trình | Tác nhân | FR |
|---|---|---|---|
| BP-01 | Xác thực | Visitor, Customer, Staff, Admin | FR-A01, FR-A02, FR-A04, FR-A05 |
| BP-02 | Hồ sơ | Customer, Staff, Admin theo quyền | FR-A03 |
| BP-03 | Catalog | Admin | FR-C01, FR-C02, FR-C05 |
| BP-04 | Hình ảnh | Chủ avatar, Admin catalog | FR-A03, FR-C04 |
| BP-05 | Giá và phát hành voucher | Admin, Staff | FR-C02, FR-V01–03 |
| BP-06 | Tồn kho | Staff lập phiếu, Admin xét duyệt, hệ thống giữ và nhả tồn | FR-C03, FR-O01, FR-O04 |
| BP-07 | Khám phá sản phẩm | Công khai | FR-S01, FR-S02, FR-S04, FR-S05 |
| BP-08 | Mua ngay/giỏ | Customer | FR-O01, FR-S03 |
| BP-09 | Checkout | Customer, hệ thống | FR-O01, FR-O05, FR-V04 |
| BP-10 | Thanh toán | Customer, Stripe, hệ thống | FR-P01, FR-P02, FR-P03, FR-P04 |
| BP-11 | Xử lý đơn | Customer, Staff, Admin | FR-O02, FR-O03, FR-O04 |
| BP-12 | Email | Hệ thống, Mailtrap | FR-M01, FR-M02, FR-M03, FR-M04, FR-M05 |
| BP-13 | User Chatbot | Công khai | FR-B01, FR-B02, FR-B04, FR-B05 |
| BP-14 | Báo cáo/Admin Chatbot | Admin | FR-B03, FR-B04, FR-B06 |
| BP-15 | Mời, kích hoạt và quản lý Staff | Admin, Staff | FR-A06–07, FR-M05 |
| BP-16 | Thu thập hoặc nhận riêng, áp voucher | Customer, Admin, Staff | FR-V01–04, FR-M05 |

Chi tiết [BP-05, BP-15, BP-16 và các điểm nối checkout](roles-and-vouchers.md).

## 2. Tài khoản và hồ sơ — BP-01, BP-02

```mermaid
flowchart TD
    A[Chọn cách đăng nhập] --> B[Xác minh danh tính]
    B --> C{Hợp lệ?}
    C -->|Không| D[Từ chối hoặc yêu cầu bổ sung]
    C -->|Có| E[Xác định tài khoản]
    E --> F[Tạo phiên]
    F --> G[Kiểm tra quyền]
```

- Đăng ký thường tạo Customer mới bằng username, email và mật khẩu. Đăng ký Google/Facebook tạo Customer cùng danh tính social mới. Từ chối đăng ký trùng và không tự gộp theo email.
- Đăng nhập chỉ xác thực tài khoản đã tồn tại và đang hoạt động. Nếu danh tính social chưa đăng ký, hướng dẫn người dùng sang luồng đăng ký. Đăng xuất chấm dứt phiên hiện tại.
- Khách xem hồ sơ và chủ động chỉnh sửa tên, điện thoại. Thay avatar qua BP-04. Email đã lưu chỉ đọc kể cả khi chưa xác minh. Khách chưa có email được bổ sung lần đầu và phải xác minh trước checkout (BP-12). Đổi/reset mật khẩu và liên kết tài khoản thuộc P1.

## 3. Catalog, media, giá, tồn — BP-03–BP-06

```mermaid
flowchart TD
    A[Danh mục và hãng] --> B[Tạo mẫu]
    B --> C[Thông số và SKU]
    C --> D[Giá và tồn]
    B --> E[Ảnh GCS]
    D --> F{Đủ điều kiện bán?}
    E --> F
    F -->|Không| G[Bản nháp]
    F -->|Có| H[Xuất bản]
```

- Admin cập nhật giá niêm yết, nhập/điều chỉnh tồn, ẩn hoặc ngừng bán; Storefront và chatbot dùng dữ liệu mới.
- Media: kiểm tra quyền/file → upload → xác minh → liên kết → dọn ảnh không còn tham chiếu. Lỗi giữ ảnh cũ.
- SKU trùng, giá sai, tồn nhỏ hơn lượng giữ hoặc thiếu dữ liệu bắt buộc: từ chối thao tác tương ứng. Đơn đã chốt không đổi.

### Kiểm kê kho BP-06

```mermaid
flowchart TD
    A[Staff ghi số đếm và lý do] --> B{Số đếm và phiên bản hợp lệ?}
    B -->|Không| C[Kiểm tra lại SKU hoặc báo chênh lệch]
    B -->|Có| D[Lưu phiếu chờ duyệt và số liệu từng SKU]
    D --> E{Admin xét duyệt}
    E -->|Từ chối| F[Ghi lý do và giữ nguyên tồn]
    E -->|Duyệt| G{Mọi SKU còn khớp?}
    G -->|Không| H[Giữ phiếu chờ và đánh dấu dòng cần đếm lại]
    H --> E
    G -->|Có| I[Ghi tồn và biến động cho các dòng lệch rồi chốt phiếu]
```

Khi số đếm thấp hơn lượng đang giữ, Staff báo chênh lệch để xử lý các đơn đang giữ hàng. Với phiếu đã gửi và tồn đã thay đổi, Admin từ chối kèm lý do để Staff kiểm đếm lại trên phiếu mới. Duyệt phiếu khớp hoàn toàn chỉ lưu quyết định và nhật ký. Xem [quy tắc kho](business-rules.md#5-tồn-kho) và [hợp đồng API](../architecture/api-design.md#kho-và-kiểm-kê).

## 4. Khám phá, mua sắm, Checkout — BP-07–BP-09

```mermaid
flowchart TD
    A[Tìm kiếm hoặc tư vấn] --> B[Chi tiết và chọn SKU]
    B --> C[Mua ngay]
    B --> D[Giỏ hàng]
    C --> E[Checkout]
    D --> E
    E --> F[Thông tin tài khoản và nhận hàng]
    F --> G[Kiểm tra giá, tồn và voucher]
    G --> H{Hợp lệ và đã xác nhận?}
    H -->|Không| I[Thông báo và điều chỉnh]
    I --> G
    H -->|Có| J[Tạo đơn, giữ tồn và voucher nếu có]
```

- Tìm kiếm theo catalog công khai; SKU hết hàng xem được nhưng không mua. Chưa login thì xác thực; thiếu email/địa chỉ thì bổ sung trước khi tạo đơn.
- Giá đổi cần xác nhận lại; thiếu tồn hoặc SKU bị ẩn thì từ chối. Không tạo đơn một phần hoặc giữ tồn lặp.
- Khi tạo đơn, đối chiếu lại chủ phiên và bản địa chỉ đã báo giá. Nếu khách đã đổi tài khoản hoặc địa chỉ thay đổi, dừng trước bước giữ kho, voucher và xóa dòng giỏ. Sau khi xác nhận lại thông tin, báo giá lại cho khách.
- Kết quả: đơn PENDING_PAYMENT, giá/snapshot đã chốt, hàng và voucher đã chọn được giữ; chuyển BP-10. Giỏ P1 dùng cùng luồng (chọn mặt hàng trước Checkout).

## 5. Thanh toán — BP-10

```mermaid
flowchart TD
    A[Đơn chờ, đã giữ tồn] --> B[Stripe Checkout]
    B --> C[Đối soát kết quả]
    C --> D{Kết quả}
    D -->|Khoản thu hợp lệ| E[Xác nhận đơn và ghi dùng voucher và trừ tồn]
    E --> F[Tạo yêu cầu email cùng nghiệp vụ]
    D -->|Chưa kết thúc| G[Tiếp tục chờ]
    D -->|Đóng đơn an toàn| H[Hủy hoặc hết hạn và giải phóng giữ]
    D -->|Bất thường| I[Đối soát thủ công]
```

| Ngoại lệ | Xử lý |
|---|---|
| Lỗi tạo phiên | Nếu chắc chắn không có phiên thu, cho retry trong hạn đơn; nếu chưa rõ, đối soát trước |
| Thẻ lỗi/khách rời Stripe | Chờ, cho thử lại nếu phiên mở; cancel URL không đóng đơn |
| Webhook đến chậm | UI đọc trạng thái thật, hiển thị đang xác nhận |
| Webhook lặp/sai thứ tự | Không xử lý lặp, không hạ khoản thu đã xác nhận |
| Hết hạn/hủy trong khi còn khả năng thu | Đối soát/đóng phiên trước khi giải phóng giữ |
| Thu muộn, thu trùng, sai lệch | Ghi chứng cứ và cờ review; không tự mở lại đơn hoặc thu/trừ tồn/mail lần nữa |

Chỉ mở phiên mới khi phiên cũ không thể thu và đơn còn hiệu lực. Nếu một lần thử cũ báo đã thu sau khi báo thất bại, giữ đơn chờ đối soát. Ẩn đường thanh toán mới, ghi bằng chứng của mọi lần thu tiếp theo và tạm dừng xử lý đơn. Chỉ khi đã giải quyết mâu thuẫn và xác minh lại được một khoản thu mới xác nhận đơn, xuất kho, dùng voucher và gửi thư một lần.

Admin được yêu cầu hoàn toàn bộ khoản thu Stripe TEST đã phân bổ khi đơn `COMPLETED` hoặc `RETURNED` và các lần thanh toán đã rõ kết quả. Đã nhận hàng trả và đã hoàn tiền là hai sự kiện riêng. Nếu mất phản hồi, chỉ tra cứu yêu cầu hoàn trước đó.

## 6. Xử lý đơn — BP-11

Đơn CONFIRMED → PREPARING → SHIPPING → COMPLETED. Admin hoặc Staff được giao cập nhật đúng vòng đời, Customer xem đơn của mình. Giao/hoàn tất không trừ tồn thêm.

Hủy hoặc hết hạn đơn chưa thu liên kết BP-10 để xác minh rồi BP-06 để giải phóng. Đổi trả, hoàn tiền sau thu không thuộc luồng P0.

## 7. Email — BP-12

```mermaid
flowchart TD
    A[Sự kiện nghiệp vụ đã lưu] --> B[Yêu cầu email]
    B --> C[Send Mail Function]
    C --> D[Mailtrap]
    D --> E{Kết quả}
    E -->|Tiếp nhận| F[Provider accepted]
    E -->|Lỗi tạm| G[Retry hữu hạn]
    E -->|Không rõ| H[Chờ đối soát]
    E -->|Lỗi cuối| I[Thông báo Admin]
```

Email xác nhận lấy snapshot đơn, gửi sau commit; mail lỗi không đảo thanh toán. Email xác minh độc lập với payment. Sandbox dùng tài khoản thử và inbox ảo; không chứng minh giao thư thật.

## 8. User Chatbot — BP-13

Câu hỏi → kiểm tra phạm vi/quyền → xác định nhu cầu → truy xuất catalog công khai → kiểm tra giá, tồn, thông số → trả lời và liên kết sản phẩm → BP-07/08.

Thiếu dữ liệu thì hỏi lại; ngoài nghiệp vụ từ chối; lỗi AI/DB báo giới hạn. Không tự tạo đơn; hỏi tiếp đọc lại đúng SKU. Tư vấn cỡ/tương thích chuyên sâu thuộc P1.

## 9. Admin Chatbot và báo cáo — BP-14

Yêu cầu Admin → kiểm tra quyền → truy xuất catalog, tồn, đơn và payment → tính theo BR-R01–05 → hiển thị Dashboard/Chatbot. Thống kê audit/payment/email nâng cao P1. Không sửa nghiệp vụ; Customer không được truy cập kênh này.

## 10. Liên kết quy trình

| Nguồn | Đích | Dữ liệu/sự kiện |
|---|---|---|
| BP-01, BP-02 | BP-09 | Người mua và thông tin nhận hàng |
| BP-01 | BP-12 | Xác minh/reset (theo phạm vi) |
| BP-15 | BP-12, BP-01 | Mời nhân viên, kích hoạt, đăng nhập hoặc thu hồi phiên |
| BP-05 | BP-16, BP-12 | Nhận công khai hoặc cấp riêng và gửi thông báo qua Gmail |
| BP-16 | BP-09, BP-10 | Kiểm tra quyền dùng, giữ, ghi dùng hoặc trả lượt |
| BP-02, BP-03 | BP-04 | Avatar/ảnh catalog |
| BP-03 | BP-05, BP-06 | SKU |
| BP-03, BP-05, BP-06 | BP-07, BP-09, BP-13 | Catalog, giá niêm yết, voucher công khai, tồn |
| BP-07, BP-13 | BP-08 | SKU đã chọn |
| BP-08 | BP-09 | Danh sách mua |
| BP-09 | BP-06, BP-10 | Giữ tồn và voucher, đơn cần thu |
| BP-10 | BP-06, BP-11, BP-12 | Khoản thu hợp lệ, xác nhận đơn, yêu cầu mail |
| BP-11 | BP-10, BP-06 | Đóng đơn chưa thu an toàn, giải phóng |
| BP-03, BP-06, BP-10, BP-11, BP-12 | BP-14 | Số liệu quản trị theo quyền/phạm vi |

## 11. Fixture kiểm thử cô lập cho chatbot

Bộ dưới đây chỉ dùng trong test tự động để kiểm tra cận giá. Khi nghiệm thu cửa hàng dùng [sản phẩm thật có nguồn](../development/catalog-data.md), không nhập fixture vào catalog dùng chung. A–E là xe, F là phụ kiện. Tất cả còn hàng. B, D, F và G thuộc các đợt công khai độc lập đang nhận, G bị ẩn. Mỗi ca bắt đầu từ bộ gốc.

| SKU | A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|---|
| Giá niêm yết VND | 10.000.000 | 18.000.000 | 20.000.000 | 9.999.999 | 20.000.001 | 600.000 | 15.000.000 |

| ID | Ca kiểm thử | Kết quả |
|---|---|---|
| AT-01 | Hàng đang giảm qua voucher | B, D, F kèm điều kiện thu thập |
| AT-02 | Xe từ 10–20 triệu | A, B, C |
| AT-03 | Xe có voucher trong 10–20 triệu | B |
| AT-04 | Đợt của B kết thúc, lặp AT-01/02 | D, F / A, B, C |
| AT-05 | D chỉ còn voucher riêng | Giá vẫn 9.999.999, không còn trong lọc voucher công khai |
| AT-06 | SKU đỏ 9M, xanh 11M cùng mẫu; tìm đỏ 10–20M | Không ghép điều kiện giữa SKU |
| AT-07 | SKU hết tồn vẫn công khai | Xem được; không mua; lọc còn hàng loại |
| AT-08 | Hỏi tiếp “chiếc thứ hai” | Đúng SKU đã hiển thị, tra lại giá |

Mỗi ca dùng fixture gốc nếu không ghi cập nhật; so tập SKU, không bắt buộc cách diễn đạt.

## 12. Ca nghiệm thu tích hợp

Trước khi tích hợp, dùng [ca thử Admin local](../design/admin-design.md#6-phạm-vi-demo-và-nghiệm-thu) cho catalog (BP-03–06), đơn và giao dịch (BP-10–12), báo cáo và trợ lý (BP-14). Khi nghiệm thu YC01, kiểm tra thêm dữ liệu sau tải lại và giá mới trên Storefront.

| ID | Tình huống | Kết quả |
|---|---|---|
| AT-09 | Login thường, Google, Facebook, logout | Cả 3 hoạt động thực; không tự gộp email; logout mất quyền |
| AT-10 | Admin thêm xe/phụ kiện, sửa giá; dữ liệu sai | Storefront/chatbot cập nhật; lỗi dữ liệu bị từ chối |
| AT-11 | Hai khách mua SKU còn 1 | Một đơn giữ thành công |
| AT-12 | Giá/hiển thị đổi trước và sau tạo đơn | Trước: xác nhận lại hoặc từ chối; sau: giữ snapshot hợp lệ |
| AT-13 | Stripe thu thành công, UI về trước webhook | Chờ rồi CONFIRMED; đúng số tiền, tồn và mail |
| AT-14 | Webhook lặp/cùng khoản thu khác event ID | Không xác nhận, xuất tồn, tạo mail hoặc tổng thu lặp |
| AT-15 | Thẻ lỗi, cancel URL hoặc phiên chưa đóng | Không giả thành công/giải phóng/mở phiên chồng |
| AT-16 | Hủy/hết hạn an toàn hoặc thu muộn | Giải phóng đúng một lần hoặc review; không tự mở lại đơn |
| AT-17 | Sai tiền/tiền tệ hoặc chữ ký không hợp lệ | Không xác nhận đơn, không email xác nhận |
| AT-18 | Mailtrap nhận email | Inbox đúng snapshot và tổng, provider_accepted |
| AT-19 | Mail lỗi tạm/vĩnh viễn/không rõ | Retry hữu hạn hoặc review; đơn/tiền không lùi |
| AT-20 | Hai đơn đã thu 12M/đơn, thêm đơn chưa thu và webhook lặp | Tổng 24M, 2 đơn |
| AT-21 | Customer vào Admin Chatbot, thử truy cập sai kênh | Từ chối; cách ly quyền/lịch sử; hai kênh chỉ đọc |
| AT-22 | AI/DB lỗi | Báo giới hạn, không bịa hay kết luận tổng thu 0 |
| AT-23 | Chuyển trạng thái sai/xem đơn người khác | Từ chối; đúng luồng có lịch sử |
| AT-24 | Thay ảnh thành công hoặc lỗi | GCS/liên kết đúng; lỗi giữ ảnh cũ |
| AT-25 | Gửi lặp yêu cầu đặt hàng | Không tạo thêm đơn/giữ ngoài ý muốn |
| AT-26 | Social thiếu email đáng tin cậy | Bổ sung/xác minh test trước checkout; không tự gộp |
| AT-27 | Profile đổi sau tạo đơn | Snapshot địa chỉ/liên hệ không đổi |
| AT-28 | Admin mời Staff, gửi lại rồi kích hoạt | Một tài khoản, chỉ link mới dùng được một lần. Khóa hoặc thu hồi chấm dứt phiên |
| AT-29 | User, Staff chưa được giao và Staff được giao gọi API vận hành | Đúng phạm vi cả danh sách và chi tiết. Staff không thể sửa giá, cấp tài khoản, phát voucher hoặc xem tổng thu |
| AT-30 | Lưu nháp, lên lịch, phát hành hai đợt cùng chương trình | Nháp không lộ, không gửi sớm. Hạn mức và lịch sử độc lập |
| AT-31 | Hai khách tranh lượt cuối, một khách bấm nhận lặp | Không vượt hạn mức, mỗi người tối đa một lượt trong đợt |
| AT-32 | Tặng khách thân thiết qua Gmail, thư lỗi rồi gửi lại, chuyển tiếp liên kết | Một lượt đúng chủ, không lộ ở tab công khai, không cấp lại khi gửi lại |
| AT-33 | Hai đơn cùng voucher, webhook lặp, hủy hoặc thu muộn | Chỉ một lượt giữ. Ghi dùng hoặc trả một lần cùng tồn. Chưa rõ thì chờ đối soát |
| AT-34 | Giỏ gồm dòng hợp lệ và không hợp lệ, có trần giảm, tổng ngoài hạn mức | Tính đúng trên dòng đủ điều kiện, không tạo phiên sai tổng, báo giá lại khi cần |
| AT-35 | Admin nhập xe và phụ kiện thật, sửa giá rồi mở ở trình duyệt khác | Đọc từ API, đúng SKU và giá, không dùng fixture. Phụ kiện giá thấp mua được qua Stripe test |
| AT-36 | Staff tạm dừng cấp, Admin tiếp tục hoặc kết thúc | Dừng nhận mới, voucher đã cấp còn hạn vẫn dùng khi tạm dừng. Kết thúc không đổi đơn đã giữ |
| AT-37 | Khách trở về từ Stripe trước webhook, khách khác cũng đang đăng nhập ở trình duyệt riêng | Chỉ đọc đơn của đúng chủ, một khoản phân bổ mỗi đơn, đúng giá sau voucher trên email và báo cáo |

## 13. Truy vết nghiệm thu giảng viên

| YC | Ca cần chứng minh |
|---|---|
| YC01 | AT-10, AT-35 |
| YC02 | AT-11, AT-12, AT-13 |
| YC03 | AT-09, login thường/logout |
| YC04 | AT-09, Google và Facebook |
| YC05 | AT-18 |
| YC06 | AT-13, AT-14, AT-33–35, AT-37 |
| YC07 | AT-01, AT-02, AT-04 |

Đây là tiêu chí cần chạy. AT-28–37 bổ sung cho phạm vi nhóm, không thay đổi đề bài của giảng viên.
