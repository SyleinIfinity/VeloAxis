# Thanh toán Stripe

## 1. Phạm vi và kiến trúc (phần A — context cốt lõi)

**Theo phân công:** Stripe-hosted Checkout, FastAPI trên VPS, PostgreSQL, hai Cloud Run functions và Mailtrap. Chỉ sử dụng môi trường thử nghiệm. Các schema, trạng thái nội bộ, hợp đồng API, worker và cơ chế xác thực callback dưới đây là **đề xuất kỹ thuật**, chưa được nhóm phê duyệt.

| Thành phần | Trách nhiệm |
|---|---|
| Frontend | Yêu cầu checkout, chuyển khách sang Stripe, hiển thị kết quả từ FastAPI |
| FastAPI | Xác thực khách, tính tiền, quản lý Order/Payment, đối soát, xử lý sự kiện và Outbox |
| PostgreSQL | Lưu snapshot đơn, lần thanh toán, sự kiện và công việc gửi email |
| Checkout Function (private IAM) | Tạo và truy vấn Checkout Session/Payment Intent qua Stripe API |
| Stripe | Thu tiền và phát sự kiện; Hosted Checkout không để shop trực tiếp thu thập dữ liệu thẻ |
| Webhook Function (public HTTPS) | Xác minh chữ ký Stripe, chuyển sự kiện hợp lệ về FastAPI |
| Send Mail Function (private IAM) | Gửi email thông qua Mailtrap; do Đỗ Thành An phụ trách |
| Secret Manager | Lưu thông tin xác thực của Functions |

```mermaid
sequenceDiagram
    actor U as User
    participant B as FastAPI
    participant D as PostgreSQL
    participant C as Checkout Function
    participant S as Stripe
    participant W as Webhook Function
    participant M as Send Mail Function
    participant T as Mailtrap
    U->>B: Xác nhận mua hàng
    B->>D: Lưu Order và Payment attempt
    B->>C: Tạo Session (ID token)
    C->>S: Create Checkout Session
    S-->>C: Session và URL
    C-->>B: Session và URL
    B->>D: Lưu liên kết Session
    B-->>U: Checkout URL
    U->>S: Thanh toán
    par Redirect
        S-->>U: Trở về website
    and Webhook
        S->>W: Event
        W->>B: Event đã xác minh (HMAC)
        B->>D: Lưu event bền vững
        B-->>W: ACK
        W-->>S: HTTP 2xx
    end
    B->>C: Truy vấn Stripe để đối soát
    C->>S: Retrieve
    S-->>C: Trạng thái hiện tại
    C-->>B: Kết quả
    B->>D: Transaction Payment + Order + Outbox
    B->>M: Outbox worker yêu cầu gửi email
    M->>T: Gửi email
```

Redirect và webhook độc lập, không giả định thứ tự. **Chỉ FastAPI có quyền quyết định trạng thái nghiệp vụ.** Functions không truy cập trực tiếp bảng Order/Payment. Các quy tắc trong mục 2–7 là nguồn tham chiếu chính khi thiết kế và lập trình; phần B là hướng dẫn thực hành, không phải yêu cầu đã triển khai.

## 2. Stripe và quy tắc tiền tệ

### 2.1. Đối tượng và trạng thái Stripe

| Đối tượng | Vai trò |
|---|---|
| Checkout Session (`cs_...`) | Phiên Checkout, URL, số tiền, thời hạn và trạng thái thanh toán |
| Payment Intent (`pi_...`) | Quá trình thu tiền, số tiền thực thu và trạng thái giao dịch |
| Charge (`ch_...`) | Bản ghi một lần thu tiền qua Payment Intent |
| Event (`evt_...`) | Thông báo sự kiện Stripe |
| Refund (`re_...`) | Yêu cầu hoàn một phần hoặc toàn bộ khoản thu |

Hosted Checkout ở `mode=payment` quản lý Payment Intent tương ứng; không tạo thêm Intent độc lập cho cùng phiên. Trường `payment_intent` có thể chưa được gán khi Session vừa được tạo. [S07], [S09], [S10]

| Trường | Giá trị | Ý nghĩa |
|---|---|---|
| Session `status` | `open` / `complete` / `expired` | Còn mở / Checkout hoàn tất / hết hạn |
| Session `payment_status` | `unpaid` / `paid` / `no_payment_required` | Chưa trả / đã trả / không cần thu tiền (ngoài phạm vi đơn giá trị dương) |
| Intent `status` | `requires_payment_method` | Cần phương thức thanh toán hoặc thử lại |
| | `requires_confirmation` | Chờ xác nhận |
| | `requires_action` | Cần thao tác bổ sung, ví dụ 3D Secure |
| | `processing` | Đang xử lý |
| | `requires_capture` | Đã ủy quyền, chờ thu tiền; ngoài phạm vi thu tự động |
| | `succeeded` / `canceled` | Thu thành công / Intent bị hủy |

Session `complete` không đồng nghĩa `paid`. Các trạng thái không nhất thiết diễn ra tuần tự. Điều kiện xác nhận đơn quy định tại mục 4.3. [S09]–[S11]

### 2.2. VND và giới hạn

- VND là zero-decimal currency: 350.000 VNĐ → `currency=vnd`, `unit_amount=350000`; không nhân 100. USD có hai chữ số thập phân: 12,50 USD → 1250.
- PostgreSQL dùng `BIGINT` cho số tiền nguyên VND; không dùng `FLOAT`. Lưu mã tiền tệ cùng số tiền; nếu mở rộng đa tiền tệ, áp dụng đơn vị nhỏ nhất tương ứng.
- Mức tối thiểu phụ thuộc đồng tiền quyết toán và phương thức thanh toán (ví dụ USD thường là 0,50 USD). Giới hạn tối đa còn phụ thuộc mạng thẻ/khu vực; chưa chốt giới hạn VND trước khi thử Sandbox, đặc biệt với xe giá cao.
- Giá trị tham chiếu về giới hạn tối đa theo tài liệu Stripe trong lần nghiên cứu trước: phần lớn mạng thẻ 12 chữ số ở đơn vị nhỏ nhất; Cartes Bancaires 10, American Express thường 9. Không coi đây là giới hạn mặc định của mọi API/tài khoản. [S08]

### 2.3. Quy tắc tạo Checkout

- FastAPI tính tổng từ snapshot giá, số lượng, giảm giá, phí vận chuyển đã xác nhận; không tin số tiền hoặc URL chuyển hướng do client gửi.
- Tạo Payment attempt và idempotency key trước khi gọi Function. Chỉ trả Checkout URL khi đã kiểm tra và lưu Session ID.
- Session mặc định hết hạn sau 24 giờ; `expires_at` cho phép từ 30 phút đến 24 giờ kể từ lúc tạo.
- Dùng `payment_method_types=["card"]`, `mode=payment`; thu tự động trong phạm vi ban đầu. Tắt Adaptive Pricing, điều chỉnh số lượng và mã khuyến mãi trực tiếp trên Checkout nếu chưa được hỗ trợ trong nghiệp vụ; mọi điều chỉnh phải khớp snapshot.
- `success_url` và `cancel_url` do backend cấu hình. Truy cập success URL không xác nhận thanh toán; quay lại qua cancel URL không tự hủy hoặc đánh dấu thất bại. Trang kết quả chỉ đọc trạng thái đơn thuộc người dùng đã xác thực. [S07], [S09], [S11], [S20]

## 3. Mô hình dữ liệu và trạng thái nội bộ

### 3.1. Bảng dữ liệu đề xuất

| Bảng | Trường chính |
|---|---|
| `orders` | `id`, `user_id`, `total_amount`, `currency`, `order_status`, `created_at` |
| `order_items` | `order_id`, `product_id`, `product_name`, `unit_price`, `quantity` |
| `payments` | `id`, `order_id`, `provider`, `environment`, `expected_amount`, `paid_amount`, `currency`, `status`, `stripe_session_id`, `stripe_payment_intent_id`, `idempotency_key`, `expires_at`, `paid_at`, `last_error_code` |
| `payment_events` | `stripe_event_id`, `event_type`, `object_id`, `received_at`, `processing_status`, `retry_count`, `processed_at`, `payload` (tối thiểu) |
| `outbox_events` | `id`, `order_id`, `event_type`, `dedup_key`, `payload`, `status`, `retry_count`, `next_retry_at`, `sent_at` |
| `refunds` (mở rộng) | `stripe_refund_id`, `payment_id`, `amount`, `status`, `created_at` |

### 3.2. Ràng buộc và bất biến nghiệp vụ

- `order_items` lưu snapshot tên, giá và số lượng; tổng tiền không phụ thuộc giá catalog thay đổi sau khi đặt.
- Order 1–N Payment attempts; mỗi attempt có key riêng. Chỉ một phiên hoạt động tại một thời điểm. Khóa Order hoặc dùng cập nhật có điều kiện khi tạo attempt; chỉ mở phiên mới sau khi xác minh phiên cũ hết hạn/đã được expire và không còn giao dịch đang xử lý hoặc chưa rõ kết quả.
- UNIQUE: Session ID, Payment Intent ID khi khác null, Stripe Event ID, Outbox `dedup_key`; phân phạm vi theo tài khoản/môi trường nếu dùng nhiều tài khoản. Khóa attempt/idempotency cũng phải duy nhất trong phạm vi tương ứng.
- Không giới hạn vật lý một bản ghi thu thành công theo Order đến mức làm mất bằng chứng khoản thu trùng. Ghi nhận cả hai khoản nếu Stripe đã thu hai lần; chỉ thực hiện nghiệp vụ xác nhận đơn một lần và chuyển khoản thừa sang đối soát/hoàn tiền.
- Không lưu PAN, CVC, secret hoặc dữ liệu thẻ nhạy cảm; giới hạn quyền truy cập và thời gian giữ payload sự kiện.

### 3.3. Payment state machine

| Trạng thái nội bộ | Ý nghĩa | Chuyển tiếp chính và điều kiện |
|---|---|---|
| `CREATING` | Đang tạo Session | `PENDING` khi lưu Session; `REVIEW_REQUIRED` khi không rõ kết quả tạo |
| `PENDING` | Chờ thanh toán | Giữ nguyên khi lỗi thẻ có thể thử lại; `PROCESSING` khi Stripe đang xử lý; `SUCCEEDED` nếu đối soát đạt; `EXPIRED` khi hết hạn; `CANCELLED` khi kết thúc hợp lệ; `FAILED` khi thất bại cuối cùng; `REVIEW_REQUIRED` nếu sai lệch |
| `PROCESSING` | Đang thu tiền | `SUCCEEDED` nếu đối soát đạt; `FAILED` nếu thất bại cuối cùng; `REVIEW_REQUIRED` nếu sai lệch |
| `SUCCEEDED` | Khoản thu đã xác nhận | Không lùi trạng thái do webhook cũ; theo dõi refund riêng |
| `FAILED` | Attempt thất bại cuối cùng | Cho phép attempt mới khi an toàn |
| `EXPIRED` | Phiên hết hạn | Xác minh trước khi mở attempt mới |
| `CANCELLED` | Attempt kết thúc có chủ đích | Không suy ra từ cancel URL |
| `REVIEW_REQUIRED` | Kết quả không rõ hoặc sai lệch | `SUCCEEDED` nếu xác minh khoản thu hợp lệ; `PENDING` nếu xác minh phiên còn mở; xử lý các kết quả còn lại theo chính sách đối soát đã chốt |

Bắt đầu tại `CREATING`. Bảng mô tả chuyển tiếp thông thường, không thay thế quy trình xử lý ngoại lệ tại mục 4.3. Phải giữ bằng chứng và đối soát khoản thu đến sau trạng thái kết thúc.

Order và Payment độc lập: Order có thể chờ thanh toán, xác nhận, giao hàng, hoàn tất, hủy; attempt thất bại/hết hạn không mặc định hủy đơn. Chính sách tồn kho, hủy và giao nhận cần thống nhất với Huỳnh Minh Dũng.

## 4. Metadata, idempotency và đối soát

### 4.1. Metadata

Đặt `order_id`, `payment_id` trên Checkout Session; đặt riêng `payment_intent_data.metadata` để liên kết Intent vì metadata Session không tự đồng bộ sang Intent. Không lưu dữ liệu nhạy cảm trong metadata. Dùng `client_reference_id` hỗ trợ truy vết Order; không dùng metadata đơn độc làm căn cứ xác nhận thu tiền.

### 4.2. Idempotency

| Vị trí | Cơ chế |
|---|---|
| Tạo Checkout | FastAPI lưu key ổn định cho từng attempt; Checkout Function truyền `Idempotency-Key` tới Stripe |
| Retry tạo Session | Cùng key và cùng tham số; không mở attempt khác khi kết quả cũ chưa rõ |
| Nhận webhook | UNIQUE Event ID; ghi bền vững, retry event chưa xử lý xong |
| Xác nhận Order | Transaction + khóa bản ghi/cập nhật có điều kiện + Outbox dedup key |

Stripe API v1 có thể lưu cả lỗi 500 sau khi bắt đầu thực thi và loại bỏ key sau ít nhất 24 giờ. Khi kết quả chưa rõ, kể cả vượt thời hạn lưu key, phải đối soát trước khi tạo phiên khác. Key mới không phải cách retry cùng giao dịch. [S13]

### 4.3. Điều kiện xác nhận và xử lý sai lệch

1. Xác định Payment attempt theo Session ID và metadata; kiểm tra đúng Order, tài khoản và môi trường Stripe.
2. Truy vấn trạng thái hiện tại từ Stripe qua Checkout Function private; đối chiếu Payment Intent khi có.
3. Kiểm tra `mode=payment`, `payment_status=paid`, `amount_total`, `currency` khớp snapshot giá trị dương; đối chiếu line items nếu Checkout được phép thay đổi giỏ.
4. Đối chiếu Intent ID, trạng thái `succeeded` và `amount_received` phù hợp nếu có Intent. Không xác nhận dựa duy nhất vào tên event hoặc redirect.
5. Trong transaction PostgreSQL, khóa Order/Payment, kiểm tra đã xác nhận cho Payment khác, xung đột hủy đơn hoặc tồn kho. Cập nhật Payment, Order và ghi Outbox đúng một lần; đánh dấu sự kiện đã xử lý nhất quán với transaction.
6. Nếu sai lệch hoặc chưa rõ kết quả: lưu event, mã tham chiếu, số tiền thực thu và trạng thái Stripe; chuyển `REVIEW_REQUIRED` hoặc giữ trạng thái thành công đã xác nhận và gắn cờ đối soát nếu cần. Cảnh báo quản trị, không tự xác nhận. Khoản thu sau hủy đơn hoặc thu trùng phải được giữ chứng cứ và xử lý theo chính sách hoàn tiền; không bỏ qua vì thiếu bản ghi nội bộ.

## 5. Webhook và bảo mật

### 5.1. Sự kiện

| Event | Xử lý |
|---|---|
| `checkout.session.completed` | Luồng xác nhận chính: đối soát mục 4.3 |
| `checkout.session.expired` | Đối soát và đánh dấu hết hạn nếu chưa thu tiền |
| `payment_intent.payment_failed` | Ghi lỗi; cho thử lại khi Session còn hiệu lực |
| `payment_intent.succeeded` | Đối soát bổ sung; không mở luồng xác nhận đơn độc lập |
| `checkout.session.async_payment_succeeded` / `checkout.session.async_payment_failed` | Mở rộng cho phương thức thanh toán chậm; xác nhận theo mục 4.3 hoặc ghi thất bại |
| `refund.created`, `refund.updated`, `refund.failed`, `charge.refunded` | Mở rộng; đối soát refund, không cộng trùng khoản hoàn |

Dùng Session làm điểm vào chính của nghiệp vụ; Intent chỉ bổ sung. Event có thể đến lặp hoặc sai thứ tự. Stripe Live Mode retry tối đa 3 ngày; Sandbox retry 3 lần trong vài giờ theo tài liệu đã tra cứu. Không phụ thuộc vào Stripe retry như cơ chế khôi phục duy nhất. [S11], [S12]

### 5.2. Tiếp nhận bền vững

1. Webhook Function đọc HTTP raw body và `Stripe-Signature` trước khi parse JSON; dùng Stripe SDK với signing secret đúng endpoint, kiểm tra chữ ký và thời gian ký. Sai chữ ký/payload → HTTP 400, không forward.
2. Kiểm tra `livemode`, tài khoản/sandbox, loại event và phiên bản API; ưu tiên snapshot events cho Checkout API v1. Thin events cần cơ chế truy vấn và schema tương ứng. Chỉ forward sự kiện được hỗ trợ, không thực hiện nghiệp vụ cho event ngoài phạm vi.
3. Gửi callback HTTPS đến FastAPI theo mục 6.3. FastAPI ghi event bền vững, dedup theo Event ID và ACK. Event đã lưu trước đó được ACK lại; worker vẫn xử lý event chưa hoàn thành.
4. Function chỉ ACK HTTP 2xx cho Stripe khi event hợp lệ cần xử lý đã được lưu bền vững (hoặc có hàng đợi bền vững thay thế). Nếu FastAPI chưa lưu được, trả lỗi phù hợp để Stripe retry.
5. Worker đọc event, đối soát mục 4.3; retry lỗi tạm thời, chuyển lỗi không thể tự sửa sang xử lý thủ công. Không chờ gửi email trước khi ACK.

### 5.3. Quyền và thông tin xác thực

| Danh tính | Quyền/phạm vi |
|---|---|
| Deployer | Deploy từ source, dùng runtime service account (`roles/iam.serviceAccountUser`), cấu hình IAM theo nhiệm vụ |
| Build service account | `roles/run.builder` nếu chưa cấp theo quy trình build từ source |
| Checkout runtime | `roles/secretmanager.secretAccessor` trên Stripe API key |
| Webhook runtime | `roles/secretmanager.secretAccessor` trên Stripe signing secret và secret callback |
| FastAPI caller | `roles/run.invoker` trên Checkout Function và Send Mail Function nếu được cấp |
| Stripe | Gọi public HTTPS của Webhook Function; không có Google IAM identity |

Tách deployer, build, runtime và caller identity; không cấp Owner/Editor cho runtime chỉ để tránh lỗi quyền. Private ở đây là yêu cầu xác thực IAM; ingress phải cho phép đường mạng từ VPS. Không dùng internal-only ingress nếu chưa có kết nối phù hợp. [S15]–[S19]

FastAPI → private Functions: `Authorization: Bearer <ID_TOKEN>` (Google-signed ID token, audience là service URL hoặc custom audience đã cấu hình). OAuth access token thông thường không thay thế ID token. Compute Engine có thể dùng service account gắn vào VM và metadata server; VPS ngoài Google Cloud ưu tiên Workload Identity Federation nếu có IdP phù hợp; service account key là phương án dự phòng nếu chính sách cho phép, lưu ngoài Git, quản lý luân chuyển và thu hồi. [S18]

| Cấu hình | Nơi sử dụng | Giá trị |
|---|---|---|
| `STRIPE_SECRET_KEY` | Checkout | Test secret key, Secret Manager |
| `STRIPE_WEBHOOK_SECRET` | Webhook | Signing secret của endpoint, Secret Manager |
| `BACKEND_WEBHOOK_SECRET` | Webhook và FastAPI | Khóa riêng HMAC, Secret Manager/VPS secret store |
| `BACKEND_WEBHOOK_URL` | Webhook | URL HTTPS callback, cấu hình thường |
| `SHOP_BASE_URL` | Checkout | Origin frontend được phép, cấu hình thường |

Secret Manager: tạo secret version, cấp quyền ở mức từng secret, gắn biến môi trường hoặc mount file vào runtime; ưu tiên pin version với biến môi trường để kiểm soát rollout. Không truyền credentials trong request nghiệp vụ, không lưu/log key, token, signing secret hay chữ ký đầy đủ. [S17]

## 6. API contracts đề xuất

### 6.1. Fixture dùng chung

| Thuộc tính | Giá trị giả lập |
|---|---|
| Order / Payment | `ORD-0001` / `PAY-0001` |
| Sản phẩm | Xe đạp: 1 × 12.000.000 VNĐ; mũ bảo hiểm: 2 × 350.000 VNĐ |
| Tổng | 12.700.000 VNĐ; chưa tính vận chuyển/giảm giá |
| Stripe IDs | `cs_test_EXAMPLE`, `pi_EXAMPLE`, `evt_EXAMPLE` |

Ví dụ không dùng được để thanh toán thật. Ký hiệu ID là string; tiền là integer theo VND; `quantity` là integer dương; timestamp Stripe là Unix seconds. Các trường và endpoint nội bộ cần nhóm review.

### 6.2. FastAPI → Checkout Function → Stripe

**Create:** HTTP POST private, `operation=create_checkout`. Request nội bộ:

```json
{
  "operation": "create_checkout",
  "order_id": "ORD-0001",
  "payment_id": "PAY-0001",
  "idempotency_key": "checkout:PAY-0001",
  "currency": "vnd",
  "expected_amount": 12700000,
  "items": [
    {"name": "Xe đạp", "unit_amount": 12000000, "quantity": 1},
    {"name": "Mũ bảo hiểm", "unit_amount": 350000, "quantity": 2}
  ]
}
```

Function kiểm tra schema, currency, số lượng, giá và tổng items khớp `expected_amount`. Chuyển thành tham số Stripe SDK cho `POST /v1/checkout/sessions` (SDK mã hóa theo định dạng API):

```json
{
  "mode": "payment",
  "payment_method_types": ["card"],
  "line_items": [
    {"price_data": {"currency": "vnd", "product_data": {"name": "Xe đạp"}, "unit_amount": 12000000}, "quantity": 1},
    {"price_data": {"currency": "vnd", "product_data": {"name": "Mũ bảo hiểm"}, "unit_amount": 350000}, "quantity": 2}
  ],
  "client_reference_id": "ORD-0001",
  "metadata": {"order_id": "ORD-0001", "payment_id": "PAY-0001"},
  "payment_intent_data": {"metadata": {"order_id": "ORD-0001", "payment_id": "PAY-0001"}},
  "success_url": "https://shop.example.com/payment/success?session_id={CHECKOUT_SESSION_ID}",
  "cancel_url": "https://shop.example.com/payment/cancel"
}
```

Truyền idempotency key ở header/SDK request option, không phải tham số body Stripe. `expires_at` có thể cấu hình theo mục 2.3. Nếu có phí/giảm giá, thiết kế biểu diễn chính xác trong line items hoặc cấu hình Stripe trước khi sử dụng.

**Response create (HTTP 200):** `payment_id`, `session_id` (Stripe `id`), `checkout_url` (Stripe `url`), `amount_total`, `currency`, `status`, `payment_status`, `expires_at`, `livemode`; `payment_intent` có thể null. FastAPI kiểm tra khớp attempt/snapshot/môi trường trước khi lưu.

**Retrieve:** `operation=retrieve_checkout`, `session_id`. Trả các trường Session ở trên và `mode`, `client_reference_id`, `metadata`, Intent ID, trạng thái và `amount_received` nếu có; cung cấp dữ liệu line items khi cần đối soát. Không trả credentials hoặc dữ liệu thẻ. FastAPI dùng operation này trong mục 4.3.

### 6.3. Webhook Function → FastAPI

Endpoint: `POST /internal/payments/stripe/events` qua HTTPS, không dùng cookie hoặc session của khách hàng.

| Trường envelope | Kiểu / ý nghĩa |
|---|---|
| `event_id` | string; Stripe Event ID, dedup |
| `event_type` | string; loại sự kiện |
| `api_version` | string hoặc null theo dữ liệu Stripe |
| `created` | integer; timestamp của Stripe event |
| `livemode` | boolean; phân biệt test/live |
| `object` | object; dữ liệu đối tượng Stripe cần cho truy vết và đối soát |

`object` của Checkout chứa `id`, `payment_intent` (nullable), `payment_status`, `amount_total`, `currency`, `metadata` và trạng thái cần thiết; event về Intent/Refund dùng schema tương ứng. Kiểm tra tài khoản/sandbox theo cấu hình endpoint; bổ sung account ID khi cần nhiều tài khoản.

Xác thực callback: HMAC-SHA256 với khóa riêng trên timestamp gửi callback và raw body, so sánh chữ ký constant-time; giới hạn độ lệch thời gian đề xuất 5 phút; dedup Event ID. Thống nhất header, encoding, format dữ liệu ký và cơ chế luân chuyển khóa trước khi viết code. Timestamp ký callback khác thời điểm Stripe tạo event. Không dùng Stripe signing secret làm khóa nội bộ. HTTP 2xx sau ACK bền vững theo mục 5.2.

### 6.4. FastAPI → Send Mail Function

Event `order.payment_succeeded` do FastAPI ghi trong transaction xác nhận. Payload lấy từ snapshot đơn:

| Trường | Kiểu / ý nghĩa |
|---|---|
| `event_id`, `event_type` | string; ID Outbox và tên event |
| `order_id`, `payment_id` | string; mã đơn và khoản thu được xác nhận |
| `recipient`, `customer_name` | string; người nhận và tên khách |
| `currency`, `total_amount` | string / integer; tiền tệ và tổng đã trả |
| `items` | array; mỗi phần tử gồm `name` (string), `quantity`, `unit_price` (integer) |

Worker gửi qua Send Mail Function private, ghi kết quả và retry có giới hạn. Mailtrap lỗi không làm lùi trạng thái Payment/Order. Outbox dedup key ngăn tạo yêu cầu gửi trùng; cần phối hợp An về dedup phía nhận và response. Nếu provider đã nhận mail nhưng mất phản hồi, không mặc định bảo đảm gửi đúng một lần tuyệt đối. Test email chỉ trong Mailtrap Email Sandbox. [S21]

**Cần thống nhất với [Mailtrap](mailtrap-email.md)** — mẫu email còn có `payment_status` và `paid_at`. Chốt ý nghĩa của `payment_id` và các trường bắt buộc trước khi tạo contract chung.

## 7. Xử lý lỗi và vận hành

| Lỗi | Hướng xử lý |
|---|---|
| ID token thiếu/sai, IAM thiếu quyền | 401/403; kiểm tra audience, service account, Invoker |
| Request checkout sai schema/tổng | 400; sửa dữ liệu, không retry vô điều kiện |
| Stripe/Cloud Run timeout, lỗi mạng | Giữ attempt; retry theo mục 4.2, đối soát kết quả |
| Rate limit/lỗi tạm thời | Backoff, giới hạn retry |
| Webhook sai chữ ký | 400; không forward |
| Callback FastAPI chưa lưu được event | 5xx từ Webhook Function; không ACK sớm |
| Worker xử lý lỗi tạm thời | Giữ event chờ xử lý; retry nội bộ |
| Sai mã đơn/tiền tệ/số tiền/trạng thái, thu trùng, đơn hủy | Mục 4.3; lưu bằng chứng, cảnh báo quản trị |
| Mailtrap lỗi | Retry Outbox theo mục 6.4 |

Timeout đề xuất ban đầu: kết nối 3 giây, đọc 10 giây cho mỗi request ra ngoài, Cloud Run 30 giây; timeout client phải phù hợp ngân sách thời gian toàn chuỗi và điều chỉnh theo đo đạc. Log `request_id`, `order_id`, `payment_id`, `session_id`, `event_id`, mã lỗi, độ trễ, retry count; không log secret, token, chữ ký hoặc thông tin cá nhân không cần thiết. Cảnh báo event tồn đọng, lỗi lặp và giao dịch chờ đối soát.

## 8. Quyết định còn mở

| Nội dung | Trạng thái |
|---|---|
| Stripe Hosted Checkout, FastAPI, PostgreSQL, hai Functions, Mailtrap | Kiến trúc theo phân công |
| Schema, state machine, API contracts, HMAC, Outbox worker | Đề xuất; cần review |
| Sandbox của nhóm, VND, giới hạn giao dịch | Chưa thử nghiệm thực tế |
| Project, Billing, region, Python/Stripe SDK/API version, IAM, danh tính VPS | Chưa cấu hình hoặc xác minh |
| Tồn kho, thời hạn giữ đơn, hủy Order, phí vận chuyển, giảm giá, xử lý thu trùng | Thống nhất với Huỳnh Minh Dũng |
| Payload email, dedup, retry và response | Thống nhất với Đỗ Thành An |
| Refund, phương thức thanh toán chậm, thanh toán thật | Nghiên cứu/mở rộng, chưa bắt buộc |
| Deploy, kiểm thử | Chưa thực hiện |

---

**Phần B — Hướng dẫn, kiểm thử và tham chiếu (đọc theo nhu cầu).**

## 9. Stripe Sandbox: thiết lập và kiểm tra

### 9.1. Điều kiện tài khoản

Stripe Payments nhận tiền thật yêu cầu quốc gia đăng ký được hỗ trợ, xác minh cá nhân/doanh nghiệp, tài khoản ngân hàng và các điều kiện liên quan. Việt Nam chưa có trong danh sách mở tài khoản Stripe Payments trực tiếp theo tài liệu đã tra cứu ngày 16/12/2026. Hỗ trợ VND không đồng nghĩa hỗ trợ đăng ký tại Việt Nam. Chỉ nghiên cứu Sandbox; không khai báo thông tin doanh nghiệp sai. Nếu thương mại hóa, đánh giá lại cổng thanh toán và điều kiện pháp lý. [S01], [S02], [S08]

| Môi trường | Dữ liệu | Keys | Tiền |
|---|---|---|---|
| Sandbox / Test Mode | Kiểm thử | `pk_test_...`, `sk_test_...` | Giả lập |
| Live Mode | Vận hành | `pk_live_...`, `sk_live_...` | Thật |

Stripe phân biệt general sandbox và test mode sandbox; ưu tiên general sandbox để cô lập dữ liệu và cấu hình. [S03]

### 9.2. Tạo môi trường

**Dashboard:** đăng ký tại <https://dashboard.stripe.com/register> bằng thông tin hợp lệ nếu có thể; mở bộ chọn tài khoản → Sandboxes → tạo/chọn sandbox → API keys → lấy test key. Kiểm tra đối tượng Session, Intent, Event trong đúng sandbox; đăng ký webhook khi có endpoint.

**CLI ẩn danh:** cài Stripe CLI theo [S04]; nếu chưa đăng nhập, có thể tạo sandbox tạm bằng:

```bash
stripe --version
stripe sandbox create --help
stripe sandbox create --email "your-email@example.com"
```

Sandbox ẩn danh hết hạn sau 7 ngày; `stripe sandbox claim` bắt đầu nhận quyền sở hữu trước khi hết hạn, không bảo đảm đủ điều kiện mở tài khoản lâu dài. Không dùng sandbox tạm làm môi trường vận hành. Khả năng tạo, truy cập Dashboard và đăng ký webhook cần xác nhận với tài khoản nhóm. [S05]

### 9.3. Keys và thẻ test

| Credential | Vai trò |
|---|---|
| Publishable key `pk_test_...` | Stripe SDK frontend nếu dùng; Hosted Checkout redirect không bắt buộc |
| Secret key `sk_test_...` | Stripe API; chỉ dùng ở Checkout Function |
| Signing secret `whsec_...` | Webhook endpoint; secret từ `stripe listen` khác secret của endpoint Dashboard |

Vị trí lưu và quyền truy cập: mục 5.3. Không dùng thông tin thẻ thật trong sandbox.

| Kịch bản | Số thẻ thử nghiệm |
|---|---|
| Thành công | `4242 4242 4242 4242` |
| Từ chối | `4000 0000 0000 0002` |
| Thiếu số dư | `4000 0000 0000 9995` |
| 3D Secure | `4000 0025 0000 3155` |

Dùng ngày hết hạn trong tương lai, CVC thử nghiệm hợp lệ và dữ liệu giả lập. Xem [S06].

## 10. Google Cloud: triển khai thử nghiệm

Dùng Cloud Run functions triển khai từ source qua Cloud Run; không trộn lệnh Cloud Functions thế hệ cũ. Python runtime và SDK version cần pin sau khi kiểm chứng tương thích.

### 10.1. Chuẩn bị

Xem [Cloud Run functions](../cloud/cloud-run-functions.md) và mục 5.3 về quyền và biến môi trường riêng của Stripe.

Cấu trúc source tối thiểu cho mỗi function:

```text
checkout-function/        webhook-function/
├── main.py               ├── main.py
└── requirements.txt      └── requirements.txt
```

Dependencies: `functions-framework`, `stripe`; Webhook thêm HTTP client. Khai báo HTTP entry point, kiểm tra input và xử lý lỗi theo mục 7.

### 10.2. Checkout Function private

1. Cloud Run → **Write a function** → tên `stripe-checkout`, region, Python runtime.
2. Chọn **Require authentication**, runtime service account Checkout, secret và biến môi trường mục 5.3; cấu hình ingress phù hợp VPS.
3. Đặt entry point, source và deploy. Ghi service URL; cấp `roles/run.invoker` cho caller FastAPI trên đúng service.
4. Gọi thử create/retrieve theo mục 6.2 bằng ID token; kiểm tra request không có token bị từ chối, request hợp lệ tạo được Session, retry cùng key không tạo trùng.

### 10.3. Webhook Function public HTTPS

1. Tạo `stripe-webhook` với **Allow public access**, ingress cho phép Stripe kết nối, runtime service account Webhook; deploy để lấy HTTPS URL.
2. Stripe Dashboard (đúng sandbox) → Workbench/Webhooks → tạo event destination dạng snapshot với các event mục 5.1; chọn API version phù hợp SDK/handler.
3. Lưu signing secret vào Secret Manager; gắn secrets, URL FastAPI theo mục 5.3, triển khai revision đầy đủ. Trước khi có signing secret hợp lệ, endpoint không được chấp nhận webhook.
4. Kiểm tra hai đường Stripe → Function → VPS; theo dõi event deliveries và Cloud Logging. Thử chữ ký sai, gửi lại event, ngắt FastAPI; tiêu chí ACK theo mục 5.2.

Nếu chính sách tổ chức chặn public access, xin quyền hoặc điều chỉnh kiến trúc. Stripe không tự cung cấp Google IAM ID token để gọi endpoint private. Các bước và tên giao diện Console mang tính hướng dẫn; chưa kiểm chứng trên Project nhóm.

## 11. Refund và mở rộng

Refund áp dụng cho khoản tiền đã thu, toàn bộ hoặc một phần; khác với hủy Payment Intent chưa thu hoặc expire Checkout Session. API tạo refund không đồng nghĩa hoàn tiền thành công. Theo dõi `refund.created`, `refund.updated`, `refund.failed`, `charge.refunded` và chỉ cộng số tiền từ refund thành công, dedup theo Refund ID.

Đề xuất tách `refund_status` (`NONE`, `PENDING`, `PARTIAL`, `FULL`, `FAILED`) khỏi trạng thái thu tiền; lưu từng refund trong bảng mục 3.1. Hoàn tiền không tự hủy Order. Chi phí, thời gian và giới hạn phụ thuộc tài khoản/phương thức/chính sách Stripe. Chính sách thu trùng hoặc thu sau hủy đơn phải thống nhất trước khi tự động hóa. [S14]

Phương thức thanh toán chậm nằm ngoài phạm vi thẻ ban đầu; nếu mở rộng, xử lý event async và không xác nhận chỉ vì Session `complete` (mục 2.1, 4.3, 5.1).

## 12. Trình tự thử nghiệm và ca kiểm thử

### 12.1. Thực hành theo giai đoạn

| Giai đoạn | Tiêu chí xác nhận |
|---|---|
| Stripe Sandbox | Tạo Session, mở Checkout, xác nhận VND, tổng tiền và Session ID |
| Local webhook | Stripe CLI gửi event; handler xác minh chữ ký và phân biệt trạng thái |
| Checkout Cloud Run | Request đúng IAM tạo được Session; request không xác thực bị từ chối |
| Webhook Cloud Run | Nhận event hợp lệ, từ chối chữ ký sai; kiểm tra callback |
| FastAPI/PostgreSQL | Lưu event, đối soát, chống xử lý trùng và transaction |
| Mailtrap | Outbox gọi Send Mail Function; kiểm tra email trong Sandbox và lỗi gửi |

Local webhook (CLI kết nối đúng sandbox, handler đang chạy):

```bash
stripe listen --forward-to http://localhost:8080/stripe/webhook
stripe trigger checkout.session.completed
```

Dùng signing secret của listener. `stripe trigger` tạo fixture Stripe, có thể không chứa Order/Payment của shop; chỉ kiểm tra đường truyền và handler. Kiểm thử end-to-end cần tạo Session từ đơn hàng trong DB kiểm thử và thanh toán bằng thẻ test. [S04], [S12]

### 12.2. Danh sách ca kiểm thử

Toàn bộ ca dưới đây ở trạng thái **chưa thực hiện**; kết quả mong đợi không phải kết quả chạy thực tế.

| ID | Kịch bản | Kết quả mong đợi |
|---|---|---|
| 01 | Thanh toán bằng thẻ test thành công | Payment thành công, Order được xác nhận, tạo một Outbox |
| 02 | Thẻ bị từ chối/không đủ số dư | Hiển thị lỗi, không xác nhận Order; có thể thử lại nếu phiên còn mở |
| 03 | Thực hiện 3D Secure thành công/thất bại | Xử lý đúng kết quả xác thực, không xác nhận khi chưa thu tiền |
| 04 | Quay lại cửa hàng qua cancel URL | Không tự đánh dấu FAILED hoặc CANCELLED |
| 05 | Mở trực tiếp success URL hoặc đổi Session ID | Không xác nhận thanh toán; không lộ thông tin đơn của người khác |
| 06 | Đóng trình duyệt ngay sau khi trả tiền | Webhook vẫn có thể hoàn tất xác nhận Order |
| 07 | Checkout Session hết hạn | Không sử dụng lại phiên hết hạn; chỉ tạo attempt mới khi an toàn |
| 08 | Nhấn thanh toán nhiều lần hoặc đồng thời | Tái sử dụng attempt phù hợp, không tạo nhiều phiên ngoài ý muốn |
| 09 | Timeout khi tạo Session | Retry cùng key và tham số; không tạo thêm phiên khi kết quả chưa rõ |
| 10 | Webhook có chữ ký thiếu/sai hoặc payload bị sửa | Từ chối; không thay đổi database nghiệp vụ |
| 11 | Callback nội bộ sai HMAC hoặc timestamp hết hạn | FastAPI từ chối request |
| 12 | Webhook cùng Event ID được gửi lặp | Chỉ tiếp nhận một bản ghi nghiệp vụ; không tạo thêm email |
| 13 | Hai event khác ID cùng báo thành công | Xác nhận một lần trên cùng Payment/Order |
| 14 | Sự kiện thất bại/hết hạn đến sau thành công | Không ghi đè trạng thái đã xác nhận |
| 15 | Sai số tiền, loại tiền tệ, metadata hoặc mã Session | Lưu sai lệch; không xác nhận tự động |
| 16 | Sự kiện khác sandbox hoặc sai live/test | Không xử lý như giao dịch của môi trường hiện tại |
| 17 | FastAPI ngừng hoạt động khi nhận webhook | Không ACK trước khi lưu bền vững; có thể tiếp nhận lại khi khôi phục |
| 18 | Database lỗi giữa cập nhật Payment, Order, Outbox | Transaction rollback; sự kiện có thể xử lý lại |
| 19 | Giao dịch thành công sau khi Order đã hủy | Ghi nhận khoản thu; chuyển đối soát/hoàn tiền theo chính sách |
| 20 | Hai Session khác nhau cùng thu tiền cho một Order | Phát hiện khoản thu trùng, giữ chứng cứ, xử lý thủ công/hoàn tiền |
| 21 | Mailtrap lỗi hoặc timeout | Không làm lùi trạng thái thanh toán; Outbox được retry phù hợp |
| 22 | Hoàn tiền một phần/toàn bộ/thất bại | Theo dõi đúng trạng thái Refund và tổng tiền đã hoàn |
| 23 | Gọi Checkout Function không có quyền | Cloud Run từ chối request |
| 24 | Secret thiếu, sai hoặc thuộc endpoint khác | Ghi nhận lỗi an toàn; không lộ secret |
| 25 | VND và giá trị biên theo tài khoản | Số tiền hiển thị và số tiền đối soát chính xác; xử lý giới hạn hợp lệ |
| 26 | Checkout hoàn tất nhưng phương thức chậm chưa thu tiền (mở rộng) | Chỉ xác nhận khi nhận kết quả đã thanh toán |

## 13. Nguồn tham khảo

Nguồn chính thức được ghi nhận trong tài liệu nghiên cứu ngày 16/12/2026; bản biên tập này không kiểm chứng lại tài khoản, môi trường hoặc phiên bản API/SDK/runtime. Căn cứ nội bộ: `PHAN_CONG_NGHIEN_CUU.md`, nhiệm vụ 04 và quy định bàn giao, mục 3–6.

- [S01] — Stripe Global Availability
- [S02] — Stripe – Set up your account
- [S03] — Stripe – Sandboxes
- [S04] — Stripe CLI – Installation
- [S05] — Stripe CLI – Sandbox command
- [S06] — Stripe – Testing
- [S07] — Stripe API – Create a Checkout Session
- [S08] — Stripe – Supported currencies
- [S09] — Stripe API – Checkout Session object
- [S10] — Stripe – Payment Intent lifecycle
- [S11] — Stripe – Fulfill orders
- [S12] — Stripe – Webhooks
- [S13] — Stripe API – Idempotent requests
- [S14] — Stripe – Refund and cancel payments
- [S15] — Google Cloud – Deploy a Cloud Run function
- [S16] — Google Cloud – Deploy functions with gcloud
- [S17] — Google Cloud – Configure secrets for services
- [S18] — Google Cloud – Authenticating service-to-service
- [S19] — Google Cloud – Authentication overview
- [S20] — Stripe – Adaptive Pricing
- [S21] — Mailtrap Documentation

[S01]: https://stripe.com/global
[S02]: https://docs.stripe.com/get-started/account/set-up
[S03]: https://docs.stripe.com/sandboxes
[S04]: https://docs.stripe.com/cli/install
[S05]: https://docs.stripe.com/cli/sandbox
[S06]: https://docs.stripe.com/testing
[S07]: https://docs.stripe.com/api/checkout/sessions/create
[S08]: https://docs.stripe.com/currencies
[S09]: https://docs.stripe.com/api/checkout/sessions/object
[S10]: https://docs.stripe.com/payments/paymentintents/lifecycle
[S11]: https://docs.stripe.com/checkout/fulfillment
[S12]: https://docs.stripe.com/webhooks
[S13]: https://docs.stripe.com/api/idempotent_requests
[S14]: https://docs.stripe.com/refunds
[S15]: https://docs.cloud.google.com/run/docs/deploy-functions
[S16]: https://docs.cloud.google.com/run/docs/quickstarts/functions/deploy-functions-gcloud
[S17]: https://docs.cloud.google.com/run/docs/configuring/services/secrets
[S18]: https://docs.cloud.google.com/run/docs/authenticating/service-to-service
[S19]: https://docs.cloud.google.com/run/docs/authenticating/overview
[S20]: https://docs.stripe.com/payments/currencies/localize-prices/adaptive-pricing
[S21]: https://docs.mailtrap.io/
