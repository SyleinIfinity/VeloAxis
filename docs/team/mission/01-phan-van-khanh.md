# Phan Văn Khánh — Ollama và chatbot P0

**Đọc trước** · [Báo cáo 01 của Võ Hoàng Định](../report/01-vo-hoang-dinh-rp.md) về giá, giảm giá và tồn kho trên cùng SKU để thống nhất dữ liệu mẫu cho chatbot.

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/01-phan-van-khanh-rp.md`

## Nhiệm vụ

Hoàn thành luồng tư vấn sản phẩm để demo trong lúc nhóm triển khai catalog và database. FastAPI chạy local khi phát triển và gọi Ollama trên Cloud Run dev. Cùng một dịch vụ suy luận sẽ phục vụ chatbot cửa hàng và chatbot quản trị.

1. **Kết nối Ollama với FastAPI.** Qwen3 4B Instruct Q4_K_M đã chạy trên Cloud Run dev và đã qua smoke test tiếng Việt. Hiện thực client đọc URL và model từ cấu hình, lấy Google ID token từ danh tính được cấp quyền, rồi kiểm tra timeout và đầu ra có cấu trúc.
2. **Hiện thực luồng tư vấn P0.** Ollama nhận diện ý định và đề xuất bộ lọc. FastAPI kiểm tra tham số, gọi hàm tìm kiếm chỉ đọc và dựng phản hồi từ dữ liệu catalog mẫu. Demo hai câu hỏi **“Có sản phẩm nào đang giảm giá?”** và **“Có xe đạp nào từ 10 đến 20 triệu?”**, cả trường hợp kết hợp hai điều kiện.
3. **Chuẩn bị phần dùng chung cho Admin.** Tái sử dụng client Ollama và cơ chế kiểm tra cấu trúc. Tách quyền và lịch sử giữa kênh khách và kênh Admin. Công cụ quản trị truy vấn qua dịch vụ báo cáo chỉ đọc, với quyền admin do backend kiểm tra.
4. **Bàn giao để tích hợp giao diện.** Cung cấp request/response mẫu gồm câu trả lời, danh sách sản phẩm hoặc số liệu, thời điểm truy vấn và cảnh báo khi có. Phối hợp với người phụ trách catalog và Admin để nối API thật sau khi có dữ liệu.

## Tiêu chí bàn giao

- Chạy lại được demo local bằng hướng dẫn trong PR. Ghi rõ model, thiết lập thử, kết quả benchmark và fixture đã dùng.
- Bộ lọc áp dụng cùng SKU, gồm cả hai cận 10 và 20 triệu. Thẻ sản phẩm dùng giá, tồn và liên kết từ dữ liệu đã kiểm tra.
- Có phản hồi cho kết quả rỗng, đầu ra sai cấu trúc và Ollama timeout. Backend giới hạn công cụ theo kênh và chỉ gửi dữ liệu cần thiết cho model.
- Ghi rõ cấu hình revision Cloud Run đã kiểm tra. Đo thời gian phản hồi khi cần nạp model và khi model đã nạp, mức sử dụng RAM và tỷ lệ đầu ra đúng cấu trúc.

[Thiết kế chatbot](../../architecture/chatbot-design.md) · [Thiết kế API](../../architecture/api-design.md) · [Cấu hình Ollama trên Cloud Run](../../../infrastructure/cloud-run/ai/README.md)
