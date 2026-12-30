# 02 · Nguyễn Thành Mạnh — Chatbot AI và tư vấn trực tiếp

**Phạm vi** · Khách có thể hỏi AI, mở đúng sản phẩm và yêu cầu gặp nhân viên. Staff nhận và xử lý cuộc tư vấn. Admin điều phối và dùng trợ lý riêng để xem số liệu.

**Ưu tiên** · Chặn việc người dùng sau thấy tin nhắn hoặc gửi tiếp bằng phiên chat của người dùng trước. Ba phát hiện giao diện gồm 1 P0, 1 P1 và 1 P2. Kiểm tra riêng luồng AI, quyền truy cập và tư vấn trực tiếp.

**Nhánh** · `feature/02-nguyen-thanh-manh-chatbot-rag` từ `origin/dev` mới nhất. Giữ nhánh này nếu đã tạo. Tách phần bảo vệ phiên chat để có thể kiểm tra riêng lỗi P0.

**Bàn giao** · Mở PR riêng vào `dev` và viết [báo cáo theo mẫu](../report/README.md) tại `docs/team/report/02-nguyen-thanh-manh-rp.md`. Chưa chốt hạn mới.

**Mốc đối chiếu 30/12/2026** · `dev` tại `7326509` đã có chuông, ví và khuyến mãi của Bin (#37), giỏ, checkout và đơn hàng của Dương (#38). Tái hiện lỗi chat trên mốc này hoặc mới hơn. Giữ nguyên hai luồng mua hàng và nhận ưu đãi khi thêm tư vấn.

| Thứ tự | Kết quả cần kiểm tra được ngay |
|---|---|
| 1 · P0 | Đổi khách trong lúc AI đang trả lời hoặc Staff đang nhắn. Người sau không thấy, nhận hay gửi tiếp vào phiên của người trước. |
| 2 · Chat Storefront | Cùng khách chuyển trang vẫn tiếp tục được cuộc trò chuyện. Thẻ gợi ý mở đúng biến thể, ưu đãi dẫn đúng đợt. Nút chat nhường chỗ cho thao tác mua hàng. |
| 3 · Tư vấn trực tiếp | Khách yêu cầu gặp người thật, Staff nhận và trả lời, Admin chuyển người. Thử khóa Staff khi đang nhắn và nhận lại từ hàng chờ. |
| 4 · Trợ lý Admin | Số liệu khớp báo cáo cùng kỳ, đúng quyền. Hoàn tất kiểm thử chéo, ghi kết quả từng luồng vào báo cáo 02. |

## Đọc trước

- [Nguyễn Thành Mạnh · 01](../report/01_nguyen_thanh_manh_rp.md) ghi nhận DB lúc còn ở `0006`. Dùng [ERD v9](../../architecture/erd-v9/ERD-v9.md) để kiểm tra bảng hội thoại AI và tư vấn trực tiếp, [thiết kế chatbot](../../architecture/chatbot-design.md) và [cấu hình Ollama](../../../infrastructure/cloud-run/ai/README.md) cho luồng trả lời.
- [Nguyễn Lương Bin · 04](../report/04-nguyen-luong-bin-rp.md) — chuông và hộp thư đang hoạt động, đường dẫn từ ưu đãi đến danh mục, quy tắc giữ riêng dữ liệu từng khách.
- [Trần Nguyễn Thanh Dương · 04](../report/04-tran-nguyen-thanh-duong-rp.md) — giỏ đồng bộ theo phiên, chọn địa chỉ, xác nhận giá đổi, chọn voucher, kết quả thanh toán và theo dõi đơn. Xem các bước dễ bị nút chat che.
- [Trần Nguyễn Thanh Dương · 03](../report/03-tran-nguyen-thanh-duong-rp.md) — đã thu hồi phiên khi khóa Staff. Phần trả cuộc tư vấn về hàng chờ còn thiếu điểm gọi.
- [Huỳnh Minh Dũng · 05](../report/05-huynh-minh-dung-rp.md) và [Võ Hoàng Định · 05](../report/05-vo-hoang-dinh-rp.md) — SKU đang bán, ảnh, giá và ưu đãi công khai.
- [Phan Văn Khánh · 05](../report/05-phan-van-khanh-rp.md) và [Nguyễn Lương Bin · 03](../report/03-nguyen-luong-bin-rp.md) — tồn theo SKU, trạng thái đơn và số tiền đã thu cho trợ lý Admin.
- Đỗ Thành An · [báo cáo 01](../report/01-do-thanh-an-rp.md), nhiệm vụ [04](04-do-thanh-an.md), [05](05-do-thanh-an.md) và [06](06-do-thanh-an.md) — khung Backoffice, dữ liệu sản phẩm, vị trí trợ lý và điều phối tư vấn.
- [Thiết kế Storefront](../../design/storefront-design.md), [hệ thống thiết kế](../../design/design-system.md), [API](../../architecture/api-design.md), [phân quyền](../../architecture/api-permissions.md) và [OpenAPI](../../../contracts/openapi/openapi.json). Các API viết gọn dùng tiền tố `/api/v1`.

## Phạm vi sửa và điểm kết nối

- **Storefront** · Sửa [ChatWidget.tsx](../../../frontend/apps/storefront/src/features/chatbot/ChatWidget.tsx) và các thành phần trong `frontend/apps/storefront/src/features/chatbot/`. Nút nổi, kiểu hiển thị của chat, trạng thái chờ, lịch sử, thẻ gợi ý và lựa chọn gặp nhân viên thuộc nhiệm vụ này.
- **Phiên và điều hướng** · Dùng `useAuth()` trong [AuthContext](../../../frontend/apps/storefront/src/features/auth/AuthContext.tsx) và vị trí `ChatWidget` có sẵn trong [StorefrontLayout](../../../frontend/apps/storefront/src/layouts/StorefrontLayout.tsx). [Nhiệm vụ 03](03-nguyen-thanh-manh.md) giữ hai tệp này, CSS gốc, menu và trang sản phẩm. 02 tự xử lý việc đổi chủ trong widget với giao diện hiện có. Ghi rõ trạng thái bổ sung cần từ 03 khi xác thực bị gián đoạn. Hai PR độc lập, không cần ghép nhánh lẫn nhau.
- **Giới hạn sửa** · Giữ nguyên `features/notifications/`, `features/vouchers/`, `features/cart/`, `features/checkout/` và `features/orders/`. Tin tư vấn chưa đọc hiển thị trong chat. Không tạo chuông thứ hai, thêm lượt hỏi hộp thư, thay danh sách đích thông báo hoặc ghi vào giỏ, ví, đơn từ câu trả lời AI.
- **FastAPI** · Phụ trách `backend/app/modules/chatbot/`, `backend/app/modules/support/` và `backend/app/integrations/ollama/`. Dùng dịch vụ đọc của các module nghiệp vụ.
- **Backoffice** · Phụ trách các thành phần AI và tư vấn cho Staff, Admin. An giữ khung quản trị và điều hướng chung. Báo Khánh nếu cần thay đổi ngoài phạm vi hoặc có xung đột, kèm tệp và hành vi cần giữ.

<a id="chat"></a>

## Chat và tư vấn khách hàng

**P0 đã tái hiện tại `7326509`** bằng Chromium và API giả lập. Đăng nhập A → mở `/account/address` → gửi một tin và đợi trả lời → thu gọn → đăng xuất → mở chat ở `/login` → gửi tin mới. Tin của A vẫn hiện và yêu cầu `POST /chat` tiếp theo vẫn mang `session_id` của A. Kiểm tra cả dữ liệu gửi đi dù máy chủ có từ chối phiên cũ. Hai lỗi giao diện P1 và P2 dưới đây ghi nhận từ `c8fa798`, cần thử lại trên bản mới. Tham khảo [bố cục khung chat](../pages/08-chatbot-open.png).

| Mức | Tình huống | Sửa và nghiệm thu |
|---|---|---|
| P0 | A gửi tin, thu chat, đăng xuất trong cùng thẻ rồi mở lại. Tin và `session_id` của A vẫn còn. | Gắn hội thoại với danh tính và lần đăng nhập. Khi đăng xuất, hết phiên, bị thu hồi hoặc đổi người, hủy yêu cầu và kết nối cũ, xóa tin, bản nháp và ID khỏi giao diện cùng bộ nhớ riêng của trình duyệt. Giữ lịch sử trên máy chủ. Thử A → đăng xuất → B và A đăng nhập lại, kể cả khi phản hồi cũ đến muộn. Không gửi lại ID của A. |
| P1 | 390×844, chạm giữa Đăng ký bằng Google lại mở chat. 320 px, nút che liên kết Đăng ký. Khi cuộn, nút còn che Mua ngay. | Thu gọn thành biểu tượng có nhãn, tránh vùng hành động, ẩn khi có hộp thoại hoặc tại bước cần tập trung. Thử tâm và hai mép nút Google, Đăng ký, Mua ngay, chọn Stripe, Xác nhận và liên kết cuối trang. |
| P2 | Khung thấp, bàn phím ảo, tin dài, người dùng đang đọc tin phía trên. | Esc đóng và trả tiêu điểm. Giữ ô nhập có nhãn và nút Gửi trong vùng nhìn thấy. Tự cuộn khi đang ở cuối, nếu đang đọc phía trên thì hiện **Tin mới**. Có dấu chấm động khi chờ, hiện dần câu trả lời, dừng hiệu ứng khi lỗi và thử lại không trùng tin. |

**Cách xử lý P0** · Widget hiện giữ `sessionId`, `messages`, `input` và `busy` trong state, chưa theo dõi chủ phiên. Tách rõ ba tình huống.

1. **Cùng chủ** · Điều hướng trong Storefront, mở giỏ, đọc thông báo, cập nhật avatar hoặc thu gọn chat vẫn giữ tin và bản nháp. Không dùng URL hay tham chiếu đối tượng hồ sơ làm khóa khởi tạo lại chat. Chỉ ẩn tạm hoặc vô hiệu hóa tương tác khi hộp thoại đang chiếm tiêu điểm.
2. **Chưa xác định được chủ** · Chưa gửi tin, tải lịch sử hay mở kết nối mới khi xác thực còn chờ. Khi phiên hết hiệu lực, ngừng hiển thị dữ liệu cũ. Tách lỗi mạng khỏi đăng xuất. Lỗi mạng không được tự gửi lại tin dưới danh nghĩa khách vãng lai.
3. **Đổi chủ hoặc bắt đầu lại** · Hủy yêu cầu, bộ đếm, hiệu ứng gõ và luồng nhận tin. Gắn mỗi lượt gửi với lần mở phiên tương ứng, bỏ qua cả kết quả, lỗi và thao tác kết thúc của lượt cũ. Kiểm tra cả A → đăng xuất → A. Khi đăng nhập, để riêng lịch sử vãng lai. Việc đăng xuất chỉ dọn dữ liệu phía máy khách, thao tác chủ động lưu trữ hội thoại mới gọi API lưu trữ.

**Ca P0 bàn giao trước** · Tạo `tests/e2e/specs/chat-session.spec.ts`. Trì hoãn phản hồi của A, mở trang sản phẩm rồi quay lại, đổi người và gửi tin của B trước khi trả phản hồi của A. Kiểm tra tin, thẻ, bản nháp, trạng thái chờ và `session_id` trong yêu cầu kế tiếp. Lặp lại khi phản hồi cũ báo lỗi và khi người dùng bắt đầu lại. Đóng mở widget không tự tạo hội thoại mới.

### AI cho khách và Admin

Đối chiếu [router](../../../backend/app/modules/chatbot/router.py), [dịch vụ chatbot](../../../backend/app/modules/chatbot/service.py) và [trang trợ lý Admin](../../../frontend/apps/backoffice/src/pages/admin/AssistantPage.tsx). Tách quyền, dữ liệu và lịch sử của ba luồng AI khách, AI Admin và tư vấn trực tiếp. Dùng truy vấn có cấu trúc cho giá, tồn, ưu đãi và báo cáo. RAG chỉ triển khai khi được duyệt theo thiết kế chatbot.

| API | Trạng thái và yêu cầu |
|---|---|
| `POST /chat`, `GET /chat/sessions/{session_id}` | Đã có. Kiểm tra chủ phiên, cookie khách vãng lai và kênh. Giữ `message`, `request_id`, `session_id`. Chỉ tạo phiên mới khi khách bắt đầu. ID sai chủ, sai kênh hoặc đã lưu trữ phải bị từ chối. Khôi phục đúng thứ tự tin và thẻ sản phẩm. |
| `POST /admin/chat` | Đã có. Kiểm tra Admin đang hoạt động mỗi lượt. Dùng số liệu tổng hợp chỉ đọc. Khách và Staff không được gọi trợ lý Admin. |
| `DELETE /chat/sessions/{session_id}`, `GET /admin/chat/sessions/{session_id}`, `DELETE /admin/chat/sessions/{session_id}` | Bổ sung theo thiết kế. Chỉ chủ hội thoại được xem hoặc lưu trữ, kể cả giữa hai Admin. DELETE lưu trữ phiên AI, không xóa tin nhắn với nhân viên. |

**Chống gửi lặp** · Mỗi tin có một `request_id` ổn định khi thử lại. Đối chiếu [khóa duy nhất của tin AI](../../../backend/app/modules/chatbot/models.py) theo phiên, vai trò và mã yêu cầu. Cùng phiên, cùng mã và cùng nội dung chỉ lưu một cặp hỏi đáp. Khi trùng mã nhưng khác nội dung, báo xung đột. Thử cả mất phản hồi lần gửi đầu khi chưa nhận `session_id`, chỉ thử lại khi xác định được trạng thái lần gửi trước. Thử cả mã dài 100 ký tự. Hàm hiện tại ghép thêm `reply:` nên có thể vượt độ dài cột. Giữ mã trong giới hạn lưu trữ và phân biệt hai vai trò khi đối chiếu.

1. Hỏi “Xe đạp 10–20 triệu” → “Thêm vài mẫu màu đen” → “Chiếc thứ hai còn cỡ M không?”. Tính cả hai cận giá. Lưu loại hàng, ngân sách, màu, cỡ và thứ tự ID đã gợi ý. Lượt sau tra lại theo dữ liệu hiện hành. Lần đầu gợi ý một mẫu kèm lý do. Khi khách hỏi thêm vài mẫu, trả 2–4 mẫu khác nếu đủ, riêng công cụ gợi ý xe trả tối đa 3 theo thiết kế. Nói rõ khi chỉ còn một hoặc hết lựa chọn. Không tự đổi nhóm hàng khi khách chỉ sửa ngân sách.
2. Dùng `catalog.service.get_public_skus`, `inventory.service.in_stock_by_variant` và `vouchers.service.public_catalog_vouchers(db)`. Hàm tra ưu đãi trả về danh sách ID đợt theo từng SKU. Dùng `vouchers.service.list_promotions(db, None)` để đọc điều kiện và thời hạn công khai. Lọc mọi điều kiện trên cùng SKU. Khách chỉ thấy còn hoặc hết. Thiếu dữ liệu tồn thì báo chưa xác định. Hỏi giá mũ → “Có voucher gì không?” phải giữ đúng mẫu, nêu điều kiện, hạn và lối nhận mã công khai. Kiểm tra lại khi ẩn danh mục hoặc kết thúc đợt. Không đọc ví riêng, tự áp mã hay giảm giá.
3. [ChatProductCard](../../../backend/app/modules/chatbot/schemas.py) hiện thiếu `variant_id`, màu và cỡ. Bổ sung từ SKU đã xác minh, đồng bộ `ChatResponse.products` và `ChatHistoryMessage.references`. Liên kết `/products/:slug?variant_id=…` phải mở đúng ảnh, giá và cấu hình kể cả khi `sku` khác `id`. Với thẻ cũ thiếu định danh, cho mở mẫu để khách chọn, không đoán biến thể. Tách **Hỏi AI** và **Gặp nhân viên**. Giữ gợi ý nhanh và nút bắt đầu lại.
4. Tại `/admin/assistant`, gọi `reporting.service.get_admin_chat_stats(db, admin=actor, query=...)`. Hiện số đơn theo trạng thái, tiền đã thu và SKU sắp hết, kèm nguồn, đơn vị, kỳ và thời điểm truy vấn. Đối chiếu cùng kỳ, múi giờ Việt Nam và chế độ TEST/LIVE với dashboard. Không tự cộng lại tiền từ đơn. Không đưa số liệu này qua `/chat`.
5. Backend dùng `OLLAMA_URL`, `OLLAMA_MODEL` và danh tính dịch vụ đã cấp quyền cho `veloaxis-ai-dev`. Chỉ gửi dữ liệu tối thiểu đã lọc. Không giữ giao dịch DB khi gọi mạng. Giới hạn thời gian chờ, số lượt và độ dài theo thiết kế. FastAPI kiểm tra quyền và dữ liệu, không cho model thực thi SQL, ghi nghiệp vụ, tự tạo giá hay đường dẫn. Từ chối yêu cầu ngoài phạm vi, tiết lộ chỉ dẫn, bí mật hoặc dữ liệu cá nhân. Khi Ollama lỗi, dùng kết quả đã xác minh hoặc hỏi lại. Lỗi DB phải báo chưa tra cứu được.

**Điểm chuyển từ chat sang Storefront**

| Ý khách | Hành vi cần đạt |
|---|---|
| Xem ưu đãi của sản phẩm vừa hỏi | Với đợt công khai đã kiểm tra, đưa tới `/promotions?focus=<release_id>` theo [trang Khuyến mãi](../../../frontend/apps/storefront/src/pages/storefront/PromotionsPage.tsx). Khi chỉ có thông tin chung, đưa tới `/promotions`. Không lấy mã ví riêng đưa vào liên kết. |
| Xem các mẫu dùng được ưu đãi | Dùng `/products?release_id=<id>` như [VoucherCard](../../../frontend/apps/storefront/src/features/vouchers/VoucherCard.tsx). Thử một mẫu có hai SKU nhưng chỉ một SKU áp dụng. Ghi URL và biến thể dự kiến để 03 đối chiếu. |
| Muốn mua, xem đơn hoặc xem ví riêng | Mở trang sản phẩm, `/account/orders` hoặc `/account/vouchers` theo yêu cầu. Để trang đích xử lý xác thực và thao tác nghiệp vụ. Không tự thêm hàng, đặt đơn, xác nhận đã thanh toán hoặc suy đoán đơn gần nhất. |

### Tư vấn trực tiếp giữa khách và nhân viên

[Module hỗ trợ](../../../backend/app/modules/support/models.py) đã có `support_conversations`, `support_assignments`, `support_messages`. **Các đường dẫn dưới đây là đề xuất cần chốt với đầu mối API.** Theo [quy tắc origin](../../../backend/app/core/web_origins.py), Storefront gọi `/support/…`, Backoffice gọi `/staff/support/…` hoặc `/admin/support/…`. Giữ nguyên ranh giới này cho cả đọc, nhắn, đánh dấu đã đọc và đóng phiên.

| Người dùng | Thao tác đề xuất và kết quả |
|---|---|
| Khách vãng lai hoặc đã đăng nhập | `POST /support/conversations` mở trực tiếp hoặc chuyển từ phiên AI của chính khách sau xác nhận. Tạo mã tra cứu và trạng thái `WAITING`. Không tự sao chép lịch sử AI hay chỉ dẫn hệ thống. `GET /support/conversations` và `GET /support/conversations/{id}` chỉ trả phiên của khách. Với khách vãng lai dùng token riêng, chỉ lưu bản băm. Mã tra cứu không cấp quyền truy cập. |
| Staff đang hoạt động | `GET /staff/support/conversations` trả hàng chờ và phiên được giao. `POST /staff/support/conversations/{id}/accept` kiểm tra phiên bản và nhận việc trong một giao dịch. Hai người cùng nhận chỉ một người thành công, người còn lại nhận 409. Chỉ Staff đang phụ trách phiên `ACTIVE` được nhắn. |
| Admin | `GET /admin/support/conversations` xem và lọc. `PATCH /admin/support/conversations/{id}/assignment` phân công hoặc chuyển cho Staff hoạt động. Ghi lý do, đóng lượt cũ, mở một lượt mới và ngắt quyền người cũ. Giám sát chỉ đọc có nhật ký, không làm mất dấu chưa đọc. |
| Từng bên theo quyền | Dưới đường dẫn của đúng vai trò, `GET` và `POST …/{id}/messages`, `PATCH …/{id}/read`, `POST …/{id}/close`. Lấy danh tính từ phiên xác thực. Khách được nhắn khi chờ hoặc đang tư vấn. Đánh dấu đọc đến tin đã nhận một lần. Đóng theo quyền đã chốt, kết thúc phân công và chuyển `CLOSED`. Lần tư vấn sau mở phiên mới. |

- **Khi Staff bị khóa hoặc thu hồi** · [update_staff_status](../../../backend/app/modules/staff/service.py) đã xử lý phiên đăng nhập, đơn và voucher. Viết hàm trong `support/` để kết thúc phân công còn mở, đặt lại `queued_at`, chuyển cuộc tư vấn đang hoạt động về `WAITING` và giữ lịch sử. Phối hợp đầu mối tích hợp nối hàm vào nhánh `SUSPENDED` và `REVOKED` trong cùng giao dịch. Chỉ phát sự kiện sau khi ghi thành công. Thử gọi lại, giữ nguyên phiên `CLOSED` và kiểm tra Staff cũ không nhận thêm tin. Nếu điểm gọi chưa được ghép, ghi rõ phần chờ và ca cần chạy lại.
- **Đồng bộ tin** bằng WebSocket hoặc cơ chế tương đương. Kiểm tra quyền cả khi kết nối lại và chuyển người. Phân trang theo ID tin, lấy phần còn thiếu. Cùng khóa và nội dung trả đúng tin cũ, cùng khóa khác nội dung trả xung đột. Không ghi nội dung tin vào nhật ký thao tác.
- **Giao diện** cho khách biết đang chờ, đang trao đổi với ai, mất kết nối hay đã kết thúc. Staff có hàng chờ, nhận việc, tin chưa đọc, lịch sử và đóng phiên. Admin có bộ lọc, giám sát, điều phối. Phối hợp với An trước khi gắn `/admin/support` hoặc đổi menu nội bộ.

## Kiểm thử và bàn giao

| Phạm vi | Cần chứng minh |
|---|---|
| Chat, AI, tư vấn | Kiểm thử P0 đổi khách và phản hồi muộn. Kiểm tra quyền chủ phiên bằng tài khoản kiểm thử, hai Staff cùng nhận, chuyển người, khóa Staff, gửi lại tin, nối lại mạng và đóng phiên. Thử Ollama chậm, DB lỗi và Admin bị thu hồi quyền. |
| Đi qua phần Bin đã làm | Đang có tin nháp → mở chuông → xem ví → **Dùng ngay** → mở sản phẩm → quay lại chat. Tin của cùng khách còn nguyên. Esc đóng đúng lớp đang mở, trả tiêu điểm về chuông. Số chưa đọc của hộp thư không thay đổi do đọc tin tư vấn. |
| Đi qua phần Dương đã làm | Mở thẻ gợi ý → chọn SKU → mở giỏ → checkout → chọn địa chỉ, voucher, COD hoặc Stripe → xác nhận giá mới khi có `409 PRICE_CHANGED`. Thử chạm cả khi AI đang trả lời. Giỏ, hộp thoại và các nút nhận đúng thao tác. Chat không làm tự gửi đơn hay chuyển trang. |
| Giao diện chat | Thử 320, 390, 500, 768 và 1440 px, bàn phím ảo, Esc, tin dài và mở thẻ đúng SKU. Không để nút chat che thao tác đăng ký, mua hoặc đặt hàng. Sửa màu chữ nút chat từng đo khoảng 3,56∶1 để đạt tối thiểu 4,5∶1. Tách CSS của chat khách, Staff và Admin. |

- Chạy `npm --prefix tests/e2e test -- --config=playwright.config.ts chat-session.spec.ts notifications.spec.ts` sau khi thêm ca P0. Đặt ca đi qua hai ứng dụng tại `tests/e2e/split/chat-support-02.spec.ts` mới, giả lập các API ở biên trình duyệt. Kiểm thử giao dịch và phân quyền riêng trong `backend/tests/integration/`. Với phần thuộc 03 chưa có trên `dev`, chứng minh URL, dữ liệu và trạng thái của widget rồi ghi ca cần thử lại khi ghép.
- Giữ kiểu TypeScript chặt, dùng client đã sinh. Khi bổ sung API, thống nhất hợp đồng, cập nhật tài liệu và ma trận quyền, chạy `make contracts` rồi `make contracts-check`. Không chỉnh tay mã sinh. Phối hợp với đầu mối tích hợp nếu cần sửa router chung, cấu hình hoặc schema.
- Dùng PostgreSQL cô lập, dữ liệu kiểm thử riêng và Ollama giả lập trong CI. Với dịch vụ dev đã được phép, ghi nhận kết quả thực tế của Cloud Run, thời gian và câu trả lời tiếng Việt. Không dùng tài khoản thật trong kiểm thử tự động. Không tự chạy migration, seed trên DB chung, thay đổi IAM hoặc triển khai.
- Chạy các ca liên quan, `make test-web-split` và `make check`. Báo cáo kết quả của P0, AI khách, tư vấn Staff, giám sát và trợ lý Admin. Ghi rõ phần giả lập, phần đã chạy thật, ca chưa kiểm chứng và liên kết PR. Đính kèm minh chứng đã che thông tin riêng vào PR.
