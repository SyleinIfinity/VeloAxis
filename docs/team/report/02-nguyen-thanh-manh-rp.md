# 02 · Nguyễn Thành Mạnh — Chatbot AI và tư vấn trực tiếp

[Nhiệm vụ 02](../mission/02-nguyen-thanh-manh.md) · `feature/02-nguyen-thanh-manh-chatbot-rag` từ `origin/dev@88ef622` · Chưa mở PR

## Đã làm

- **P0** · Trên dev, ca chuyển A sang B vẫn thấy nội dung của A. Commit `6b28613` tách vòng đời widget theo chủ, hủy yêu cầu khi đổi người và loại phản hồi muộn. Thu gọn hoặc chuyển trang cùng khách giữ bản nháp. Đăng xuất không gọi API lưu trữ. Bắt đầu lại chủ động lưu trữ phiên AI.
- **Hỏi AI** · Backend kiểm tra chủ và kênh trước khi đọc, gửi tiếp hoặc lưu trữ. Cookie HttpOnly được cấp trước lượt đầu của khách vãng lai. Khóa yêu cầu cho phép thử lại khi mất phản hồi. Giá, tồn và đợt công khai lấy từ dịch vụ nghiệp vụ. Hỏi tiếp dùng lại tiêu chí và tra lại SKU. Thẻ mở đúng biến thể, ví dụ `/products/bike?variant_id=variant-l` trong dữ liệu giả lập. Đường dẫn ưu đãi dùng ID đợt, không chứa mã ví.
- **Tư vấn** · Khách xác nhận trước khi liên kết phiên AI. Staff nhận việc theo phiên bản. Khi chuyển người hoặc khóa Staff, quyền đọc và nhắn cũ bị thu hồi. Lịch sử còn trên máy chủ. Hai ứng dụng lấy tin tiếp từ ID cuối, hiển thị chưa đọc riêng. Admin giám sát chỉ đọc, có nhật ký và điều phối kèm lý do.
- **Trợ lý Admin** · Dùng cùng dịch vụ tổng hợp với dashboard. Lọc kỳ và chế độ thanh toán, hiện nguồn, thời điểm, doanh thu đã thu, trạng thái đơn và tồn thấp. Tách lịch sử khỏi chat khách.
- Đã cập nhật [API](../../architecture/api-design.md), [ma trận quyền](../../architecture/api-permissions.md), OpenAPI và client sinh tự động. Dùng bảng hiện có, không thêm migration.

## Chạy và xem

1. Theo [hướng dẫn local](../../development/local-setup.md), dùng PostgreSQL 17 riêng, migrate và seed dữ liệu kiểm thử. Chạy API, Storefront và Backoffice.
2. Mở chat ở trang sản phẩm. Hỏi “Xe đạp 10–20 triệu”, “Thêm vài mẫu màu đen”, “Chiếc thứ hai còn cỡ M không?”. Chọn thẻ rồi quay lại. Mở **Gặp nhân viên**, gửi yêu cầu.
3. Trong trình duyệt khác, Staff vào `/staff` → **Tư vấn trực tiếp** để nhận. Admin vào `/admin/support` để chuyển người và `/admin/assistant` để đối chiếu báo cáo.

## Kiểm tra

- Chromium, API giả lập · `chat-session.spec.ts` kiểm tra A → B, A → A, bắt đầu lại, thử lại lượt đầu và thu hồi quyền khi tư vấn. `split/chat-support-02.spec.ts` đi qua cả hai ứng dụng. Đã kiểm tra Esc trả tiêu điểm và ô nhập còn trong khung cao 430 px với chiều rộng 320, 390, 500, 768 và 1440 px.
- FastAPI và PostgreSQL cô lập · `test_chat.py` kiểm tra khóa 100 ký tự, truy cập sai chủ, lưu trữ, lỗi truy vấn và đối chiếu dashboard cùng kỳ TEST. `test_support.py` kiểm tra hai Staff tranh nhận, một phản hồi 409, chuyển người, khóa, nhận lại và đóng phiên. `test_chat_advice.py` giả lập Ollama chậm và SKU bị ẩn.
- Đã chạy `make contracts`, `make contracts-check` và `make test-functions` (17 ca đạt). Xem [báo cáo 03](03-nguyen-thanh-manh-rp.md) cho kết quả toàn bộ hai ứng dụng.

## Phối hợp tiếp

- Cần An và đầu mối API rà soát menu, quyền và hợp đồng tư vấn trước khi ghép. Hai nhiệm vụ cùng một nhánh cục bộ. Chưa gửi PR hay ảnh ra ngoài.
- Chưa gọi Cloud Run, chưa đo độ trễ Ollama thật, chưa triển khai RAG. Chỉ gửi tên hoạt động trong danh sách cho phép để phân loại. Không dùng thông tin đăng nhập dịch vụ thật trong CI.
- Chưa thử bàn phím điện thoại thật, chưa chạy trọn một lượt từ chat qua Stripe thật. Các ca checkout, thông báo và ví chạy riêng. Chưa thao tác trên Cloud SQL của nhiệm vụ 01.
