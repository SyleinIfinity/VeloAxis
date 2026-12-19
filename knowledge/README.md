# VeloAxis · Kho kiến thức

Chọn tài liệu theo nhiệm vụ. Các tên trường, trạng thái, endpoint và đoạn mã trong kho là mẫu nghiên cứu. Khi triển khai, đối chiếu thiết kế đã duyệt và hợp đồng API của dự án.

| Tài liệu | Người phụ trách và nội dung |
|---|---|
| [Xe đạp và phụ kiện](domain/bike-and-accessory-domain.md) | Định · Phân loại, từ điển thuộc tính, tương thích, bảo hành. Phụ lục A–D có 15 xe, 15 phụ kiện, giá và bảng cỡ. |
| [Nghiệp vụ cửa hàng](domain/ecommerce-domain.md) | Dũng · Khảo sát cửa hàng, vai trò, giá, giỏ hàng, giữ tồn và trạng thái đơn. |
| [Tài khoản và đăng nhập Google, Facebook](integrations/social-login.md) | Dũng · Đăng nhập thường, phiên, Google, Facebook, liên kết danh tính và ca lỗi. |
| [Email xác nhận qua Mailtrap](integrations/mailtrap-email.md) | An · Sandbox, mẫu request, trạng thái gửi và retry. Phụ lục có mã Python và lệnh mẫu. |
| [Thanh toán Stripe](integrations/stripe-payment.md) | Khánh · Mục 1–8 về Checkout, tiền tệ, webhook và đối soát. Mục 9–13 về Sandbox, triển khai, kiểm thử và nguồn. |
| [Cloud Run functions](cloud/cloud-run-functions.md) | Khánh · Dùng chung cho Mailtrap và Stripe. Cấu hình, IAM, triển khai và kiểm tra. |
| [Quản lý ảnh trên Google Cloud Storage](cloud/gcs-media-storage.md) | Khánh · Bổ sung từ V2. Avatar, gallery, ảnh danh mục, metadata và xử lý lỗi khi thay ảnh. |
| [Lõi chatbot dùng chung](ai/chatbot-core.md) | Mạnh · Ollama, Qwen3, quyền, SQL, RAG, lịch sử và xử lý lỗi. |
| [Chatbot tư vấn bán hàng](ai/user-chatbot.md) | Mạnh · P1–P6, lọc giá, tư vấn, so sánh và câu hỏi nối tiếp. |
| [Chatbot quản trị](ai/admin-chatbot.md) | Mạnh · A1–A6, kỳ báo cáo, cách đếm đơn, tổng thu, thanh toán và email. |

## Khi đọc chéo

- **Catalog** — Tài liệu xe đạp mô tả thuộc tính và tương thích. Tài liệu cửa hàng giải thích giá, tồn và đơn. Giá khảo sát chỉ dùng tham khảo.
- **Checkout** — Phân biệt trạng thái đơn, lần thử thanh toán và yêu cầu gửi email. Chốt cách ánh xạ trước khi dùng các enum mẫu. Mẫu Mailtrap có thêm `payment_status`, `paid_at` so với bảng Stripe mục 6.4.
- **Chatbot** — Đọc lõi chung và đúng kênh. Các truy vấn dựa trên biến thể, giữ tồn hay lịch sử chuyển trạng thái chỉ áp dụng khi có dữ liệu tương ứng.

## Nguồn và giới hạn

Tách từ năm bản nghiên cứu của nhóm. Bản 01 giữ dữ liệu khảo sát và phụ lục. Bản 02 tách nghiệp vụ và xác thực. Bản 03–04 cung cấp hai tích hợp và hướng dẫn Cloud Run chung. Bản 05 tách lõi và hai kênh. Ghi chú GCS tổng hợp riêng từ thiết kế V2. Các ví dụ kiểm tra chatbot được bổ sung để minh họa quy tắc, bộ 58 ca gốc không có trong tệp đã gửi.

Các ví dụ code, quyền cloud và cấu hình chưa được chạy thử trong lần biên tập này. Tra lại giới hạn dịch vụ, phiên bản và giá trước khi triển khai.
