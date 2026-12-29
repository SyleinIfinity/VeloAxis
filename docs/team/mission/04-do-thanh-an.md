# 04 · Đỗ Thành An — Khung Admin, đơn hàng và khách hàng

**Người thực hiện** · Đỗ Thành An (`@Thanh-Ann`) · Làm **04 → [05](05-do-thanh-an.md) → [06](06-do-thanh-an.md)**.

**Nhánh** · Tạo `feature/04-do-thanh-an-admin-orders-live` từ `origin/dev` mới nhất. Giữ `feature/04-do-thanh-an-admin-orders-ux` để tham khảo. Chuyển các thành phần còn phù hợp sang `frontend/apps/backoffice/src/`, tránh gộp cả cây `frontend/src/` cũ vào dự án đã tách hai web.

**Bàn giao** · PR vào `dev` và [báo cáo theo mẫu](../report/README.md) tại `docs/team/report/04-do-thanh-an-rp.md`. Ghi kết quả mới sau khi nối API và kiểm tra trên trình duyệt.

**Mục tiêu** · Admin mở đúng đơn, thấy ngay ai phụ trách, giao đến đâu, tiền đã thu chưa và bước tiếp theo là gì. Từ hồ sơ khách có thể mở đúng đơn rồi quay về danh sách ban đầu.

| Thứ tự | Kết quả cần bàn giao |
|---|---|
| 04 | Khung và component Admin, tra cứu đơn, phân công, xử lý giao hàng, thu tiền, hàng hoàn và hồ sơ khách. |
| [05](05-do-thanh-an.md) | Danh mục và hãng, sản phẩm, ảnh GCS, SKU, tra cứu kho, điều chỉnh và duyệt kiểm kê. |
| [06](06-do-thanh-an.md) | Nhân viên, sự cố, voucher, thư, nhật ký, tổng quan đầu ca và báo cáo cuối ca. |

Mỗi nhiệm vụ có nhánh, PR và báo cáo riêng. Mở từng mục menu khi đã có trang dùng được. Nếu cần Backend bổ sung, ghi thao tác bị chặn, API, dữ liệu còn thiếu và người cần phối hợp vào báo cáo, tiếp tục các phần độc lập.

## Đọc trước

- Đỗ Thành An · [01](../report/01-do-thanh-an-rp.md), [03](https://github.com/SyleinIfinity/VeloAxis/blob/f77756b778602f6d0769c6532db35486af693920/docs/team/report/03-do-thanh-an-rp.md) và [04 bản cũ](https://github.com/SyleinIfinity/VeloAxis/blob/f77756b778602f6d0769c6532db35486af693920/docs/team/report/04-do-thanh-an-rp.md) — giữ ý tưởng danh sách và chi tiết, bỏ dữ liệu mẫu và xử lý nghiệp vụ ở trình duyệt.
- [Nguyễn Lương Bin · 03](../report/03-nguyen-luong-bin-rp.md) — dữ liệu đơn Admin, COD, Stripe và nhận hàng hoàn. [Trần Nguyễn Thanh Dương · 03](../report/03-tran-nguyen-thanh-duong-rp.md) — hồ sơ, lịch sử mua, khóa khách và phiên bản tài khoản.
- [Phan Văn Khánh · 05](../report/05-phan-van-khanh-rp.md) — đối chiếu lượng nhập lại. [Võ Hoàng Định · 05](../report/05-vo-hoang-dinh-rp.md) — trạng thái gửi thư theo mã đơn.
- [Phân quyền](../../architecture/api-permissions.md), [hợp đồng API](../../../contracts/openapi/openapi.json), [tách hai web](../../adr/0008-storefront-and-backoffice.md), [nghiệp vụ](../../requirements/business-processes.md) BP-01 và BP-11. Tham khảo [bố cục đơn hàng](../pages/21-admin-orders.png). Các API dưới đây có tiền tố `/api/v1`.

## Dữ liệu thật cho cả ba nhiệm vụ

**Ann dùng ngay dữ liệu thật qua FastAPI và DB dev `veloaxis_lab`.** Không cần tạo bộ dữ liệu mẫu. Bỏ `AdminStore`, fixture, số liệu gắn cứng, nút đặt lại dữ liệu và cách lưu nghiệp vụ trong `sessionStorage` của nhánh cũ.

1. Chạy [Backoffice](../../development/local-setup.md) bằng `npm --prefix frontend run dev:backoffice`, vào `/login` bằng tài khoản nội bộ được cấp. Dùng `@veloaxis/api-client` và đúng phiên Admin. Nếu thiếu CA, cấu hình `PGSSLROOTCERT` ở Backend theo hướng dẫn.
2. Đọc API trước, xóa lọc và kiểm tra đúng môi trường. **Chỉ khi thiếu dữ liệu để xem**, Ann được thêm **1–2 bản ghi thật** qua nghiệp vụ tương ứng vào DB dev. Ưu tiên bản nháp, dùng lại bản đã tạo. Tải lại trang và đối chiếu API, ghi mã nghiệp vụ vào báo cáo. Không tạo hàng loạt, chạy seed, reset hay sửa schema.
3. API lỗi, thiếu quyền hoặc chưa triển khai phải báo đúng nguyên nhân. Không lấy dữ liệu giả thay thế. Các ca cần tạo nhiều dòng, đổi quyền, giao hàng, thu hoặc hoàn tiền, đổi tồn hay gửi thư thật được kiểm tra trên môi trường cô lập với tài khoản kiểm thử. Không dùng giao dịch của khách để thử.

<a id="giao-dien-admin"></a>

## Yêu cầu giao diện Admin cho 04–06

**Làm kỹ giao diện Admin.** Mỗi màn hình cần được kiểm tra trực tiếp bằng chuột, bàn phím và cảm ứng. Lint và build chỉ kiểm tra được một phần.

- Dùng `app/AdminRoutes.tsx` và `layouts/admin/AdminLayout.tsx`. Gom menu theo Điều hành, Kinh doanh, Hàng hóa, Vận hành và Hệ thống. Làm nổi trang hiện tại, tiêu đề và một hành động chính. Chỉ hiện liên kết đã hoạt động. Bảo toàn đường dẫn hợp lệ khi đăng nhập lại và xóa dữ liệu riêng khi đổi phiên.
- Giữ nhận diện VeloAxis với thanh điều hướng tối, vùng làm việc sáng và màu cam cho lựa chọn hoặc nút chính. Dành màu cảnh báo cho việc cần can thiệp. Trên mobile, thu menu vào ngăn có thể đóng, giữ mã đối tượng, trạng thái và thao tác chính trong vùng nhìn thấy. Không để bảng làm tràn ngang cả trang.
- Tận dụng `shared/components/CardLayout.tsx` và `features/admin/components/AdminUI`. Tách khung danh sách–chi tiết, bộ lọc, phân trang, bộ chọn có tìm kiếm, hộp thoại xác nhận, trạng thái và lỗi thành component dùng lại khi có nhu cầu. CSS của Admin đặt riêng, tránh ảnh hưởng Staff và Storefront.
- Canh thẳng hàng tiêu đề, biểu mẫu, cột số tiền và nút. Thân chữ khoảng 14–16 px, phụ chú từ 12 px, vùng bấm trên điện thoại khoảng 44 px. Dùng nhãn tiếng Việt, biểu tượng kèm chữ cho trạng thái, mã nghiệp vụ thay UUID, tiền dạng `15.990.000 ₫` và giờ Việt Nam. Loại bỏ mã kỹ thuật và câu chữ demo.
- Gõ và chọn ngay trong một ô, hủy kết quả tìm kiếm cũ. Giữ bộ lọc, trang, vị trí cuộn khi quay lại. Tránh đưa email hoặc số điện thoại vào URL. Chuyển trang không nháy trắng, đổi lựa chọn nhanh không hiện nhầm chi tiết. Phân biệt đang tải, chưa có dữ liệu, không khớp bộ lọc và lỗi có thể thử lại.
- Khi xác nhận phải thấy đối tượng, tác động và lý do nếu cần. Hủy không gửi lệnh ghi. Giữ focus trong hộp thoại, Esc đóng và trả focus, cảnh báo khi bỏ thay đổi. Khóa nút đang gửi, sau thành công cập nhật cả danh sách và chi tiết.
- Hết phiên thì yêu cầu đăng nhập lại. Mất quyền hoặc bản ghi không còn thì đóng phần dữ liệu cũ. Với 409 tải lại để đối chiếu, 422 chỉ rõ trường cần sửa, 429 báo lúc có thể thử lại. Mất mạng hoặc 5xx phải đọc lại kết quả trước khi cho ghi tiếp.
- Mỗi PR kiểm tra **320, 390, 768 và 1440 px**, chụp ít nhất luồng chính trên điện thoại và desktop, kèm một trạng thái lỗi hoặc rỗng. Che dữ liệu riêng và đính kèm trực tiếp trên PR. Ghi kết quả thật của `npm --prefix frontend run lint`, `npm --prefix frontend run typecheck`, `npm --prefix frontend run build:backoffice` và `make test-web-split`. Nếu một ca chưa thể chạy, nêu cụ thể phần còn vướng.

## 1. Tìm, xem và phân công đơn

- Nâng cấp `pages/admin/OrdersPage.tsx`. Desktop dùng danh sách rộng khoảng 320–360 px và vùng chi tiết co giãn. Màn hẹp chuyển sang từng màn có nút quay lại. Mở `/admin/orders/:id` trực tiếp hoặc tải lại vẫn đúng đơn. Không ép bảng rộng 750 px lên điện thoại.
- `GET /admin/orders` dùng `q`, `status`, `page`, `page_size` và `total`. Tìm mã VA, tên, điện thoại, tên hàng hoặc SKU. Hiện đủ tám trạng thái, gồm hết hạn và đã trả hàng. Bỏ giới hạn cứng 50 dòng. Chưa có bộ lọc tiền, thời gian hay người phụ trách trên API thì ghi yêu cầu bổ sung, tránh lọc riêng trang đang xem.
- `GET /admin/orders/{order_id}` hiển thị người nhận và địa chỉ lúc đặt, ảnh, SKU, màu/cỡ, giá, lượng, giảm voucher, phí giao và tổng đã chốt. Tách lịch sử xử lý, từng lần thanh toán, hoàn tiền và email. Phân biệt lý do khách được đọc và ghi chú nội bộ. Thư được nhà cung cấp tiếp nhận chưa chứng minh khách đã nhận.
- Tìm Staff đang hoạt động qua `GET /admin/staff` có tìm kiếm và phân trang. Chọn người chỉ thay đổi lựa chọn tạm. Hiện người cũ, người mới, lý do rồi xác nhận `PATCH /admin/orders/{order_id}/assignment` với `staff_id`, `version`, `reason`. Gỡ phân công gửi `staff_id=null`. Khóa thao tác với đơn đã kết thúc.

## 2. Tách giao hàng, thu tiền và nhận hàng hoàn

Các lệnh trong năm dòng đầu dùng `POST` dưới `/admin/orders/{order_id}`. Backend quyết định trạng thái cuối.

| Thao tác | Cách xử lý trên UI |
|---|---|
| `/transitions` | Chỉ hiện bước kế tiếp từ đã xác nhận → đang chuẩn bị → đang giao → hoàn tất. Gửi `to_status` và `version` đúng đơn. Chờ Stripe xác nhận thanh toán trước khi cho chuẩn bị. |
| `/cancel` | Dựa vào `cancel_eligible`, yêu cầu lý do và xác nhận. Nếu cần đối soát thì giữ trạng thái chờ, chưa báo đã hủy. |
| `/cod-confirmation` | **Giao xong và thu đủ COD là hai thao tác riêng.** Khi đang giao hoặc đã hoàn tất và còn phải thu, đối chiếu số tiền bằng tổng đơn, nhập thời điểm nếu có. Tránh ghi hai lần. Đơn giao xong chưa thu vẫn phải thấy nhãn cần thu. |
| `/delivery-failures` | Có lý do, phiên bản và lựa chọn giao lại hoặc chờ nhận hoàn. Giao lại vẫn đang giao. Chờ hoàn thì chặn hoàn tất. Chưa tự nhập kho. |
| `/return-inspection` | Nhập theo từng SKU, gửi `received` và `sellable` theo khóa `variant_id` kèm lý do và phiên bản. Hiện số thiếu, số hỏng và số được nhập. Cảnh báo chỉ chốt một lần, kể cả khi thiếu. Chỉ phần bán được mới tăng tồn. |
| Stripe | Đọc tất cả lần thử. Khi có `review_required` hoặc kết quả chưa rõ, hiện cảnh báo, chặn xử lý giao hàng và cho đối soát đúng giao dịch qua `POST /admin/payments/{payment_id}/reconcile`. Không tự xác nhận đã thu. Xem lịch sử hoàn riêng. Chỉ mở `POST /admin/payments/{payment_id}/refund` sau khi Payment Function hỗ trợ và được kiểm chứng. |

**Cần phối hợp với Bin** khi nhiều lần thử Stripe còn mâu thuẫn, thiếu lịch sử phân công hoặc liên kết biên nhận với biến động kho. Ghi rõ giới hạn của API, tránh báo đã giải quyết nghiệp vụ chỉ nhờ ẩn nút.

## 3. Khách hàng và lịch sử mua

Tách `/admin/customers` và `/admin/customers/:id` khỏi quản lý nhân viên. Tra cứu, lọc và phân trang bằng `GET /admin/customers`. Xem hồ sơ qua `GET /admin/customers/{customer_id}`, lịch sử mua qua `GET /admin/customers/{customer_id}/orders`. Mở đơn bằng trang chi tiết ở mục 1.

Admin có thể khóa hoặc mở khách bằng `PATCH /admin/customers/{customer_id}` với `status`, `version` và lý do. Xác nhận đúng khách và cảnh báo phiên bị thu hồi khi khóa. Giữ nguyên lịch sử đơn. Không chuyển khách thành nhân viên.

## Nghiệm thu 04

- [ ] Tìm được đơn ngoài trang đầu và Staff ngoài 20 người đầu. Hủy hộp thoại phân công không làm đổi người. Hai tab cùng sửa thì tab cũ báo xung đột.
- [ ] Kiểm tra cả hai thứ tự thu COD và hoàn tất giao. Một khoản thu duy nhất. Đơn Stripe chưa rõ kết quả có cảnh báo và không hiện thao tác giao.
- [ ] Giao 3, nhận lại 2, bán lại 1 thì chỉ nhập 1. Kiểm tra lại đơn và tồn sau khi tải lại, kể cả lúc mất mạng.
- [ ] Từ khách mở đơn, quay lại đúng trang. Khóa rồi mở tài khoản kiểm thử, kiểm tra lịch sử mua còn nguyên.
- [ ] Nộp minh chứng theo [yêu cầu giao diện](#giao-dien-admin), chỉ rõ phần đã chạy qua API thật và phần chờ Backend.
