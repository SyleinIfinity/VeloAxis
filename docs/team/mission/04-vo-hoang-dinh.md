# 04 · Võ Hoàng Định — Backend API Khuyến mãi (Voucher), Thiết kế lại trang Khuyến mãi & Nối API

**Nhánh làm việc** · Tạo từ `dev` (sau khi PR `04-phan-van-khanh` chuẩn hóa DB merge vào `dev`): `feature/04-vo-hoang-dinh-promotions-vouchers`

**Mục tiêu** · Xây dựng trọn bộ **Backend API cho hệ thống Khuyến mãi (Voucher)** đáp ứng đầy đủ mọi trường hợp nghiệp vụ, **thiết kế lại trang Khuyến mãi (`/promotions` / `/khuyen-mai`) và Ví voucher (`/account/vouchers`)** đúng chuẩn nghiệp vụ v0.3, và **nối hoàn chỉnh API thật vào Frontend** (bỏ toàn bộ dữ liệu mẫu/giảm giá tĩnh).

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/04-vo-hoang-dinh-rp.md`

## Đọc trước

- [Phan Văn Khánh · nhiệm vụ 04](04-phan-van-khanh.md) và báo cáo `docs/team/report/04-phan-van-khanh-rp.md` — schema chính xác 5 bảng voucher (`voucher_programs`, `voucher_releases`, `voucher_recipients`, `user_vouchers`, `voucher_redemptions`) và cột voucher trên `orders`, `email_outbox` ở revision `0007`.
- [Quy tắc phân quyền và voucher](../../requirements/roles-and-vouchers.md) — đọc kỹ mục 3 (BP-05), mục 4 (BP-16), mục 5 (BP-09/BP-10) và mục 6 (YC07).
- [Thiết kế API — mục Voucher](../../architecture/api-design.md#voucher) — danh sách endpoint, quyền, mã lỗi và hợp đồng dữ liệu.
- [Thiết kế Storefront — mục 7 Khuyến mãi & Ví](../../design/storefront-design.md#7-khuyến-mãi-ví-và-thanh-toán) và [Design System](../../design/design-system.md).
- [Võ Hoàng Định · 03](../report/03-vo-hoang-dinh-rp.md) — các dependency session, `X-Requested-With: VeloAxis`, `AccountLayout` và mẫu viết router/service đã dùng.

## 1. Backend API Khuyến mãi (`backend/app/modules/vouchers/`)

Triển khai đầy đủ models, repository, service (có transaction & row locking) và router dưới `/api/v1`:

### 1.1. Public & Customer (Khách xem, thu thập, quản lý ví và kiểm tra áp dụng)

| Endpoint | Quyền | Yêu cầu & trường hợp bắt buộc xử lý |
|---|---|---|
| `GET /api/v1/promotions` | Public | Chỉ trả các đợt `channel = PUBLIC` đang mở cấp (`status = ACTIVE`, `starts_at <= now() < ends_at`). Kèm `program_name`, mô tả, quy tắc giảm (`FIXED`/`PERCENT`, trần giảm `max_discount_amount`), `min_spend_amount`, phạm vi áp dụng (`ALL`/`CATEGORY`/`PRODUCT`/`VARIANT` + danh sách tên/ID), `quota`, `issued_count`, `remaining_quota`, `ends_at`. Nếu user đang đăng nhập, trả thêm cờ `claimed_by_me` và `my_voucher_status`. Tuyệt đối không lộ đợt `TARGETED` hay danh sách người nhận. |
| `GET /api/v1/promotions/{id}` | Public | Chi tiết một đợt `PUBLIC` đang hợp lệ, kèm danh sách sản phẩm/SKU áp dụng. Đợt `TARGETED` hoặc chưa phát hành trả `404`. |
| `POST /api/v1/promotions/{id}/claim` | Customer (Session + CSRF) | Thu thập voucher vào ví `user_vouchers`. Khóa dòng `voucher_releases` (`SELECT ... FOR UPDATE`) trong transaction: nếu khách đã nhận đợt này → trả `200` kèm voucher đã có (idempotent, kể cả khi đợt đã hết lượt); nếu chưa nhận và còn lượt + đang `ACTIVE` + trong hạn → tăng `issued_count`, tạo `user_vouchers` trạng thái `AVAILABLE`, trả `201`; nếu hết lượt (`issued_count >= quota`), hết hạn, tạm dừng (`PAUSED`) hoặc kết thúc (`ENDED`) → trả `409` với mã lỗi rõ (`VOUCHER_OUT_OF_QUOTA`, `VOUCHER_EXPIRED`, `VOUCHER_PAUSED`, `VOUCHER_UNAVAILABLE`). |
| `GET /api/v1/me/vouchers` | Customer (Session) | Trả toàn bộ ví của đúng chủ phiên (gồm cả `PUBLIC` đã thu thập và `TARGETED` được tặng riêng). Hỗ trợ lọc theo `status` (`AVAILABLE`, `HELD`, `USED`, `EXPIRED`) và sắp xếp ưu tiên dùng được trước, sắp hết hạn trước. Tự động phản ánh trạng thái hết hạn theo thời điểm truy vấn. |
| `POST /api/v1/vouchers/validate` *(hoặc tích hợp service cho `/checkout/quote`)* | Customer (Session) | Nhận `{voucher_id, items: [{variant_id, quantity}]}` → kiểm tra chủ sở hữu, trạng thái `AVAILABLE`, hiệu lực thời gian, tính tổng tiền hàng đủ điều kiện `E` theo giá niêm yết (`list_price`), kiểm tra `E > 0` và `E >= min_spend_amount`, tính số tiền giảm nguyên VND: `FIXED` = `min(E, value)`, `PERCENT` = `min(E, max_discount, floor(E * pct / 100))`, không giảm phí ship. Trả rõ `eligible`, `eligible_subtotal`, `discount_amount`, và lý do cụ thể khi không áp dụng được (`MIN_SPEND_NOT_MET`, `NO_ELIGIBLE_ITEMS`, `VOUCHER_EXPIRED`, `VOUCHER_HELD`, `VOUCHER_USED`, `VOUCHER_NOT_OWNED`). |

### 1.2. Admin & Operations (Quản trị chương trình, đợt phát hành & vận hành)

| Endpoint | Quyền | Yêu cầu & trường hợp bắt buộc xử lý |
|---|---|---|
| `GET /api/v1/admin/voucher-programs` & `POST /api/v1/admin/voucher-programs` | Admin | Liệt kê (lọc trạng thái lưu trữ, tìm kiếm, phân trang) và tạo mới chương trình khuyến mãi. Validate chặt: `FIXED` > 0 VND; `PERCENT` trong `(0, 100]` bắt buộc có `max_discount_amount > 0`; `min_spend_amount >= 0`; `scope_ids` phải tồn tại đúng loại `CATEGORY`/`PRODUCT`/`VARIANT` khi `scope_type != ALL`. |
| `GET /api/v1/admin/voucher-programs/{id}` & `PATCH /api/v1/admin/voucher-programs/{id}` | Admin | Xem chi tiết, cập nhật quy tắc hoặc lưu trữ (`archive`) kèm `version` (xung đột trả `409 VERSION_CONFLICT`). Sửa/lưu trữ chương trình **không làm thay đổi** bất kỳ đợt nào đã phát hành (vì đợt dùng `rule_snapshot` và `scope_snapshot`). |
| `POST /api/v1/admin/voucher-programs/{id}/releases` | Admin | Tạo đợt nháp (`DRAFT`) mới từ chương trình (tái sử dụng chương trình), cấu hình `channel` (`PUBLIC`/`TARGETED`), `starts_at < ends_at`, `quota > 0`, `assigned_staff_id` tùy chọn. |
| `GET /api/v1/admin/voucher-releases`, `GET/PATCH /api/v1/admin/voucher-releases/{id}` | Admin | Danh sách (lọc `channel`, `status`, `program_id`, phân trang), chi tiết kèm thống kê `issued/held/used/expired`, sửa khi còn `DRAFT` (kiểm tra `version`). Đợt đã phát hành không cho sửa quy tắc/kênh. |
| `PATCH /api/v1/admin/voucher-releases/{id}/assignment` | Admin | Phân công hoặc gỡ `assigned_staff_id` kèm `version`. |
| `POST /api/v1/admin/voucher-releases/{id}/audience-preview` | Admin | Dành cho đợt `TARGETED`: lọc khách hàng theo số đơn hoàn tất đã thu hợp lệ và/hoặc tổng chi trong khoảng thời gian, chỉ chọn khách có email đã xác minh; trả danh sách xem trước, tổng số và cảnh báo nếu vượt `quota`. Không phát hành, không gửi mail. |
| `POST /api/v1/admin/voucher-releases/{id}/publish` | Admin | Yêu cầu `version` và `Idempotency-Key`. Chụp cố định `rule_snapshot` và `scope_snapshot`, chuyển `SCHEDULED` (nếu `starts_at > now()`) hoặc `ACTIVE` (nếu phát hành ngay). Với `TARGETED`: xác thực danh sách `customer_ids` không vượt `quota`, ghi `voucher_recipients` + cấp `user_vouchers` + xếp hàng `email_outbox` (`event_type = VOUCHER_GRANTED`) trong cùng transaction an toàn. |
| `POST /api/v1/admin/voucher-releases/{id}/resume` & `POST /api/v1/admin/voucher-releases/{id}/end` | Admin | Tiếp tục đợt đang `PAUSED` (nếu còn trong hạn) hoặc kết thúc đợt (`ENDED`) kèm `version` và `reason`. Không cho mở lại đợt đã `ENDED`. |
| `GET /api/v1/operations/voucher-releases`, `GET /api/v1/operations/voucher-releases/{id}` | Admin, Staff được giao | Theo dõi hạn mức cấp/giữ/dùng và trạng thái gửi mail; Staff chỉ xem đợt được phân công và email khách đã được che. |
| `POST /api/v1/operations/voucher-releases/{id}/pause` | Admin, Staff được giao | Tạm dừng cấp mới (`PAUSED`) kèm `version` và `reason`. Voucher đã cấp vào ví vẫn được dùng bình thường khi còn hạn. |

### 1.3. Service giữ / chốt / hoàn lượt voucher (sẵn sàng cho Checkout & Orders)

- Cung cấp hàm service dùng trong transaction: `hold_voucher_for_order`, `mark_voucher_used`, `release_voucher_redemption` đảm bảo 1 voucher chỉ có tối đa 1 redemption ở trạng thái `HELD` hoặc `USED`, hủy đơn trả về `AVAILABLE` (nếu còn hạn) hoặc `EXPIRED` (nếu đã quá hạn).
- Xuất lại OpenAPI (`make contracts`) và sinh generated TypeScript client.

## 2. Thiết kế lại trang Khuyến mãi & Ví Voucher (Frontend)

Áp dụng chuẩn [storefront-design.md](../../design/storefront-design.md#7-khuyến-mãi-ví-và-thanh-toán) và [design-system.md](../../design/design-system.md):

1. **Trang Khuyến mãi (`/promotions` — liên kết từ thanh điều hướng "Khuyến mãi"):**
   - Thiết kế lại hoàn toàn theo nghiệp vụ **Voucher theo đợt công khai**, bỏ kiểu danh sách gạch giá niêm yết giả.
   - Bố cục rõ ràng gồm:
     - Hero/Header giới thiệu ngắn gọn cơ chế nhận & áp dụng voucher tại bước thanh toán.
     - Thanh lọc nhanh theo loại ưu đãi (`Tất cả`, `Giảm theo %`, `Giảm tiền mặt`, `Đang mở nhận` / `Sắp hết hạn`).
     - Lưới thẻ **Voucher Card** chuẩn e-commerce: nổi bật giá trị giảm (VD: `Giảm 10% · Tối đa 500.000 ₫` hoặc `Giảm 300.000 ₫`), điều kiện đơn tối thiểu, nhãn phạm vi áp dụng (`Toàn cửa hàng` / tên danh mục / sản phẩm áp dụng), thanh tiến độ số lượt còn lại (`Còn X/Y lượt`), thời gian hết hạn theo giờ Việt Nam (`Asia/Ho_Chi_Minh`).
     - Cụm hành động rõ ràng trên mỗi thẻ:
       - Nút **Thu thập**: khách chưa đăng nhập chuyển sang `/login?return_to=/promotions?focus={id}` và quay lại đúng đợt sau đăng nhập; đang gửi hiển thị trạng thái loading; thu thập thành công đổi thành **Đã lưu** (kèm link tới `/account/vouchers`); hết lượt/hết hạn vô hiệu hóa và hiện thông báo đúng.
       - Nút **Xem sản phẩm áp dụng**: điều hướng sang `/products?release_id={id}` (hoặc lọc đúng danh mục/sản phẩm thuộc phạm vi đợt).
       - Modal/Drawer **Chi tiết điều kiện** xem đầy đủ mô tả, phạm vi, thời gian áp dụng.
2. **Trang Ví Voucher của tôi (`/account/vouchers`):**
   - Gắn mục **Voucher của tôi** vào `AccountLayout` (menu tài khoản bên trái).
   - Chia 4 tab trạng thái rõ ràng: **Dùng được (`AVAILABLE`)**, **Đang giữ theo đơn (`HELD`)**, **Đã dùng (`USED`)**, **Hết hạn (`EXPIRED`)**.
   - Gắn nhãn phân biệt voucher nhận công khai và **Ưu đãi tặng riêng** (`TARGETED`), hiển thị hạn dùng, điều kiện tối thiểu, nút **Dùng ngay / Xem sản phẩm áp dụng** (hoặc link tới đơn hàng đang giữ/đã dùng).

## 3. Nối API thật vào Frontend

- Thay toàn bộ dữ liệu mẫu ở trang Khuyến mãi và Ví voucher bằng generated API client gọi trực tiếp FastAPI `/api/v1/promotions*` và `/api/v1/me/vouchers`.
- Xử lý đầy đủ trạng thái: loading skeleton, empty state (khi chưa có đợt khuyến mãi nào đang mở hoặc ví trống), error state có nút **Thử lại**, và xử lý `409` khi hết lượt đúng lúc bấm thu thập (tự cập nhật lại trạng thái thẻ).
- Không rơi về dữ liệu mẫu khi API lỗi.

## Nghiệm thu và báo cáo

- Viết unit/integration test backend phủ đủ các trường hợp: thu thập thành công (201), thu thập lặp idempotent (200), hết lượt (409), tạm dừng/hết hạn (409), tranh chấp đồng thời không vượt `quota`, tính giảm giá `FIXED` và `PERCENT` có trần + ngưỡng `min_spend` trên tập dòng đủ điều kiện `E`, giữ/chốt/hoàn voucher, sửa chương trình không ảnh hưởng đợt đã phát hành, phân quyền Public/Customer/Staff/Admin (`401`/`403`/`404`).
- Chạy `pytest`, `make contracts`, `npm run lint`, `npm run typecheck`, `npm run build`.
- Kiểm tra giao diện Khuyến mãi và Ví voucher ở 3 kích thước màn hình `390px`, `768px`, `1440px`.
- Nộp báo cáo tại `docs/team/report/04-vo-hoang-dinh-rp.md` theo [mẫu chung](../report/README.md), kèm danh sách endpoint, ảnh chụp màn hình trước/sau và kết quả test trong PR vào `dev`.
