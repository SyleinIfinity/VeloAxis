# 06 · Đỗ Thành An — Điều hành cửa hàng, khuyến mãi và báo cáo Admin

[Nhiệm vụ](../mission/06-do-thanh-an.md) · `feature/06-do-thanh-an-admin-operations` · nền Task 04 + Task 05 live trên dev 37d97db.

## Đã làm

- Nhân viên: danh sách, tìm kiếm, lọc, phân trang/tổng server; chi tiết mã NV, liên hệ, trạng thái và hạn lời mời. Mời nhập tên, username, Gmail, điện thoại tùy chọn; chỉ xác nhận xếp thư, không hiện token. Gửi lại cho INVITED; thu hồi là cuối; khóa/mở/thu hồi có snapshot version, lý do và cảnh báo giao lại việc. Làm mới cache bộ chọn, đơn, đợt, báo cáo/audit sau thao tác.
- Sự cố: trang riêng, lọc OPEN/IN_REVIEW/RESOLVED/CLOSED hoặc chưa đóng, hiển thị thời điểm, nội dung, người báo nếu tra được, liên kết đơn/SKU và quay lại. Đọc lại list trước khi ghi, chỉ cho chuyển tiếp OPEN → IN_REVIEW → RESOLVED → CLOSED; không tự thay tồn, đơn hay tiền.
- Voucher: bỏ quick publish. Hai tab và detail routes, tạo/sửa/lưu trữ/khôi phục chương trình với phạm vi theo tên/mã; đợt nháp độc lập có kênh, tiêu đề, giờ Việt Nam, hạn mức và Staff. PUBLIC chỉ publish sau xác nhận, đọc lại version, dùng khóa idempotency ổn định theo đợt/version; nhãn đã lên lịch khác đã mở. TARGETED xem trước kỳ xét mua, khách và quota, xóa lựa chọn khi điều kiện đổi; **chặn publish tới khi Định xác nhận tiêu chí**. Phân công/gỡ, pause/resume/end theo API; giữ snapshot cũ, hiện impact khi xác nhận. Người nhận phân trang, tổng chọn/cấp/bỏ qua/giữ/dùng/hết hạn và metadata email.
- Email: danh sách lọc VA/PH/VX, sự kiện, trạng thái, khoảng giờ Việt Nam; detail và attempts. Retry chỉ khi có đầy đủ bằng chứng thất bại đã xác nhận, đến hạn, không có kết quả bất định/tiếp nhận. Lý do, đọc lại trước ghi, khóa lặp; endpoint retry riêng trong đợt. Không thêm lượt voucher hay tự gửi lại thư mời/OTP.
- Audit: limit recent 20/50/100/200; tác nhân nếu tra được, hành động, loại bản ghi và tóm tắt allowlist mã nghiệp vụ/trạng thái/version. Không hiện JSON, lý do tự do, nội dung thư, thông tin xác thực/UUID thô.
- Dashboard: các nguồn đọc độc lập, tổng đơn, phiếu chờ duyệt, tồn thấp, sự cố mở và thư lỗi/chưa rõ; số đếm mở đúng danh sách, lỗi không thành 0. Link kiểm tra đầu/giữa/cuối ca, không giả lập tổng chưa có API hay biên bản giao ca. Reports: thời gian inclusive → exclusive, nhóm ngày/tháng/năm, TEST/LIVE, threshold, top_n; hiển thị tiền theo nguồn server, phương thức, kỳ, tỷ lệ hủy, top hàng, voucher, Staff, tồn hiện tại. Biểu đồ có giá trị và bảng thay thế. CSV dùng bộ lọc kết quả đang xem.
- Sửa luồng từ Báo cáo/Tổng quan sang Kho: ổn định callback lưu bộ lọc dùng chung và bỏ qua cập nhật không thay đổi, tránh vòng lặp khi nhận tham số URL. Thêm ca E2E hồi quy `admin-report-inventory-06.spec.ts` (lọc tồn thấp, ngưỡng, đổi lọc/tab và mở SKU từ Báo cáo).
- Giữ Staff, Storefront, chatbot, backend/schema/contract/dependencies. Không thêm fixture runtime hay ghi dev, không đổi route assistant. Admin thêm route riêng và CSS.

## Chạy và xem

- Theo [Local Setup](../../development/local-setup.md), dùng cấu hình hiện hành của nhóm, đúng schema và TLS. `npm --prefix frontend ci`, `npm --prefix frontend run dev:backoffice`, http://127.0.0.1:5180/login. Đọc các bản ghi hiện có; chỉ thử ghi và retry trên môi trường cô lập được phép.
- Routes: /admin, /admin/staff, /admin/issues, /admin/vouchers, /admin/vouchers/programs/:id, /admin/vouchers/releases/:id, /admin/email-outbox, /admin/audit-logs, /admin/reports.
- `node --experimental-strip-types --test frontend/tests/admin-orders-live.test.mjs frontend/tests/admin-catalog-inventory.test.mjs frontend/tests/admin-operations.test.mjs`

## Kiểm tra

- `npm --prefix frontend ci`, lint, typecheck cả hai app, build:backoffice, build:storefront: pass.
- Unit frontend: **28/28 pass** (12 Task 06, 16 Task 04–05).
- Backend guard/contract/permissions/serverless/env/CI/split web: **41/41 pass**, chỉ kiểm thử không cần DB thật.
- `git diff --cached --check` và áp dụng patch trên baseline Task 04 + 05: pass.
- 12 unit test Task 06: chuyển trạng thái Staff/sự cố/đợt, stale read, chặn TARGETED, retry hợp lệ và thiếu bằng chứng, giá trị integer, mốc Việt Nam và audit allowlist. Hồi quy 16 ca Task 04–05.
- Playwright hồi quy vừa bổ sung chưa chạy được do môi trường kiểm thử thiếu executable Chromium; cần xác nhận lại trên máy phát triển. Chưa nghiệm thu giao diện toàn bộ, chưa tạo chương trình/đợt thật, chưa thử ghi đồng thời PostgreSQL, Mailtrap, GCS/worker; không báo hoàn thành nghiệm thu 06.
- Các ca cần chạy ở lượt nghiệm thu (test DB cô lập): phân trang staff, hủy xác nhận, mời lại và xung đột phiên; sự cố đóng không có thao tác; tạo hai đợt cùng chương trình, public/scheduled/targeted bị chặn, pause/resume/end và không cấp trùng; thư thất bại vs unknown; audit đối chiếu tác nhân; summary và CSV ở ranh giới 31/12 cho TEST/LIVE, nguồn lỗi riêng; luồng đầu–cuối ca, desktop 1440px và mobile 320/390/768px; chạy E2E hồi quy hiện có.

## Phối hợp tiếp

- Dương/Bin: chưa có API đếm việc theo nhân viên hoặc hàng chờ đơn chưa gán, COD chờ thu, đối soát, hàng hoàn; dùng liên kết theo bộ lọc sẵn có, không suy tổng từ trang. Chưa có API đối chiếu trạng thái gửi lời mời theo nhân viên; lời mời và kích hoạt tách biệt.
- Backend: issues chưa version, pre-read không giải quyết race nguyên tử. Publish nhận version đợt nhưng không nhận version chương trình, vẫn có khe hở giữa đọc lại và publish. Tra SKU theo ID chưa có endpoint Admin, tra kho tối đa 1.000 bản ghi, không đoán mã ngoài phạm vi; cần API đọc trực tiếp. Audit chỉ recent, tra Admin khác chưa có endpoint, không lọc/paginate toàn lịch sử.
- Định: chưa xác nhận tiêu chí khách thân thiết, giữ nháp/xem trước nhưng khóa phát hành TARGETED; việc chọn người chỉ ở phiên xem trước, chưa lưu danh sách vào backend. Wallet/recipients chưa có status ví từng người; tổng lấy từ DTO đợt. Retry kiểm tra nguồn được nhìn thấy, điều kiện lease/source/recipient/voucher còn do backend quyết định; không hiển thị payload để so khớp.
- Khánh: báo cáo TEST/LIVE giữ nguyên bộ lọc CSV; số tiền không suy từ order list. Bộ lọc kỳ của đơn chưa hỗ trợ cùng phạm vi báo cáo nên không link các số theo kỳ sang danh sách khác. Xem dữ liệu mới khi refetch; form xung đột phải đóng/mở lại trước khi ghi.
- Mạnh: giữ /admin/assistant, chưa mở /admin/support. Không tạo giao ca giả. Chưa có ảnh PR hoặc PR thật từ môi trường này.
