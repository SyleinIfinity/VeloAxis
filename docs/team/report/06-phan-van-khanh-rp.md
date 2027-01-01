# 06 · Phan Văn Khánh — Hồ sơ, đặt hàng và đối soát Stripe

[Nhiệm vụ](../mission/06-phan-van-khanh.md) · Nhánh `feature/06-phan-van-khanh-checkout-payments` từ `origin/dev` tại `d1c66ff`

## Đã làm

| Mục | Kết quả |
|---|---|
| 1–2 | Khóa email đã lưu, cho phép bổ sung lần đầu và xác minh OTP. Thêm `status_group=history` để tìm và phân trang chung đơn đã hủy, hết hạn và đã trả hàng. |
| 3–4 | Ràng buộc báo giá và đặt hàng với khách dự kiến cùng phiên hiện tại. Đối chiếu phiên bản địa chỉ, kể cả tên và số điện thoại lấy từ hồ sơ. Storefront gửi điều kiện mới và yêu cầu xác nhận lại khi dữ liệu đổi. |
| 5–6 | Kiểm tra lại tất cả lần thanh toán sau khi Stripe phản hồi. Nếu A còn mâu thuẫn, giữ bằng chứng của B, chặn trả link, chốt tiền và xuất hàng. Chỉ chốt một lần sau khi xử lý mâu thuẫn và xác minh lại. |
| 7–9 | Chuẩn hóa đường về đúng đơn khi thành công hoặc hủy. Tìm lại phiên bị mất mã, kiểm tra môi trường webhook và hỗ trợ hoàn toàn phần Stripe TEST. Khi mất phản hồi hoàn tiền, lần sau chỉ tra cứu. |

## Chạy và xem

- Theo [hướng dẫn cục bộ](../../development/local-setup.md), dùng PostgreSQL 17 riêng ở `0014_inventory_stocktakes` và dữ liệu kiểm thử. Không cần migration mới.
- Xem [hợp đồng API](../../architecture/api-design.md) và [quy tắc đối soát](../../architecture/integration-design.md#bin03-stripe). Thử sửa địa chỉ ở tab khác sau báo giá. Khi đặt hàng với bản cũ, API trả `409 ADDRESS_CHANGED`, giỏ và phiên bản giỏ giữ nguyên. Chọn lại địa chỉ để lấy báo giá mới.

## Kiểm tra

| Lệnh hoặc kịch bản | Kết quả trên môi trường cô lập |
|---|---|
| `make check` | 350 bài backend đạt, gồm hai kết nối PostgreSQL độc lập khi tạo và mở lại phiên B. Ruff, ESLint, TypeScript và build cả hai web đạt. |
| `make contracts-check` | OpenAPI và kiểu TypeScript khớp kết quả sinh lại. |
| `make test-functions` | 12 bài thanh toán và 5 bài email đạt. |
| `make test-web-split` | 122 bài Playwright đạt. |
| Kiểm thử bổ sung sau lần chạy CI đầu tiên | Khóa nút lưu yêu thích trong lúc chờ xác định khách. Kiểm thử đơn cũ chờ rời màn hình kết quả trước khi mô phỏng đã thu tiền. Ba ca liên quan đều đạt qua ba lượt chạy, hai bài `account-live` với PostgreSQL riêng cũng đạt. |
| Kiểm tra bổ sung qua Chromium, FastAPI và PostgreSQL | Sửa địa chỉ ngay trước khi gửi đơn, nhận 409, xác nhận lại, tạo đơn COD, hủy và tìm thấy trong Lịch sử. |
| Kiểm tra bổ sung qua FastAPI và Checkout Function chạy HTTP cục bộ | Giả lập Stripe đã nhận lệnh nhưng mất cả phản hồi tạo phiên và phản hồi hoàn tiền. Khôi phục được phiên và kết quả hoàn. Ghi nhận đúng một lệnh tạo phiên và một lệnh tạo hoàn tiền. |

Hai kịch bản bổ sung dùng bộ chạy tạm. Chưa gọi Stripe, gửi thư thật, thử IAM/OIDC trên Cloud Run hay thay đổi Cloud SQL dùng chung.

## Phối hợp tiếp

- Mạnh dùng hợp đồng mới cho hồ sơ và tab Lịch sử theo [nhiệm vụ 03](../mission/03-nguyen-thanh-manh.md).
- Khi phát hành, cập nhật Checkout Function, Webhook Function, API, worker và Storefront theo [hướng dẫn](../../development/deployment-guide.md). Tab cũ thiếu `X-Expected-Customer-Id` hoặc `address_version` cần tải lại.
- Trường hợp A có chứng cứ trái nhau cần được xác minh riêng. Kiểm thử mô phỏng A đã được giải quyết trước khi đối soát lại B. Hệ thống không tự gỡ cờ khi chỉ nhận thêm bằng chứng của B.
