# 05 · Đỗ Thành An — Danh mục, sản phẩm, hình ảnh và kho Admin

[Nhiệm vụ](../mission/05-do-thanh-an.md) · `feature/05-do-thanh-an-admin-catalog-inventory` · nền Task 04 (patch live) trên cấu trúc dev 37d97db.

## Đã làm

- Gộp hai tab /admin/catalog và chuyển hướng URL cũ, giữ tìm kiếm/lựa chọn trong layout. Cây danh mục theo loại, chống chọn cha là chính nó/hậu duệ/khác loại. Tạo danh mục trước khi tải cover, hãng tải logo trước khi tạo. Xác nhận khi ẩn danh mục cha hoặc hãng.
- Master–detail sản phẩm có tìm kiếm/lọc/phân trang server; hiển thị mã, ảnh, giá, số SKU, tồn khả dụng, trạng thái. Tạo nháp theo loại xe/phụ kiện, tự sinh slug khi tạo và giữ slug cũ khi sửa. Thông số theo trường kiểu văn bản/số/boolean/mảng/nhóm/null, không yêu cầu nhập JSON; preset theo loại. Gộp đơn vị vào chuỗi hoặc dùng khóa thông số có đơn vị để không đổi kiểu số trong schema.
- Form SKU riêng: mã vạch, màu, cỡ, tùy chọn, giá, trạng thái, tồn ban đầu khi tạo. Sinh tổ hợp và bỏ dòng không bán, lưu từng dòng; đọc lại product trước khi tạo dòng ma trận. Kiểm tra trùng trong mẫu, backend quyết định duy nhất toàn hệ thống. Xác nhận đổi giá với SKU, màu/cỡ và giá cũ/mới; chuyển kho riêng. Xuất bản/ẩn/ngừng bán qua API version, gợi ý phần thiếu; backend xác nhận cả tồn và ảnh hợp lệ.
- Bộ chọn ảnh dùng lại cho hãng, danh mục, gallery, upload multipart đúng purpose/target, kiểm MIME/dung lượng/điểm ảnh; xem trước, giữ lựa chọn cũ khi lỗi. Lưu ID tài sản, đọc raw để nhận ảnh/URL mới; gallery có alt, SKU, một ảnh chính, nút lên/xuống và gỡ, tối đa 50, PUT cả danh sách với version.
- Kho 3 tab: tồn/giữ hàng, kiểm kê, biến động. Tìm và lọc server, phân trang total header, mở SKU và đơn giữ đúng ID, có liên kết quay lại kho. Điều chỉnh (+/-) hoặc số đếm qua count-preview, so sánh trước/sau, chặn 0 và dưới lượng giữ, gửi lý do/idempotency_key/expected_version khi đếm. Hành động ghi có xác nhận; lỗi mơ hồ hoặc xung đột yêu cầu đọc lại trước khi thao tác tiếp.
- Giữ Stocktakes dùng chung với Staff, thêm route chi tiết Admin, redirect /admin/stocktakes, vô hiệu duyệt phiếu có dòng stale theo luồng hiện có. Biến động tra mã BDK/PKK/VA/SKU/loại/thời gian; nếu có mã chứng từ thì mở danh sách liên quan, không đoán từ lý do.
- Không sửa backend, schema, OpenAPI, generated client, Storefront hoặc dependencies. Không có fixture trong runtime; test trình duyệt dùng API giả lập.

## Chạy và xem

- Dùng cấu hình nhóm cấp theo [Local Setup](../../development/local-setup.md), đúng DB/schema/TLS; không chạy seed hoặc migration trên shared DB. `npm --prefix frontend ci`, `npm --prefix frontend run dev:backoffice`, mở http://127.0.0.1:5180/login.
- Vào /admin/catalog, /admin/products, /admin/inventory. Kiểm tra dữ liệu có sẵn trước. Chỉ kiểm thử ghi, ảnh, kho/duyệt phiếu với bản ghi được phép trên môi trường cô lập. Sau khi xuất bản kiểm tra ảnh và giá đúng SKU trên Storefront.
- `node --experimental-strip-types --test frontend/tests/admin-orders-live.test.mjs frontend/tests/admin-catalog-inventory.test.mjs`
- `npm --prefix tests/e2e ci`; trong tests/e2e: `npx playwright install chromium`; từ root: `npm --prefix tests/e2e test -- --config=playwright.split.config.ts --workers=1`.

## Kiểm tra

- Lint, typecheck (Backoffice và Storefront), build cả hai ứng dụng: pass.
- Unit test frontend: 16/16 pass (9 Task 05, 7 Task 04).
- Playwright split: 21/21 pass (6 testcase mới Task 05, 15 testcase hồi quy), Chromium headless với API giả lập, không dùng database/GCS thật.
- Backend guard: 29/29 pass; CI/CD contract: 6/6 pass.
- Chưa nghiệm thu trực tiếp với dữ liệu thật, không coi E2E giả lập là bằng chứng tích hợp production.

## Phối hợp tiếp

- Dũng: đối chiếu quyền GCS ADC/IAM, ảnh thật theo SKU, logo/cover sau khi tải lại và signed URL hết hạn; kiểm tra dữ liệu ảnh thật và điều kiện xuất bản. Server xử lý uniqueness toàn DB, thiếu bản ghi tồn và dọn ảnh không còn dùng.
- Khánh/Bin: xác nhận hàng hoàn liên kết mã đơn/mã biến động; DTO movement chỉ có mã chứng từ, không có ID đơn/phiếu để mở trực tiếp, nên tra theo mã được trả. Không suy từ chuỗi lý do.
- Kết quả kiểm tra các form ghi độc lập và PostgreSQL cô lập được cập nhật ở cuối báo cáo.
- Task 06 tiếp tục nhân viên, sự cố, voucher, email, audit, dashboard/báo cáo; không gộp nhiệm vụ.

## Review PR #46 — P1: giữ bản nháp khi lưu từng phần

Nền đối chiếu: nhánh `feature/05-do-thanh-an-admin-catalog-inventory` tại `9516ec38a419c3797d7b4cd1d244d7199bf82b9f`. Hai nhận xét P1 cùng được xử lý trong một bản sửa. Không tích hợp #45/#47; không sửa layout/menu, route, auth, backend hoặc schema API.

- Editor giữ trạng thái theo mã sản phẩm đang mở và khóa `info`, `gallery`, `sku/<id>`, `sku/new`, từng dòng ma trận và trạng thái xuất bản. Một lần lưu chỉ xóa khóa của phần vừa lưu. Đổi sản phẩm, tạo sản phẩm mới hoặc quay lại danh sách kiểm tra tập khóa; chọn ở lại giữ nguyên nội dung.
- Bỏ việc dựng lại form dựa trên version. Sau mỗi lần ghi, đọc lại detail từ API, cập nhật version và các giá trị mà form sở hữu; form đã lưu hoặc form sạch được khởi tạo lại khi cần (kể cả các trường defaultValue); form đang chỉnh giữ bản nháp. Nếu dữ liệu của phần đang chỉnh đã đổi từ bên ngoài, hiển thị đối chiếu trước khi sửa / máy chủ hiện tại, giữ bản nháp, khóa lưu; đọc lại thành công và xác nhận giữ/bỏ bản nháp trước khi thao tác tiếp. Không tự gửi lại sau 409. Thất bại đọc lại không được coi là xác nhận dữ liệu mới.
- Tại một thời điểm chỉ một form sản phẩm gửi yêu cầu ghi; các phần khác vẫn giữ nội dung, đọc API và sử dụng version mới trước lần ghi tiếp theo. Không sửa nghiệp vụ tồn/giá/ảnh của máy chủ.

### Đối chiếu và nghiệm thu P1

Dữ liệu E2E riêng, không dùng shared dev: mã sản phẩm **SP-000001** (`p-1`), SKU **SKU-TEST**; bản ghi khác **SP-000003** (`p-2`). Kiểm chứng qua HTTP GET `/api/v1/admin/products/p-1` trên API giả lập Playwright, không suy ra từ giao diện.

| Ca | Đối chiếu dự kiến và đã kiểm tra trong E2E |
| --- | --- |
| Thông tin → ảnh (1440 px) | PATCH version 1, GET version 2: thông tin mới, ảnh chưa ghi; draft ảnh giữ nguyên. PUT version 2, GET version 3: cả hai giá trị mới. Reload vẫn đúng. |
| Ảnh → thông tin (390 px) | PUT version 1, GET version 2: ảnh mới, thông tin chưa ghi; draft thông tin giữ nguyên. PATCH version 2, GET version 3: đủ cả hai. Reload vẫn đúng. |
| Điều hướng khi còn draft | Lưu thông tin, vẫn còn draft ảnh; đổi sản phẩm / tạo mới rồi chọn ở lại: giữ màn hình, nội dung và cảnh báo. Lưu hết mới rời mà không hỏi. |
| API 409 (thông tin) | Người khác sửa trước; 409 không tự ghi lại. GET đọc giá trị mới, hiện đối chiếu, khóa lưu thông tin; ảnh không xung đột vẫn lưu được với version mới; bỏ riêng draft thông tin không làm mất ảnh đã lưu. |
| API 409 (ảnh) | Form thông tin sạch theo dữ liệu mới, kể cả defaultValue; draft ảnh được giữ và khóa lưu. Chỉ sau xác nhận đối chiếu mới PUT version mới. |
| SKU và ma trận | Giữ SKU đang sửa và SKU mới khi lưu ảnh; lưu giá SKU không làm mất SKU mới. Lưu một dòng ma trận không làm mất draft dòng khác. |

Kết quả chạy trên bản sửa P1: lint, typecheck cả hai workspace và build Storefront/Backoffice đều pass; unit 16/16 pass; Playwright split **158/158 pass** (13 ca riêng Task 05, gồm 6 ca cũ và 7 ca P1 mới).

Ảnh minh chứng E2E: `P1-1440-retained-draft.png`, `P1-390-retained-draft.png`, `P1-409-comparison.png`. Chỉ chứa dữ liệu giả lập, không có thông tin khách hàng thật. Chạy trình duyệt headless theo viewport desktop/mobile, không phải thiết bị vật lý.

## Tích hợp sau PR #45 · 02/01/2027

- Liên kết kho của sản phẩm, liên kết điều chỉnh SKU và menu Admin đều hỏi trước khi bỏ thay đổi. Chọn ở lại giữ nguyên cả nội dung và địa chỉ trang. Trong lúc đang lưu sản phẩm, chặn chuyển qua các liên kết đó. Sản phẩm, danh mục và thương hiệu cũng cảnh báo khi tải lại hoặc đóng trang nếu trình duyệt cho phép. Phím Lùi/Tiến trong lịch sử SPA chưa được chặn.
- Khóa xuất bản khi còn thay đổi ở phần khác, kể cả khi đã chọn thao tác xuất bản trước khi sửa. Vẫn cho phép ẩn mặt hàng đang bán.
- Chromium, FastAPI và PostgreSQL 17 cô lập đã chạy hai thứ tự lưu trên `SP-000013`. Màn 1440 px lưu thông tin trước ảnh, màn 390 px lưu ảnh trước thông tin. Sau từng lần ghi, GET trả đúng giá trị và phiên bản mới. Tải lại giữ cả hai phần. Một phiên khác thay mô tả làm PATCH cũ trả 409. Chọn bỏ riêng bản nháp thông tin giữ nguyên bản nháp ảnh.
- Đã tạo phụ kiện nháp `SP-000019`, thêm SKU `PK-QA-82825347`, mở đúng SKU trong kho, nhập số đếm từ 2 lên 4, xác nhận và tải lại. API trả tồn thực và khả dụng đều bằng 4, chỉ một biến động `BDK-000035` cho lần điều chỉnh. Các mã này chỉ có trong DB thử nghiệm cô lập.
- Lint, typecheck, build Backoffice, 16/16 kiểm thử đơn vị Admin và 38/38 ca Playwright cho quản trị, kho và phân tách hai web đều đạt. Bộ kiểm thử trình duyệt này dùng phản hồi giả lập riêng, độc lập với lần đối chiếu FastAPI ở trên.

### Đối chiếu bổ sung khi ghép nhánh

- Ẩn `SP-000013` làm API công khai trả 404. Sửa mô tả và giá `ABS-U410-GRN-180`, xuất bản lại rồi mở Storefront bằng phiên khách. Trình duyệt đọc đúng mô tả, giá mới và giải mã được ảnh.
- Với `SP-000011`, giả lập kho tệp cục bộ lỗi 503 ở lần tải đầu. Ảnh cũ vẫn còn. Thử lại, lưu và tải lại thấy ảnh WebP gắn đúng `GIR-AGLM-BLK-M` cùng ảnh cũ. Dùng FastAPI và PostgreSQL cô lập, thay riêng bộ lưu tệp để tránh ghi lên GCS.
- Trong kiểm thử tích hợp, tab cũ có thể nhận thông báo hoàn tất đăng xuất trước khi trình duyệt xóa cờ chờ. Khi cờ được xóa, tab đang bị khóa kiểm tra lại phiên với máy chủ rồi mới chuyển trang. Hai ca kiểm tra thứ tự tín hiệu và đăng nhập Staff ở tab khác đạt 20/20 lượt chạy lặp.

Chưa kiểm chứng upload, URL ký và dọn ảnh trên GCS thật hay thiết bị cảm ứng vật lý. Không ghi dữ liệu vào Cloud SQL dùng chung.
