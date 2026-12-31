# Chatbot Design

Hai kênh AI khách hàng và Admin có quyền và lịch sử riêng. FastAPI dùng dữ liệu có cấu trúc để trả lời. [Tư vấn trực tiếp với nhân viên](api-design.md#8-tư-vấn-trực-tiếp) có hàng chờ và lịch sử độc lập.

## 1. Thành phần và luồng

```mermaid
flowchart TD
    U["Câu hỏi"] --> R["Kiểm tra chủ phiên, kênh và mã yêu cầu"]
    R -->|Gửi lại cùng nội dung| S["Trả câu trả lời đã lưu"]
    R -->|Lượt mới| P["Kiểm tra giới hạn và phạm vi"]
    P -->|Admin| A["Báo cáo nội bộ"]
    P -->|Khách có tiêu chí rõ| C["Danh mục, kho, voucher công khai"]
    P -->|Cần phân loại| L["Kết thúc giao dịch, gọi Ollama"]
    L --> V["Xác minh lại phiên, mã yêu cầu và giới hạn"]
    V --> C
    C --> O["Dựng phản hồi và lưu lượt chat"]
    A --> O
```

FastAPI xác định quyền từ route và phiên. Câu hỏi có danh mục rõ, yêu cầu bị từ chối, lượt trùng, sai chủ hoặc quá giới hạn không gọi Ollama. Với nhu cầu mơ hồ, backend chỉ gửi cụm từ có trong danh sách cho phép, hiện gồm “đi học” và “chở đồ”. Model chỉ phân loại `BIKE` hoặc `ACCESSORY`. Dữ liệu người dùng, lịch sử, giá, tồn kho và báo cáo không chuyển sang model.

Trước khi chờ mạng, dịch vụ kết thúc giao dịch đọc để nhả kết nối và khóa. Sau khi nhận kết quả, dịch vụ xác thực lại khách đã đăng nhập và kiểm tra lại quyền trên phiên, mã gửi lại cùng giới hạn lượt. Nếu có lượt khác hoàn thành trong lúc chờ, backend dùng lại kết quả đã lưu cho cùng mã. Nếu phiên bị thu hồi, không ghi thêm tin. Khi không cấu hình Ollama hoặc không phân loại được, chỉ dùng điều kiện đã xác minh hoặc hỏi lại.

Trong [giao diện quản trị](../design/admin-design.md#5-tổng-quan-và-trợ-lý-ai), `/admin/assistant` là trang riêng. Kết quả có kỳ, thời điểm truy vấn và đơn vị để đối chiếu Dashboard. Bản local có thể mô phỏng phản hồi từ cùng dữ liệu mẫu, kể cả lỗi và kết quả rỗng.

## 2. Tools theo kênh

| Scope | Tool | Input | Output |
|---|---|---|---|
| USER P0 | search_products | q,kind,category,brand,price_min/max,has_voucher,in_stock,color,size,page,sort | SKU/mẫu công khai, giá niêm yết, còn/hết, link |
| USER P0 | get_product | product_id,variant_id? | Thông số/giá/ảnh đã xác minh |
| USER P0 | recommend_bikes | usage,terrain,budget,height?,filters | Tối đa 3 gợi ý và lý do có căn cứ |
| USER P1 | compare_products | 2–3 variant_ids,fields | So sánh cùng đơn vị |
| USER P1 | check_compatibility,lookup_guide | bike SKU, accessory SKU, topic | Nguồn/căn cứ; chưa đủ thì nói rõ |
| ADMIN P0 | catalog_stats | group_by,filters,unit product/sku | Số mẫu/SKU theo trạng thái, nhóm |
| ADMIN P0 | inventory_stats | filters,threshold | Số lượng/tồn thấp theo quyền |
| ADMIN P0 | order_stats | from,to,status?,time_basis | Số đơn, kỳ và mốc thời gian |
| ADMIN P0 | paid_summary | from,to,group_by | Số đơn đã thu, tổng thu, tiền hàng/phí |
| ADMIN P1 | payment_stats,email_stats,audit_catalog | period/filter | Bất thường, yêu cầu gửi/lượt gửi, thiếu dữ liệu catalog |

User chỉ thấy dữ liệu công khai và trạng thái còn/hết, Admin ở kênh public cũng vậy. Không tra đơn cá nhân qua chat P0. Scope ADMIN không cho tool mutation, raw SQL, đọc token/secret/PII. Tool queries dùng service catalog/reporting cùng công thức website, quyền đọc giới hạn. Quyền ghi history tách quyền đọc nghiệp vụ.

## 3. Dữ liệu và trả lời

- Filter mọi điều kiện cùng SKU, active category/product/variant, giá niêm yết cùng BP-05. Khoảng 10–20 triệu gồm cả hai cận; hỏi xe chỉ BIKE; hỏi giảm giá tra cả hai loại theo [quy tắc voucher công khai YC07](../requirements/roles-and-vouchers.md#6-yc07-và-công-khai-ưu-đãi). Staff chỉ dùng kênh công khai. Không truy vấn ví hoặc danh sách khách thân thiết, không tự nhận hoặc áp mã.
- Ưu tiên danh mục cụ thể trong “xe road”, “xe đạp địa hình” hoặc “đèn xe”. Dùng danh mục và thương hiệu công khai của SKU để nhận ra “mũ”, “găng tay”, “bình nước” ngay cả khi tên mẫu bằng tiếng Anh. Tìm chữ có hoặc không dấu, phân biệt “tìm” với màu tím và “đến” với màu đen.
- Đọc giá theo VND, gồm `500k`, `5.000.000đ`, `8,5 triệu` và `10–20 triệu`. Hai đầu khoảng được tính. “Dưới” và “trên” loại trừ mốc, “từ” và “tối đa” tính cả mốc. Câu hỏi nối tiếp chỉ đổi ngân sách vẫn giữ nhóm hàng.
- Catalog cập nhật đọc lại tại mỗi lượt, không dùng text prompt/cache/vector làm nguồn giá. Context lưu bộ lọc và thứ tự SKU đã hiển thị; hỏi tiếp “chiếc thứ hai” đọc lại đúng ID.
- Admin đếm mẫu khác SKU, đơn khác attempt; tổng thu đúng một đơn có khoản phân bổ hợp lệ, theo paid_at, kỳ Asia/Ho_Chi_Minh; tiền hàng và phí giao tách biệt.
- DB lỗi không báo hết hàng/tổng 0; AI lỗi chỉ dùng kết quả SQL dự phòng nếu đã xác định đúng intent và quyền, nếu chưa rõ hỏi lại.
- [ChatResponse](api-design.md#5-chatbotreport) trả `session_id`, `reply`, `products`, `stats`, `sources`, `queried_at` và `destination`. Nguồn tư vấn phải đúng mẫu xe và đời xe. Nội dung hội thoại và dữ liệu sản phẩm không được thay đổi quyền của người gọi.

## 4. Session và giới hạn

Phiên gắn với cookie vãng lai hoặc tài khoản và kênh tương ứng. Admin cần quyền hiện hành mỗi lượt. Phiên AI có hạn 30 ngày, tối đa 10 lượt mới mỗi phút cho mỗi phiên. Không gộp lịch sử khách vãng lai khi đăng nhập.

Storefront dùng chung truy vấn `GET /me` khi tab hiện lại hoặc trình duyệt phục hồi trang từ bộ nhớ, kể cả ở checkout. Khi chưa xác minh hoặc gặp lỗi mạng, cả hai kênh Hỏi AI và Gặp nhân viên đều ẩn, dừng gửi, lấy tin và đánh dấu đã đọc. Nếu vẫn cùng người, giữ bản nháp và phiên. Đổi tài khoản hoặc đăng xuất sẽ hủy yêu cầu cũ và xóa trạng thái chat phía trình duyệt. Checkout vẫn kiểm tra lại chủ ngay trước khi đặt hàng.

Khi cần phân loại, [client Ollama](../../backend/app/integrations/ollama/client.py) giới hạn một lượt đồng thời trên mỗi tiến trình, dùng timeout HTTP 15 giây và yêu cầu tối đa 12 token đầu ra. Nếu gặp lỗi kết nối hoặc lỗi đọc phản hồi, client tạm dừng gọi model 30 giây. Các mục tiêu thử nghiệm bên dưới áp dụng cho triển khai model.

| Cấu hình đề xuất | Giá trị |
|---|---|
| Model thử nghiệm | `qwen3:4b-instruct-2507-q4_K_M`, bản Instruct chỉ hỗ trợ non-thinking, cần benchmark tiếng Việt trên Cloud Run |
| Context/output | 4096 / ≤ 512 token |
| Thinking | Tắt |
| Tool rounds/result | ≤ 2 / ≤ 10 dòng |
| Warm target | ≤ 30 giây, đo thực |
| Cloud Run timeout | 180 giây thử nghiệm; đồng bộ API/proxy/UI sau benchmark |

Cloud Run private IAM, không DB credentials. Xem [kết nối API Ollama dev](../../infrastructure/cloud-run/ai/README.md) và giới hạn concurrency, min/max instance trong Infrastructure Design. FastAPI timeout/circuit breaker; catalog/checkout không phụ thuộc AI. Không tự chuyển dữ liệu sang API LLM khác.

## 5. P1: RAG nếu được duyệt

BGE-M3 1024 chiều dự kiến, kiểm chứng dimension và chất lượng. knowledge_chunks: product/variant ID, nội dung, nguồn, version, visibility, vector, model. Kết hợp keyword/vector, lọc quyền/tiêu chí, re-read DB. Chỉ dùng RAG cho mô tả, bảng cỡ/policy/tương thích; không thay SQL giá/tồn. Không provision pgvector P0.

## 6. Nghiệm thu

AT-01–AT-08 + AT-20–AT-22 tại business-processes.md; thêm kiểm thử giá đổi, ẩn SKU, prompt ngoài phạm vi, kết quả rỗng, cold start, quyền Admin bị thu hồi và isolation hai kênh. Đã smoke test inference tiếng Việt trên Cloud Run dev. Kiểm thử chatbot với catalog, giá và quyền của hai kênh được thực hiện khi tích hợp FastAPI.
