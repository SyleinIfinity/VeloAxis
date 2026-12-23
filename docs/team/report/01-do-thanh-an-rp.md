# 01 · Đỗ Thành An — Giao diện quản trị VeloAxis

[Nhiệm vụ](../mission/01-do-thanh-an.md) · Nhánh `feature/01-do-thanh-an-adminfront` · Nền `dev` tại `834e29e`.

## Đã làm

- Thêm khu vực Admin độc lập với cửa hàng, có sidebar desktop, menu mobile, topbar, điều hướng đang mở, đường về danh sách ở trang chi tiết và menu tài khoản. Các route: `/admin`, `/admin/categories`, `/admin/brands`, `/admin/products`, `/admin/products/new`, `/admin/products/:id`, `/admin/orders`, `/admin/orders/:id`, `/admin/assistant`.
- Dùng lại trang đăng nhập local hiện có; mô phỏng truy cập chưa đăng nhập, phiên hết hạn và trạng thái không đủ quyền. Dùng tiếng Việt, VND, thời gian `Asia/Ho_Chi_Minh` và bộ kiểu Admin riêng.
- Tách fixture và `AdminStore` khỏi UI. Sản phẩm/danh mục/thương hiệu lấy từ catalog fixture hiện có; đơn hàng lấy từ checkout fixture. Thay đổi chia sẻ giữa các trang Admin và lưu trong `sessionStorage` của phiên; menu tài khoản có thao tác đặt lại dữ liệu mẫu.
- Dashboard có bộ lọc hôm nay/tuần/tháng/khoảng ngày, số đơn, số đơn đã thu, tổng thu, số mẫu/SKU, biểu đồ thu, đơn gần đây và cảnh báo kho có liên kết tới đúng SKU. Tổng thu chỉ lấy đơn đã thanh toán thành công, có `paid_at`, không bị hủy/hết hạn; mỗi đơn được tính một lần.
- Danh mục có tìm kiếm/lọc, thêm/sửa, trạng thái, danh mục cha cùng loại; chặn tự chọn chính nó hoặc danh mục con làm cha. Thương hiệu có tìm kiếm, thêm/sửa và xác nhận ẩn/hiện.
- Sản phẩm có tìm kiếm theo tên/slug/SKU, lọc loại/danh mục/hãng/trạng thái, giá và tồn khả dụng. Có thêm/sửa, lưu nháp, xuất bản, ẩn/hiện và ngừng bán với xác nhận; hết hàng vẫn được thể hiện riêng với trạng thái sản phẩm.
- Form sản phẩm có 5 tab: thông tin chung, thông số theo loại, hình ảnh, SKU/giá và tồn kho. Hỗ trợ chọn nhiều ảnh local, xem trước, mô tả, sắp xếp, chọn ảnh chính, gán SKU, thay/gỡ ảnh; lỗi file không làm mất ảnh cũ. SKU có cấu hình mặc định, kiểm tra mã/cấu hình trùng, giá niêm yết, giá giảm và lịch giảm. Hộp thoại chỉnh giá nhanh cho chọn SKU cụ thể.
- Tồn kho hiển thị tồn thực/đang giữ/khả dụng; hộp thoại tăng/giảm có số lượng, lý do, xem trước và chặn tồn thực thấp hơn lượng đang giữ. Mỗi lần điều chỉnh được ghi vào lịch sử mẫu. Dashboard có liên kết tới đúng SKU và tab tồn kho.
- Danh sách/chi tiết đơn có bộ lọc, snapshot giá tại thời điểm đặt, lịch sử trạng thái/người thực hiện/lý do, thanh toán từng lần thử, yêu cầu đối soát, điều kiện hủy và nhật ký email. Chuyển trạng thái từng bước; email gửi lại chỉ tạo log mẫu, không thay đổi thanh toán.
- Trợ lý có hội thoại mẫu, câu hỏi gợi ý, tra cứu sản phẩm/SKU/tồn kho/danh mục/đơn/đối soát/tổng thu theo kỳ, trạng thái đang xử lý/lỗi/thử lại. Trợ lý chỉ đọc dữ liệu và không thực hiện thay đổi.
- Không thêm kết nối PostgreSQL, FastAPI, GCS, payment provider, Mailtrap hoặc Ollama. Không sửa schema/OpenAPI/backend.

## Chạy và xem

Yêu cầu Node theo `.nvmrc` (`22.24.0`) hoặc bản Node 22 mới hơn tương thích với dự án. Từ thư mục gốc repository:

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Mở `http://127.0.0.1:5173/admin`. Nếu chưa đăng nhập, ứng dụng chuyển đến trang đăng nhập local dùng chung; thông tin tài khoản xem trên chính trang đó. Vào menu tài khoản để đặt lại dữ liệu mẫu. Chế độ Admin hiện tại dùng fixture local và `sessionStorage`, không cần `.env`, Backend hay Database.

## Kiểm tra

- `git diff --check`: đạt.
- Dùng TypeScript `transpileModule` để phân tích cú pháp 12 tệp TypeScript/TSX mới hoặc được sửa: không có syntax diagnostic.
- Chưa xác minh được lint, typecheck đầy đủ, production build hoặc kiểm thử trình duyệt. Việc cài dependencies bằng `npm ci` trong môi trường thực hiện không hoàn tất trước giới hạn thời gian; môi trường này cũng đang có Node `22.16.0`, thấp hơn `.nvmrc` `22.24.0`. Không ghi nhận các lệnh lint/typecheck/build là đã đạt.

## Phối hợp tiếp

- Cần chạy lại `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build` và kiểm tra giao diện ở 320/390/768/1440 px trên máy có Node đúng phiên bản trước khi mở PR.
- Xác nhận với nhóm nhánh `dev` vẫn là nền tích hợp hiện tại và rà soát trạng thái đơn/nhật ký email với thành viên phụ trách checkout trước khi merge.
- Fixture là dữ liệu minh họa. Khi tích hợp thật, thay `AdminStore` bằng adapter/API có phân quyền và xác thực lại giá, SKU, tồn, hủy đơn, đối soát ở Backend; ảnh hiện chỉ lưu tạm trong phiên trình duyệt.
