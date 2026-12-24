# 02 · Trần Nguyễn Thanh Dương — Danh mục, giỏ hàng và checkout

[Nhiệm vụ 02](../mission/02-tran-nguyen-thanh-duong.md) · Nhánh `feature/02-tran-nguyen-thanh-duong-shop-checkout`, tạo từ nhánh Định (`75db33b`).

## Đã làm

- **Danh mục** (Tất cả, Xe đạp, Phụ kiện, Khuyến mãi): một layout, một thanh lọc (từ khóa, danh mục, mức giá, sắp xếp, giảm giá, còn hàng) giữ trên URL; card ảnh 4:3 có nhãn % giảm và nhãn hết hàng; mở đúng `variant_id`.
- **Chi tiết sản phẩm:** thêm **Thêm vào giỏ** cạnh **Mua ngay**, giữ nút yêu thích, thông số gọn ở cột phải.
- **Giỏ hàng:** nút và badge trên header, ngăn kéo bên phải, tăng/giảm/xóa, lưu localStorage.
- **Checkout:** Mua ngay (một dòng, không đụng giỏ) hoặc từ giỏ (nhiều dòng, trừ đúng số đã đặt sau khi tạo đơn); địa chỉ mặc định từ sổ địa chỉ, đổi/thêm cho riêng đơn này; chọn Stripe (mặc định) hoặc COD; giữ Idempotency-Key, kiểm tra giá/tồn và luồng kết quả.
- Dùng lại `LocationSelector` và form địa chỉ của Định (tách thành `features/account/AddressForm.tsx`).

## Dữ liệu mẫu và khác biệt so với mẫu

- Đơn hàng (kể cả nhiều dòng và COD) vẫn tạo trên **kho đơn mẫu** trong trình duyệt vì backend chưa có API tạo đơn. Đơn này không hiện ở `/account/orders`, và liên kết **Chi tiết đơn** ở trang kết quả không mở được đơn mẫu.
- Dữ liệu mẫu chỉ có còn/hết hàng: giới hạn chung **10** mỗi SKU. Phí giao hàng là 0.
- Giao diện theo ảnh mẫu 02–07, 15, 16 (header, footer, card, chi tiết, checkout, ngăn kéo); style gom ở `frontend/src/shop.css`.
- Khác ảnh mẫu: tên và giá sản phẩm theo dữ liệu mẫu hiện có; hiện “Còn hàng” thay vì số lượng còn; chưa có nút chatbot và liên kết “Quản trị cửa hàng” (ngoài phạm vi); giữ nút yêu thích của Định cạnh SKU.
- Ngăn kéo giỏ theo bố cục ảnh mẫu, thêm đơn giá, dòng phí giao hàng và nút “Tiến hành đặt hàng” theo mô tả nhiệm vụ. Checkout theo ảnh mẫu: họ tên và số điện thoại là ô nhập (không gộp một dòng), bỏ ô ghi chú.
- Sửa đổi giỏ ngay trên trang checkout thì đơn cập nhật theo; sau khi đã tạo đơn, trang giữ danh sách đã đặt.
- Thêm vượt 10 sản phẩm một SKU thì giỏ dừng ở 10, chưa có thông báo.
- Đơn đặt từ giỏ: bấm Back ở trang thanh toán mô phỏng sẽ thấy “Chưa chọn sản phẩm” (giỏ đã dọn); đơn mẫu không mở lại được từ tài khoản.
- Thẻ sản phẩm chỉ ghi trạng thái khi **Hết hàng**.
- Bỏ ô lọc thương hiệu; URL `brand_id` vẫn hoạt động. Mỗi trang 12 sản phẩm.

## Chạy và xem

`npm --prefix frontend run dev` (cần backend cho đăng nhập và địa chỉ), mở `/products`, thêm vào giỏ, **Tiến hành đặt hàng**.

## Kiểm tra

- `npm --prefix frontend run lint` và `run build`: đạt.
- Playwright trên Vite local: 87/88 đạt; ca `bootstrap` cần API đang chạy. CI của [PR #20](https://github.com/SyleinIfinity/VeloAxis/pull/20) đạt cả 3 job (`check` × 2, `account-task03`) ngày 24/12/2026.
- 390px và 1440px: không tràn ngang, không lỗi JavaScript trên danh mục, chi tiết, giỏ, checkout.
- **Chưa kiểm chứng** với backend và PostgreSQL thật (máy không có): auth, địa chỉ và tỉnh/phường được mock trong test. Chưa thử Stripe thật, chưa deploy.

## Phối hợp tiếp

- Người phụ trách backend/payment: cần quote, tạo đơn (nhiều dòng, `payment_method`), tồn kho theo số lượng; sau đó đổi `getOrderRepository` sang API.
- Còn CSS của bố cục danh mục cũ không còn dùng, có thể dọn sau.
- Ảnh minh chứng đính kèm vào PR.
