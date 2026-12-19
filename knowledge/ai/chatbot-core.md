# Lõi chatbot dùng chung

[Kênh khách hàng](user-chatbot.md) · [Kênh quản trị](admin-chatbot.md)

## Phân quyền

- FastAPI lấy quyền, trạng thái tài khoản và chủ hội thoại từ phiên; kiểm tra mỗi lượt và mỗi lần gọi công cụ. Admin ở kênh công khai vẫn chỉ có quyền công khai.
- Kênh công khai không thấy mẫu ẩn, giá nhập, số tồn chính xác hay dữ liệu nội bộ; chỉ trả trạng thái còn/hết. Kênh Admin đọc dữ liệu nghiệp vụ theo quyền. Không kênh nào được lấy mật khẩu, token, khóa, thông tin thẻ hoặc secret.

## Cấu hình tham khảo

FastAPI trên VPS gọi Cloud Run `veloaxis-ai` qua HTTPS/IAM, không truy cập ẩn danh. Dùng danh tính dịch vụ có quyền `roles/run.invoker` và ID token đúng audience. Hai kênh dùng chung Ollama, Qwen3 4B Q4_K_M; quyền và lịch sử do FastAPI quản lý.

| Tham số | Giá trị |
| --- | --- |
| Chat model | `qwen3:4b` (Q4_K_M) |
| Context / output | 4096 / tối đa 512 token |
| Thinking | Tắt |
| Tool rounds / kết quả | Tối đa 2 / 10 |
| Embedding | `bge-m3`, 1024 chiều |
| Timeout local | 30 giây |
| Timeout Cloud Run | 180 giây |

Timeout client khi gọi Cloud Run chưa chốt; đo thời gian nạp model trước khi thống nhất với frontend/proxy. Cấu hình và khóa ở server, không đưa vào frontend hoặc Git. Không tự chuyển dữ liệu nội bộ sang API bên ngoài.

## Luồng xử lý

1. Xác thực phiên, quyền, chủ hội thoại và giới hạn lượt; xác định mục đích từng yêu cầu trước khi truy vấn.
2. Chỉ hỗ trợ mua sắm, sử dụng xe, dịch vụ cửa hàng và nghiệp vụ quản trị được phép. Từ chối giải toán, viết văn, làm bài tập dù có nhắc xe đạp. Chào hỏi hoặc từ chối rõ ràng dùng mẫu cố định. Nếu toàn bộ ngoài phạm vi, không gọi công cụ, SQL, RAG hoặc bước sinh câu trả lời bằng model. Yêu cầu hỗn hợp chỉ chuyển phần hợp lệ tới công cụ; ghép lời từ chối phần còn lại. Nếu chưa rõ, hỏi lại một câu.
3. `ChatProvider.plan(messages, allowed_tools)` đề xuất intent/tool call theo schema. FastAPI kiểm tra tham số, quyền và bộ lọc; từ chối trường thừa như `role`, `include_hidden`, `sql`. Không chạy SQL do model sinh. Công cụ dùng truy vấn tham số hóa và quyền DB chỉ đọc.
4. Backend dựng thẻ sản phẩm/bảng số liệu từ kết quả xác minh. `ChatProvider.respond(messages, verified_results)` chỉ diễn giải dữ liệu được phép. Kiểm tra nội dung, nguồn, mã, giá, thông số và URL trước khi trả; không bịa hoặc sinh phần ngoài phạm vi.
5. Cập nhật ngữ cảnh đúng hội thoại. Quyền ghi lịch sử tách khỏi quyền đọc nghiệp vụ.

## Giá và tồn theo SKU

- Product/Category/Brand/Media xác định mẫu, danh mục, hãng, ảnh và trạng thái công khai. ProductVariant xác định SKU, màu, cỡ, giá và tồn. Mọi điều kiện giá, màu, cỡ, tồn phải khớp cùng SKU. Loại mẫu ẩn khỏi kết quả công khai kể cả khi còn trong index hoặc lịch sử.
- Giá nguyên VND; dùng giá giảm hợp lệ trong khoảng [bắt đầu, kết thúc), ngoài khoảng dùng giá niêm yết. Mức giảm = (giá gốc − giá hiện hành)/giá gốc × 100; lọc tỷ lệ trước khi làm tròn hiển thị. Chênh lệch tiền tính trên đúng SKU; hỏi biến thể nếu giá khác nhau.
- Tồn bán được = `on_hand - reserved`, với `0 <= reserved <= on_hand`. Yêu cầu còn hàng lọc tồn dương; mẫu công khai hết hàng vẫn xem chi tiết được. Checkout kiểm tra lại giá và tồn.

## Truy xuất dữ liệu

- SQL/PostgreSQL là nguồn giá, tồn, trạng thái và số liệu; dùng quy tắc nghiệp vụ chung với website. RAG chỉ tra mô tả, bảng cỡ, tương thích và chính sách đã duyệt, không dùng vector làm nguồn giá/tồn/giao dịch.
- KnowledgeChunk giữ ID, mẫu/SKU, nội dung, nguồn, phiên bản, quyền hiển thị và embedding. Dùng pgvector/BGE-M3 1024 chiều; kiểm tra dimension thực tế, không trộn vector khác model. Cập nhật phần tài liệu thay đổi.
- Hybrid Search: lọc quyền và tiêu chí bắt buộc, tìm từ khóa (PostgreSQL Full Text Search, không dấu) và vector cosine, gộp theo sản phẩm rồi ghép hạng RRF; ưu tiên mã chính xác. Catalog nhỏ dùng tìm vector chính xác. Không suy tương thích từ điểm gần nghĩa.
- Trước khi trả, đọc lại quyền hiển thị, SKU, giá, tồn và nguồn hiện hành; chỉ trả tối đa ba gợi ý có căn cứ. Không tạo mã hoặc URL từ trí nhớ model.

## Hội thoại và xử lý lỗi

- Lưu mã hội thoại, chủ tài khoản/phiên khách, kênh, thời điểm, bộ lọc, thứ tự SKU, nguồn và thời điểm tra. Tách lịch sử/cache/công cụ User và Admin; chặn lịch sử riêng khi đăng xuất hoặc mất quyền.
- Nội dung chat và tài liệu truy xuất không được thay đổi quyền hay chỉ dẫn hệ thống. Chỉ đưa trường cần thiết vào model; không gửi dữ liệu nhạy cảm, log thô. Giới hạn độ dài, lượt, dòng, khoảng ngày và retry.
- Lỗi AI/JSON/timeout: chỉ dùng SQL dự phòng nếu đã xác định đúng mục đích, quyền và bộ lọc. Ý định mơ hồ thì hỏi lại. Kho vector lỗi thì dùng từ khóa/SQL và chỉ trả dữ liệu xác minh được. DB lỗi phải báo chưa tra được, không kết luận hết hàng hoặc tổng thu bằng 0. Không retry vô hạn.
- Trả lời tiếng Việt, ngắn gọn, đúng phạm vi. Mẫu từ chối: “Mình không hỗ trợ làm bài tập. Nếu bạn đang chọn xe, mình có thể giúp tính giá sau giảm hoặc tìm xe theo ngân sách.” Nếu đầu ra không xác minh được hoặc vượt phạm vi, dùng mẫu an toàn thay thế.

Cần xác nhận schema, thời hạn lưu hội thoại và timeout phía client. Embedding và truy xuất vector là phương án mở rộng. Kiểm tra các trường biến thể và giữ tồn theo [nghiệp vụ cửa hàng](../domain/ecommerce-domain.md) trước khi dùng.
