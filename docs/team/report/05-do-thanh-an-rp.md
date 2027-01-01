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
- Chưa nghiệm thu thao tác ghi trên PostgreSQL cô lập, GCS thật, Storefront với catalog đã xuất bản, trực tiếp trên thiết bị cảm ứng hoặc ảnh PR; sẽ cần kiểm thử và cập nhật báo cáo. Không tự thêm dữ liệu shared dev.
- Các form con ghi độc lập; khi dữ liệu phiên bản mới được nạp, cần kiểm tra lại phần chỉnh sửa chưa lưu ở form khác. Xác nhận rời form trong các thao tác nội bộ không phải cơ chế chặn toàn bộ điều hướng trình duyệt.
- Task 06 tiếp tục nhân viên, sự cố, voucher, email, audit, dashboard/báo cáo; không gộp nhiệm vụ.
