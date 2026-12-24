# 03 · Võ Hoàng Định — Sổ địa chỉ, đơn hàng và sản phẩm yêu thích

[Nhiệm vụ 03](../mission/03-vo-hoang-dinh.md) · [PR #18 vào dev](https://github.com/SyleinIfinity/VeloAxis/pull/18) · Nhánh `feature/03-vo-hoang-dinh-account-modules`, tạo từ nhánh Dũng tại `609c931`. Commit triển khai Task 03: `f5c3ce7`; bộ SQL tham chiếu: `93d92b6`. Phần auth/profile của Dũng chưa vào dev tại thời điểm mở PR, nên diff vào dev bao gồm cả commit nền này; giữ nguyên tác giả và lịch sử, không coi đó là phần Định viết lại.

## Đã làm

Đã đối chiếu [Huỳnh Minh Dũng · 03](03-huynh-minh-dung-rp.md), [Võ Hoàng Định · 02](02-vo-hoang-dinh-rp.md), [Nguyễn Lương Bin · 01](01-nguyen-luong-bin-rp.md), [Trần Nguyễn Thanh Dương · 01](01-tran-nguyen-thanh-duong-rp.md), API Design, FR-A04/FR-O02/FR-O04, BR-A05/BR-O07/BR-INV05–07 và ảnh mẫu `12/13/14/17/18`.

| Tiêu chí Task 03 | Kết quả trong phạm vi local |
|---|---|
| API địa chỉ và mặc định | CRUD theo owner, kiểm tra mã tỉnh/phường, địa chỉ đầu tự mặc định; khóa user và partial unique index chống nhiều mặc định; xóa mặc định chuyển sang địa chỉ mới nhất còn lại. |
| Danh mục hành chính | `/locations` đọc `PROVINCES_API_URL`, timeout/cache theo env example, giữ mã chuỗi 2/5 chữ số có 0 đầu; lỗi/dữ liệu cũ hoặc trống trả 503. Fetch trước DB dependency trên thao tác thêm/sửa. |
| Giao diện địa chỉ/hồ sơ | Empty, dialog thêm/sửa/xóa, đổi mặc định; selector tìm không dấu, đổi tỉnh xóa phường; `GET /me.default_address` và hồ sơ cập nhật sau thay đổi/login. Giữ form và logic auth của Dũng. |
| Đọc đơn hàng | API theo owner, mới nhất trước; status/search không dấu/page; snapshot dòng hàng, recipient, payment và history. Trang danh sách/chi tiết/tracking gọi API thật. |
| Điều hướng và mua lại | Giữ status/q/page qua danh sách → chi tiết → tracking và quay lại; chuẩn hóa page sai; ID sai hiển thị không tìm thấy; mua lại một/nhiều SKU mở đúng biến thể và đọc giá/tồn catalog hiện tại. |
| Hủy an toàn | Khóa order → payment → reservations; pending hoặc COD confirmed khi hợp lệ; gửi lặp/đồng thời chỉ thêm một history, release held một lần, không cộng on-hand. Sold/đã giao/đã thu hoặc attempt chưa rõ trả 409. Eligibility khớp cả reservation sold; failed còn session hoặc pending thiếu session hiển thị cần đối soát, không cho thanh toán lại. |
| Yêu thích | GET giá/ảnh hiện hành và tồn boolean (on-hand trừ held), lưu/bỏ idempotent theo owner/SKU; trang danh sách, liên kết variant_id, nút lưu/bỏ trên chi tiết; bỏ một SKU giữ các SKU khác. |
| Kiểm thử và bàn giao | Đã chuyển `account-orders.spec.ts` khỏi auth/storage local cũ, tách API fixture dùng chung, cập nhật ca SKU qua login; thêm test trình duyệt thật với session/PostgreSQL cô lập và job CI riêng cho Task 03. |

Mutation mới dùng session + `X-Requested-With: VeloAxis`, kiểm tra Origin; private query có key theo user/AbortSignal và dùng cơ chế clear cache logout của Dũng. Backend theo schema `Createdb.sql`, không thêm schema/migration/dependency. Đã export OpenAPI/TypeScript client; contract và ánh xạ state ghi tại [API Design](../../architecture/api-design.md).

File chính: `backend/app/modules/users/account_*`, `backend/app/modules/orders/`, `backend/app/integrations/locations.py`, `frontend/src/features/account/`, các trang account, `features/orders/api/accountApi.ts` và hai cấu hình Playwright account.

## Chạy và xem

- App local đang chạy tại `http://127.0.0.1:5173`, API `http://127.0.0.1:8000`. DB review riêng `veloaxis_account03_review` trong container `veloaxis-account03-test`, bind `127.0.0.1:25433`. Dữ liệu gồm 10 sản phẩm/14 SKU khớp fixture frontend, 10 đơn nhiều trạng thái và hai tài khoản kiểm tra; thay đổi người dùng trong DB review được giữ lại khi chạy test. Đây là dữ liệu mẫu, không có Stripe thật.
- Khởi động thông thường: cấu hình `DATABASE_URL` local, nạp [Createdb.sql](../../../infrastructure/postgres/Createdb.sql) một lần trên DB trống; `cd backend; uv run --locked uvicorn app.main:app --host 127.0.0.1`, rồi từ root `npm --prefix frontend run dev`. Không sửa env cá nhân hoặc seed shared DB trong nhiệm vụ này.
- Backend tests: `TEST_DATABASE_URL` phải là PostgreSQL cô lập; fixture tài khoản chỉ chấp nhận loopback và tên DB kết thúc `_test`. Chạy `cd backend; uv run --locked pytest`.
- UI mock API: `npm --prefix tests/e2e test -- --config=playwright.account.config.ts`. Bao gồm account, catalog/detail và auth/profile của Dũng. Đặt `E2E_SCREENSHOTS_DIR` ngoài repo để chụp 10 ảnh 390/1440px; `E2E_OUTPUT_DIR` chỉ nơi lưu kết quả.
- E2E thật: tạo DB local riêng có tên **`veloaxis_account03_e2e_test`**, đặt `ACCOUNT_E2E_DATABASE_URL` tới DB đó, chạy `npm --prefix tests/e2e test -- --config=playwright.account-live.config.ts`. Config chạy script chuẩn bị fixture riêng rồi API cổng 8011/Vite 5174. Script từ chối host hoặc tên DB khác trước khi khởi tạo/dọn fixture; production app không tự tạo bảng. Các cổng này không ảnh hưởng app người dùng đang kiểm tra ở 8000/5173.

## Kiểm tra

| Kiểm tra thực tế | Kết quả |
|---|---|
| Backend toàn bộ pytest, schema root `Createdb.sql`, PostgreSQL 17 cô lập | **43/43 passed**, không skip. |
| Cùng bộ pytest với SQL người dùng gửi tại `infrastructure/postgres/imports/user-provided/Createdb.sql` trong DB riêng `veloaxis_account03_bundle_test` | **43/43 passed**, không skip; phần account/orders dùng được với cả hai baseline, không tự thay schema media. |
| Playwright account + order + catalog/detail + auth/profile | **50/50 passed**; mock HTTP theo generated DTO, không coi là provider thật. |
| Hồi quy đầy đủ sau sửa CI | **89/89 passed** trên server local sẵn có, gồm toàn bộ 29 ca checkout, 9 ca repository và bootstrap; không bỏ qua ca checkout. Dùng cấu hình xác minh tạm tương đương bộ thường (kèm preview), đã xóa trước commit. |
| Playwright dùng API/session/PostgreSQL thật trên cổng riêng | **1/1 passed**; login → thêm hai địa chỉ → đổi mặc định/hồ sơ → lưu yêu thích/reload → hủy đơn/reload → tracking → logout/đổi tài khoản → empty và 404 chặn truy cập chéo. Không mock HTTP account; chỉ cố định danh mục tỉnh/phường qua dependency test. |
| Lint/format/typecheck/build | Ruff backend 52 file và functions 9 file, ESLint, TypeScript và Vite build đạt. |
| Contracts | Export OpenAPI + sinh TypeScript đạt; kiểm tra sinh lại không drift. |
| Giao diện | 5 màn account ở 390/1440px không tràn ngang, ảnh tải được, không JavaScript page error; 10 ảnh ngoài repo. Catalog/auth kiểm tra thêm 320/768px trong bộ hồi quy. |
| Workflow | YAML backend/frontend CI parse được; thêm job `account-task03` chạy suite UI và E2E thật trên PostgreSQL service riêng. GitHub Actions đã được kích hoạt trên PR #18, theo dõi trạng thái tại PR; không suy CI đạt từ test local. Giữ job kiểm tra cũ, không bỏ qua checkout để báo CI xanh. |

43 ca backend gồm ownership/CSRF, CRUD/default và 4 request đồng thời, 16 tổ hợp hủy, hủy đồng thời, paid_at mâu thuẫn attempt đóng, giữ snapshot khi profile/catalog thay đổi, favorites idempotency/giá/tồn, location cache/lỗi provider và guard chống seed nhầm DB. Provider test không dùng credentials dev/demo. Đã smoke upstream công khai: 34 tỉnh/thành, 3.321 phường/xã, mã tỉnh đầu `01`; không phụ thuộc mạng trong CI.

Máy Windows không có `make`; đã chạy đúng các lệnh tương đương `contracts` và `check` trong Makefile, không báo đã chạy make. Khi rà CI PR #18, tái hiện ca checkout bị kẹt ở login do còn dùng phiên/mock UI cũ. Đã thêm `fixtures/checkoutAuth.ts` mô phỏng đúng API auth/UserMe và redirect OAuth hiện tại; cập nhật nhãn và trạng thái email do server xác nhận, không phục hồi nút tạo mã mẫu trong production. Giữ đủ 29 ca checkout và kiểm tra giá/tồn/idempotency/payment result/ownership, không skip hoặc hạ assertion để báo xanh. Typecheck strict riêng fixture/spec cập nhật đạt. Chưa nghiệm thu Stripe/GCS/OAuth/email provider thật hoặc deploy; các biên provider của checkout E2E vẫn được mock.

## Phối hợp tiếp

| Đầu mối | Phần đã bàn giao / phần còn phụ thuộc |
|---|---|
| **Dương — nhiệm vụ 02, checkout UI** | Dùng `features/account/LocationSelector.tsx` (`LocationValue` controlled với province_code/ward_code string), `features/account/api.ts` (`listLocations`, `listAddresses`, `saveAddress`, `mutationHeaders`), `UserMe.default_address`. Checkout hiện vẫn dùng `createLocalOrderRepository`; cần nối về cùng nguồn đơn API và trang kết quả. Đơn tạo trong checkout mẫu chưa xuất hiện trong `/account/orders` API. |
| **Người phụ trách backend/payment — leader xác nhận đầu mối** | Cần quote/create-order, `/orders/{id}/checkout`, provider inspect/expire và đối soát. UI account giữ thao tác thanh toán tiếp; endpoint chưa có thì báo chờ kết nối, response/URL không hợp lệ được chặn. Khi producer sẵn sàng, chuyển adapter checkout tạm sang generated client. Không coi việc giữ nút là thanh toán thật đã xong. |
| **Backend/payment — contract khóa** | Tạo attempt phải khóa order trước; gọi provider ngoài transaction, khóa lại order/payment/reservations khi xác minh kết quả. Task 03 giữ hàng và trả 409 cho attempt mơ hồ; worker/202 tự đối soát chưa có. Không tạo attempt mới hoặc giải phóng theo deadline/redirect. |
| **Dương/người phụ trách E2E checkout** | `account-orders.spec.ts`, ca product-detail qua login và toàn bộ `checkout.spec.ts` đã cập nhật theo auth API hiện tại; đủ 89 ca thường đạt local. Fixture checkout chỉ mock auth/OAuth/email verification; quote/tạo đơn/idempotency/payment result vẫn thực thi repository local. Khi nối checkout API thật, đổi biên repository và bổ sung E2E toàn luồng; không coi các mock provider là nghiệm thu thanh toán thật. Job frontend gốc vẫn giữ nguyên và được chạy lại trên commit sửa CI. |
| **Leader/DB/media/catalog** | Account core đã kiểm thử với cả bộ SQL repo và bộ được gửi; hai bộ cùng nhãn 0006 nhưng khác metadata ảnh, cần thống nhất baseline/migration trước deploy media. `orders` chưa có email snapshot nên API trả chuỗi rỗng, UI ẩn dòng đó; không lấy email hồ sơ hiện tại thay lịch sử. Ảnh dùng đường dẫn hiện có; SKU chỉ có asset_id cần dịch vụ media cấp URL, chưa test GCS. Catalog frontend vẫn fixture; API yêu thích cần SKU thật tương ứng trong DB (review local đã seed đủ). |
| **Dũng — auth/profile** | Giữ `get_current_user`, session, `UserMe`, AccountLayout và form hồ sơ. Phía Định chỉ nối default_address và đọc lại cache `/me` trên trang hồ sơ; không làm lại đăng nhập/đăng ký. |

Phần Task 03 tự triển khai đã có kiểm thử local theo các tiêu chí trên; các điểm tích hợp trong bảng vẫn phải xác nhận khi nghiệm thu toàn luồng. Đã commit/push và mở PR #18 vào dev theo yêu cầu; chờ leader review API/schema/CI, chưa merge/deploy hoặc nhắn bên ngoài cho Dương. 10 ảnh desktop/mobile đã chụp ngoài repo nhưng chưa gắn trực tiếp vào PR vì công cụ điều khiển trình duyệt không hỗ trợ Cốc Cốc trên Windows; PR có ghi rõ mục ảnh còn chờ bổ sung. Không còn file kế hoạch tạm trong các thay đổi của nhiệm vụ.
