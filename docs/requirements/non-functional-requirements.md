# Non-functional Requirements — v0.2

Các ngưỡng đo dưới đây là mục tiêu đề xuất, chưa kiểm chứng; không phải cam kết nhà cung cấp.

## 1. Bảo mật

| ID | Yêu cầu |
|---|---|
| NFR-01 | Backend xác thực, phân quyền, kiểm tra chủ sở hữu mọi thao tác riêng/quản trị; mặc định từ chối. |
| NFR-02 | Hash mật khẩu an toàn, bảo vệ phiên và social login; giới hạn login thất bại, chống CSRF nếu dùng cookie. |
| NFR-03 | HTTPS khi deploy, CORS theo origin cần thiết; bảo vệ kết nối DB. |
| NFR-04 | Secret chỉ ở cấu hình bảo mật server; không commit hoặc đưa vào frontend/log. |
| NFR-05 | Quyền cloud tối thiểu. Mail/Checkout/AI private; webhook Stripe public HTTPS có xác thực chữ ký; giao tiếp nội bộ có xác thực. |

## 2. Tính nhất quán

| ID | Yêu cầu |
|---|---|
| NFR-06 | Không oversell, thu sai tiền hoặc ghi nhận trùng; kiểm thử đồng thời và yêu cầu lặp. |
| NFR-07 | Quy tắc giá, voucher, tồn, đơn, payment và báo cáo nhất quán giữa chức năng. |
| NFR-08 | Lỗi tích hợp có thể đối soát/khôi phục; retry hữu hạn, trạng thái lỗi rõ. |

## 3. Hiệu năng và media

| ID | Yêu cầu |
|---|---|
| NFR-09 | API đọc thông thường mục tiêu p95 ≤ 1s với 10 người đồng thời, ≥ 30 mẫu demo; không gồm AI/provider và mạng client. |
| NFR-10 | Danh sách, báo cáo phân trang, bộ lọc và giới hạn truy vấn. |
| NFR-11 | Đề xuất JPEG/PNG/WebP, ≤ 5 MiB/file, ≤ 8 ảnh gallery/mẫu; kiểm tra nội dung, ảnh tối ưu hiển thị. |
| NFR-12 | AI warm response mục tiêu ≤ 30s; giới hạn context/output, lượt, công cụ, timeout; UI có loading. Cold start cần đo. |

AI tham khảo: context 4096, output tối đa 512 token, tối đa 2 vòng công cụ/10 dòng, lịch sử 30 ngày, 10 lượt/phút/phiên (đề xuất, benchmark trước khi duyệt).

## 4. Khả năng sử dụng

| ID | Yêu cầu |
|---|---|
| NFR-13 | Tiếng Việt, VND, desktop/mobile; hỗ trợ bàn phím, label, focus và tương phản. |
| NFR-14 | Loading/empty/error rõ; báo lỗi form và giá/tồn thay đổi. |
| NFR-15 | Storefront và Backoffice có bản build, điều hướng, origin và phiên riêng. Staff và Admin dùng chung Backoffice, FastAPI quyết định quyền. |

## 5. Bảo trì

| ID | Yêu cầu |
|---|---|
| NFR-16 | Monorepo có ranh giới nghiệp vụ, không lặp logic giá/tồn/báo cáo. |
| NFR-17 | OpenAPI, hợp đồng tích hợp có phiên bản; README, AGENTS, env example, migration, seed, make local. |
| NFR-18 | Lint/test/build theo thành phần, review PR/migration, CI/CD độc lập và cách rollback. |

## 6. Vận hành cloud

| ID | Yêu cầu |
|---|---|
| NFR-19 | DB/GCS dev chung; demo/test cách ly theo môi trường hoặc logic, seed tái lập, không dùng dữ liệu khách thật. |
| NFR-20 | Backup trước thay đổi và thử khôi phục DB ít nhất một lần; quản lý migration tập trung. |
| NFR-21 | Log truy vết request/order/payment/event/email; lọc PII, secret, thông tin thẻ; Admin xem được lỗi đối soát. |
| NFR-22 | Theo dõi tài nguyên, hạn mức, chi phí GCP và cảnh báo ngân sách; giới hạn AI, scale-to-zero nếu phù hợp. |
| NFR-23 | Mail/AI lỗi không làm đảo giao dịch đã hoàn tất; chức năng catalog/đơn đã lưu vẫn hoạt động nếu phần phụ trợ lỗi. |

## 7. Kiểm chứng trước triển khai

- Google/Facebook: điều kiện tài khoản, callback HTTPS, app/test user.
- Stripe: Sandbox, đơn vị/hạn mức VND và vòng đời phiên phù hợp giữ tồn.
- Mailtrap: Sandbox inbox, quota, điều kiện domain/sender nếu Live.
- PostgreSQL/GCS: kết nối, quyền runtime/migration, upload/đọc/thay ảnh, backup/restore.
- Compute Engine: tài nguyên và cổng/Nginx/systemd khi chạy cùng Minecraft.
- Cloud Run AI: RAM, cold/warm latency, độ đúng tool/intent, timeout và chi phí; không giả định free tier/credit đủ.
- Frontend: BASE_URL HTTPS truy cập được từ browser.
- Nghiệm thu: thu bằng chứng UI, Stripe test, Mailtrap inbox và chatbot theo ca kiểm thử tại [business-processes.md](business-processes.md).

### Kiểm tra bổ sung cho nhân sự và voucher

- Chạy kiểm thử quyền cho mọi vai trò, gồm chi tiết không thuộc phạm vi và phiên đã bị thu hồi. Che địa chỉ email trong danh sách vận hành, lọc thông tin kích hoạt khỏi log.
- Kiểm thử tranh chấp ở lượt nhận cuối, hai đơn cùng voucher và đối soát song song. Theo dõi sai lệch giữa số lượt cấp, giữ, dùng, trả cùng tồn kho và khoản thu.
- Bản nghiệm thu dùng API kết nối PostgreSQL và catalog có nguồn kiểm chứng. Test CI dùng dữ liệu cô lập, không gửi ra Gmail thật.
