# 05 · Đỗ Thành An — Danh mục, sản phẩm, hình ảnh và kho Admin

**Người thực hiện** · Đỗ Thành An (`@Thanh-Ann`) · Sau [04](04-do-thanh-an.md), tiếp theo là [06](06-do-thanh-an.md).

**Nhánh** · `feature/05-do-thanh-an-admin-catalog-inventory` từ `dev` đã có khung 04. **Báo cáo** · `docs/team/report/05-do-thanh-an-rp.md` theo [mẫu chung](../report/README.md), kèm PR vào `dev`.

**Mục tiêu** · Admin tạo và xuất bản một mẫu xe hoặc phụ kiện, kiểm tra đúng ảnh và giá của từng SKU, rồi mở kho để tra cứu, điều chỉnh hoặc duyệt kiểm kê. Tách chỉnh thông tin bán hàng khỏi việc thay đổi số lượng.

## Đọc trước

- Đỗ Thành An · [02](https://github.com/SyleinIfinity/VeloAxis/blob/f77756b778602f6d0769c6532db35486af693920/docs/team/report/02-do-thanh-an-rp.md) và [03](https://github.com/SyleinIfinity/VeloAxis/blob/f77756b778602f6d0769c6532db35486af693920/docs/team/report/03-do-thanh-an-rp.md) — kế thừa hai tab và bố cục danh sách–chi tiết trên Backoffice hiện tại. [04](04-do-thanh-an.md#giao-dien-admin) — dùng chung khung, bộ chọn, hộp thoại, trạng thái lỗi và tiêu chí kiểm tra UI.
- [Huỳnh Minh Dũng · 05](../report/05-huynh-minh-dung-rp.md) — quy trình gắn logo, ảnh danh mục, thư viện ảnh, điều kiện xuất bản và giá SKU.
- [Phan Văn Khánh · 05](../report/05-phan-van-khanh-rp.md) — phiên bản tồn kho, mã phiếu và biến động. [Nguyễn Lương Bin · 03](../report/03-nguyen-luong-bin-rp.md) — giữ hàng, xuất hàng và trả hàng.
- [Nghiệp vụ BP-03 đến BP-06](../../requirements/business-processes.md), [API](../../../contracts/openapi/openapi.json), [quyền Admin](../../architecture/api-permissions.md), [gợi ý bố cục](../pages/20-admin-products.png). Các API dưới đây có tiền tố `/api/v1`.

## Phạm vi và dữ liệu

- Làm trong `frontend/apps/backoffice/src/`. Tách form, thư viện ảnh và bảng SKU khỏi `pages/admin/CatalogProducts.tsx`. Tận dụng `features/admin/catalog/`, `features/media/` và `features/inventory/`. Dùng CSS riêng của Admin. Giữ luồng Staff lập phiếu và giao diện Storefront của người phụ trách.
- **Dùng FastAPI và dữ liệu thật trong DB dev `veloaxis_lab`.** Kiểm tra dữ liệu có sẵn trước. Nếu thiếu, thêm 1–2 bản ghi thật qua API, ưu tiên sản phẩm nháp có thông tin và ảnh đúng thực tế. Tải lại, xác nhận lưu thật và ghi mã vào báo cáo. Không dùng fixture, dữ liệu phiên, ảnh mẫu hoặc seed hàng loạt.
- Các ca ẩn hàng đang bán, thay ảnh đang dùng, thay đổi tồn hay duyệt phiếu phục vụ kiểm thử phải dùng dữ liệu riêng trong môi trường cô lập. Khi thiếu quyền GCS hoặc API, báo rõ bước lỗi và giữ nội dung đã nhập.

## 1. Danh mục và thương hiệu

Gộp vào `/admin/catalog`. Giữ URL cũ `/admin/categories` và `/admin/brands` bằng chuyển hướng đến `?tab=categories` hoặc `?tab=brands`. Tab, từ khóa và lựa chọn còn nguyên khi quay lại. Mở form trong ngăn bên ngay cạnh dòng được chọn, trên điện thoại dùng toàn màn hình. Có nút đóng, hủy và xác nhận khi bỏ thay đổi.

| Tab | Việc cần hoàn thiện |
|---|---|
| Danh mục | `GET /admin/categories` và `POST /admin/categories`. Hiện cây theo loại, cho tìm theo tên, chọn cha cùng loại và loại trừ chính nó cùng nhánh con. Tạo trước để có ID, tải ảnh ngang với `purpose=CATEGORY` và `target_id` rồi `PATCH /admin/categories/{id}` với `cover` và `version`. Cảnh báo tác động tới nhánh con trước khi ẩn. |
| Thương hiệu | `GET /admin/brands`, `POST /admin/brands`, `PATCH /admin/brands/{id}`. Hiện logo vuông, tên, quốc gia và trạng thái. Tạo hãng cần tải logo `purpose=BRAND` trước, bỏ trống `target_id` rồi gửi `logo_asset_id`. Giữ logo cũ nếu lưu lỗi. Ẩn hãng không đồng nghĩa ngừng bán sản phẩm. |

## 2. Sản phẩm và SKU

1. **Tra cứu** tại `/admin/products`. Dùng `GET /admin/products` với tìm kiếm, loại, hãng, danh mục, trạng thái và phân trang. Mỗi dòng có ảnh, tên, mã mẫu, khoảng giá, số SKU, lượng khả dụng và nhãn trạng thái. Mở `/admin/products/:id` bằng `GET /admin/products/{id}`. Màn rộng xem danh sách và chi tiết cạnh nhau, màn hẹp chuyển từng màn.
2. **Tạo nháp** tại `/admin/products/new`. Nút Thêm mới cho chọn Xe đạp hoặc Phụ kiện một lần. Nhập tên, danh mục, hãng, model, năm, bảo hành và mô tả. Tạo bằng `POST /admin/products` rồi lưu tiếp bằng `PATCH /admin/products/{id}` có phiên bản. Giữ đường dẫn cũ khi đổi tên. Hiện phần còn thiếu trước khi xuất bản.
3. **Thông số** dùng trường có tên, giá trị và đơn vị. Xe có khung, bộ truyền động, phanh, bánh. Phụ kiện có chất liệu, kích thước, chuẩn gắn và tương thích. Giữ khóa cũ và kiểu số, mảng, đúng/sai khi lưu. Không yêu cầu Admin nhập JSON.
4. **Biến thể** hiện từng tổ hợp màu, cỡ và tùy chọn để bỏ dòng không bán. Phụ kiện không phân loại dùng một SKU mặc định. Kiểm tra mã, mã vạch, tổ hợp trùng, giá niêm yết VND nguyên dương. Đổi giá phải thấy đúng SKU, màu, cỡ, giá cũ và mới. Ưu đãi qua voucher ở 06.
5. **Lưu từng SKU** qua `POST /admin/products/{id}/variants` hoặc `PATCH /admin/variants/{id}`. Chỉ nhập `initial_stock` khi tạo. Hiện dòng thành công và dòng lỗi, đọc lại trước khi gửi tiếp để tránh tạo trùng. Nút Điều chỉnh kho mở đúng SKU ở mục 4.
6. **Xuất bản, ẩn, ngừng bán** dùng `POST /admin/products/{id}/publish`, `POST /admin/products/{id}/hide`, `POST /admin/products/{id}/discontinue` với phiên bản và xác nhận. Thiếu ảnh, mô tả, danh mục hợp lệ hay SKU bán được thì trỏ tới phần cần sửa. Tồn bằng 0 khác thiếu bản ghi tồn.

## 3. Ảnh thật trên GCS

- Dùng lại một bộ chọn ảnh cho hãng, danh mục, mẫu và SKU. Cho xem trước, thay, gỡ, chọn ảnh bìa, nhập mô tả và sắp xếp bằng kéo thả hoặc nút lên/xuống. Giữ tỷ lệ ảnh, dành sẵn kích thước để danh sách không nhảy khi tải.
- `POST /media` nhận tệp PNG, JPEG, WebP tối đa 5 MiB và 25 triệu điểm ảnh. Với ảnh sản phẩm, dùng `purpose=PRODUCT` và `target_id` của mẫu hoặc SKU đã lưu. Phân biệt đang tải tệp và đang lưu liên kết. Chỉ lưu mã tài sản trả về, không lưu URL ký tạm làm định danh.
- Khi xem lại, dùng `GET /media/{asset_id}/url` hoặc `GET /media/{asset_id}/raw` theo client hiện có. Kiểm tra ảnh còn hiển thị sau khi tải lại và khi URL ký cũ hết hạn.
- `PUT /admin/products/{id}/images` thay cả thư viện. Gửi `version` và toàn bộ ảnh cần giữ, tối đa 50 ảnh, không trùng `asset_id` hay `sort_order`, tối đa một ảnh chính, đúng `variant_id` và `alt_text`. Nếu một ảnh lỗi, giữ ảnh cũ và thử lại đúng tệp. Việc dọn tệp GCS thuộc Backend.

## 4. Kho và kiểm kê

Tạo `/admin/inventory` có ba tab. Giữ liên kết `/admin/stocktakes` bằng chuyển hướng tới `?tab=stocktakes`. Admin được đọc các API kho có tiền tố `/staff` dưới đây.

| Khu vực | Luồng vận hành |
|---|---|
| Tồn kho | `GET /staff/inventory` trả mảng và tổng qua `X-Total-Count`. Tìm SKU, mã vạch hoặc tên, lọc hết và sắp hết. Hiện tồn thực, đang giữ, khả dụng. Mở `GET /staff/inventory/{variant_id}/reservations` để biết đơn đang giữ và đi tới đúng đơn. |
| Điều chỉnh | Nhập tăng giảm hoặc số đếm. Nếu đếm, gọi `GET /staff/inventory/{variant_id}/count-preview`, kiểm tra `can_adjust`, đối chiếu trước và sau. `POST /admin/variants/{id}/stock-adjustments` cần `delta_on_hand`, lý do và `idempotency_key`. Khi đếm gửi thêm `counted_on_hand` và `expected_version` của tồn kho. Chặn giảm dưới lượng giữ và bỏ qua chênh bằng 0. |
| Kiểm kê | Dùng lại `Stocktakes.tsx`. `GET /staff/inventory/stocktakes` và `GET /staff/inventory/stocktakes/{stocktake_id}` để xem phiếu PKK, người lập, từng SKU lệch và cờ dữ liệu cũ. Mở `/admin/inventory/stocktakes/:id`. Admin duyệt hoặc từ chối cả phiếu bằng `POST /admin/inventory/stocktakes/{stocktake_id}/review`. Từ chối phải có lý do. Khi kho đổi, chỉ ra SKU cần đếm lại. Không tạo phiếu thay Staff hoặc điều chỉnh lặp cùng chênh lệch. |
| Biến động | `GET /admin/inventory/movements` lọc mã BDK, PKK, VA, SKU, loại và thời gian. Hiện tác nhân, lý do và thay đổi tồn, giữ. Chỉ hiển thị liên kết chứng từ khi có dữ liệu. Dòng hàng hoàn chưa có mã đơn thì báo Khánh và Bin, không đoán từ chuỗi lý do. |

## Nghiệm thu 05

- [ ] Hai URL cũ mở đúng tab. Thử tạo hãng kèm logo, đổi logo lỗi và ẩn danh mục cha trên dữ liệu cô lập.
- [ ] Lưu một xe nhiều SKU và một phụ kiện, lỗi một ảnh rồi sửa. Tải lại không nhân đôi mẫu, SKU hoặc mất ảnh. Đối chiếu ảnh và giá đúng biến thể trên Storefront sau khi xuất bản.
- [ ] Từ SKU sang kho, mở đơn giữ rồi quay lại đúng vị trí. Duyệt phiếu nhiều dòng chỉ ghi biến động cho dòng lệch. Hai tab duyệt cùng phiếu không nhập hai lần. Phiếu cũ không được ghi một phần.
- [ ] Chạy lại [ca kiểm kê](../../../tests/e2e/split/stocktakes-05.spec.ts) trong `make test-web-split` và [kiểm tra UI, lint, kiểu, build của 04](04-do-thanh-an.md#giao-dien-admin). Đính kèm ảnh đã che dữ liệu cho màn danh sách, form có lỗi, kho và điện thoại. Tách kết quả API thật, GCS thật và ca kiểm thử cô lập trong báo cáo.
