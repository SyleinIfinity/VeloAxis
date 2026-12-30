# 04 · Nguyễn Lương Bin — Khuyến mãi, ví voucher và thông báo cá nhân

[Nhiệm vụ](../mission/04-nguyen-luong-bin.md) · `feature/04-nguyen-luong-bin-storefront-vouchers-notifications` từ `origin/dev` tại `c2898ac` · [So sánh và tạo PR vào dev](https://github.com/SyleinIfinity/VeloAxis/compare/dev...feature/04-nguyen-luong-bin-storefront-vouchers-notifications?expand=1)

## Đã làm

- Ví kiểm tra phản hồi và từng thẻ trước khi hiển thị. Mảng cũ, thiếu số đếm, ngày sai hoặc lỗi dịch vụ đều có **Thử lại** trong khung tài khoản. Bốn mục dùng số toàn ví và tự về trang hợp lệ khi số lượt giảm.
- Khuyến mãi phân biệt chưa có đợt, không khớp bộ lọc và tải lỗi. Bộ lọc sắp hết hạn chỉ lấy đợt còn trên 0 đến 7 ngày. Đăng nhập quay lại đúng thẻ. Khi mất phản hồi nhận mã, trang đọc lại trạng thái trước khi cho thao tác tiếp. Hai trang có tiêu đề riêng.
- Nút thông báo cạnh tài khoản hiển thị tổng chưa đọc của khách. Hộp thư có phân trang, lọc, đánh dấu đã đọc, thử lại và trả tiêu điểm khi đóng. Chỉ mở ví hoặc đường dẫn chi tiết đơn có UUID. Các yêu cầu đọc có tín hiệu hủy, truy vấn tách theo khách và phản hồi ghi muộn không điều hướng phiên mới.
- Giữ nguyên schema, API và client đã sinh. Dữ liệu địa giới mẫu chỉ dùng trong [máy chủ kiểm thử voucher](../../../backend/scripts/serve_vouchers_e2e.py).

## Chạy và xem

Làm theo [hướng dẫn local](../../development/local-setup.md). Từ `/promotions`, thu thập một ưu đãi, xem `/account/vouchers`, chọn **Dùng ngay** và kiểm tra URL theo `release_id`. Mở **Thông báo** bên cạnh tài khoản, chuyển sang **Chưa đọc**, đánh dấu một mục hoặc mở liên kết rồi dùng Esc để đóng hộp thư.

## Kiểm tra

| Bộ kiểm thử | Kết quả trên Windows và Chrome |
|---|---|
| `make test-web-split` | 17/17, trong đó 10 ca ví và ưu đãi giả lập. Kiểm tra dữ liệu sai, 401, 503, mất mạng, quay lại và tải lại, đổi khách, biên thời gian, 200/201/409 và mất phản hồi nhận mã. Mã thứ 21 có cùng ID ở ví, danh sách gộp cỡ 20 hoặc 100 và yêu cầu báo giá. Lỗi trang hai làm hỏng cả lần đọc. |
| `npm --prefix tests/e2e test -- --config=playwright.config.ts notifications.spec.ts` | 5/5 trên Vite local qua `E2E_BASE_URL`, API giả lập. Kiểm tra 21 mục, trang cuối, bấm lặp, lỗi GET/PATCH, đường dẫn ngoài, đơn 404, Esc, chạm và đổi khách khi GET hoặc PATCH còn chờ. |
| `npm --prefix tests/e2e test -- --config=playwright.vouchers.config.ts vouchers-live.spec.ts` | 8/8 với FastAPI và PostgreSQL 17 cô lập tại `veloaxis_vouchers04_e2e_test`. Có chặn API riêng cho ca lỗi và phân quyền. Nhận mã, lọc SKU, áp/gỡ, tạo đơn COD giảm 300.000 đồng, kiểm tra lượt giữ, hủy qua API và mở đơn từ thông báo. Báo giá riêng xác nhận trần 250.000 đồng và mã tặng 200.000 đồng. |
| `make check`, `make contracts-check` | 330/330 pytest, Ruff, ESLint, TypeScript và build cả hai ứng dụng đạt. OpenAPI và client khớp. Bộ backend có ca kết thúc sớm, giữ nguyên giảm giá, chuyển HELD sang USED và giữ thời điểm đọc đầu tiên. |

Kiểm tra 320, 390, 768 và 1440 px bằng Playwright. Độ tương phản thấp nhất trong 10 mẫu chữ đo trên trang ưu đãi ở 320 px là 5,53∶1. Chưa thử điện thoại vật lý hoặc Firefox. Ảnh trước/sau dùng dữ liệu thử và lưu ngoài repo.

Lượt đầu có sai khác chuỗi thời gian giữa UTC và UTC+7. Khi chạy lại trên cùng DB, dữ liệu đã ghi ảnh hưởng báo cáo và tồn kho. Kết quả trên dùng `PGTZ=UTC` và `veloaxis_test` mới, chạy `scripts.isolated_db` và `scripts.seed_erd_v7 --test` trước `make check`. Dừng thủ công các máy chủ Playwright sau khi các ca hoàn tất trên Windows.

## Phối hợp tiếp

- Dương dùng [API ví](../../../frontend/apps/storefront/src/features/vouchers/api.ts) với `walletKeys.checkout(customerId)` và `queryFn: ({ signal }) => fetchAvailableVouchers(signal)`. Hàm đọc từng trang vẫn nhận `fetchWallet(status, page, pageSize, signal)`. Gọi `refreshWallet(queryClient, customerId)` sau giữ, dùng, hủy hoặc trả lượt. Nhánh này giữ nguyên bộ chọn hiện tại trong `CheckoutPage.tsx`. Việc nối hàm dùng chung và hiển thị lỗi tại bộ chọn thuộc Dương 04.
- Mạnh giữ một [NotificationButton](../../../frontend/apps/storefront/src/features/notifications/NotificationButton.tsx) tại điểm gắn trong `StorefrontLayout.tsx`. Có thể truyền `open` và `onOpenChange` để điều phối menu. Khi đổi phiên, dọn các tiền tố `["notifications", customerId]`, `["vouchers", customerId]` và `["promotions", customerId]`. Phần chờ xác thực trước khi vào trang ví thuộc `AccountLayout`.
