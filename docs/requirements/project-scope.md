# VeloAxis — Project Scope

**Phiên bản 0.3 · 26/12/2026** · Thiết kế đích cho các nhiệm vụ tiếp theo. [Ma trận quyền, nhân sự và voucher](roles-and-vouchers.md) quy định phạm vi giữa các vai trò.
**Đề tài:** Website bán xe đạp và phụ kiện\
**Nhóm:** Băng Đảng Hai Bánh

## 1. Mục tiêu

Xây dựng cửa hàng trực tuyến bán xe đạp và phụ kiện, hỗ trợ tìm kiếm, lựa chọn, đặt hàng, thanh toán và theo dõi đơn. Quản trị viên quản lý catalog, giá, tồn kho và đơn hàng. Hai chatbot tư vấn bán hàng và hỗ trợ quản trị dựa trên dữ liệu thực.

| Họ tên | MSSV | Vai trò |
|---|---|---|
| Phan Văn Khánh | 23115053122114 | Nhóm trưởng |
| Huỳnh Minh Dũng | 23115053122108 | Thành viên |
| Võ Hoàng Định | 23115053122107 | Thành viên |
| Nguyễn Thành Mạnh | 23115053122120 | Thành viên |
| Đỗ Thành An | 23115053122301 | Thành viên |
| Trần Nguyễn Thanh Dương | 22115053122110 | Thành viên |
| Nguyễn Lương Bin | 23115053122303 | Thành viên |

## 2. Tác nhân

| Tác nhân | Phạm vi |
|---|---|
| Visitor | Xem, tìm kiếm sản phẩm, sử dụng User Chatbot |
| Customer | Quyền Visitor, quản lý hồ sơ, đặt hàng, thanh toán, theo dõi đơn cá nhân |
| Staff | Xử lý đơn được giao, tra cứu kho và quản lý vận hành các đợt voucher được phân công. |
| [Admin](../design/admin-design.md) | Quản lý nhân viên, catalog, giá niêm yết, tồn, đơn, phát hành voucher, chọn khách thân thiết, báo cáo và trợ lý quản trị. |
| Google, Facebook | Xác thực danh tính |
| Stripe | Xử lý thanh toán |
| Mailtrap | Tiếp nhận email |
| AI Service, Worker | Xử lý tác vụ được phép của hệ thống |

## 3. Yêu cầu giảng viên

| ID | Tiêu chí | Chức năng | Quy trình |
|---|---|---|---|
| YC01 | Admin thêm xe đạp, phụ kiện và sửa giá | FR-C01, FR-C02 | BP-03, BP-05 |
| YC02 | Khách xem và mua sản phẩm | FR-S01, FR-O01 | BP-07–BP-10 |
| YC03 | Login username/password và logout | FR-A01 | BP-01 |
| YC04 | Login Google và Facebook | FR-A02 | BP-01 |
| YC05 | Tích hợp Mailtrap | FR-M01 | BP-12 |
| YC06 | Tích hợp Stripe | FR-P01, FR-P02 | BP-10 |
| YC07 | Chatbot tìm hàng giảm giá và xe từ 10–20 triệu | FR-B01 | BP-13 |

## 4. Phạm vi

Giữ nguyên tiêu chí giảng viên. Với YC07, nhóm dùng [ưu đãi qua voucher công khai](roles-and-vouchers.md#6-yc07-và-công-khai-ưu-đãi). COD ở bản xem trước nhiệm vụ 04 của An là luồng tương thích, đợt FastAPI này ưu tiên Stripe Sandbox.

P0 là bản nghiệm thu cơ sở (YC và nền tảng VeloAxis), P1 là bổ sung sau P0, P2 là mở rộng ngoài bản cơ sở. Các mức ưu tiên là đề xuất của nhóm, không phải toàn bộ yêu cầu giảng viên.

| Phân hệ | P0 | P1 |
|---|---|---|
| Tài khoản | Đăng nhập, đăng xuất, đăng ký User, Google/Facebook, trạng thái phiên, hồ sơ, địa chỉ, quyền và lời mời Staff qua Gmail | Mở rộng quản lý danh tính |
| Catalog | Danh mục, hãng, xe/phụ kiện có nguồn thật, SKU, ảnh, giá niêm yết, tồn, ẩn/hiện | So sánh và lọc nâng cao |
| Voucher | Nháp tái sử dụng, phát hành công khai hoặc tặng qua Gmail, vận hành theo quyền, ví và áp tại checkout | Mở rộng quy tắc |
| Mua sắm | Tìm kiếm, chi tiết, Buy Now, thông tin nhận hàng | Giỏ nhiều SKU |
| Đơn hàng | Checkout, giữ tồn, theo dõi, hủy trước thanh toán, giao hàng | Đổi trả sau thanh toán nếu duyệt |
| Payment | Stripe Sandbox, xác nhận và đối soát, retry | Hoàn tiền nếu duyệt |
| Email | Mailtrap, xác nhận đơn, xác minh, mời Staff và tặng voucher qua Gmail | Thông báo bổ sung |
| User Chatbot | Tìm theo giá, giảm giá, tư vấn cơ bản | So sánh, bảng cỡ, tương thích |
| Admin Chatbot | Catalog, tồn, đơn và tổng thu | Audit catalog, thống kê payment/email |

Ngoài phạm vi cơ sở: marketplace, nhiều kho, COD vận hành, trả góp, tích điểm, tích hợp hãng vận chuyển, đổi trả/hoàn tiền tự động, AI tự giao dịch, RAG/pgvector khi chưa có nhu cầu thực tế.

## 5. Ràng buộc công nghệ đã chọn

| Thành phần | Công nghệ |
|---|---|
| Repository | Monorepo; Modular Monolith + Serverless |
| Backend | FastAPI trên Compute Engine, systemd + Nginx |
| Frontend | Hai ứng dụng React dùng chung API, Storefront cho Customer và Backoffice cho Staff/Admin. Build và triển khai độc lập |
| Database | PostgreSQL; chuẩn bị DB dev cloud từ đầu |
| Media | Google Cloud Storage; GCS dev dùng chung từ đầu |
| Tích hợp | Stripe, Mailtrap qua Google Cloud serverless |
| AI | Ollama, Qwen3 4B Q4_K_M; Cloud Run inference chung cho hai chatbot |
| Vận hành | Terraform, CI/CD monorepo (GitHub Actions đề xuất), lệnh make local |

## 6. Chính sách chờ duyệt

Các quy tắc ở bản 0.3 sử dụng các phương án dưới đây để nhất quán; chưa mặc định nhóm đã duyệt từng chính sách.

| Hạng mục | Phương án đề xuất |
|---|---|
| Tài khoản | Admin khởi tạo riêng, đăng ký chỉ tạo Customer, Staff do Admin mời. Test dùng danh tính cô lập |
| Mua sắm | Buy Now P0, giỏ hàng P1, chung Checkout |
| Catalog | Product + SKU; thuộc tính theo loại; ẩn/ngừng bán để bảo toàn lịch sử |
| Giá | Chỉ giảm qua voucher. Đề xuất một voucher mỗi đơn và một lượt nhận mỗi khách mỗi đợt |
| Kho | Một kho, giữ từ khi tạo đơn. Đề xuất 35 phút gồm thời gian mở phiên Stripe, luôn đối soát trước khi nhả |
| Chi phí | Phí giao hàng demo 0, không tính riêng VAT. Kiểm tra hạn mức thanh toán sau giảm |
| Đơn | Hủy/hết hạn an toàn trước thu; xử lý ngoại lệ thu muộn/thu trùng thủ công trong Sandbox |
| Ảnh | GCS private; ảnh catalog đọc có kiểm soát, avatar theo quyền |
| Email | Một yêu cầu xác nhận sau khoản thu hợp lệ; tối đa 3 lần gọi với lỗi tạm thời, không retry mù kết quả chưa rõ |
| Chatbot | Visitor dùng có giới hạn; Admin chỉ đọc; không tra đơn cá nhân qua chat P0; SQL có kiểm soát trước RAG |

Các mục giới hạn kỹ thuật/chi phí cần kiểm chứng ở [non-functional-requirements.md](non-functional-requirements.md).

## 7. Tài liệu và bàn giao

- [functional-requirements.md](functional-requirements.md): chức năng và mức ưu tiên.
- [business-rules.md](business-rules.md): quy tắc và bất biến nghiệp vụ.
- [business-processes.md](business-processes.md): các luồng, liên kết và nghiệm thu.
- [non-functional-requirements.md](non-functional-requirements.md): chất lượng và vận hành.

Nguồn: YEU_CAU_CUOI_KY.md, PHAN_TICH_YEU_CAU_CUOI_KY.md, THIET_KE_KIEN_TRUC_V2.md và [Knowledge Base](../../knowledge/README.md).

Mốc theo tài liệu giảng viên: danh sách nhóm trước tối 21/12/2026; hoàn thiện nội bộ đề xuất 08–09/01/2027; nộp source và PDF trước 11/01/2027; báo cáo online 11/01/2027. PDF mô tả thành viên, bảng/quan hệ DB, xử lý chức năng. Kiểm thử YC01–YC07; đóng góp thực, hiểu code, không sao chép dự án có sẵn.

Các ca nghiệm thu cần được kiểm chứng khi tích hợp. Xem [thiết kế dữ liệu](../architecture/database-design.md), [API](../architecture/api-design.md) và [màn hình Admin](../design/admin-design.md).
