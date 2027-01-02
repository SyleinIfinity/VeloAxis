# 06 · Đỗ Thành An — Điều hành cửa hàng, khuyến mãi và báo cáo Admin

[Nhiệm vụ](../mission/06-do-thanh-an.md) · [PR #47](https://github.com/SyleinIfinity/VeloAxis/pull/47) · `feature/06-do-thanh-an-admin-operations`

## Đã làm

| Khu vực | Cách vận hành |
|---|---|
| Nhân viên | Tìm, lọc và phân trang theo dữ liệu máy chủ. Mời, gửi lại lời mời, khóa, mở khóa hoặc thu hồi. Tách trạng thái kích hoạt khỏi trạng thái gửi thư và quyền IAP. Khi khóa hoặc thu hồi, kiểm tra việc cần bàn giao. |
| Yêu cầu và sự cố | Tách khỏi trang Nhân viên. Mở đúng đơn hoặc SKU rồi quay lại phiếu. Đọc lại trước khi tiếp nhận, ghi kết quả và đóng. Đóng phiếu không tự điều chỉnh kho, hủy đơn hay hoàn tiền. |
| Khuyến mãi | Tái sử dụng chương trình cho nhiều đợt độc lập. Khóa phát hành và phân công suốt lúc sửa hoặc lưu. Hỏi trước khi bỏ thay đổi. Lưu xong phải đọc lại đợt và chương trình. Khi xác nhận, kiểm tra phiên bản lần nữa và dùng khóa chống phát hành trùng. Có thể phân công, tạm dừng, tiếp tục và kết thúc đợt theo trạng thái. |
| Hàng đợi email | Nhập mã, sự kiện, trạng thái, hai mốc giờ Việt Nam theo thứ tự bất kỳ. Áp dụng một lần về trang 1. Mở chi tiết rồi quay về đúng trang và bộ lọc. Bỏ lọc xóa cả phần chưa áp dụng. Chỉ cho xếp lại thư thất bại đủ điều kiện sau khi nhập lý do và đối chiếu lịch sử gửi. Không cấp lại voucher từ thao tác này. |
| Nhật ký | Xem 20, 50, 100 hoặc 200 mục gần nhất, người thực hiện, đối tượng và thay đổi nghiệp vụ được phép. Ẩn dữ liệu xác thực, nội dung thư và lý do tự do. |
| Đầu ca và cuối ca | Các nguồn trên Tổng quan tải độc lập. Lỗi từng nguồn có nút tải lại. Mở danh sách tương ứng, giữ bộ lọc khi chuyển từ báo cáo sang kho. Báo cáo tách TEST và LIVE, kỳ bán hàng và tồn hiện tại. CSV dùng sáu tham số của kết quả đang xem. |
| Điều hướng | Sau khi ghép [#45](https://github.com/SyleinIfinity/VeloAxis/pull/45) và [#46](https://github.com/SyleinIfinity/VeloAxis/pull/46), giữ 14 mục Admin, gồm Trợ lý AI và Điều phối tư vấn. Giữ cơ chế đăng xuất nhiều tab, nhãn đơn và thanh toán, bộ sửa sản phẩm và các liên kết quay lại. |

## Chạy và xem

Theo [Local Setup](../../development/local-setup.md), khởi động API và Backoffice bằng cấu hình nội bộ của nhóm. Chạy `npm --prefix frontend run dev:backoffice`, đăng nhập tại `http://127.0.0.1:5180/login` với quyền Admin và mở `/admin`. Các trang, chuyển hướng và giới hạn được mô tả trong [thiết kế Admin](../../design/admin-design.md).

## Kiểm tra sau khi ghép nhánh

- Đã chạy lint, typecheck, build Backoffice và Storefront. Cả 28 kiểm thử đơn vị Admin đều đạt.
- Playwright Chromium đạt 175/175 ca với cấu hình `playwright.split.config.ts` dùng phản hồi giả lập cho hai web. Bộ `admin-report-inventory-06.spec.ts` kiểm tra liên kết báo cáo tới kho, phát hành trong lúc sửa hoặc đang chờ đọc lại, thay đổi chương trình lúc xác nhận, cả hai thứ tự lọc thư, phân trang và thanh điều hướng trên hai tab danh mục.
- Đo 18 trang và trạng thái ở 320, 390, 768 và 1440 px trên Chromium. Cả 72 lượt đều không tràn ngang. Thử menu bằng bàn phím, chuyển hướng từ ba đường dẫn cũ và đăng xuất.
- Với FastAPI và PostgreSQL 17 cô lập, dùng dữ liệu thử riêng của bộ kiểm thử. Không chạy migration, tạo tài khoản hoặc phát hành voucher trên Cloud SQL dùng chung. Không gửi thư thật hay gọi Stripe. Thử nghiệm LIVE dưới đây chỉ là nhãn trên bản ghi cô lập.

| Thử nghiệm | Kết quả quan sát |
|---|---|
| Nhân viên | Trang 2 hiện đúng mã nhân viên. Hủy tạm khóa giữ ACTIVE. Sửa từ hai phiên trả 409 ở phiên cũ, chặn gửi lại và cho mở khóa trên bản mới. Mời lại giữ nguyên số tài khoản. Hủy thu hồi giữ INVITED. Thu hồi xong không có nút mở lại. |
| Vận hành trên 1440 và 390 px | Từ Tổng quan mở phiếu, theo liên kết SKU rồi quay lại. Tiếp nhận, ghi kết quả, đóng và tải lại thấy CLOSED. Tồn kho không đổi. Giả lập riêng nguồn đơn trả 503, năm nguồn khác vẫn hoạt động và tải lại khôi phục đủ sáu nguồn. |
| Voucher | Đổi nháp công khai 8 lượt thành tặng riêng 1 lượt không gửi yêu cầu phát hành. Lưu lại công khai 3 lượt, hộp xác nhận và dữ liệu thực khớp 3, chỉ phát hành một lần. Tạm dừng, tiếp tục và kết thúc thành công. Chương trình `KM-000013` có đợt công khai hẹn giờ `PH-000013` và đợt riêng `PH-000014` chỉ xem trước. Cả hai chưa cấp lượt và không thêm thư. |
| Thư và nhật ký | Với kết quả nhà cung cấp giả lập, chỉ thư FAILED_PERMANENT đủ điều kiện được xếp lại một lần. Thư OUTCOME_UNKNOWN vẫn bị chặn. Nhật ký hiện đúng mã quản trị và không lộ lý do tự do. |
| Báo cáo và CSV | Từ 01 đến hết 31/12/2026, giờ Việt Nam. Khoản thu lúc 23 giờ 59 phút 59 giây được tính, 0h ngày 01/01 bị loại. Giao diện, API và CSV cùng trả 100.000 ₫ cho TEST và 200.000 ₫ cho LIVE. Đổi ngưỡng nhưng chưa áp dụng không làm sai CSV. 20 ca pytest về báo cáo và thử gửi lại thư đều đạt. |

## Phối hợp tiếp

- Định xác nhận tiêu chí khách thân thiết. Giữ khóa phát hành thật `TARGETED` theo nhiệm vụ 06. Danh sách xem trước có thể gồm COD chưa thu hoặc giao dịch thử nghiệm. Trạng thái ví theo từng người chưa có trong phản hồi người nhận.
- Backend cần kiểm tra phiên bản sự cố và phiên bản chương trình trong cùng giao dịch ghi. Kiểm tra trước khi gửi từ giao diện chưa loại được thay đổi đồng thời giữa hai yêu cầu. Tra SKU từ kho giới hạn ở 1.000 dòng đầu, nhật ký chỉ có danh sách gần nhất.
- Dương và Bin phối hợp khi có tổng việc theo nhân viên, đơn chưa giao người xử lý, COD chưa thu, đối soát và hàng hoàn. Khánh đối chiếu báo cáo theo đúng chế độ tiền. Mạnh phụ trách hội thoại tại `/admin/support` và trợ lý tại `/admin/assistant`.
- Chưa thử trên thiết bị cảm ứng vật lý, IAP thật, Mailtrap thật hoặc worker gửi thư ra ngoài. Không thay đổi schema, contract, dịch vụ hay cấu hình triển khai.
