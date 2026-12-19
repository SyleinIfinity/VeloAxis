# Quản lý ảnh trên Google Cloud Storage

Ghi chú bổ sung từ thiết kế V2 trong cuộc trao đổi. Các quy ước dưới đây cần được xác nhận khi thiết kế Media.

## Ảnh và dữ liệu liên kết

| Loại ảnh | Mẫu object key | Liên kết đề xuất |
|---|---|---|
| Avatar | `avatars/{user_id}/{asset_id}.webp` | Một ảnh hiện tại cho mỗi hồ sơ |
| Ảnh sản phẩm | `products/{product_id}/{asset_id}.webp` | Gallery có thứ tự, mô tả thay thế và tối đa một ảnh chính |
| Đại diện danh mục | `categories/{category_id}/{asset_id}.webp` | Một ảnh cho mỗi danh mục |
| Logo thương hiệu | `brands/{brand_id}/{asset_id}.webp` | Có thể để trống |

GCS lưu nội dung ảnh. PostgreSQL lưu mã tài nguyên, bucket, object key, generation, loại nội dung, số byte, kích thước, checksum, mục đích, quyền xem, người tải và trạng thái. Tạo URL có thời hạn khi đọc. Lưu định danh object để có thể cấp lại URL.

## Vòng đời ảnh

1. Kiểm tra chủ hồ sơ khi thay avatar và quyền quản trị khi thay ảnh catalog. Tách bucket phát triển và demo.
2. Kiểm tra nội dung ảnh, kích thước và dung lượng. Tạo mã mới ở trạng thái `pending`. Phần mở rộng phải đúng với định dạng ảnh sau xử lý.
3. Tải lên GCS. Ghi metadata, chuyển `ready` và cập nhật liên kết trong giao dịch PostgreSQL. Chỉ hiển thị ảnh đã sẵn sàng và được phép xem.
4. Nếu ghi DB thất bại sau upload, ghi nhận để dọn object mồ côi. Giữ ảnh cũ đến khi giao dịch thay ảnh hoàn tất.
5. Trước khi xóa, kiểm tra các tham chiếu gồm cả ảnh lưu cùng đơn cũ. Dùng generation để tránh xóa nhầm phiên bản. Theo dõi `delete_pending` cho đến khi xóa thành công.

## Tình huống cần thử

- Hai người tải file cùng tên vẫn có hai object riêng.
- Thay ảnh thất bại vẫn xem được ảnh cũ.
- URL hết hạn được cấp lại sau khi kiểm tra quyền.
- Khi đổi ảnh chính, gallery chỉ có một ảnh chính sau commit.

Cần chốt hạn mức upload, định dạng đầu ra, thời hạn URL và lịch dọn ảnh. Xem [thuộc tính sản phẩm](../domain/bike-and-accessory-domain.md).
