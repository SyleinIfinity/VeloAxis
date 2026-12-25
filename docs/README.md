# VeloAxis — Project Documentation

Tài liệu dự án Shop xe đạp và phụ kiện của nhóm Băng Đảng Hai Bánh.

## 1. Course

| Tài liệu | Nội dung |
|---|---|
| [final-project-requirements.md](course/final-project-requirements.md) | Yêu cầu đồ án cuối kỳ |
| [assessment-criteria.md](course/assessment-criteria.md) | Tiêu chí đánh giá |
| [course-notes.md](course/course-notes.md) | Kiến thức trọng tâm của môn học |

## 2. Requirements

| Tài liệu | Nội dung |
|---|---|
| [project-scope.md](requirements/project-scope.md) | Phạm vi dự án |
| [functional-requirements.md](requirements/functional-requirements.md) | Yêu cầu chức năng |
| [business-rules.md](requirements/business-rules.md) | Quy tắc nghiệp vụ |
| [business-processes.md](requirements/business-processes.md) | Quy trình nghiệp vụ |
| [non-functional-requirements.md](requirements/non-functional-requirements.md) | Yêu cầu phi chức năng |

## 3. Architecture

| Tài liệu | Nội dung |
|---|---|
| [system-architecture.md](architecture/system-architecture.md) | Kiến trúc tổng thể |
| [backend-architecture.md](architecture/backend-architecture.md) | Kiến trúc Backend |
| [frontend-architecture.md](architecture/frontend-architecture.md) | Kiến trúc Frontend |
| [database-design.md](architecture/database-design.md) | Thiết kế cơ sở dữ liệu |
| [api-design.md](architecture/api-design.md) | Thiết kế API |
| [integration-design.md](architecture/integration-design.md) | Tích hợp dịch vụ bên ngoài |
| [chatbot-design.md](architecture/chatbot-design.md) | Thiết kế chatbot User và Admin |
| [infrastructure-design.md](architecture/infrastructure-design.md) | Hạ tầng, IaC và CI/CD |

## 4. Architecture Decision Records

| Tài liệu | Nội dung |
|---|---|
| [README.md](adr/README.md) | Mục lục, trạng thái và quy tắc quản lý ADR |
| [0001-monorepo-and-modular-monolith.md](adr/0001-monorepo-and-modular-monolith.md) | Lựa chọn kiến trúc Monorepo |
| [0002-cloud-deployment-strategy.md](adr/0002-cloud-deployment-strategy.md) | Chiến lược triển khai Google Cloud |
| [0003-shared-postgresql-and-gcs.md](adr/0003-shared-postgresql-and-gcs.md) | PostgreSQL và GCS dùng chung |
| [0004-session-based-authentication.md](adr/0004-session-based-authentication.md) | Chiến lược xác thực và quản lý phiên |
| [0005-serverless-integrations.md](adr/0005-serverless-integrations.md) | Stripe và Mailtrap Serverless |
| [0006-shared-ai-inference.md](adr/0006-shared-ai-inference.md) | AI inference dùng chung cho hai chatbot |

## 5. Design

| Tài liệu | Nội dung |
|---|---|
| [README.md](design/README.md) | Phạm vi UI/UX, trạng thái đề xuất và quy ước triển khai |
| [design-system.md](design/design-system.md) | Nhận diện, màu sắc, typography, component và responsive |
| [storefront-design.md](design/storefront-design.md) | Màn hình cửa hàng, tài khoản, checkout và User Chatbot |
| [admin-design.md](design/admin-design.md) | 9 đường dẫn Admin, form sản phẩm, giá và kho theo SKU, xử lý đơn, Dashboard, trợ lý AI và ca thử local |
| [Danh mục mockup](design/README.md#2-danh-mục-mockup) | Bốn mẫu bố cục gồm Trang chủ, Xe đạp, Chi tiết xe đạp và Đăng nhập |

## 6. Development

| Tài liệu | Nội dung |
|---|---|
| [local-setup.md](development/local-setup.md) | Thiết lập môi trường phát triển |
| [coding-standards.md](development/coding-standards.md) | Quy chuẩn lập trình |
| [git-workflow.md](development/git-workflow.md) | Quy trình làm việc với Git |
| [database-migration.md](development/database-migration.md) | Quản lý migration và dữ liệu |
| [deployment-guide.md](development/deployment-guide.md) | Quy trình triển khai hệ thống |

## 7. Other Documentation

Bổ sung theo tiến độ dự án.

| Thư mục | Nội dung |
|---|---|
| `testing/` | Kế hoạch, kịch bản và kết quả kiểm thử |
| `team/` | Phân công frontend Storefront · [Huỳnh Minh Dũng](team/mission/01-huynh-minh-dung.md) · [Võ Hoàng Định](team/mission/01-vo-hoang-dinh.md) |
| `team/` | Đăng nhập, đăng ký (FE + BE) và hồ sơ tài khoản · [Huỳnh Minh Dũng · 03](team/mission/03-huynh-minh-dung.md) |
| `team/` | Hoàn thiện trang tài khoản & backend (địa chỉ, đơn hàng, yêu thích) · [Võ Hoàng Định · 03](team/mission/03-vo-hoang-dinh.md) |
| `team/pages/` | Ảnh chụp giao diện mẫu tham chiếu từ bản lab (`01-home.png` – `21-admin-orders.png`) |
| `team/` | Đặt hàng và kết quả thanh toán · [Trần Nguyễn Thanh Dương · 01](team/mission/01-tran-nguyen-thanh-duong.md) · [02 (Xe đạp, Phụ kiện, Khuyến mãi, Giỏ hàng, Checkout)](team/mission/02-tran-nguyen-thanh-duong.md) |
| `team/` | Tài khoản và đơn hàng · [Nguyễn Lương Bin · 01](team/mission/01-nguyen-luong-bin.md) · [02 (Đăng ký OTP, liên kết Social, quản lý mật khẩu)](team/mission/02-nguyen-luong-bin.md) |
| `team/` | Cơ sở dữ liệu & Chatbot RAG · [Nguyễn Thành Mạnh · 01](team/mission/01-nguyen-thanh-manh.md) · [02 (Chatbot bán hàng & Admin RAG)](team/mission/02-nguyen-thanh-manh.md) |
| `team/` | Phân công frontend Admin · [Đỗ Thành An · 01](team/mission/01-do-thanh-an.md) · [02 (Gộp Danh mục & Thương hiệu)](team/mission/02-do-thanh-an.md) · [03 (Redesign Sản phẩm)](team/mission/03-do-thanh-an.md) · [04 (Redesign Đơn hàng)](team/mission/04-do-thanh-an.md) |
| `team/` | Phân công Ollama và chatbot P0 · [Phan Văn Khánh](team/mission/01-phan-van-khanh.md) |
| [`team/report/`](team/report/README.md) | Báo cáo từng nhiệm vụ theo [mẫu chung](team/report/README.md) · [Báo cáo 01 của Võ Hoàng Định](team/report/01-vo-hoang-dinh-rp.md) |
| `report/` | Báo cáo đồ án cuối kỳ |

## 8. Reading Guide

Thứ tự tiếp cận dự án:

1. `course/` — Nắm yêu cầu của giảng viên.
2. `requirements/` — Hiểu phạm vi và nghiệp vụ.
3. `architecture/` — Hiểu thiết kế hệ thống.
4. `adr/` — Hiểu lý do và trạng thái các quyết định kiến trúc.
5. [`design/`](design/README.md) — Xem Design System, đặc tả màn hình và mockup trước khi triển khai giao diện.
6. `development/` — Thiết lập môi trường và thực hiện phát triển.

Tham khảo [knowledge/](../knowledge/README.md) để bổ sung kiến thức nghiệp vụ và kỹ thuật theo từng nhiệm vụ.

## 9. Documentation Rules

- `course/` xác định yêu cầu và tiêu chí của môn học.
- `requirements/` xác định hệ thống cần làm gì.
- `architecture/` xác định hệ thống được thiết kế như thế nào.
- `adr/` ghi nhận lý do, phương án thay thế và hệ quả của các quyết định kiến trúc.
- `design/` xác định cách trình bày và tương tác của giao diện theo Requirements và Architecture. Mockup dùng để tham chiếu bố cục.
- `development/` xác định cách phát triển và triển khai.
- Khi giao việc, rà soát báo cáo nhiệm vụ trước và báo cáo của người bàn giao phần liên quan. Trong **Đọc trước**, nêu rõ cần đọc báo cáo nào của ai, vì sao và kèm liên kết. Nếu chưa có, chỉ dẫn tới nhiệm vụ hoặc tài liệu thay thế.
- Ghi tên báo cáo cần nộp theo đúng số nhiệm vụ hiện tại. Ví dụ, `02-vo-hoang-dinh.md` → `02-vo-hoang-dinh-rp.md`.
- Lưu phân công trong [team/mission/](team/mission/) và báo cáo trong [team/report/](team/report/README.md). Nếu cần ghi tạm kế hoạch thực hiện nhiệm vụ trong `docs/`, hãy xóa trước khi commit hoặc bàn giao. Không lưu bản sao ở nơi khác trong repo.
- Đính kèm ảnh minh chứng trực tiếp vào PR. Không đưa ảnh bàn giao vào repo.
- `knowledge/` cung cấp kiến thức tham khảo, không thay thế yêu cầu hoặc thiết kế đã thống nhất.
- Mọi thay đổi về nghiệp vụ, API, cơ sở dữ liệu và kiến trúc phải cập nhật tài liệu tương ứng trong cùng Pull Request.
- Thay đổi quyết định kiến trúc đã chốt phải có ADR mới và cập nhật trạng thái ADR cũ.
- Không tự áp dụng các quyết định còn ở trạng thái Proposed khi chưa được duyệt.
- Không lưu thông tin xác thực, API Key, mật khẩu hoặc dữ liệu nhạy cảm trong tài liệu.
- Không lặp lại nội dung giữa các file; sử dụng liên kết Markdown để tham chiếu.
