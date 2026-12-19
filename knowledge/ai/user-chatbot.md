# Chatbot tư vấn bán hàng

- User Chatbot (`POST /api/chat`): tìm xe, phụ kiện, giá, khuyến mãi, tư vấn, so sánh và chính sách cửa hàng. Khách chưa đăng nhập dùng phiên ẩn danh do server cấp, có giới hạn lượt.
- Tra đơn cá nhân (`get_my_order(order_code)`) chưa được duyệt, chưa triển khai. Nếu được duyệt, lọc đồng thời mã đơn và chủ sở hữu từ phiên; không phân biệt thông báo đơn không tồn tại và đơn không thuộc quyền.

## Công cụ công khai

| Mã | Hàm và đầu vào chính | Kết quả hoặc giới hạn |
| --- | --- | --- |
| P1 | `search_products(query, category, brand, price_min, price_max, max_inclusive, sale_only, min_discount_pct, in_stock, attributes, sort, page)` | Danh sách SKU công khai theo giá hiệu lực, tối đa 10 dòng/trang |
| P2 | `get_product(product_id, size, color)` | Biến thể, giá, trạng thái bán, thông số đã xác minh và liên kết |
| P3 | `recommend_bikes(usage, terrain, height_cm, filters)` | Tối đa 3 gợi ý kèm lý do, điều kiện và nguồn phù hợp |
| P4 | `check_compatibility(bike_sku, accessory_sku, specs)` | Phù hợp, tương thích có điều kiện, không phù hợp hoặc chưa đủ dữ liệu; nêu tiêu chí, đầu chuyển cần thiết và nguồn xác nhận |
| P5 | `compare_products(sku_ids, fields)` | So sánh 2–3 SKU, cùng đơn vị và đúng phiên bản |
| P6 | `lookup_guide(topic, product_id)` | Đoạn hướng dẫn, chính sách hiện hành, nguồn và ngày cập nhật |

## Lọc và tư vấn

Xem [giá và tồn theo SKU](chatbot-core.md) và [bảng cỡ, tiêu chí tương thích](../domain/bike-and-accessory-domain.md).

- “Dưới” dùng `<`, “tối đa” dùng `<=`, khoảng “từ ... đến ...” gồm hai cận. Ngân sách gần đúng thì hỏi trần khi cần. Sắp xếp giá rồi SKU để ổn định thứ tự. Tìm tên/mã chính xác trước, hỗ trợ từ khóa không dấu và đồng nghĩa.
- Lọc ngân sách, nhu cầu, địa hình, hãng và điều kiện bắt buộc trước khi gợi ý; hỏi thêm nếu thiếu điều kiện quan trọng. Dùng bảng cỡ đúng mẫu/đời xe, chuẩn hóa chiều cao sang cm; hỏi thêm nếu nằm giữa hai cỡ. Không suy cỡ trẻ em chỉ từ tuổi.
- Tương thích phụ kiện phải dựa trên mã, chuẩn lắp, kích thước và nguồn đúng phiên bản; kiểm tra van, vành, khe hở, đầu chuyển hoặc bộ truyền động khi liên quan. Không kết luận chỉ từ đường kính bánh hoặc số tốc độ. Nêu rõ điều kiện hoặc dữ liệu còn thiếu.
- So sánh đúng phiên bản, cùng đơn vị và điều kiện đo; đánh dấu trường chưa biết. Chính sách bảo hành/giao hàng lấy tài liệu hiện hành đã duyệt; thiếu nguồn thì hướng dẫn liên hệ shop.
- Cho phép tính giá giả định bằng hàm tính xác định (số nguyên/Decimal); không khẳng định đó là khuyến mãi thật. Không có kết quả sau truy vấn thành công thì xin phép nới tiêu chí, không tự vượt ngân sách.
- Lượt hỏi tiếp giữ tiêu chí còn phù hợp; lọc trong tập vừa gợi ý nếu khách yêu cầu. Thay ngân sách thì truy vấn lại. “Chiếc thứ hai” tham chiếu đúng thứ tự đã hiển thị, tra lại dữ liệu; hỏi lại nếu không có. Lượt từ chối không làm mất bộ lọc/thứ tự SKU. Đổi chủ đề thì bỏ bộ lọc không còn phù hợp.

## Ví dụ kiểm tra

| Câu hỏi | Kết quả cần kiểm tra |
|---|---|
| Xe nào từ 10 đến 20 triệu? | Nhận cả hai mốc. Xe giá gốc 22 triệu đang bán 18 triệu vẫn đạt điều kiện. |
| Phụ kiện nào đang giảm giá? | Chỉ trả phụ kiện công khai đang có giảm giá hợp lệ. |
| Chiếc thứ hai còn giảm không? | Giữ đúng SKU đã hiển thị, đọc lại giá và thời hạn giảm. |
