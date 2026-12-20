# Kế hoạch Võ Hoàng Định — Catalog và chi tiết sản phẩm

Trạng thái: đã triển khai UI local; xem [bàn giao, cách chạy và phần chờ tích hợp](01-vo-hoang-dinh-handoff.md). Các checklist dưới đây giữ vai trò tiêu chí của toàn task, gồm cả phần tích hợp chưa hoàn thành.
Cơ sở khảo sát: nhánh `dev`, commit `3229b20`.

## 1. Mục tiêu và phạm vi

Hoàn thành nhiệm vụ trong [phân công cá nhân](../mission/01-vo-hoang-dinh.md), ưu tiên FR-S01, FR-S02 và điểm bàn giao sang FR-O01:

- `/products`: một màn catalog dùng cho xe đạp và phụ kiện; tìm kiếm, lọc, sắp xếp, phân trang và liên kết chi tiết.
- `/products/:slug`: gallery, thông tin, thông số, chọn SKU, giá, tình trạng, số lượng và Mua ngay.
- Dùng chung header, footer và ProductCard với phần trang chủ của Huỳnh Minh Dũng; có thể nhận bộ lọc giảm giá từ điều hướng chung.
- Giao diện tiếng Việt, giá VND; desktop/mobile; loading, empty, error, retry và disabled phù hợp.

Giỏ hàng, so sánh, bộ lọc thuộc tính nâng cao, chatbot, triển khai checkout/thanh toán và backend catalog nằm ngoài task này. Các nút hướng dẫn chọn cỡ, hỏi AI, nội dung marketing và sản phẩm gợi ý trong mockup chỉ bổ sung khi có yêu cầu và dữ liệu được chốt.

## 2. Hiện trạng và phụ thuộc

| Quan sát từ code | Hệ quả với kế hoạch |
|---|---|
| `frontend/src/main.tsx` chỉ có trang kiểm tra kết nối | Cần bước thiết lập route và điểm gắn layout trước hai màn catalog/detail. |
| Chưa có component dùng chung hoặc stylesheet giao diện | Thống nhất ownership với Dũng trước khi tạo header/footer, ProductCard và token. |
| Dependencies hiện có React, Vite, TypeScript và openapi-fetch | React Router, TanStack Query, Tailwind và công cụ unit test được tài liệu định hướng nhưng chưa cài. Chốt phạm vi bootstrap và phiên bản với người phụ trách, rồi cập nhật lockfile trong thay đổi riêng; không tự thêm dependency khi chỉ lập kế hoạch. |
| Generated OpenAPI chỉ có health endpoints | DTO và query catalog trong tài liệu mới ở mức thiết kế; làm UI local qua adapter, tích hợp generated client sau khi contract được chốt. |
| Có Playwright và một bài kiểm tra bootstrap | Mở rộng E2E cho catalog/detail; chưa có script Vitest để gọi là đã sẵn sàng. |
| Đang làm việc theo `dev`; Git Workflow còn ví dụ từ `main` | Dự kiến nhánh tính năng từ `dev` theo yêu cầu phiên này; xác nhận nhánh đích PR với nhóm trước khi bàn giao. |

Các điểm cần phối hợp trong mốc đầu:

1. **Dũng:** ownership layout/token, API props của ProductCard, route từ trang chủ và menu sang catalog; cách giữ lựa chọn khi qua đăng nhập.
2. **Người phụ trách frontend/nhóm trưởng:** bootstrap thư viện đã chọn, file router/provider dùng chung và màu/token đang mang trạng thái đề xuất trong Design System.
3. **Người phụ trách API catalog:** DTO summary/detail, enums `kind`, danh mục/hãng, sort allowlist, metadata phân trang và ánh xạ query. Frontend Architecture dùng `category`/`brand`, API Design dùng `category_id`/`brand_id`; cần chốt mapping thay vì coi hai mô tả là một contract thực thi.
4. **Người phụ trách auth/checkout:** cách bàn giao `variant_id` và `quantity`, return path sau login. Không truyền giá từ client làm nguồn chốt tiền.

## 3. Các mốc triển khai

Ước lượng 6–7 ngày làm việc tập trung cho UI local và bàn giao, không phải hạn cam kết. Thời gian chờ API/review tính riêng. Mốc 1–5 có thể hoàn thành với dữ liệu mẫu; mốc 6 phụ thuộc API/auth/checkout.

| Mốc | Ước lượng | Công việc | Kết quả cần đạt |
|---|---|---|---|
| 1. Chốt nền tảng và điểm giao | 0,5 ngày | Đọc tài liệu tham chiếu, thống nhất các phụ thuộc ở mục 2; xác định file shared do ai sửa. | Checklist route, DTO local, ownership và các điểm chờ tích hợp rõ ràng. |
| 2. Khung UI và dữ liệu mẫu | 1 ngày | Gắn route trong SPA; dùng layout/token chung; tạo adapter local, fixture và ProductCard/Price/StockBadge có thể tái sử dụng. | Mở trực tiếp hai route được, card dẫn đúng slug; fixture bao phủ xe, phụ kiện, giảm giá và hết hàng. |
| 3. Catalog dùng chung | 1,5 ngày | Tìm kiếm; lọc loại/danh mục, hãng, giá, giảm giá, còn hàng; sort, pagination; URL state và drawer mobile. | Đổi điều kiện cập nhật URL, reset trang khi phù hợp; tải lại và Back/Forward khôi phục đúng; xe/phụ kiện dùng cùng màn. |
| 4. Chi tiết và lựa chọn SKU | 1,5 ngày | Gallery, thông số theo loại, bộ chọn biến thể, giá/tình trạng theo SKU, số lượng, điều kiện bật Mua ngay. | Không mua tổ hợp không tồn tại/hết hàng; chuyển biến thể không để lại giá/ảnh/trạng thái cũ. |
| 5. Hoàn thiện và kiểm thử UI local | 1–1,5 ngày | Trạng thái lỗi/trống/loading/404, ảnh lỗi, keyboard/focus, responsive; kiểm tra luồng chính và biên. | Có bằng chứng desktop/mobile và checklist đạt/chưa đạt; luồng mock được ghi rõ là local. |
| 6. Tích hợp và bàn giao | 0,5–1 ngày sau khi có phụ thuộc | Nối generated client, kiểm tra API thật và điểm giao login/checkout; chuẩn bị PR. | Ghi rõ phần đã tích hợp, phần chưa có API, lệnh kiểm tra và kết quả thực tế. |

### Checklist catalog

- [ ] Dùng chung trang cho xe và phụ kiện, chỉ hiển thị thuộc tính phù hợp với dữ liệu và phạm vi P0.
- [ ] Bộ lọc từ khóa, loại/danh mục, hãng, khoảng giá, đang giảm và còn hàng; có xóa lọc.
- [ ] Đồng bộ điều kiện với URL; validate giá không âm, min không lớn hơn max, page nguyên dương; xử lý query không hợp lệ mà không crash.
- [ ] Sort dùng allowlist đã thống nhất; kết quả và phân trang nhất quán; không hardcode số lượng trong mockup.
- [ ] Các điều kiện giá/giảm giá/còn hàng phải khớp cùng SKU, tránh ghép thuộc tính từ các SKU khác nhau của một mẫu.
- [ ] Card có ảnh, tên/hãng, giá hiệu lực hoặc khoảng giá/“từ”, giảm giá khi có dữ liệu và nhãn còn/hết; liên kết đúng trang chi tiết.
- [ ] Desktop từ 1024px: sidebar và lưới 3 cột; tablet 2 cột; mobile dưới 640px: 1–2 cột và bộ lọc dạng drawer.

### Checklist chi tiết

- [ ] Breadcrumb, gallery, tên/hãng, mô tả và thông số có dữ liệu; placeholder ảnh lỗi và trạng thái sản phẩm không tìm thấy.
- [ ] Xác định đúng SKU đang bán từ lựa chọn màu/cỡ/cấu hình; sản phẩm không biến thể dùng SKU mặc định hợp lệ.
- [ ] Thay SKU cập nhật giá hiệu lực, ảnh theo dữ liệu và trạng thái còn/hết; vô hiệu hóa tổ hợp không tồn tại hoặc không mua được.
- [ ] Số lượng phải là số nguyên dương; nút Mua ngay khóa khi chưa có lựa chọn hợp lệ. Public UI chỉ hiện còn/hết, không hiện tồn thực/đang giữ/khả dụng chính xác.
- [ ] Bàn giao SKU và số lượng sang login/checkout theo contract đã thống nhất; backend kiểm tra lại giá/tồn trước khi tạo đơn.
- [ ] Khi auth/checkout chưa có, mô tả rõ điểm giao chưa tích hợp trong PR; kiểm chứng payload/callback ở test local, không trình bày luồng này là đã mua hàng thành công.

## 4. Tổ chức file dự kiến

Bám cấu trúc [Frontend Architecture](../../architecture/frontend-architecture.md); tên cụ thể chốt khi triển khai để phù hợp phần dùng chung:

```text
frontend/src/
  app/                              # route/provider dùng chung, phối hợp trước khi sửa
  layouts/                          # Storefront layout chung với Dũng
  pages/storefront/
    CatalogPage.tsx
    ProductDetailPage.tsx
  features/catalog/
    components/                     # filter, grid, gallery, variant, quantity, specs
    api/                            # adapter local và API đã chốt
    model/                          # URL state, lựa chọn SKU, kiểu dữ liệu UI
    fixtures/                       # dữ liệu giả và tình huống lỗi dùng local/test
  shared/
    ui/                             # ProductCard, Price, StockBadge nếu dùng chung
    api/                            # dùng client hiện có; generated sinh từ OpenAPI
tests/e2e/specs/
  catalog.spec.ts
  product-detail.spec.ts
```

Các lớp adapter giữ trang không phụ thuộc fixture. Kiểu UI local là tạm thời, không tự coi là DTO backend; khi có contract, ánh xạ từ generated types và bỏ phần trùng. Mock chỉ bật rõ ràng cho local/test, không tự fallback sang dữ liệu giả khi API thật lỗi.

## 5. Kế hoạch kiểm chứng và tiêu chí hoàn thành

| Nhóm kiểm tra | Tình huống bắt buộc | Liên hệ yêu cầu |
|---|---|---|
| Điều hướng và URL | Trang chủ/menu → catalog → detail; mở deep link; reload; Back/Forward giữ điều kiện; đổi filter reset page. | FR-S01, FR-S02 |
| Catalog | Biên giá, hãng/danh mục, giảm giá/còn hàng cùng SKU, sort và trang cuối; tìm không có kết quả. | FR-S02, BR-G04/G05; tham khảo AT-06/07 |
| SKU và giá | Mẫu một SKU/nhiều SKU, tổ hợp không tồn tại, hết hàng, nhiều mức giá, phụ kiện không có cỡ khung xe. | FR-S01, BR-C03/C06/C07, BR-G04 |
| Mua ngay | Số lượng 0/âm/lẻ/rỗng bị chặn; SKU hợp lệ bàn giao đúng; login giữ lựa chọn khi tích hợp. | Điểm giao FR-O01, BR-O01/O02 |
| Trạng thái | Loading, empty, lỗi mạng có retry, 404, ảnh lỗi; API lỗi không biến thành nhãn hết hàng. | Yêu cầu bàn giao UI |
| Responsive và truy cập | Kiểm tra ở 390px, 768px, 1440px; thao tác bàn phím, focus, label/alt và đóng/mở drawer. | Design System |
| Tích hợp | Dữ liệu backend thay đổi được hiển thị lại; đổi giá/tồn trước checkout chuyển đúng cho luồng xác nhận hoặc từ chối. | Phần storefront của AT-10/12; AT-07 |

Không tính các AT tích hợp là đạt chỉ từ fixture frontend. Bài test catalog/detail dùng dữ liệu local hoặc chặn request test; khi có API thật mới kiểm chứng tích hợp riêng.

Lệnh kiểm tra dự kiến theo tooling hiện có:

```powershell
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run build
npm --prefix tests/e2e test -- specs/catalog.spec.ts specs/product-detail.spec.ts
```

Hai spec trên là file dự kiến cần tạo khi triển khai. Playwright hiện khởi động API/Vite qua `make`; cần cài dependencies/browser và bảo đảm `make`, Python/uv, Node hoạt động trước khi chạy. Chạy lại smoke bootstrap sau khi đổi router/layout. Chỉ bổ sung lệnh Vitest nếu cấu hình đã được thống nhất và triển khai. Dùng `make contracts` khi có thay đổi contract đã được giao, không sửa generated code thủ công.

Hoàn thành khi:

- [ ] Hai route có đủ thao tác P0 và dùng component thống nhất với trang chủ.
- [ ] Checklist chức năng và kiểm tra có kết quả thật; mọi blocker được ghi rõ.
- [ ] Có ảnh desktop/mobile cho catalog xe, catalog phụ kiện, detail và trạng thái cần minh chứng.
- [ ] PR nêu route, FR/BR/AT liên quan, trạng thái đã thử, dependency mới nếu được duyệt, điểm còn dùng mock và điểm chờ API.
- [ ] Lint, typecheck, build và test phù hợp đạt trước khi bàn giao; không ghi pass cho phần chưa chạy.

## 6. Chia thay đổi để review

1. Bootstrap frontend dùng chung nếu được phân công: route/provider/token/dependency, tách khỏi logic catalog.
2. Catalog local và component chia sẻ, kèm kiểm chứng URL/filter.
3. Detail local, lựa chọn SKU và điểm giao Mua ngay, kèm kiểm chứng biến thể.
4. Tích hợp API/auth/checkout khi sẵn sàng, cập nhật kiểu generated qua quy trình chuẩn và chạy lại kiểm tra liên quan.

Mỗi thay đổi có thể review độc lập, thống nhất file shared trước khi làm. UI local được triển khai trên nhánh `feature/catalog-product-detail`; phần tích hợp API/auth/checkout vẫn chờ phụ thuộc như tài liệu bàn giao.

## 7. Tài liệu tham chiếu

- [Task cá nhân](../mission/01-vo-hoang-dinh.md)
- [Storefront Design](../../design/storefront-design.md), [Design System](../../design/design-system.md)
- [Mockup catalog](../../design/mockups/XeDap.png), [mockup detail](../../design/mockups/ChiTietSanPhamXeDap.png)
- [Frontend Architecture](../../architecture/frontend-architecture.md), [API Design](../../architecture/api-design.md)
- [Functional Requirements](../../requirements/functional-requirements.md), [Business Rules](../../requirements/business-rules.md), [Business Processes và AT](../../requirements/business-processes.md)
- [Coding Standards](../../development/coding-standards.md), [Local Setup](../../development/local-setup.md), [Git Workflow](../../development/git-workflow.md)
