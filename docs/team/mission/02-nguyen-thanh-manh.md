# 02 · Nguyễn Thành Mạnh — Tư vấn trực tiếp và chatbot AI cho khách hàng, Admin

**Deadline 1** · **18h00 ngày 29/12/2026** (giờ Việt Nam)

**Nhánh** · `feature/02-nguyen-thanh-manh-chatbot-rag` từ `dev` (tiếp tục nhánh cũ nếu đã có)

**Báo cáo** · [Mẫu chung](../report/README.md) → `docs/team/report/02-nguyen-thanh-manh-rp.md`

**Mục tiêu** · Khách có thể hỏi AI bằng tiếng Việt, xem đúng biến thể rồi yêu cầu gặp nhân viên. Staff nhận và xử lý cuộc tư vấn. Admin điều phối nhân viên và có trợ lý riêng để đọc số liệu cửa hàng. Ba kênh có quyền và lịch sử riêng.

**Phạm vi** · `backend/app/modules/chatbot/`, `backend/app/modules/support/`, `backend/app/integrations/ollama/` và giao diện chat trong hai ứng dụng. Làm từng phần có thể kiểm thử độc lập trên cùng nhiệm vụ. Giữ một báo cáo cho cả hai luồng.

## Đọc trước

- [Nguyễn Thành Mạnh · 01](../report/01_nguyen_thanh_manh_rp.md) — đối chiếu nền DB cũ với [ERD hiện hành](../../architecture/erd-v7/ERD-v7.md), đặc biệt phần chatbot và tư vấn trực tiếp.
- [Huỳnh Minh Dũng · 04](../report/04-huynh-minh-dung-rp.md) và [Võ Hoàng Định · 04](../report/04-vo-hoang-dinh-rp.md) — điều kiện công khai theo SKU và voucher.
- [Đỗ Thành An · 01](../report/01-do-thanh-an-rp.md) — giao diện trợ lý Admin và số liệu dashboard. [Huỳnh Minh Dũng · 03](../report/03-huynh-minh-dung-rp.md) — cơ chế phiên. Hiện khách và nội bộ đã tách tài khoản.
- [Thiết kế chatbot](../../architecture/chatbot-design.md), [API hiện hành](../../architecture/api-design.md), [kết nối Ollama](../../../infrastructure/cloud-run/ai/README.md) và [mẫu khung chat](../pages/08-chatbot-open.png).

## Phối hợp và bàn giao

- Bắt đầu bằng kiểm tra quyền và lịch sử của hai kênh AI. Song song, thống nhất với Dương cách trả phiên tư vấn về hàng chờ khi khóa nhân viên. Bàn giao hàm này trong `support/` để Dương gọi trong giao dịch khóa tài khoản.
- Dùng điều kiện bán, giá và ảnh từ Dũng, ưu đãi công khai từ Định, trạng thái đơn từ Bin, tồn và thống kê từ Khánh. Chỉ chuyển khách sang tư vấn trực tiếp khi có sự đồng ý.

## Bắt đầu bằng quyền truy cập và lịch sử AI

| Ưu tiên | Vấn đề | Cần sửa hoặc kiểm tra |
|---|---|---|
| Làm trước | Cần kiểm tra khách có thể đọc nhầm lịch sử của người khác hoặc nhận thông tin doanh thu, tồn kho nội bộ qua chatbot hay không. | Thử truy cập chéo giữa khách, giữa hai Admin và từ phiên Staff. Từ chối câu hỏi ngoài phạm vi, yêu cầu tiết lộ dữ liệu nội bộ hoặc thay đổi dữ liệu. Truy vấn quản trị chỉ đọc theo quyền của người gọi. |
| Tiếp theo | Khách chưa thể lưu trữ phiên cũ. Admin chưa thể xem lại hoặc lưu trữ hội thoại của mình theo [thiết kế](../../architecture/api-design.md). | Bổ sung `DELETE /chat/sessions/{id}`, `GET /admin/chat/sessions/{id}` và `DELETE /admin/chat/sessions/{id}`. DELETE lưu trữ phiên. Chỉ chủ phiên được thao tác, kiểm tra cả token khách vãng lai và quyền sở hữu của từng Admin. |
| Tiếp theo | Bộ lọc dựa vào từ khóa, chưa kiểm tra danh mục đang hiển thị và chưa dùng lịch sử để hiểu câu hỏi tiếp theo. | Kiểm thử hỏi giá, khoảng tiền bằng VND hoặc triệu, hỏi thêm sản phẩm và voucher. Lấy giá, tồn và điều kiện ưu đãi từ cùng SKU công khai. Không tự giảm giá hoặc tiết lộ voucher riêng. |
| Tiếp theo | Luồng trả lời hiện tại chưa gọi Ollama trên Cloud Run. | Tích hợp qua backend, giới hạn thời gian chờ, số lượt và độ dài ngữ cảnh. Khi dịch vụ lỗi, trả thông tin đã xác minh từ hệ thống hoặc báo chưa thể tư vấn. |

### Hợp đồng API chatbot

[Router chatbot](../../../backend/app/modules/chatbot/router.py) đã có ba thao tác. [Dịch vụ](../../../backend/app/modules/chatbot/service.py) đang lọc theo từ khóa và ghép câu mẫu. Giữ các đường dẫn dưới đây để hai ứng dụng tiếp tục dùng được.

| API | Việc cần làm |
|---|---|
| `POST /chat` | Giữ `session_id`, `message` và `request_id`. Chỉ tạo phiên mới khi bắt đầu hội thoại. Nếu ID gửi lên thuộc người khác, sai kênh hoặc đã lưu trữ, từ chối thay vì tự tạo phiên thay thế. |
| `GET /chat/sessions/{id}` | Kiểm tra đúng tài khoản khách hoặc cookie khách vãng lai. Khôi phục tin và thẻ sản phẩm theo thứ tự. |
| `DELETE /chat/sessions/{id}` | Bổ sung thao tác lưu trữ phiên của chính khách. Không xóa lịch sử tư vấn trực tiếp. |
| `POST /admin/chat` | Kiểm tra quyền Admin hiện hành mỗi lượt, chỉ truy vấn số liệu được phép. |
| `GET /admin/chat/sessions/{id}` và `DELETE /admin/chat/sessions/{id}` | Bổ sung xem và lưu trữ. Chỉ Admin sở hữu phiên được thao tác, kể cả khi người khác cũng là Admin. |

- Tách `USER` và `ADMIN` trong `chat_sessions` và `chat_messages`. Khi đăng nhập không tự gộp lịch sử khách vãng lai. Khi đăng xuất xóa trạng thái riêng trên trình duyệt. Thử đọc, gửi và lưu trữ chéo giữa hai khách, hai Admin và hai kênh.
- Từ chối yêu cầu ngoài phạm vi cửa hàng, lộ hướng dẫn hệ thống, thông tin cá nhân, bí mật, thực thi SQL hoặc sửa giá, tồn, đơn. Coi nội dung sản phẩm và tin nhắn là dữ liệu. Mọi kiểm tra quyền nằm ở FastAPI.

## Mở luồng gặp nhân viên

| Ưu tiên | Vấn đề | Cần bổ sung |
|---|---|---|
| Tiếp theo | Khách chưa thể yêu cầu gặp nhân viên, kể cả khi chatbot không giải đáp được câu hỏi. | Khách mở phiên trực tiếp hoặc đồng ý chuyển từ chatbot. Tạo mã tư vấn, xác thực bằng tài khoản hoặc token khách vãng lai và đưa phiên vào `WAITING`. |
| Tiếp theo | Nhân viên chưa thể nhận khách từ hàng chờ hoặc bàn giao cuộc trò chuyện đang xử lý. | Staff đang hoạt động tự nhận hoặc Admin phân công. Hai người cùng nhận thì chỉ một người thành công. Chuyển phiên phải đóng lượt phụ trách cũ và giữ lịch sử. |
| Tiếp theo | Khách và nhân viên chưa thể trao đổi tin nhắn hoặc xem lại tin đã gửi sau khi mất kết nối. | Hỗ trợ phân trang, chống gửi trùng, tin chưa đọc và đồng bộ thời gian thực qua WebSocket hoặc cơ chế tương đương. Khi nối lại, lấy các tin còn thiếu và kiểm tra lại quyền. |
| Tiếp theo | Admin chưa thể giám sát phiên tư vấn. Chưa có thao tác kết thúc để ngăn gửi thêm tin vào phiên đã đóng. | Chỉ chủ phiên và Staff đang phụ trách được nhắn theo trạng thái. Admin giám sát có ghi nhật ký. Ngừng quyền Staff cũ sau chuyển giao. Đóng phiên thì từ chối tin mới, lần tư vấn sau mở phiên khác. |

### Hợp đồng tư vấn trực tiếp

[Module hỗ trợ](../../../backend/app/modules/support/models.py) đã có các bảng `support_conversations`, `support_assignments` và `support_messages`. Giữ lịch sử tư vấn riêng với chatbot. **Các đường dẫn sau là đề xuất để chốt hợp đồng trước khi triển khai.** Cả khách vãng lai và khách đã đăng nhập đều có thể mở phiên.

| Thao tác đề xuất | Quyền và kết quả |
|---|---|
| `POST /support/conversations` | Khách mở trực tiếp hoặc đồng ý chuyển từ phiên AI công khai còn hiệu lực của mình. Tạo mã tra cứu và trạng thái `WAITING`. Không sao chép prompt hay toàn bộ lịch sử AI. |
| `GET /support/conversations` và `GET /support/conversations/{id}` | Khách chỉ xem phiên của mình. Với khách vãng lai, xác minh token riêng, chỉ lưu bản băm. Mã tra cứu không thay thế xác thực. |
| `GET /staff/support/conversations` và `POST /staff/support/conversations/{id}/accept` | Staff hoạt động thấy hàng chờ và phiên đang phụ trách. Khóa bản ghi, kiểm tra phiên bản và nhận việc trong một giao dịch. Hai người cùng nhận thì chỉ một người thành công, người còn lại nhận `409`. |
| `GET /admin/support/conversations` và `PATCH /admin/support/conversations/{id}/assignment` | Admin giám sát, chỉ định hoặc chuyển cho Staff hoạt động. Kết thúc lượt cũ, lưu lý do và mở lượt mới. Tại mỗi thời điểm chỉ một lượt phụ trách được mở. |
| `GET` và `POST /support/conversations/{id}/messages` | Chủ phiên đọc và nhắn khi chờ hoặc đang tư vấn. Staff chỉ nhắn khi đang phụ trách phiên `ACTIVE`. Admin giám sát chỉ đọc và có nhật ký. Xác định người gửi từ phiên xác thực, không tin danh tính trong payload. |
| `PATCH /support/conversations/{id}/read` | Ghi lần đầu bên đối diện đọc đến một tin. Gọi lại không đổi thời điểm. Admin giám sát không làm mất dấu chưa đọc. |
| `POST /support/conversations/{id}/close` | Kiểm tra quyền đóng theo hợp đồng đã chốt. Kết thúc phân công, ghi thời điểm và chuyển `CLOSED`. Từ chối tin mới, lần hỗ trợ sau mở phiên mới. |

- **Bàn giao sớm cho Dương** hàm trả các phiên đang phụ trách về `WAITING` khi khóa Staff. Cập nhật thời điểm vào hàng chờ, giữ lịch sử, thu hồi quyền nhận tin của người cũ. Dùng chung giao dịch khóa tài khoản. Chỉ phát sự kiện sau commit.
- **Đồng bộ tin** bằng WebSocket hoặc cơ chế tương đương. Kiểm tra quyền khi kết nối, đăng ký nhận tin và chuyển giao. Phân trang theo ID tin, nối lại lấy phần thiếu. Cùng khóa gửi và nội dung trả tin cũ, đổi nội dung trả xung đột. Không ghi nội dung tin nhắn vào nhật ký thao tác.
- **Giao diện** gồm nút gặp nhân viên, hàng chờ và lịch sử phía khách. Backoffice có hàng chờ, nhận việc, tin chưa đọc và kết thúc cho Staff. Admin có bộ lọc, xem và điều phối. Hiển thị rõ đang chờ, đang nói chuyện với ai, mất kết nối và đã kết thúc.

## Nối dữ liệu cửa hàng và Ollama

1. **Nhận dữ liệu từ nhóm phụ trách.** Dũng cung cấp SKU công khai, ảnh và giá niêm yết. Khánh cung cấp tồn, doanh thu và thống kê. Định cung cấp voucher công khai. Bin cung cấp trạng thái đơn. Dùng hàm chỉ đọc theo quyền, không viết lại công thức doanh thu hay cho model tự truy cập DB.
2. **Hiểu câu hỏi tiếp nối.** Lưu loại sản phẩm, khoảng tiền, màu, cỡ và danh sách ID đã gợi ý theo thứ tự. Lượt sau đọc lại dữ liệu hiện tại. Nếu khách đổi ngân sách thì giữ các tiêu chí còn phù hợp. Nếu nói “chiếc thứ hai” thì tra đúng biến thể thứ hai. Không tự chuyển từ mũ bảo hiểm sang xe đạp.
3. **Lọc trên cùng SKU.** Kiểm tra danh mục, mẫu, biến thể, giá, màu, cỡ và tồn. Khách chỉ thấy còn hoặc hết. Mặc định trả một gợi ý kèm lý do. Khi hỏi thêm, trả 2–4 mẫu khác nếu đủ, nếu không thì nói rõ số còn lại. Không lặp mẫu để đủ số.
4. **Tư vấn ưu đãi.** Khi khách hỏi “có voucher không?” ngay sau một sản phẩm, tra ưu đãi áp dụng cho sản phẩm đó. Nêu điều kiện, hạn, ngưỡng chi và đường dẫn thu thập. Không tự giảm giá, nhận mã hoặc lộ đợt tặng riêng.
5. **Trợ lý Admin.** Trả doanh thu đã thu theo kỳ, số đơn theo trạng thái và SKU sắp hết từ dịch vụ của Khánh. Đối chiếu dashboard cùng khoảng thời gian. Không trả dữ liệu nội bộ qua `/chat` kể cả người hỏi là Admin.
6. **Sinh câu trả lời.** Đọc `OLLAMA_URL` và `OLLAMA_MODEL` từ môi trường, dùng `veloaxis-ai-dev` với `veloaxis-ai:latest` và Google ID token của danh tính dịch vụ được cấp quyền. Backend chỉ chuyển dữ liệu tối thiểu đã lọc cho Ollama. Không giữ giao dịch DB khi gọi mạng. Thẻ sản phẩm, liên kết và số liệu lấy từ kết quả truy vấn. Không dùng số liệu model tự tạo.
7. **Giới hạn và xử lý lỗi.** Cấu hình giới hạn lượt, thời gian chờ, độ dài ngữ cảnh và đầu ra theo tài liệu chatbot. Ollama lỗi thì trả dữ liệu đã xác minh nếu hiểu yêu cầu, nếu chưa rõ thì hỏi lại. Lỗi DB phải báo chưa tra cứu được, không suy ra hết hàng hoặc doanh thu bằng 0.

## Hoàn thiện giao diện AI

- Sửa [ChatWidget](../../../frontend/apps/storefront/src/features/chatbot/ChatWidget.tsx) trong [StorefrontLayout](../../../frontend/apps/storefront/src/layouts/StorefrontLayout.tsx). Giữ khung, phiên và tin khi chuyển trang. Bổ sung `variant_id`, màu, cỡ vào thẻ khi cần để mở đúng `/products/:slug?variant_id=...`. Đồng bộ kiểu dữ liệu với API.
- Giữ gợi ý nhanh, dấu chấm động lúc chờ, hiển thị dần nội dung và nút bắt đầu lại. Khi lỗi dừng hiệu ứng và cho thử lại mà không nhân đôi tin. Không trộn tin AI với tin nhân viên.
- Hoàn thiện [trang trợ lý Admin](../../../frontend/apps/backoffice/src/pages/admin/AssistantPage.tsx) tại `/admin/assistant`. Hiện nguồn, kỳ và thời điểm truy vấn. Tách CSS của khách, Staff và Admin. Thống nhất với An trước khi sửa menu hoặc bố cục chung.

## Nghiệm thu và bàn giao

| Tình huống | Kết quả cần chứng minh |
|---|---|
| “Xe đạp 10–20 triệu” → “Thêm vài mẫu màu đen” → “Chiếc thứ hai còn cỡ M không?” | Bao gồm hai cận giá. Giữ ngữ cảnh, chọn đúng mẫu và kiểm tra lại tồn. Mở thẻ rồi quay lại vẫn còn cuộc trò chuyện. |
| “Mũ này có voucher không?” rồi Admin kết thúc đợt hoặc ẩn danh mục | Không gợi ý ưu đãi đã hết hay SKU đã ẩn ở lượt tiếp theo. Không bịa kết quả khi không đủ mẫu. |
| Hai Staff cùng nhận, chuyển người, khóa người mới, nối lại mạng, gửi lại tin, đóng phiên | Một người nhận thành công. Người cũ mất quyền. Phiên quay lại hàng chờ khi khóa. Không mất, trùng hoặc nhận tin sau khi đóng. |
| Khách hỏi doanh thu, Staff gọi API Admin, đổi tài khoản hoặc thu hồi quyền giữa phiên | Từ chối đúng phạm vi. Không lộ số liệu hay lịch sử chéo. Admin hợp lệ thấy số khớp báo cáo. |
| Ollama chậm, lỗi mạng, DB lỗi | Kiểm thử độc lập từng lỗi. Giao diện thoát trạng thái chờ và thông báo đúng nguyên nhân. |

Dùng PostgreSQL cô lập và giả lập Ollama trong CI. Khi có quyền trên môi trường dev, thử ít nhất một lượt thật với Cloud Run và ghi thời gian phản hồi, kết quả tiếng Việt cùng phần chưa kiểm chứng. Đính kèm minh chứng giao diện khách, Staff và Admin trong PR sau khi che dữ liệu riêng.

## Khi mở PR vào `dev`

- API viết tắt dùng tiền tố `/api/v1`. Làm theo thứ tự ưu tiên trong nhiệm vụ, xác minh các ca còn nghi vấn. Giữ nguyên đăng nhập, đăng ký. Phần rà soát toàn hệ thống về sự cố và nhật ký làm sau.
- Chỉ sửa module được giao. Thống nhất đầu vào, kết quả và lỗi với bên sử dụng trước khi tích hợp. Bên khởi tạo quản lý giao dịch, hàm được gọi dùng chung phiên DB và không tự commit.
- Báo đầu mối tích hợp các thay đổi chung trong `backend/app/` ở `api/router.py`, `db/registry.py`, `core/config.py`, `jobs/__main__.py` và các file cấu hình mẫu. Phối hợp thứ tự migration, ERD, `Createdb.sql`, tài liệu API và kiểm thử hợp đồng. Không tự chạy migration trên DB chung hoặc đưa thông tin xác thực vào PR.
- Viết test theo chức năng trong file riêng trên DB cô lập. Bên cung cấp thử quy tắc nội bộ, bên gọi thử cả luồng, gồm truy cập sai quyền, yêu cầu lặp, thao tác đồng thời và mất kết nối khi có liên quan.
- Cập nhật nhánh từ `dev`. Khi đổi API, chạy `make contracts`, đưa file sinh ra vào PR và kiểm tra bằng `make contracts-check`. Nếu xung đột, sinh lại từ các router đã hợp nhất. Chạy `make check` và ghi kết quả, ca chưa kiểm chứng và phần bàn giao trong báo cáo.
