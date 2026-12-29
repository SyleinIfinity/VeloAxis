# Backend Architecture

## Trạng thái thực thi

Tất cả các module backend được tổ chức theo kiến trúc **FastAPI Modular Monolith** đồng bộ với [ERD v9](erd-v9/ERD-v9.md) (**46 ORM models** đăng ký tại `app/db/registry.py`, chuỗi Alembic `0006` → … → `0014_inventory_stocktakes`), ranh giới module tại [module-boundaries.md](module-boundaries.md) và ma trận quyền tại [api-permissions.md](api-permissions.md).

- Tách hoàn toàn xác thực Khách hàng (`A01–A05`, cookie `veloaxis_session`) và Nội bộ Staff/Admin (`G01–G05`, cookie `veloaxis_internal_session`).
- Hai ứng dụng web gọi chung FastAPI; `core/web_origins.py` phân nhóm origin Storefront và Backoffice, `/api/v1/media` phục vụ cả hai theo kiểm tra quyền `PUBLIC_CATALOG` / `PRIVATE`.
- `core/service_auth.py` xác thực Google OIDC Bearer token cho callback nội bộ `POST /internal/v1/payment-events`.
- Email kích hoạt nhân viên và khôi phục nội bộ sử dụng `BACKOFFICE_URL`; email khôi phục của khách hàng sử dụng `PUBLIC_WEB_URL`. Xem [ADR-0008](../adr/0008-storefront-and-backoffice.md).

## 1. Cấu trúc thư mục

```text
backend/
├── app/
│   ├── main.py
│   ├── api/            # health.py, internal.py, router.py
│   ├── core/           # config, security, codes, web_origins, customer_mutation, service_auth, logging, exceptions
│   ├── db/             # base.py, session.py, registry.py
│   ├── common/         # pagination.py
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── staff/
│   │   ├── catalog/
│   │   ├── media/
│   │   ├── inventory/
│   │   ├── pricing/
│   │   ├── vouchers/
│   │   ├── checkout/
│   │   ├── orders/     # models, schemas, repository, service, state_machine, customer/operations/admin routers
│   │   ├── payments/   # models, service, events_router
│   │   ├── operations/ # schemas, service, router (F04 operational_issues)
│   │   ├── notifications/
│   │   ├── reporting/
│   │   ├── chatbot/
│   │   ├── cart/       # I01–I02 models
│   │   ├── support/    # H01–H03 models (ERD v9)
│   │   └── audit/      # models, schemas, router (F05 audit_logs)
│   ├── integrations/   # oauth, gcs, mail, stripe, ollama, locations
│   └── jobs/           # outbox_dispatcher.py, order_expiry.py
├── alembic/versions/
├── scripts/
├── tests/
├── pyproject.toml
├── uv.lock
├── alembic.ini
├── .env.example
└── .env.test.example
```

Mỗi module tổ chức theo tầng `router.py` (hoặc `customer_router.py` / `operations_router.py` / `admin_router.py`), `schemas.py`, `service.py`, `repository.py`, `models.py`, `state_machine.py` tùy theo trách nhiệm thực tế.

## 2. Ranh giới module

| Module | Dữ liệu sở hữu / chức năng | Public service cung cấp |
|---|---|---|
| `auth` | `social_identities`, `customer_sessions`, `customer_challenges`, `internal_sessions`, `internal_challenges` | `customer_auth`, `internal_auth`, `oauth_customer_only`, `verify_email`, `challenges` |
| `users` | `customers`, `customer_addresses`, `customer_favorites`, `internal_roles`, `internal_accounts` | `customer_profile`, `internal_profile`, `addresses`, `favorites` |
| `staff` | Vòng đời nhân viên `STAFF` và `staff_invitations` (`G02`, `G03`) | `list_staff`, `create_staff`, `resend_staff_invitation`, `update_staff_status`, `activate_staff` |
| `media` | `media_assets` (`F01`) | `upload_media`, `_resolve_readable_asset` (`PUBLIC_CATALOG` / `PRIVATE` owner check) |
| `catalog` | `categories`, `brands`, `products`, `product_variants`, `product_images` | public search/detail, admin catalog CRUD |
| `pricing` | Quy tắc tính tiền VND nguyên (không ghi DB) | `total_vnd` |
| `inventory` | `inventories`, `inventory_reservations`, `stock_movements`, `stocktakes`, `stocktake_items` (`C01`, `C04`, `C05`, `C08`, `C09`) | `initialize_stock`, `list_stock`, `adjust_stock`, `reserve`, `finish`, `stocktake_service` |
| `vouchers` | `voucher_programs`, `voucher_releases`, `voucher_recipients`, `customer_vouchers`, `voucher_redemptions` | `publish`, `claim`, `evaluate_voucher_discount`, `hold_voucher_for_order`, `mark_voucher_used`, `release_voucher_for_order` |
| `checkout` | Điều phối báo giá và tạo đơn (không có bảng riêng) | `compute_quote`, `create_order` |
| `orders` | `orders`, `order_items`, `order_status_history`, `order_assignments` | `list_orders`, `build_order_dto`, `transition_order`, `assign_order`, `cancel_order_*` |
| `payments` | `payments`, `payment_events`, `payment_refunds` (`D01`, `D02`, `D06`) | `start_order_checkout`, `apply_verified_payment_event`, `reconcile_payment` |
| `operations` | `operational_issues` (`F04`) | `report_order_issue`, `report_inventory_issue`, `list_issues`, `update_issue` |
| `notifications` | `email_outbox`, `email_attempts`, `customer_notifications` (`D03`, `D04`, `D05`) | `enqueue_email`, `cancel_pending_invitation_emails`, `build_send_mail_command`, `dispatch_outbox_entry` |
| `reporting` | Truy vấn tổng hợp KPI (`schemas.py`, `service.py`, `router.py`) | `get_admin_summary` |
| `chatbot` | `chat_sessions`, `chat_messages` (`F02`, `F03`; `schemas.py`, `service.py`, `router.py`) | `handle_user_chat`, `get_user_chat_history`, `handle_admin_chat` |
| `cart` | `carts`, `cart_items` (I01–I02) | Đã có ORM. API giỏ khách hàng chờ triển khai. |
| `support` | `support_conversations`, `support_assignments`, `support_messages` (`H01–H03`) | Mô hình dữ liệu hội thoại hỗ trợ người thật (ERD v9) |
| `audit` | `audit_logs` (`F05`) | `record_audit`, `admin_audit_logs` |

Mỗi module sở hữu thao tác ghi bảng của chính mình. Chi tiết sơ đồ phối hợp Checkout → Payments → Notifications/Audit xem tại [module-boundaries.md](module-boundaries.md).

## 3. Quy tắc tầng

- **Router:** parse request, xác thực phiên/vai trò/OIDC, kiểm tra CSRF/Origin và trả DTO; không chứa logic tính giá, tồn hay chuyển trạng thái.
- **Service:** thực thi business rules, kiểm tra quyền bản ghi, điều phối public service của module khác trong cùng `Session`/transaction.
- **Repository:** truy vấn và ghi SQLAlchemy, không tự `commit`.
- **State Machine:** gom quy tắc chuyển trạng thái (`NEXT_TRANSITIONS`) và điều kiện hủy đơn an toàn (`is_safe_to_cancel`).
- **Schemas:** tách Pydantic request/response khỏi ORM; không lộ `password_hash`, `token_hash` hay thông tin nội bộ ra public DTO.
- **Network vs DB Lock:** không giữ row lock PostgreSQL trong lúc gọi mạng sang Stripe/Mailtrap/GCS/Ollama.

## 4. Transaction và concurrency

| Use case | Ranh giới |
|---|---|
| Checkout quote | Đọc giá niêm yết, tồn và điều kiện ví, chưa giữ |
| `submit_stocktake` | Khóa tài khoản Staff, đối chiếu khóa gửi lại, đọc tồn theo thứ tự ID và lưu phiếu kèm chi tiết, nhật ký. Không ghi biến động. |
| `review_stocktake` | Kiểm tra Admin, khóa phiếu và khi duyệt khóa tất cả SKU theo ID tăng dần. Đối chiếu phiên bản trước khi ghi. Quyết định, cập nhật tồn, biến động và nhật ký cùng giao dịch. |
| `create_order` | Khóa khách hàng chống lặp idempotency, khóa `inventories` theo thứ tự SKU ID tăng dần, kiểm tra giá/tồn, tạo đơn + gọi `inventory.reservations.reserve` + `vouchers.hold_voucher_for_order` + ghi lịch sử trong 1 commit |
| `start_order_checkout` | Khóa đơn, kiểm tra at-most-one active attempt, tạo `CREATING` và commit trước khi gọi Stripe Checkout; sau phản hồi khóa lại `Payment` và chỉ chuyển `CREATING -> PENDING` (timeout/502/504 chuyển `REVIEW_REQUIRED`) |
| `apply_verified_payment_event` / `reconcile_payment` | Xác thực OIDC/Stripe trước; khóa theo thứ tự **`Order` → `Payment`** chống AB-BA deadlock, xác minh môi trường/tiền tệ/số tiền/trạng thái, gọi `inventory.reservations.finish(consume=True)`, `vouchers.mark_voucher_used`, ghi audit + `email_outbox` cùng transaction |
| `cancel_order_*` / `expire_overdue_orders` | Kiểm tra `state_machine.is_safe_to_cancel`; gọi `inventory.reservations.finish(consume=False)` và `vouchers.release_voucher_for_order` cùng transaction |
| `upload_media` | Lưu tệp và tạo bản ghi `media_assets` gắn rõ `visibility` (`PUBLIC_CATALOG` hoặc `PRIVATE`) |
| `dispatch_pending_batch` | Lease các dòng `email_outbox` đến hạn (`SKIP LOCKED`), commit lease rồi mới gọi Mail Function ngoài khóa DB |

## 5. Background Jobs (`backend/app/jobs/`)

| Job | Module | Mục đích |
|---|---|---|
| `reconcile_due` | `jobs/__main__.py` | Kiểm tra từng phiên qua Checkout Function, yêu cầu đóng phiên mở chưa trả tiền khi quá hạn và đối chiếu kết quả qua cùng luồng webhook |
| `dispatch_pending_batch` | `jobs/outbox_dispatcher.py` | Lease `email_outbox` đến hạn, gửi qua Mail Function ngoài khóa DB và ghi `email_attempts` |
| `expire_overdue_orders` | `jobs/order_expiry.py` | Tự động hết hạn đơn Stripe quá `payment_deadline` khi an toàn, nhả tồn và hoàn voucher |

Worker chạy bằng `python -m app.jobs`, nghỉ 60 giây sau mỗi vòng. Khi đã cấu hình dịch vụ tương ứng, worker đối soát phiên Stripe có mã phiên, xử lý đơn quá hạn an toàn rồi gửi thư đang chờ. Việc mở đợt voucher hẹn giờ, dọn ảnh và dọn phiên chưa thuộc worker này. Xem [hướng dẫn vận hành](../development/deployment-guide.md#worker-và-tài-nguyên-tĩnh).

## 6. Kiểm thử và đối chiếu

- Kiểm thử unit, kiến trúc, hợp đồng, quyền & cấu hình: `tests/unit/` (gồm `test_architecture_rules.py`, `test_api_contracts.py`, `test_api_permissions.py`, `test_serverless_contracts.py`, `test_env_config.py`, `test_ci_cd_configs.py`, `test_split_web.py`, `test_cors.py`, `test_optional_user.py`, `test_voucher_rules.py`, `test_auth_mail.py`, `test_function_contracts.py`).
- Kiểm thử schema, migration path, transaction/lock và end-to-end PostgreSQL cô lập: `tests/integration/test_schema.py`, `test_migration_path.py`, `test_transactions.py`, `test_erd_v7_e2e.py`, `test_postgres.py`, `test_mock_functions.py`.
- Chi tiết quy trình tích hợp Stripe/Mailtrap/OAuth xem [integration-design.md](integration-design.md).
