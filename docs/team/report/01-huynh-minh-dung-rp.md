# 01 · Huỳnh Minh Dũng — Trang chủ và tài khoản

[Nhiệm vụ 01](../mission/01-huynh-minh-dung.md) · [PR #3](https://github.com/SyleinIfinity/VeloAxis/pull/3) · Commit triển khai `ced7298`

## Đã làm

- Trang chủ `/` có ảnh chính, nút mở catalog xe đạp, danh mục có sản phẩm và nhóm đang giảm giá. Dùng chung header, footer và `ProductCard` với catalog. Thẻ dẫn đến trang chi tiết theo `slug`. Nhóm trống được ẩn và lỗi tải có nút thử lại.
- `/login` báo lỗi khi thông tin mẫu không hợp lệ, có nút hiện hoặc ẩn mật khẩu và mô phỏng đăng nhập Google/Facebook. `/register` chỉ mở khi bật chế độ xem trước và kiểm tra lỗi theo trường. Đăng ký tài khoản thật vẫn thuộc P1.
- `/account` cho sửa họ tên, email, số điện thoại và ảnh đại diện. Có xem trước ảnh, báo lỗi ảnh, lưu thay đổi, xác minh email mẫu và đăng xuất. Hồ sơ mẫu giữ trong bộ nhớ đến khi tải lại trang hoặc đăng xuất.

## Chạy và xem

Từ thư mục gốc của repo, cài dependencies nếu cần rồi chạy Vite.

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

- Mở <http://127.0.0.1:5173>. Vite dev mặc định bật dữ liệu mẫu cho catalog và tài khoản.
- Mở `/login` và dùng tài khoản mẫu `demo` / `VeloAxis123!`. Để thử xác minh email, chọn **Facebook**, nhập và lưu email mẫu trong hồ sơ rồi dùng mã `123456`.
- Đặt `VITE_ACCOUNT_MODE=off` để tắt luồng tài khoản mẫu và ẩn `/register`. Xem thêm [cấu hình bản xem trước](../../design/storefront-design.md#7-bản-xem-trước-trang-chủ-và-tài-khoản).

## Kiểm tra

- Kết quả tại commit `ced7298`. `npm --prefix frontend run lint` và `npm --prefix frontend run build` đều đạt. Lệnh build bao gồm kiểm tra kiểu TypeScript.
- Playwright local đạt **15/15**, gồm điều hướng trang chủ, trạng thái trống/lỗi, catalog, chọn SKU, đăng nhập, lỗi biểu mẫu, lưu hồ sơ, ảnh đại diện, xác minh email mẫu và đăng xuất. Chạy lại bằng `npm --prefix tests/e2e test -- --config playwright.catalog.config.ts` sau khi cài dependencies và Chromium.
- Đã kiểm tra bố cục ở 320, 390 và 1440 px. Đã kiểm tra bản build mặc định tắt đăng nhập mẫu và ẩn `/register`. Các kết quả trên thuộc đợt triển khai, chưa chạy lại khi viết báo cáo. Chưa kiểm chứng các luồng tích hợp với API và nhà cung cấp thật.

## Phối hợp tiếp

- **Võ Hoàng Định** · Dùng tiếp `StorefrontLayout` và `ProductCard`. Chốt cách truyền SKU ưu đãi để các liên kết của thẻ R1 mở đúng Xanh/M ở trang chi tiết.
- **Nguyễn Lương Bin và Trần Nguyễn Thanh Dương** · Dùng lại bố cục hồ sơ khi thêm đơn hàng trong khu tài khoản. Thống nhất cách giữ SKU và số lượng qua đăng nhập, xác minh email và chuyển đến checkout.
- **Tích hợp API** · Nối catalog, phiên đăng nhập, OAuth, cập nhật hồ sơ, tải ảnh qua media và gửi/xác minh email khi có hợp đồng API thực thi. Đối chiếu [thiết kế API](../../architecture/api-design.md#2-accountauthmedia) và [ADR 0004](../../adr/0004-session-based-authentication.md) trước khi tích hợp phiên.
