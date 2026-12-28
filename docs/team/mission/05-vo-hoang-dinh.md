# 05 · Võ Hoàng Định — Voucher, email và thông báo cá nhân

**Deadline 1** · **18h00 ngày 29/12/2026** (giờ Việt Nam)

**Nhánh** · `feature/05-vo-hoang-dinh-vouchers-notifications` từ `dev`

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/05-vo-hoang-dinh-rp.md`

**Phạm vi** · `backend/app/modules/vouchers/`, `notifications/`, `backend/app/jobs/outbox_dispatcher.py` và `backend/app/integrations/mail/`. Giữ nguyên đăng nhập, đăng ký. Tách trạng thái gửi email khỏi trạng thái đọc trên website.

## Đọc trước

- [Võ Hoàng Định · 04](../report/04-vo-hoang-dinh-rp.md) — phát hành, ví, quyền Staff, giới hạn và các điểm chưa kiểm chứng.
- [Phan Văn Khánh · 02](../report/02-phan-van-khanh-rp.md) — hợp đồng SendMail và cách xử lý kết quả gửi. [Huỳnh Minh Dũng · 04](../report/04-huynh-minh-dung-rp.md) — lọc theo SKU.
- [Quy định voucher và vai trò](../../requirements/roles-and-vouchers.md) — phân biệt công khai, tặng riêng, tạm dừng và kết thúc.

## Phối hợp và bàn giao

- Dùng điều kiện công khai SKU của Dũng. Bàn giao cho Bin hàm kiểm tra, giữ, sử dụng và hoàn lượt voucher. Mạnh chỉ tra ưu đãi công khai. Khánh cần số lượt cấp, số lượt dùng và tiền giảm.
- Kiểm tra với Dương việc thu hồi phân công khi khóa Staff. Chạy lại lịch phát hành không được tạo voucher trùng.
- Bin ghi sự kiện đơn và thu COD qua dịch vụ thông báo. Định xử lý hàng đợi sau commit và cung cấp cho Bin hàm tra trạng thái gửi theo đơn. Không tạo thêm hệ thống gửi riêng trong module đơn hàng.

## Công việc theo thứ tự thực hiện

### Phát hành và sử dụng voucher

| Ưu tiên | Vấn đề | Cần sửa |
|---|---|---|
| Làm trước | Đợt tặng riêng `TARGETED` còn ở trạng thái `SCHEDULED` nhưng hệ thống đã cấp voucher vào ví và tăng số đã cấp. | Khi lên lịch, chỉ lưu danh sách đã duyệt. Trước giờ phát hành, không hiển thị voucher này trong ví và không tính vào số đã cấp. Đến giờ mới kiểm tra lại trạng thái đợt, tài khoản, email xác minh, điều kiện nhận và hạn mức trước khi cấp voucher. |
| Làm trước | Admin kết thúc đợt trước hạn nhưng ví vẫn báo `AVAILABLE`, trong khi API kiểm tra trả `VOUCHER_EXPIRED`. | Ngay khi kết thúc đợt, `GET /api/v1/me/vouchers` phải loại voucher chưa dùng khỏi bộ lọc `AVAILABLE` và hiển thị hết hiệu lực, kể cả khi chưa tới ngày hết hạn ghi trên voucher. Giữ nguyên quyền lợi của đơn đã giữ voucher thành công. |
| Làm trước | Worker vẫn gửi email tặng voucher sau khi Admin kết thúc đợt. | Hủy thư đang chờ khi kết thúc đợt và kiểm tra lại hiệu lực ngay trước khi gửi. |
| Tiếp theo | Ví, API kiểm tra voucher và Checkout tự kiểm tra điều kiện ở nhiều nơi, dẫn đến kết quả khác nhau. | Dùng chung quy tắc về hiệu lực, quyền sở hữu, phạm vi sản phẩm, trạng thái danh mục và mức chi tối thiểu. Phân biệt tạm dừng cấp mới với kết thúc đợt. |
| Tiếp theo | Một khách không hợp lệ có thể khiến cả đợt tặng riêng bị từ chối. Chi tiết đợt chỉ trả tối đa 200 người nhận. | Xử lý từng người, bỏ qua bản ghi trùng hoặc không hợp lệ, thống kê kết quả và lý do. Phân trang danh sách người nhận. |

Đã tái hiện ba lỗi trên PostgreSQL cục bộ gồm ví còn báo khả dụng sau khi kết thúc đợt, cấp voucher trước lịch và gửi thư sau khi kết thúc đợt. Trường hợp gửi thư dùng dịch vụ giả lập.

### Email và theo dõi kết quả gửi

Đã có logic email OTP, xác minh, quên mật khẩu, mời Staff và [worker xử lý hàng đợi](../../../backend/app/jobs/outbox_dispatcher.py). Giữ nguyên luồng đăng nhập, đăng ký. Các vấn đề dưới đây tập trung vào việc theo dõi, gửi lại và thông báo nghiệp vụ.

| Ưu tiên | Vấn đề | Cần sửa hoặc kiểm tra |
|---|---|---|
| Tiếp theo | Chưa có API cho Admin tra cứu hàng đợi và lịch sử gửi. | Tra theo sự kiện, mã liên quan, trạng thái và khoảng thời gian. Phân trang, hiển thị từng lần thử và lý do lỗi. Che địa chỉ khi phù hợp, không trả OTP, token hoặc nội dung nhạy cảm. |
| Tiếp theo | Khi nhà cung cấp chưa xác nhận kết quả, gửi lại ngay có thể khiến khách nhận cùng một thư hai lần. | Chỉ gửi lại khi xác nhận thất bại và sự kiện còn hiệu lực. Không tự gửi lại `OUTCOME_UNKNOWN` hoặc thư đã được nhà cung cấp chấp nhận. Kiểm tra thử lại đồng thời và ghi lịch sử. Với thư voucher, chỉ Admin hoặc Staff được phân công mới được gửi lại. |
| Tiếp theo | Thiếu API gửi lại email lỗi `POST /api/v1/operations/voucher-releases/{id}/deliveries/{delivery_id}/retry`. | Chỉ Admin hoặc Staff được phân công được gửi lại khi đã xác định lần gửi trước thất bại và người nhận vẫn đủ điều kiện. Giữ nguyên voucher, email đích và hạn mức. Ghi nhật ký, không gửi lại khi chưa rõ kết quả. |
| Tiếp theo | Chưa có thông báo giao hàng thất bại. Cần kiểm tra email voucher và đơn hàng xuyên suốt. | Kiểm tra thời điểm phát hành và kết thúc đợt voucher, quyền gửi lại, thông báo thu tiền COD và lịch sử gửi trong chi tiết đơn. Ghi một sự kiện cho mỗi lần giao thất bại đã xác nhận. Chỉ gửi sau khi giao dịch thành công và không đưa ghi chú nội bộ vào thư. |

### Phân trang ví voucher

| Ưu tiên | Vấn đề | Cần sửa |
|---|---|---|
| Sau cùng | `GET /api/v1/me/vouchers` tải toàn bộ ví, chưa phân trang. | Lọc theo chủ sở hữu và trạng thái hiệu lực trước khi phân trang. Hỗ trợ `page`, `page_size`, trả tổng số kết quả và sắp xếp ổn định để tránh lặp hoặc bỏ sót voucher giữa các trang. |

### Thông báo cá nhân trên website (sau cùng)

Khách chưa có API để xem thông báo của mình và đánh dấu từng thông báo đã đọc. Đề xuất hai thao tác dưới đây.

| API đề xuất | Yêu cầu |
|---|---|
| `GET /api/v1/me/notifications` | Trả danh sách thông báo của người đang đăng nhập, kèm trạng thái đã đọc. |
| `PATCH /api/v1/me/notifications/{id}` | Chỉ cho phép đánh dấu đã đọc thông báo của chính mình. Gọi lại không làm thay đổi thời điểm đọc đầu tiên. |

| Ưu tiên | Vấn đề | Cần sửa |
|---|---|---|
| Sau cùng | Nhà cung cấp chấp nhận email chưa có nghĩa là khách đã đọc thông báo trên website. | Chỉ đánh dấu đã đọc khi chính khách xác nhận qua API thông báo cá nhân. Gửi hoặc gửi lại email không được thay đổi trạng thái này. |

## Nghiệm thu

- Dùng đồng hồ kiểm thử và dịch vụ thư giả lập để tái hiện ba lỗi cấp sớm, ví báo sai và gửi sau khi kết thúc. Kiểm tra trước giờ, đúng giờ, tạm dừng và kết thúc sớm.
- Kiểm tra danh sách hơn 200 người có dòng sai, hai yêu cầu gửi lại đồng thời, Staff không được giao, thư chưa rõ kết quả và khách khác cố đọc thông báo. Đối chiếu số lượt trong ví, số đã cấp và số thư thực sự gửi.

## Khi mở PR vào `dev`

- API viết tắt dùng tiền tố `/api/v1`. Làm theo thứ tự ưu tiên trong nhiệm vụ, xác minh các ca còn nghi vấn. Giữ nguyên đăng nhập, đăng ký. Phần rà soát toàn hệ thống về sự cố và nhật ký làm sau.
- Chỉ sửa module được giao. Thống nhất đầu vào, kết quả và lỗi với bên sử dụng trước khi tích hợp. Bên khởi tạo quản lý giao dịch, hàm được gọi dùng chung phiên DB và không tự commit.
- Báo đầu mối tích hợp các thay đổi chung trong `backend/app/` ở `api/router.py`, `db/registry.py`, `core/config.py`, `jobs/__main__.py` và các file cấu hình mẫu. Phối hợp thứ tự migration, ERD, `Createdb.sql`, tài liệu API và kiểm thử hợp đồng. Không tự chạy migration trên DB chung hoặc đưa thông tin xác thực vào PR.
- Viết test theo chức năng trong file riêng trên DB cô lập. Bên cung cấp thử quy tắc nội bộ, bên gọi thử cả luồng, gồm truy cập sai quyền, yêu cầu lặp, thao tác đồng thời và mất kết nối khi có liên quan.
- Cập nhật nhánh từ `dev`. Khi đổi API, chạy `make contracts`, đưa file sinh ra vào PR và kiểm tra bằng `make contracts-check`. Nếu xung đột, sinh lại từ các router đã hợp nhất. Chạy `make check` và ghi kết quả, ca chưa kiểm chứng và phần bàn giao trong báo cáo.
