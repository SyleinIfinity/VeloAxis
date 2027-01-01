# VeloAxis · ERD v9

[**Mở sơ đồ đầy đủ**](ERD-v9.png) · [Thiết kế CSDL](../database-design.md) · [Phân quyền API](../api-permissions.md) · [Hướng dẫn migration](../../development/database-migration.md)

**PostgreSQL 17 · `0014_inventory_stocktakes` · 46 bảng nghiệp vụ · 504 cột · 91 khóa ngoại · 8 chỉ mục duy nhất có điều kiện**

ERD v9 kế thừa 44 bảng của v8, gồm D05 cho thông báo, D06 cho hoàn tiền, COD, trạng thái `RETURNED` và lịch sử C06. Kiểm kê thêm hai bảng C08–C09, thêm `stock_movements.stocktake_id` vào C05 và năm khóa ngoại. Đã đối chiếu với [Cloud SQL `veloaxis_lab` sau khi nâng cấp ngày 29/12/2026](../../development/database-migration.md#cloud-sql-ngày-29122026).

| Từ bảng | Cột | Đến bảng | Ý nghĩa |
|---|---|---|---|
| C08 | `submitted_by` | G02 | Nhân viên lập phiếu |
| C08 | `reviewed_by` | G02 | Quản trị viên xét duyệt, để trống khi chờ |
| C09 | `stocktake_id` | C08 | Một dòng thuộc đúng một phiếu |
| C09 | `variant_id` | C01 | Đối chiếu tồn kho của đúng SKU |
| C05 | `stocktake_id, variant_id` | C09 | Mỗi dòng có chênh lệch được duyệt sinh đúng một biến động |

**Khách mua hàng bằng tài khoản A01. Nhân viên và quản trị viên làm việc bằng tài khoản G02.** Hai tài khoản có thể dùng cùng Gmail nhưng có ID, thông tin đăng nhập, phiên và lịch sử riêng. Khi một nhân viên nghỉ việc, tài khoản mua hàng cá nhân vẫn hoạt động.

Chín nhóm bảng A–I tách tài khoản khách và nội bộ, bắt buộc logo thương hiệu, tách lịch sử AI khỏi tư vấn trực tiếp và lưu giỏ theo SKU. Bảng quyền bên dưới mô tả thiết kế đích. Xem [ma trận API](../api-permissions.md) để phân biệt phần đã triển khai và phần còn chờ.

## 1. Tài khoản và nghiệp vụ

### 1.1. Tài khoản khách hàng và nội bộ

| Nghiệp vụ | Khách hàng | Nội bộ |
|---|---|---|
| Tài khoản và vai trò | A01 `khach_hang` mặc định là CUSTOMER khi trả qua API | G02 `tai_khoan_noi_bo` có đúng một vai trò từ G01, STAFF hoặc ADMIN |
| Lời mời | Không dùng | G03 lưu người mời, người nhận, Gmail tại thời điểm mời và hạn sử dụng |
| Tài khoản liên kết | A02 liên kết Google hoặc Facebook | Không có liên kết social |
| Phiên đăng nhập | A03 `phien_khach_hang` | G04 `phien_noi_bo` |
| Xác thực | A04 xác minh hoặc khôi phục cho khách | G05 xác thực nội bộ sau kích hoạt. G03 dành riêng cho lần kích hoạt đầu |
| Sổ địa chỉ và yêu thích | A05 và B06 chỉ thuộc A01 | Không dùng |
| Giỏ hàng | I01 lưu giỏ của A01, I02 lưu các dòng SKU | Không có giỏ nội bộ |
| C02 đơn hàng | Chủ đơn bắt buộc là A01 | Nhân viên phụ trách có thể để trống, khi phân công phải là STAFF đang hoạt động |
| E03 người nhận, E04 ví | Chỉ A01 nhận và sử dụng voucher | Admin lựa chọn người nhận, Staff vận hành trong phạm vi được giao |

Dùng ID và nhóm tài khoản để xác định chủ sở hữu. Hai nhóm có thể trùng email và tên đăng nhập.

### 1.2. Phạm vi thao tác

| Hành động | CUSTOMER | STAFF | ADMIN |
|---|---|---|---|
| Xem sản phẩm và ưu đãi công khai | Có | Có | Có |
| Xem, sửa và đồng bộ giỏ | Giỏ của mình | Không | Không |
| Đặt hàng, thanh toán, xem hoặc hủy đơn cá nhân | Đơn của mình, theo trạng thái | Không | Không |
| Thu thập, áp voucher, quản lý địa chỉ và yêu thích | Của mình | Không | Không |
| Chuẩn bị, giao và hoàn thành đơn | Không | Đơn được giao | Toàn cửa hàng |
| Sửa danh mục, giá, tồn kho | Không | Không | Có, ghi nhật ký |
| Tra cứu tồn kho và báo chênh lệch | Không | Có | Có |
| Lập và xem lại phiếu kiểm kê | Không | Lập, xem phiếu của mình | Xem toàn bộ |
| Duyệt hoặc từ chối phiếu kiểm kê | Không | Không | Có, tách người lập và người duyệt |
| Soạn, phát hành, chọn người nhận, tái sử dụng chương trình | Không | Không | Có |
| Theo dõi đợt, tạm dừng cấp và xử lý thư lỗi | Không | Đợt được giao | Có |
| Khóa hoặc mở khóa tài khoản khách | Không | Không | Chỉ chuyển giữa ACTIVE và SUSPENDED, giữ lịch sử giao dịch |
| Tạo, khóa và thu hồi nhân viên | Không | Không | Chỉ quản lý STAFF |
| Tư vấn trực tiếp H01 | Phiên của mình | Nhận từ hàng chờ, trả lời phiên được giao | Giám sát, điều phối và chuyển giao |
| Xem báo cáo toàn cửa hàng, nhật ký và chat quản trị | Không | Không | Có |

Admin có thể xử lý hủy đơn vận hành theo điều kiện thanh toán. Không vai trò nào được tự đánh dấu Stripe đã thu. Quyền xem, tìm kiếm, đếm, xuất dữ liệu và sửa phải được kiểm tra ở FastAPI theo cùng phạm vi.

### 1.3. Quy tắc tra cứu

`id` và các khóa ngoại liên kết bản ghi. Các trường `ma_dinh_danh_...` phục vụ tìm kiếm và giao tiếp tại cửa hàng. Ví dụ, khi tra VA-000128, nhân viên xem đơn 128 và người mua qua C02.khach_hang_id. Khi cần xem người phụ trách, dùng C02.nhan_vien_phu_trach_id.

| Bảng | Trường | Tên vật lý | Kiểu | Khóa | Ví dụ | Dùng để |
|---|---|---|---|---|---|---|
| A01 `khach_hang` | `ma_dinh_danh_khach_hang` | `customer_code` | VARCHAR(20) NOT NULL | U3 | `KH-000125` | Tìm hồ sơ mua hàng trong phạm vi được phép. |
| G02 `tai_khoan_noi_bo` | `ma_dinh_danh_nhan_vien` | `employee_code` | VARCHAR(20) NOT NULL | U3 | `NV-000012`, `QT-000001` | Tìm nhân viên hoặc quản trị viên. Quyền căn cứ vào G01. |
| H01 `phien_tu_van` | `ma_dinh_danh_tu_van` | `conversation_code` | VARCHAR(24) NOT NULL | U1 | `TV-000125` | Tra cứu yêu cầu tư vấn theo quyền. |
| B01 `danh_muc` | `ma_dinh_danh_danh_muc` | `category_code` | VARCHAR(20) NOT NULL | U2 | `DM-0012` | Tra cứu danh mục khi đổi tên hoặc slug. |
| B02 `thuong_hieu` | `ma_dinh_danh_thuong_hieu` | `brand_code` | VARCHAR(20) NOT NULL | U3 | `TH-0025` | Tra cứu hãng khi lọc và nhập hàng. |
| B03 `san_pham` | `ma_dinh_danh_san_pham` | `product_code` | VARCHAR(24) NOT NULL | U2 | `SP-000125` | Tìm mẫu và toàn bộ SKU của mẫu. |
| B04 `bien_the_san_pham` | `ma_dinh_danh_vach` | `barcode` | VARCHAR(32) NULL | U4 | `GTIN / EAN` | Quét đúng SKU. Lưu dạng chuỗi để giữ số 0 đầu. |
| D01 `thanh_toan` | `ma_dinh_danh_giao_dich` | `transaction_code` | VARCHAR(24) NOT NULL | U5 | `GD-000184` | Tra riêng từng lần thử thu tiền của đơn. |
| E01 `chuong_trinh_khuyen_mai` | `ma_dinh_danh_chuong_trinh` | `program_code` | VARCHAR(24) NOT NULL | U1 | `KM-000012` | Theo dõi chương trình qua nhiều lần tái sử dụng. |
| E02 `dot_phat_hanh_voucher` | `ma_dinh_danh_quang_ba` | `promo_code` | VARCHAR(64) NULL | U2 | `NOEL2026` | Chỉ dùng để tìm đợt PUBLIC đủ điều kiện thu thập. |
| E04 `vi_voucher_khach_hang` | `ma_dinh_danh_voucher` | `voucher_code` | VARCHAR(32) NOT NULL | U2 | `VX-7K9M-2Q8P` | Tra một lượt trong ví của một khách cụ thể. |
| F04 `yeu_cau_xu_ly` | `ma_dinh_danh_yeu_cau` | `issue_code` | VARCHAR(24) NOT NULL | U1 | `YC-000125` | Tra yêu cầu về đơn hoặc kho. F03 và F05 vẫn dùng ma_yeu_cau cho request_id kỹ thuật. |
| B04 `bien_the_san_pham` | `ma_dinh_danh_sku` | `sku` | VARCHAR(80) NOT NULL | U1 | `ATX830-BLK-M` | C03 chụp lại giá trị lúc mua. |
| C02 `don_hang` | `ma_dinh_danh_don_hang` | `order_number` | BIGINT NOT NULL | U1 | `VA-000128` | Hiển thị số 128 có tiền tố VA. |
| C08 `phieu_kiem_ke` | `ma_dinh_danh_phieu_kiem_ke` | `stocktake_code` | VARCHAR(24) NOT NULL | U1 | `PKK-000001` | Tra phiếu và các biến động được duyệt. |
| E02 `dot_phat_hanh_voucher` | `ma_dinh_danh_dot_phat_hanh` | `code` | VARCHAR(64) NOT NULL | U1 | `PH-000025` | Cấp mã ngay khi lưu nháp. |

C05 định dạng ID số 125 thành BDK-000125 khi hiển thị. Các mã khác được cấp khi tạo và giữ nguyên suốt vòng đời bản ghi.

- **Mã tuần tự.** Backend cấp từ sequence hoặc identity, không dùng MAX + 1. Đệm tối thiểu 4 chữ số cho DM, TH và 6 cho KH, NV, QT, SP, VA, GD, KM, PH, YC, BDK, TV, PKK. Không cắt số khi dài hơn. Cho phép khoảng trống trong dãy. Mã nội bộ đã cấp không sửa hoặc tái sử dụng.
- **Mã tùy chọn.** Lưu NULL nếu chưa có mã vạch hay mã quảng bá. PostgreSQL cho nhiều dòng NULL với UNIQUE thông thường. Giữ nguyên số 0 đầu của mã vạch, kiểm tra định dạng theo loại nhập. Chuỗi GTIN / EAN trên hình là loại mã minh họa. Không tạo dữ liệu mã vạch giả.
- **Mã cá nhân.** Sinh ngẫu nhiên phần sau VX bằng bộ sinh ngẫu nhiên an toàn, chỉ dùng ký tự dễ đọc. Nếu trùng UNIQUE thì sinh lại. Cấp một lần khi tạo E04. Gửi lại email giữ nguyên mã. FastAPI đối chiếu chủ ví, thời hạn, điều kiện và trạng thái trước khi sử dụng.
- **Ví dụ voucher.** Chương trình KM-000012 có thể mở nhiều đợt. Đợt PH-000025 có thể quảng bá bằng NOEL2026. Khách thu thập mới nhận VX-7K9M-2Q8P trong ví. Với đợt tặng riêng, ma_dinh_danh_quang_ba phải NULL. Mã riêng và thông tin người nhận chỉ hiển thị cho chủ ví và người có quyền xử lý.
- **Giao dịch.** Một đơn VA-000128 có thể có các lần thử GD-000182, GD-000183 và GD-000184. Mỗi lần thử mới có mã riêng. Gọi lại cùng lần thử trả đúng mã cũ. Giữ mã Stripe riêng để đối soát.
- **Tìm kiếm.** Chuẩn hóa khoảng trắng và hoa thường cho mã nghiệp vụ khi lưu và tìm. Với SKU hiện hữu, kiểm tra trùng trước khi thay quy tắc chuẩn hóa. Ưu tiên khớp chính xác theo loại, hiển thị nhãn loại khi nhiều đối tượng trùng chuỗi. Staff chỉ thấy đơn, đợt và yêu cầu thuộc phạm vi cho phép. Chỉ Admin tra cứu nhân sự và chi tiết giao dịch toàn cửa hàng. Tìm theo mã không thay đổi các khóa liên kết nội bộ.

## 2. Cách đọc

- **PK** là khóa chính. **F1, F2…** là khóa ngoại. **U1, U2…** là khóa duy nhất. **P1…** là chỉ mục duy nhất có điều kiện. Mã được đánh lại trong từng bảng. Ví dụ hai dòng cùng U1 trong E04 tạo một khóa duy nhất trên **cặp** đợt và khách. Dấu **?** sau kiểu dữ liệu cho phép NULL.
- Mũi tên sau F chỉ đến mã bảng cha. Xem mục 5 để tra cột đích và số lượng liên kết. Mỗi FK ghép chỉ tính một lần.
- Với cột tham gia hai FK, đọc theo cặp mã như **F1→B03** và **F2→B04**. F2 của B05 kiểm tra đồng thời sản phẩm và biến thể. F3 của C02 liên kết khoản thu theo đúng đơn. Các khóa U bổ trợ chứa ID đã duy nhất được giữ để PostgreSQL có đích cho FK ghép.
- Các quan hệ đa hình như ID đích của nhật ký và tham chiếu nằm trong JSONB được kiểm tra trong dịch vụ. Chúng không được tính vào số FK. Trên ảnh, dây đi từ dòng FK đến viền bảng cha. Nhãn ở đầu cha ghi bảng con và số FK. Dây cắt nhau có khe trắng. Các cặp cột của FK ghép nằm ở chân bảng con.

## 3. Các ràng buộc cần thực thi

### 3.1. Chỉ mục duy nhất có điều kiện

| Bảng | Mã | Cột | Điều kiện áp dụng |
|---|---|---|---|
| A05 | P1 | `khach_hang_id` | Khi mac_dinh = true |
| B05 | P1 | `san_pham_id` | Khi anh_chinh = true |
| C05 | P1 | `stocktake_id, variant_id` | Khi `stocktake_id IS NOT NULL` |
| D01 | P1 | `don_hang_id` | CREATING, PENDING, PROCESSING hoặc REVIEW_REQUIRED |
| D03 | P1 | `don_hang_id` | Chỉ sự kiện ORDER_PAYMENT_SUCCEEDED |
| E05 | P1 | `voucher_id` | Chỉ HELD hoặc USED |
| G03 | P1 | `nhan_vien_id` | Chưa kích hoạt và chưa thu hồi |
| H02 | P1 | `phien_tu_van_id` | Khi ket_thuc_luc IS NULL |

### 3.2. Đăng nhập và tài khoản nội bộ

1. **Khách hàng.** Đăng ký thường hoặc social chỉ tạo A01. A02 giữ duy nhất cặp nhà cung cấp và ID ngoài, đồng thời giữ duy nhất cặp khách và nhà cung cấp. Cho phép thiếu tên đăng nhập hoặc mật khẩu với social. Khi tạo địa chỉ đầu tiên, đặt mặc định trong giao dịch khóa theo chủ. Xóa địa chỉ cuối trả về sổ trống.
2. **Tách đăng nhập.** Storefront và Backoffice dùng `/login` trên hai origin riêng theo [ADR-0008](../../adr/0008-storefront-and-backoffice.md). Mỗi luồng chỉ tra đúng bảng của mình. Chuẩn hóa email và tên đăng nhập trước khi kiểm tra UNIQUE trong từng bảng. Không ghép tài khoản, tự chuyển vai trò hay thử đăng nhập sang nhóm kia khi sai mật khẩu. Phiên, cookie, CSRF, xác thực và đặt lại mật khẩu được kiểm tra theo đúng nhóm. Không suy ra quyền từ email hoặc tiền tố KH, NV, QT.
3. **Cấp tài khoản.** G01 giới hạn `ma_vai_tro IN ('STAFF','ADMIN')`. G02.nguoi_tao_id trỏ về G02. ADMIN đầu tiên được cấp trong bước khởi tạo quản trị riêng. STAFF bắt buộc có người tạo. Người tạo và người mời phải là ADMIN đang hoạt động, khác người nhận. Không mở đăng ký nội bộ công khai. FK xác nhận bản ghi tồn tại, FastAPI phải kiểm tra vai trò và trạng thái tại thời điểm ghi.
4. **Gửi Gmail.** Admin nhập họ tên, tên đăng nhập và Gmail, tạo G02 ở INVITED cùng G03 và D03 trong một giao dịch. G03 chỉ giữ dấu băm mã. D03 bảo vệ phần cần gửi bằng mã hóa ngắn hạn. Gửi sau commit, ghi từng lần thử ở D04. Thư chứa tên đăng nhập, liên kết một lần và thời hạn. Không gửi mật khẩu. Khi gửi lại, thu hồi lời mời trước kể cả khi đã hết hạn. Hủy các thư cũ còn chờ gửi.
5. **Kích hoạt.** Mở liên kết chỉ hiển thị form. Khi xác nhận, kiểm tra đúng tài khoản STAFF đang INVITED, email nhận vẫn khớp, mã chưa dùng, chưa thu hồi và còn hạn. Khóa bản ghi, đặt mật khẩu, xác minh email và chuyển ACTIVE cùng giao dịch tiêu thụ mã. G02 đang ACTIVE phải có mật khẩu đã băm và mốc xác minh. G05 không được dùng thay G03 để kích hoạt. A04 chỉ được thiếu khách khi xác thực trước đăng ký, luôn gắn mục đích và địa chỉ nhận tương ứng.
6. **Khóa và thu hồi.** Chỉ ACTIVE được mở và dùng phiên. Khi khóa SUSPENDED hoặc thu hồi REVOKED, kết thúc G04, vô hiệu G03 và G05 còn hiệu lực, trả đơn và đợt về hàng chờ. Ghi C07, F05 và giữ lịch sử của G02. Chỉ cho mở lại tài khoản đã kích hoạt bị tạm khóa. Phiên A03, đơn hàng và voucher cá nhân không thay đổi.

### 3.3. Ràng buộc chéo giữa hai nhóm

| Bảng | Ràng buộc dữ liệu và kiểm tra nghiệp vụ |
|---|---|
| C02, C07, E02 | Chủ đơn là A01. Chỉ phân công cho G02 có vai trò STAFF hoạt động. Khi thay đổi người phụ trách, kiểm tra lại quyền trong giao dịch và lưu lịch sử. |
| C05 | Điều chỉnh kho thủ công phải ghi G02 của Admin. Tác vụ tự động theo đơn có thể để trống người thực hiện, phải truy xuất được đơn và lý do. |
| C06, F05 | CHECK theo `loai_tac_nhan`. CUSTOMER chỉ có `khach_hang_id`, INTERNAL chỉ có `noi_bo_id`, SYSTEM để trống cả hai. F05 lưu vai trò tại thời điểm thao tác. C06 F1 luôn kiểm tra đơn, F3 kiểm tra cặp đơn và chủ khi chính khách thao tác. |
| E05 | F1 tới E04 và F2 tới C02 dùng chung `khach_hang_id` bắt buộc. E04 U3 và C02 U4 là đích UNIQUE của hai FK ghép. Một ví của KH-000125 không thể áp vào đơn của KH-000126. |
| F01 | CHECK đúng một người tải lên bằng `num_nonnulls(khach_hang_id, noi_bo_id) = 1`. Khách chỉ tải ảnh hồ sơ của mình. Kiểm tra chủ và mục đích trước khi gắn ảnh. Ảnh sản phẩm cần Admin. Tạo tài khoản trước, gắn ảnh sau. |
| F02 | CHECK đúng một chủ trong `khach_hang_id`, `noi_bo_id`, `ma_khach_bam`. Kênh tư vấn cho khách hoặc khách vãng lai. Kênh quản trị chỉ nhận G02 là ADMIN. Xác nhận lại quyền với mọi tham chiếu trong F03. |
| F04 | Người báo và người xử lý đều là tài khoản nội bộ. Chỉ nhận đúng một đối tượng là đơn hoặc biến thể. Staff báo vấn đề, Admin xử lý. |
| D03 | Đúng một nguồn theo loại thư. Đơn C02, xác thực khách A04, lời mời G03, voucher E04 hoặc xác thực nội bộ G05. Gửi tới cùng Gmail vẫn kiểm tra đúng nguồn, mục đích và chủ thể. |

### 3.4. Catalog và ảnh

- B02 lưu `brands.logo_asset_id UUID NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT`. Mỗi hãng có một logo hiện hành. F01 có thể được tham chiếu nhiều lần. Chỉ lưu tham chiếu tới F01, không tạo thêm cột URL hoặc logo thứ hai.
- Admin tải ảnh lên trước, kiểm tra F01 có mục đích BRAND, trạng thái READY và chưa xóa. Khi gắn logo, khóa bản ghi ảnh và kiểm tra lại các điều kiện này. Chỉ thay logo sau khi ảnh mới sẵn sàng. Không cho xóa mềm hay dọn tệp còn được tham chiếu. Khi tạo mới có thể dùng ID hãng cấp trước cho đích ảnh hoặc gắn đích trong cùng giao dịch.

- B03 xuất bản khi danh mục cùng loại, nhánh danh mục đang hoạt động, dữ liệu bắt buộc và ảnh hợp lệ, có SKU đang bán. Kiểm tra chu trình danh mục ở service. B04 dùng mã SKU duy nhất, giá nguyên dương, khóa cấu hình gồm tất cả thuộc tính phân biệt. Một mẫu chỉ có một cấu hình rỗng DEFAULT.
- B05 có thể gắn ảnh chung hoặc ảnh của biến thể cùng mẫu. Ảnh SKU được chọn theo thứ tự ưu tiên rồi đến ảnh chính của mẫu. Chỉ gắn F01 đã READY đúng mục đích. GCS lưu tệp, C03 giữ tham chiếu ảnh lịch sử. Không ghi signed URL vào DB.
- Mọi chỉnh giá ghi F05 với ID biến thể, người sửa, giá cũ và mới. Không cần thêm bảng giá nếu chưa có yêu cầu phân tích lịch sử giá chuyên biệt.

### 3.5. Kho và đơn hàng

- C03 là dòng bất biến của một đơn. C04 giữ toàn bộ số lượng của dòng đó, lấy số lượng bằng khóa ghép từ C03. Chưa hỗ trợ giữ một phần. Khi C04 đang RESERVED, cộng số lượng vào tổng đang giữ. C01.dang_giu là bộ đếm được cập nhật cùng giao dịch, cần đối chiếu bằng tổng C03 của các lượt RESERVED.
- Ràng buộc DB bảo đảm 0 ≤ đang giữ ≤ tồn thực. Giữ q món ghi thay đổi (0, +q), trả ghi (0, −q), bán ghi (−q, −q) theo thứ tự tồn thực và đang giữ. C05 chỉ cho phép thiếu đơn khi nhập hoặc điều chỉnh độc lập. Dùng khóa chống lặp riêng cho từng biến động. Mỗi lượt giữ chỉ chuyển một lần sang CONSUMED hoặc RELEASED.
- Tổng tiền hàng bằng tổng số lượng nhân đơn giá chốt. Tổng phải trả bằng tiền hàng trừ giảm voucher cộng phí giao. Giá và tiền dùng số nguyên VND. Số giảm trong khoảng 0 đến tiền hàng, phí không âm, tổng thanh toán dương. Chỉ trừ một lần ở cấp đơn. Bảo toàn snapshot lịch sử khi sản phẩm đổi tên, giá hay bị ẩn.
- Cùng người mua và khóa tạo đơn thì so sánh dấu băm nội dung trước khi trả lại kết quả. FastAPI đặt hàng, giữ tồn và giữ voucher cùng giao dịch. Thứ tự giao hàng là CONFIRMED → PREPARING → SHIPPING → COMPLETED. PENDING_PAYMENT có thể chuyển thành CONFIRMED, CANCELLED hoặc EXPIRED sau đối soát. Mọi bước ghi C06.

#### Phiếu kiểm kê C08–C09

1. Staff chọn 1–100 SKU khác nhau và gửi lý do, phiên bản từng SKU cùng số đếm thực tế. FastAPI đọc và khóa C01 theo cùng thứ tự với checkout. Số đếm phải đủ cho lượng đang giữ và lệch tối đa 100.000 đơn vị mỗi dòng. Nếu hợp lệ, lưu C08 `PENDING` cùng C09 gồm tồn, giữ, phiên bản và số đếm. Lúc này C01 và C05 giữ nguyên.
2. Admin khác người lập khóa C08. Khi duyệt, khóa tất cả SKU và so khớp `expected_version`, `on_hand`, `reserved`. Một dòng lỗi thời chặn toàn phiếu với HTTP 409 `STOCKTAKE_STALE`. Admin có thể từ chối phiếu cũ và yêu cầu nhân viên kiểm đếm lại.
3. Khi `APPROVED`, mỗi SKU lệch tạo một C05 `ADJUST`, với `delta_on_hand = counted_on_hand - on_hand`, `delta_reserved = 0`. C01 tăng phiên bản tương ứng. Dòng khớp không sinh biến động. `REJECTED` yêu cầu lý do và giữ nguyên kho. Cả hai lưu người, thời điểm và quyết định tại C08.
4. Ghi phiếu, ghi dòng và nhật ký F05 trong cùng giao dịch khi gửi. Quyết định, biến động, tồn kho và nhật ký cũng phải cùng thành công khi duyệt. Gửi lại cùng khóa và nội dung trả về phiếu hiện có. Lặp quyết định giống nhau của cùng Admin trả kết quả cũ. Đổi nội dung hoặc quyết định đã chốt trả 409.
5. Mã `PKK-` đến từ `seq_stocktake_code`. C08 có hai chỉ mục tìm theo người lập hoặc trạng thái cùng `submitted_at, id`. C09 có PK ghép và chỉ mục riêng cho `variant_id`. C05 dùng FK ghép để ngăn gắn sai SKU. Điều chỉnh trực tiếp và biên nhận hàng hoàn tiếp tục dùng luồng riêng.

### 3.6. Thanh toán và thư

- C02 khởi tạo với khoản thu được ghi nhận để trống. D01 tạo lần thử gắn đơn trước khi gọi Stripe. Khi xác minh đủ số tiền, tiền tệ, định danh, môi trường và trạng thái đã thu, khóa lại đơn rồi gán khoản thu của chính đơn qua F3. Việc ghi nhận, trừ tồn, ghi dùng voucher, lịch sử và outbox cùng commit. Khoản thu bất thường được lưu riêng để đối soát. Không tự mở lại đơn.
- D01 nhận COD khi đã thu đủ, không gắn Session hay Intent. C02 liên kết đúng khoản thu. Khi đã hoàn tất và đã thu, phát một thư. C06 tách ghi chú nội bộ, mã sự kiện giao hàng và số lượng kho kiểm nhận. C02 chuyển RETURNED khi kho kiểm nhận. D06 lưu một yêu cầu hoàn toàn bộ cho mỗi khoản thu Stripe, chỉ ghi REFUNDED khi nhà cung cấp xác nhận.
- D02 tiếp nhận webhook đã xác thực, chống trùng bằng U1 trước khi xác nhận tiếp nhận. Có thể chưa có payment_id. Sau khi liên kết phải khớp nhà cung cấp, môi trường và chế độ. Không xác nhận bằng redirect, không giữ giao dịch DB khi gọi mạng. Hủy hoặc hết hạn chỉ nhả hàng và voucher khi đã chắc chắn không thể thu. Chỉ cho thử lại khi phiên cũ đã đóng an toàn và đơn vẫn đủ hạn.
- D03 có đúng một trong năm FK nguồn. Dùng CHECK theo loại sự kiện và khóa chống trùng theo từng sự kiện nghiệp vụ. Thư trạng thái có thể dùng mã lịch sử C06 trong khóa chống trùng. Mỗi lần thử ghi một D04. Trạng thái nhà cung cấp tiếp nhận khác với thư đã phát tới hộp nhận. Không gửi lại tự động khi kết quả chưa rõ. Mailtrap Live/Sandbox độc lập với Stripe test/live.

- D05 lưu hộp thông báo theo khách, chống trùng bằng `source_key`. `read_at` trống cho biết thông báo chưa đọc. Tra cứu theo `customer_id, created_at, id`.

### 3.7. Voucher

- E01 là chương trình tái sử dụng. E02 giữ quy tắc và phạm vi bất biến khi phát hành. Kiểm tra danh sách ID trong JSONB trước khi phát hành. Thời điểm bắt đầu phải trước kết thúc, số đã cấp từ 0 đến hạn mức. Khóa đợt và ghi E04 cùng tăng bộ đếm trong một giao dịch.
- PUBLIC cho khách tự nhận. TARGETED dùng E03 lưu danh sách do Admin duyệt theo lịch sử mua. Khi cấp, kiểm tra lại đối tượng và email đã xác minh, ghi E04 và D03. Gửi lại không cấp thêm lượt. Staff chỉ vận hành đợt được giao. Tạm dừng cấp mới vẫn cho dùng lượt đã nhận còn hiệu lực.
- Theo phương án v0.3, mỗi khách nhận tối đa một voucher mỗi đợt và mỗi đơn dùng tối đa một voucher. Kiểm tra chủ ví trùng chủ đơn. Chỉ các dòng đủ điều kiện được tính giảm. Giảm cố định không vượt giá trị đủ điều kiện. Giảm theo phần trăm làm tròn xuống và có trần. E04 và E05 cập nhật cùng nhau. Khi trả lượt, giữ E05 ở RELEASED và đưa E04 về AVAILABLE nếu còn hiệu lực, nếu không chuyển EXPIRED.
- F05 chỉ ghi bổ sung. Loại mật khẩu, mã dùng một lần, token và dữ liệu cá nhân không cần thiết khỏi nhật ký.

### 3.8. Chatbot và tư vấn trực tiếp

| Kênh | Bảng | Người gửi | Quyền đọc |
|---|---|---|---|
| AI Storefront | F02, F03 | Khách và trợ lý tự động | Chủ phiên khách hoặc token khách vãng lai |
| AI Backoffice | F02, F03 | Admin và trợ lý quản trị | Chính Admin sở hữu phiên |
| Hỗ trợ trực tiếp | H01, H02, H03 | Người mở phiên và nhân viên nhận tư vấn | Chủ phiên, người đang phụ trách, Admin giám sát có ghi nhật ký |

**H01 — Mở phiên.** Sinh mã TV bằng sequence, bất biến và duy nhất. CHECK đúng một trong hai trường `khach_hang_id` và `ma_khach_bam`. Token khách vãng lai có entropy cao, chỉ lưu bản băm và xác minh khi đọc, gửi hoặc đăng ký nhận tin. Mã TV không thay thế xác thực. Phiên độc lập có thể mở trực tiếp hoặc chuyển từ F02 khi khách đồng ý. Chỉ chấp nhận phiên AI khách cùng chủ còn hiệu lực. Không chuyển phiên Admin, không tự sao chép lịch sử, prompt hay ngữ cảnh AI. Khi dọn F02, đặt FK nguồn thành NULL và giữ lịch sử H.

**H02 — Nhận việc.** WAITING chưa có phân công mở. STAFF đang hoạt động có thể tự nhận, khi đó người phân công là chính nhân viên. ADMIN có thể chỉ định một STAFF đang hoạt động. Khóa H01 và kiểm tra phiên bản trong cùng giao dịch trước khi tạo H02 và chuyển ACTIVE. P1 giới hạn một lượt trực mở. Đổi người phụ trách phải kết thúc lượt trước, lưu lý do rồi mở lượt mới. Khi nhân viên bị khóa, trả phiên về WAITING và cập nhật thời điểm xếp hàng. Không ghi đè lịch sử. CLOSED yêu cầu thời điểm đóng và kết thúc lượt trực, từ chối tin mới. Mỗi lần cần hỗ trợ sau đó mở H01 mới.

**H03 — Gửi tin.** CHECK nội dung không rỗng. `loai_nguoi_gui = CUSTOMER` đại diện chủ H01 kể cả khách vãng lai, bắt buộc `phan_cong_id IS NULL`. Khi `loai_nguoi_gui = STAFF`, bắt buộc có H02 và xác minh người gửi đang phụ trách phiên ACTIVE tại thời điểm ghi. FK ghép F2 ngăn gắn nhầm phân công của phiên khác. F1 luôn kiểm tra phiên kể cả khi F2 trống. Tác giả lấy từ H01 hoặc H02, không nhận danh tính do client tự khai. Khách có thể nhắn khi WAITING hoặc ACTIVE. H03 không chứa tin AI.

**Đồng bộ.** Cấp ID tin bằng BIGINT IDENTITY. Một khóa chống lặp UUID cho mỗi lần gửi, retry cùng chủ và nội dung trả lại tin cũ, khác nội dung thì báo xung đột. Ghi tin và cập nhật thời điểm tin cuối trong cùng giao dịch. Chỉ phát sự kiện sau commit. `da_doc_luc` ghi lần đọc đầu của phía đối diện, Admin giám sát không thay đổi trạng thái đọc. Kiểm tra lại quyền khi bàn giao và ngắt kết nối của nhân viên cũ.

**Chỉ mục.** H01 theo trạng thái và thời điểm vào hàng chờ, theo khách và thời điểm tin cuối. H02 theo nhân viên và phiên đang mở. H03 theo cặp phiên và ID tin để phân trang. Giữ thứ tự thời gian kết thúc sau hoặc bằng thời gian bắt đầu. Ghi F05 khi phân công, bàn giao và đóng phiên, không ghi nội dung tin vào nhật ký.

### 3.9. Giỏ hàng

- Mỗi khách A01 có tối đa một I01, tạo khi ghi lần đầu. Giỏ trống vẫn giữ phiên bản. Không có giỏ nội bộ. Xóa khách sẽ xóa giỏ và các dòng tương ứng.
- I02 tham chiếu B04 theo ID biến thể. Một dòng duy nhất cho mỗi cặp giỏ và SKU. Mặc định số lượng 1, được chọn. Không xóa cứng biến thể còn trong giỏ.
- Khi ghi, dịch vụ khóa giỏ, kiểm tra phiên bản, cập nhật thời điểm dòng thay đổi và tăng phiên bản giỏ một lần trong cùng giao dịch. Phiên bản đầu là 1. Cột thời gian mặc định now() khi tạo.
- Giá và tồn được đọc lại từ catalog và kho. Giỏ không giữ hàng, không lưu giá chốt hoặc tiêu voucher. Khi tạo đơn từ giỏ, kiểm tra lại các dòng được chọn rồi xóa đúng các dòng đã đặt trong cùng giao dịch. Mua ngay độc lập với giỏ.

## 4. Các tình huống cần nghiệm thu

| Tình huống | Kết quả mong đợi | Căn cứ |
|---|---|---|
| Tạo hãng thiếu logo, logo đã xóa hoặc ảnh sai mục đích | Từ chối lưu. Đổi logo hợp lệ không đổi mã hãng | B02, F01 |
| Chat với AI rồi yêu cầu gặp nhân viên | Tạo H01 cùng chủ nếu được đồng ý, lịch sử AI vẫn riêng | F02, H01 |
| Hai Staff nhận cùng phiên | Chỉ một người thành công, một phân công mở | H01, H02 P1 |
| Chuyển nhân viên khi đang chat | Người cũ mất quyền gửi, tin cũ vẫn đúng tác giả | H02, H03 |
| Gửi lại tin sau mất mạng | Chỉ một tin, giữ nguyên thứ tự | H03 U1 |
| Khách khác tra mã TV hoặc gắn nhầm lượt trực | Không đọc được nội dung, từ chối ghi sai phiên | H01, H03 F2 |
| Khách có Gmail được Admin mời làm nhân viên | Tạo G02 riêng, giữ nguyên hồ sơ và lịch sử A01 | A01, G02, G03 |
| Thử mời trùng Gmail của một nhân viên khác | Báo trùng trong nhóm nội bộ | G02 U2 |
| Nhân viên đăng nhập Google bằng Gmail nhận lời mời | Chỉ đi theo luồng khách, không kích hoạt hoặc mở phiên G04 | A02, G03, G04 |
| Nhân viên thử đặt lại mật khẩu khi chưa kích hoạt | Không bỏ qua lời mời | G03, G05 |
| Phiên nội bộ gọi mua hàng hoặc nhận voucher | Từ chối dù có tài khoản khách cùng email | A03, G04, C02, E04 |
| Thu hồi nhân viên khi cả hai phiên đang mở | G04 mất hiệu lực, A03 vẫn mua hàng được, lịch sử giữ nguyên | A03, G04, C07, F05 |
| Khách hủy đơn của người khác hoặc áp voucher sai chủ | API từ chối, FK ghép ngăn lưu sai chủ | C06 F3, E05 F1 và F2 |
| Khách và nhân viên trùng Gmail cùng yêu cầu đặt lại mật khẩu | Mỗi mã chỉ dùng một lần cho đúng nhóm và đúng tài khoản | A04, G05, D03 |
| Tài khoản khách thiếu email bổ sung lần đầu rồi thử đổi email | Giữ mã tra cứu ban đầu, từ chối đổi hoặc xóa email đã lưu | A01 |
| Đổi slug sản phẩm hoặc thêm biến thể | Mã mẫu giữ nguyên. Tra SKU hoặc mã vạch ra đúng phiên bản | B03, B04 |
| Hai SKU chưa có mã vạch hoặc trùng một mã đã cấp | Nhiều NULL hợp lệ, từ chối mã thực bị trùng | B04 U4 |
| Tạo đợt nháp rồi phát hành công khai hoặc tặng riêng | Luôn có mã đợt. Mã quảng bá chỉ dành cho PUBLIC, mỗi lượt có mã ví riêng | E01, E02, E04 |
| Thử lại cùng yêu cầu và tạo lần thanh toán mới hợp lệ | Yêu cầu lặp giữ mã GD, lần mới nhận mã GD khác trên cùng đơn VA | C02, D01 |
| Staff gõ đúng mã đơn ngoài phân công | Không hiển thị đơn hoặc thông tin khách | C02, C07 |
| Gửi lại lời mời rồi dùng link cũ | Link cũ không kích hoạt được. Khóa Staff chấm dứt phiên và trả việc | G03 P1, G04, C07 |
| Hai bình cùng màu khác dung tích và chuông không có cỡ | Các cấu hình hợp lệ cùng tồn tại, cấu hình trùng bị từ chối | B04 U2 |
| Hai khách tranh món cuối hoặc lượt cuối | Chỉ một giao dịch được giữ hàng hoặc cấp lượt cuối | C01, C04, E02, E04 |
| Hai đơn muốn dùng cùng một voucher | Chỉ một lượt HELD hoặc USED | E05 P1 |
| Thư tặng lỗi rồi gửi lại, tái dùng chương trình | Một lượt ví ở đợt cũ, đợt mới có hạn mức riêng | E02–E04, D03–D04 |
| Phiên cũ đóng, mở phiên mới, webhook đến sớm hoặc lặp | Lưu được các lần thử. Ghi nhận đúng một khoản và một lần trừ hàng | C02 F3, D01 P1, D02 U1 |
| Yêu cầu hủy khi chưa biết đã thu hay chưa | Chờ đối soát, sau khi xác nhận chưa thu mới trả tồn và lượt một lần | C04–C05, D01, E05 |
| Đổi địa chỉ và giá sau khi mua | Đơn cũ giữ thông tin tại lúc mua | C02–C03 |
| Một đơn gửi nhiều loại thư | Các sự kiện khác nhau có thư riêng, không lặp xác nhận thu | D03 P1, D04 |
| Khách chưa đăng nhập mở hội thoại mới | Phiên cũ vẫn còn trong hạn và kênh Admin vẫn tách biệt | F02–F03 |
| Hai thiết bị sửa cùng phiên bản | Một lần ghi thành công, lần còn lại nhận 409 và cần tải lại | I01–I02 |
| Đồng bộ giỏ khách hai lần | Không nhân đôi số lượng hoặc thay lựa chọn tài khoản đã có | I01–I02 |
| Đổi giá, hết tồn hoặc ẩn danh mục trước khi đặt | Báo xung đột, giữ nguyên giỏ khi giao dịch tạo đơn thất bại | B01, B03–B04, C01, I02 |
| Đặt một phần giỏ thành công | Giữ dòng bỏ chọn, không xóa thêm khi gửi lại yêu cầu tạo đơn | C02–C03, I01–I02 |
| Gửi lại cùng phiếu, hai Admin xử lý đồng thời | Chỉ một phiếu, một quyết định và tối đa một biến động cho mỗi dòng | C08 U2, C05 P1 |
| Phiên bản một SKU đổi trước lúc duyệt | Giữ phiếu chờ, không thay đổi bất kỳ SKU nào | C01, C08, C09 |
| Từ chối thiếu lý do, duyệt bởi người lập hoặc sửa mã phiếu | Từ chối thao tác, giữ nguyên lịch sử | C08 |
| Ghi biến động sai SKU hoặc lặp lại | PostgreSQL chặn khóa ghép sai và bản ghi trùng | C05 F4, C05 P1 |

## 5. Tra cứu khóa ngoại

Mỗi dòng là một ràng buộc PostgreSQL. Hai cột cuối cho biết một bản ghi con có thể liên kết bao nhiêu bản ghi cha và ngược lại. C05 F4 tính cả P1 vì khóa ngoại chỉ có hiệu lực khi `stocktake_id` khác NULL. PostgreSQL cho phép C08 chưa có dòng chi tiết trong lúc ghi. FastAPI chỉ chấp nhận phiếu hoàn chỉnh có 1–100 dòng.

### A · Khách hàng

| Khóa | Bảng con và cột | Bảng cha và cột | Cha / con | Con / cha |
|---|---|---|---|---|
| A01 F1 | `customers (avatar_asset_id)` | F01 `media_assets (id)` | 0..1 | 0..N |
| A02 F1 | `social_identities (customer_id)` | A01 `customers (id)` | 1 | 0..N |
| A03 F1 | `customer_sessions (customer_id)` | A01 `customers (id)` | 1 | 0..N |
| A04 F1 | `customer_challenges (customer_id)` | A01 `customers (id)` | 0..1 | 0..N |
| A05 F1 | `customer_addresses (customer_id)` | A01 `customers (id)` | 1 | 0..N |

### B · Danh mục và sản phẩm

| Khóa | Bảng con và cột | Bảng cha và cột | Cha / con | Con / cha |
|---|---|---|---|---|
| B01 F1 | `categories (parent_id)` | B01 `categories (id)` | 0..1 | 0..N |
| B01 F2 | `categories (cover_asset_id)` | F01 `media_assets (id)` | 0..1 | 0..N |
| B02 F1 | `brands (logo_asset_id)` | F01 `media_assets (id)` | 1 | 0..N |
| B03 F1 | `products (category_id)` | B01 `categories (id)` | 0..1 | 0..N |
| B03 F2 | `products (brand_id)` | B02 `brands (id)` | 0..1 | 0..N |
| B03 F3 | `products (created_by)` | G02 `internal_accounts (id)` | 1 | 0..N |
| B03 F4 | `products (updated_by)` | G02 `internal_accounts (id)` | 1 | 0..N |
| B04 F1 | `product_variants (product_id)` | B03 `products (id)` | 1 | 0..N |
| B05 F1 | `product_images (product_id)` | B03 `products (id)` | 1 | 0..N |
| B05 F2 | `product_images (product_id, variant_id)` | B04 `product_variants (product_id, id)` | 0..1 | 0..N |
| B05 F3 | `product_images (asset_id)` | F01 `media_assets (id)` | 1 | 0..N |
| B06 F1 | `favorites (customer_id)` | A01 `customers (id)` | 1 | 0..N |
| B06 F2 | `favorites (variant_id)` | B04 `product_variants (id)` | 1 | 0..N |

### C · Đơn hàng và tồn kho

| Khóa | Bảng con và cột | Bảng cha và cột | Cha / con | Con / cha |
|---|---|---|---|---|
| C01 F1 | `inventories (variant_id)` | B04 `product_variants (id)` | 1 | 0..1 |
| C02 F1 | `orders (customer_id)` | A01 `customers (id)` | 1 | 0..N |
| C02 F2 | `orders (assigned_staff_id)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| C02 F3 | `orders (id, settled_payment_id)` | D01 `payments (order_id, id)` | 0..1 | 0..1 |
| C03 F1 | `order_items (order_id)` | C02 `orders (id)` | 1 | 0..N |
| C03 F2 | `order_items (variant_id)` | B04 `product_variants (id)` | 1 | 0..N |
| C03 F3 | `order_items (image_asset_id)` | F01 `media_assets (id)` | 0..1 | 0..N |
| C04 F1 | `inventory_reservations (order_id, variant_id)` | C03 `order_items (order_id, variant_id)` | 1 | 0..1 |
| C05 F1 | `stock_movements (variant_id)` | C01 `inventories (variant_id)` | 1 | 0..N |
| C05 F2 | `stock_movements (order_id, variant_id)` | C04 `inventory_reservations (order_id, variant_id)` | 0..1 | 0..N |
| C05 F3 | `stock_movements (internal_account_id)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| C05 F4 | `stock_movements (stocktake_id, variant_id)` | C09 `stocktake_items (stocktake_id, variant_id)` | 0..1 | 0..1 |
| C06 F1 | `order_status_history (order_id)` | C02 `orders (id)` | 1 | 0..N |
| C06 F2 | `order_status_history (internal_account_id)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| C06 F3 | `order_status_history (order_id, customer_id)` | C02 `orders (id, customer_id)` | 0..1 | 0..N |
| C07 F1 | `order_assignments (order_id)` | C02 `orders (id)` | 1 | 0..N |
| C07 F2 | `order_assignments (from_staff_id)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| C07 F3 | `order_assignments (to_staff_id)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| C07 F4 | `order_assignments (assigned_by)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| C08 F1 | `stocktakes (submitted_by)` | G02 `internal_accounts (id)` | 1 | 0..N |
| C08 F2 | `stocktakes (reviewed_by)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| C09 F1 | `stocktake_items (stocktake_id)` | C08 `stocktakes (id)` | 1 | 0..N |
| C09 F2 | `stocktake_items (variant_id)` | C01 `inventories (variant_id)` | 1 | 0..N |

### D · Thanh toán và thông báo

| Khóa | Bảng con và cột | Bảng cha và cột | Cha / con | Con / cha |
|---|---|---|---|---|
| D01 F1 | `payments (order_id)` | C02 `orders (id)` | 1 | 0..N |
| D02 F1 | `payment_events (payment_id)` | D01 `payments (id)` | 0..1 | 0..N |
| D03 F1 | `email_outbox (order_id)` | C02 `orders (id)` | 0..1 | 0..N |
| D03 F2 | `email_outbox (customer_challenge_id)` | A04 `customer_challenges (id)` | 0..1 | 0..N |
| D03 F3 | `email_outbox (invitation_id)` | G03 `staff_invitations (id)` | 0..1 | 0..N |
| D03 F4 | `email_outbox (voucher_id)` | E04 `customer_vouchers (id)` | 0..1 | 0..N |
| D03 F5 | `email_outbox (internal_challenge_id)` | G05 `internal_challenges (id)` | 0..1 | 0..N |
| D04 F1 | `email_attempts (outbox_id)` | D03 `email_outbox (id)` | 1 | 0..N |
| D05 F1 | `customer_notifications (customer_id)` | A01 `customers (id)` | 1 | 0..N |
| D06 F1 | `payment_refunds (payment_id)` | D01 `payments (id)` | 1 | 0..1 |
| D06 F2 | `payment_refunds (requested_by)` | G02 `internal_accounts (id)` | 1 | 0..N |

### E · Voucher

| Khóa | Bảng con và cột | Bảng cha và cột | Cha / con | Con / cha |
|---|---|---|---|---|
| E01 F1 | `voucher_programs (created_by)` | G02 `internal_accounts (id)` | 1 | 0..N |
| E02 F1 | `voucher_releases (program_id)` | E01 `voucher_programs (id)` | 1 | 0..N |
| E02 F2 | `voucher_releases (assigned_staff_id)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| E02 F3 | `voucher_releases (published_by)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| E03 F1 | `voucher_recipients (release_id)` | E02 `voucher_releases (id)` | 1 | 0..N |
| E03 F2 | `voucher_recipients (customer_id)` | A01 `customers (id)` | 1 | 0..N |
| E03 F3 | `voucher_recipients (selected_by)` | G02 `internal_accounts (id)` | 1 | 0..N |
| E04 F1 | `customer_vouchers (release_id)` | E02 `voucher_releases (id)` | 1 | 0..N |
| E04 F2 | `customer_vouchers (customer_id)` | A01 `customers (id)` | 1 | 0..N |
| E05 F1 | `voucher_redemptions (voucher_id, customer_id)` | E04 `customer_vouchers (id, customer_id)` | 1 | 0..N |
| E05 F2 | `voucher_redemptions (order_id, customer_id)` | C02 `orders (id, customer_id)` | 1 | 0..1 |

### F · Tài nguyên và vận hành

| Khóa | Bảng con và cột | Bảng cha và cột | Cha / con | Con / cha |
|---|---|---|---|---|
| F01 F1 | `media_assets (customer_id)` | A01 `customers (id)` | 0..1 | 0..N |
| F01 F2 | `media_assets (internal_account_id)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| F02 F1 | `chat_sessions (customer_id)` | A01 `customers (id)` | 0..1 | 0..N |
| F02 F2 | `chat_sessions (internal_account_id)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| F03 F1 | `chat_messages (session_id)` | F02 `chat_sessions (id)` | 1 | 0..N |
| F04 F1 | `operational_issues (order_id)` | C02 `orders (id)` | 0..1 | 0..N |
| F04 F2 | `operational_issues (variant_id)` | B04 `product_variants (id)` | 0..1 | 0..N |
| F04 F3 | `operational_issues (reported_by)` | G02 `internal_accounts (id)` | 1 | 0..N |
| F04 F4 | `operational_issues (handled_by)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| F05 F1 | `audit_logs (customer_id)` | A01 `customers (id)` | 0..1 | 0..N |
| F05 F2 | `audit_logs (internal_account_id)` | G02 `internal_accounts (id)` | 0..1 | 0..N |

### G · Tài khoản nội bộ

| Khóa | Bảng con và cột | Bảng cha và cột | Cha / con | Con / cha |
|---|---|---|---|---|
| G02 F1 | `internal_accounts (role_code)` | G01 `internal_roles (role_code)` | 1 | 0..N |
| G02 F2 | `internal_accounts (created_by)` | G02 `internal_accounts (id)` | 0..1 | 0..N |
| G02 F3 | `internal_accounts (avatar_asset_id)` | F01 `media_assets (id)` | 0..1 | 0..N |
| G03 F1 | `staff_invitations (staff_account_id)` | G02 `internal_accounts (id)` | 1 | 0..N |
| G03 F2 | `staff_invitations (invited_by)` | G02 `internal_accounts (id)` | 1 | 0..N |
| G04 F1 | `internal_sessions (internal_account_id)` | G02 `internal_accounts (id)` | 1 | 0..N |
| G05 F1 | `internal_challenges (internal_account_id)` | G02 `internal_accounts (id)` | 1 | 0..N |

### H · Tư vấn trực tiếp

| Khóa | Bảng con và cột | Bảng cha và cột | Cha / con | Con / cha |
|---|---|---|---|---|
| H01 F1 | `support_conversations (customer_id)` | A01 `customers (id)` | 0..1 | 0..N |
| H01 F2 | `support_conversations (chat_session_id)` | F02 `chat_sessions (id)` | 0..1 | 0..N |
| H02 F1 | `support_assignments (conversation_id)` | H01 `support_conversations (id)` | 1 | 0..N |
| H02 F2 | `support_assignments (staff_id)` | G02 `internal_accounts (id)` | 1 | 0..N |
| H02 F3 | `support_assignments (assigned_by)` | G02 `internal_accounts (id)` | 1 | 0..N |
| H03 F1 | `support_messages (conversation_id)` | H01 `support_conversations (id)` | 1 | 0..N |
| H03 F2 | `support_messages (conversation_id, assignment_id)` | H02 `support_assignments (conversation_id, id)` | 0..1 | 0..N |

### I · Giỏ hàng

| Khóa | Bảng con và cột | Bảng cha và cột | Cha / con | Con / cha |
|---|---|---|---|---|
| I01 F1 | `carts (customer_id)` | A01 `customers (id)` | 1 | 0..1 |
| I02 F1 | `cart_items (cart_id)` | I01 `carts (id)` | 1 | 0..N |
| I02 F2 | `cart_items (variant_id)` | B04 `product_variants (id)` | 1 | 0..N |

## 6. Khởi tạo và nâng cấp

- CSDL hiện có dùng một chuỗi Alembic `0011_erd_v7 → 0012_customer_notifications → 0013_order_settlement → 0014_inventory_stocktakes`. Theo [quy trình triển khai](../../development/database-migration.md), sao lưu và kiểm tra môi trường trước khi nâng cấp.
- Với DB trống, chạy Alembic tới head hoặc khởi tạo bằng [Createdb.sql](../../../infrastructure/postgres/Createdb.sql). Không chạy lại bản khởi tạo trên DB có dữ liệu. Không tự hạ từ 0014 khi đã phát sinh phiếu.
- [Kiểm thử cấu trúc](../../../backend/tests/integration/test_schema.py) so sánh trực tiếp tên cột, kiểu, NULL, nhóm khóa và các cặp FK với PostgreSQL cô lập.

## 7. Từ điển cột

Các cột theo đúng thứ tự trong PostgreSQL. Tên SQL dùng khi truy vấn. Tên tiếng Việt dùng để đọc sơ đồ. Cột **Bắt buộc** cho biết ràng buộc `NOT NULL` trong DB.

### A01 · `khach_hang` · `customers`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `customer_code` | `ma_dinh_danh_khach_hang` | VARCHAR(20) | Có | U3 |
| `username` | `ten_dang_nhap` | VARCHAR(50) | Không | U1 |
| `email` | `email` | VARCHAR(254) | Không | U2 |
| `password_hash` | `mat_khau_bam` | TEXT | Không | — |
| `full_name` | `ho_ten` | VARCHAR(150) | Không | — |
| `phone` | `so_dien_thoai` | VARCHAR(20) | Không | — |
| `avatar_asset_id` | `anh_dai_dien_id` | UUID | Không | F1 |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `email_verified_at` | `xac_minh_email_luc` | TIMESTAMPTZ | Không | — |
| `last_login_at` | `dang_nhap_cuoi_luc` | TIMESTAMPTZ | Không | — |
| `version` | `phien_ban` | INT | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### A02 · `tai_khoan_lien_ket` · `social_identities`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `customer_id` | `khach_hang_id` | UUID | Có | U2 · F1 |
| `provider` | `nha_cung_cap` | VARCHAR(20) | Có | U1 · U2 |
| `provider_user_id` | `ma_tai_khoan_ngoai` | VARCHAR(255) | Có | U1 |
| `provider_email` | `email_ben_ngoai` | VARCHAR(254) | Không | — |
| `provider_email_verified` | `email_da_xac_minh` | BOOLEAN | Không | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `last_used_at` | `lan_dung_cuoi` | TIMESTAMPTZ | Không | — |

### A03 · `phien_khach_hang` · `customer_sessions`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `customer_id` | `khach_hang_id` | UUID | Có | F1 |
| `token_hash` | `ma_phien_bam` | VARCHAR(128) | Có | U1 |
| `csrf_token_hash` | `ma_csrf_bam` | VARCHAR(128) | Có | — |
| `expires_at` | `het_han_luc` | TIMESTAMPTZ | Có | — |
| `revoked_at` | `thu_hoi_luc` | TIMESTAMPTZ | Không | — |
| `last_used_at` | `lan_dung_cuoi` | TIMESTAMPTZ | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### A04 · `xac_thuc_khach_hang` · `customer_challenges`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `customer_id` | `khach_hang_id` | UUID | Không | F1 |
| `kind` | `loai_ma` | VARCHAR(32) | Có | — |
| `target_email` | `email_dich` | VARCHAR(254) | Không | — |
| `token_hash` | `ma_xac_thuc_bam` | VARCHAR(128) | Có | U1 |
| `context` | `ngu_canh` | JSONB | Không | — |
| `failed_attempts` | `so_lan_thu_sai` | INT | Có | — |
| `expires_at` | `het_han_luc` | TIMESTAMPTZ | Có | — |
| `consumed_at` | `da_su_dung_luc` | TIMESTAMPTZ | Không | — |
| `revoked_at` | `thu_hoi_luc` | TIMESTAMPTZ | Không | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### A05 · `dia_chi_giao_hang` · `customer_addresses`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `customer_id` | `khach_hang_id` | UUID | Có | P1 · F1 |
| `recipient_name` | `ten_nguoi_nhan` | VARCHAR(150) | Không | — |
| `recipient_phone` | `so_dien_thoai` | VARCHAR(20) | Không | — |
| `province_code` | `ma_tinh_thanh` | VARCHAR(2) | Có | — |
| `province_name` | `ten_tinh_thanh` | VARCHAR(120) | Có | — |
| `ward_code` | `ma_phuong_xa` | VARCHAR(5) | Có | — |
| `ward_name` | `ten_phuong_xa` | VARCHAR(120) | Có | — |
| `address_line` | `dia_chi_chi_tiet` | VARCHAR(300) | Có | — |
| `is_default` | `mac_dinh` | BOOLEAN | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### B01 · `danh_muc` · `categories`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | TEXT | Có | PK |
| `category_code` | `ma_dinh_danh_danh_muc` | VARCHAR(20) | Có | U2 |
| `parent_id` | `danh_muc_cha_id` | TEXT | Không | F1 |
| `cover_asset_id` | `anh_bia_id` | UUID | Không | F2 |
| `kind` | `loai_danh_muc` | VARCHAR(20) | Có | — |
| `name` | `ten_danh_muc` | VARCHAR(150) | Có | — |
| `slug` | `duong_dan_tinh` | VARCHAR(180) | Có | U1 |
| `description` | `mo_ta` | TEXT | Không | — |
| `sort_order` | `thu_tu_sap_xep` | INT | Có | — |
| `is_active` | `dang_hoat_dong` | BOOLEAN | Có | — |
| `version` | `phien_ban` | INT | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### B02 · `thuong_hieu` · `brands`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | TEXT | Có | PK |
| `brand_code` | `ma_dinh_danh_thuong_hieu` | VARCHAR(20) | Có | U3 |
| `logo_asset_id` | `logo_thuong_hieu_id` | UUID | Có | F1 |
| `name` | `ten_thuong_hieu` | VARCHAR(150) | Có | U2 |
| `slug` | `duong_dan_tinh` | VARCHAR(180) | Có | U1 |
| `description` | `mo_ta` | TEXT | Không | — |
| `country` | `quoc_gia` | VARCHAR(100) | Không | — |
| `is_active` | `dang_hoat_dong` | BOOLEAN | Có | — |
| `version` | `phien_ban` | INT | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### B03 · `san_pham` · `products`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | TEXT | Có | PK |
| `product_code` | `ma_dinh_danh_san_pham` | VARCHAR(24) | Có | U2 |
| `category_id` | `danh_muc_id` | TEXT | Không | F1 |
| `brand_id` | `thuong_hieu_id` | TEXT | Không | F2 |
| `kind` | `loai_san_pham` | VARCHAR(20) | Có | — |
| `name` | `ten_san_pham` | VARCHAR(200) | Có | — |
| `slug` | `duong_dan_tinh` | VARCHAR(220) | Có | U1 |
| `model_name` | `ten_mau` | VARCHAR(120) | Không | — |
| `model_year` | `nam_san_xuat` | SMALLINT | Không | — |
| `short_description` | `mo_ta_ngan` | VARCHAR(500) | Không | — |
| `description` | `mo_ta` | TEXT | Không | — |
| `specifications` | `thong_so_ky_thuat` | JSONB | Có | — |
| `source_info` | `nguon_thong_tin` | JSONB | Không | — |
| `warranty_months` | `so_thang_bao_hanh` | INT | Không | — |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `version` | `phien_ban` | INT | Có | — |
| `created_by` | `nguoi_tao_id` | UUID | Có | F3 |
| `updated_by` | `nguoi_cap_nhat_id` | UUID | Có | F4 |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### B04 · `bien_the_san_pham` · `product_variants`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | TEXT | Có | PK · U3 |
| `product_id` | `san_pham_id` | TEXT | Có | U2 · U3 · F1 |
| `sku` | `ma_dinh_danh_sku` | VARCHAR(80) | Có | U1 |
| `barcode` | `ma_dinh_danh_vach` | VARCHAR(32) | Không | U4 |
| `color` | `mau_sac` | VARCHAR(80) | Không | — |
| `size` | `kich_co` | VARCHAR(80) | Không | — |
| `option_values` | `gia_tri_tuy_chon` | JSONB | Có | — |
| `option_key` | `khoa_tuy_chon` | VARCHAR(255) | Có | U2 |
| `specifications` | `thong_so_ky_thuat` | JSONB | Có | — |
| `list_price` | `gia_niem_yet` | BIGINT | Có | — |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `version` | `phien_ban` | INT | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### B05 · `hinh_anh_san_pham` · `product_images`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `product_id` | `san_pham_id` | TEXT | Có | PK · U1 · P1 · F1 · F2 |
| `variant_id` | `bien_the_id` | TEXT | Không | F2 |
| `asset_id` | `tep_anh_id` | UUID | Có | PK · F3 |
| `sort_order` | `thu_tu_uu_tien` | INT | Có | U1 |
| `alt_text` | `van_ban_thay_the` | VARCHAR(255) | Không | — |
| `is_primary` | `anh_chinh` | BOOLEAN | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### B06 · `san_pham_yeu_thich` · `favorites`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `customer_id` | `khach_hang_id` | UUID | Có | PK · F1 |
| `variant_id` | `bien_the_id` | TEXT | Có | PK · F2 |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### C01 · `ton_kho` · `inventories`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `variant_id` | `bien_the_id` | TEXT | Có | PK · F1 |
| `on_hand` | `ton_thuc_te` | INT | Có | — |
| `reserved` | `dang_giu` | INT | Có | — |
| `version` | `phien_ban` | INT | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### C02 · `don_hang` · `orders`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK · U4 · F3 |
| `order_number` | `ma_dinh_danh_don_hang` | BIGINT | Có | U1 |
| `customer_id` | `khach_hang_id` | UUID | Có | U2 · U4 · F1 |
| `assigned_staff_id` | `nhan_vien_phu_trach_id` | UUID | Không | F2 |
| `status` | `trang_thai` | VARCHAR(24) | Có | — |
| `customer_name` | `nguoi_nhan` | VARCHAR(150) | Có | — |
| `customer_phone` | `so_dien_thoai` | VARCHAR(20) | Có | — |
| `customer_email` | `email_khach_hang` | VARCHAR(254) | Có | — |
| `shipping_address` | `dia_chi_nhan_hang` | JSONB | Có | — |
| `payment_method` | `phuong_thuc_thanh_toan` | VARCHAR(20) | Có | — |
| `subtotal_amount` | `tam_tinh` | BIGINT | Có | — |
| `discount_amount` | `tien_giam` | BIGINT | Có | — |
| `shipping_fee` | `phi_van_chuyen` | BIGINT | Có | — |
| `total_amount` | `tong_thanh_toan` | BIGINT | Có | — |
| `currency` | `tien_te` | CHAR(3) | Có | — |
| `voucher_snapshot` | `ban_chup_voucher` | JSONB | Không | — |
| `idempotency_key` | `khoa_chong_lap` | VARCHAR(128) | Có | U2 |
| `request_hash` | `noi_dung_bam` | VARCHAR(128) | Có | — |
| `payment_deadline` | `het_han_luc` | TIMESTAMPTZ | Có | — |
| `settled_payment_id` | `thanh_toan_ghi_nhan_id` | UUID | Không | U3 · F3 |
| `paid_at` | `thanh_toan_luc` | TIMESTAMPTZ | Không | — |
| `version` | `phien_ban` | INT | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### C03 · `chi_tiet_don_hang` · `order_items`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `order_id` | `don_hang_id` | UUID | Có | PK · F1 |
| `variant_id` | `bien_the_id` | TEXT | Có | PK · F2 |
| `sku` | `ma_dinh_danh_sku` | VARCHAR(80) | Có | — |
| `product_name` | `ten_san_pham` | VARCHAR(200) | Có | — |
| `variant_snapshot` | `ban_chup_bien_the` | JSONB | Có | — |
| `image_asset_id` | `tep_anh_id` | UUID | Không | F3 |
| `unit_price` | `don_gia_chot` | BIGINT | Có | — |
| `quantity` | `so_luong` | INT | Có | — |

### C04 · `giu_ton_kho` · `inventory_reservations`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `order_id` | `don_hang_id` | UUID | Có | PK · F1 |
| `variant_id` | `bien_the_id` | TEXT | Có | PK · F1 |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `expires_at` | `het_han_luc` | TIMESTAMPTZ | Có | — |
| `reserved_at` | `giu_luc` | TIMESTAMPTZ | Có | — |
| `released_at` | `giai_phong_luc` | TIMESTAMPTZ | Không | — |
| `consumed_at` | `xuat_kho_luc` | TIMESTAMPTZ | Không | — |

### C05 · `bien_dong_ton_kho` · `stock_movements`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | BIGINT | Có | PK |
| `variant_id` | `bien_the_id` | TEXT | Có | F1 · F2 · F4 · P1 |
| `order_id` | `don_hang_id` | UUID | Không | F2 |
| `internal_account_id` | `noi_bo_id` | UUID | Không | F3 |
| `kind` | `loai_bien_dong` | VARCHAR(20) | Có | — |
| `delta_on_hand` | `thay_doi_ton` | INT | Có | — |
| `delta_reserved` | `thay_doi_giu` | INT | Có | — |
| `reason` | `ly_do` | VARCHAR(255) | Có | — |
| `request_key` | `khoa_chong_lap` | VARCHAR(128) | Có | U1 |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `stocktake_id` | `phieu_kiem_ke_id` | UUID | Không | F4 · P1 |

### C06 · `lich_su_trang_thai_don` · `order_status_history`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | BIGINT | Có | PK |
| `order_id` | `don_hang_id` | UUID | Có | F1 · F3 |
| `actor_type` | `loai_tac_nhan` | VARCHAR(16) | Có | — |
| `internal_account_id` | `noi_bo_id` | UUID | Không | F2 |
| `customer_id` | `khach_hang_id` | UUID | Không | F3 |
| `from_status` | `tu_trang_thai` | VARCHAR(24) | Không | — |
| `to_status` | `den_trang_thai` | VARCHAR(24) | Có | — |
| `reason` | `ly_do` | VARCHAR(255) | Không | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `internal_note` | `ghi_chu_noi_bo` | VARCHAR(255) | Không | — |
| `event_kind` | `loai_su_kien` | VARCHAR(32) | Không | — |
| `event_id` | `ma_su_kien` | UUID | Không | U1 |
| `details` | `chi_tiet_noi_bo` | JSONB | Không | — |

### C07 · `lich_su_phan_cong` · `order_assignments`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | BIGINT | Có | PK |
| `order_id` | `don_hang_id` | UUID | Có | F1 |
| `from_staff_id` | `nhan_vien_cu_id` | UUID | Không | F2 |
| `to_staff_id` | `nhan_vien_moi_id` | UUID | Không | F3 |
| `assigned_by` | `nguoi_phan_cong_id` | UUID | Không | F4 |
| `reason` | `ly_do` | VARCHAR(255) | Không | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### C08 · `phieu_kiem_ke` · `stocktakes`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `stocktake_code` | `ma_dinh_danh_phieu_kiem_ke` | VARCHAR(24) | Có | U1 |
| `submitted_by` | `nguoi_lap_id` | UUID | Có | F1 |
| `submitted_at` | `gui_luc` | TIMESTAMPTZ | Có | — |
| `reason` | `ly_do` | VARCHAR(200) | Có | — |
| `request_key` | `khoa_chong_lap` | VARCHAR(128) | Có | U2 |
| `status` | `trang_thai` | VARCHAR(16) | Có | — |
| `reviewed_by` | `nguoi_xet_duyet_id` | UUID | Không | F2 |
| `reviewed_at` | `xet_duyet_luc` | TIMESTAMPTZ | Không | — |
| `review_note` | `ghi_chu_xet_duyet` | VARCHAR(200) | Không | — |

### C09 · `chi_tiet_kiem_ke` · `stocktake_items`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `stocktake_id` | `phieu_kiem_ke_id` | UUID | Có | PK · F1 |
| `variant_id` | `bien_the_id` | TEXT | Có | PK · F2 |
| `expected_version` | `phien_ban_ton` | INT | Có | — |
| `on_hand` | `ton_khi_lap` | INT | Có | — |
| `reserved` | `dang_giu_khi_lap` | INT | Có | — |
| `counted_on_hand` | `so_dem_thuc_te` | INT | Có | — |

### D01 · `thanh_toan` · `payments`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK · U1 |
| `transaction_code` | `ma_dinh_danh_giao_dich` | VARCHAR(24) | Có | U5 |
| `order_id` | `don_hang_id` | UUID | Có | U1 · P1 · F1 |
| `provider` | `nha_cung_cap` | VARCHAR(20) | Có | U2 · U3 · U4 |
| `environment` | `moi_truong` | VARCHAR(20) | Có | U2 · U3 · U4 |
| `payment_mode` | `che_do` | VARCHAR(12) | Có | U2 · U3 · U4 |
| `idempotency_key` | `khoa_chong_lap` | VARCHAR(128) | Có | U2 |
| `session_id` | `ma_phien_stripe` | VARCHAR(255) | Không | U3 |
| `intent_id` | `ma_payment_intent` | VARCHAR(255) | Không | U4 |
| `expected_amount` | `so_tien_du_kien` | BIGINT | Có | — |
| `paid_amount` | `so_tien_da_thu` | BIGINT | Không | — |
| `currency` | `tien_te` | CHAR(3) | Có | — |
| `status` | `trang_thai` | VARCHAR(24) | Có | — |
| `review_required` | `can_doi_soat` | BOOLEAN | Có | — |
| `review_reason` | `ly_do_doi_soat` | TEXT | Không | — |
| `last_error_code` | `ma_loi_gan_nhat` | VARCHAR(80) | Không | — |
| `requested_expires_at` | `han_yeu_cau` | TIMESTAMPTZ | Có | — |
| `provider_expires_at` | `han_phien_stripe` | TIMESTAMPTZ | Không | — |
| `paid_at` | `thanh_toan_luc` | TIMESTAMPTZ | Không | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### D02 · `su_kien_thanh_toan` · `payment_events`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `payment_id` | `thanh_toan_id` | UUID | Không | F1 |
| `provider` | `nha_cung_cap` | VARCHAR(20) | Có | U1 |
| `environment` | `moi_truong` | VARCHAR(20) | Có | U1 |
| `payment_mode` | `che_do` | VARCHAR(12) | Có | U1 |
| `provider_event_id` | `ma_su_kien` | VARCHAR(255) | Có | U1 |
| `event_type` | `loai_su_kien` | VARCHAR(120) | Có | — |
| `object_id` | `ma_doi_tuong` | VARCHAR(255) | Có | — |
| `payload` | `du_lieu` | JSONB | Có | — |
| `status` | `trang_thai` | VARCHAR(24) | Có | — |
| `attempts` | `so_lan_thu` | INT | Có | — |
| `next_attempt_at` | `thu_lai_luc` | TIMESTAMPTZ | Không | — |
| `lease_until` | `giu_xu_ly_den` | TIMESTAMPTZ | Không | — |
| `error_code` | `ma_loi` | VARCHAR(80) | Không | — |
| `event_created_at` | `phat_sinh_luc` | TIMESTAMPTZ | Có | — |
| `received_at` | `nhan_luc` | TIMESTAMPTZ | Có | — |
| `processed_at` | `xu_ly_xong_luc` | TIMESTAMPTZ | Không | — |

### D03 · `hang_doi_email` · `email_outbox`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `order_id` | `don_hang_id` | UUID | Không | P1 · F1 |
| `customer_challenge_id` | `xac_thuc_khach_hang_id` | UUID | Không | F2 |
| `invitation_id` | `loi_moi_id` | UUID | Không | F3 |
| `voucher_id` | `voucher_id` | UUID | Không | F4 |
| `internal_challenge_id` | `xac_thuc_noi_bo_id` | UUID | Không | F5 |
| `event_type` | `loai_su_kien` | VARCHAR(40) | Có | — |
| `dedup_key` | `khoa_chong_trung` | VARCHAR(160) | Có | U1 |
| `recipient` | `email_nguoi_nhan` | VARCHAR(254) | Có | — |
| `payload` | `du_lieu_gui` | JSONB | Có | — |
| `environment` | `moi_truong` | VARCHAR(20) | Có | — |
| `mail_mode` | `che_do_gui` | VARCHAR(12) | Có | — |
| `status` | `trang_thai` | VARCHAR(24) | Có | — |
| `attempt_count` | `so_lan_thu` | INT | Có | — |
| `next_attempt_at` | `san_sang_gui_luc` | TIMESTAMPTZ | Có | — |
| `lease_until` | `giu_xu_ly_den` | TIMESTAMPTZ | Không | — |
| `lease_token` | `ma_giu_xu_ly` | VARCHAR(128) | Không | — |
| `provider_message_id` | `ma_thu_nha_cung_cap` | VARCHAR(255) | Không | — |
| `accepted_at` | `chap_nhan_luc` | TIMESTAMPTZ | Không | — |
| `last_error_code` | `ma_loi_gan_nhat` | VARCHAR(80) | Không | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### D04 · `lan_gui_email` · `email_attempts`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `outbox_id` | `hang_doi_email_id` | UUID | Có | PK · F1 |
| `attempt_no` | `lan_thu_so` | INT | Có | PK |
| `status` | `trang_thai` | VARCHAR(24) | Có | — |
| `provider_message_id` | `ma_thu_nha_cung_cap` | VARCHAR(255) | Không | — |
| `error_code` | `ma_loi` | VARCHAR(80) | Không | — |
| `started_at` | `bat_dau_luc` | TIMESTAMPTZ | Có | — |
| `finished_at` | `ket_thuc_luc` | TIMESTAMPTZ | Không | — |

### D05 · `thong_bao_khach_hang` · `customer_notifications`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `customer_id` | `khach_hang_id` | UUID | Có | F1 |
| `event_type` | `loai_su_kien` | VARCHAR(40) | Có | — |
| `source_key` | `khoa_nguon` | VARCHAR(160) | Có | U1 |
| `title` | `tieu_de` | VARCHAR(160) | Có | — |
| `body` | `noi_dung` | VARCHAR(1000) | Có | — |
| `target_path` | `duong_dan` | VARCHAR(300) | Có | — |
| `read_at` | `doc_luc` | TIMESTAMPTZ | Không | — |
| `created_at` | `tao_luc` | TIMESTAMPTZ | Có | — |

### D06 · `hoan_tien` · `payment_refunds`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `payment_id` | `thanh_toan_id` | UUID | Có | PK · F1 |
| `requested_by` | `nguoi_yeu_cau` | UUID | Có | F2 |
| `idempotency_key` | `khoa_chong_lap` | VARCHAR(128) | Có | U1 |
| `amount` | `so_tien` | BIGINT | Có | — |
| `reason` | `ly_do` | VARCHAR(255) | Có | — |
| `refund_id` | `ma_hoan_stripe` | VARCHAR(255) | Không | U2 |
| `status` | `trang_thai` | VARCHAR(24) | Có | — |
| `history` | `lich_su_doi_soat` | JSONB | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### E01 · `chuong_trinh_khuyen_mai` · `voucher_programs`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `program_code` | `ma_dinh_danh_chuong_trinh` | VARCHAR(24) | Có | U1 |
| `name` | `ten_chuong_trinh` | VARCHAR(160) | Có | — |
| `description` | `mo_ta` | TEXT | Không | — |
| `discount_type` | `loai_giam_gia` | VARCHAR(20) | Có | — |
| `discount_value` | `gia_tri_giam` | BIGINT | Có | — |
| `max_discount_amount` | `giam_toi_da` | BIGINT | Không | — |
| `min_spend_amount` | `don_toi_thieu` | BIGINT | Có | — |
| `scope_type` | `loai_pham_vi` | VARCHAR(20) | Có | — |
| `scope_ids` | `danh_sach_pham_vi` | JSONB | Có | — |
| `version` | `phien_ban` | INT | Có | — |
| `archived_at` | `luu_tru_luc` | TIMESTAMPTZ | Không | — |
| `created_by` | `nguoi_tao_id` | UUID | Có | F1 |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### E02 · `dot_phat_hanh_voucher` · `voucher_releases`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `program_id` | `chuong_trinh_id` | UUID | Có | F1 |
| `code` | `ma_dinh_danh_dot_phat_hanh` | VARCHAR(64) | Có | U1 |
| `promo_code` | `ma_dinh_danh_quang_ba` | VARCHAR(64) | Không | U2 |
| `title` | `tieu_de_dot` | VARCHAR(160) | Có | — |
| `rule_snapshot` | `ban_chup_quy_tac` | JSONB | Có | — |
| `scope_snapshot` | `ban_chup_pham_vi` | JSONB | Có | — |
| `channel` | `kenh_phat_hanh` | VARCHAR(20) | Có | — |
| `starts_at` | `bat_dau_luc` | TIMESTAMPTZ | Có | — |
| `ends_at` | `ket_thuc_luc` | TIMESTAMPTZ | Có | — |
| `quota` | `han_muc_phat` | INT | Có | — |
| `issued_count` | `so_luot_da_cap` | INT | Có | — |
| `audience_filter` | `bo_loc_doi_tuong` | JSONB | Không | — |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `assigned_staff_id` | `nhan_vien_phu_trach_id` | UUID | Không | F2 |
| `published_by` | `nguoi_phat_hanh_id` | UUID | Không | F3 |
| `published_at` | `phat_hanh_luc` | TIMESTAMPTZ | Không | — |
| `paused_reason` | `ly_do_tam_dung` | TEXT | Không | — |
| `ended_reason` | `ly_do_ket_thuc` | TEXT | Không | — |
| `version` | `phien_ban` | INT | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### E03 · `nguoi_nhan_voucher` · `voucher_recipients`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `release_id` | `dot_phat_hanh_id` | UUID | Có | U1 · F1 |
| `customer_id` | `khach_hang_id` | UUID | Có | U1 · F2 |
| `selected_by` | `nguoi_chon_id` | UUID | Có | F3 |
| `selected_at` | `chon_luc` | TIMESTAMPTZ | Có | — |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `reason` | `ly_do` | TEXT | Không | — |

### E04 · `vi_voucher_khach_hang` · `customer_vouchers`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK · U3 |
| `voucher_code` | `ma_dinh_danh_voucher` | VARCHAR(32) | Có | U2 |
| `release_id` | `dot_phat_hanh_id` | UUID | Có | U1 · F1 |
| `customer_id` | `khach_hang_id` | UUID | Có | U1 · U3 · F2 |
| `issued_at` | `cap_luc` | TIMESTAMPTZ | Có | — |
| `expires_at` | `het_han_luc` | TIMESTAMPTZ | Có | — |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |

### E05 · `su_dung_voucher` · `voucher_redemptions`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `voucher_id` | `voucher_id` | UUID | Có | P1 · F1 |
| `order_id` | `don_hang_id` | UUID | Có | U1 · F2 |
| `customer_id` | `khach_hang_id` | UUID | Có | F1 · F2 |
| `discount_amount` | `so_tien_giam` | BIGINT | Có | — |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `held_at` | `giu_luot_luc` | TIMESTAMPTZ | Có | — |
| `released_at` | `hoan_luot_luc` | TIMESTAMPTZ | Không | — |
| `used_at` | `su_dung_luc` | TIMESTAMPTZ | Không | — |

### F01 · `tep_hinh_anh` · `media_assets`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `bucket` | `kho_luu_tru` | TEXT | Có | U1 |
| `object_key` | `duong_dan_doi_tuong` | TEXT | Có | U1 |
| `generation` | `phien_ban_luu` | VARCHAR(32) | Không | — |
| `original_filename` | `ten_tep_goc` | VARCHAR(255) | Không | — |
| `content_type` | `dinh_dang_mime` | VARCHAR(100) | Không | — |
| `size_bytes` | `dung_luong_byte` | BIGINT | Không | — |
| `width` | `chieu_rong` | INT | Không | — |
| `height` | `chieu_cao` | INT | Không | — |
| `checksum` | `ma_kiem_tra` | VARCHAR(128) | Không | — |
| `purpose` | `muc_dich` | VARCHAR(20) | Có | — |
| `target_id` | `doi_tuong_dich_id` | TEXT | Không | — |
| `visibility` | `che_do_hien_thi` | VARCHAR(20) | Có | — |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `customer_id` | `khach_hang_id` | UUID | Không | F1 |
| `internal_account_id` | `noi_bo_id` | UUID | Không | F2 |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |
| `deleted_at` | `ngay_xoa` | TIMESTAMPTZ | Không | — |

### F02 · `phien_chatbot` · `chat_sessions`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `customer_id` | `khach_hang_id` | UUID | Không | F1 |
| `internal_account_id` | `noi_bo_id` | UUID | Không | F2 |
| `guest_token_hash` | `ma_khach_bam` | VARCHAR(128) | Không | — |
| `scope` | `pham_vi` | VARCHAR(16) | Có | — |
| `title` | `tieu_de` | VARCHAR(200) | Không | — |
| `context` | `ngu_canh` | JSONB | Có | — |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `expires_at` | `het_han_luc` | TIMESTAMPTZ | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### F03 · `tin_nhan_chatbot` · `chat_messages`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | BIGINT | Có | PK |
| `session_id` | `phien_chatbot_id` | UUID | Có | U1 · F1 |
| `role` | `vai_tro_gui` | VARCHAR(20) | Có | U1 |
| `content` | `noi_dung` | TEXT | Có | — |
| `references` | `tham_chieu` | JSONB | Không | — |
| `model_name` | `ten_model` | VARCHAR(100) | Không | — |
| `latency_ms` | `do_tre_ms` | INT | Không | — |
| `request_id` | `ma_yeu_cau` | VARCHAR(100) | Không | U1 |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### F04 · `yeu_cau_xu_ly` · `operational_issues`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `issue_code` | `ma_dinh_danh_yeu_cau` | VARCHAR(24) | Có | U1 |
| `order_id` | `don_hang_id` | UUID | Không | F1 |
| `variant_id` | `bien_the_id` | TEXT | Không | F2 |
| `reported_by` | `nguoi_bao_id` | UUID | Có | F3 |
| `reason` | `ly_do` | TEXT | Có | — |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `handled_by` | `nguoi_xu_ly_id` | UUID | Không | F4 |
| `resolution` | `ket_qua` | TEXT | Không | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `closed_at` | `ngay_dong` | TIMESTAMPTZ | Không | — |

### F05 · `nhat_ky_he_thong` · `audit_logs`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | BIGINT | Có | PK |
| `actor_type` | `loai_tac_nhan` | VARCHAR(16) | Có | — |
| `customer_id` | `khach_hang_id` | UUID | Không | F1 |
| `internal_account_id` | `noi_bo_id` | UUID | Không | F2 |
| `actor_role` | `vai_tro_luc_thuc_hien` | VARCHAR(20) | Không | — |
| `action` | `hanh_dong` | VARCHAR(100) | Có | — |
| `entity_type` | `loai_doi_tuong` | VARCHAR(80) | Có | — |
| `entity_id` | `doi_tuong_id` | TEXT | Có | — |
| `changes` | `thay_doi` | JSONB | Có | — |
| `reason` | `ly_do` | VARCHAR(255) | Không | — |
| `request_id` | `ma_yeu_cau` | VARCHAR(100) | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### G01 · `vai_tro_noi_bo` · `internal_roles`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `role_code` | `ma_vai_tro` | VARCHAR(20) | Có | PK |
| `name` | `ten_vai_tro` | VARCHAR(80) | Có | U1 |
| `description` | `mo_ta` | TEXT | Không | — |

### G02 · `tai_khoan_noi_bo` · `internal_accounts`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `employee_code` | `ma_dinh_danh_nhan_vien` | VARCHAR(20) | Có | U3 |
| `role_code` | `ma_vai_tro` | VARCHAR(20) | Có | F1 |
| `created_by` | `nguoi_tao_id` | UUID | Không | F2 |
| `username` | `ten_dang_nhap` | VARCHAR(50) | Có | U1 |
| `email` | `email` | VARCHAR(254) | Có | U2 |
| `password_hash` | `mat_khau_bam` | TEXT | Không | — |
| `full_name` | `ho_ten` | VARCHAR(150) | Có | — |
| `phone` | `so_dien_thoai` | VARCHAR(20) | Không | — |
| `avatar_asset_id` | `anh_dai_dien_id` | UUID | Không | F3 |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `email_verified_at` | `xac_minh_email_luc` | TIMESTAMPTZ | Không | — |
| `last_login_at` | `dang_nhap_cuoi_luc` | TIMESTAMPTZ | Không | — |
| `version` | `phien_ban` | INT | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |
| `updated_at` | `ngay_cap_nhat` | TIMESTAMPTZ | Có | — |

### G03 · `loi_moi_nhan_vien` · `staff_invitations`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `staff_account_id` | `nhan_vien_id` | UUID | Có | P1 · F1 |
| `invited_by` | `nguoi_moi_id` | UUID | Có | F2 |
| `recipient_email` | `email_nhan` | VARCHAR(254) | Có | — |
| `token_hash` | `ma_moi_bam` | VARCHAR(128) | Có | U1 |
| `expires_at` | `het_han_luc` | TIMESTAMPTZ | Có | — |
| `activated_at` | `kich_hoat_luc` | TIMESTAMPTZ | Không | — |
| `revoked_at` | `thu_hoi_luc` | TIMESTAMPTZ | Không | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### G04 · `phien_noi_bo` · `internal_sessions`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `internal_account_id` | `noi_bo_id` | UUID | Có | F1 |
| `token_hash` | `ma_phien_bam` | VARCHAR(128) | Có | U1 |
| `csrf_token_hash` | `ma_csrf_bam` | VARCHAR(128) | Có | — |
| `expires_at` | `het_han_luc` | TIMESTAMPTZ | Có | — |
| `revoked_at` | `thu_hoi_luc` | TIMESTAMPTZ | Không | — |
| `last_used_at` | `lan_dung_cuoi` | TIMESTAMPTZ | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### G05 · `xac_thuc_noi_bo` · `internal_challenges`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `internal_account_id` | `noi_bo_id` | UUID | Có | F1 |
| `kind` | `loai_ma` | VARCHAR(32) | Có | — |
| `target_email` | `email_dich` | VARCHAR(254) | Không | — |
| `token_hash` | `ma_xac_thuc_bam` | VARCHAR(128) | Có | U1 |
| `context` | `ngu_canh` | JSONB | Không | — |
| `failed_attempts` | `so_lan_thu_sai` | INT | Có | — |
| `expires_at` | `het_han_luc` | TIMESTAMPTZ | Có | — |
| `consumed_at` | `da_su_dung_luc` | TIMESTAMPTZ | Không | — |
| `revoked_at` | `thu_hoi_luc` | TIMESTAMPTZ | Không | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### H01 · `phien_tu_van` · `support_conversations`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `conversation_code` | `ma_dinh_danh_tu_van` | VARCHAR(24) | Có | U1 |
| `customer_id` | `khach_hang_id` | UUID | Không | F1 |
| `guest_token_hash` | `ma_khach_bam` | VARCHAR(128) | Không | — |
| `chat_session_id` | `phien_chatbot_id` | UUID | Không | F2 |
| `subject` | `chu_de` | VARCHAR(200) | Không | — |
| `status` | `trang_thai` | VARCHAR(20) | Có | — |
| `queued_at` | `vao_hang_doi_luc` | TIMESTAMPTZ | Có | — |
| `last_message_at` | `tin_cuoi_luc` | TIMESTAMPTZ | Không | — |
| `closed_at` | `dong_luc` | TIMESTAMPTZ | Không | — |
| `version` | `phien_ban` | INT | Có | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### H02 · `phan_cong_tu_van` · `support_assignments`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK · U1 |
| `conversation_id` | `phien_tu_van_id` | UUID | Có | U1 · P1 · F1 |
| `staff_id` | `nhan_vien_id` | UUID | Có | F2 |
| `assigned_by` | `nguoi_phan_cong_id` | UUID | Có | F3 |
| `started_at` | `bat_dau_luc` | TIMESTAMPTZ | Có | — |
| `ended_at` | `ket_thuc_luc` | TIMESTAMPTZ | Không | — |
| `end_reason` | `ly_do_ket_thuc` | VARCHAR(255) | Không | — |

### H03 · `tin_nhan_tu_van` · `support_messages`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | BIGINT | Có | PK |
| `conversation_id` | `phien_tu_van_id` | UUID | Có | U1 · F1 · F2 |
| `sender_type` | `loai_nguoi_gui` | VARCHAR(16) | Có | — |
| `assignment_id` | `phan_cong_id` | UUID | Không | F2 |
| `content` | `noi_dung` | TEXT | Có | — |
| `idempotency_key` | `khoa_chong_lap` | UUID | Có | U1 |
| `read_at` | `da_doc_luc` | TIMESTAMPTZ | Không | — |
| `created_at` | `ngay_tao` | TIMESTAMPTZ | Có | — |

### I01 · `gio_hang` · `carts`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `id` | `id` | UUID | Có | PK |
| `customer_id` | `khach_hang_id` | UUID | Có | U1 · F1 |
| `version` | `phien_ban` | INT | Có | — |
| `created_at` | `tao_luc` | TIMESTAMPTZ | Có | — |
| `updated_at` | `cap_nhat_luc` | TIMESTAMPTZ | Có | — |

### I02 · `dong_gio_hang` · `cart_items`

| Cột SQL | Tên tiếng Việt | Kiểu | Bắt buộc | Khóa |
|---|---|---|---|---|
| `cart_id` | `gio_hang_id` | UUID | Có | PK · F1 |
| `variant_id` | `bien_the_id` | TEXT | Có | PK · F2 |
| `quantity` | `so_luong` | INT | Có | — |
| `selected` | `da_chon` | BOOLEAN | Có | — |
| `created_at` | `tao_luc` | TIMESTAMPTZ | Có | — |
| `updated_at` | `cap_nhat_luc` | TIMESTAMPTZ | Có | — |
