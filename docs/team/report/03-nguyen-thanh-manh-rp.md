# 03 · Nguyễn Thành Mạnh — Tài khoản, đơn hàng, điều hướng và sản phẩm trên Storefront

[Nhiệm vụ 03](../mission/03-nguyen-thanh-manh.md) · `feature/02-nguyen-thanh-manh-chatbot-rag` từ `origin/dev@88ef622` · Chưa mở PR

## Đã làm

| Bước | Cách tái hiện và tình trạng ban đầu | Kết quả trên nhánh |
|---|---|---|
| 1. Tài khoản | Mở ví khi `/me` lỗi 503, đổi khách rồi quay lại. Vào hồ sơ, sửa tên và thử đổi email. Trước đây lỗi tạm thời dễ bị hiểu là hết phiên và email đã có vẫn sửa được. | Giữ URL, cho thử lại, dọn cache riêng khi đổi chủ. Hồ sơ mặc định chỉ đọc. Hủy không gọi API, lưu chỉ gửi tên hoặc điện thoại đã đổi. Tách bổ sung email lần đầu và đổi avatar. Chọn địa giới trong hai ô tìm kiếm không dấu. |
| 2. Đơn hàng | Mở đường dẫn cũ lọc đơn đã hủy, đổi trang rồi mở chi tiết. Trước đây ba trạng thái tách riêng và đơn đã kết thúc vẫn có liên kết theo dõi. | Bảy tab, **Lịch sử** gọi `GET /orders?status_group=history` theo hợp đồng đã có trên dev. Máy chủ lọc trước khi phân trang. Danh sách và chi tiết cùng bỏ liên kết theo dõi khi đơn không còn phù hợp. |
| 3. Điều hướng | Rê chuột hoặc chạm avatar rồi mở chuông, tìm kiếm và danh mục xe. Trước đây avatar dẫn thẳng tới hồ sơ. | Menu tài khoản dùng được với bàn phím và chạm. Chỉ mở một lớp trên header. Esc trả tiêu điểm. Đã sửa màu số lượng giỏ, nhãn, lỗi, biểu tượng mật khẩu và kiểu chữ. |
| 4. Sản phẩm | Lọc đợt riêng chỉ áp dụng bản L, mở sản phẩm có hai SKU trùng màu và cỡ. Trước đây có thể chọn nhầm cấu hình và mất danh sách nếu hãng lỗi. | Tách truy vấn, giữ điều kiện trên URL, dùng `variant_id` cho hình, giá, tồn, thông số, yêu thích và mua ngay. Khi cần chọn cấu hình, thẻ dẫn đến trang chi tiết. Có hoàn tác bỏ yêu thích. |

## Chạy và xem

- Chuẩn bị môi trường kiểm thử theo [hướng dẫn local](../../development/local-setup.md). Chỉ dùng dữ liệu giả lập hoặc DB kiểm thử riêng. Với bộ tích hợp, bắt đầu từ PostgreSQL mới, chạy `uv run python -m scripts.isolated_db` và `uv run python -m scripts.seed_erd_v7 --test` trong backend sau khi đặt biến môi trường kiểm thử.
- Thử `/account`, `/account/address`, `/account/orders`, `/products?size=L` và đường dẫn có `variant_id`. Các tình huống có độ trễ, 503, chuyển khách, ưu đãi riêng, avatar và mua ngay nằm trong `tests/e2e/split/storefront-03.spec.ts`.

## Kiểm tra

- `make check` đạt 356 ca backend, lint, kiểm tra kiểu và build hai ứng dụng. Khi dùng lại DB đã chạy suite, 7 ca báo cáo, đơn và giao dịch lỗi do dữ liệu tích lũy và tồn đã thay đổi. DB cô lập mới đạt toàn bộ. Không chạy trên DB chung.
- Chromium với fixture và API giả lập · `npm --prefix tests/e2e test -- --config=playwright.config.ts` đạt 148/148. Đã thử các độ rộng 320, 390, 500, 768, 1440 px. Thu chiều cao xuống 430 px để mô phỏng bàn phím. Chưa thử máy thật.
- `make test-web-split` đạt 127/127 ở lần cuối, gồm cả nhận lại trang tin trùng. Một lần trước đó, ca chờ nút Thanh toán trong danh sách đơn hết thời gian. Chạy lại nguyên bộ đạt, chưa xác định nguyên nhân lần chờ quá hạn.
- FastAPI và PostgreSQL cục bộ · `playwright.account-live.config.ts` đạt 2/2 với bộ nhận email cục bộ. `playwright.vouchers.config.ts` đạt 8/8. `catalog-live.spec.ts` đạt 3/3 ở 390, 768, 1440 px với hai ứng dụng chạy chế độ API, cấu hình Playwright tạm và DB riêng. Đã tạo sản phẩm từ Admin và kiểm tra SKU công khai trên Storefront.
- Ảnh · Cuộn hết lưới `/products` ở chế độ fixture, đợi giải mã từng ảnh, cộng `encodedBodySize` của các tài nguyên ảnh trong ba phiên Chromium mới cho mỗi độ rộng. Trung vị ở cả 390 và 1440 px giảm từ **20.043.342 xuống 165.950 byte**. Thẻ dùng WebP 400 và 800 px, trang chi tiết giữ ảnh gốc. Số đo chỉ áp dụng cho bộ ảnh mẫu cục bộ.

## Phối hợp tiếp

- Dũng và An cần xác nhận ảnh gốc trong seed. `urban.png` đang dùng chung cho Giant Revolt 2 và Dahon Mariner D8, `helmet.png` cho mũ Giro và găng Shimano, `r1-closeup.png` cho khóa ABUS và bơm Topeak, `bottle.png` cho bình Zéfal và túi Topeak. Không tự gán ảnh hoặc thời hạn bảo hành khi thiếu nguồn.
- Thao tác thêm giỏ lúc chờ xác thực chỉ được giữ trong trang đang mở. Tải lại trước khi xác thực xong có thể mất thao tác chờ. Chưa xác nhận chất lượng ảnh khi phóng trên thiết bị thật.
- Dùng chung một nhánh với [nhiệm vụ 02](02-nguyen-thanh-manh-rp.md). Ảnh minh chứng dùng dữ liệu mẫu, để ngoài repo. Chưa đẩy nhánh hoặc mở PR.
