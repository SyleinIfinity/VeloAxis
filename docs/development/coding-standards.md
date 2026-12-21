# Coding Standards

## 1. Quy tắc chung

- Requirements v0.2 xác định nghiệp vụ; Architecture xác định ranh giới và contract. Nếu mâu thuẫn, báo nhóm trưởng, không tự đổi schema, trạng thái hoặc scope.
- Mỗi thay đổi giải quyết một nhiệm vụ, ưu tiên P0; không thêm công nghệ hoặc P1 ngoài phạm vi.
- Đặt tên tiếng Anh có nghĩa; nội dung UI tiếng Việt, tiền VND. Không lặp logic price, stock, payment, reporting.
- Không commit secret, .env, dữ liệu thật, DB dump, file generated tạm, node_modules, .venv hoặc log. Commit lockfile, migration, OpenAPI/TS client generated theo quy ước.

## 2. Backend

| Hạng mục | Quy chuẩn |
|---|---|
| Module | backend/app/modules/<domain>/; router, schemas, models, repository, service theo nhu cầu |
| Router | HTTP, Pydantic, auth/ownership; không viết nghiệp vụ dài |
| Service | Business rules, transaction, phối hợp public service khác |
| Repository | Truy vấn SQLAlchemy, không tự commit |
| Model | Bám database-design.md và Alembic; không tạo bảng lúc app start |
| Naming | snake_case cho biến/hàm/file, PascalCase class, UPPER_CASE hằng số/enum |
| Quality | Type hints, Ruff, pytest; cấu hình lint/format thống nhất |

Một session/request hoặc job; service quản lý commit/rollback. Không giữ DB transaction trong lúc gọi Stripe, Mailtrap, GCS, AI. Sử dụng query tham số hóa, khóa và idempotency theo thiết kế. Không tự ghi dữ liệu module khác.

## 3. Frontend

- Khi làm [UI Admin](../design/admin-design.md), kiểm tra cả danh sách và chi tiết sau thao tác. Tách dữ liệu mẫu local khỏi luồng tích hợp và ghi rõ phần mô phỏng trong báo cáo.
- TypeScript strict; PascalCase component, camelCase biến/hàm/hook; colocate theo feature, shared chỉ khi dùng chung.
- Route/layout theo quyền; API từ generated client, TanStack Query quản lý server state, React Hook Form/Zod cho form.
- Không tính giá authoritative, quyết định đã thanh toán, phân quyền hoặc tồn khả dụng từ frontend.
- Clear private cache khi logout/chuyển user; tách User/Admin Chatbot. Không lưu session token trong localStorage.
- Loading/empty/error, form validation, mobile/keyboard/focus; kiểm tra lại price/tồn khi Checkout thay đổi.
- ESLint, Prettier, Vitest; Playwright cho luồng xuyên hệ thống.

## 4. API và tích hợp

- Public/user/admin prefix /api/v1; /internal/v1 chỉ service caller đã xác thực, không proxy từ frontend.
- UUID, VND integer, timestamp UTC ISO 8601, enum uppercase. Lỗi theo {code, message, details?, request_id}; null/optional nhất quán.
- Contract FastAPI/Pydantic → OpenAPI → TS client; cập nhật cả producer/consumer. Không sửa generated code thủ công.
- Functions dùng JSON Schema v1 trong contracts/commands, contracts/events; dependency riêng; không import code Backend hay truy cập DB.
- GCS chỉ lưu ảnh; DB lưu metadata. Không lưu signed URL vào DB. Log loại bỏ token/secret/thông tin thẻ, dữ liệu nhạy cảm.
- Kiểm tra quyền ở Backend; không dùng role/giá/SQL thô từ client hoặc LLM. Mutation yêu cầu CSRF nếu dùng cookie session; webhook xác thực riêng.

## 5. Kiểm thử tối thiểu

| Thay đổi | Test bắt buộc |
|---|---|
| Business rule | Unit cho luồng đúng, lỗi, biên |
| DB/transaction | Integration PostgreSQL cô lập, constraint, rollback |
| API | Request hợp lệ/sai, 401/403/404/409, ownership |
| Provider | Contract + mock lỗi timeout, retry, lặp |
| UI | Form, loading/error, quyền điều hướng; E2E luồng chính |
| Migration | Nâng cấp từ DB trống và schema trước |

Không cho test CI dùng shared dev/demo credentials. Nghiệm thu theo mã FR/BR/AT liên quan trong Requirements; không tuyên bố pass khi chưa chạy.

## 6. Quy tắc AI Coding Agent

AGENTS.md ở repo root quy định các nguyên tắc sau; tạo thêm file phạm vi app chỉ khi thực sự cần.

1. Đọc Requirements và Architecture đúng phần nhiệm vụ, sau đó dùng knowledge khi cần.
2. Chỉ sửa module/file liên quan; không tự tái cấu trúc toàn repo, đổi dependency, scope, schema hoặc contracts chưa duyệt.
3. Không ghi secret hoặc thực thi lệnh reset, migration shared, deploy, Terraform apply khi chưa được giao quyền.
4. Bổ sung test, chạy kiểm tra phù hợp, báo file thay đổi và lỗi/chưa kiểm chứng.
5. Thành viên review và hiểu code do AI tạo; chịu trách nhiệm về PR của mình.
