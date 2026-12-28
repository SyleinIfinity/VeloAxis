# 03 · Trần Nguyễn Thanh Dương — Hồ sơ khách hàng và quản lý tài khoản

**Deadline 1** · **18h00 ngày 29/12/2026** (giờ Việt Nam)

**Nhánh** · `feature/03-tran-nguyen-thanh-duong-accounts` từ `dev`

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/03-tran-nguyen-thanh-duong-rp.md`

**Phạm vi** · `backend/app/modules/users/` và `staff/`. Giữ nguyên đăng nhập, đăng ký. Dùng cơ chế phiên hiện có. API thông báo cá nhân do Định phụ trách.

## Đọc trước

- [Trần Nguyễn Thanh Dương · 02](../report/02-tran-nguyen-thanh-duong-rp.md) — dữ liệu người nhận cần chuyển cho checkout.
- [Huỳnh Minh Dũng · 03](../report/03-huynh-minh-dung-rp.md) — hồ sơ và xác thực phiên. [Võ Hoàng Định · 03](../report/03-vo-hoang-dinh-rp.md) — chủ sở hữu địa chỉ, địa chỉ mặc định và yêu thích.
- [Nguyễn Lương Bin · 02](../report/02-nguyen-luong-bin-rp.md) — email đã xác minh và liên kết social. Đối chiếu [quyền quản trị hiện hành](../../architecture/api-permissions.md).

## Phối hợp và bàn giao

- Bàn giao sớm cho Bin hàm chuẩn hóa điện thoại, tra địa chỉ đúng chủ và lấy email đã xác minh. Nhận từ Bin truy vấn lịch sử mua hàng theo ID khách.
- Khi khóa tài khoản, khóa dòng dữ liệu, lưu người thao tác và trạng thái trước, sau. Kiểm tra bàn giao đơn với Bin, đợt voucher với Định và phiên tư vấn với Mạnh trong cùng giao dịch. Không làm thay đổi đơn và giao dịch đã có.
- Dùng dịch vụ ảnh riêng tư và điều kiện công khai SKU của Dũng. Định phụ trách các API `/me/notifications` trong `notifications/`.

## Công việc theo thứ tự thực hiện

### Hồ sơ và sổ địa chỉ chấp nhận số điện thoại chứa chữ (làm trước)

`PATCH /api/v1/me` và API thêm, sửa địa chỉ chấp nhận `abc` ở trường số điện thoại. Dùng chung quy tắc kiểm tra cho `phone` và `recipient_phone`. Chấp nhận số Việt Nam hợp lệ ở dạng `0…` hoặc `+84…`, chuẩn hóa trước khi lưu và trả `422` nếu chứa chữ, sai đầu số hoặc sai độ dài.

### Quản lý tài khoản khách hàng và nhân viên

Đã có API liệt kê, tạo, mời lại, kích hoạt và đổi trạng thái Staff. [Dịch vụ Staff](../../../backend/app/modules/staff/service.py) đã thu hồi phiên, mã xác thực, lời mời và gỡ phân công đơn mở, đợt voucher khi khóa hoặc thu hồi nhân viên.

| Ưu tiên | Vấn đề | Cần sửa hoặc kiểm tra |
|---|---|---|
| Làm trước | Chưa có API cho Admin khóa và mở khóa khách hàng. | Theo [ma trận quyền](../../architecture/api-permissions.md), chỉ Admin được chuyển `ACTIVE ↔ SUSPENDED`. Kiểm tra phiên bản, bắt buộc lý do, ghi lịch sử, thu hồi phiên và mã còn hiệu lực khi khóa. Mở lại phải đăng nhập mới. Không khôi phục `REVOKED` hoặc ảnh hưởng tài khoản nội bộ cùng email. |
| Tiếp theo | Chưa có API quản trị danh sách, chi tiết và lịch sử mua hàng theo khách. | Cho Admin tìm theo mã khách, tên, email, lọc trạng thái và phân trang. Tra đơn theo ID khách chính xác. Chỉ trả dữ liệu phục vụ quản lý, không trả thông tin xác thực. |
| Tiếp theo | Thiếu `GET /admin/staff/{id}` theo thiết kế. Cần kiểm thử chuyển trạng thái Staff. | Trả trạng thái tài khoản, phiên bản và tình trạng lời mời. Kiểm thử khóa, mở lại, thu hồi, lời mời cũ và phiên cũ. Không mở trực tiếp tài khoản chưa kích hoạt hoặc đã thu hồi. |
| Tiếp theo | Cần xác nhận bàn giao công việc khi khóa Staff. | Kiểm thử gỡ phân công đơn và đợt voucher kể cả khi Admin khác đang phân công lại. Giữ lịch sử, không đổi đơn đã kết thúc. Khi có dịch vụ tư vấn trực tiếp, kiểm tra các cuộc trò chuyện đang mở được trả về hàng chờ và nhân viên cũ không thể tiếp tục gửi tin. |

### Khách vẫn xem và thêm được sản phẩm yêu thích thuộc danh mục đã ẩn (tiếp theo)

- `GET /api/v1/me/favorites` vẫn trả sản phẩm sau khi Admin ẩn danh mục.
- `POST /api/v1/me/favorites/{variant_id}` vẫn trả `204` khi thêm SKU thuộc danh mục đã ẩn.
- Dùng chung điều kiện hiển thị của Catalog khi đọc và thêm yêu thích. Chỉ trả sản phẩm và SKU đang hoạt động thuộc danh mục đang hiển thị. Từ chối thêm SKU không còn công khai bằng `404`.

### Khách chưa thể thay hoặc gỡ ảnh đại diện (tiếp theo)

Thiếu `PATCH /api/v1/me/avatar`. Luồng cập nhật cần kiểm tra quyền sở hữu ảnh và lưu ảnh riêng tư trên GCS.

- **Chưa có avatar** — Tải ảnh mới lên GCS, sau đó gắn ảnh vào hồ sơ.
- **Thay avatar** — Tải ảnh mới lên GCS bằng tên đối tượng riêng. Chỉ xóa ảnh cũ sau khi lưu thành công liên kết mới trong DB và xác nhận ảnh cũ không còn được tham chiếu.
- **Gỡ avatar** — Khi nhận `asset_id: null`, bỏ liên kết trong hồ sơ rồi dọn ảnh cũ theo cùng quy tắc.
- **Xử lý lỗi** — Nếu tải lên hoặc cập nhật hồ sơ thất bại, giữ nguyên avatar cũ. Dọn ảnh mới không được gắn và ghi nhận các lần xóa thất bại để thử lại.

## Nghiệm thu

- Thử số hợp lệ ở cả hai dạng, `abc`, sai đầu số, sai độ dài. Địa chỉ khách khác không thể dùng để checkout.
- Khách và Staff không đổi được trạng thái tài khoản. Kiểm tra cookie cũ sau khóa và mở lại, hai Admin cùng sửa, Staff bị khóa giữa ca tư vấn.
- Thử tạo, thay, gỡ avatar, gắn ảnh của người khác và lỗi lưu. Ẩn danh mục rồi thử đọc và thêm yêu thích.

## Khi mở PR vào `dev`

- API viết tắt dùng tiền tố `/api/v1`. Làm theo thứ tự ưu tiên trong nhiệm vụ, xác minh các ca còn nghi vấn. Giữ nguyên đăng nhập, đăng ký. Phần rà soát toàn hệ thống về sự cố và nhật ký làm sau.
- Chỉ sửa module được giao. Thống nhất đầu vào, kết quả và lỗi với bên sử dụng trước khi tích hợp. Bên khởi tạo quản lý giao dịch, hàm được gọi dùng chung phiên DB và không tự commit.
- Báo đầu mối tích hợp các thay đổi chung trong `backend/app/` ở `api/router.py`, `db/registry.py`, `core/config.py`, `jobs/__main__.py` và các file cấu hình mẫu. Phối hợp thứ tự migration, ERD, `Createdb.sql`, tài liệu API và kiểm thử hợp đồng. Không tự chạy migration trên DB chung hoặc đưa thông tin xác thực vào PR.
- Viết test theo chức năng trong file riêng trên DB cô lập. Bên cung cấp thử quy tắc nội bộ, bên gọi thử cả luồng, gồm truy cập sai quyền, yêu cầu lặp, thao tác đồng thời và mất kết nối khi có liên quan.
- Cập nhật nhánh từ `dev`. Khi đổi API, chạy `make contracts`, đưa file sinh ra vào PR và kiểm tra bằng `make contracts-check`. Nếu xung đột, sinh lại từ các router đã hợp nhất. Chạy `make check` và ghi kết quả, ca chưa kiểm chứng và phần bàn giao trong báo cáo.
