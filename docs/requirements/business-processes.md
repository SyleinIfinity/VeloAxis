# Business Processes — v0.2

Các luồng tuân thủ [Business Rules](business-rules.md), mức ưu tiên theo [Project Scope](project-scope.md). Phần đăng ký thường đã được giao trong [FR-A05](functional-requirements.md#1-tài-khoản-và-phân-quyền). Giỏ, reset mật khẩu, hoàn tiền và chức năng AI nâng cao chỉ áp dụng nếu P1 được duyệt.

## 1. Danh sách quy trình

| ID | Quy trình | Tác nhân | FR |
|---|---|---|---|
| BP-01 | Xác thực | Visitor, Customer, Admin | FR-A01, FR-A02, FR-A04, FR-A05 |
| BP-02 | Hồ sơ | Customer | FR-A03 |
| BP-03 | Catalog | Admin | FR-C01, FR-C02, FR-C05 |
| BP-04 | Hình ảnh | Customer, Admin | FR-A03, FR-C04 |
| BP-05 | Giá/khuyến mãi | Admin | FR-C02 |
| BP-06 | Tồn kho | Admin, hệ thống | FR-C03, FR-O01, FR-O04 |
| BP-07 | Khám phá sản phẩm | Visitor, Customer | FR-S01, FR-S02, FR-S04 |
| BP-08 | Mua ngay/giỏ | Customer | FR-O01, FR-S03 |
| BP-09 | Checkout | Customer, hệ thống | FR-O01, FR-O05 |
| BP-10 | Thanh toán | Customer, Stripe, hệ thống | FR-P01, FR-P02, FR-P03, FR-P04 |
| BP-11 | Xử lý đơn | Customer, Admin | FR-O02, FR-O03, FR-O04 |
| BP-12 | Email | Hệ thống, Mailtrap | FR-M01, FR-M02, FR-M03, FR-M04 |
| BP-13 | User Chatbot | Visitor, Customer | FR-B01, FR-B02, FR-B04, FR-B05 |
| BP-14 | Báo cáo/Admin Chatbot | Admin | FR-B03, FR-B04, FR-B06 |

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
- Xem và cập nhật hồ sơ theo quyền, thay avatar qua BP-04. Bổ sung email đã xác minh trước checkout khi cần (BP-12). Đổi/reset mật khẩu và liên kết tài khoản thuộc P1.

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

- Admin cập nhật giá/giảm, nhập/điều chỉnh tồn, ẩn hoặc ngừng bán; Storefront và chatbot dùng dữ liệu mới.
- Media: kiểm tra quyền/file → upload → xác minh → liên kết → dọn ảnh không còn tham chiếu. Lỗi giữ ảnh cũ.
- SKU trùng, giá sai, tồn nhỏ hơn lượng giữ hoặc thiếu dữ liệu bắt buộc: từ chối thao tác tương ứng. Đơn đã chốt không đổi.

## 4. Khám phá, mua sắm, Checkout — BP-07–BP-09

```mermaid
flowchart TD
    A[Tìm kiếm hoặc tư vấn] --> B[Chi tiết và chọn SKU]
    B --> C[Mua ngay]
    B --> D[Giỏ hàng]
    C --> E[Checkout]
    D --> E
    E --> F[Thông tin tài khoản và nhận hàng]
    F --> G[Kiểm tra giá và tồn]
    G --> H{Hợp lệ và đã xác nhận?}
    H -->|Không| I[Thông báo và điều chỉnh]
    I --> G
    H -->|Có| J[Tạo đơn và giữ tồn]
```

- Tìm kiếm theo catalog công khai; SKU hết hàng xem được nhưng không mua. Chưa login thì xác thực; thiếu email/địa chỉ thì bổ sung trước khi tạo đơn.
- Giá đổi cần xác nhận lại; thiếu tồn hoặc SKU bị ẩn thì từ chối. Không tạo đơn một phần hoặc giữ tồn lặp.
- Kết quả: đơn PENDING_PAYMENT, giá/snapshot đã chốt, hàng được giữ; chuyển BP-10. Giỏ P1 dùng cùng luồng (chọn mặt hàng trước Checkout).

## 5. Thanh toán — BP-10

```mermaid
flowchart TD
    A[Đơn chờ, đã giữ tồn] --> B[Stripe Checkout]
    B --> C[Đối soát kết quả]
    C --> D{Kết quả}
    D -->|Khoản thu hợp lệ| E[Xác nhận đơn và tiêu thụ giữ tồn]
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

Chỉ mở phiên mới khi phiên cũ không thể thu và đơn còn hiệu lực. Khoản thu được phân bổ hợp lệ chuyển BP-11 và BP-12; giữ tồn kết thúc đúng một lần theo BR-INV04/05. Hoàn tiền chỉ khi P1 được duyệt.

## 6. Xử lý đơn — BP-11

Đơn CONFIRMED → PREPARING → SHIPPING → COMPLETED. Admin cập nhật đúng vòng đời, Customer xem đơn của mình. Giao/hoàn tất không trừ tồn thêm.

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
| BP-02, BP-03 | BP-04 | Avatar/ảnh catalog |
| BP-03 | BP-05, BP-06 | SKU |
| BP-03, BP-05, BP-06 | BP-07, BP-09, BP-13 | Catalog, giá hiệu lực, tồn |
| BP-07, BP-13 | BP-08 | SKU đã chọn |
| BP-08 | BP-09 | Danh sách mua |
| BP-09 | BP-06, BP-10 | Giữ tồn, đơn cần thu |
| BP-10 | BP-06, BP-11, BP-12 | Khoản thu hợp lệ, xác nhận đơn, yêu cầu mail |
| BP-11 | BP-10, BP-06 | Đóng đơn chưa thu an toàn, giải phóng |
| BP-03, BP-06, BP-10, BP-11, BP-12 | BP-14 | Số liệu quản trị theo quyền/phạm vi |

## 11. Fixture nghiệm thu chatbot

Giá giả lập VND, mỗi dòng một SKU, các mức giảm đang hiệu lực, tồn khả dụng dương.

| SKU | Loại | Giá gốc | Giá giảm | Công khai |
|---|---|---:|---:|---|
| A | City | 10.000.000 | — | Có |
| B | MTB | 22.000.000 | 18.000.000 | Có |
| C | Road | 20.000.000 | — | Có |
| D | Folding | 12.000.000 | 9.999.999 | Có |
| E | Road | 20.000.001 | — | Có |
| F | Mũ bảo hiểm | 600.000 | 450.000 | Có |
| G | City | 19.000.000 | 15.000.000 | Không |

| ID | Ca kiểm thử | Kết quả |
|---|---|---|
| AT-01 | Hàng đang giảm | B, D, F |
| AT-02 | Xe từ 10–20 triệu | A, B, C |
| AT-03 | Xe giảm giá từ 10–20 triệu | B |
| AT-04 | B bỏ giảm, lặp AT-01/02 | D, F / A, C |
| AT-05 | D hết giảm | D giá 12M, thuộc khoảng 10–20M, không còn giảm |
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

## 13. Truy vết nghiệm thu giảng viên

| YC | Ca cần chứng minh |
|---|---|
| YC01 | AT-10 |
| YC02 | AT-11, AT-12, AT-13 |
| YC03 | AT-09, login thường/logout |
| YC04 | AT-09, Google và Facebook |
| YC05 | AT-18 |
| YC06 | AT-13, AT-14 |
| YC07 | AT-01, AT-02, AT-04 |

Nguồn fixture: PHAN_TICH_YEU_CAU_CUOI_KY.md. Ca nghiệm thu chưa được chạy. AT-01–AT-24 giữ ý nghĩa từ v0.1; AT-25–AT-27 bổ sung tình huống giao nhau.
