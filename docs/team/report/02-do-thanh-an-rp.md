# 02 · Đỗ Thành An — Admin: Gộp Danh mục & Thương hiệu (2 tab) và Dọn Sidebar

[Nhiệm vụ](../mission/02-do-thanh-an.md) · Nhánh `feature/02-do-thanh-an-admin-taxonomy` · Nền `dev` tại `32b114d`.

## Đã làm

- Gộp hai mục Danh mục/Thương hiệu thành mục Danh mục & Thương hiệu, còn 5 mục Sidebar. Thêm route `/admin/catalog`; các route cũ chuyển hướng bằng `replace` tới tab tương ứng.
- Trang chung có hai tab dùng URL `?tab=categories` / `?tab=brands`; URL thiếu hoặc sai tab được chuẩn hóa về Danh mục. Tab có trạng thái được chọn, hỗ trợ phím mũi tên, Home, End.
- Giữ tìm kiếm tên danh mục, lọc Xe đạp/Phụ kiện, thêm/sửa, ẩn/hiện có xác nhận, ảnh đại diện và số sản phẩm. Xếp nhóm cha–con theo thứ tự, tên; loại chính nó và hậu duệ khỏi lựa chọn cha; kiểm tra lại chuỗi cha và tính nhất quán loại khi lưu.
- Giữ tìm kiếm thương hiệu theo tên/quốc gia, logo, số sản phẩm, thêm/sửa, xác nhận ẩn/hiện. Không xóa vĩnh viễn bản ghi hoặc sản phẩm liên quan.
- Bỏ slug thô khỏi danh sách. Slug được tạo từ tên tiếng Việt khi thêm mới đến khi người dùng tùy chỉnh; chỉnh tên bản ghi cũ không tự đổi slug. Đưa trường slug vào Tùy chọn đường dẫn; báo lỗi nếu rỗng, không hợp lệ hoặc trùng.
- CSS riêng cho Catalog: bảng trên desktop, dòng dạng thẻ có nhãn và thao tác trên mobile. Không thay đổi bố cục các trang Sản phẩm/Đơn hàng.
- Duy trì `AdminStore`, fixture local, `sessionStorage` và kiểm tra quyền ADMIN qua AuthContext hiện tại. Không sửa API, Backend, schema, credentials hoặc dữ liệu PostgreSQL. Cập nhật tài liệu [Admin Design](../../design/admin-design.md).

## Chạy và xem

Tại root repo, dùng Node theo `frontend/.nvmrc` và dependencies đã cài:

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Mở `http://127.0.0.1:5173/admin/catalog`. Do Task 01 đã tích hợp AuthContext thật, cần Backend kết nối đúng database dev và tài khoản được cấp quyền ADMIN để mở trang; dữ liệu quản lý danh mục/thương hiệu vẫn là fixture local. Hai URL cũ cần chuyển hướng tới tab tương ứng. Không chạy migration/seed vào shared dev.

## Kiểm tra

- `git diff --check`: đạt.
- `npm --prefix frontend run lint`: đạt.
- `npm --prefix frontend run typecheck`: đạt.
- `npm --prefix frontend run build`: đạt, Vite build thành công trong 2.31s.
- Unit test Admin Taxonomy: đạt 7/7, không có ca kiểm thử thất bại.
- Chưa kiểm thử giao diện, luồng tương tác và responsive
  tại 390px và 1440px do Backend local chưa có chứng chỉ CA
  để kết nối PostgreSQL dev.

## Phối hợp tiếp

- Trên máy Windows, chạy lại lint, build và unit test; khắc phục CA/đăng nhập Admin khi có điều kiện. Kiểm thử hai đường dẫn cũ, chuyển tab/reload; thêm/sửa/ẩn/hiện hai loại dữ liệu, chặn vòng lặp và kiểm tra responsive 390/1440 px trước khi xác nhận nghiệm thu.
- Review các thay đổi và tạo PR vào `dev` từ nhánh nhiệm vụ 02. Chưa commit/push vào repository của nhóm, chưa mở PR hay deploy.
- Sau khi hoàn thành 02, tạo nhánh 03 theo nhiệm vụ; giữ dữ liệu Admin local và cơ chế xác thực đang có nếu chưa được giao tích hợp thật.
