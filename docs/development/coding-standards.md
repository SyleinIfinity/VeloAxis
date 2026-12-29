# Coding Standards

Quy chuẩn áp dụng thống nhất cho toàn monorepo VeloAxis (FastAPI Modular Monolith + Split Storefront/Backoffice theo [ADR-0008](../adr/0008-storefront-and-backoffice.md) + ERD v9 46 bảng). Các quy tắc kiến trúc quan trọng được kiểm tra tự động qua `ruff`, `eslint`, `tsc --noEmit` và [test_architecture_rules.py](../../backend/tests/unit/test_architecture_rules.py).

## 1. Quy tắc chung

- `docs/requirements/` xác định nghiệp vụ; `docs/architecture/` (gồm [module-boundaries.md](../architecture/module-boundaries.md), [api-permissions.md](../architecture/api-permissions.md), [erd-v9/ERD-v9.md](../architecture/erd-v9/ERD-v9.md)) xác định ranh giới và contract. Nếu mâu thuẫn, báo nhóm trưởng; không tự đổi schema, trạng thái hoặc phạm vi.
- Mỗi thay đổi giải quyết đúng phạm vi nhiệm vụ, ưu tiên P0; không tự cài thêm framework, linter hoặc dependency ngoài phạm vi đã khóa trong `uv.lock` và `package-lock.json`.
- Code, định danh bảng/cột và API viết tiếng Anh có nghĩa; nội dung giao diện người dùng (UI) và thông báo lỗi nghiệp vụ bằng tiếng Việt; tiền tệ là số nguyên `VND`. Không lặp logic `pricing`, `inventory`, `payments`, `vouchers` hay `reporting`.
- Không commit secret, `.env`, dữ liệu thật, DB dump, file generated tạm, `node_modules`, `.venv`, `.local_media` hay `test-results`. Luôn commit lockfile, Alembic migration, và contract sinh từ `make contracts`.

### Quy ước mã nghiệp vụ (Business Codes — ERD v9)

| Thực thể | Tiền tố | Quy ước |
|---|---|---|
| Khách hàng / Nhân viên / Quản trị | `KH-` / `NV-` / `QT-` | Bất biến sau khi cấp (`app/core/codes.py`), không dùng làm FK thay UUID |
| Danh mục / Thương hiệu / Sản phẩm | `DM-` / `TH-` / `SP-` | Sinh tuần tự bằng PostgreSQL sequence |
| Biến thể SKU / Mã vạch | SKU / `barcode` | `sku` bắt buộc duy nhất; `barcode` tùy chọn duy nhất |
| Đơn hàng / Giao dịch / Yêu cầu | `VA-` / `GD-` / `YC-` | Dùng cho tra cứu vận hành và đối soát |
| Chương trình / Đợt / Voucher ví | `KM-` / `PH-` / `VX-` | `VX-` sinh ngẫu nhiên có kiểm trùng |
| Phiếu kiểm kê | `PKK-` | Dùng `seq_stocktake_code`, ít nhất 6 chữ số. Giữ UUID nội bộ riêng. |
| Biến động kho / Hội thoại hỗ trợ | `BDK-` / `TV-` | Định dạng chuẩn từ mã/sequence |

## 2. Backend (`backend/` & `functions/`)

| Thành phần | Trách nhiệm bắt buộc |
|---|---|
| `router.py` / `*_router.py` | HTTP, kiểm tra quyền đầu vào (`Depends`), cookie/header và ánh xạ DTO; không viết truy vấn hay nghiệp vụ dài trực tiếp |
| `schemas.py` | Pydantic request/response, validation và chuẩn hóa dữ liệu |
| `service.py` | Business rules, kiểm tra quyền trên bản ghi, quản lý transaction (`commit`/`rollback`), phối hợp public service module khác |
| `repository.py` | Truy vấn SQLAlchemy thuần; **tuyệt đối không gọi `.commit()`** |
| `models.py` | Ánh xạ ORM khớp ERD v9 và Alembic; không tự tạo bảng lúc khởi động |
| `state_machine.py` | Quy tắc chuyển trạng thái và điều kiện hủy đơn an toàn |
| `integrations/` | Giao tiếp dịch vụ ngoài (`oauth`, `gcs`, `mail`, `stripe`, `ollama`, `locations`); kiểm tra HTTPS origin |
| `jobs/` | Tác vụ nền ngoài vòng đời HTTP (`outbox_dispatcher`, `order_expiry`) |

### Quy tắc phụ thuộc và kiểm soát tự động

- **Đặt tên:** `snake_case` cho file/hàm/biến, `PascalCase` cho class/DTO, `UPPER_CASE` cho hằng số/enum. Dùng type hints Python 3.12+ (PEP 695 generic `class X[T]:` / `def fn[T](...):`).
- **Quyền sở hữu ghi bảng:** Chỉ `inventory` được ghi `Inventory`/`StockMovement`/`InventoryReservation`; chỉ `notifications` được ghi `EmailOutbox`/`EmailAttempt`; chỉ `payments` được ghi `Payment`/`PaymentEvent`; chỉ `vouchers` được ghi các bảng voucher. Module khác phải gọi public service tương ứng trong cùng `Session`.
- **Không import chéo router:** Module A không import `router` hoặc `*_router` của module B.
- **Tách biệt Serverless:** `functions/**` không bao giờ import `app.*`, `sqlalchemy`, `psycopg` hay `alembic`.
- **Logging:** Dùng `logging.getLogger(...)` trong `backend/app/`; cấm `print()`. Không log OTP, mật khẩu, token, hay bí mật provider.
- **Transaction:** Một session/request; không giữ row lock/transaction DB khi gọi Stripe, Mailtrap, GCS hay Ollama; luôn khóa theo thứ tự `Order -> Payment -> InventoryReservation -> InventoryStock`.
- **Lint (`backend/pyproject.toml`):** `ruff check` (`E4, E7, E9, F, I, B, UP, W, C4, PIE`, bỏ qua `B008` cho `Depends/Query/Header`) + `ruff format --check` trên cả `backend/` và `functions/`.

## 3. Frontend (`frontend/`)

- Hai ứng dụng React/Vite độc lập (`apps/storefront`, `apps/backoffice`) dùng chung `packages/@veloaxis/*` (`api-client`, `config`, `design-tokens`, `domain`, `ui`, `utils`).
- **Ranh giới import (khóa cứng bằng [eslint.config.js](../../frontend/eslint.config.js) và AST test):**
  - `apps/storefront/**` cấm import từ `apps/backoffice/**` hoặc `@veloaxis/backoffice`.
  - `apps/backoffice/**` cấm import từ `apps/storefront/**` hoặc `@veloaxis/storefront`.
  - `packages/**` cấm import từ `apps/**`.
- **Đặt tên & cấu trúc feature:** `PascalCase` cho component/page, `camelCase` cho biến/hàm/hook (`use*`). Tổ chức theo `pages/`, `features/<domain>/{api,components,hooks,index.ts}`, `shared/`.
- **TypeScript strict & API:** Luôn dùng `@veloaxis/api-client` (kiểu sinh từ OpenAPI, không sửa tay `generated/schema.ts`), TanStack Query quản lý server state. Parse lỗi qua `ApiError` (`code`, `message`, `details`, `requestId`).
- **Bảo mật & trạng thái UI:**
  - Không tính giá cuối cùng, tồn khả dụng hay trạng thái thanh toán làm nguồn sự thật từ frontend.
  - Cấm lưu token phiên, mật khẩu hay bí mật xác thực vào `localStorage` (bị chặn bởi ESLint `no-restricted-syntax` và test tự động). Luôn xóa cache riêng khi đăng xuất hoặc đổi tài khoản.
  - Mọi màn hình phân biệt rõ `loading`, `empty`, `error` (`ErrorState` + nút thử lại), từ chối quyền và `success` — không nuốt lỗi thành mảng rỗng.
- **Kiểm tra tự động:** `npm --prefix frontend run lint`, `npm --prefix frontend run typecheck`, `make build-storefront`, `make build-backoffice`, và Playwright E2E (`make test-web-split`, `account-live`, `vouchers-live`).

## 4. API, Hợp đồng và Môi trường

- Public/customer/staff/admin dùng prefix `/api/v1`; internal service dùng `/internal/v1` (xác thực OIDC Service Account, không proxy từ frontend).
- Error envelope thống nhất `{code, message, details?, request_id}` trên mọi lỗi HTTP và `422 VALIDATION_ERROR` (loại bỏ `input` gốc của Pydantic để không phản chiếu PII).
- Hợp đồng FastAPI/Pydantic → `make contracts` → `contracts/openapi/openapi.json` & `frontend/packages/api-client/generated/schema.ts` phải đạt **0 drift**.
- Functions dùng JSON Schema v1 trong `contracts/commands/` và `contracts/events/`.
- Toàn bộ trường của `app.core.config.Settings` phải được khai báo trong `backend/.env.example`; mọi `.env.example` không chứa secret thật (khóa bằng `tests/unit/test_env_config.py`).

## 5. Kiểm thử tối thiểu

| Thay đổi | Kiểm tra bắt buộc |
|---|---|
| Business rule / kiến trúc | Unit test (`tests/unit/` gồm `test_architecture_rules.py`, `test_api_contracts.py`, `test_api_permissions.py`, `test_env_config.py`) |
| DB / transaction / khóa | Integration trên PostgreSQL cô lập `veloaxis_test` (`test_transactions.py`, `test_erd_v7_e2e.py`, `test_schema.py`) |
| Serverless / provider | `test_serverless_contracts.py` + `functions/payment` & `functions/send-mail` unittest |
| Migration | `test_migration_path.py` (nâng cấp từ DB trống & schema cũ) |
| Frontend / E2E | `eslint`, `tsc --noEmit`, `build-storefront`, `build-backoffice`, Playwright (`test-web-split`, `account-live`, `vouchers-live`) |

Không cho test/CI dùng credentials shared dev/demo. Không tuyên bố pass khi chưa chạy lệnh kiểm chứng thực tế.

## 6. Quy tắc AI Coding Agent

[AGENTS.md](../../AGENTS.md) ở gốc repo quy định nguyên tắc bắt buộc:
1. Đọc tài liệu Requirements và Architecture đúng phần nhiệm vụ trước khi sửa code.
2. Chỉ sửa module/file liên quan; không tự đổi stack, dependency, scope, schema hoặc contract chưa duyệt.
3. Không lộ secret hoặc thực thi reset, migration shared, deploy, Terraform apply khi chưa có quyền.
4. Bổ sung test phù hợp, chạy đầy đủ lint/test/build/contract check, báo cáo rõ file thay đổi và kết quả thực tế.
5. Thành viên review và chịu trách nhiệm về PR của mình.
