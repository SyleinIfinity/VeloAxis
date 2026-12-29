# Phân chia module và ranh giới kiến trúc VeloAxis

FastAPI tổ chức theo từng module nghiệp vụ và dùng chung [ERD v9](erd-v9/ERD-v9.md) với 46 bảng. Storefront và Backoffice gọi cùng API theo [ADR-0008](../adr/0008-storefront-and-backoffice.md).

## 1. Kiến trúc Backend (Modular Monolith)

Giữ một FastAPI, một PostgreSQL và một chuỗi Alembic (`0006` → … → `0011_erd_v7` → `0012_customer_notifications` → `0013_order_settlement` → `0014_inventory_stocktakes`). Mỗi bảng nghiệp vụ có đúng một module sở hữu thao tác ghi. Module khác gọi qua public service và dùng chung SQLAlchemy `Session` khi nằm trong cùng giao dịch. Không import router của module bên cạnh.

```text
backend/app/
├── api/            # health.py, internal.py, router.py
├── core/           # config, security, codes, web_origins, customer_mutation, service_auth, logging, exceptions
├── db/             # base.py, session.py, registry.py (46 ERD-v9 ORM models)
├── common/         # pagination.py
├── modules/
│   ├── auth/       # Phiên, OTP/reset challenge, OAuth khách hàng, dependencies
│   ├── users/      # Hồ sơ khách hàng, địa chỉ, yêu thích, hồ sơ nội bộ
│   ├── staff/      # Quản lý nhân sự STAFF, lời mời kích hoạt G03
│   ├── cart/       # Giỏ khách hàng và kiểm tra phiên bản
│   ├── catalog/    # Danh mục, thương hiệu, sản phẩm, SKU, ảnh sản phẩm
│   ├── media/      # Metadata ảnh F01, upload, kiểm soát PUBLIC_CATALOG / PRIVATE
│   ├── inventory/  # Tồn thực, giữ/nhả/xuất kho, sổ biến động, kiểm kê C01/C04/C05/C08/C09
│   ├── pricing/    # Quy tắc tính tiền VND nguyên, không ghi DB
│   ├── vouchers/   # Chương trình, đợt phát hành, ví voucher, giữ/dùng/hoàn lượt
│   ├── checkout/   # Điều phối báo giá và tạo đơn hàng nguyên tử
│   ├── orders/     # Đơn hàng, dòng hàng, lịch sử, phân công, state machine
│   ├── payments/   # Lần thử Stripe, webhook events, đối soát
│   ├── operations/ # Báo cáo và xử lý sự cố đơn hàng/kho F04
│   ├── notifications/ # Hàng đợi email D03, lịch sử gửi D04 và thông báo cá nhân D05
│   ├── reporting/  # Tổng thu theo kỳ, chỉ số hiện tại, xuất CSV
│   ├── chatbot/    # Chatbot tư vấn khách hàng và trợ lý quản trị
│   ├── support/    # Mô hình hội thoại hỗ trợ người thật ERD v9 (H01–H03)
│   └── audit/      # Nhật ký hệ thống F05 (ghi + tra cứu Admin)
├── integrations/   # oauth, gcs, mail, stripe, ollama, locations
├── jobs/           # outbox_dispatcher.py, order_expiry.py
└── main.py
```

### Cấu trúc chuẩn bên trong một module

Ví dụ tại `backend/app/modules/orders/`:

```text
orders/
├── __init__.py
├── models.py
├── schemas.py
├── repository.py
├── service.py
├── state_machine.py
├── customer_router.py
├── operations_router.py
├── admin_router.py
└── router.py
```

| Thành phần | Trách nhiệm |
|---|---|
| Router | HTTP, xác thực, kiểm tra quyền đầu vào và ánh xạ DTO |
| Schemas | Request, response và validation Pydantic |
| Service | Nghiệp vụ, kiểm tra quyền bản ghi, transaction và điều phối |
| Repository | Truy vấn và ghi SQLAlchemy (không tự commit) |
| Models | Ánh xạ ORM SQLAlchemy khớp PostgreSQL |
| State Machine | Quy tắc chuyển trạng thái và điều kiện hủy đơn an toàn |
| Integration | Giao tiếp dịch vụ bên ngoài (OAuth, GCS, Mailtrap, Stripe, Ollama, Locations) |
| Jobs | Tác vụ định kỳ và xử lý nền ngoài vòng đời HTTP (`outbox_dispatcher`, `order_expiry`) |

Không bắt buộc mọi module đều phải tạo đủ tất cả file; chỉ tạo file có trách nhiệm thực tế.

### Quyền sở hữu ghi theo module

| Module | Trách nhiệm ghi | Điểm phối hợp |
|---|---|---|
| `auth`, `users`, `staff` | Phiên, xác thực, hồ sơ khách/nội bộ, lời mời nhân viên | Hai danh tính tách biệt (`A01` vs `G02`). Staff do Admin mời. `notifications` nhận yêu cầu gửi thư |
| `cart` | `carts`, `cart_items` | Checkout gọi dịch vụ giỏ trong giao dịch tạo đơn. Giỏ không ghi kho hoặc giá. |
| `catalog`, `media` | Danh mục, thương hiệu, sản phẩm, SKU, ảnh sản phẩm, metadata ảnh | `catalog` tham chiếu `media_assets` hợp lệ, không tự chỉnh tồn hay tạo sự cố |
| `inventory` | Tồn thực, giữ, nhả, xuất, sổ biến động, phiếu kiểm kê và dòng phiếu (`C01`, `C04`, `C05`, `C08`, `C09`) | Staff gửi phiếu, Admin xét duyệt. Chỉ `inventory` cập nhật tồn và ghi sổ, khóa SKU theo ID tăng dần |
| `pricing` | Quy tắc tính tiền VND (`total_vnd`), không ghi DB | Dùng chung cho báo giá và đặt đơn từ dữ liệu đã xác minh |
| `vouchers` | Chương trình, đợt, người nhận, ví và bản ghi giữ/dùng | Cấp hàm đánh giá, giữ, dùng, hoàn lượt theo chủ đơn |
| `checkout` | Điều phối báo giá và đặt đơn (`compute_quote`, `create_order`) | Khóa SKU, kiểm tra giá/tồn, tạo đơn + gọi `inventory.reservations.reserve` + `vouchers.hold` trong 1 transaction |
| `orders` | Đơn, dòng hàng, lịch sử trạng thái, phân công | Trả hành động hợp lệ theo người dùng; tách `customer_router`, `operations_router`, `admin_router` |
| `payments` | Khoản thu COD, lần thử và đối soát Stripe, hoàn tiền (`D01`, `D02`, `D06`) | `POST /internal/v1/payment-events` xác thực OIDC service account; khi settle gọi `inventory.reservations.finish` và `vouchers.mark_voucher_used` |
| `operations` | Sự cố đơn hàng và chênh lệch kho (`F04`) | Staff báo sự cố đơn/kho; Admin tra cứu và đóng/giải quyết |
| `notifications`, `audit` | Hàng đợi email, lần gửi, thông báo cá nhân (`D03`, `D04`, `D05`) và nhật ký (`F05`) | Ghi yêu cầu gửi trong giao dịch. `jobs/outbox_dispatcher.py` gửi sau khi nhả khóa DB. Chỉ cập nhật `read_at` khi khách xác nhận đã đọc |
| `reporting` | Khoản thu đã xác nhận, đơn theo kỳ, tồn hiện tại và CSV | Dashboard và tệp xuất dùng `get_admin_summary`. Bàn giao `get_admin_chat_stats` cho kênh Admin. Đọc tồn qua dịch vụ kho |
| `chatbot`, `support` | Hội thoại AI và dữ liệu hỗ trợ người thật (`H01–H03`) | Chỉ dùng truy vấn được cấp quyền. Không tự thực thi SQL sinh từ mô hình AI |

### Luồng nghiệp vụ Checkout → Thanh toán → Xác nhận → Gửi thư

```mermaid
flowchart TD
    Checkout["Checkout (quote / create_order)"] --> Catalog["Catalog (verify SKU & list_price)"]
    Checkout --> Pricing["Pricing (total_vnd)"]
    Pricing --> Vouchers["Vouchers (evaluate / hold)"]
    Checkout --> Inventory["Inventory (reserve stock)"]
    Checkout --> Orders["Orders (create order & history)"]
    Orders --> Payments["Payments (CREATING -> Stripe Checkout)"]
    Payments --> StripeFn["Cloud Run Stripe Checkout Function"]
    StripeFn --> WebhookFn["Cloud Run Stripe Webhook Function"]
    WebhookFn -->|"OIDC Service Auth"| Settle["Payments (apply_verified_payment_event)"]
    Settle --> Orders
    Settle --> Inventory
    Settle --> Vouchers
    Settle --> Notifications["Notifications (D03 email_outbox)"]
    Settle --> Audit["Audit (F05 audit_logs)"]
    Notifications --> MailFn["Cloud Run Mailtrap Function"]
```

### Ranh giới giao dịch

- Checkout tạo đơn, giữ kho và giữ voucher trong một giao dịch PostgreSQL.
- Trước khi gọi mạng sang Stripe, lưu bản ghi `CREATING` + `idempotency_key` và commit để không giữ row lock qua mạng.
- Khi nhận webhook đã xác thực OIDC (hoặc Admin reconcile), khóa `orders` trước rồi `payments`, đối chiếu số tiền/trạng thái rồi mới ghi thanh toán, xuất kho (`CONSUME`), đánh dấu voucher `USED`, ghi lịch sử và xếp hàng email trong một giao dịch.
- Hủy đơn hoặc job hết hạn (`jobs/order_expiry.py`) kiểm tra `state_machine.is_safe_to_cancel` rồi mới nhả giữ kho (`RELEASE`) và hoàn lượt voucher.

- `orders/repository.py` đọc theo lô cho danh sách đơn. `checkout/schemas.py` và `payments/schemas.py` sở hữu hợp đồng đầu vào tương ứng. `operations/models.py` quản lý bản ghi sự cố vận hành.
- Chỉ xác nhận Stripe TEST khi khớp môi trường, đơn, giao dịch, phiên, số tiền VND và trạng thái đã trả. Phản hồi không rõ kết quả cần đối soát. Trình duyệt quay lại trang kết quả không phải bằng chứng đã thu tiền.

## 2. Kiến trúc Frontend (Hai ứng dụng độc lập)

Giữ hai ứng dụng React/Vite độc lập trong `frontend/` theo [ADR-0008](../adr/0008-storefront-and-backoffice.md). Storefront và Backoffice không import trực tiếp mã nguồn của nhau; mọi phần dùng chung đi qua `packages/@veloaxis/*`.

```text
frontend/
├── apps/
│   ├── storefront/
│   │   └── src/
│   │       ├── app/
│   │       ├── layouts/
│   │       ├── pages/
│   │       │   ├── storefront/
│   │       │   ├── auth/
│   │       │   ├── account/
│   │       │   └── checkout/
│   │       ├── features/
│   │       │   ├── auth/
│   │       │   ├── account/
│   │       │   ├── catalog/
│   │       │   ├── cart/
│   │       │   ├── checkout/
│   │       │   ├── orders/      # api/, components/, hooks/, index.ts
│   │       │   ├── vouchers/
│   │       │   └── chatbot/
│   │       ├── shared/
│   │       ├── assets/
│   │       └── styles/
│   │
│   └── backoffice/
│       └── src/
│           ├── app/
│           ├── layouts/
│           ├── pages/
│           │   ├── auth/
│           │   ├── staff/
│           │   └── admin/       # DashboardPage, OrdersPage, VouchersPage, StaffPage, AssistantPage, CatalogProducts, CatalogTaxonomy
│           ├── features/
│           ├── shared/
│           └── styles/
│
├── packages/
│   ├── api-client/
│   ├── config/
│   ├── design-tokens/
│   ├── domain/
│   ├── ui/
│   └── utils/
├── package.json
└── package-lock.json
```

### Cấu trúc chuẩn một Feature

Ví dụ `apps/storefront/src/features/orders/`:

```text
features/orders/
├── api/
│   ├── accountApi.ts
│   ├── localRepository.ts
│   ├── queries.ts
│   └── repository.ts
├── components/
│   ├── OrderActions.tsx
│   ├── OrderInfo.tsx
│   ├── Reorder.tsx
│   └── orders.css
├── hooks/
│   └── useOrders.ts
└── index.ts
```

### Quy tắc phân chia Frontend

| Thành phần | Quy định |
|---|---|
| `pages/` | Mỗi màn hình một entry, ghép các component và feature |
| `features/` | Đóng gói nghiệp vụ theo miền (`api/`, `components/`, `hooks/`, `index.ts`) |
| `components/` | Tập trung hiển thị và tương tác, không giữ luồng API phức tạp |
| `hooks/` | Quản lý trạng thái, TanStack Query và điều phối |
| `api/` | Gọi FastAPI qua `@veloaxis/api-client` (kiểu sinh từ OpenAPI) |
| `shared/` | Dùng chung trong nội bộ một ứng dụng |
| `packages/` | Dùng chung giữa Storefront và Backoffice; không chứa phiên hay fixture vận hành |
| `design-tokens/` | Màu sắc, typography, spacing, form base dùng chung |

Các màn hình luôn phân biệt rõ trạng thái đang tải, rỗng, lỗi tải (`ErrorState` + nút thử lại), từ chối quyền và thành công — không nuốt lỗi API thành mảng rỗng. Khi đăng xuất hoặc đổi tài khoản phải xóa cache riêng của phiên trước.

Xem [ma trận phân quyền API](api-permissions.md) để đối chiếu toàn bộ các thao tác FastAPI theo vai trò và phạm vi.
