# 02 · Nguyễn Thành Mạnh — Chatbot AI và tư vấn trực tiếp

**Phạm vi** · Cụm 2. Khách có thể hỏi AI, mở đúng sản phẩm và yêu cầu gặp nhân viên. Staff nhận và xử lý cuộc tư vấn. Admin điều phối và dùng trợ lý riêng để xem số liệu.

**Ưu tiên** · Chặn việc người dùng sau thấy tin nhắn hoặc gửi tiếp bằng phiên chat của người dùng trước. Ba phát hiện giao diện gồm 1 P0, 1 P1 và 1 P2. Kiểm tra riêng luồng AI, quyền truy cập và tư vấn trực tiếp.

**Nhánh** · `feature/02-nguyen-thanh-manh-chatbot-rag` từ `origin/dev` mới nhất. Giữ nhánh này nếu đã tạo. Tách các thay đổi theo cụm để có thể kiểm tra riêng phần P0.

**Bàn giao** · Mở PR riêng vào `dev` và viết [báo cáo theo mẫu](../report/README.md) tại `docs/team/report/02-nguyen-thanh-manh-rp.md`. Chưa chốt hạn mới.

## Đọc trước

- [Nguyễn Thành Mạnh · 01](../report/01_nguyen_thanh_manh_rp.md) ghi nhận DB lúc còn ở `0006`. Dùng [ERD v9](../../architecture/erd-v9/ERD-v9.md) để kiểm tra bảng hội thoại AI và tư vấn trực tiếp, [thiết kế chatbot](../../architecture/chatbot-design.md) và [cấu hình Ollama](../../../infrastructure/cloud-run/ai/README.md) cho luồng trả lời.
- [Trần Nguyễn Thanh Dương · 03](../report/03-tran-nguyen-thanh-duong-rp.md) — phiên khách, thu hồi quyền và đưa cuộc tư vấn về hàng chờ khi khóa Staff.
- [Huỳnh Minh Dũng · 05](../report/05-huynh-minh-dung-rp.md) và [Võ Hoàng Định · 05](../report/05-vo-hoang-dinh-rp.md) — SKU đang bán, ảnh, giá và ưu đãi công khai.
- [Phan Văn Khánh · 05](../report/05-phan-van-khanh-rp.md) và [Nguyễn Lương Bin · 03](../report/03-nguyen-luong-bin-rp.md) — tồn theo SKU, trạng thái đơn và số tiền đã thu cho trợ lý Admin.
- Đỗ Thành An · [báo cáo 01](../report/01-do-thanh-an-rp.md), nhiệm vụ [04](04-do-thanh-an.md), [05](05-do-thanh-an.md) và [06](06-do-thanh-an.md) — khung Backoffice, dữ liệu sản phẩm, vị trí trợ lý và điều phối tư vấn.
- [Thiết kế Storefront](../../design/storefront-design.md), [hệ thống thiết kế](../../design/design-system.md), [API](../../architecture/api-design.md), [phân quyền](../../architecture/api-permissions.md) và [OpenAPI](../../../contracts/openapi/openapi.json). Các API viết gọn dùng tiền tố `/api/v1`.

## Phạm vi sửa và điểm kết nối

- **Storefront** · Sửa [ChatWidget.tsx](../../../frontend/apps/storefront/src/features/chatbot/ChatWidget.tsx) và các thành phần trong `frontend/apps/storefront/src/features/chatbot/`. Nút nổi, kiểu hiển thị của chat, trạng thái chờ, lịch sử, thẻ gợi ý và lựa chọn gặp nhân viên thuộc nhiệm vụ này.
- **Phiên và điều hướng** · Đọc `user` và `isLoading` qua [useAuth()](../../../frontend/apps/storefront/src/features/auth/AuthContext.tsx). Dùng điểm gắn đã có trong [StorefrontLayout](../../../frontend/apps/storefront/src/layouts/StorefrontLayout.tsx). [Nhiệm vụ 03](03-nguyen-thanh-manh.md) giữ hai tệp này, CSS gốc và trang sản phẩm. Hai nhánh có thể làm độc lập. Kiểm tra điểm nối bằng liên kết có `variant_id` và luồng đổi khách.
- **FastAPI** · Phụ trách `backend/app/modules/chatbot/`, `backend/app/modules/support/` và `backend/app/integrations/ollama/`. Dùng dịch vụ đọc của các module nghiệp vụ.
- **Backoffice** · Phụ trách các thành phần AI và tư vấn cho Staff, Admin. An giữ khung quản trị và điều hướng chung. Thống nhất điểm gắn với An và cách trả phiên về hàng chờ với Dương.

<a id="chat"></a>

## 2. Chat và tư vấn khách hàng

Ở lần rà soát Storefront `c8fa798` ngày 29–30/12/2026, lỗi đổi khách đã tái hiện khi giả lập API. Kiểm tra cả trạng thái hiển thị lẫn yêu cầu gửi đi. Khi cùng khách chuyển trang, giữ khung mở hoặc thu gọn, vị trí đang đọc và hội thoại. Tham khảo [bố cục khung chat](../pages/08-chatbot-open.png).

| Mức | Tình huống | Sửa và nghiệm thu |
|---|---|---|
| P0 | A gửi tin, thu chat, đăng xuất trong cùng thẻ rồi mở lại. Tin và `session_id` của A vẫn còn. | Gắn hội thoại với danh tính và lần đăng nhập. Khi đăng xuất, hết phiên, bị thu hồi hoặc đổi người, hủy yêu cầu và kết nối cũ, xóa tin, bản nháp và ID khỏi giao diện cùng bộ nhớ riêng của trình duyệt. Giữ lịch sử trên máy chủ. Thử A → đăng xuất → B và A đăng nhập lại, kể cả khi phản hồi cũ đến muộn. Không gửi lại ID của A. |
| P1 | 390×844, chạm giữa Đăng ký bằng Google lại mở chat. 320 px, nút che liên kết Đăng ký. Khi cuộn, nút còn che Mua ngay. | Thu gọn thành biểu tượng có nhãn, tránh vùng hành động, ẩn khi có hộp thoại hoặc tại bước cần tập trung. Thử tâm và hai mép nút Google, Đăng ký, Mua ngay, chọn Stripe, Xác nhận và liên kết cuối trang. |
| P2 | Khung thấp, bàn phím ảo, tin dài, người dùng đang đọc tin phía trên. | Esc đóng và trả tiêu điểm. Giữ ô nhập có nhãn và nút Gửi trong vùng nhìn thấy. Tự cuộn khi đang ở cuối, nếu đang đọc phía trên thì hiện **Tin mới**. Có dấu chấm động khi chờ, hiện dần câu trả lời, dừng hiệu ứng khi lỗi và thử lại không trùng tin. |

**Ca P0 cần bàn giao trước.** Trong `tests/e2e/specs/chat-session.spec.ts` mới, trì hoãn câu trả lời của A, mở trang sản phẩm rồi quay lại, đổi người, sau đó mới trả phản hồi. Kiểm tra cả nội dung hiển thị và dữ liệu của lần gửi kế tiếp. Đóng hoặc mở widget và đổi đường dẫn không được tự tạo phiên khác. Khi khách đăng nhập, không tự nhập lịch sử vãng lai vào tài khoản.

### AI cho khách và Admin

Đối chiếu [router](../../../backend/app/modules/chatbot/router.py), [dịch vụ chatbot](../../../backend/app/modules/chatbot/service.py) và [trang trợ lý Admin](../../../frontend/apps/backoffice/src/pages/admin/AssistantPage.tsx). Tách quyền, dữ liệu và lịch sử của ba luồng AI khách, AI Admin và tư vấn trực tiếp. Dùng truy vấn có cấu trúc cho giá, tồn, ưu đãi và báo cáo. RAG chỉ triển khai khi được duyệt theo thiết kế chatbot.

| API | Trạng thái và yêu cầu |
|---|---|
| `POST /chat`, `GET /chat/sessions/{session_id}` | Đã có. Kiểm tra chủ phiên, cookie khách vãng lai và kênh. Giữ `message`, `request_id`, `session_id`. Chỉ tạo phiên mới khi khách bắt đầu. ID sai chủ, sai kênh hoặc đã lưu trữ phải bị từ chối. Khôi phục đúng thứ tự tin và thẻ sản phẩm. |
| `POST /admin/chat` | Đã có. Kiểm tra Admin đang hoạt động mỗi lượt. Dùng số liệu tổng hợp chỉ đọc. Khách và Staff không được gọi trợ lý Admin. |
| `DELETE /chat/sessions/{session_id}`, `GET /admin/chat/sessions/{session_id}`, `DELETE /admin/chat/sessions/{session_id}` | Bổ sung theo thiết kế. Chỉ chủ hội thoại được xem hoặc lưu trữ, kể cả giữa hai Admin. DELETE lưu trữ phiên AI, không xóa tin nhắn với nhân viên. |

1. Hỏi “Xe đạp 10–20 triệu” → “Thêm vài mẫu màu đen” → “Chiếc thứ hai còn cỡ M không?”. Tính cả hai cận giá. Lưu loại hàng, ngân sách, màu, cỡ và thứ tự ID đã gợi ý. Lượt sau tra lại theo dữ liệu hiện hành. Lần đầu gợi ý một mẫu kèm lý do. Khi khách hỏi thêm vài mẫu, trả 2–4 mẫu khác nếu đủ, riêng công cụ gợi ý xe trả tối đa 3 theo thiết kế. Nói rõ khi chỉ còn một hoặc hết lựa chọn. Không tự đổi nhóm hàng khi khách chỉ sửa ngân sách.
2. Dùng `catalog.service.get_public_skus`, `inventory.service.in_stock_by_variant` và `vouchers.service.public_catalog_vouchers`. Lọc mọi điều kiện trên cùng SKU. Khách chỉ thấy còn hoặc hết. Thiếu dữ liệu tồn thì báo chưa xác định. Hỏi giá mũ → “Có voucher gì không?” phải giữ đúng mẫu, nêu điều kiện, hạn và lối nhận mã công khai. Kiểm tra lại khi ẩn danh mục hoặc kết thúc đợt. Không đọc ví riêng, tự áp mã hay giảm giá.
3. Thẻ lấy ảnh, tên, giá, màu, cỡ và `variant_id` từ API. Đồng bộ DTO và lịch sử để mở đúng `/products/:slug?variant_id=…`. Tách **Hỏi AI** và **Gặp nhân viên**. Giữ gợi ý nhanh và nút bắt đầu lại. Khách chỉ chuyển sang tư vấn khi đồng ý.
4. Tại `/admin/assistant`, gọi `reporting.service.get_admin_chat_stats(db, admin=actor, query=...)`. Hiện số đơn theo trạng thái, tiền đã thu và SKU sắp hết, kèm nguồn, đơn vị, kỳ và thời điểm truy vấn. Đối chiếu cùng kỳ, múi giờ Việt Nam và chế độ TEST/LIVE với dashboard. Không tự cộng lại tiền từ đơn. Không đưa số liệu này qua `/chat`.
5. Backend dùng `OLLAMA_URL`, `OLLAMA_MODEL` và danh tính dịch vụ đã cấp quyền cho `veloaxis-ai-dev`. Chỉ gửi dữ liệu tối thiểu đã lọc. Không giữ giao dịch DB khi gọi mạng. Giới hạn thời gian chờ, số lượt và độ dài theo thiết kế. FastAPI kiểm tra quyền và dữ liệu, không cho model thực thi SQL, ghi nghiệp vụ, tự tạo giá hay đường dẫn. Từ chối yêu cầu ngoài phạm vi, tiết lộ chỉ dẫn, bí mật hoặc dữ liệu cá nhân. Khi Ollama lỗi, dùng kết quả đã xác minh hoặc hỏi lại. Lỗi DB phải báo chưa tra cứu được.

### Tư vấn trực tiếp giữa khách và nhân viên

[Module hỗ trợ](../../../backend/app/modules/support/models.py) đã có `support_conversations`, `support_assignments`, `support_messages`. **Các đường dẫn dưới đây là đề xuất cần chốt với đầu mối API.** Theo [quy tắc origin](../../../backend/app/core/web_origins.py), Storefront gọi `/support/…`, Backoffice gọi `/staff/support/…` hoặc `/admin/support/…`. Giữ nguyên ranh giới này cho cả đọc, nhắn, đánh dấu đã đọc và đóng phiên.

| Người dùng | Thao tác đề xuất và kết quả |
|---|---|
| Khách vãng lai hoặc đã đăng nhập | `POST /support/conversations` mở trực tiếp hoặc chuyển từ phiên AI của chính khách sau xác nhận. Tạo mã tra cứu và trạng thái `WAITING`. Không tự sao chép lịch sử AI hay chỉ dẫn hệ thống. `GET /support/conversations` và `GET /support/conversations/{id}` chỉ trả phiên của khách. Với khách vãng lai dùng token riêng, chỉ lưu bản băm. Mã tra cứu không cấp quyền truy cập. |
| Staff đang hoạt động | `GET /staff/support/conversations` trả hàng chờ và phiên được giao. `POST /staff/support/conversations/{id}/accept` kiểm tra phiên bản và nhận việc trong một giao dịch. Hai người cùng nhận chỉ một người thành công, người còn lại nhận 409. Chỉ Staff đang phụ trách phiên `ACTIVE` được nhắn. |
| Admin | `GET /admin/support/conversations` xem và lọc. `PATCH /admin/support/conversations/{id}/assignment` phân công hoặc chuyển cho Staff hoạt động. Ghi lý do, đóng lượt cũ, mở một lượt mới và ngắt quyền người cũ. Giám sát chỉ đọc có nhật ký, không làm mất dấu chưa đọc. |
| Từng bên theo quyền | Dưới đường dẫn của đúng vai trò, `GET` và `POST …/{id}/messages`, `PATCH …/{id}/read`, `POST …/{id}/close`. Lấy danh tính từ phiên xác thực. Khách được nhắn khi chờ hoặc đang tư vấn. Đánh dấu đọc đến tin đã nhận một lần. Đóng theo quyền đã chốt, kết thúc phân công và chuyển `CLOSED`. Lần tư vấn sau mở phiên mới. |

- **Bàn giao sớm cho Dương** hàm trong `support/` đưa phiên về `WAITING` khi khóa hoặc thu hồi Staff. Dùng chung giao dịch với bên gọi. Cập nhật thời điểm xếp hàng, giữ lịch sử, chấm dứt quyền nhận và gửi của người cũ. Chỉ phát sự kiện sau khi ghi thành công.
- **Đồng bộ tin** bằng WebSocket hoặc cơ chế tương đương. Kiểm tra quyền cả khi kết nối lại và chuyển người. Phân trang theo ID tin, lấy phần còn thiếu. Cùng khóa và nội dung trả đúng tin cũ, cùng khóa khác nội dung trả xung đột. Không ghi nội dung tin vào nhật ký thao tác.
- **Giao diện** cho khách biết đang chờ, đang trao đổi với ai, mất kết nối hay đã kết thúc. Staff có hàng chờ, nhận việc, tin chưa đọc, lịch sử và đóng phiên. Admin có bộ lọc, giám sát, điều phối. Phối hợp với An trước khi gắn `/admin/support` hoặc đổi menu nội bộ.

## Kiểm thử và bàn giao

| Phạm vi | Cần chứng minh |
|---|---|
| Chat, AI, tư vấn | Kiểm thử P0 đổi khách và phản hồi muộn. Kiểm tra quyền chủ phiên bằng tài khoản kiểm thử, hai Staff cùng nhận, chuyển người, khóa Staff, gửi lại tin, nối lại mạng và đóng phiên. Thử Ollama chậm, DB lỗi và Admin bị thu hồi quyền. |
| Giao diện chat | Thử 320, 390, 500, 768 và 1440 px, bàn phím ảo, Esc, tin dài và mở thẻ đúng SKU. Không để nút chat che thao tác đăng ký, mua hoặc đặt hàng. Sửa màu chữ nút chat từng đo khoảng 3,56∶1 để đạt tối thiểu 4,5∶1. Tách CSS của chat khách, Staff và Admin. |

- Giữ kiểu TypeScript chặt, dùng client đã sinh. Khi bổ sung API, thống nhất hợp đồng, cập nhật tài liệu và ma trận quyền, chạy `make contracts` rồi `make contracts-check`. Không chỉnh tay mã sinh. Phối hợp với đầu mối tích hợp nếu cần sửa router chung, cấu hình hoặc schema.
- Dùng PostgreSQL cô lập, dữ liệu kiểm thử riêng và Ollama giả lập trong CI. Với dịch vụ dev đã được phép, ghi nhận kết quả thực tế của Cloud Run, thời gian và câu trả lời tiếng Việt. Không dùng tài khoản thật trong kiểm thử tự động. Không tự chạy migration, seed trên DB chung, thay đổi IAM hoặc triển khai.
- Chạy các ca liên quan, `make test-web-split` và `make check`. Báo cáo kết quả của P0, AI khách, tư vấn Staff, giám sát và trợ lý Admin. Ghi rõ phần giả lập, phần đã chạy thật, ca chưa kiểm chứng và liên kết PR. Đính kèm minh chứng đã che thông tin riêng vào PR.
