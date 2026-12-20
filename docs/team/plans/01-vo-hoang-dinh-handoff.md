# Bàn giao UI local — Catalog và chi tiết sản phẩm

Nhánh làm việc: `feature/catalog-product-detail`, nền `dev` tại `3229b20`.
Thực hiện FR-S01, FR-S02 và giao diện điểm giao Mua ngay của FR-O01. Bàn giao trên nhánh tính năng để review trước khi merge vào `dev`.

## Chạy và xem

Từ root repo:

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Mở `http://127.0.0.1:5173/products`. Catalog/detail không cần backend hoặc database.

| Route thử | Nội dung |
|---|---|
| `/products?kind=BIKE` | 8 xe mẫu, 6 sản phẩm/trang |
| `/products?kind=ACCESSORY` | Mũ bảo hiểm và bình nước, dùng cùng catalog |
| `/products?sale_only=true&in_stock=true` | Lọc giảm giá/còn hàng trên cùng SKU |
| `/products/veloaxis-r1` | Nhiều biến thể: Đen S/M, Đen L hết hàng, Xanh M có giá/ảnh khác |
| `/products/veloaxis-summit` | Mẫu hết hàng vẫn xem được, không mua được |
| `/products/binh-nuoc-flow` | Một SKU mặc định, không có thuộc tính cỡ khung |
| `/products/khong-ton-tai` | Trạng thái 404 |
| `/products?q=khong-co-san-pham` | Trạng thái rỗng |

Dev mặc định dùng fixture nếu không đặt `VITE_CATALOG_MODE`. Đặt `VITE_CATALOG_MODE=local` để bật chủ động; giá trị khác tắt fixture. Production build mặc định không phục vụ dữ liệu mẫu. Muốn build bản demo local phải đặt biến này **lúc build**; biến Vite được đóng vào bundle. Chưa có adapter API thật; khi tắt local, UI báo chưa tải được dữ liệu và không tự thay bằng mock.

Trang `/` giữ nội dung bootstrap kiểm tra API và thêm liên kết sang catalog, chờ phần trang chủ của Dũng. Nếu không chạy backend thì trạng thái kết nối ở `/` sẽ báo không kết nối được; hai route sản phẩm vẫn dùng local độc lập.

## Đã làm

- React Router cho route/deep link; TanStack Query cho tải dữ liệu, cache, trạng thái và hủy truy vấn. Tailwind qua Vite, token và stylesheet giao diện chung; cập nhật lockfile.
- Adapter `features/catalog/api/repository.ts`: list, detail, facets. Fixture/type UI tạm thời được tách riêng; không thay đổi backend/OpenAPI/generated client.
- Từ khóa, loại, danh mục, hãng, min/max, sale/stock, sort và page trong URL. Đổi filter reset trang; trang vượt giới hạn được thay bằng trang hợp lệ; reload/Back/Forward giữ điều kiện.
- Điều kiện giá, giảm giá, còn hàng phải khớp cùng SKU. Card dùng giá của SKU khớp bộ lọc; đánh dấu rõ khi chỉ một số phiên bản giảm giá.
- Chi tiết có gallery, thông số theo loại, giá gốc/giảm, màu/cỡ, trạng thái, số lượng nguyên dương. Đổi màu/cỡ không giữ ảnh hoặc giá cũ của lựa chọn trước.
- Mua ngay khóa khi chọn chưa đủ, tổ hợp không bán, hết hàng hoặc số lượng sai. Bấm hợp lệ mở hộp xác nhận local, hiển thị SKU/số lượng; chưa tạo đơn hoặc giữ hàng.
- Header/footer, ProductCard, ảnh fallback, nhãn tồn, loading, empty, error/retry, 404; drawer dùng native dialog, focus/keyboard/Escape; mobile/tablet/desktop.
- Toàn bộ ảnh mẫu là SVG minh họa tạo trong repo, không cần mạng ngoài. Tên/giá/thông số chỉ là dữ liệu demo.

## Phối hợp tiếp

| Phần | Điểm cần thống nhất/tích hợp |
|---|---|
| Dũng — layout/trang chủ | Tái sử dụng `StorefrontLayout`, `ProductCard`; rà soát token, điều hướng và ownership file shared. Phần chung hiện là nền tối thiểu cho task Định, chưa có xác nhận từ thành viên khác. |
| API catalog | Thay implementation repository bằng generated client sau khi backend export DTO thật; mapping sang Product/Variant hiện tại. Query local dùng `category_id`, `brand_id` theo API Design; `brand_id` hiện là tên hãng trong fixture, cần đổi sang UUID khi tích hợp. Sort hiện là allowlist local, cần mapping allowlist backend. |
| Login/checkout | Nối lựa chọn `variant_id` + `quantity` từ SKU được chọn; thống nhất cách giữ lựa chọn qua login. Dialog hiện chỉ là chỗ bàn giao UI, chưa có auth, quote hoặc navigation sang checkout. |
| Media | Thay SVG bằng media DTO; bổ sung refresh URL ảnh hết hạn theo contract thật. |

Frontend chỉ kiểm tra UX; backend vẫn phải kiểm tra lại giá, quyền và tồn trước khi tạo đơn. Chưa kiểm chứng các AT tích hợp với backend, auth hoặc checkout; không coi fixture là bằng chứng cho AT-10/12 đầy đủ.

## Kiểm tra

```powershell
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run build
npm --prefix tests/e2e ci
# Chỉ cần làm lần đầu trên máy:
npm --prefix tests/e2e exec -- playwright install chromium
npm --prefix tests/e2e test -- --config playwright.catalog.config.ts
```

`playwright.catalog.config.ts` tự chạy Vite trên loopback, không cần Make/Python/database. Cổng 5173 cần trống trước khi chạy suite. Config E2E mặc định của repo vẫn giữ smoke API thật và `make`; chưa chạy suite mặc định trong lần bàn giao này vì máy không có Make.

Các ca local bao phủ: biên giá và điều kiện cùng SKU, URL/pagination/history/reload, sort, giá nhập sai, empty/reset, drawer/Escape/focus, trang vượt giới hạn, ảnh lỗi, loading/lỗi nguồn dữ liệu, chọn SKU/giá/ảnh, số lượng 0/lẻ, hết hàng, một SKU mặc định, gallery, 404 và mobile không tràn ngang. Kiểm tra thêm layout 390/768/1440px và không có lỗi JavaScript trên sáu màn chụp ảnh.

Kết quả xác minh: lint, typecheck và production build đạt; suite UI local **10/10 đạt**. Đã chụp sáu màn ở 390/768/1440px, không có lỗi JavaScript hoặc tràn ngang. Đã mở production preview và xác nhận mặc định không trả sản phẩm mẫu khi chưa bật local. `git diff --check` đạt. Các kiểm tra này không gọi dịch vụ cloud và không ghi database.

## Ảnh bàn giao

- [Catalog desktop](../evidence/catalog/catalog-desktop.png)
- [Phụ kiện desktop](../evidence/catalog/accessories-desktop.png)
- [Chi tiết desktop](../evidence/catalog/detail-desktop.png)
- [Catalog mobile](../evidence/catalog/catalog-mobile.png)
- [Chi tiết mobile](../evidence/catalog/detail-mobile.png)
- [Catalog tablet](../evidence/catalog/catalog-tablet.png)

Nguồn tham chiếu triển khai thư viện: [React Router declarative](https://reactrouter.com/start/declarative/installation), [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/quick-start), [Tailwind Vite](https://tailwindcss.com/docs/installation/using-vite). Phạm vi và quy tắc nghiệp vụ theo các tài liệu đã dẫn trong [kế hoạch](01-vo-hoang-dinh.md).
