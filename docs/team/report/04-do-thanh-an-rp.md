# 04 · Đỗ Thành An — Khung Admin, đơn hàng và khách hàng

[Nhiệm vụ](../mission/04-do-thanh-an.md) · `feature/04-do-thanh-an-admin-orders-live` · nền `origin/dev` tại `37d97db`.

## Đã làm

- Giữ Backoffice theo ADR-0008. Phân nhóm sidebar Điều hành, Kinh doanh, Hàng hóa, Vận hành, Hệ thống; bổ sung Khách hàng, giữ menu đang có. Chặn tài khoản thiếu quyền, giữ URL hợp lệ khi quay lại đăng nhập, dọn query cache riêng khi phiên đổi hoặc hết. Menu mobile đóng/mở bằng bàn phím.
- Tách khung master–detail, phân trang, lọc theo API, trạng thái tải/lỗi và hộp thoại native có focus/Esc. Bộ lọc, trang và cuộn giữ trong bộ nhớ layout, không lưu nghiệp vụ hay thông tin tìm kiếm trong URL hoặc sessionStorage. API được gọi bằng client OpenAPI, cookie phiên nội bộ và mutationHeaders.
- Đơn hàng: tìm kiếm và lọc tám trạng thái trên server, phân trang bằng total, đường dẫn chi tiết trực tiếp. Hiện snapshot người nhận, ảnh/SKU/màu/cỡ, giá, voucher, phí giao, tổng, lịch sử, giao dịch, hoàn tiền và email phân trang. Phân công Staff ACTIVE có tìm và phân trang; xác nhận người cũ/mới/lý do, gửi đúng version, gỡ bằng null, chặn đơn kết thúc.
- Nối transitions, cancel, cod-confirmation, delivery-failures, return-inspection và reconcile theo contract. Giao xong khác thu COD; cần nhập đủ tổng, thời điểm thu tùy chọn theo giờ Việt Nam. Chờ hoàn chặn hoàn tất/thu; nhập từng SKU, hiện thiếu/hỏng/bán được và chốt qua backend. Stripe cần đối soát chặn giao; không tự xác nhận thu hoặc hoàn tiền. Nhận lỗi 409/mất mạng/5xx thì đọc lại thay vì thử ghi mù.
- Khách hàng: danh sách, tra cứu, lọc, phân trang, hồ sơ, lịch sử mua, liên kết hai chiều đúng đơn/khách. Khóa/mở khách có lý do, version và cảnh báo thu hồi phiên; không mở lại khách REVOKED. Giữ nguyên Storefront, cổng Staff, schema, contract và dependencies.
- Không dùng AdminStore hay fixtures trong runtime. Fixture chỉ nằm trong bộ test Playwright, tất cả request được chặn và giả lập trên loopback.

## Chạy và xem

- Theo [Local Setup](../../development/local-setup.md), dùng Backend với .env được nhóm cấp, TLS và schema đúng môi trường hiện tại. Không tự seed hoặc migration trên DB dev.
- Từ root: `npm --prefix frontend ci`, `npm --prefix frontend run dev:backoffice`. Mở `http://127.0.0.1:5180/login`, đăng nhập tài khoản nội bộ ADMIN.
- Mở `/admin/orders` và `/admin/customers`, tìm bản ghi có sẵn, xem chi tiết và thử tải lại. Chỉ thử thao tác thay đổi trạng thái, thu tiền, hoàn hàng, khóa khách trên dữ liệu kiểm thử cô lập.
- `node --experimental-strip-types --test frontend/tests/admin-orders-live.test.mjs`
- `npm --prefix tests/e2e ci`, `npm --prefix tests/e2e exec -- playwright install chromium`, sau đó `make test-web-split` hoặc `npm --prefix tests/e2e test -- --config=playwright.split.config.ts`.

## Kiểm tra

- Git diff check: đạt. ESLint, typecheck cả hai workspace: đạt. Build Backoffice: đạt (chạy lại sau chỉnh sửa cuối).
- Unit UI policy: 7/7 đạt (COD, hàng hoàn, Stripe, hủy, số lượng).
- Backend guard: 35/35 đạt trên `test_architecture_rules.py`, `test_api_contracts.py`, `test_api_permissions.py`, `test_serverless_contracts.py`, `test_env_config.py`, `test_ci_cd_configs.py`.
- E2E: `make test-web-split` lần chạy 4 workers ban đầu 11/15 (timeout khi tải, một lỗi trả focus); đã sửa focus, tăng timeout ca mới và kiểm tra lại toàn bộ cùng cấu hình với `--workers=1`: **15/15 đạt** (7 ca mới 04, 8 ca hồi quy), Chromium 158, API chặn/giả lập, gồm 320/390/768/1440 px. Không phải kiểm thử DB/provider thật.
- Chưa chạy test_transactions.py và ca nghiệp vụ ghi trên PostgreSQL cô lập; chưa kết nối DB dev, chưa xác nhận Stripe/Mailtrap thật hoặc kiểm tra mặt cảm ứng trên thiết bị thực. Minh chứng UI thật cần chụp đã che dữ liệu và đính kèm PR.

## Phối hợp tiếp

- Bin: API danh sách đơn hiện chỉ có q/status/page/page_size; cần bộ lọc tiền, ngày và người phụ trách. DTO chưa trả lịch sử phân công đầy đủ, tên tác nhân Admin khác hoặc mã biến động kho của hàng hoàn. Cần đối chiếu bằng chứng Stripe và Payment Function trước khi mở hoàn tiền.
- Dương: kiểm tra phiên khách bị thu hồi khi khóa, lịch sử mua và xung đột 409 với tài khoản thử nghiệm.
- Định: trạng thái email đang đọc theo mã đơn qua outbox; thử lại thư thật thuộc nhiệm vụ 06, không có nút retry tùy tiện trong 04.
- Rà soát 01–03: bố cục Admin và login nội bộ đã có; taxonomy vẫn là hai route, sản phẩm vẫn dạng bảng/form và JSON, các thao tác catalog hiện hữu gọi API nhưng chưa có đầy đủ UX 02–03. Kế thừa ở 05, không merge nguyên frontend/src cũ.
- 05: gộp catalog hai tab/redirect, cây danh mục, slug, logo và ảnh GCS; master–detail sản phẩm, hai nhánh tạo, thông số có kiểu, SKU giá/tồn; trang inventory ba tab, reservations, count-preview và movements, giữ Stocktakes hiện có.
- 06: tách Staff/Issues, quy trình mời và trạng thái, voucher chương trình/đợt nháp/đối tượng/phát hành, email outbox và audit riêng, dashboard/báo cáo đúng bộ lọc và CSV, phối hợp Mạnh về trợ lý/support; không triển khai chéo nhiệm vụ.

## Review PR #45 — P0: đồng bộ phiên và bảo vệ dữ liệu khi chuyển tab

- Sửa trên nền reviewer đối chiếu `7346951`. Backoffice phát tín hiệu đổi phiên bằng BroadcastChannel (fallback: sự kiện storage với mã ngẫu nhiên); không truyền token, thông tin tài khoản hoặc khách hàng. Khi tab bị ẩn/pagehide, giao diện riêng tư bị che ngay; khi hiện lại, focus, pageshow hoặc nhận tín hiệu, gọi trực tiếp GET /internal/me không dùng cache HTTP hay staleTime. Trong lúc kiểm tra, nội dung và native dialog bị ẩn, không tương tác được.
- Nếu mất phiên hoặc đổi danh tính/vai trò/trạng thái, hủy query cũ, xóa cache, tạo QueryClient và workspace mới để loại bỏ bản nháp, modal và kết quả đến muộn của phiên cũ. Điều hướng về đăng nhập hoặc không gian đúng quyền. Cùng Admin được xác nhận thì giữ workspace/bản nháp; nếu không thể xác minh (kể cả lỗi mạng), chọn an toàn: không giữ màn hình riêng tư và yêu cầu đăng nhập lại.
- Kiểm tra thực tế bản vá: ESLint, typecheck cả hai workspace, build Backoffice và unit policy 7/7 đều đạt. Chạy Playwright `admin-orders-live-04.spec.ts` và `web-apps.spec.ts` với Chromium headless: **15/15 đạt**, gồm 4 ca hai tab mới: logout 204 rồi quay lại trong 30 giây, đổi Admin thành Staff và pageshow, cùng Admin giữ nội dung nhập khi /me chậm, đăng nhập Staff mới trong khi phản hồi phiên cũ còn chậm. Các ca kiểm tra dữ liệu và dialog bị che trước khi /me trả về.
- Phạm vi: API mô phỏng trên hai tab cùng BrowserContext, có mô phỏng focus/pageshow (không phải BFCache thật), không kết nối PostgreSQL/FastAPI thật hoặc dịch vụ đám mây; chưa xác minh trình duyệt khác, tab trên thiết bị thực và thao tác ghi trên DB kiểm thử. Reviewer báo đã kiểm tra phân công, thu COD, nhận hàng hoàn trên FastAPI/PostgreSQL cô lập của bản tích hợp; kết quả đó không phải lần chạy của bản vá này.

## Review PR #45 — P2: phân biệt trạng thái đơn và thanh toán

- Dùng chung `features/admin/orders/OrderStatusBadges.tsx` ở danh sách và chi tiết; nhãn “Đơn hàng:” và “Thanh toán:” đi cùng badge tương ứng, phương thức COD/Stripe vẫn riêng. Không đổi enum, policy, điều hướng, bộ lọc, schema/contract hay backend. CSS riêng của component cho phép xuống dòng.
- Playwright: **2/2 ca P2 đạt**. Stripe: PENDING_PAYMENT/PENDING hiển thị hai giá trị “Chờ thanh toán” với tiêu đề rõ ràng; COD: COMPLETED/PENDING hiện “Hoàn thành” và “Chờ thanh toán” độc lập. Kiểm tra danh sách và chi tiết ở 1440, 390, 320 px, không tràn ngang, không có request ghi.
- Chạy lại ESLint, typecheck hai workspace, build Backoffice và unit policy (7/7): đạt. Chạy toàn bộ `playwright.split.config.ts --workers=3` trên bản có P0 + P2: **151/151 đạt** (Chromium headless, API giả lập; gồm 4 ca P0 và 2 ca P2).
- Minh chứng: 8 ảnh PNG tạo từ hai ca P2, tên theo phương thức, chiều rộng 1440/390 và list/detail; dữ liệu toàn bộ là fixture (tên, số điện thoại, email .invalid, mã đơn giả), không chứa dữ liệu thật. Ảnh được xuất vào Playwright test-results và sẽ đính kèm PR, không commit ảnh vào repository. Chưa kiểm tra trực tiếp trên dữ liệu deploy, thiết bị di động thật hay trình duyệt khác.

### Kiểm thử giao diện thực tế sau Change Request

- Đã chạy Backoffice với Backend và database của dự án.
- Kiểm tra nhãn trạng thái đơn hàng và thanh toán trên
  danh sách và chi tiết đơn hàng ở Desktop và Mobile.
- Stripe: đơn chờ thanh toán, thanh toán thất bại;
  hai trạng thái hiển thị độc lập.
- COD: đơn hoàn thành, thanh toán chờ xử lý;
  hai trạng thái hiển thị độc lập.
- Không ghi nhận lỗi chồng lấn hoặc mất nội dung nhãn
  trên các ảnh kiểm thử Mobile.
- Trường hợp Stripe có cả hai trạng thái chờ thanh toán
  đã được kiểm tra bằng Playwright với dữ liệu giả lập.
- Minh chứng giao diện thực tế được đính kèm PR #45.

## Kiểm tra tích hợp sau review #45

- Backoffice chỉ chuyển sang đăng nhập sau khi máy chủ xác nhận đăng xuất. Khi mất mạng hoặc máy chủ lỗi, các tab ẩn dữ liệu và cho thử lại. Chỉ lưu cờ chờ xác nhận trên trình duyệt. Lần thử lại đọc phiên trước khi gửi lệnh để tránh đóng nhầm phiên đã đổi tài khoản.
- Nếu kiểm tra phiên tạm thời thất bại, giữ bản nháp trong bộ nhớ và khóa thao tác. Chỉ mở lại nội dung khi xác nhận đúng người và quyền. Khi hết phiên, bị khóa hoặc đổi người, hủy dữ liệu cũ. Quy tắc này thay cho cách xử lý lỗi mạng ở phần P0 phía trên.
- Lint, typecheck, build Backoffice, 7 kiểm thử quy tắc đơn và 20 kiểm thử Chromium thuộc `admin-orders-live-04`, `web-apps` đều đạt. Đã thử hai tab với FastAPI và PostgreSQL 17 cô lập, cả BroadcastChannel lẫn dự phòng bằng storage. Giả lập lỗi 503 khi đang nhập lý do khóa khách, ngắt mạng trình duyệt khi đăng xuất, nối lại và thử lại. Bản nháp phục hồi đúng người, dữ liệu tiếp tục ẩn khi đăng xuất lỗi, đăng xuất thành công trả 204 và đọc phiên trả 401. Không thay đổi schema hoặc hợp đồng API.
