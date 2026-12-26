# Integration Design

## 1. Auth (Google/Facebook)

Đã chuẩn bị [tệp OAuth Client Web của Google cho local](../development/local-setup.md#tệp-xác-thực-local). Backend trao đổi code tại callback, lấy hồ sơ từ nhà cung cấp. Khóa service account dùng cho xác thực giữa các dịch vụ, tách biệt với đăng nhập của khách hàng.

Server-side opaque session, lưu hash token, cookie HttpOnly/Secure. OAuth authorization code qua Backend; state một lần ràng buộc browser/provider/expiry/return_to allowlist; PKCE khi provider hỗ trợ, nonce nếu dùng OIDC. Xác minh token/danh tính theo provider, không tin email khai báo từ frontend. Không giữ provider token dài hạn khi chỉ dùng login.

- Lưu mục đích `login`, `register` hoặc `link` cùng `state` khi bắt đầu OAuth. Khi liên kết, kiểm tra lại đúng người dùng và phiên ban đầu trước và sau khi gọi provider. Mỗi người dùng chỉ gắn một danh tính cho mỗi provider. Callback dùng mục đích đã lưu và nhận diện tài khoản theo cặp provider + subject.
- Đăng nhập chỉ nhận danh tính đã đăng ký và tài khoản đang hoạt động. Đăng ký chỉ tạo `CUSTOMER` cho danh tính mới. Nếu danh tính đã có, hướng dẫn đăng nhập. Không tự liên kết tài khoản trùng email.
- Email thiếu/chưa đáng tin: cho nhập email, gửi challenge một lần bằng Mail Function; hash token, expiry, giới hạn thử/lượt gửi; email duy nhất lưu trong hồ sơ ở trạng thái chưa xác minh cho đến khi mã hợp lệ. Sandbox test bằng inbox ảo; Live cần domain.
- Callback cùng origin frontend proxy; cookie/CSRF và return URL nhất quán local/dev/demo. Origin frontend hiện tại: `https://veloaxis.liems.io.vn/` và `https://veloaxis-web-375864115023.asia-southeast1.run.app/` (xem [URL dịch vụ đã triển khai](infrastructure-design.md#url-dịch-vụ-đã-triển-khai)). Admin seed riêng; không cấp quyền từ claims hoặc role browser.

## 2. GCS

Shared dev dùng [bucket riêng tư đã tạo tại Singapore](infrastructure-design.md#bucket-ảnh-shared-dev). Backend lấy tên bucket từ `GCS_BUCKET`. Demo dùng bucket/identity riêng. Test/CI dùng mock hoặc bucket test cô lập.

| Purpose | Object key |
|---|---|
| Avatar | avatars/{user_id}/{asset_id}.{ext} |
| Category | categories/{category_id}/{asset_id}.{ext} |
| Product/gallery | products/{product_id}/{asset_id}.{ext} |
| Brand logo tùy chọn | brands/{brand_id}/{asset_id}.{ext} |

P0 upload qua Backend: target_id phải thuộc đối tượng hợp lệ (draft catalog tạo trước khi upload), kiểm tra quyền, MIME thực, kích thước ảnh, dung lượng ≤ 5 MiB; tạo PENDING với object key UUID, upload, ghi metadata READY; attach qua API nghiệp vụ. Đối tượng mới không hiện công khai trước attach. Chuyển ảnh không xóa trước commit; cleanup asset không còn tham chiếu (kể cả order snapshot), dùng generation khi xóa. READY orphan theo TTL đề xuất 24h; không có transaction chung DB/GCS.

### Đọc ảnh và ký URL

- Backend kiểm tra quyền và trạng thái hiển thị trước khi cấp V4 signed GET. Avatar theo quyền tài khoản, ảnh catalog cấp cho storefront khi đã gắn với mục hiển thị công khai. TTL đề xuất 15 phút. Người có link có thể tải ảnh trong thời gian link còn hiệu lực. Frontend xin URL mới khi hết hạn. PostgreSQL giữ định danh object và metadata, còn URL được sinh khi cần.
- IAM của bucket tách quyền thao tác object và quyền ký. Backend dùng Application Default Credentials (ADC) để thao tác object. Khi hiện thực ký URL, `GCS_SIGNER_SERVICE_ACCOUNT` là email service account có quyền đọc object trên đúng bucket. Bật IAM Service Account Credentials API, cấp cho danh tính gọi quyền `iam.serviceAccounts.signBlob` trên signer và dùng API để ký. Quản lý quyền theo môi trường và tránh phân phối file key JSON.
- Public access prevention vẫn cho phép signed URL hợp lệ. Kiểm chứng sau tích hợp bằng một ảnh mẫu: tải trực tiếp bằng URL không ký bị từ chối, tải bằng URL do backend cấp thành công khi còn hạn, URL hết hạn bị từ chối bằng yêu cầu mới, và tài khoản ngoài phạm vi không được backend cấp link avatar.

[Google Cloud: Public access prevention](https://docs.cloud.google.com/storage/docs/public-access-prevention) · [Ký URL V4 và quyền IAM](https://docs.cloud.google.com/storage/docs/access-control/signing-urls-with-helpers)

## 3. Deployable serverless

```text
functions/
├── payment/
│   ├── checkout/
│   ├── webhook/
│   ├── common/
│   ├── tests/
│   ├── main.py
│   └── requirements.txt
└── send-mail/
    ├── templates/
    ├── tests/
    ├── main.py
    └── requirements.txt
```

Hai nhóm functions, ba deployment độc lập: veloaxis-payment-checkout (private), veloaxis-payment-webhook (public Stripe callback), veloaxis-send-mail (private). Dùng Python Functions Framework/HTTP service; build context functions tương ứng, tách runtime entrypoint/quyền. Functions không kết nối PostgreSQL. Environment dev/demo độc lập.

## 4. Stripe Checkout

```mermaid
sequenceDiagram
    participant B as Backend
    participant C as Checkout Function
    participant S as Stripe
    B->>B: Chốt đơn, giữ tồn và voucher, lưu attempt trước khi gọi
    B->>C: CreateCheckout v1
    C->>S: Create Session với key ổn định
    S-->>C: Session, URL, expiry
    C-->>B: Session result
    B->>B: Lưu session, trả URL
```

CreateCheckout v1: {version:1,request_id,order_id,payment_id,idempotency_key,environment,currency:"VND",expected_amount,items:[{name,quantity,unit_amount}],expires_at,return_url_profile}. Function kiểm tra schema và tổng, dùng return URL cấu hình allowlist (không tùy ý client); metadata order_id/payment_id trên Session và Intent. Kết quả {session_id,checkout_url,expires_at,status}. Không cho Stripe thay lượng/giá. InspectCheckout v1 nhận {version,request_id,payment_id,order_id,session_id?,intent_id?,environment}; tìm Session bằng định danh provider đã xác minh, nếu chưa tìm được thì review thủ công, không suy chưa thu. ExpireCheckout v1 cần session_id đã xác minh. Kết quả gồm Session, Intent, amounts, currency, metadata, expiry. Secret Stripe chỉ ở checkout deployment.

Attempt CREATING commit trước network; lệnh tạo lặp cùng key/tham số không mở attempt mới. Nếu không rõ kết quả, REVIEW_REQUIRED; đối soát trước retry mới. Checkout yêu cầu expires_at tối thiểu 30 phút từ thời điểm tạo Session. Đề xuất deadline đơn 35 phút từ lúc tạo, gồm tối đa 5 phút khởi tạo và ít nhất 30 phút cho Session. Gửi expires_at cố định bằng deadline đã lưu; đối chiếu expiry thực khi nhận Session. Không tạo phiên nếu thời gian còn lại không đủ, không gia hạn khi retry. Nếu không chắc đã tạo phiên, giữ reservation và đối soát; cho thử lại phiên còn mở hoặc đặt lại sau khi đóng an toàn. Nếu provider còn xử lý, giữ đến khi đối soát. Đây là điều chỉnh chính sách cần nhóm duyệt và thử Sandbox.

### Phần FastAPI cần hoàn thiện

1. `POST /api/v1/checkout/quote` và `POST /api/v1/orders` dùng chung [công thức](../requirements/roles-and-vouchers.md). Đơn giữ tồn và voucher trước khi mở phiên. Lưu tổng giảm, tổng phải trả và snapshot thông tin liên hệ. Một khóa tạo đơn gắn với người mua, SKU, số lượng, voucher và tổng khách đã xác nhận.
2. `POST /api/v1/orders/{id}/checkout` kiểm tra chủ, hạn và lần thử. Dùng lại Session hợp lệ. Nếu cần tạo mới, ghi CREATING với khóa ổn định trước khi gọi `CHECKOUT_FUNCTION_URL`. Không giữ transaction khi gọi mạng. Khi chưa rõ kết quả, trả trạng thái chờ và đối soát, không tạo phiên khác.
3. CreateCheckout v1 yêu cầu tổng các dòng bằng expected_amount. Với đơn có voucher, gửi **một dòng tổng hợp** “Đơn VeloAxis” kèm mã đơn, quantity = 1, unit_amount = expected_amount = tổng sau giảm đã lưu. Với đơn không giảm, gửi các dòng hàng và phí dương nếu có. Không truyền dòng âm hoặc trừ lần nữa ở Stripe. Trang xác nhận, lịch sử và thư vẫn hiển thị từng dòng gốc, giảm và phí.
4. VND là số nguyên, không nhân 100. Xác minh giới hạn số tiền áp dụng cho tài khoản Sandbox cả sau giảm theo [Stripe currencies](https://docs.stripe.com/currencies). Theo [Create a Checkout Session](https://docs.stripe.com/api/checkout/sessions/create), hạn phiên từ 30 phút đến 24 giờ sau khi tạo. Kiểm tra thời gian còn lại với khoảng dự phòng mạng. Không tạo phiên mới nếu không đủ hạn.
5. Đồng bộ URL trả về với cấu hình của [Khánh 03](../team/report/03-phan-van-khanh-rp.md). Hiện chuyển về `/account/orders`. Dùng đơn của phiên đăng nhập để tải trạng thái, không suy thành công từ query string. Nút thanh toán tiếp gọi API trên qua client sinh từ OpenAPI.
6. Webhook Function chuyển sự kiện sang FastAPI. Xác minh `PAYMENT_EVENT_AUDIENCE` và đúng `PAYMENT_WEBHOOK_SERVICE_ACCOUNT`. Lưu unique trước khi ACK. Inspect v1 hiện cần session_id trong triển khai. Nếu event tới sớm hoặc chỉ có intent_id, liên kết lại với attempt đã lưu hoặc chuyển review. Không tự đoán Session.
7. Worker chạy lại đối soát cho event tồn, thanh toán không rõ và đơn quá hạn. Hủy khi phiên còn mở cần expire rồi inspect lại. Lỗi mạng, sai tiền hoặc thu muộn giữ bằng chứng và chờ xử lý. [AT-13–19, AT-33–37](../requirements/business-processes.md) là điều kiện bàn giao trên Sandbox.

## 5. Webhook và đối soát

```mermaid
sequenceDiagram
    participant S as Stripe
    participant H as Webhook Function
    participant B as Backend
    participant C as Checkout Function
    S->>H: Signed webhook
    H->>H: Verify raw body
    H->>B: VerifiedPaymentEvent v1
    B->>B: Lưu event duy nhất
    B-->>H: Durable accepted
    H-->>S: ACK
    B->>C: Worker inspect trạng thái
    C-->>B: Kết quả provider
    B->>B: Commit xác nhận hoặc review
```

VerifiedPaymentEvent v1: {version:1,request_id,provider:"STRIPE",environment,provider_event_id,event_type,object_id,event_created_at,session_id?,intent_id?,order_id?,payment_id?}. Webhook kiểm chữ ký raw body, môi trường/account; chỉ chuyển trường cho phép, không gửi card/secret. Backend xác thực service caller và ghi unique event; chỉ ACK khi commit receipt; network fail retry. Worker claim event lease và inspect qua provider; tên event/metadata/redirect riêng lẻ không đủ. Event không map được payment → review. Xử lý event trùng/đến sai thứ tự dựa trên trạng thái hiện tại.

Xác nhận khi trạng thái thu thực, amount/currency, session/intent, metadata/order/attempt và môi trường đúng. Trong transaction khóa order/attempt/reservations, xác nhận còn hợp lệ, cập nhật payment SUCCEEDED + allocation, order CONFIRMED, consume tồn và voucher, history, outbox và event processed. Nếu thu muộn/thu trùng/sai lệch: giữ bằng chứng khoản thu, cờ review, không tự phân bổ lần hai. Cancel/expire kiểm provider ngoài transaction, xác minh lại trạng thái dưới khóa trước release tồn và voucher. Không mở phiên mới khi còn kết quả mơ hồ. Không tự refund P0.

## 6. Mailtrap

SendMail v1:

- Chung: {version:1,request_id,outbox_id,event_type,environment,recipient,template_data}.
- ORDER_PAYMENT_SUCCEEDED template_data: {order_id,order_number,payment_id,currency,total_amount,paid_at,customer_name,items:[{name,quantity,unit_price}]} lấy snapshot.
- EMAIL_VERIFY và PASSWORD_CHANGE_OTP dùng `otp_code` 6 số và `expires_minutes=5`. EMAIL_VERIFY cũng hỗ trợ verification_url.
- PASSWORD_RESET dùng `reset_url` trên `https://veloaxis.liems.io.vn/reset-password` và `expires_minutes=15`. Token ngẫu nhiên dùng một lần. Chỉ lưu hash trong auth_challenges.
- Với [nhiệm vụ 02 của Bin](../team/mission/02-nguyen-luong-bin.md), Backend commit challenge trước khi gọi `POST /v1/send-mail` với outbox_id là UUID challenge. Đặt `MAIL_FUNCTION_URL` bằng origin HTTPS của dịch vụ Cloud Run riêng tư, dùng ID token theo origin đó. Chỉ cho phép HTTP loopback khi dev/test. Không log mã, URL khôi phục hay nội dung phản hồi. Nếu OTP chưa được xác nhận gửi, API trả 503 và giữ hạn mức. Gửi liên kết khôi phục bằng tác vụ sau phản hồi chung, chưa có hàng đợi bền vững cho các thư xác thực.
- Kết quả {outbox_id,status,provider_message_id?,error_code?,retry_after_seconds?}; status PROVIDER_ACCEPTED/RETRYABLE/FAILED_PERMANENT/OUTCOME_UNKNOWN.

Mail worker claim PENDING → SENDING, ghi attempt, commit; Function render HTML đã escape và plain text, gọi Mailtrap (`MAILTRAP_MODE=live` với domain đã xác minh `veloaxis.liems.io.vn`, sender `no-reply@veloaxis.liems.io.vn` trên `veloaxis-send-mail-dev`, hoặc `MAILTRAP_MODE=sandbox` khi kiểm thử/demo); cập nhật status sau trả lời. Tối đa 3 lần gọi tổng cộng cho lỗi xác định retryable, backoff hữu hạn. Timeout hoặc mất kết quả sau khi có khả năng gửi → OUTCOME_UNKNOWN và đối soát; lease SENDING hết không tự resend. Không cam kết exactly-once đối với provider. Mail lỗi không đảo payment; provider accepted không đồng nghĩa delivered.

## 7. Quyền và contract checks

Trong lệnh gửi Function, `environment` phải khớp `APP_ENV` của deployment, ví dụ `dev`. Theo dõi riêng chế độ thanh toán Stripe và chế độ gửi Mailtrap. Không suy ra thư sẽ vào hộp thử từ việc Stripe đang ở chế độ test.

FastAPI/worker → private functions bằng service identity ID token đúng audience, IAM Invoker. Webhook → Backend qua HTTPS `/internal/v1/payment-events`, kiểm token Google-signed với issuer, audience, expiry và service principal allowlist; không nhận callback chỉ qua header tự khai. Mỗi deployment chỉ secret cần thiết. Test contract và lỗi provider, auth, event lặp, hạn phiên, mail không rõ, ảnh thay lỗi theo AT-13–AT-19/AT-24/AT-26.

## 8. Gửi thư đến Gmail

Mở rộng hợp đồng [SendMail](../../contracts/commands/send-mail.v1.schema.json), template, validation và test cả phía gửi lẫn nhận trước khi bật tác vụ mới. Phát hành Function hỗ trợ sự kiện mới trước producer. Gmail là hộp thư nhận, Mailtrap Live là bên gửi. Sandbox chỉ dùng kiểm thử cô lập.

| Sự kiện đích | Nội dung | Khóa chống tạo yêu cầu trùng |
|---|---|---|
| STAFF_INVITED | Tên đăng nhập, URL kích hoạt từ origin cấu hình, hạn dùng. Không gửi mật khẩu | invitation_id, gửi lại chủ động tạo lời mời mới và vô hiệu mã cũ |
| VOUCHER_GRANTED | Tên chương trình, điều kiện, hạn, liên kết tới ví sau đăng nhập | voucher_id, gửi lại dùng cùng lượt đã cấp |
| ORDER_PAYMENT_SUCCEEDED | Bổ sung subtotal_amount, discount_amount, shipping_fee, total_amount. Dòng theo giá niêm yết trên snapshot | order_id và loại sự kiện |

Lời mời chỉ giữ hash trong bảng xác minh. Phần cần chuyển cho worker phải được bảo vệ ngắn hạn theo [thiết kế outbox](database-design.md#8-email), xóa sau gửi hoặc hết hạn. Worker bỏ thư mời hết hạn hay đã thu hồi. Thư tặng riêng gửi từng người, không đưa danh sách khách vào nội dung. Kiểm tra lại người nhận và trạng thái trước khi gửi. Chỉ kiểm chứng Live với hộp thư được phép.
