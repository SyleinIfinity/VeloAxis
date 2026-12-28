# 05 · Võ Hoàng Định — Voucher, email và thông báo cá nhân

[Nhiệm vụ](../mission/05-vo-hoang-dinh.md) · [PR #29](https://github.com/SyleinIfinity/VeloAxis/pull/29) · Nhánh `feature/05-vo-hoang-dinh-vouchers-notifications`.

## Đã làm

Đã sửa theo [request changes của SyleinIfinity](https://github.com/SyleinIfinity/VeloAxis/pull/29#pullrequestreview-6527985682):

- Mã đơn trong email dùng `format_order_code()` giống Storefront (`VA-000128`); `related_code` tra đúng mã chuẩn, không ghép `DH-128`. Test lấy chính mã trong command để tìm lại các email của đơn.
- Giữ riêng kết quả `RETRYABLE` khớp outbox ID (SendMail v1 ánh xạ từ HTTP 429 của provider), ghi attempt `RETRYABLE/PROVIDER_RATE_LIMITED`, không nhầm thành UNKNOWN. Giữ nguyên schema: outbox FAILED_PERMANENT chờ thao tác thủ công; next_attempt_at +1 phút, retry sớm trả MAIL_RETRY_NOT_DUE. Sau hạn kiểm tra lại nguồn/quyền, chống hai retry đồng thời bằng khóa và audit. Không tự retry UNKNOWN/ACCEPTED hoặc tự xếp lại thư rate-limited.
- Worker khóa và làm mới release từ DB; chuyển SCHEDULED sang ACTIVE/ENDED tăng version đúng một lần cùng giao dịch. Gọi lặp không tăng; Admin dùng version cũ nhận VERSION_CONFLICT cho cả hai trạng thái.
- Bổ sung hướng dẫn phối hợp Backend/Storefront và rollback cặp phiên bản trong [voucher integration](../../development/voucher-integration.md). Các kết quả Cloud SQL và local được tách riêng bên dưới.

- Đồng bộ nền `dev` tại `03ac8b9` (ERD v7 và hai SPA). Đối chiếu lại qua GitHub connector: `dev` và commit nền identical, 0 commit chênh; blob Task 05 trên GitHub khớp local. Lần fetch CLI cuối bị lỗi kết nối cổng 443, đã dùng connector để xác nhận lại nội dung/nền hiện hành.
- Sửa ba P0: TARGETED tương lai chỉ lưu SELECTED; worker đến giờ mới kiểm tra lại đợt/tài khoản/email/audience/quota và cấp ví + outbox + inbox trong cùng transaction. Kết thúc sớm chuyển hiệu lực AVAILABLE thành EXPIRED trên ví/filter/validate; HELD/USED giữ quyền lợi và snapshot đơn. End hủy mail PENDING; worker kiểm tra lại dữ liệu mới ngay trước HTTP.
- Gom validate và evaluate Checkout về cùng quy tắc; giá, SKU/product/category active lấy qua public Catalog service, bỏ giá/metadata caller gửi. Pause chỉ chặn cấp mới. Các helper giữ/dùng/hoàn vẫn dùng Session của Orders, không tự commit hay gọi provider.
- Xử lý từng người nhận, không từ chối cả batch do tài khoản lỗi/trùng/không tồn tại/vượt quota. Kết quả lỗi ID không tồn tại và dòng trùng lưu trong audit publish, không chèn FK giả. Recipient API phân trang đầy đủ, email che bớt; chi tiết đợt trả 20 dòng đầu + tổng/selected/skipped.
- API outbox/attempt cho Admin có lọc sự kiện, ID/mã liên quan, trạng thái, thời gian có múi giờ và phân trang; chỉ trả metadata. Transport giữ được accepted/provider ID, thất bại xác nhận và UNKNOWN. Retry thất bại xác nhận có audit/khóa đồng thời; UNKNOWN/ACCEPTED không gửi lại; voucher retry chỉ Admin/Staff ACTIVE được giao, giữ nguyên voucher/email/quota.
- Public notification service cho sự kiện giao thất bại/thu COD và tra lịch sử gửi theo đơn. Dùng template SendMail v1 hiện có, bỏ ghi chú nội bộ khỏi thư. Bin phải ghi nguồn sự kiện đã xác minh và gọi helper trong transaction đơn; chưa sửa Orders hay tự suy thu COD thành công.
- Thêm hai API inbox riêng chủ sở hữu và đánh dấu đọc một lần. Email accepted/retry không thay read_at. Được người dùng cho phép migration tối thiểu `0012_customer_notifications` sau `0011_erd_v7`; cập nhật ERD D05, Createdb và kiểm thử schema (43 bảng/473 cột/84 FK, giữ 7 partial unique). Không backfill mail cũ, không thay xác thực/đăng nhập/đăng ký.
- Ví chuyển response sang `{items,total,page,page_size,counts}`, lọc owner/status trước phân trang, thứ tự ổn định. Cập nhật consumer Ví và Checkout Storefront; Checkout đọc các trang AVAILABLE. Sinh lại OpenAPI/TypeScript client, cập nhật matrix 120 thao tác (118 trong OpenAPI, 2 ẩn).

File chính: `vouchers/{service,issuance,router,schemas}.py`, `notifications/{models,service,repository,router,schemas}.py`, `integrations/mail/client.py`, worker, migration 0012. Điểm chung đã đổi cần đầu mối review: `api/router.py` include notification router, `db/registry.py` mô tả metadata D05, `jobs/__main__.py` kích hoạt lịch độc lập cấu hình mail. Không đổi `core/config.py` hoặc env mẫu.

## Chạy và xem

- Windows hiện không có `make`; đã chạy các lệnh thành phần tương đương Makefile. Chỉ dùng PostgreSQL 17 trong container test local và DB `veloaxis_test` (lượt cuối dùng container mới `veloaxis-task05-final-review`, loopback 25435; lượt sửa review dùng container mới `veloaxis-task05-review-fixes`, loopback 25436, DB trống migrate + seed rồi chạy đầy đủ; voucher live dùng DB riêng `veloaxis_vouchers04_e2e_test` cùng container), thông tin fixture tổng hợp; không đọc secrets/credentials dev hoặc chạy migration/seed trên shared/demo.
- Khi đã cấu hình `TEST_DATABASE_URL` hợp lệ tới **DB test cô lập trống**: tại `backend`, chạy `uv run --locked python -m scripts.isolated_db`, `uv run --locked python -m scripts.seed_erd_v7 --test`, rồi `uv run --locked pytest -q`. Bộ test đơn hàng hiện dùng tồn kho seed, cần DB test mới cho một lượt hồi quy toàn bộ, không seed/reset dữ liệu chung để chạy lại.
- Kiểm tra riêng: `uv run --locked pytest tests/integration/test_vouchers_notifications_05.py tests/unit/test_mail_delivery_05.py -q`. Các ca này dùng clock kiểm thử và mail giả, không gửi thật.
- Chạy browser: `npm --prefix tests/e2e test -- --config=playwright.split.config.ts` (hai app ở 5273/5280; API giả lập trong browser). Ví `/account/vouchers` kiểm tra tab và trang; APIs/đầu vào xem [OpenAPI](../../../contracts/openapi/openapi.json).
- Worker runtime dùng `uv run --locked python -m app.jobs` trong backend sau khi người phụ trách cấu hình và phê duyệt môi trường; lần này không khởi chạy worker trên DB dev/shared hoặc provider thật.

## Kiểm tra

| Kiểm tra thực tế | Kết quả |
|---|---|
| `pytest -q` toàn backend trên DB test vừa khởi tạo, migrate + seed v7 | **149 passed**, lượt xử lý request changes 65.88s; không skip. Gồm architecture/API permissions/serverless/env/CI/transactions và schema/migration |
| Ruff check + format check `app alembic scripts tests` | Pass, 163 file đã đúng format |
| Ruff check + format check functions theo cấu hình backend | Pass, 9 file |
| Frontend `npm ci`, `lint`, `typecheck`, `build` | Pass ở lượt tạo PR; lần sửa review này không đổi mã frontend/dependencies, CI chạy lại sau push |
| Hai venv Python 3.12 tách biệt, sync từng requirements rồi unittest functions | Payment **3/3** lượt trước; SendMail chạy lại **5/5**, 0.132s, gồm provider 429 → RETRYABLE; provider giả |
| Playwright split + ca phân trang ví Task 05 | **5/5**, lượt tạo PR 13.3s; kết quả mới xem CI sau push |
| Voucher live E2E trên DB riêng + API thật | **6/6** ở lượt tạo PR, 26.2s. Cập nhật mock URL có query và response phân trang trong `vouchers-live.spec.ts` |
| Tương đương `contracts` + `contracts-check` | Pass: export OpenAPI + generate API, so `git diff --exit-code` với baseline contract trong **index tạm**; không sửa index thật. Kết quả trước commit; sau commit kiểm tra lại trực tiếp với HEAD |
| `git diff --check` | Pass |

Minh chứng bằng assert trong `test_vouchers_notifications_05.py`:

- Trước lịch: 0 ví/0 issued; tại đúng giờ hai worker chạy đồng thời chỉ cấp một lần. Batch 6 dòng (4 khách, 1 trùng, 1 không tồn tại), sau khi khóa một khách/bỏ xác minh một khách/quota 1: **1 cấp, 5 bỏ qua với lý do**, **1 fake send**, attempt=1; chạy lại không cấp/gửi thêm.
- Pause qua giờ không cấp; resume cấp một lần; bỏ qua lịch đã hết hạn. Audience được kiểm tra lại tại giờ chạy.
- **205 người nhận → 204 ví, 1 bỏ qua**, phân trang **100/100/5**, không mất/trùng khách; chi tiết trả tổng 205 và preview 20. Bộ này chỉ enqueue, không gọi provider.
- End sớm: AVAILABLE mất khỏi filter, ví báo EXPIRED; HELD vẫn chốt USED, giữ snapshot cũ. End hủy pending; mô phỏng end giữa claim và lần kiểm tra cuối: **0 fake send**, mail CANCELLED, attempt ghi SOURCE_NO_LONGER_VALID.
- Hai retry đồng thời: cùng PENDING, **1 audit**, một ví và issued=1. Fake lần đầu thất bại + lần retry accepted = **2 fake sends**, email đích giữ nguyên, attempt=2, read_at không đổi. UNKNOWN/ACCEPTED bị chặn retry (1 fake send); Staff sai đợt trả 404.
- Wallet 23 voucher cùng hạn được phân trang **20/3**, counts=23; ví khách khác không lọt vào. Validate/evaluate dùng cùng subtotal/discount từ DB, từ chối sai chủ/SKU ẩn/min spend; pause vẫn cho dùng lượt cũ.
- Giao thất bại cùng source chỉ một outbox, source mới có outbox khác; rollback xóa cả ý định. COD sai trạng thái bị chặn; COD đã xác minh mẫu chỉ một outbox dù source ID khác; **1 fake send** khi dispatch. Ghi chú INTERNAL không vào command.
- Admin không thấy payload OTP/token; timezone thiếu bị 422. CSRF/ownership/read=false được chặn; đọc lại giữ read_at đầu, khách khác không xem/đọc được. Email retry/accepted không tạo lại inbox hoặc đánh dấu đã đọc.
- Migration từ trống và lịch sử cũ tới head, snapshot Createdb khớp Alembic/ORM/ERD; nâng 0011 giữ dữ liệu khách, downgrade inbox có dữ liệu bị chặn.

Chưa kiểm chứng email thực vào Gmail/Mailtrap, webhook COD/nguồn giao thất bại thực tế, worker trên môi trường triển khai hoặc UI lịch sử gửi/inbox. Hai venv functions dùng mock transport theo bộ test hiện có. Không thể thu hồi email nếu provider đã nhận/đang xử lý hoặc đợt kết thúc sau guard cuối; không retry khi kết quả bất định.

### Ca bổ sung cho request changes · local

| Yêu cầu | Minh chứng đã chạy | Kết quả |
|---|---|---|
| Mã đơn chuẩn | Email dùng format_order_code; truyền chính order_number từ command vào related_code tìm đủ hai email giao thất bại của đơn; mã DH cũ không khớp | Pass trên PostgreSQL local |
| RETRYABLE theo đúng nguồn | Unit transport nhận RETRYABLE đúng outbox ID, sai ID thành UNKNOWN; unittest SendMail giả HTTP 429 | Pass, không gửi thật |
| Retry có kiểm soát | Trước cooldown trả MAIL_RETRY_NOT_DUE; sau cooldown hai yêu cầu trả PENDING nhưng chỉ một audit/lượt xếp hàng; cùng voucher/email/quota, một fake send đầu + một fake send retry accepted | Pass trên PostgreSQL local |
| Không gửi tự động/sai nguồn | Sau một phút thư rate-limited vẫn không tự dispatch; kết thúc đợt rồi retry trả 409, tổng fake send vẫn 1 | Pass trên PostgreSQL local |
| Worker tăng version | SCHEDULED → ACTIVE và SCHEDULED → ENDED mỗi nhánh tăng 1; worker gọi lại tăng 0; Admin gửi phiên bản cũ nhận VERSION_CONFLICT | Hai nhánh đều pass trên PostgreSQL local |

### Rà lại CI và kết nối Cloud SQL ngày 28/12/2026

- CI của commit `bb28238`: Backend, Contracts, Functions và Infrastructure thành công. Frontend thất bại duy nhất ở job `account-task03`: account-live E2E mong `/account` sau lần đăng nhập khách thứ hai nhưng nhận lại URL tracking của khách trước. Bộ UI 50 ca, hai build, check và voucher-task04 đều qua; không phải lỗi npm cài dependency dù step gom chung mang tên `Run npm ci`.
- Đã sửa đúng helper `tests/e2e/specs/account-live.spec.ts`: đợi HTTP logout thành công và tới trang login trước khi đăng nhập khách khác; helper nêu rõ return_to=/account. Không đổi auth production, không skip hoặc nới assertion/timeout. Local account-live **2/2 đạt**, 35.2s, trên DB PostgreSQL riêng loopback 25437, fixture tổng hợp và mail receiver local. Các ca ownership giữa hai khách và OTP/đổi/reset mật khẩu vẫn chạy đủ.
- Backend/runtime không đổi so với commit đã đạt 149 test. CI mới sẽ chạy lại sau commit sửa test; không dùng trạng thái xanh của commit cũ để kết luận cho commit mới.

### Cloud SQL theo quyền trong request changes

Lượt đọc sau khi người dùng cung cấp CA và [phản hồi tiếp của leader](https://github.com/SyleinIfinity/VeloAxis/pull/29#pullrequestreview-6529980355):

| Kiểm tra trực tiếp Cloud SQL | Kết quả thực tế |
|---|---|
| CA/TLS | Đặt CA đã nhận tại `secret/server-ca.pem` được Git ignore, chỉ đặt PGSSLROOTCERT trong tiến trình kiểm tra; giữ `sslmode=verify-ca`. Kết nối **SSL=true, TLSv1.3, 256 bit** |
| Biên an toàn | Đích xác nhận là `veloaxis_lab`, `transaction_read_only=on`; timeout kết nối/truy vấn/khóa. Không in hoặc lưu DSN, host, chứng chỉ, thông tin đăng nhập hay dữ liệu cá nhân trong Git/PR |
| Revision/schema | **0011_erd_v7; 42 bảng, 464 cột, 83 FK**. Chưa có customer_notifications, đúng baseline trước migration 0012 |
| Đối chiếu ORM ở PR head | Chỉ hai khác biệt mong đợi: thêm bảng customer_notifications và index customer_notifications_customer_created_idx. Đây là kết quả autogenerate compare chỉ đọc, không thực thi DDL |
| Quyền tài khoản được cấp | CONNECT vào DB=true, USAGE public=true; SELECT=true với alembic_version, voucher_releases, customer_vouchers, voucher_recipients, voucher_redemptions, email_outbox, email_attempts, orders, customers |
| Đối chiếu dữ liệu tổng hợp | 0 đợt lệch issued_count với số ví thực tế; 0 ví mồ côi khách/đợt; 0 redemption lệch chủ ví/đơn; 0 thư voucher mồ côi. Chỉ đọc số tổng hợp, không xuất hàng dữ liệu cá nhân; kết quả này không thay thế kiểm thử ghi |
| DB thử riêng | Leader xác nhận **chưa được cấp**; truy vấn danh mục cũng chưa thấy DB ứng dụng khác ngoài DB dùng chung và các DB hệ thống. Không tự tạo DB hoặc suy tên đích thử |
| Migration/test ghi/worker | **Chưa chạy trên Cloud SQL**, tiếp tục chờ Khánh xác nhận DB riêng theo review. Không chạy migration/seed/reset/worker thử trên veloaxis_lab, không gửi email thật |

Hai lần timeout và lỗi CA ở các lượt trước đã được phân biệt: mạng TCP đã thông; dùng CA được cung cấp đã khắc phục lỗi TLS và xác nhận được quyền đọc như trên. Không cần yêu cầu thêm quyền đọc trên các bảng đã kiểm tra. Không đổi .env, IAM, Authorized networks hoặc hạ TLS. Giữ nguyên guard loopback/tên DB của bộ test local/CI.

Phần đọc Cloud SQL đã hoàn tất và sẵn sàng review lại. Các ca migration 0011 → 0012, retry/worker ghi dữ liệu trên Cloud SQL vẫn chưa được nghiệm thu vì DB thử riêng chưa cấp; các ca tương ứng chỉ có kết quả local/CI. Không tự coi việc đọc thành công là phép nâng cấp DB đang phục vụ app.

## Phối hợp tiếp

- **Khánh / Cloud SQL — phần còn cần cấp/xác nhận**:
  - CA và quyền đọc hiện đã hoạt động; chỉ cần tiếp tục dùng CA hiện hành qua PGSSLROOTCERT trong đúng tiến trình Python/libpq, không đưa CA/credential vào frontend hoặc Git.
  - Cấp/xác nhận **tên DB thử riêng trên cùng instance**, baseline `0011_erd_v7` và dữ liệu tổng hợp; role có CONNECT cùng quyền schema/đối tượng test đủ cho Alembic 0011 → 0012, DML/REFERENCES cần thiết trong DB đó. Không cần superuser hoặc quyền ghi veloaxis_lab.
  - Leader đã nêu DB thử riêng chưa cấp; không tự dùng veloaxis_lab thay thế. Sau khi có DB riêng, Định kiểm tra đích trước khi chạy migration/các ca ghi với fake mail, rồi bổ sung kết quả riêng với local/CI và yêu cầu review tiếp.

- **Bin**: ghép `enqueue_order_business_event` sau khi ghi sự kiện giao thất bại/thu đủ COD đã xác minh bền vững, cùng Session và trước commit; source ID do server lấy từ sự kiện, không từ client. Ghép `delivery_status_for_order` sau kiểm tra quyền đơn; không mở sender riêng. ERD v7 chưa có ledger giao thất bại/thu COD chuyên biệt, cần Bin/leader chốt nguồn bằng chứng. Không coi helper local là luồng COD đã hoàn tất.
- **Dương**: review route Staff được giao và duy trì revoke Staff thu hồi assignment đang có trong `staff/service.py`; ghép giao diện inbox/badge/read hoặc lịch sử email khi được giao. Hai API inbox và dữ liệu backend đã sẵn sàng; không thêm màn hình ngoài phạm vi Task 05.
- **Dũng**: giữ public Catalog visibility contract dùng chung với voucher khi sửa SKU/danh mục. **Khánh**: đối chiếu issued/held/used/expired/selected/skipped và outbox/attempt; SendMail v1 vẫn giữ nguyên, accepted khác read_at.
- **Leader/đầu mối tích hợp**: review migration 0012/D05/Createdb, lịch sử Alembic duy nhất, consumer wallet mới và các điểm chung đã liệt kê; chốt thứ tự merge/deploy worker. Chưa chạy DB chung. Đã được người dùng yêu cầu commit/push và mở PR vào dev sau rà soát; merge vẫn cần review/CI theo quy trình. Trước khi commit đã đối chiếu dev không có commit mới; không mang log, file kế hoạch hoặc ảnh minh chứng vào repo.

Hợp đồng bàn giao: [Voucher](../../development/voucher-integration.md), [Thông báo](../../development/notifications-integration.md), [Migration](../../development/database-migration.md), [Phân quyền](../../architecture/api-permissions.md).
