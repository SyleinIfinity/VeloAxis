# VeloAxis — Project Documentation

Tài liệu dự án Shop xe đạp và phụ kiện của nhóm Băng Đảng Hai Bánh.

## Phân công backend hiện tại

**Deadline 1** · **18h00 ngày 29/12/2026** (giờ Việt Nam)

Mỗi nhiệm vụ bên dưới ghi đầy đủ phạm vi, thứ tự thực hiện, cách phối hợp và tiêu chí nghiệm thu. Khi hoàn thành, dùng [mẫu báo cáo](team/report/README.md) và giữ số nhiệm vụ của mình.

| Nhiệm vụ | Phụ trách |
|---|---|
| Sản phẩm, SKU và ảnh trên GCS | [Huỳnh Minh Dũng · 05](team/mission/05-huynh-minh-dung.md) |
| Hồ sơ khách hàng và quản lý tài khoản | [Trần Nguyễn Thanh Dương · 03](team/mission/03-tran-nguyen-thanh-duong.md) |
| Kho hàng, kiểm kê và báo cáo quản trị | [Phan Văn Khánh · 05](team/mission/05-phan-van-khanh.md) |
| Voucher, email và thông báo cá nhân | [Võ Hoàng Định · 05](team/mission/05-vo-hoang-dinh.md) |
| Giỏ hàng, đặt hàng, thanh toán và vận hành đơn | [Nguyễn Lương Bin · 03](team/mission/03-nguyen-luong-bin.md) |

## Phân công Storefront và tư vấn khách hàng

| Người phụ trách | Nhiệm vụ và thứ tự thực hiện | Báo cáo |
|---|---|---|
| Nguyễn Thành Mạnh | [02 · Chatbot AI và tư vấn trực tiếp](team/mission/02-nguyen-thanh-manh.md) · **P0** tách phiên chat khi đổi khách. Hoàn thiện gợi ý theo SKU và ưu đãi công khai, hàng chờ Staff và trợ lý Admin. | `02-nguyen-thanh-manh-rp.md` |
| Nguyễn Thành Mạnh | [03 · Giao diện Storefront](team/mission/03-nguyen-thanh-manh.md) · **P1** [hồ sơ chỉ đọc và nút chỉnh sửa](team/mission/03-nguyen-thanh-manh.md#ho-so), avatar, mật khẩu, địa chỉ, [tab Lịch sử và nút theo dõi đơn](team/mission/03-nguyen-thanh-manh.md#don-hang), điều hướng, trang chủ và chọn đúng SKU. | `03-nguyen-thanh-manh-rp.md` |
| Nguyễn Lương Bin | [04 · Khuyến mãi, ví voucher và thông báo](team/mission/04-nguyen-luong-bin.md) · Đã ghép vào `dev` qua #37. Giữ chuông, hộp thư, ví và đường dẫn lọc theo đợt. | [Báo cáo 04 của Bin](team/report/04-nguyen-luong-bin-rp.md) |
| Trần Nguyễn Thanh Dương | [04 · Giỏ hàng, đặt hàng và theo dõi đơn](team/mission/04-tran-nguyen-thanh-duong.md) · Đã ghép vào `dev` qua #38. Giữ đồng bộ giỏ, chọn người nhận, ví tại checkout, báo giá, thanh toán và theo dõi đơn. | [Báo cáo 04 của Dương](team/report/04-tran-nguyen-thanh-duong-rp.md) |

Mốc đối chiếu là `dev` tại `7326509` ngày 30/12/2026. Sau #38, Mạnh nhận phần giao diện hồ sơ và hai thay đổi ở Đơn hàng của tôi trong Mission 03. Khánh xử lý backend cho quy tắc email và lọc nhóm trạng thái. Giữ các điểm gắn chat, chuông và giỏ trên khung trang chung. Đối chiếu cả hai báo cáo 04 khi kiểm tra luồng đổi tài khoản và mua hàng.

Mỗi nhiệm vụ có nhánh, PR vào `dev` và [báo cáo](team/report/README.md) riêng. Chưa chốt hạn mới.

## Thiết kế ngày 26/12/2026

Phạm vi triển khai tiếp theo gồm [quyền User, Staff, Admin và voucher](requirements/roles-and-vouchers.md), [chuẩn hóa DB & voucher của Khánh](team/mission/04-phan-van-khanh.md), [API & trang Khuyến mãi của Định](team/mission/04-vo-hoang-dinh.md), [API Sản phẩm & nối FE của Dũng](team/mission/04-huynh-minh-dung.md), [Storefront và dữ liệu thật](development/catalog-data.md) cùng [thanh toán FastAPI và Stripe](architecture/integration-design.md#4-stripe-checkout). Đây là thiết kế đích. Các nhiệm vụ, báo cáo và mockup cũ phản ánh từng thời điểm.

Xem thêm [quyền hiện có và quyền dự kiến](architecture/api-permissions.md), [phân chia module](architecture/module-boundaries.md) và [vận hành worker](development/deployment-guide.md#worker-và-tài-nguyên-tĩnh).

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
| [roles-and-vouchers.md](requirements/roles-and-vouchers.md) | Ma trận quyền, mời nhân viên, chương trình, phát hành và giữ lượt voucher |
| [business-rules.md](requirements/business-rules.md) | Quy tắc nghiệp vụ |
| [business-processes.md](requirements/business-processes.md) | Quy trình nghiệp vụ |
| [non-functional-requirements.md](requirements/non-functional-requirements.md) | Yêu cầu phi chức năng |

## 3. Architecture

| Tài liệu | Nội dung |
|---|---|
| [system-architecture.md](architecture/system-architecture.md) | Kiến trúc tổng thể |
| [backend-architecture.md](architecture/backend-architecture.md) | Kiến trúc Backend |
| [frontend-architecture.md](architecture/frontend-architecture.md) | Kiến trúc Frontend |
| [database-design.md](architecture/database-design.md) | Thiết kế cơ sở dữ liệu (ERD v9 · 46 bảng · 91 FK · 504 cột) |
| [ERD-v9.md](architecture/erd-v9/ERD-v9.md) | Đặc tả chi tiết & [Sơ đồ ERD-v9.png](architecture/erd-v9/ERD-v9.png) |
| [module-boundaries.md](architecture/module-boundaries.md) | Phân chia module Backend (Modular Monolith) và hai ứng dụng Frontend |
| [api-permissions.md](architecture/api-permissions.md) | Ma trận quyền các thao tác FastAPI theo vai trò, phiên và tài nguyên |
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
| [0007-staff-and-vouchers.md](adr/0007-staff-and-vouchers.md) | Vai trò Staff và voucher theo đợt |
| [0008-storefront-and-backoffice.md](adr/0008-storefront-and-backoffice.md) | Tách hai ứng dụng Storefront và Backoffice trên cùng API |

## 5. Design

| Tài liệu | Nội dung |
|---|---|
| [README.md](design/README.md) | Phạm vi UI/UX, trạng thái đề xuất và quy ước triển khai |
| [design-system.md](design/design-system.md) | Nhận diện, màu sắc, typography, component và responsive |
| [storefront-design.md](design/storefront-design.md) | Màn hình cửa hàng, tài khoản, checkout và User Chatbot |
| [admin-design.md](design/admin-design.md) | Admin và Staff, nhân viên, phân công đơn, SKU, kho và vận hành voucher |
| [Danh mục mockup](design/README.md#2-danh-mục-mockup) | Bốn mẫu bố cục gồm Trang chủ, Xe đạp, Chi tiết xe đạp và Đăng nhập |

## 6. Development

| Tài liệu | Nội dung |
|---|---|
| [local-setup.md](development/local-setup.md) | Thiết lập môi trường phát triển |
| [coding-standards.md](development/coding-standards.md) | Quy chuẩn lập trình |
| [git-workflow.md](development/git-workflow.md) | Quy trình làm việc với Git |
| [database-migration.md](development/database-migration.md) | Quản lý migration và dữ liệu |
| [catalog-data.md](development/catalog-data.md) | Bàn giao Storefront, nhập sản phẩm thật và thử Stripe Sandbox |
| [deployment-guide.md](development/deployment-guide.md) | Quy trình triển khai hệ thống |

## 7. Other Documentation

Bổ sung theo tiến độ dự án.

| Thư mục | Nội dung |
|---|---|
| `testing/` | Kế hoạch, kịch bản và kết quả kiểm thử |
| `team/` | Phân công frontend Storefront · [Huỳnh Minh Dũng](team/mission/01-huynh-minh-dung.md) · [Võ Hoàng Định](team/mission/01-vo-hoang-dinh.md) |
| `team/` | Đăng nhập, đăng ký (FE + BE), hồ sơ và API sản phẩm · [Huỳnh Minh Dũng · 03](team/mission/03-huynh-minh-dung.md) · [04 (API Sản phẩm & nối FE)](team/mission/04-huynh-minh-dung.md) |
| `team/` | Võ Hoàng Định · [03 (Tài khoản và đơn hàng)](team/mission/03-vo-hoang-dinh.md) · [04 (API & trang Khuyến mãi)](team/mission/04-vo-hoang-dinh.md) · [05 (Voucher, email và thông báo)](team/mission/05-vo-hoang-dinh.md) · [06 (Soạn dữ liệu và nhập thương hiệu, danh mục qua Backoffice)](team/mission/06-vo-hoang-dinh.md) |
| `team/pages/` | Ảnh chụp giao diện mẫu tham chiếu từ bản lab (`01-home.png` – `21-admin-orders.png`) |
| `team/` | Trần Nguyễn Thanh Dương · [01 (Đặt hàng và kết quả thanh toán)](team/mission/01-tran-nguyen-thanh-duong.md) · [02 (Xe đạp, phụ kiện, khuyến mãi, giỏ và checkout)](team/mission/02-tran-nguyen-thanh-duong.md) · [03 (Hồ sơ và quản lý tài khoản)](team/mission/03-tran-nguyen-thanh-duong.md) · [04 (Giỏ, đặt hàng và theo dõi đơn)](team/mission/04-tran-nguyen-thanh-duong.md) |
| `team/` | Nguyễn Lương Bin · [01 (Tài khoản và đơn hàng)](team/mission/01-nguyen-luong-bin.md) · [02 (Đăng ký OTP, liên kết Social, quản lý mật khẩu)](team/mission/02-nguyen-luong-bin.md) · [03 (API giỏ, đơn và thanh toán)](team/mission/03-nguyen-luong-bin.md) · [04 (Khuyến mãi, ví và thông báo)](team/mission/04-nguyen-luong-bin.md) |
| `team/` | Nguyễn Thành Mạnh · [01 (Cơ sở dữ liệu)](team/mission/01-nguyen-thanh-manh.md) · [02 (Chatbot AI và tư vấn trực tiếp)](team/mission/02-nguyen-thanh-manh.md) · [03 (Tài khoản, đơn hàng, điều hướng và sản phẩm)](team/mission/03-nguyen-thanh-manh.md) |
| `team/` | Đỗ Thành An · Thiết kế trước khi tách Backoffice · [01 (Khung Admin)](team/mission/01-do-thanh-an.md) · [02 (Danh mục và thương hiệu)](team/mission/02-do-thanh-an.md) · [03 (Sản phẩm)](team/mission/03-do-thanh-an.md) |
| `team/` | Đỗ Thành An · Giao diện Admin dùng API và dữ liệu thật · [04 (Khung, đơn hàng và khách hàng)](team/mission/04-do-thanh-an.md) → [05 (Hàng hóa, ảnh và kho)](team/mission/05-do-thanh-an.md) → [06 (Vận hành, voucher và báo cáo)](team/mission/06-do-thanh-an.md) |
| `team/` | Hạ tầng, Cloud Run & CSDL · [Phan Văn Khánh · 01](team/mission/01-phan-van-khanh.md) · [02 (Mail Function)](team/mission/02-phan-van-khanh.md) · [03 (Stripe Functions)](team/mission/03-phan-van-khanh.md) · [04 (Chuẩn hóa DB & Voucher)](team/mission/04-phan-van-khanh.md) |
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
