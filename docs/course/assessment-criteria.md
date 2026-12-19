# Assessment Criteria — Lớp A

## 1. Thang điểm đồ án

| Điểm | Căn cứ |
|---|---|
| 8 | Hoàn thành tốt chức năng và làm đúng đề |
| 2 | Chuẩn bị, thuyết trình và demo |

Chưa có bảng điểm lẻ từng YC01–YC07. Thang 10 điểm này là phần đồ án, không đồng nhất với bảng tiêu chí học phần 100 điểm hoặc điểm chuyên cần.

## 2. Quy định đánh giá

- Làm đúng đề tài, công nghệ cho phép và dịch vụ bắt buộc.
- Thành viên cùng nhóm về nguyên tắc hưởng điểm đồ án ngang nhau; người trình bày không mặc nhiên cao điểm hơn.
- Nhóm trưởng phân việc, theo dõi tiến độ; có thể được cộng/trừ theo kết quả, chưa có công thức cụ thể. Báo giảng viên nếu thành viên bỏ việc hoặc nhiều lần không hoàn thành.
- Được sử dụng AI cho đồ án nhưng phải hiểu, giải thích và kiểm tra phần đã làm. Cả nhóm được trao đổi, trả lời vấn đáp.
- Giữ lịch sử đóng góp/commit trung thực; chưa công bố số commit tối thiểu.
- Không tải dự án có sẵn, bài khóa trước rồi sửa để nộp; giảng viên cảnh báo có thể đánh rớt nhóm.
- Thành viên khác lớp hoặc thiếu tên trong danh sách chốt là rủi ro không đáp ứng điều kiện môn.
- Triển khai cloud được đánh giá cao; chưa công bố số điểm cộng cố định.

## 3. Checklist nghiệm thu đề xuất của VeloAxis

Bảng sau là cách nhóm chứng minh yêu cầu, không phải thang điểm giảng viên công bố. Ca kiểm thử chi tiết nằm ở `docs/requirements/business-processes.md` và kết quả thực tế sau này ở `docs/testing/`.

| YC | Bằng chứng demo |
|---|---|
| YC01 | Admin tạo xe và phụ kiện, chỉnh giá; tải lại vẫn thấy đúng |
| YC02 | Khách xem, chọn SKU, đặt mua và theo dõi kết quả |
| YC03 | Login username/password và logout |
| YC04 | Đăng nhập thực bằng cả Google và Facebook |
| YC05 | Mailtrap Sandbox nhận thư xác nhận; đối chiếu mã đơn, tổng tiền |
| YC06 | Stripe test checkout và kết quả đơn được đối soát |
| YC07 | Hỏi hàng giảm giá, xe 10–20 triệu; kết quả khớp dữ liệu hiện hành, cập nhật sau đổi giá |

## 4. Chuẩn bị báo cáo

- [ ] Danh sách nhóm đã được xác nhận.
- [ ] Source và PDF đủ ba phần, gửi đúng hạn.
- [ ] Chạy xuyên suốt YC01–YC07; chuẩn bị dữ liệu mẫu, tài khoản và thanh toán thử.
- [ ] Chuẩn bị mic, mạng, chia sẻ màn hình, cửa sổ Stripe/Mailtrap.
- [ ] Thành viên hiểu chức năng đã làm, quan hệ DB, luồng thanh toán và chatbot.
- [ ] Diễn tập theo thời lượng được thông báo; slide tùy chọn.
- [ ] Không hiển thị secret, thông tin thẻ thật hoặc dữ liệu cá nhân không cần thiết.
