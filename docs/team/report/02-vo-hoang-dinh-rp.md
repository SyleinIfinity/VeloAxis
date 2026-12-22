# 02 · Võ Hoàng Định — Hoàn thiện Catalog và chi tiết sản phẩm

[Nhiệm vụ 02](../mission/02-vo-hoang-dinh.md) · [PR #10](https://github.com/SyleinIfinity/VeloAxis/pull/10) · Nhánh `feature/02-vo-hoang-dinh-catalog`, nền `dev` tại `7a4ce70`.

## Đã làm

- Thay tám SVG cũ bằng 13 ảnh minh họa sản phẩm local: ảnh riêng theo dòng xe/màu, mũ, bình nước và ảnh cận cảnh R1/mũ. R1 Đen dùng ảnh đen; Xanh dùng ảnh xanh. Phân biệt mô tả, thông số và đặc điểm nổi bật từng mẫu. Ảnh tạo bằng công cụ `imagegen` tích hợp, không phải ảnh/thông số chính hãng; nguồn prompt tại `frontend/public/catalog/photos/README.md`.
- ProductCard dùng ảnh 4:3, thông tin giá bán/giá gốc/ưu đãi/tồn của cùng biến thể, đặc điểm ngắn và chữ dễ đọc trên mobile. Giá trị chữ nội dung thẻ tối thiểu 14px; badge phụ 12px. Dùng chung thẻ với trang chủ hiện tại của Dũng.
- Cả ảnh, tên và **Xem chi tiết** dùng chung helper `productHref` với query `variant=<id>`. `variantId` là prop tùy chọn để bên gọi chỉ định SKU; mặc định chọn SKU giá thấp nhất trong các SKU khớp bộ lọc. Nhóm giảm giá trên trang chủ đã lọc SKU, nên R1 mở sẵn Xanh/M, giá 20.900.000 ₫. Reload giữ lựa chọn được truyền trong liên kết.
- Chi tiết nhận SKU từ URL; SKU thiếu/sai/thuộc sản phẩm khác không tự chọn nhầm đối với mẫu nhiều SKU. Link sai của SKU mặc định yêu cầu chọn lại tường minh. Phân biệt cỡ hết hàng với tổ hợp không bán; ảnh/gallery, giá, tình trạng và Mua ngay theo lựa chọn. Gọn bảng thông số, bỏ chú thích lặp.
- Thu gọn banner theo nhóm xe/phụ kiện; bỏ khẩu hiệu và dãy điều hướng loại sản phẩm lặp. Hiện danh mục phù hợp, nhãn điều kiện đang lọc có nút xóa riêng; đổi lọc vẫn reset trang. Ẩn phân trang khi chỉ có một trang.
- Dùng drawer dưới 1024px; chỉ một tiêu đề, nội dung cuộn độc lập, nút **Xem kết quả** luôn trong footer. Nút Bộ lọc không xuống dòng ở 320px; giữ keyboard/Escape và trả focus.

## Chạy và xem

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

- Mở `/products?kind=BIKE`, `/products?kind=ACCESSORY` và `/products?sale_only=true`.
- Từ `/` hoặc catalog giảm giá, bấm lần lượt ảnh/tên/Xem chi tiết của R1: phải mở `/products/veloaxis-r1?variant=r1-green-m`, chọn Xanh/M, đúng ảnh xanh và 20.900.000 ₫.
- Thử R1 với `variant=r1-black-m` (ảnh đen), `variant=r1-black-l` (hết hàng), `variant=unknown` hoặc không có query (yêu cầu chọn); `/products/binh-nuoc-flow?variant=unknown` phải yêu cầu chọn phiên bản tiêu chuẩn.
- Dev mặc định dùng local; `VITE_CATALOG_MODE=local` bật tường minh. Chưa có thay đổi về API hoặc chế độ tài khoản. Mua ngay vẫn chỉ xác nhận lựa chọn local, chưa tạo đơn/giữ tồn.

## Kiểm tra

- Lint và build frontend đạt; build bao gồm TypeScript typecheck. `git diff --check` đạt.
- Playwright local **27/27 đạt**, gồm hồi quy catalog/detail/tài khoản/trang chủ và các ca mới: sáu liên kết mở đúng R1 Xanh/M, reload, thiếu/sai/SKU sản phẩm khác/hết hàng, SKU mặc định sai, xóa từng điều kiện, ẩn phân trang một trang, drawer/footer/focus và bố cục 320/390/768/1440px.
- Chạy lại: cài dependencies trong `tests/e2e`, cài Chromium nếu cần, dừng Vite đang dùng cổng 5173, rồi `npm --prefix tests/e2e test -- --config playwright.catalog.config.ts`.
- Đã kiểm tra ảnh thực sự tải được; chụp 20 ảnh ngoài repo cho catalog, phụ kiện, chi tiết, trang chủ, drawer và ảnh cận cảnh. Các màn ở bốn độ rộng không tràn ngang và không có lỗi JavaScript. Sáu ảnh đại diện đã được đính kèm trực tiếp trong mô tả PR #10, không lưu ảnh bàn giao vào repo.
- Frontend CI và Contracts CI trên PR #10 đạt tại commit triển khai `2efe84d`; phần cập nhật báo cáo sau đó chỉ bổ sung liên kết PR và trạng thái bàn giao.
- Chưa chạy E2E tích hợp backend/provider thật hoặc kiểm tra deploy. Toàn bộ giá/tồn/thông số là fixture, không chứng minh nghiệp vụ API đã đạt.

## Phối hợp tiếp

- **Dũng — Mission 02:** dùng `ProductCard`/`productHref` đã sửa; có thể truyền `variantId` khi có SKU ưu đãi cụ thể. `getHomeCollections` hiện tại đã được kiểm tra cùng ba liên kết trên thẻ. Cần Dũng review component và CSS chung trước merge, tránh ghi đè thay đổi giao diện trong nhánh của nhau. Thẻ xếp một cột dưới 640px để giữ cỡ chữ; header/footer/font toàn site và các màn tài khoản thuộc phần của Dũng.
- **API/media:** nối generated client/DTO thật, UUID hãng và URL media khi contract thực thi sẵn sàng. Bộ ảnh PNG hiện dành cho local; cân nhắc tối ưu dung lượng và ảnh đáp ứng khi triển khai media thật. Không thay OpenAPI hoặc schema trong task này.
- **Auth/checkout:** tiếp tục bàn giao `variant_id` và số lượng theo contract chung; backend chốt giá/tồn. Lựa chọn nội bộ trên trang chi tiết hiện cập nhật UI, query URL chỉ khởi tạo từ liên kết; việc giữ lựa chọn qua login/checkout vẫn chờ tích hợp.
