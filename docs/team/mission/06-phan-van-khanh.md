# 06 · Phan Văn Khánh — Hồ sơ, đặt hàng và đối soát Stripe

**Nhánh** · `feature/06-phan-van-khanh-checkout-payments` từ `origin/dev` tại `d1c66ff`

**Báo cáo** · [06-phan-van-khanh-rp.md](../report/06-phan-van-khanh-rp.md)

## Đọc trước

- [Phan Văn Khánh · 05](../report/05-phan-van-khanh-rp.md) và [03](../report/03-phan-van-khanh-rp.md) — tồn kho, doanh thu theo khoản thu đã phân bổ và biên giới giữa FastAPI với các Function.
- [Trần Nguyễn Thanh Dương · 03](../report/03-tran-nguyen-thanh-duong-rp.md) và [04](../report/04-tran-nguyen-thanh-duong-rp.md) — phiên khách hàng, dữ liệu người nhận, trường hợp địa chỉ hoặc tài khoản đổi ngay lúc đặt hàng và URL quay lại.
- [Nguyễn Lương Bin · 03](../report/03-nguyen-luong-bin-rp.md) — thử lại sau lỗi bất đồng bộ, đối soát, hợp đồng hoàn tiền. [Nguyễn Thành Mạnh · 03](03-nguyen-thanh-manh.md) phụ trách giao diện hồ sơ và tab Lịch sử.

## Phạm vi và nghiệm thu

| Việc | Điều kiện đạt |
|---|---|
| 1. Khóa email | Khách chưa có email được bổ sung và xác minh OTP. Đổi, xóa hoặc ghi đè email đã lưu trả 409 và giữ nguyên hồ sơ. |
| 2. Lịch sử đơn | Lọc `CANCELLED`, `EXPIRED`, `RETURNED` theo chủ và từ khóa trước khi đếm, sắp xếp và phân trang. Trạng thái từng đơn giữ nguyên. |
| 3. Địa chỉ | Ràng buộc đơn với bản địa chỉ đã báo giá. Khi dữ liệu thay đổi hoặc bị xóa, giữ giỏ và yêu cầu xác nhận lại. Gửi lặp đơn đã tạo không giữ kho lần hai. |
| 4. Phiên checkout | Đối chiếu khách dự kiến với phiên thực. Sau khi lấy địa giới, kiểm tra lại tài khoản và phiên trước khi ghi. Chặn đổi khách, khóa tài khoản và thu hồi phiên. |
| 5. Link thanh toán | Khi tạo hoặc mở lại B, nếu A phát sinh mâu thuẫn lúc chờ Stripe thì lưu mã B, trả 409 và thử đóng phiên chưa thanh toán ngoài giao dịch DB. |
| 6. Chốt tiền | Webhook và đối soát B phải giữ chứng cứ nếu A chưa rõ. Chặn xuất hàng, dùng voucher, cộng doanh thu và thư xác nhận. Giải quyết xong mâu thuẫn và xác minh lại chỉ chốt một lần. |
| 7. URL quay về | Cả thành công lẫn hủy đều về đúng đơn trên Storefront. Chỉ công nhận thanh toán theo bằng chứng từ nhà cung cấp. |
| 8. Tra phiên | Ưu tiên Session, tiếp theo Intent hoặc metadata. Thiếu, sai, trùng hoặc tìm chưa hết thì yêu cầu đối soát. |
| 9. Hoàn tiền | Chỉ Admin được khởi tạo hoàn toàn bộ khoản thu Stripe TEST hợp lệ một lần. Khi chưa rõ kết quả chỉ tra cứu cùng yêu cầu. |

## Bàn giao

- Duy trì [API](../../architecture/api-design.md), [quyền](../../architecture/api-permissions.md), [tích hợp](../../architecture/integration-design.md) và [hướng dẫn triển khai](../../development/deployment-guide.md). Sinh lại OpenAPI và kiểu TypeScript. Storefront chỉ cần cập nhật nơi truyền điều kiện checkout và phản hồi khi dữ liệu đổi.
- Dùng PostgreSQL cô lập, hai kết nối độc lập và phản hồi Stripe giả lập. Chạy `make check`, `make contracts-check`, `make test-functions`, `make test-web-split`. Không dùng tài khoản, dữ liệu hoặc tiền thật.
