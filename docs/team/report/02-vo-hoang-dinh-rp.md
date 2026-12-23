# 02 · Võ Hoàng Định — Hoàn thiện Catalog và chi tiết sản phẩm

[Nhiệm vụ 02](../mission/02-vo-hoang-dinh.md) · [PR #10](https://github.com/SyleinIfinity/VeloAxis/pull/10) · Nhánh `feature/02-vo-hoang-dinh-catalog`, nền ban đầu `7a4ce70`, đã gộp `origin/dev` tại `f5c7dcc` theo review của leader.

## Đã làm

- Thay tám SVG cũ bằng 13 ảnh minh họa sản phẩm local: ảnh riêng theo dòng xe/màu, mũ, bình nước và ảnh cận cảnh R1/mũ. R1 Đen dùng ảnh đen; Xanh dùng ảnh xanh. Phân biệt mô tả, thông số và đặc điểm nổi bật từng mẫu. Ảnh tạo bằng công cụ `imagegen` tích hợp, không phải ảnh/thông số chính hãng; nguồn prompt tại `frontend/public/catalog/photos/README.md`.
- ProductCard dùng ảnh 4:3, thông tin giá bán/giá gốc/ưu đãi/tồn của cùng biến thể, đặc điểm ngắn và chữ dễ đọc trên mobile. Giá trị chữ nội dung thẻ tối thiểu 14px; badge phụ 12px. Dùng chung thẻ với trang chủ hiện tại của Dũng.
- Cả ảnh, tên và **Xem chi tiết** dùng chung target của ProductCard từ `dev`, query `variant_id=<id>` và prop `variantId`; dùng `lowestPricedVariant` chung thay helper riêng. Trang chủ truyền SKU ưu đãi; catalog giảm giá đã lọc SKU nên R1 mở sẵn Xanh/M, giá 20.900.000 ₫. Reload giữ lựa chọn từ liên kết.
- Chi tiết nhận SKU từ URL; SKU thiếu/sai/thuộc sản phẩm khác không tự chọn nhầm đối với mẫu nhiều SKU. Link sai của SKU mặc định yêu cầu chọn lại tường minh. Phân biệt cỡ hết hàng với tổ hợp không bán; ảnh/gallery, giá, tình trạng và Mua ngay theo lựa chọn. Gọn bảng thông số, bỏ chú thích lặp.
- Thu gọn banner theo nhóm xe/phụ kiện; bỏ khẩu hiệu và dãy điều hướng loại sản phẩm lặp. Hiện danh mục phù hợp, nhãn điều kiện đang lọc có nút xóa riêng; đổi lọc vẫn reset trang. Ẩn phân trang khi chỉ có một trang.
- Dùng drawer dưới 1024px; chỉ một tiêu đề, nội dung cuộn độc lập, nút **Xem kết quả** luôn trong footer. Nút Bộ lọc không xuống dòng ở 320px; giữ keyboard/Escape và trả focus.

- Xử lý ba conflict với PR #9 của Dũng và PR #11 của Dương: giữ ảnh/gallery/chọn màu-cỡ/giá/tồn Task 02, font/layout và đăng nhập/đăng ký Google/Facebook mới, đồng thời giữ Mua ngay chuyển sang checkout bằng `variant_id` và `quantity`. Đã bỏ hộp thoại checkout chưa tích hợp. Giữ các test mới của Dũng và bộ checkout, bổ sung xác nhận SKU/số lượng/tổng tiền sau đăng nhập và xác minh email.

## Chạy và xem

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

- Mở `/products?kind=BIKE`, `/products?kind=ACCESSORY` và `/products?sale_only=true`.
- Từ `/` hoặc catalog giảm giá, bấm lần lượt ảnh/tên/Xem chi tiết của R1: phải mở `/products/veloaxis-r1?variant_id=r1-green-m`, chọn Xanh/M, đúng ảnh xanh và 20.900.000 ₫.
- Thử R1 với `variant_id=r1-black-m` (ảnh đen), `variant_id=r1-black-l` (hết hàng), `variant_id=unknown` hoặc không có query (yêu cầu chọn); `/products/binh-nuoc-flow?variant_id=unknown` phải yêu cầu chọn phiên bản tiêu chuẩn.
- Dev mặc định dùng local; `VITE_CATALOG_MODE=local` bật tường minh. Chưa có thay đổi về API hoặc chế độ tài khoản. Mua ngay đi tới checkout local của Dương; chọn Xanh/M, số lượng 2, đăng nhập `demo` / `VeloAxis123!` để thấy `r1-green-m`, số lượng 2 và tổng 41.800.000 ₫. Có thể thử Facebook → xác minh email mẫu bằng mã `123456` → Quay lại thanh toán. Luồng đơn/thanh toán vẫn mô phỏng local, chưa gọi API/Stripe hoặc giữ tồn thật.

## Kiểm tra

- Lint và build frontend đạt; build bao gồm TypeScript typecheck. `git diff --check` đạt.
- Sau khi gộp dev, Playwright local **74/74 đạt**, gồm hồi quy catalog/detail/tài khoản/trang chủ và các ca mới: sáu liên kết mở đúng R1 Xanh/M, reload, thiếu/sai/SKU sản phẩm khác/hết hàng, SKU mặc định sai, xóa từng điều kiện, ẩn phân trang một trang, drawer/footer/focus và bố cục 320/390/768/1440px; giữ các ca social của Dũng và toàn bộ checkout/repository của Dương. `product-detail.spec.ts` xác nhận tới checkout, đúng SKU/số lượng/tổng 41.800.000 ₫; luồng Facebook qua xác minh cũng kiểm tra cùng tổng này.
- Chạy lại: cài dependencies trong `tests/e2e`, cài Chromium nếu cần, dừng Vite đang dùng cổng 5173, rồi `npm --prefix tests/e2e test -- --config playwright.catalog.config.ts`.
- Đã kiểm tra ảnh thực sự tải được; chụp 20 ảnh ngoài repo cho catalog, phụ kiện, chi tiết, trang chủ, drawer và ảnh cận cảnh. Các màn ở bốn độ rộng không tràn ngang và không có lỗi JavaScript. Sáu ảnh đại diện đã được đính kèm trực tiếp trong mô tả PR #10, không lưu ảnh bàn giao vào repo.
- Sau khi xử lý conflict, chụp thêm 26 ảnh ngoài repo: trang chủ/catalog/chi tiết/đăng nhập/đăng ký/checkout ở 320/390/768/1440px, cùng checkout qua Facebook/xác minh email ở 390 và 1440px. Không tràn ngang hoặc lỗi JavaScript; kiểm tra trực tiếp tổng 41.800.000 ₫.
- Frontend CI và Contracts CI trên PR #10 đạt tại commit triển khai `2efe84d`; phần cập nhật báo cáo sau đó chỉ bổ sung liên kết PR và trạng thái bàn giao.
- Chưa chạy E2E tích hợp backend/provider thật hoặc kiểm tra deploy. Toàn bộ giá/tồn/thông số là fixture, không chứng minh nghiệp vụ API đã đạt.

## Phối hợp tiếp

- **Dũng — Mission 02:** giữ prop `variantId`, query `variant_id`, target chung của ba liên kết và helper `lowestPricedVariant` từ dev. Giữ nguyên phần header/footer/font, đăng ký/đăng nhập social của PR #9; bổ sung giao diện thẻ Task 02 và kiểm tra hồi quy chung. Không còn dùng helper `productHref` riêng.
- **API/media:** nối generated client/DTO thật, UUID hãng và URL media khi contract thực thi sẵn sàng. Bộ ảnh PNG hiện dành cho local; cân nhắc tối ưu dung lượng và ảnh đáp ứng khi triển khai media thật. Không thay OpenAPI hoặc schema trong task này.
- **Dương — checkout:** đã nối Mua ngay sang luồng local của PR #11, giữ `variant_id`/`quantity` qua login và xác minh email. Giữ cấu hình test có cả checkout và checkout-repository. Backend/phiên thật, OAuth/email, quote/tạo đơn/Stripe và giữ tồn thật tiếp tục chờ API; không coi checkout local là thanh toán thật.
