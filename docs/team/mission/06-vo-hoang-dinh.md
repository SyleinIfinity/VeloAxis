# 06 · Võ Hoàng Định — Chuẩn bị dữ liệu bán hàng và nhập thương hiệu, danh mục

**Người thực hiện** · Võ Hoàng Định (`@VoHoangDinh`) · Tiếp sau [nhiệm vụ 05](05-vo-hoang-dinh.md).

**Nhánh** · `feature/06-vo-hoang-dinh-catalog-data` từ `dev` mới nhất, mở PR vào `dev`.

**Báo cáo** · `docs/team/report/06-vo-hoang-dinh-rp.md` theo [mẫu chung](../report/README.md).

| Thứ tự | Việc Định thực hiện | Kết quả cần bàn giao |
|---|---|---|
| 1 | Soạn dữ liệu thật cho xe đạp và phụ kiện, kiểm tra nguồn, ảnh và quan hệ giữa các bảng | Bộ dữ liệu để nhóm nhập hàng ở bước tiếp theo |
| 2 | Đăng nhập web nội bộ, thêm thương hiệu trước rồi thêm danh mục | Bản ghi đã lưu trên hệ thống, có mã đối chiếu và kiểm tra lại sau khi tải trang |

**Phạm vi ghi lần này chỉ gồm thương hiệu, danh mục và ảnh của hai nhóm đó.** Sản phẩm, SKU, giá và tồn kho chỉ soạn trong bộ dữ liệu. Chưa tạo sản phẩm, nhập kho, phát hành voucher hay đặt đơn thử. Không chạy SQL, seed, migration hoặc công cụ nhập hàng loạt vào DB dùng chung.

## Đọc trước

- [Võ Hoàng Định · 05](../report/05-vo-hoang-dinh-rp.md) — đối chiếu cách dùng SKU và điều kiện áp dụng voucher. Không tạo ưu đãi hoặc tự trừ tiền vào giá niêm yết.
- [Võ Hoàng Định · 02](../report/02-vo-hoang-dinh-rp.md) — xem cách phân biệt mẫu xe, màu, cỡ và ảnh theo biến thể. Loại ảnh minh họa và thông số mẫu cũ khỏi lô nhập thật.
- [Huỳnh Minh Dũng · 05](../report/05-huynh-minh-dung-rp.md) — kiểm tra logo bắt buộc, ảnh bìa, điều kiện hiển thị cả nhánh danh mục và dữ liệu cần có để xuất bản một SKU.
- [Đỗ Thành An · 05](../report/05-do-thanh-an-rp.md) — xem hai tab trên Backoffice, thứ tự lưu ảnh và cách kiểm tra lại dữ liệu sau khi tải trang.
- [Quy tắc nhập dữ liệu thật](../../development/catalog-data.md), [quyền Admin](../../architecture/api-permissions.md) và [các trường của catalog](../../../backend/app/modules/catalog/schemas.py).

## 1. Soạn dữ liệu trước khi nhập

Đặt bốn tệp CSV mã hóa UTF-8 trong `docs/team/report/06-vo-hoang-dinh-data/`. Mỗi dòng là một đối tượng. Dùng tên cột ở bảng dưới để người nhập tiếp có thể ghép dữ liệu mà không phải dò bằng tên hiển thị.

| Tệp | Các cột cần chuẩn bị |
|---|---|
| `brands.csv` | `name`, `slug`, `country`, `description`, `logo_source`, `is_active`, `brand_code` |
| `categories.csv` | `name`, `slug`, `kind`, `parent_slug`, `sort_order`, `description`, `cover_source`, `is_active`, `category_code` |
| `products.csv` | `name`, `slug`, `kind`, `brand_slug`, `category_slug`, `model_name`, `model_year`, `short_description`, `description`, `specs`, `warranty_months`, `image_source` |
| `variants.csv` | `product_slug`, `sku`, `barcode`, `color`, `size`, `option_values`, `image_source`, `reference_price_vnd`, `price_source`, `list_price`, `initial_stock` |

- Thêm `source_url`, `checked_at` (ngày dạng `YYYY-MM-DD`), `image_rights` và `notes` để truy nguồn từng dòng. Dùng trang hãng hoặc nhà phân phối đáng tin cậy. Ghi rõ nguồn và quyền sử dụng ảnh. Tự viết mô tả tiếng Việt dựa trên thông số đã kiểm chứng. Không lấy ảnh minh họa cũ, ảnh khác đời hoặc ảnh khác màu để điền cho đủ.
- Chọn xe có mức giá tham khảo trong và ngoài khoảng 10–20 triệu đồng, xe có nhiều cỡ và phụ kiện giá thấp để nhóm thử Stripe Sandbox sau này. Mỗi SKU là một tổ hợp thực sự có bán. Tách mã vạch hoặc mã hãng khỏi SKU quản lý của cửa hàng.
- Ghi tiền bằng số nguyên VND. Tách giá tham khảo khỏi giá bán và tồn ban đầu do cửa hàng xác nhận. Thiếu dữ liệu thì để trống và ghi rõ ở `notes`. Không điền 0 thay cho số chưa biết. Với `specs` và `option_values`, dùng đối tượng JSON hợp lệ trong ô CSV nếu có dữ liệu.
- Kiểm tra trùng tên và slug trong từng nhóm, SKU trùng trên toàn lô và mẫu trùng theo hãng, dòng, đời. Slug dùng chữ thường không dấu, số và dấu gạch ngang. Mỗi SKU phải trỏ đúng một mẫu. Mỗi mẫu phải có hãng, danh mục cùng loại và ít nhất một SKU đã xác minh. Dòng chưa đủ ghi riêng trong báo cáo để bổ sung.
- Để trống `brand_code` và `category_code` đến khi đọc được mã do hệ thống cấp. Không lấy UUID, mã hay đường dẫn ảnh ký tạm từ bộ dữ liệu cũ.

Khi đối chiếu, ghép `variants.product_slug` với `products.slug`, rồi ghép `products.brand_slug` và `products.category_slug` với `slug` ở hai bảng tương ứng. Với danh mục gốc, để trống `parent_slug`. Các cột về nguồn, giá tham khảo và ghi chú dùng để kiểm tra, không đưa vào biểu mẫu bán hàng.

## 2. Nhập trên web nội bộ

Qua Google IAP bằng tài khoản được cấp quyền, sau đó đăng nhập Backoffice với vai trò **Admin**. Nếu chỉ có quyền Staff hoặc không qua được IAP, báo Khánh bước đang bị chặn và tiếp tục soạn dữ liệu. Không chia sẻ mật khẩu hoặc dùng tài khoản của người khác.

### Thương hiệu

1. Mở [Danh mục & thương hiệu → Thương hiệu](https://veloaxis-backoffice-375864115023.asia-southeast1.run.app/admin/catalog?tab=brands). Tìm theo tên, mở kết quả và so slug. Nếu khớp đúng hãng, ghi nhận mã đã có. Nếu trùng slug nhưng khác hãng, tách dòng đó ra để đối chiếu.
2. Chọn **Thêm thương hiệu**, nhập tên, kiểm tra slug tự sinh, quốc gia và mô tả. Chọn logo từ thiết bị, bấm **Tải tệp**, chờ xem trước đúng logo rồi mới lưu. Chọn **Hiển thị** theo danh sách đã chuẩn bị.
3. Tải lại trang, mở đúng hãng, kiểm tra logo và trạng thái. Ghi mã `TH-…` thực tế vào `brand_code`. Chỉ chuyển sang danh mục khi đã đối chiếu các hãng của lô.

### Danh mục

1. Mở [Danh mục & thương hiệu → Danh mục](https://veloaxis-backoffice-375864115023.asia-southeast1.run.app/admin/catalog?tab=categories). Kiểm tra trùng trước khi chọn **Thêm danh mục**. Phân đúng **Xe đạp** (`BIKE`) và **Phụ kiện** (`ACCESSORY`). Kiểm tra loại trước lần lưu đầu vì giao diện khóa trường này khi sửa.
2. Tạo danh mục gốc với **Danh mục cha → Không có**. Sau đó tạo các cấp con theo `parent_slug`. Cha và con phải cùng loại, không tạo vòng lặp. Nhập thứ tự từ 0 trở lên, mô tả và trạng thái **Hiển thị**, rồi lưu.
3. Mở lại danh mục vừa tạo, chọn ảnh bìa ngang từ thiết bị, bấm **Tải tệp** rồi lưu lần nữa. Nếu chưa có ảnh được phép dùng, ghi rõ phần còn thiếu. Kiểm tra lại cây, ảnh, thứ tự và mã `DM-…` sau khi tải trang. Điền mã vào `category_code`.

**Khi gặp lỗi** · Ảnh dùng PNG, JPEG hoặc WebP, tối đa 5 MiB và 25 triệu điểm ảnh mỗi tệp. Nếu tải lỗi, kiểm tra tệp và thử lại ngay trên bản ghi hiện có. Nếu mất kết nối khi lưu hoặc gặp `409`, tải lại và tìm theo tên, slug trước khi làm tiếp để tránh trùng. Không sửa đè hoặc xóa bản ghi của người khác. Nếu màn hình chỉ cho nhập ID ảnh, báo Khánh kiểm tra phiên bản Backoffice.

## 3. Kiểm tra và bàn giao

- [ ] Tải lại Backoffice và tìm từng hãng, danh mục đã nhập. Mỗi slug khớp đúng một mã thật. Các dòng đã có được ghi riêng để lần nhập sau không tạo trùng.
- [ ] Đối chiếu [danh sách hãng công khai](https://veloaxis-api.liems.io.vn/api/v1/brands) và [cây danh mục công khai](https://veloaxis-api.liems.io.vn/api/v1/categories) với các dòng bật hiển thị. Danh mục con chỉ hiện khi toàn bộ cấp cha đều bật. Kiểm tra ảnh sau khi tải lại. Chưa cần có sản phẩm trên Storefront ở bước này.
- [ ] Từ mỗi SKU lần ngược được về mẫu, mã hãng và mã danh mục thực tế. Liệt kê dòng thiếu dữ liệu, ảnh, quyền sử dụng hoặc giá và tồn chưa được duyệt.
- [ ] Báo cáo số dòng đã soạn, tạo mới, dùng lại và bị chặn cho từng nhóm. Ghi rõ lý do và bước cần phối hợp. Đính kèm ảnh hai tab sau khi tải lại vào PR, che thông tin tài khoản. Chỉ đưa bộ CSV và báo cáo vào Git, không kèm thông tin đăng nhập, ảnh chụp hay bản sao DB.
