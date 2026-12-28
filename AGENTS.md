# AGENTS.md — VeloAxis

Áp dụng cho toàn repository. Chỉ thực hiện phạm vi nhiệm vụ được giao; ưu tiên P0.

## 1. Document Context

Đọc tài liệu liên quan trước khi sửa code, không nạp toàn bộ kho kiến thức nếu không cần.

| Nhiệm vụ | Tài liệu chính |
|---|---|
| Nghiệp vụ | [Requirements](docs/requirements/project-scope.md), FR, BR, BP, AT liên quan |
| Backend / Frontend | [Architecture](docs/architecture/system-architecture.md), [Module Boundaries](docs/architecture/module-boundaries.md) và thiết kế thành phần |
| Database | [Database Design](docs/architecture/database-design.md), [ERD v7](docs/architecture/erd-v7/ERD-v7.md), [Migration](docs/development/database-migration.md) |
| API / tích hợp | [API Design](docs/architecture/api-design.md), [API Permissions](docs/architecture/api-permissions.md), [Integration Design](docs/architecture/integration-design.md) |
| AI | [Chatbot Design](docs/architecture/chatbot-design.md) |
| Hạ tầng / deploy | [Infrastructure Design](docs/architecture/infrastructure-design.md), [Deployment](docs/development/deployment-guide.md) |
| Quy chuẩn | [Coding Standards](docs/development/coding-standards.md), [Git Workflow](docs/development/git-workflow.md) |

- [Course](docs/course/final-project-requirements.md) là ràng buộc môn học. Requirements xác định nghiệp vụ; Architecture xác định thiết kế.
- Kiểm tra [ADR](docs/adr/README.md); không tự áp dụng quyết định Proposed. Báo mâu thuẫn hoặc quyết định chưa duyệt.
- [Knowledge](knowledge/README.md) chỉ dùng tham khảo, không thay contract đã chốt.

Khi giao việc, đọc các báo cáo liên quan trong `docs/team/report/`, gồm nhiệm vụ trước của người nhận và phần bàn giao của người phụ trách công việc liên quan. Trong mục **Đọc trước** của nhiệm vụ, ghi tác giả, số nhiệm vụ, liên kết và nội dung cần đối chiếu. Nếu chưa có báo cáo, dẫn tới nhiệm vụ hoặc tài liệu thay thế. Ghi rõ tên file báo cáo cần nộp.

## 2. Architecture Boundaries

- Một FastAPI Modular Monolith phục vụ hai React SPA theo [ADR-0008](docs/adr/0008-storefront-and-backoffice.md). Storefront dành cho khách hàng, Backoffice cho Staff và Admin. Hai app chỉ chia sẻ mã qua `frontend/packages/`. Stripe và Mailtrap qua serverless.
- Backend sở hữu nghiệp vụ, quyền, giá, tồn kho, đơn hàng và transaction. Router xử lý HTTP; service xử lý nghiệp vụ; repository không tự commit.
- Module trao đổi qua public service; deployable trao đổi qua contract versioned, không import source lẫn nhau.
- Functions và AI không truy cập DB trực tiếp. Hai chatbot tách scope/lịch sử, chung inference; tool truy vấn chỉ đọc theo quyền, không chạy SQL do model sinh.
- API public/user/admin dùng /api/v1; /internal/v1 dành cho service đã xác thực, không proxy từ frontend.
- PostgreSQL lưu dữ liệu và metadata ảnh; GCS lưu object, không lưu signed URL như định danh ảnh.

## 3. Change Rules

- Đọc code hiện có; thay đổi nhỏ, đúng module; không tự đổi stack, dependency, schema, contract, phạm vi hoặc quy chuẩn.
- Dùng TypeScript strict, Python type hints; tuân thủ naming và lint đã cấu hình.
- Dùng chung logic giá/tồn/báo cáo; không tin quyền, giá hoặc trạng thái thanh toán từ client.
- Schema thay đổi qua một lịch sử Alembic; test migration trên DB cô lập, không tự tạo bảng khi app start.
- Sinh lại OpenAPI/TypeScript client khi contract thay đổi; không sửa generated code thủ công.
- Cập nhật tài liệu tương ứng cùng thay đổi; không sao chép tài liệu thành code hoặc prompt dài.

## 4. Safety

- Không đọc/lộ hoặc commit secrets; chỉ dùng env example và quyền được cấp.
- Không reset shared dev/demo, không tự chạy migration shared, seed shared, deploy, Terraform apply hoặc thay đổi IAM khi chưa có quyền và phê duyệt.
- Không mở public DB/Uvicorn hoặc nới bảo mật để sửa lỗi kết nối.
- Không giữ transaction DB khi gọi provider; không suy thanh toán thành công từ redirect; không retry mù khi kết quả chưa rõ.
- Không sử dụng dữ liệu khách thật, tiền thật hoặc credentials dev/demo trong test/CI.

## 5. Verification & Handoff

- Kế hoạch nhiệm vụ chỉ được ghi tạm trong `docs/`. Xóa trước khi commit hoặc bàn giao, không để lại ở bất kỳ thư mục nào trong repo.
- Khi viết báo cáo nhiệm vụ, dùng [mẫu báo cáo](docs/team/report/README.md) và giữ nguyên số nhiệm vụ đang làm (`02-ho-ten.md` → `02-ho-ten-rp.md`). Đính kèm ảnh minh chứng vào PR khi cần, không lưu trong repo.

- Dùng lệnh hiện có trong Makefile (`make help`, `make contracts-check`, `make test-functions`, `make test-web-split`, `make check`); không giả định target chưa triển khai đã chạy. Xem [Local Setup](docs/development/local-setup.md).
- Duy trì xanh toàn bộ bộ test khóa kiến trúc & hợp đồng (`test_architecture_rules.py`, `test_api_contracts.py`, `test_api_permissions.py`, `test_serverless_contracts.py`, `test_env_config.py`, `test_ci_cd_configs.py`, `test_transactions.py`) cùng kiểm thử FR/BR/AT, lint, build và migration theo phạm vi.
- Không báo pass khi chưa chạy; ghi rõ blocker, rủi ro và phần chưa kiểm chứng.
- Khi hoàn thành: tóm tắt thay đổi, file chính, kết quả kiểm tra và việc còn lại. Không tự commit/push/deploy nếu không được yêu cầu.
