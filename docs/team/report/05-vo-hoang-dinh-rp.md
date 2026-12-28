# 05 · Võ Hoàng Định — Voucher, email và thông báo cá nhân

[Nhiệm vụ](../mission/05-vo-hoang-dinh.md) · Nhánh `feature/05-vo-hoang-dinh-vouchers-notifications`.

## Đã làm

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

- Windows hiện không có `make`; đã chạy các lệnh thành phần tương đương Makefile. Chỉ dùng PostgreSQL 17 trong container test local và DB `veloaxis_test` (lượt cuối dùng container mới `veloaxis-task05-final-review`, loopback 25435; voucher live dùng DB riêng `veloaxis_vouchers04_e2e_test` cùng container), thông tin fixture tổng hợp; không đọc secrets/credentials dev hoặc chạy migration/seed trên shared/demo.
- Khi đã cấu hình `TEST_DATABASE_URL` hợp lệ tới **DB test cô lập trống**: tại `backend`, chạy `uv run --locked python -m scripts.isolated_db`, `uv run --locked python -m scripts.seed_erd_v7 --test`, rồi `uv run --locked pytest -q`. Bộ test đơn hàng hiện dùng tồn kho seed, cần DB test mới cho một lượt hồi quy toàn bộ, không seed/reset dữ liệu chung để chạy lại.
- Kiểm tra riêng: `uv run --locked pytest tests/integration/test_vouchers_notifications_05.py tests/unit/test_mail_delivery_05.py -q`. Các ca này dùng clock kiểm thử và mail giả, không gửi thật.
- Chạy browser: `npm --prefix tests/e2e test -- --config=playwright.split.config.ts` (hai app ở 5273/5280; API giả lập trong browser). Ví `/account/vouchers` kiểm tra tab và trang; APIs/đầu vào xem [OpenAPI](../../../contracts/openapi/openapi.json).
- Worker runtime dùng `uv run --locked python -m app.jobs` trong backend sau khi người phụ trách cấu hình và phê duyệt môi trường; lần này không khởi chạy worker trên DB dev/shared hoặc provider thật.

## Kiểm tra

| Kiểm tra thực tế | Kết quả |
|---|---|
| `pytest -q` toàn backend trên DB test vừa khởi tạo, migrate + seed v7 | **143 passed**, lượt rà soát trước PR 41.71s; không skip. Gồm architecture/API permissions/serverless/env/CI/transactions và schema/migration |
| Ruff check + format check `app alembic scripts tests` | Pass, 163 file đã đúng format |
| Ruff check + format check functions theo cấu hình backend | Pass, 9 file |
| Frontend `npm ci`, `lint`, `typecheck`, `build` | Pass; build Storefront và Backoffice |
| Hai venv Python 3.12 tách biệt, sync từng requirements rồi unittest functions | Payment **3/3**, SendMail **5/5**; provider giả |
| Playwright split + ca phân trang ví Task 05 | **5/5**, lượt rà soát trước PR 13.3s |
| Voucher live E2E trên DB riêng + API thật | **6/6**, 26.2s. Cập nhật mock URL có query và response phân trang trong `vouchers-live.spec.ts` |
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

## Phối hợp tiếp

- **Bin**: ghép `enqueue_order_business_event` sau khi ghi sự kiện giao thất bại/thu đủ COD đã xác minh bền vững, cùng Session và trước commit; source ID do server lấy từ sự kiện, không từ client. Ghép `delivery_status_for_order` sau kiểm tra quyền đơn; không mở sender riêng. ERD v7 chưa có ledger giao thất bại/thu COD chuyên biệt, cần Bin/leader chốt nguồn bằng chứng. Không coi helper local là luồng COD đã hoàn tất.
- **Dương**: review route Staff được giao và duy trì revoke Staff thu hồi assignment đang có trong `staff/service.py`; ghép giao diện inbox/badge/read hoặc lịch sử email khi được giao. Hai API inbox và dữ liệu backend đã sẵn sàng; không thêm màn hình ngoài phạm vi Task 05.
- **Dũng**: giữ public Catalog visibility contract dùng chung với voucher khi sửa SKU/danh mục. **Khánh**: đối chiếu issued/held/used/expired/selected/skipped và outbox/attempt; SendMail v1 vẫn giữ nguyên, accepted khác read_at.
- **Leader/đầu mối tích hợp**: review migration 0012/D05/Createdb, lịch sử Alembic duy nhất, consumer wallet mới và các điểm chung đã liệt kê; chốt thứ tự merge/deploy worker. Chưa chạy DB chung. Đã được người dùng yêu cầu commit/push và mở PR vào dev sau rà soát; merge vẫn cần review/CI theo quy trình. Trước khi commit đã đối chiếu dev không có commit mới; không mang log, file kế hoạch hoặc ảnh minh chứng vào repo.

Hợp đồng bàn giao: [Voucher](../../development/voucher-integration.md), [Thông báo](../../development/notifications-integration.md), [Migration](../../development/database-migration.md), [Phân quyền](../../architecture/api-permissions.md).
