# 02 · Huỳnh Minh Dũng — Trang chủ và tài khoản

[Nhiệm vụ 02](../mission/02-huynh-minh-dung.md) · [Báo cáo 01](01-huynh-minh-dung-rp.md) · [PR #9](https://github.com/SyleinIfinity/VeloAxis/pull/9) · Nhánh `feature/02-huynh-minh-dung-storefront`

## Đã làm

- Dùng Be Vietnam Pro cho nội dung tiếng Việt và tiêu đề. Khôi phục tìm kiếm trên mobile, tăng vùng bấm của các thao tác chính, làm rõ mục điều hướng hiện tại và lối vào tài khoản. Footer chia thành nhóm Mua sắm và Tài khoản. Thông báo bản mẫu xuất hiện một lần ở đầu trang.
- Cân chiều cao ảnh chính, tiêu đề và nút khám phá trên mobile. Thêm ảnh cho năm danh mục và căn giữa hàng cuối của danh mục hoặc nhóm sản phẩm giảm giá khi chưa đủ cột.
- Dùng lại `ProductCard` của Storefront. Ảnh, tên và nút **Xem chi tiết** của R1 giảm giá đều mở đúng Xanh/M, giá **20.900.000 ₫** và ảnh SKU hiện có. Tải lại trang vẫn giữ lựa chọn từ liên kết. Mã sai dùng lựa chọn mặc định, SKU hết hàng vẫn bị khóa mua.
- Thu gọn form đăng nhập và đăng ký, thêm biểu trưng Google/Facebook vào các nút đăng nhập và cho hiện hoặc ẩn mật khẩu. Đăng ký hiển thị yêu cầu tối thiểu tám ký tự trước khi gửi. Sau lần gửi đầu tiên, lỗi của trường đã sửa biến mất khi giá trị hợp lệ.
- Bổ sung **Đăng ký bằng Google** và **Đăng ký bằng Facebook** vào `/register` với cùng kiểu nút và biểu trưng như `/login`. Danh tính mới tạo tài khoản mẫu và mở hồ sơ. Danh tính đã đăng ký bị từ chối kèm liên kết sang đăng nhập. Luồng đăng nhập chỉ nhận danh tính đã có, gồm cả tài khoản mẫu vừa tạo trong tab.
- Đưa ảnh đại diện và tên vào cùng khối hồ sơ, đặt trạng thái xác minh cạnh email và tách đăng xuất khỏi nút lưu. Giữ luồng tài khoản và catalog mẫu local của nhiệm vụ 01.

## Chạy và xem

Từ thư mục gốc, chạy `npm --prefix frontend ci` nếu chưa cài dependencies, rồi chạy `npm --prefix frontend run dev`. Mở <http://127.0.0.1:5173>.

- Ở `/`, mở R1 trong nhóm giảm giá bằng ảnh, tên hoặc **Xem chi tiết**. Kiểm tra màu Xanh, cỡ M, ảnh, giá và URL chứa `variant_id=r1-green-m`.
- Ở `/register`, gửi form trống rồi nhập tên đăng nhập. Lỗi tên biến mất ngay, các lỗi chưa sửa vẫn hiển thị. Thử nút hiện hoặc ẩn ở cả hai trường mật khẩu.
- Thử đăng ký Google bằng **Mai Linh** hoặc Facebook bằng **Vũ Khôi**. Sau khi đăng xuất, đăng ký lại bằng cùng danh tính để thấy thông báo trùng. Có thể đăng nhập lại bằng danh tính vừa tạo trong cùng tab. Mã danh tính mẫu tồn tại qua tải lại trang, còn phiên đăng nhập và hồ sơ giữ trong bộ nhớ.
- Ở `/login`, chọn Google để xem hồ sơ mẫu đã xác minh. Chọn Facebook để thử bổ sung email và xác minh bằng mã mẫu `123456`.

## Kiểm tra

- `npm --prefix frontend run lint` và `npm --prefix frontend run build` đều đạt. Lệnh build chạy kiểm tra kiểu TypeScript.
- Suite Playwright local đạt **25/25**. Bốn ca bổ sung thử cả hai nhà cung cấp ở 390 và 1440 px, gồm tạo tài khoản mẫu, báo trùng sau tải lại và đăng nhập lại. Suite vẫn kiểm tra ba liên kết R1, SKU sai hoặc hết hàng, tìm kiếm, lỗi form, ảnh đại diện và xác minh email. Chạy lại bằng `npm --prefix tests/e2e test -- --config playwright.catalog.config.ts` sau khi cài dependencies và Chromium.
- Kiểm tra ở 320, 390, 768 và 1440 px. Trang chủ, chi tiết R1, đăng nhập, đăng ký và hồ sơ không tràn ngang. Đã đối chiếu hàng cuối trên trang chủ và xác nhận bản build mặc định tắt tài khoản mẫu.
- Đã lưu ảnh đăng ký social, thông báo trùng và tạo tài khoản thành công ở desktop và mobile ngoài repo. Giữ nguyên ảnh mẫu của ứng dụng. Chưa chạy bộ E2E có FastAPI hoặc kiểm thử OAuth, email hay checkout thật.

## Phối hợp tiếp

- **Võ Hoàng Định** · Giữ prop `variantId` của `ProductCard` và query `variant_id` trên trang chi tiết khi gộp phần catalog. Ảnh R1 Xanh/M vẫn lấy từ fixture catalog hiện tại.
- **Nguyễn Lương Bin** · Khi bổ sung đơn hàng, dùng lại khối hồ sơ một cột và giữ trạng thái xác minh cạnh email.
- Bản này phục vụ xem trước. API tài khoản, OAuth, media, email và checkout vẫn chờ tích hợp.

<details>
<summary>Nguồn phông chữ và ảnh dùng trong giao diện</summary>

Be Vietnam Pro được lưu local cùng giấy phép OFL. Nguồn phông là [Be Vietnam Pro](https://github.com/googlefonts/BeVietnamPro). Hai biểu trưng dùng bản màu từ [Google Identity](https://developers.google.com/identity/branding-guidelines) và [Facebook Logo 2023](https://commons.wikimedia.org/wiki/File:Facebook_Logo_2023.png), thu nhỏ cùng tỷ lệ cho nút mô phỏng.

Năm ảnh trong `frontend/public/storefront/categories/` được tạo bằng ImageGen tích hợp và lưu dưới dạng JPEG để dùng trên web. Các prompt đã dùng được ghi dưới đây.

- `road.jpg` · Premium editorial cycling photography, a landscape 4:3 photo for the road-bike category of a Vietnamese cycling shop. A helmeted road cyclist in charcoal kit on a graphite drop-bar road bike following a clean paved mountain pass, layered ridgelines of northern Vietnam, subtle orange accent, attentive natural cycling posture, late-afternoon light. Wide enough to see both wheels and recognize the tarmac. Clear main subject, cool green-charcoal palette, no text, logos or watermarks.
- `mtb.jpg` · Premium editorial cycling photography, a landscape 4:3 photo for the mountain-bike category of a Vietnamese cycling shop. One helmeted mountain biker on an olive hardtail with flat bars and knobby tires riding a forest singletrack with exposed roots and a little dust, lush northern Vietnamese forest and muted earthy colors, low natural action angle, physically accurate bike and riding posture. Recognizable trail and complete main subject. No text, logos or watermarks.
- `city.jpg` · Premium editorial cycling photography, a landscape 4:3 photo for the city-bike category of a Vietnamese cycling shop. A commuter wearing a cream overshirt and a helmet rides a deep navy upright flat-bar city bike with rear rack along a separated urban cycle lane beside leafy contemporary storefronts in Hanoi, soft overcast daylight. Camera at bicycle height with both wheels in frame, calm practical commute, subtle charcoal tones. No readable signs, no text, logos or watermarks.
- `helmet.jpg` · Premium landscape 4:3 product photograph for the cycling helmet category of a Vietnamese cycling shop. Single matte charcoal road-cycling helmet with a restrained copper-orange detail, realistic aerodynamic vent openings and a visible chin strap, staged three-quarter view on a textured dark basalt surface with soft directional studio daylight. Gear clearly recognizable, frame centered with space at edges for crops. No text, logos or watermarks.
- `gear.jpg` · Premium landscape 4:3 cycling gear product photograph for a Vietnamese cycling shop. Close-up flat lay of a matte steel-blue cycling water bottle, a pair of black fingerless cycling gloves and compact silver bike multitool, on charcoal concrete at a trailhead. Soft directional daylight, warm orange accents, authentic distinct objects clearly visible, balanced layout with air at edges. No helmets, no text, logos or watermarks.

</details>
