# 05 · Huỳnh Minh Dũng — Sản phẩm, SKU và ảnh trên GCS

[Nhiệm vụ 05](../mission/05-huynh-minh-dung.md) · Nhánh `feature/05-huynh-minh-dung-catalog-media`

## Đã làm

- Catalog kiểm tra tên, loại, nhánh danh mục, mô tả, ảnh và SKU khi xuất bản xe hoặc phụ kiện. SKU cần giá dương và bản ghi tồn hợp lệ. Tồn bằng 0 vẫn xem được. Mẫu đang bán giữ dữ liệu trước sửa nếu thao tác làm mất điều kiện. Ẩn danh mục loại cả nhánh khỏi kết quả công khai và giữ dữ liệu sản phẩm.
- Tạo SKU gọi `inventory.service.initialize_stock`. Đổi giá ghi ID SKU, người sửa, thời điểm, giá cũ và giá mới trong cùng giao dịch. Giá giữ nguyên không sinh thay đổi giá. Giao dịch lỗi rollback cả SKU và nhật ký.
- Media dùng Pillow giải mã PNG, JPEG và WebP. GCS lưu tệp riêng tư, còn PostgreSQL lưu bucket, object key, generation và metadata. Chỉ cấp URL ký 15 phút sau khi kiểm tra quyền. Thao tác thay ảnh giữ các ảnh còn dùng chung hoặc có trong lịch sử đơn. Dọn ảnh sau commit và giữ yêu cầu chờ khi GCS lỗi.
- Cập nhật OpenAPI và TypeScript client. Kiểm thử dùng dữ liệu mẫu trong PostgreSQL cô lập và GCS giả lập.

## Chạy và xem

- Khởi tạo PostgreSQL test theo [Local Setup](../../development/local-setup.md). Trong `backend`, với `APP_ENV=test` và `TEST_DATABASE_URL` trỏ DB test cô lập, chạy `uv run --locked pytest -q tests/integration/test_catalog_media.py tests/unit/test_media_images.py tests/unit/test_gcs_storage.py tests/unit/test_api_permissions.py`.
- Kiểm tra qua API theo thứ tự tạo nháp, tạo SKU, upload ảnh, gắn ảnh rồi xuất bản. Upload dùng `POST /api/v1/media` với `purpose=PRODUCT` và `target_id` là ID mẫu hoặc SKU. Truy vấn `GET /api/v1/products/{slug}` trước và sau khi ẩn hoặc mở lại danh mục. [Hợp đồng API](../../architecture/api-design.md)

## Kiểm tra

- Kiểm thử 2 loại sản phẩm, tồn bằng 0 và thiếu bản ghi tồn, ảnh đúng SKU, ẩn và mở lại danh mục cha, rollback khi mất điều kiện bán, lịch sử giá, ảnh lỗi hoặc quá giới hạn, quyền xem avatar và ảnh đơn cũ, lỗi upload, lỗi DB, lỗi xóa GCS và thu hồi ảnh tải dở quá hạn.
- Trên PostgreSQL Docker mới migrate và seed, toàn bộ **135 test backend đạt**. `alembic check` không phát hiện thay đổi schema. Ruff check và format đạt cho backend và functions theo cấu hình dự án. Frontend lint, typecheck và build đạt cho Storefront và Backoffice. Sinh lại OpenAPI và TypeScript hai lần cho kết quả giống nhau.
- Chưa kiểm chứng ADC, IAM ký URL hoặc thao tác object trên bucket thật. Chưa nghiệm thu các API thuộc nhóm nhận bàn giao.

## Phối hợp tiếp

- **Dương, Định, Bin, Mạnh** gọi `catalog.service.get_public_skus(db, variant_ids)` trong phiên DB của luồng hiện tại. Hàm trả `dict[str, PublicSku]` theo ID biến thể. ID vắng mặt là SKU không công khai hoặc không tồn tại, danh sách ID rỗng trả dict rỗng, và truyền `None` để lấy mọi SKU công khai. Dùng `list_price` làm giá niêm yết, `available` để kiểm tra còn hàng và `image_asset_id` hoặc `image` để lấy ảnh SKU theo thứ tự ưu tiên. Khi thiếu ảnh SKU, hàm dùng ảnh chính hoặc ảnh chung của mẫu nếu có. `available=0` vẫn có thể xuất hiện. Giá chốt và xác nhận tồn của đơn tiếp tục thuộc giao dịch Checkout và dịch vụ kho. [Service Catalog](../../../backend/app/modules/catalog/service.py), [PublicSku](../../../backend/app/modules/catalog/schemas.py)
- **Luồng tạo đơn** gọi `get_public_skus(db, variant_ids, lock_images=True)` trong giao dịch ghi snapshot, rồi lưu `image_asset_id` vào dòng đơn trước commit. Các luồng yêu thích, voucher, giỏ/báo giá, checkout và chatbot cần đối chiếu cùng SKU khi ẩn/mở lại cả nhánh danh mục. Phạm vi nhiệm vụ này bàn giao hàm và kiểm thử Catalog. Các module gọi cần cập nhật và nghiệm thu luồng của mình.
- **Dương** có thể dùng endpoint upload `purpose=AVATAR` để tạo asset mới. Khi cần dùng service trực tiếp, gọi `prepare_private_upload(db, bucket=…, image=…, customer_id=… hoặc internal_id=…)`, commit đặt chỗ, upload ngoài giao dịch rồi dùng `finish_upload(db, plan, reference)`. Khi đổi hồ sơ, dùng `lock_private_asset` để kiểm tra asset mới thuộc chính chủ, cập nhật liên kết và gọi `queue_unreferenced` cùng giao dịch với danh sách ID ảnh cũ. Sau commit mới gọi `cleanup_pending`. Nếu giao dịch ghi sau upload lỗi, rollback, gọi `queue_failed_upload` trong giao dịch mới và chạy cleanup sau commit. Các hàm ghi metadata dùng phiên DB của bên gọi. [Service Media](../../../backend/app/modules/media/service.py), [Cleanup](../../../backend/app/modules/media/cleanup.py)
- **Đầu mối tích hợp** xác minh quyền ADC và ký URL GCS trên môi trường được duyệt. Bố trí gọi định kỳ `uv run --locked python -m app.modules.media.cleanup` từ `backend` để thử lại bản ghi chờ xóa và xử lý ảnh mồ côi quá 24 giờ. [Thiết kế GCS](../../architecture/integration-design.md#2-gcs)
