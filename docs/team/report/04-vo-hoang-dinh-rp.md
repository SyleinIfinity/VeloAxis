# 04 · Võ Hoàng Định — API Khuyến mãi và Ví voucher

[Nhiệm vụ](../mission/04-vo-hoang-dinh.md) · [PR #27 vào dev](https://github.com/SyleinIfinity/VeloAxis/pull/27) · Nhánh `feature/04-vo-hoang-dinh-promotions-vouchers`, tạo từ `9224e9f`, đã đồng bộ `origin/dev` tại **`a21daa7`** (PR #26 Catalog của Dũng).

## Đã làm

- Thêm module `backend/app/modules/vouchers/` với **21 API operation**: models bám 0007, DTO, repository, service và router. Danh sách endpoint, payload và quy ước tích hợp ở [hướng dẫn voucher](../../development/voucher-integration.md#api-và-định-danh) và OpenAPI generated.
- Public: danh sách/chi tiết đợt PUBLIC đang mở; scope/SKU active; không trả TARGETED/người nhận. Customer: claim 201/200 idempotent, khóa release chống vượt quota, ví theo chủ phiên/trạng thái và validate theo list_price thật. Tính FIXED/PERCENT nguyên VND trên tiền hàng đúng phạm vi; kiểm tra trần/ngưỡng, không giảm ship, không nhận giá client.
- Admin: chương trình, archive, cập nhật từng phần/version; nháp và phân công đợt; preview khách hoàn tất COD đã thu đủ; publish có khóa chống lặp lưu bền và snapshot bất biến; resume/end. TARGETED ghi recipient + ví + outbox VOUCHER_GRANTED cùng transaction, dedup; chỉ queue MOCK, chưa gửi thư.
- Operations: Admin hoặc STAFF được giao; lọc cả danh sách/count/detail, che email Staff; pause có version/reason. Tạm dừng cấp mới vẫn cho dùng lượt đã nhận còn hạn.
- Public service `hold_voucher_for_order`, `mark_voucher_used`, `release_voucher_redemption`: khóa dòng, caller sở hữu transaction, không gọi provider/commit; chống giữ trùng/chốt lại/hoàn USED. Ghép hoàn HELD vào luồng hủy đơn khách hiện có sau kiểm tra thanh toán/tồn an toàn.
- Theo xác nhận của người giao việc, thêm migration **0008** cho STAFF, bảo toàn Admin/auth cũ; cập nhật UserMe/OpenAPI/TypeScript client. Không thêm API tự nâng quyền. Cập nhật snapshot DB trống, hướng dẫn migration; chưa chạy trên shared/dev/demo.
- Frontend `/promotions`, alias `/khuyen-mai`, menu Khuyến mãi và `/account/vouchers`: hero, lọc ưu đãi, thẻ giá trị/trần/ngưỡng/phạm vi/lượt/hạn giờ VN; modal điều kiện; claim, quay lại đúng đợt sau login; bốn trạng thái ví và nhãn tặng riêng/link đơn. Loading/empty/error/retry, 409 refresh; không fallback fixture. Tách key theo user và xóa cache khi đổi tài khoản/logout.
- Fixture PostgreSQL/E2E riêng, cập nhật fixture tài khoản cũ để phù hợp các cột bắt buộc 0007; không đổi dữ liệu người dùng hay schema shared. Chưa có kế hoạch tạm hoặc ảnh được lưu trong repo.
- Đồng bộ dev và xử lý 8 file conflict: giữ router Catalog/media/voucher; giữ mã lỗi riêng Catalog cùng mã lỗi voucher; giữ fixture/list_price và Admin test của Dũng; menu Khuyến mãi đi `/promotions` và nhận trạng thái active từ các URL Catalog; giữ testIgnore cho cả Catalog và voucher; sinh lại toàn bộ OpenAPI/TypeScript. Giữ adapter fixture cho các suite preview từ dev; bộ E2E voucher cuối dùng `VITE_CATALOG_MODE=api`.
- Hoàn thiện điểm ghép Catalog qua public service voucher: lọc release_id/has_voucher trên cùng SKU với giá/màu/cỡ/tồn, giữ đúng count/phân trang; PUBLIC loại đợt không nhận được. Link từ ví TARGETED, PUBLIC đã hết lượt cấp hoặc PAUSED chỉ trả sản phẩm cho đúng chủ phiên có lượt AVAILABLE còn hạn; không đưa voucher riêng vào tìm kiếm chung, cache private/no-store. E2E cuối dùng Catalog API thật cùng fixture PostgreSQL tổng hợp, không dùng adapter Catalog fixture.
- Bổ sung audit cho thay đổi chương trình, nháp, phân công và pause/resume/end; che email Staff cả phản hồi pause. Thêm CI `voucher-task04` và artifact ảnh `voucher-task04-evidence` ngoài repo, lưu 14 ngày.
- Đã xử lý cả ba mục trong [review yêu cầu chỉnh sửa của leader](https://github.com/SyleinIfinity/VeloAxis/pull/27#pullrequestreview-6519762607): optional session dùng cấu hình cookie chung, chỉ fallback guest với lỗi xác thực 401/403; Admin/Staff không thấy menu Ví và không gọi API ví khi mở URL trực tiếp; publish đọc `record.get("key")` cho audit cũ thiếu khóa. Lỗi hạ tầng như 503 vẫn được giữ nguyên; API ví và mutation tiếp tục bắt buộc phiên hợp lệ.

Đối chiếu phạm vi giao:

| Nhóm tiêu chí Task 04 | Phần đã triển khai |
|---|---|
| 1.1 Public/Customer | Danh sách/chi tiết, thu thập có khóa, ví, validate authoritative |
| 1.2 Admin/Operations | Chương trình, nháp, version/snapshot, audience-preview, publish idempotent/outbox, assignment, pause/resume/end và phân quyền Staff |
| 1.3 Checkout service | Hold/use/release có transaction/lock, API contract và hook hủy an toàn |
| 2 Giao diện | Promotions/alias, hero/lọc/thẻ/modal/login focus, bốn trạng thái ví, link sản phẩm/đơn |
| 3 API thật | Generated client, trạng thái tải/rỗng/lỗi/thử lại/409, không fallback fixture; nối Catalog thật |
| Nghiệm thu/bàn giao | Test backend/E2E, kiểm tra migration/contracts/lint/build, ảnh ba viewport ngoài repo, báo cáo và hợp đồng bàn giao |

Các mục dưới **Phối hợp tiếp** là phần tích hợp của các chủ module khác hoặc môi trường shared; không đồng nghĩa đã hoàn tất thanh toán/gửi mail thật của toàn hệ thống.

## Chạy và xem

- Database trống dùng `Createdb.sql` 0008 hoặc lịch sử Alembic; DB 0007 có dữ liệu cần review/backup và quyền migrator trước khi upgrade. Theo [migration và tương thích](../../development/voucher-integration.md#vai-trò-và-migration); không tự chạy snapshot lên DB có dữ liệu.
- Chạy API/frontend bằng lệnh có sẵn trong Makefile, truy cập `/promotions`, `/khuyen-mai`, `/account/vouchers`; Admin kiểm tra API qua `/docs`. Chưa có đợt PUBLIC active thì hiển thị empty; không tự seed vào app thật.
- E2E voucher: tạo DB riêng tên `veloaxis_vouchers04_e2e_test` trên loopback, đặt `VOUCHERS_E2E_DATABASE_URL` cho DB đó; tại `tests/e2e` chạy `npx playwright test --config playwright.vouchers.config.ts --reporter=line`. Config tự prepare fixture giả, chạy API 8012/frontend 5175 và dừng sau test. Chỉ script test được khởi tạo/truncate DB đúng tên đã khóa; app startup không tạo bảng.
- Hai tài khoản fixture được tạo trong script test: `voucher-e2e`, `voucher-other`; thông tin đăng nhập chỉ dành cho database test cô lập. Không seed lên shared/demo.
- Ảnh ngoài repo: thư mục `vouchers04/` và lượt cuối `vouchers04-final/` dưới `C:/Users/DELL/.codex/visualizations/2026/12/20/01a292c8-9ae8-7c40-8553-6430b8759ca7/`, gồm `before-promotions-{390,768,1440}.png`, `promotions-{390,768,1440}.png`, `wallet-{390,768,1440}.png`. Before là đối chiếu route Catalog legacy `/products?sale_only=true`, after là trang voucher mới; không phải ảnh checkout trước/sau. CI tạo lại ảnh trong artifact `voucher-task04-evidence`, liên kết từ PR; không commit ảnh vào repo.

## Kiểm tra

Chạy trên Windows với Python/Node theo lockfile và PostgreSQL 17 trong container local; database kiểm thử `veloaxis_vouchers04_test`, migration test riêng và E2E test riêng. Không dùng credentials shared/dev/demo. Windows chưa có make nên thực thi lệnh tương đương từ Makefile.

| Kiểm tra | Kết quả thực tế |
|---|---|
| `uv run --locked ruff check app alembic scripts tests` | Pass |
| `uv run --locked ruff format --check app alembic scripts tests` | Pass |
| `TEST_DATABASE_URL=<DB cô lập> uv run --locked pytest -q --tb=short` | **127 passed** sau xử lý review, gồm cookie không hợp lệ/hết hạn/thu hồi/tài khoản khóa, guard auth bắt buộc, custom cookie, không che lỗi 503 và audit thiếu key; không skip integration |
| OpenAPI export + `npm run generate:api` | Pass; sinh lại hai lần ổn định, không sửa generated thủ công |
| `npm run lint`, `npm run typecheck`, `npm run build` (frontend) | Pass |
| Alembic DB trống → head | Pass; duy nhất head 0008 |
| Integration 0008 → 0007 → 0008 với Admin cũ | Pass; giữ Admin, khách mặc định CUSTOMER; downgrade có STAFF bị chặn và rollback |
| Playwright voucher real API/PostgreSQL | **6 passed**, gồm viewports 390/768/1440, focus/modal/thu thập/ví, 409/503/empty/retry, link sản phẩm PUBLIC/TARGETED; hai ca UI mô phỏng vai trò ADMIN/STAFF xác nhận ẩn menu, thông báo quyền khi mở trực tiếp và không gọi API ví (kể cả reload) |
| Hồi quy giao diện Catalog/Checkout | **79 passed** qua `playwright.catalog.config.ts --workers=1`; gồm Catalog, chi tiết SKU, Checkout, account/orders và preview auth |
| Trạng thái Admin/Operations sau hết hạn | Pass, đã nằm trong 127 test: bộ lọc ENDED/ACTIVE khớp trạng thái theo thời gian; không cần worker mới phản ánh hết hạn |
| E2E Catalog/tài khoản sau đồng bộ dev | **5 passed** trên DB mới cô lập: địa chỉ/profile/yêu thích/hủy/theo dõi, ownership, OTP đăng ký/đổi mật khẩu/reset và vòng đời Admin công khai/ẩn sản phẩm ở 390/768/1440 px. Chạy `playwright.account-live.config.ts` từ dev. |
| Kiểm tra conflict và hợp đồng | `git ls-files -u` rỗng, không còn marker conflict; `git diff --check` pass. OpenAPI/TS giữ cả Catalog và 21 operation voucher, sinh lại ổn định. |

Coverage nghiệp vụ BP-05/BP-16/BP-09/BP-10: claim mới/lặp/hết lượt/pause/end/expiry; hai khách tranh suất cuối và một khách gửi trùng; FIXED/PERCENT, floor/cap/min/scope ALL/CATEGORY/PRODUCT/VARIANT, giá client bị từ chối; scope hidden không lộ public; private TARGETED và rollback grant lỗi; version/snapshot/idempotency; ví hết hạn tại thời điểm đọc; 401/403/404, CSRF, Staff assignment/masked email; giữ/chốt/hoàn, rollback không tự commit, hai đơn tranh một voucher, hoàn khi hủy an toàn, chốt HELD theo snapshot sau hết hạn và hoàn quá hạn về EXPIRED.

Lượt E2E tài khoản trước đồng bộ từng đạt 1 pass/1 fail trên DB account cũ vì users.name còn NOT NULL. Lượt mới dùng PostgreSQL 17 riêng tại loopback:25434, DB `veloaxis_account03_e2e_test` khởi tạo snapshot 0008 và đạt 5/5. Chưa sửa cấu trúc DB cũ/shared; vấn đề drift dữ liệu cũ vẫn cần người phụ trách migration đối chiếu.

CI chạy khi PR được tạo/cập nhật; trạng thái xem tại Checks của PR, không suy từ kết quả local. Không tuyên bố đã test gửi mail thật, scheduler hay thanh toán end-to-end có voucher. Bản lưu Git stash `task04-before-dev-a21daa7` giữ trạng thái Task 04 trước đồng bộ để đối chiếu; code đã khôi phục đầy đủ, không còn file unmerged. Lượt chạy nhiều bộ kiểm tra đồng thời từng thiếu tài nguyên và timeout, đã dừng để kiểm tra lại lần lượt; không tính lượt dừng thành pass.

## Phối hợp tiếp

- **Dũng · Catalog 04:** điểm ghép public service voucher vào release_id/has_voucher đã hoàn thiện trên nền PR #26, gồm SKU release IDs, đúng phạm vi/giá/count và quyền xem ưu đãi riêng. Review/giữ hợp đồng khi tiếp tục chỉnh Catalog; không còn nhánh chủ động trả rỗng chờ tích hợp.
- **Dương · Checkout/Orders:** dùng generated validate và ba public service trong cùng transaction tạo/chốt/hủy đơn; lưu voucher_snapshot/discount_amount, giữ quy tắc xác minh thanh toán. UI/DTO đơn cũ còn cần hiển thị giảm và lấy shipping_fee snapshot thật. Hook hủy an toàn đã ghép, chưa tự ghép luồng thanh toán thuộc nhiệm vụ Dương.
- **Bin/người phụ trách Mail:** bổ sung contract/template/worker VOUCHER_GRANTED và retry an toàn, recheck trước gửi; hiện outbox MOCK không đồng nghĩa mail đã gửi. Scheduler/audience đúng giờ hẹn chưa tích hợp; đợt SCHEDULED được xác định mở theo giờ tại đọc/claim, ví TARGETED chưa dùng trước starts_at.
- **Khánh/leader:** review/apply 0008 và thống nhất quy trình cấp STAFF trên shared; đối chiếu users.name nullable của auth mới với DB cũ trước migrate/deploy. Không sửa migration lịch sử hoặc tự sửa schema shared để làm test xanh.
- Audience hiện loại Stripe mock/test, chỉ lấy completed COD có payment thu đủ; chưa có nguồn sự kiện completed_at/thu COD chuẩn để nghiệm thu báo cáo khách thật. Chi tiết giới hạn và hợp đồng bàn giao ở [voucher-integration.md](../../development/voucher-integration.md#phụ-thuộc-cần-ghép-tiếp).
