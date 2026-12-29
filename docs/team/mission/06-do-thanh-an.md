# 06 · Đỗ Thành An — Điều hành cửa hàng, khuyến mãi và báo cáo Admin

**Người thực hiện** · Đỗ Thành An (`@Thanh-Ann`) · Làm sau [04](04-do-thanh-an.md) và [05](05-do-thanh-an.md).

**Nhánh** · `feature/06-do-thanh-an-admin-operations` từ `dev` đã có 04 và 05. **Báo cáo** · `docs/team/report/06-do-thanh-an-rp.md` theo [mẫu chung](../report/README.md), kèm PR vào `dev`.

**Mục tiêu** · Đầu ca, Admin biết việc nào cần xử lý. Trong ca, Admin phân công, giải quyết sự cố và kiểm soát phát hành voucher. Cuối ca, Admin đối chiếu tiền, kho, thư lỗi và việc còn tồn. Mỗi con số bấm được phải mở đúng danh sách tương ứng.

## Đọc trước

- Đỗ Thành An · [01](../report/01-do-thanh-an-rp.md), [04](04-do-thanh-an.md) và [05](05-do-thanh-an.md) — khung Admin, bộ chọn nhân viên, liên kết đơn, SKU và phiếu kiểm kê.
- [Trần Nguyễn Thanh Dương · 03](../report/03-tran-nguyen-thanh-duong-rp.md) — lời mời, trạng thái Staff, thu hồi phiên và bàn giao. [Nguyễn Lương Bin · 03](../report/03-nguyen-luong-bin-rp.md) — tình trạng thu COD và đối soát Stripe.
- [Võ Hoàng Định · 05](../report/05-vo-hoang-dinh-rp.md) — cấp voucher, hẹn giờ và thử lại email. [Phan Văn Khánh · 05](../report/05-phan-van-khanh-rp.md) — bộ lọc báo cáo, nguồn tiền đã thu, kiểm kê và CSV.
- [Nguyễn Thành Mạnh · nhiệm vụ 02](02-nguyen-thanh-manh.md) — Mạnh phụ trách hội thoại AI và tư vấn trực tiếp. Ann phối hợp vị trí menu, giữ `/admin/assistant` và chỉ mở `/admin/support` khi phần tư vấn dùng được.
- [Quy trình BP-14 đến BP-16](../../requirements/business-processes.md), [quyền và voucher](../../requirements/roles-and-vouchers.md), [phân quyền API](../../architecture/api-permissions.md), [OpenAPI](../../../contracts/openapi/openapi.json). Các API dưới đây có tiền tố `/api/v1`.

## Phạm vi và dữ liệu

**Làm kỹ từng màn hình Admin** trong `frontend/apps/backoffice/src/`, áp dụng [tiêu chí giao diện của 04](04-do-thanh-an.md#giao-dien-admin). Tách trang theo nghiệp vụ và CSS theo vai trò. Tận dụng component của 04 và 05. Không sửa cổng Staff, chatbot, Storefront, schema hay tự thay hợp đồng Backend.

Dùng dữ liệu thật từ FastAPI và DB dev `veloaxis_lab`, kể cả số trên biểu đồ. Nếu kiểm tra xong vẫn thiếu, Ann được thêm **1–2 bản ghi thật qua API**, ưu tiên chương trình hoặc đợt nháp. Đọc lại sau khi tải lại trang và ghi mã bàn giao. Không cần dữ liệu mẫu hay số liệu tự sinh. Thử khóa tài khoản, mời nhân viên, cấp voucher, gửi lại thư và các ca cạnh tranh trên môi trường cô lập, tránh tác động tới người dùng thực.

## 1. Tách Nhân viên khỏi Yêu cầu và sự cố

### Nhân viên · `/admin/staff`

- Tách `StaffPage.tsx` thành danh sách nhân viên và trang sự cố riêng. Đưa form mời vào nút **Mời nhân viên**. `GET /admin/staff` dùng tìm kiếm, trạng thái, trang và tổng thật. Mở `GET /admin/staff/{staff_id}` để xem mã NV, tên, liên hệ, tình trạng làm việc, tình trạng và hạn lời mời.
- `POST /admin/staff` nhận họ tên, tên đăng nhập, Gmail công việc và số điện thoại nếu có. Nhân viên tự đặt mật khẩu bằng liên kết kích hoạt. Không nhập mật khẩu thay hoặc hiển thị token. Phân biệt tài khoản đã tạo, thư đang chờ và đã kích hoạt. Quyền vào cổng IAP được quản lý riêng.
- Người chưa kích hoạt chỉ cho gửi lại lời mời bằng `POST /admin/staff/{staff_id}/invitations` hoặc thu hồi. Báo rõ liên kết cũ sẽ hết hiệu lực. Lỗi gửi thư không tạo thêm nhân viên.
- Khóa, mở hoặc thu hồi qua `PATCH /admin/staff/{staff_id}` với trạng thái, lý do và phiên bản. Trước khi xác nhận, cảnh báo phiên bị thu hồi và đơn, đợt còn mở cần giao lại. Thu hồi là lần cuối. Khi chưa có API đếm việc theo nhân viên, không hiện “0 việc”. Sau khi lưu, làm mới danh sách, bộ chọn, đơn và đợt bị ảnh hưởng. Nếu 409 thì hiển thị thay đổi mới nhất.

### Yêu cầu và sự cố · `/admin/issues`

`GET /admin/issues` lọc theo trạng thái. Ưu tiên việc mở, hiện mã YC, thời điểm, người báo nếu tra được, nội dung, đơn hoặc SKU liên quan. Từ chi tiết mở đúng nghiệp vụ để xử lý rồi quay lại. Nếu chỉ có ID và chưa tra được mã, báo thiếu dữ liệu thay vì in UUID.

Tiếp nhận → xử lý nghiệp vụ → ghi kết quả → đóng. Dùng `PATCH /admin/issues/{issue_id}` với `status` và `resolution`. Đóng phiếu không tự hủy đơn, cộng tồn hay hoàn tiền. Đọc lại trước khi ghi, khóa thao tác với phiếu đã đóng. Báo Backend bổ sung kiểm tra chuyển trạng thái và xung đột giữa hai tab vì API hiện chưa có `version`.

## 2. Thay cách phát hành voucher một lần bấm

Nâng cấp `VouchersPage.tsx` thành `/admin/vouchers` có hai tab **Chương trình** và **Đợt phát hành**. Dùng trang chi tiết `/admin/vouchers/programs/:id` và `/admin/vouchers/releases/:id`. Bỏ thao tác tạo sẵn 50 lượt, 14 ngày rồi phát hành ngay.

| Bước | Thao tác của Admin và API |
|---|---|
| Soạn chương trình | `GET /admin/voucher-programs`, `POST /admin/voucher-programs`, `GET /admin/voucher-programs/{program_id}` và `PATCH /admin/voucher-programs/{program_id}`. Nhập giảm tiền hoặc phần trăm có trần, mức chi tối thiểu, chọn phạm vi toàn bộ, danh mục, mẫu hoặc SKU theo tên và mã. Lưu trữ hoặc dùng lại bằng cách tạo đợt mới. Giữ điều kiện đã chốt ở đợt cũ. |
| Lưu nháp | `POST /admin/voucher-programs/{program_id}/releases`. Nhập kênh, tiêu đề, lịch giờ Việt Nam, hạn mức và người phụ trách. `GET /admin/voucher-releases`, `GET /admin/voucher-releases/{release_id}` và `PATCH /admin/voucher-releases/{release_id}` để tra và sửa nháp. Lưu nháp chưa cấp ví hay gửi thư. |
| Tách hai kênh | Đợt công khai hiển thị ở trang Khuyến mãi khi đủ điều kiện, không chọn khách. Tặng riêng qua Gmail dùng `POST /admin/voucher-releases/{release_id}/audience-preview`. Tách kỳ xét mua khỏi lịch phát hành, xem và chọn đúng người, cảnh báo vượt hạn mức, xem trước lại khi đổi điều kiện. |
| Xác nhận phát hành | Tóm tắt quy tắc, kênh, lịch, hạn mức, số người và tác động gửi thư. Chỉ sau khi xác nhận mới gọi `POST /admin/voucher-releases/{release_id}/publish` với `version` và `Idempotency-Key`. Tặng riêng gửi danh sách và bộ lọc phù hợp. Hẹn giờ là đã lên lịch, chưa cấp ngay. |
| Vận hành | `PATCH /admin/voucher-releases/{release_id}/assignment` để giao hoặc gỡ Staff. `GET /admin/voucher-releases/{release_id}/recipients` có phân trang. Tách đã chọn, đã cấp, bỏ qua, đang giữ, đã dùng, hết hạn và tình trạng thư. |
| Dừng hoặc kết thúc | `POST /operations/voucher-releases/{release_id}/pause` chỉ dừng cấp mới. `POST /admin/voucher-releases/{release_id}/resume` hoặc `POST /admin/voucher-releases/{release_id}/end` cần phiên bản, lý do và xác nhận. Khi kết thúc, nêu rõ tác động đến lượt còn rảnh, lượt giữ, đã dùng và thư đang chờ. |

**Chờ Định xác nhận tiêu chí khách thân thiết** trước khi mở phát hành thật theo lịch sử mua. Bộ lọc hiện có thể tính cả COD chưa thu hoặc khoản thử nghiệm. Ann cần thể hiện cảnh báo và giữ được nháp. Không tự cộng lại lịch sử mua trên trình duyệt.

## 3. Theo dõi thư và nhật ký

- **Hàng đợi email** tại `/admin/email-outbox`. `GET /admin/email-outbox` lọc mã liên quan, loại sự kiện, trạng thái, thời gian và phân trang. Mở ngăn bên qua `GET /admin/email-outbox/{delivery_id}` và `GET /admin/email-outbox/{delivery_id}/attempts`. Phân biệt thư đang chờ, đang gửi, được tiếp nhận, lỗi, chưa rõ và đã hủy.
- Chỉ cho thử lại khi xác định thất bại, đến hạn `next_attempt_at` và còn đủ điều kiện. Hỏi lý do rồi gọi `POST /admin/email-outbox/{delivery_id}/retry` hoặc đường dẫn riêng `POST /operations/voucher-releases/{release_id}/deliveries/{delivery_id}/retry` trong đợt. Chặn bấm lặp. Không gửi lại khi chưa rõ kết quả hay nhà cung cấp đã nhận. Không cấp thêm voucher.
- **Nhật ký** tại `/admin/audit-logs` chỉ đọc `GET /admin/audit-logs` theo `limit`. Ghi rõ đây là các mục gần nhất. Hiện thời điểm, tác nhân, thao tác, đối tượng và dữ liệu được phép xem. Không đưa lên màn hình dữ liệu xác thực, nội dung thư riêng tư hay JSON thô. Lọc toàn bộ lịch sử và phân trang cần Backend bổ sung.

## 4. Tổng quan đầu ca và báo cáo cuối ca

- **Tổng quan** tại `/admin`. Nâng cấp `DashboardPage.tsx`, ưu tiên việc cần xử lý và đường đến danh sách. Dùng số đếm từ API đúng phạm vi cho đơn, phiếu chờ duyệt, kho sắp hết, sự cố và thư lỗi. Nếu chưa đếm riêng được đơn chưa gán, COD chờ thu, đối soát hay hàng chờ hoàn, chỉ đặt liên kết đúng đích có sẵn. Không suy tổng từ một trang hoặc giả định API lỗi là 0.
- **Báo cáo** tại `/admin/reports`. Dùng `GET /admin/reports/summary` và `GET /admin/reports/export` với cùng `from`, `to`, `group_by`, `payment_mode`, `threshold`, `top_n`. Chọn từ 01 đến hết 31/12 gửi `from=2026-12-01&to=2027-01-01` theo giờ Việt Nam. Cho chọn ngày, tháng, năm. Hiện mốc cập nhật và nhãn **TEST hoặc LIVE** sát số tiền. COD ở dev có thể nằm trong LIVE, không cộng lẫn hai chế độ.
- Hiện tiền đã thu, phương thức, tình trạng đơn, tỷ lệ hủy, hàng bán chạy, voucher, nhân viên và tồn thấp theo dữ liệu trả về. Biểu đồ có đơn vị VND, chú giải, giá trị khi trỏ chuột hoặc dùng bàn phím và bảng thay thế. Chỉ số trong kỳ tách khỏi số tồn tại thời điểm xem. Tải CSV giữ nguyên bộ lọc.
- **Cuối ca** đối chiếu đơn đã giao nhưng chưa thu, giao dịch cần rà soát, phiếu chưa duyệt, thư lỗi và sự cố chưa đóng. Mở lại đúng bản ghi, xác định người tiếp nhận tiếp theo và kiểm tra kết quả sau khi phân công. Ghi rõ phần nào còn chờ API, không dựng màn bàn giao giả.

## Nghiệm thu 06

- [ ] Thấy người ở trang thứ hai, hủy xác nhận không khóa tài khoản. Thử mời lại và kiểm tra lỗi 409, tài khoản bị thu hồi không có nút mở. Phiếu đã đóng không có nút tiếp nhận.
- [ ] Tạo hai đợt từ một chương trình. Kiểm tra nháp, công khai và hẹn tặng riêng. Thử dừng, tiếp tục, kết thúc và kiểm tra không cấp trùng. Chặn phát hành riêng nếu tiêu chí chưa được xác nhận.
- [ ] Thử một thư lỗi đủ điều kiện và một thư chưa rõ kết quả. Chỉ thư đầu được phép thử lại. Mở nhật ký đối chiếu người thực hiện.
- [ ] Cùng dữ liệu và bộ lọc, đối chiếu số tiền trên màn hình với CSV ở ranh giới cuối ngày Việt Nam và từng chế độ. Kiểm tra khi một nguồn dữ liệu lỗi, các phần còn lại vẫn hoạt động.
- [ ] Đi trọn luồng đầu ca → xử lý → cuối ca trên desktop và điện thoại. Nộp ảnh đã che dữ liệu, kết quả [kiểm tra UI, lint, kiểu, build và E2E](04-do-thanh-an.md#giao-dien-admin), phần API đã nối, hạn chế còn lại và đầu mối cần phối hợp.
