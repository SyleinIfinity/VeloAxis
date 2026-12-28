# 05 · Phan Văn Khánh — Kho hàng, kiểm kê và báo cáo quản trị

**Deadline 1** · **18h00 ngày 29/12/2026** (giờ Việt Nam)

**Nhánh** · `feature/05-phan-van-khanh-inventory-reporting` từ `dev`

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/05-phan-van-khanh-rp.md`

**Phạm vi** · `backend/app/modules/inventory/` và `reporting/`. Làm kho trước để Bin và Dũng có thể tích hợp. Hoàn thiện doanh thu khi Bin bàn giao cách nhận biết khoản thu đã xác nhận. Có thể chia hai PR, dùng chung báo cáo.

## Đọc trước

- [Phan Văn Khánh · 04](../report/04-phan-van-khanh-rp.md) — dữ liệu kho, đơn, voucher. Dùng [ERD hiện tại](../../architecture/erd-v7/ERD-v7.md) khi triển khai.
- [Huỳnh Minh Dũng · 04](../report/04-huynh-minh-dung-rp.md) — tạo SKU, tồn ban đầu và điều chỉnh. [Phan Văn Khánh · 03](../report/03-phan-van-khanh-rp.md) — sự kiện Stripe và đối soát.
- [Đỗ Thành An · 01](../report/01-do-thanh-an-rp.md) — bộ lọc thời gian và chỉ số dashboard. [Võ Hoàng Định · 04](../report/04-vo-hoang-dinh-rp.md) — số cấp, sử dụng voucher và điều kiện thu tiền.

## Phối hợp và bàn giao

- Bàn giao trước cho Dũng hàm khởi tạo tồn. Cho Bin tra, giữ, nhả, xuất và nhận lại hàng theo SKU. Mạnh chỉ đọc tình trạng hàng. Khánh phụ trách `inventory/reservations.py`.
- Chốt với Bin thời điểm và số tiền được xác nhận thu cho từng phương thức. Khi giao thất bại, Bin ghi nhận kết quả giao, kho xác nhận số thực nhận. Giao lại chưa phải nhập hàng hoàn.
- Đối chiếu với Định số lượt voucher đã cấp, đã dùng và tiền giảm. Thống nhất mốc ngày theo `Asia/Ho_Chi_Minh`. Bàn giao cho Mạnh hàm thống kê theo kỳ dùng chung với dashboard, gồm cả trạng thái đơn và SKU sắp hết.

## Kho hàng và kiểm kê

Bắt đầu bằng tra cứu và giữ tồn để nhóm đặt hàng có thể tích hợp trước khi hoàn thiện báo cáo.

Đã có `GET /staff/inventory`, `POST /admin/variants/{id}/stock-adjustments` và `POST /staff/inventory/{variant_id}/issues`. Staff tra cứu và báo chênh lệch. Chỉ Admin điều chỉnh tồn trực tiếp.

| Ưu tiên | Vấn đề | Cần sửa hoặc kiểm tra |
|---|---|---|
| Tiếp theo | [Tra kho](../../../backend/app/modules/inventory/service.py) tải toàn bộ mẫu, SKU và tồn vào bộ nhớ, chỉ hỗ trợ tìm bằng `q`. | Lọc và phân trang tại DB. Cho lọc hết hàng, sắp hết theo ngưỡng tồn khả dụng và truy ra số lượng đang giữ theo đơn trong phạm vi quyền. |
| Tiếp theo | Chưa có API tra lịch sử biến động kho và mã biến động. | Cho Admin tra theo mã biến động, SKU, đơn, loại và thời gian. Phân trang, hiển thị thay đổi tồn thực, tồn giữ, lý do và người thực hiện. |
| Tiếp theo | Chưa có luồng kiểm kê đầy đủ từ số đếm thực tế đến xác nhận chênh lệch. | Đối chiếu số đếm với tồn thực, ghi lý do và kiểm tra phiên bản trước khi Admin điều chỉnh. Không làm tồn thực thấp hơn tồn giữ. Thử lại cùng yêu cầu không tạo biến động thứ hai. |
| Tiếp theo | Chưa xử lý nhập hàng hoàn sau giao thất bại. | Dựa vào đơn giao thất bại và biên nhận hàng hoàn, kho xác nhận số lượng nhận lại theo SKU, tách hàng hỏng và chỉ cộng hàng đủ điều kiện bán một lần. |

## Doanh thu, dashboard và báo cáo

[API tổng hợp](../../../backend/app/modules/reporting/router.py) đã có số mẫu, SKU, tồn, đơn, khách, Staff, đợt voucher đang hoạt động và số voucher đã cấp.

Nhóm đơn hàng cung cấp thời điểm và số tiền thực thu. Nhóm báo cáo dùng chung một hàm tính doanh thu cho dashboard và trợ lý Admin. Kiểm tra riêng đơn COD đã giao nhưng chưa xác nhận thu tiền.

| Ưu tiên | Vấn đề | Cần sửa hoặc bổ sung |
|---|---|---|
| Làm trước | Doanh thu COD chưa được ghi nhận đầy đủ. | Báo cáo quản trị và trợ lý Admin chỉ tính mỗi khoản thu Stripe hoặc COD đúng một lần sau khi xác nhận thu tiền thành công. Loại đơn COD đã giao nhưng chưa xác nhận thu tiền khỏi doanh thu đã thu. |
| Làm trước | [Tổng thu](../../../backend/app/modules/reporting/service.py) đang cộng giá trị đơn có `paid_at`. Cần đối chiếu số tiền thực thu với khoản thanh toán đã xác nhận, đặc biệt khi thu hộ COD. | Dùng chung quy tắc khoản thu đã xác nhận với chatbot Admin. Đối chiếu doanh thu theo ngày, tháng, năm và phương thức thanh toán, không đếm trùng lần thanh toán. |
| Tiếp theo | `GET /admin/reports/summary` chưa nhận `from`, `to` theo thiết kế. | Kiểm tra khoảng ngày, thống nhất múi giờ và mốc thời gian theo chỉ số. Phân biệt số liệu trong kỳ với tồn kho tại thời điểm tra cứu. |
| Tiếp theo | Thiếu báo cáo sản phẩm bán chạy, tỷ lệ hủy và hiệu quả voucher. | Nêu rõ kỳ tính, trạng thái đơn được tính và mẫu số. Phân biệt số voucher được cấp, được sử dụng và tổng tiền giảm thực tế. |
| Sau cùng | Chưa có báo cáo hiệu suất Staff và xuất dữ liệu. | Đề xuất thống kê theo lịch sử phân công, tránh tính trùng khi chuyển việc. Tệp xuất của Admin phải dùng cùng bộ lọc và số liệu với màn hình. |

## Nghiệm thu

- Hai đơn tranh SKU cuối, hai lần gửi cùng yêu cầu điều chỉnh hoặc nhận hàng hoàn đều không làm sai tồn. Kiểm tra hoàn một phần có hàng hỏng.
- Kiểm tra đơn qua ranh giới ngày, COD trước và sau xác nhận, Stripe nhiều lần thử. Tổng theo phương thức phải khớp tổng kỳ, file xuất và câu trả lời của trợ lý Admin.

## Khi mở PR vào `dev`

- API viết tắt dùng tiền tố `/api/v1`. Làm theo thứ tự ưu tiên trong nhiệm vụ, xác minh các ca còn nghi vấn. Giữ nguyên đăng nhập, đăng ký. Phần rà soát toàn hệ thống về sự cố và nhật ký làm sau.
- Chỉ sửa module được giao. Thống nhất đầu vào, kết quả và lỗi với bên sử dụng trước khi tích hợp. Bên khởi tạo quản lý giao dịch, hàm được gọi dùng chung phiên DB và không tự commit.
- Báo đầu mối tích hợp các thay đổi chung trong `backend/app/` ở `api/router.py`, `db/registry.py`, `core/config.py`, `jobs/__main__.py` và các file cấu hình mẫu. Phối hợp thứ tự migration, ERD, `Createdb.sql`, tài liệu API và kiểm thử hợp đồng. Không tự chạy migration trên DB chung hoặc đưa thông tin xác thực vào PR.
- Viết test theo chức năng trong file riêng trên DB cô lập. Bên cung cấp thử quy tắc nội bộ, bên gọi thử cả luồng, gồm truy cập sai quyền, yêu cầu lặp, thao tác đồng thời và mất kết nối khi có liên quan.
- Cập nhật nhánh từ `dev`. Khi đổi API, chạy `make contracts`, đưa file sinh ra vào PR và kiểm tra bằng `make contracts-check`. Nếu xung đột, sinh lại từ các router đã hợp nhất. Chạy `make check` và ghi kết quả, ca chưa kiểm chứng và phần bàn giao trong báo cáo.
