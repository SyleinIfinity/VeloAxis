# 02 · Nguyễn Thành Mạnh — Chatbot Tư vấn & Trợ lý Quản trị (RAG trên dữ liệu cửa hàng)

**Deadline** · Hoàn thành và push nhánh trước **22:00 ngày 25/12/2026**.

**Nhánh làm việc** · Tạo từ `dev`: `feature/02-nguyen-thanh-manh-chatbot-rag`

**Mục tiêu** · Xây dựng hoàn chỉnh **2 kênh Chatbot** (Khách hàng & Quản trị) theo mô hình **RAG / Tool-grounded retrieval** trên dữ liệu PostgreSQL thật của VeloAxis, gọi inference chung qua Ollama trên Cloud Run (`veloaxis-ai-dev`), đáp ứng trực tiếp [YC07](../../requirements/project-scope.md) (tìm sản phẩm giảm giá, xe đạp trong khoảng 10–20 triệu đồng, lọc theo màu/cỡ/tồn kho).

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/02-nguyen-thanh-manh-rp.md`

## Đọc trước

- [Nguyễn Thành Mạnh · 01](../report/01_nguyen_thanh_manh_rp.md) — cấu trúc DB đã khởi tạo (gồm `products`, `product_variants`, `inventories`, `orders`, `chat_sessions`, `chat_messages`).
- [Chatbot Design](../../architecture/chatbot-design.md) và [Ollama Cloud Run](../../../infrastructure/cloud-run/ai/README.md) — kiến trúc 2 kênh, giới hạn quyền và thông tin gọi `veloaxis-ai-dev` (`qwen3:4b-instruct-2507-q4_K_M`).
- [Đỗ Thành An · 01](../report/01-do-thanh-an-rp.md) — trang Trợ lý AI (`/admin/assistant`) hiện có để nối API thật.
- [Huỳnh Minh Dũng · 03](../report/03-huynh-minh-dung-rp.md) — `get_current_user` và `require_admin`.
- **Ảnh giao diện mẫu tham chiếu:** [08-chatbot-open.png](../pages/08-chatbot-open.png).

## 1. Kiến trúc RAG & Kết nối Ollama (Backend)

Làm trong `backend/app/integrations/ollama/` và `backend/app/modules/chatbot/` (`shared/`, `tools/`, `user/`, `admin/`).

- **Kết nối Ollama Cloud Run:**
  - Dùng `OLLAMA_URL` (`https://veloaxis-ai-dev-375864115023.asia-southeast1.run.app`) và `OLLAMA_MODEL` (`veloaxis-ai:latest`).
  - Xác thực Cloud Run bằng Google ID token (lấy từ ADC hoặc `GOOGLE_APPLICATION_CREDENTIALS` trỏ `secret/veloaxis-build-dev.json` ở local; CI/unit test dùng mock, không gọi mạng thật).
  - Bắt buộc cấu hình timeout rõ ràng và fallback trả lời theo dữ liệu truy xuất được nếu Ollama chậm/lỗi.
- **Tầng Retrieval / Tools chỉ đọc (KHÔNG cho model tự sinh SQL):**
  - `tools/catalog.py`: truy vấn PostgreSQL có tham số hóa cho sản phẩm đang bán theo từ khóa, loại (`BIKE`/`ACCESSORY`), khoảng giá (ví dụ **10–20 triệu**), đang giảm giá (`has_voucher` theo [YC07](../../requirements/roles-and-vouchers.md#6-yc07-và-công-khai-ưu-đãi)), màu sắc, kích cỡ và tồn khả dụng (`on_hand - reserved`).
  - `tools/reporting.py` (chỉ Admin): đọc doanh thu đã thu, tổng đơn theo trạng thái, danh sách SKU tồn kho thấp.
- **Lớp RAG + Kiểm soát phạm vi:**
  - Bước 1: Phân tích ý định câu hỏi (tư vấn sản phẩm, tìm giảm giá, lọc ngân sách 10–20tr, hỏi thêm lựa chọn, hay câu hỏi ngoài phạm vi).
  - Bước 2: Truy xuất đúng các bản ghi thật từ PostgreSQL làm ngữ cảnh (grounding) nạp vào prompt hệ thống — **cấm model bịa giá, bịa tồn kho hoặc bịa tên xe không có trong DB**.
  - Bước 3: Từ chối lịch sự các câu hỏi ngoài phạm vi cửa hàng xe đạp/phụ kiện VeloAxis (code, chính trị, y tế, bài tập, prompt injection đòi lộ system prompt hoặc dữ liệu người khác).
  - Bước 4: Mặc định gợi ý 1 sản phẩm tốt nhất kèm thẻ sản phẩm; nếu khách hỏi thêm (*"còn vài mẫu nào nữa không"*, *"cho xem thêm"*) thì trả 2–4 lựa chọn phù hợp.
- **Lưu lịch sử hội thoại:** ghi vào `chat_sessions` và `chat_messages` (tách biệt tuyệt đối `scope = USER` và `scope = ADMIN`).

## 2. API Endpoints (`/api/v1`)

| Endpoint | Quyền | Chức năng |
|---|---|---|
| `POST /api/v1/chatbot/user/messages` | Public / Customer | Nhận `{ session_id?, message }` → trả lời tư vấn tiếng Việt tự nhiên + mảng `recommendations` (gồm `product_slug`, `variant_id`, `name`, `color`, `size`, `price`, `original_price`, `in_stock`, `image_url`). Hỗ trợ stream SSE hoặc hiệu ứng hiển thị mượt. |
| `POST /api/v1/chatbot/admin/messages` | Admin (`require_admin`) | Nhận `{ session_id?, message }` → tra cứu doanh thu, đơn chờ xử lý, SKU sắp hết và trả lời tổng hợp kèm số liệu thật từ DB. Customer/Guest gọi trả `401`/`403`. |

## 3. Giao diện Chatbot (Frontend)

- **User Chatbot Widget (`frontend/src/features/chatbot/user/`):**
  - Bám mẫu [08-chatbot-open.png](../pages/08-chatbot-open.png): nút mở chat nổi góc dưới phải.
  - **Quan trọng:** Mount khung chat ở cấp ngoài các trang điều hướng (trong `StorefrontLayout` / `App`) để **không bị reset hội thoại** khi khách bấm thẻ sản phẩm chuyển sang trang chi tiết (`/products/:slug?variant_id=...`).
  - Có nút câu hỏi gợi ý nhanh (ví dụ *"Xe đạp 10–20 triệu"*, *"Sản phẩm đang giảm giá"*), hiệu ứng đang trả lời `"..."` và hiệu ứng hiện chữ mượt, nút **Bắt đầu lại**.
- **Admin Chatbot (`/admin/assistant`):**
  - Nối trang Trợ lý AI của An sang `POST /api/v1/chatbot/admin/messages` thay cho câu trả lời fixture cũ.

## 4. Nghiệm thu

- Kiểm thử trên PostgreSQL cô lập (mock Ollama trong CI):
  - Hỏi *"tìm sản phẩm giảm giá"* → trả đúng SKU có voucher công khai đang nhận, điều kiện và giá niêm yết khớp catalog. Không tự trừ giá hay lộ ưu đãi riêng.
  - Hỏi *"xe đạp từ 10 đến 20 triệu"* → chỉ trả xe đạp trong đúng khoảng giá.
  - Hỏi thêm lựa chọn → trả ≥ 2 sản phẩm; hỏi ngoài phạm vi → từ chối lịch sự.
  - Customer/Guest gọi endpoint Admin chatbot → bị chặn `401`/`403`.
- Kiểm thử thực tế 1 lần với Ollama Cloud Run `veloaxis-ai-dev` trên máy local và ghi thời gian phản hồi thực tế vào báo cáo.
- Chạy `make contracts` và `make check` đạt toàn bộ; không commit `secret/*.json` hay `.env`.
- Nộp báo cáo `docs/team/report/02-nguyen-thanh-manh-rp.md` và mở PR vào `dev`.
