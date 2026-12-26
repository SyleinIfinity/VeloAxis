# Backend Architecture

## 1. Cấu trúc

```text
backend/
├── app/
│   ├── main.py
│   ├── core/         # config, auth dependencies, errors, logging
│   ├── db/           # base, session, registry
│   ├── api/          # health, v1 router, internal router
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── media/
│   │   ├── catalog/
│   │   ├── pricing/
│   │   ├── vouchers/
│   │   ├── inventory/
│   │   ├── checkout/
│   │   ├── orders/
│   │   ├── payments/
│   │   ├── notifications/
│   │   ├── reporting/
│   │   ├── chatbot/
│   │   └── audit/
│   ├── integrations/ # oauth, gcs, serverless, ollama
│   ├── jobs/         # reconcile, expire, outbox, cleanup
│   └── common/
├── alembic/versions/
├── scripts/
├── tests/
├── pyproject.toml
├── uv.lock
├── alembic.ini
├── .env.example
└── .env.test.example
```

Mỗi module dùng router.py, schemas.py, models.py, repository.py, service.py theo nhu cầu; không tạo file rỗng. Cart module P1. Admin route thuộc module nghiệp vụ, không tách backend admin.

## 2. Ranh giới module

| Module | Dữ liệu sở hữu / chức năng | Public service cung cấp |
|---|---|---|
| auth | social_identities, auth_sessions, auth_challenges, staff_invitations | authenticate, authorize, verify_email, activate_staff |
| users | users | profile, identity lookup, invite_staff, suspend_staff, revoke_staff |
| media | media_assets | upload, resolve, link eligibility, cleanup |
| catalog | categories, brands, products, product_variants, product_images | public search/detail, admin catalog |
| pricing | variant giá (catalog sở hữu ghi model; pricing sở hữu quy tắc) | list_price, validate_price |
| inventory | inventories, reservations, stock_movements | available, reserve, consume, release |
| vouchers | voucher_programs, voucher_releases, voucher_recipients, user_vouchers, voucher_redemptions | publish, issue, claim, quote_discount, hold, consume, release |
| checkout | Không có table riêng P0 | quote, place_order, điều phối catalog, giá, kho, voucher và order |
| orders | orders, order_items, order_status_history | create, transition, close |
| payments | payments, payment_events | begin_attempt, reconcile, close_attempt |
| notifications | email_outbox, email_attempts | enqueue, dispatch, record_result |
| reporting | Truy vấn đọc | catalog_stats, order_stats, paid_summary |
| chatbot | chat_sessions, chat_messages | user_chat, admin_chat |
| audit | audit_logs | append |

Auth và users hợp tác qua service; media không sở hữu liên kết avatar/catalog. Website, chatbot và checkout dùng chung giá niêm yết. Báo cáo dùng số tiền đã thu trên đơn, không tính lại bằng giá mới. Reporting/chatbot chỉ đọc nghiệp vụ; không sửa dữ liệu bên ngoài module.

## 3. Quy tắc tầng

- Router: parse request, auth/role/ownership, trả DTO; không tính giá, tồn hoặc quyết định trạng thái.
- Service: thực thi business rules, điều phối public service khác trong cùng unit of work.
- Repository: SQLAlchemy truy vấn và thay đổi dữ liệu, không tự commit.
- Pydantic tách request/response khỏi ORM. Không xuất password hash, token hash hoặc dữ liệu nội bộ vào schema public.
- Một registry SQLAlchemy, một lịch sử Alembic; session trên mỗi request/job, rollback nếu lỗi, đóng session.
- Tách network I/O khỏi DB transaction: không giữ khóa trong lúc chờ Stripe/Mailtrap/GCS/AI.
- Lỗi nghiệp vụ có error code thống nhất; log correlation ID nhưng lọc secret/PII.

## 4. Transaction và concurrency

| Use case | Ranh giới |
|---|---|
| Checkout quote | Đọc giá niêm yết, tồn và điều kiện ví, chưa giữ |
| place_order | Kiểm tra lại SKU/giá/visibility, khóa hoặc cập nhật tồn có điều kiện, chốt snapshot, reservations, voucher HELD và history cùng commit |
| begin_attempt | Khóa order, kiểm tra giữ tồn và at-most-one active attempt; tạo CREATING, commit trước khi gọi function |
| reconcile | Đọc provider ngoài transaction; khóa order/attempt và reservation, kiểm tra lại trạng thái; ghi khoản thu, phân bổ, tồn, voucher USED, order history, outbox, event cùng transaction |
| close_order | Chỉ sau bằng chứng không thể thu; khóa lại order/attempt, giải phóng reservation, trả hoặc hết hạn lượt voucher, history |
| update_media | Tạo asset pending; upload ngoài transaction; update ready/liên kết nguyên tử; cleanup tách |
| send_email | Claim/lease outbox, commit; gọi function; ghi kết quả riêng |

Khóa theo thứ tự nhất quán: order (nếu đã tồn tại) → payment attempts → inventories theo SKU ID → reservation liên quan → đợt và lượt voucher → bản ghi giữ voucher. Checkout khóa các row catalog/SKU (kể cả danh mục tổ tiên) rồi inventory theo thứ tự xác định và voucher sau tồn; các thao tác sửa catalog tuân thủ cùng thứ tự; kiểm tra giá và trạng thái dưới khóa; retry deadlock/serialization hữu hạn, không retry lệnh gọi bên ngoài mù. Đảm bảo yêu cầu lặp theo idempotency key + request fingerprint.

## 5. Worker

| Job | Mục đích |
|---|---|
| dispatch_outbox | Claim mail pending đến hạn, lease, gửi, lưu attempt/result |
| dispatch_vouchers | Mở đợt đã lên lịch, cấp theo danh sách riêng từng người đúng một lần, tạo outbox, đánh dấu hết hạn khi không còn giữ |
| reconcile_payments | Sự kiện RECEIVED chưa xử lý, attempt không rõ, thu muộn |
| expire_orders | Chọn đơn đến hạn, đối soát/đóng Stripe rồi giải phóng nếu an toàn |
| cleanup_media | Thử lại object lỗi/orphan, kiểm tra tham chiếu trước xóa |
| purge_sessions | Dọn phiên/challenge/hội thoại hết hạn theo retention |

systemd jobs/timers trên VPS; có lease/khóa để tránh chạy chồng. Không đưa các job quan trọng vào bộ nhớ request hoặc dựa vào tiến trình web restart.

## 6. Bootstrap và kiểm thử

Bootstrap config, health (+ DB readiness), session, Alembic, error format, shared adapters, fixture/seed và OpenAPI export trước khi chia module. Tạo migration riêng theo dependency, chỉ merge khi một head; test migration từ DB trống và phiên bản trước. Test unit business rule, integration PostgreSQL, API auth/ownership, contracts và AT trong requirements/business-processes.md.

## Phân quyền và tích hợp

`users` quản lý nhân sự, `auth` quản lý kích hoạt, kiểm tra trạng thái và phiên. Dùng chung service nghiệp vụ cho Admin và Staff, giới hạn truy vấn theo phân công trước khi phân trang. `orders` và `inventory` nhận yêu cầu hỗ trợ trong phạm vi tương ứng. `notifications` chuyển thư mời và thông báo voucher qua outbox. Không để quyền trong giao diện quyết định kết quả ghi.

`catalog` cung cấp truy vấn SKU dùng chung. `pricing` xác thực giá niêm yết, `vouchers` tính khoản giảm trên các dòng đủ điều kiện, `checkout` chốt số tiền. `payments` gọi Function qua adapter, tiếp nhận sự kiện trong router nội bộ và dùng cùng dịch vụ đối soát cho webhook, yêu cầu Admin và worker. Xem [giao dịch Stripe](integration-design.md#4-stripe-checkout).
