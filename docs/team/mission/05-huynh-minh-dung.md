# 05 · Huỳnh Minh Dũng — Sản phẩm, SKU và ảnh trên GCS

**Deadline 1** · **18h00 ngày 29/12/2026** (giờ Việt Nam)

**Nhánh** · `feature/05-huynh-minh-dung-catalog-media` từ `dev`

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/05-huynh-minh-dung-rp.md`

**Phạm vi** · `backend/app/modules/catalog/`, `media/` và `backend/app/integrations/gcs/`. Khánh phụ trách số lượng trong kho. Dương phụ trách gắn avatar vào hồ sơ.

## Đọc trước

- [Huỳnh Minh Dũng · 04](../report/04-huynh-minh-dung-rp.md) — API xuất bản, lọc SKU, thay ảnh theo asset và phần GCS còn chờ.
- [Phan Văn Khánh · 04](../report/04-phan-van-khanh-rp.md) — quan hệ mẫu, SKU, ảnh, kho. Đối chiếu lại với [ERD hiện hành](../../architecture/erd-v7/ERD-v7.md).
- [Võ Hoàng Định · 04](../report/04-vo-hoang-dinh-rp.md) — cách ghép ưu đãi với SKU công khai.

## Phối hợp và bàn giao

- Bàn giao trước cho Dương, Định, Bin và Mạnh hàm kiểm tra SKU công khai, giá niêm yết và ảnh theo đúng biến thể. Dùng dịch vụ kho của Khánh để khởi tạo tồn.
- Cung cấp cho Dương hàm lưu ảnh riêng tư, kiểm tra quyền sở hữu và dọn ảnh. Khi thay ảnh, tạo object mới trước, chỉ dọn ảnh cũ sau commit. Nếu ghi DB lỗi, giữ liên kết cũ và dọn object mới không được dùng. Lưu bucket và object key, không lưu URL ký tạm làm định danh.
- Khi xuất bản kiểm tra cả tên và loại sản phẩm. Đối chiếu sự kiện đổi giá trong cùng giao dịch ghi SKU.

## Công việc theo thứ tự thực hiện

### Điều kiện hiển thị và xuất bản sản phẩm

API đã nhận `description` và hỗ trợ thay danh sách ảnh qua `PUT /api/v1/admin/products/{id}/images`. Cần kiểm tra điều kiện xuất bản và duy trì dữ liệu hợp lệ sau mỗi lần sửa theo [quy tắc xuất bản và thay đổi giá](../../requirements/business-rules.md).

| Ưu tiên | Vấn đề | Cần sửa |
|---|---|---|
| Làm trước | [Catalog](../../../backend/app/modules/catalog/repository.py) lọc danh mục đang hiển thị nhưng yêu thích, đặt hàng và chatbot kiểm tra riêng. | Dùng chung điều kiện công khai của danh mục, mẫu và SKU. Ẩn rồi mở lại một danh mục và đối chiếu kết quả ở ví voucher, mục yêu thích, giỏ hàng, báo giá, đặt hàng và chatbot. Không sửa dữ liệu đơn cũ. |
| Làm trước | [Xuất bản](../../../backend/app/modules/catalog/service.py) chỉ kiểm tra danh mục và SKU đang bán có giá dương. Có thể thiếu mô tả, ảnh hợp lệ hoặc bản ghi tồn. | Cho phép lưu nháp thiếu dữ liệu. Khi xuất bản, kiểm tra mô tả sau khi bỏ khoảng trắng, ảnh công khai hợp lệ và ít nhất một SKU đang bán có giá, dữ liệu kho hợp lệ. Trả `422` kèm trường thiếu. Phân biệt thiếu dữ liệu kho với tồn bằng 0. |
| Làm trước | Sau khi xuất bản, các API sửa mẫu, thay ảnh và sửa SKU có thể xóa trắng mô tả, gỡ ảnh cuối, chuyển sang danh mục ẩn hoặc tắt SKU đang bán cuối cùng. | Kiểm tra trạng thái sau sửa trong cùng giao dịch. Nếu mẫu đang bán sẽ vi phạm điều kiện xuất bản, từ chối thao tác và hướng dẫn ẩn mẫu trước. Khi Admin ẩn cả danh mục, giữ dữ liệu sản phẩm và chặn hiển thị công khai. |

### Ảnh sản phẩm và SKU chỉ lưu trên máy chủ, chưa có cơ chế dọn ảnh trên GCS (làm trước)

- **Hiện trạng** — Khi đăng sản phẩm, API chỉ lưu ảnh vào `backend/.local_media`. Khi gỡ ảnh hoặc loại bỏ sản phẩm khỏi shop, backend chưa có cơ chế dọn ảnh không còn được sử dụng trên Google Cloud Storage (GCS).
- **Cần sửa** — Tải ảnh sản phẩm và SKU lên GCS, lưu thông tin tham chiếu trong PostgreSQL. Sau khi thay hoặc gỡ ảnh thành công, chỉ xóa tệp trên GCS khi không còn bản ghi nào tham chiếu đến ảnh, kể cả lịch sử đơn hàng.
- **Lưu ý** — Ẩn hoặc ngừng bán sản phẩm vẫn phải giữ ảnh. Nếu xóa tệp thất bại, ghi nhận lỗi để thử lại.

### Kiểm tra tệp tải lên và lưu lịch sử giá

| Ưu tiên | Vấn đề | Cần sửa |
|---|---|---|
| Tiếp theo | [API tải ảnh](../../../backend/app/modules/media/router.py) tin kiểu tệp do client khai báo, đọc cả tệp rồi mới kiểm tra giới hạn 10 MB và đánh dấu `READY`. | Giới hạn dung lượng khi đọc, kiểm tra định dạng bằng nội dung thực và khả năng giải mã. Chỉ nhận SVG đã được xử lý an toàn hoặc từ chối định dạng này. Không đánh dấu ảnh lỗi là sẵn sàng. |
| Tiếp theo | Khi đổi giá SKU, sự kiện `VARIANT_UPDATED` chỉ ghi giá sau sửa. | Ghi giá cũ, giá mới, ID biến thể, người sửa và thời điểm theo [ERD-v7](../../architecture/erd-v7/ERD-v7.md). Chỉ ghi thay đổi giá khi giá thực sự đổi và giao dịch thành công. |

## Nghiệm thu

- Thử cả xe và phụ kiện. Xuất bản thiếu ảnh hoặc mô tả bị chặn. Sửa làm mất điều kiện bán phải giữ dữ liệu trước sửa.
- Ẩn rồi mở danh mục và đối chiếu cùng SKU ở catalog, yêu thích, voucher, giỏ, checkout và chatbot cùng các nhóm nhận bàn giao.
- Thử ảnh dùng chung, ảnh sai định dạng, quá dung lượng, lỗi upload, lỗi DB và xóa lỗi. Giả lập GCS trong CI. Đổi giá thất bại không sinh lịch sử giả.

## Khi mở PR vào `dev`

- API viết tắt dùng tiền tố `/api/v1`. Làm theo thứ tự ưu tiên trong nhiệm vụ, xác minh các ca còn nghi vấn. Giữ nguyên đăng nhập, đăng ký. Phần rà soát toàn hệ thống về sự cố và nhật ký làm sau.
- Chỉ sửa module được giao. Thống nhất đầu vào, kết quả và lỗi với bên sử dụng trước khi tích hợp. Bên khởi tạo quản lý giao dịch, hàm được gọi dùng chung phiên DB và không tự commit.
- Báo đầu mối tích hợp các thay đổi chung trong `backend/app/` ở `api/router.py`, `db/registry.py`, `core/config.py`, `jobs/__main__.py` và các file cấu hình mẫu. Phối hợp thứ tự migration, ERD, `Createdb.sql`, tài liệu API và kiểm thử hợp đồng. Không tự chạy migration trên DB chung hoặc đưa thông tin xác thực vào PR.
- Viết test theo chức năng trong file riêng trên DB cô lập. Bên cung cấp thử quy tắc nội bộ, bên gọi thử cả luồng, gồm truy cập sai quyền, yêu cầu lặp, thao tác đồng thời và mất kết nối khi có liên quan.
- Cập nhật nhánh từ `dev`. Khi đổi API, chạy `make contracts`, đưa file sinh ra vào PR và kiểm tra bằng `make contracts-check`. Nếu xung đột, sinh lại từ các router đã hợp nhất. Chạy `make check` và ghi kết quả, ca chưa kiểm chứng và phần bàn giao trong báo cáo.
