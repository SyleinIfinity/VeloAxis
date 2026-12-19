# Final Project Requirements — Lớp A

## 1. Đề tài và nhóm

- Đề tài cố định: website bán xe đạp và phụ kiện xe đạp.
- Nhóm gồm 5–8 người cùng lớp A, tính cả nhóm trưởng.
- Nhóm trưởng gửi tên nhóm, tên nhóm trưởng và danh sách thành viên trước buổi học tối 21/12/2026.
- Người chưa có nhóm hoặc nhóm thiếu người tham gia buổi 21/12 để được sắp xếp; kiểm tra lại danh sách đã chốt.

## 2. Công nghệ được phép

| Thành phần | Lựa chọn của giảng viên | VeloAxis đã chọn |
|---|---|---|
| Backend | Laravel hoặc FastAPI | FastAPI |
| Frontend | Vue.js hoặc React.js | React.js |
| Database | MySQL hoặc PostgreSQL | PostgreSQL |
| Email | Mailtrap | Mailtrap |
| Payment | Stripe | Stripe |

Mailtrap và Stripe là dịch vụ bắt buộc, không thay thế bằng nhà cung cấp khác. Kiến trúc và hạ tầng triển khai do nhóm lựa chọn.

## 3. Chức năng bắt buộc

| ID | Yêu cầu |
|---|---|
| YC01 | Có phần Admin, thêm được xe đạp, phụ kiện và chỉnh giá. |
| YC02 | Có giao diện người mua, cho phép xem và mua sản phẩm của shop. |
| YC03 | Đăng nhập bằng username/password và đăng xuất. |
| YC04 | Có cả đăng nhập Google và Facebook bên cạnh đăng nhập thường. |
| YC05 | Tích hợp gửi email bằng Mailtrap. |
| YC06 | Tích hợp thanh toán bằng Stripe. |
| YC07 | Chatbot tư vấn dựa trên sản phẩm của shop: hỏi hàng đang giảm giá và hàng trong khoảng giá, ví dụ xe từ 10–20 triệu đồng. |

Các mã YC dùng thống nhất trong [project-scope.md](../requirements/project-scope.md). Không quy đổi mỗi mã thành một số điểm riêng vì giảng viên chưa công bố phân bổ đó.

Phạm vi còn lại do nhóm tự quyết định tại `docs/requirements/`.

## 4. Mốc và sản phẩm bàn giao

| Mốc | Nội dung |
|---|---|
| Trước buổi tối 21/12/2026 | Gửi thông tin nhóm đúng lớp và đủ người |
| 21/12/2026 | Chốt danh sách, theo dõi thông báo triển khai báo cáo |
| 08–09/01/2027 | Mốc giảng viên khuyến nghị hoàn thiện để kiểm thử, diễn tập |
| Trước 11/01/2027 | Nộp đủ mã nguồn và báo cáo PDF |
| 11/01/2027 | Báo cáo online, demo và vấn đáp |

PDF phải có: (1) thông tin nhóm/thành viên; (2) thiết kế cơ sở dữ liệu, bảng và quan hệ; (3) mô tả chức năng và cách xử lý. Slide tùy chọn, không thay cho PDF.

Chưa chốt trong tài liệu buổi 14/12: thời lượng mỗi nhóm, thứ tự, kênh nộp, giờ khóa nhận bài. Nhóm trưởng cần xác nhận thông báo tiếp theo.
