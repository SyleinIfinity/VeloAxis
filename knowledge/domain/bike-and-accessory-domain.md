# Xe đạp và phụ kiện

[Giá và tồn kho](ecommerce-domain.md) · [Ảnh sản phẩm](../cloud/gcs-media-storage.md)

**Phạm vi khảo sát.** Phụ lục A–D ghi nhận 15 xe và 15 phụ kiện ngày 15/12/2026, kèm căn cứ về giá, cỡ và bảo hành. Mã liên kết trong bảng dẫn tới nguồn. CXN nghĩa là chưa xác nhận. Các ngưỡng ngân sách và cách xếp hạng là đề xuất cho website.

## 1. Cây danh mục và chọn loại xe

Một mẫu có một nhánh chính theo thiết kế. Lưu nhu cầu, địa hình, kiểu khung và tên nhà bán dùng làm thẻ tìm kiếm. Ví dụ Escape và Alight thuộc City/Hybrid dù trang bán dùng từ Touring. Xe trẻ em địa hình thuộc Kids, gắn thêm thẻ MTB. [S01][] [S02][] [S03][] [B09][] [B10][]

| Xe đạp → nhánh | Nhu cầu, địa hình | Dấu hiệu và tiêu chí chọn |
|---|---|---|
| MTB → XC, trail, enduro, downhill | Đất đá, rễ cây, dốc kỹ thuật | Tay ngang, lốp gai, thường 27.5 hoặc 29 inch. Hardtail nhún trước, full-suspension thêm nhún sau. Chọn theo giới hạn sử dụng, hành trình và kỹ năng |
| Road → race, aero, endurance | Nhựa, tập nhóm, đua | Thường ghi đông cong, phuộc cứng, 700C. Endurance cho tư thế duy trì lâu. Kiểm tra tầm với và số leo dốc |
| Gravel → thể thao, adventure | Nhựa xen sỏi, đất nén, bikepacking | Thường lốp rộng, phanh đĩa, 1× hoặc 2×. Kiểm tra độ hở, vị trí gắn túi, 700C/650B theo khung |
| Touring → đường dài có tải | Nhiều ngày, chở túi | Số nhẹ, độ ổn định, tải xe và baga, khoảng hở gót, chắn bùn [B08][] |
| City/Hybrid → commuter, fitness, trekking | Đi học, đi làm, tập nhẹ | Tay ngang hoặc cong về sau, tư thế dễ kiểm soát. Xét khung thấp và chỗ gắn đồ |
| BMX → freestyle, race | Street, park, dirt hoặc đua BMX | Chọn theo sân, top tube và phanh. Nhãn 20 inch cũng gặp ở Kids và Folding [B13][] |
| Folding → đô thị, du lịch | Đi kết hợp xe buýt, cất hẹp | Đo ba chiều sau gấp, cân nặng, bản lề, giới hạn tải, phụ kiện có cản gấp [B12][] |
| Kids → thăng bằng, bàn đạp | Tập đi và thể thao trẻ em | Dùng chiều cao, chân trong, khả năng lên xuống, chống chân và bóp phanh. Tuổi chỉ tham khảo |

**Phụ kiện**

- Bảo hộ và trang phục → mũ, găng tay
- Chiếu sáng → đèn trước, đèn sau, bộ đèn
- Chống trộm → khóa dây, khóa chữ U, khóa xích, khóa gập
- Tiếp nước → bình, gọng bình
- Bơm và dụng cụ → bơm mini, bơm sàn, bình tích áp, đầu chuyển van
- Chở đồ và bảo vệ xe → baga, túi, chắn bùn, chân chống

**Linh kiện**

- Truyền động → xích, líp, đĩa trước, tay đề, củ đề, trục giữa
- Bánh và lốp → lốp, săm, vành, moay-ơ, bộ bánh
- Bàn đạp → pedal phẳng, pedal ngàm, cleat
- Phanh → bộ phanh, tay phanh, heo, đĩa, má
- Khung và điểm tiếp xúc → khung, phuộc, ghi đông, pô tăng, cốt yên, yên

**Dòng xe tham chiếu.** Giant Talon, ATX, Escape, Revolt, TCR, ARX [S04][] · Trek Domane, Checkpoint [B04][] [B07][] · Specialized Rockhopper, Allez, Diverge, Sirrus, Riprock [S05][] · Merida SILEX, SCULTURA [B11][] [S06][] · Trinx Majestic, Tempo, Free [B03][] [S07][] [S08][] · Liv Alight [B10][].

**Gợi ý mua cùng.** Đi học hoặc đi làm cần xem điểm khóa, đèn và túi. Tập đường trường ưu tiên mũ, bình, bơm và săm đúng chuẩn. Đi tour xét thêm baga, phụ tùng dự phòng và nước. Với đường mòn hoặc BMX, hỏi loại sân và mức bảo hộ. Kiểm tra điều kiện ở mục 4 trước khi gợi ý cụ thể.

## 2. Sản phẩm, biến thể và độ tin cậy

- **Product** là mặt hàng trên catalog. **Model** xác định cấu hình theo hãng, dòng, cấp trang bị, thế hệ, đời và thị trường. Tách bản khác cấu hình để so sánh. Hãng linh kiện có thể khác hãng xe.
- **Variant** là tổ hợp thực tế như cỡ S, màu cam. Mỗi biến thể bán có một **SKU**. Giỏ hàng tham chiếu biến thể bằng `sku_id`, nhân viên tra cứu bằng `sku_code`. Hai danh sách cỡ và màu riêng chưa chứng minh mọi tổ hợp có bán. Đổi SKU phải cập nhật giá, ảnh, tồn, bảng cỡ và thông số phụ thuộc cỡ, kể cả bánh.
- Ưu tiên cấu hình đã kiểm tra trên đúng lô và tài liệu đúng phiên bản. Ghi từng quan sát kèm SKU nếu biết, giá trị gốc, nguồn, vị trí và ngày. Khi hãng cho phép nhiều bộ đề, xác minh mã lắp thực trước khi tư vấn thay thế [B06][].

| Trạng thái | Xử lý |
|---|---|
| confirmed | Có căn cứ cho đúng cấu hình. Chỉ ghi false khi xác nhận không có |
| unknown (CXN) | Thiếu bằng chứng, để trống giá trị, hỏi thông tin còn thiếu |
| not_applicable | Thuộc tính không áp dụng, ví dụ hành trình nhún của phuộc cứng |
| conflicting | Giữ cả hai quan sát, ngừng dùng trường này để kết luận đến khi xác minh |
| derived | Ghi dữ liệu đầu vào, đơn vị và phép tính |

### Cấu tạo và chuẩn hóa

Khung chịu tải và quyết định hình học. Nhôm thường nhẹ, thép chromoly gặp ở touring và BMX, composite carbon cho phép điều chỉnh độ cứng theo vùng, titanium kháng ăn mòn tốt. Phân biệt vật liệu khung với phuộc và cốt yên. So trọng lượng cùng cỡ và điều kiện cân. Tách tải người, tải baga và tải hệ thống theo định nghĩa hãng. [S20][] [B07V][] [B12][]

Phuộc đỡ và hướng bánh trước. Ghi đông và pô tăng quyết định tầm tay. Yên và cốt yên ảnh hưởng điểm ngồi. Giữ nhãn cỡ gốc từng model. Stack và reach là chênh lệch dọc và ngang từ tâm trục giữa tới đầu ống cổ. Standover là độ cao bước qua khung. Xem C.

Bánh gồm moay-ơ, nan hoa, vành, lốp và săm nếu có. Lưu riêng từng bánh, nhãn cỡ và BSD. ETRTO 37-622 nghĩa là lốp rộng danh nghĩa 37 mm, đường kính tựa mép 622 mm. 700C và nhiều bánh 29 dùng 622, 650B/27.5 thường dùng 584, 26 thường dùng 559 nhưng có ngoại lệ. Bánh 20 có thể là 406 hoặc 451. [S09][] [S10][]

Đùi đĩa truyền lực qua xích đến líp. 2×9 là hai đĩa và chín tầng, có thể trùng tỷ số hoặc chéo xích. Số nhẹ nhất của B01 là 30/46 ≈ 0,65. So quãng đường mỗi vòng đạp cần thêm chu vi bánh. Phanh vành kẹp vành, phanh đĩa kẹp rotor bằng cơ cấu cáp hoặc thủy lực. Xem 4. [B01][] [S12][]

**Ví dụ biến thể.** Cùng dòng Talon, cấp cấu hình 3 và 4 được so sánh riêng. Cùng mẫu Talon 29 4, mỗi tổ hợp màu và cỡ bán thực tế có một SKU. Khi hãng thay linh kiện theo lô, ghi cấu hình đã giao để tra phụ tùng và bảo hành.

## 3. Từ điển thuộc tính

Mỗi dòng có sáu cột theo thứ tự **tên trường, ý nghĩa, kiểu, đơn vị, giá trị hợp lệ, ví dụ**. Dòng in đậm mở đầu một nhóm. Tên trường tiếng Anh theo snake_case. int là số nguyên, dec là số thập phân, str là chuỗi, enum là lựa chọn, bool là đúng/sai, obj là nhóm dữ liệu. [] là danh sách, [n] cố định n phần tử, range gồm hai đầu mút. Dấu — chỉ trường không có đơn vị. Ví dụ chỉ minh họa cấu trúc. CXN theo mục 2.

Giữ nhãn gốc, chuẩn hóa chiều dài cơ khí về mm khi có thể, số đo cơ thể về cm, tải về kg, dung tích về mL, thời lượng về phút, áp suất về bar và giá về VND nguyên. Đơn vị ở từng dòng ưu tiên hơn quy ước chung.

### 3.1. Sản phẩm, biến thể và nguồn dữ liệu (Products, Variants and Sources)

|Trường|Ý nghĩa|Kiểu|Đơn vị|Hợp lệ|Ví dụ|
|---|---|---|---|---|---|
|**Mẫu sản phẩm (Product Model)**||||||
|product_type|Nhóm hàng|enum|—|bike, accessory, component|bike|
|category|Danh mục sản phẩm|enum|—|Nhánh thuộc cây ở mục 1|Xe đạp → MTB → XC|
|brand|Thương hiệu|str|—|Tên thương hiệu trên sản phẩm|Giant|
|series_name|Dòng sản phẩm|str|—|Tên hãng ghi|Talon|
|model_name|Tên mẫu đầy đủ|str|—|Tên có cấp cấu hình nếu có|Talon 29 4|
|model_year|Đời mẫu|int|năm|Bốn chữ số theo hãng|2025|
|edition|Phiên bản hoặc thế hệ|str|—|Theo danh mục hãng|Gen 3|
|market_code|Thị trường cấu hình|str|—|Mã quốc gia hai chữ hoặc GLOBAL nếu hãng xác nhận|VN|
|use_cases|Mục đích gợi ý|enum[]|—|school, commute, fitness, touring, trail, racing, tricks, learning|[commute, fitness]|
|terrain_tags|Bề mặt phù hợp|enum[]|—|paved, gravel, packed_dirt, technical_trail, bmx_park|[paved, gravel]|
|package_contents|Thành phần đi kèm|str[]|—|Danh sách theo bộ hàng|[đèn trước, đèn sau]|
|**Biến thể và giá (Variants and Pricing)**||||||
|sku_id|Định danh nội bộ của biến thể|ID|—|Duy nhất và ổn định, kiểu lưu do nhóm chốt|1042|
|sku_code|Mã hàng của shop|str|—|Duy nhất, không rỗng|TAL29-4-25-VN-S-ORG|
|manufacturer_part_no|Mã linh kiện hoặc hàng của hãng|str|—|Giữ số 0 đầu nếu có|002031|
|gtin|Mã thương mại toàn cầu|str|—|8, 12, 13 hoặc 14 chữ số, kiểm tra số cuối|CXN|
|size_label|Cỡ ghi trên sản phẩm|str|—|Giữ nhãn nguồn|M/L|
|color_name|Tên màu gốc|str|—|Theo biến thể|Radiant Orange|
|color_family|Màu dùng để lọc|str[]|—|Mã từ bảng màu shop|[orange]|
|list_price_vnd|Giá niêm yết của SKU|int|₫|Lớn hơn 0 khi mở bán|12000000|
|sale_price_vnd|Giá khuyến mãi của SKU|int hoặc null|₫|Để trống hoặc lớn hơn 0 và nhỏ hơn list_price_vnd|10500000|
|effective_price_vnd|Giá có hiệu lực, tính khi tra cứu|int|₫|Dùng sale_price_vnd khi có giá giảm trong kỳ khuyến mãi, ngoài ra dùng list_price_vnd|10500000|
|**Nguồn xác minh (Data Sources)**||||||
|field_key|Trường được đối chiếu|str|—|Tên trường trong từ điển|tire_size_raw|
|raw_value|Nội dung gốc cần kiểm tra|str|theo nguồn|Giữ cách viết của nguồn|700x45c|
|spec_source_url|Trang hoặc tài liệu gốc|URL|—|Địa chỉ HTTPS của nguồn|[Giant US][B06]|
|source_section|Vị trí trong nguồn|str|—|Tên bảng, hàng hoặc trang PDF|Specs → Tires|
|checked_on|Ngày tra cứu|date|ngày|Ngày hợp lệ dạng YYYY-MM-DD|2026-12-15|
|evidence_status|Trạng thái từng trường|enum|—|confirmed, unknown, not_applicable, conflicting, derived|conflicting|

### 3.2. Xe đạp (Bicycles)

|Trường|Ý nghĩa|Kiểu|Đơn vị|Hợp lệ|Ví dụ|
|---|---|---|---|---|---|
|**Khung, cỡ và tải (Frame, Sizing and Load)**||||||
|bike_type|Loại xe chính|enum|—|MTB, Road, Gravel, Touring, City, BMX, Folding, Kids|Gravel|
|discipline|Nhánh sử dụng|enum|—|Nhánh hợp lệ của loại xe theo mục 1|XC|
|frame_material|Vật liệu khung|enum|—|aluminum, steel, carbon_composite, titanium, alloy_unspecified, other|aluminum|
|frame_spec|Mô tả theo hãng|str|—|Giữ tên mác và công nghệ|ALUXX|
|fit_height_cm|Chiều cao người lái theo cỡ|dec range|cm|0 < min ≤ max|164–177|
|fit_inseam_cm|Chiều dài chân trong theo cỡ|dec range|cm|0 < min ≤ max|77–83|
|stack_mm|Độ cao từ trục giữa đến đầu ống cổ|dec|mm|> 0|403|
|reach_mm|Độ vươn ngang khung|dec|mm|> 0|319|
|standover_mm|Độ cao bước qua|dec|mm|> 0|509|
|effective_top_tube_mm|Chiều dài ống trên hiệu dụng|dec|mm|> 0, cùng quy ước đo|450|
|measured_weight_kg|Khối lượng công bố|dec|kg|> 0|9.87|
|weight_context|Điều kiện cân|str|—|Ghi cỡ và cấu hình đã biết|ML, có keo, không săm|
|max_system_weight_kg|Giới hạn tổng tải theo hãng|dec|kg|> 0, ghi rõ thành phần|125|
|max_rider_weight_kg|Giới hạn riêng người lái|dec|kg|> 0|105|
|**Phuộc và bánh xe (Fork and Wheels)**||||||
|fork_type|Dạng phuộc|enum|—|rigid, suspension|suspension|
|fork_model|Mã phuộc|str|—|Tên hãng công bố|SR Suntour XCE|
|fork_material|Vật liệu phuộc|enum|—|Theo frame_material của xe|steel|
|fork_travel_mm|Hành trình nhún trước|int|mm|> 0 nếu có nhún|100|
|rear_travel_mm|Hành trình bánh sau|int|mm|> 0 nếu có nhún sau|120|
|suspension_layout|Bố trí giảm xóc|enum|—|rigid, hardtail, full_suspension|hardtail|
|wheel_size_label|Nhãn cỡ bánh|str|—|Giữ nhãn gốc|700C|
|wheel_bsd_mm|Đường kính tựa mép lốp|int|mm|> 0 theo chuẩn vành|622|
|tire_size_raw|Ký hiệu lốp lắp sẵn|str|—|Theo thành lốp hoặc bảng hãng|700×38C|
|tire_width_mm|Bề rộng danh nghĩa|dec|mm|> 0|38|
|rim_inner_width_mm|Bề rộng trong của vành|dec|mm|> 0|23|
|rim_bead_type|Dạng mép vành|enum|—|hooked, hookless, other|hooked|
|tire_clearance_mm|Bề rộng lốp tối đa|dec|mm|> 0 kèm điều kiện|50|
|clearance_context|Cấu hình áp dụng giới hạn|str|—|Nêu cỡ bánh, chắn bùn và vị trí chỉnh nếu có|700C, không chắn bùn|
|axle_standard_front|Trục trước|obj|mm|Kiểu QR, thru_axle hoặc solid và kích thước|thru_axle 12×100|
|axle_standard_rear|Trục sau|obj|mm|Cùng cấu trúc trục trước|thru_axle 12×142|
|freehub_standard|Biến thể cối líp|enum|—|Theo bảng chuẩn cối của hãng|HG spline M|
|sprocket_mount_type|Kiểu lắp cụm líp|enum|—|cassette, threaded_freewheel, driver, other|cassette|
|**Truyền động, phanh và vị trí tiếp xúc (Drivetrain, Brakes and Contact Points)**||||||
|front_chainring_count|Số đĩa trước|int|đĩa|≥ 1 khi áp dụng|2|
|rear_sprocket_count|Số tầng líp|int|tầng|≥ 1 khi áp dụng|9|
|chainring_teeth|Số răng từng đĩa|int[]|răng|Dương, đủ số đĩa|[30,46]|
|cassette_teeth_range|Líp nhỏ nhất đến lớn nhất|int range|răng|0 < min ≤ max|11–36|
|drivetrain_family|Họ truyền động|str|—|Tên hãng|Shimano CUES|
|derailleur_model|Mã củ đề sau|str|—|Đúng phiên bản|RD-U3020|
|chain_model|Mã xích|str|—|Đúng cấu hình|KMC X11|
|brake_type|Kiểu phanh|enum|—|rim, disc_mechanical, disc_hydraulic, coaster, other|disc_hydraulic|
|brake_model|Mã phanh|str|—|Đúng hãng và mã|Tektro HD-R280|
|caliper_mount|Kiểu gá heo|enum|—|flat_mount, post_mount, IS, other|flat_mount|
|rotor_mount|Kiểu gá đĩa|enum|—|center_lock, six_bolt, other|center_lock|
|rotor_diameter_mm|Cỡ đĩa tại mỗi bánh|int|mm|> 0, trong giới hạn của hãng|160|
|handlebar_type|Dạng ghi đông|enum|—|flat, riser, drop, swept, other|flat|
|clamp_diameter_mm|Đường kính kẹp tại pô tăng|dec|mm|> 0, đo đúng vị trí|31.8|
|saddle_model|Tên yên|str|—|Tên hãng|Giant ErgoContact|
|seatpost_fit|Tiết diện cốt yên|str|—|Cỡ tròn kèm đơn vị hoặc tên biên dạng|Giant D-Fuse|
|pedals_included|Bộ bán có pedal|bool|—|true hoặc false|true|
|mounting_points|Vị trí gắn phụ kiện|str[]|—|Theo danh sách vị trí có trên xe|[down_tube_bottle]|
|**Xe địa hình (Mountain Bike)**||||||
|riding_category|Mục đích khung được thiết kế|str|—|Theo công bố nhà sản xuất|XC|
|**Xe đường trường (Road Bike)**||||||
|road_geometry|Kiểu hình học|enum|—|race, endurance, other|endurance|
|**Xe đường hỗn hợp (Gravel Bike)**||||||
|dropout_setting|Thiết lập đuôi khung|str|—|Theo model hỗ trợ điều chỉnh|long|
|**Xe du lịch (Touring Bike)**||||||
|rack_load_kg|Tải riêng baga|dec|kg|> 0 theo tài liệu baga và điểm gắn|15|
|**Xe đô thị (City Bike)**||||||
|frame_access|Kiểu lên xuống xe|enum|—|step_through, step_over, other|step_through|
|**Xe BMX (Bicycle Motocross)**||||||
|top_tube_in|Chiều dài ống trên theo nhãn BMX|dec|inch|> 0|20.5|
|**Xe gấp (Folding Bike)**||||||
|folded_dimensions_mm|Ba kích thước khi gấp|int[3]|mm|Ba số dương theo thứ tự hãng|[380,790,720]|
|**Xe trẻ em (Children’s Bike)**||||||
|propulsion_type|Cơ chế tập đi|enum|—|balance, pedal|balance|
|min_saddle_height_mm|Chiều cao yên thấp nhất từ mặt đất|dec|mm|> 0 theo hãng|400|

### 3.3. Phụ kiện (Accessories)

|Trường|Ý nghĩa|Kiểu|Đơn vị|Hợp lệ|Ví dụ|
|---|---|---|---|---|---|
|**Mũ bảo hiểm (Helmet)**||||||
|head_circumference_cm|Vòng đầu theo cỡ|dec range|cm|0 < min ≤ max|49–57|
|certification_codes|Chuẩn thử nghiệm trên nhãn|str[]|—|Ghi đúng mã và phiên bản|[EN 1078]|
|protection_tech|Công nghệ bảo vệ|str[]|—|Theo mô tả hãng|[MIPS]|
|**Đèn xe (Bike Light)**||||||
|light_position|Vị trí|enum|—|front, rear, set|rear|
|mount_type|Kiểu gắn|enum|—|strap, clamp, clip, proprietary, other|strap|
|mount_fit_mm|Khoảng kích thước gá|obj|mm|Ghi hình dạng, phép đo và khoảng dương|ống tròn, Ø21.5–32|
|light_modes|Chế độ, quang thông, thời lượng|obj[]|lm, phút|Theo từng chế độ, số dương|High, 400 lm, 120 phút|
|charging_port|Chuẩn cổng sạc|enum|—|USB-C, Micro USB, other|USB-C|
|ip_rating|Mức bảo vệ IP|str|—|Đúng mã hãng ghi|IPX4|
|**Khóa xe (Bike Lock)**||||||
|lock_type|Loại khóa|enum|—|cable, chain, u_lock, folding|chain|
|locking_method|Cơ chế mở|enum|—|key, combination, other|key|
|usable_length_mm|Chiều dài hữu dụng|dec|mm|> 0 nếu hãng công bố|850|
|inner_opening_mm|Khe trong rộng × dài|dec[2]|mm|Hai số dương theo phép đo trong|[100,220]|
|security_rating|Hệ thống và hạng đánh giá|obj|—|Tên tổ chức và cấp được cấp|Sold Secure Gold|
|**Bình nước (Water Bottle)**||||||
|capacity_ml|Dung tích|int|mL|> 0|750|
|outer_diameter_mm|Đường kính ngoài tại gọng|dec|mm|> 0, đúng vị trí|74|
|bottle_height_mm|Chiều cao tính cả nắp|dec|mm|> 0|266|
|**Bơm xe (Pump)**||||||
|pump_type|Dạng bơm|enum|—|mini, floor, inflator, charge_tank|floor|
|valve_types|Van hỗ trợ|enum[]|—|Presta, Schrader, Dunlop, other|[Presta, Schrader]|
|max_pressure_bar|Áp suất tối đa do hãng công bố|dec|bar|> 0|11|
|volume_per_stroke_ml|Thể tích mỗi nhịp|dec|mL|> 0|318|
|has_gauge|Có đồng hồ|bool|—|true hoặc false|true|
|**Găng tay (Gloves)**||||||
|finger_style|Kiểu ngón|enum|—|short, long|short|
|padding_type|Loại đệm|enum|—|gel, foam, none, other|gel|
|hand_fit_measurement|Phép đo tay|enum|—|palm_width, palm_length, palm_circumference|palm_width|
|hand_fit_cm|Khoảng số đo của cỡ|dec range|cm|0 < min ≤ max theo phép đo|8–9|
|**Gọng bình (Bottle Cage)**||||||
|bottle_fit_mm|Dải đường kính thân bình|dec range|mm|0 < min ≤ max|72–75|
|**Baga (Rack)**||||||
|load_limit_kg|Giới hạn tải của baga|dec|kg|> 0 theo hãng|15|
|**Túi xe (Bike Bag)**||||||
|bag_mount|Vị trí lắp|enum|—|rack, frame, handlebar, saddle, other|rack|
|**Chắn bùn (Fender)**||||||
|tire_width_limit_mm|Lốp rộng nhất hỗ trợ|dec|mm|> 0 kèm cỡ bánh|42|
|**Chân chống (Kickstand)**||||||
|bolt_spacing_mm|Khoảng cách tâm lỗ|dec|mm|> 0 nếu dùng hai ốc|40|
|**Đầu chuyển van (Valve Adapter)**||||||
|valve_conversion|Van đầu vào và đầu ra|obj|—|Cặp van có hướng theo nhà sản xuất|Presta → Schrader|

### 3.4. Linh kiện (Components)

|Trường|Ý nghĩa|Kiểu|Đơn vị|Hợp lệ|Ví dụ|
|---|---|---|---|---|---|
|**Xích (Chain)**||||||
|compatible_families|Họ truyền động được hỗ trợ|str[]|—|Theo bảng tương thích|[LINKGLIDE]|
|chain_speed_label|Nhãn tốc độ của xích|str|—|Đúng ký hiệu hãng|HG 11-speed|
|link_count|Số mắt khi bán|int|mắt|> 0|116|
|connector_model|Mã khóa nối|str|—|Mã được hãng duyệt|CXN|
|**Líp (Cassette / Freewheel)**||||||
|sprocket_mount_type|Kiểu lắp|enum|—|cassette, threaded_freewheel, driver, other|cassette|
|freehub_standard|Chuẩn cối|enum|—|Đúng biến thể cối|HG spline M|
|rear_speed|Số tầng|int|tầng|≥ 1|9|
|teeth_range|Dải răng|int range|răng|0 < min ≤ max|11–36|
|**Lốp (Tire)**||||||
|etrto_width_mm|Bề rộng danh nghĩa|int|mm|> 0|37|
|bsd_mm|Đường kính tựa mép|int|mm|> 0|622|
|tubeless_status|Kiểu cấu hình|enum|—|tube_type, tubeless_ready, tubeless|tubeless_ready|
|hookless_approved|Hãng chấp thuận dùng với vành không móc|bool|—|true hoặc false|CXN|
|approved_rim_widths_mm|Dải lòng vành được duyệt|dec range|mm|0 < min ≤ max theo hãng|CXN|
|max_pressure_bar|Giới hạn của lốp trong cấu hình cụ thể|dec|bar|> 0, cần kèm điều kiện|CXN|
|**Săm (Inner Tube)**||||||
|bsd_mm|Cỡ đường kính vành|int[]|mm|Danh sách cỡ được hỗ trợ|[622]|
|tire_width_fit_mm|Khoảng bề rộng lốp|dec range|mm|0 < min ≤ max|32–47|
|valve_type|Loại van|enum|—|Presta, Schrader, Dunlop, other|Presta|
|valve_length_mm|Chiều dài van|int|mm|> 0|48|
|**Bàn đạp (Pedal)**||||||
|pedal_type|Loại bàn đạp|enum|—|flat, clipless, dual|clipless|
|thread_spec|Quy cách ren|str|inch và ren/inch|Theo tay đùi và pedal|9/16"-20|
|cleat_system|Hệ ngàm|enum|—|Mã hệ theo hãng|SPD|
|**Phanh (Brake)**||||||
|brake_part_type|Loại chi tiết|enum|—|lever, caliper, pad, rotor, kit|caliper|
|compatible_brake_models|Mã linh kiện phối hợp|str[]|—|Đúng danh sách hãng|CXN|
|caliper_mount|Gá heo|enum|—|flat_mount, post_mount, IS, other|flat_mount|
|rotor_mount|Kiểu gá rotor|enum|—|center_lock, six_bolt, other|six_bolt|
|rotor_diameter_mm|Cỡ rotor|int|mm|> 0|160|
|cable_pull|Tỷ lệ kéo cáp|str|—|Theo hệ phanh cơ|short pull|
|fluid_spec|Tên chất lỏng theo tài liệu hãng|str|—|Đúng mã cho hệ thủy lực|CXN|
|**Đĩa trước (Chainring)**||||||
|chainring_mount|Chuẩn lắp đĩa|str|—|Mã gá trực tiếp hoặc quy cách bắt ốc|4 bu lông, BCD 104 mm|
|**Tay đề (Shifter)**||||||
|shift_family|Họ tay đề|str|—|Hãng, họ và thế hệ|Shimano CUES|
|**Củ đề sau (Rear Derailleur)**||||||
|largest_cog_teeth|Líp lớn nhất hỗ trợ|int|răng|> 0 theo cấu hình|44|
|**Trục giữa (Bottom Bracket)**||||||
|shell_standard|Chuẩn vỏ trục|str|—|Đúng tiêu chuẩn khung|T47|
|**Vành (Rim)**||||||
|bead_seat_mm|Đường kính tựa mép|int|mm|> 0|622|
|**Moay-ơ (Hub)**||||||
|spoke_holes|Số lỗ nan hoa|int|lỗ|> 0|32|
|**Bộ bánh (Wheelset)**||||||
|wheel_position|Vị trí bán|enum|—|front, rear, pair|pair|
|**Can giày (Cleat)**||||||
|shoe_bolt_count|Số lỗ bắt trên đế|int|lỗ|Theo hệ cleat|2|
|**Khung (Frame)**||||||
|frame_material|Vật liệu|enum|—|Theo mục 3.2|steel|
|**Phuộc (Fork)**||||||
|steerer_profile|Biên dạng cổ|enum|—|straight, tapered, other|tapered|
|**Ghi đông (Handlebar)**||||||
|bar_clamp_mm|Đường kính tại kẹp|dec|mm|> 0|31.8|
|**Pô tăng (Stem)**||||||
|stem_length_mm|Chiều dài pô tăng|dec|mm|> 0|90|
|**Cốt yên (Seatpost)**||||||
|post_profile|Tiết diện kèm kích cỡ|str|—|Tròn kèm đường kính hoặc tên biên dạng|tròn 27.2 mm|
|**Yên (Saddle)**||||||
|rail_profile|Tiết diện ray|str|mm|Kích thước theo hãng|7×7|

## 4. Phụ kiện, linh kiện và điều kiện tương thích

### 4.1. Phụ kiện

| Phụ kiện | Loại và mục đích | Đối chiếu khi mua |
|---|---|---|
| Mũ bảo hiểm | Đô thị, road, MTB, trẻ em hoặc full-face theo nhu cầu | Đo vòng đầu, so đúng bảng size, chỉnh vòng siết và quai để mũ cân bằng, chắc, đội thử theo hình đầu. Dải tuổi chỉ tham khảo. Công bố chuẩn/phiên bản chứng nhận theo tem hoặc tài liệu hãng. MIPS ghi ở trường công nghệ, tách với chuẩn thử nghiệm |
| Đèn | Trước để chiếu đường/tăng nhận diện, sau để dễ được nhìn thấy. Có loại kẹp, dây cao su và giá chuyên dụng | Vị trí, hình dạng ống hoặc ngàm, kích thước phù hợp, chỗ lắp không che chùm sáng. So lumen và thời lượng trong cùng chế độ, kiểu sạc, chống nước theo tài liệu nếu có |
| Khóa | Khóa dây linh hoạt, chữ U cứng, khóa xích/gập có vùng khóa khác nhau | Kiểm tra khe trong hoặc chiều dài hữu dụng với cả khung, bánh và điểm neo cố định. Cấp chống trộm chỉ so sánh trong đúng hệ thống đánh giá. Nếu có giá mang khóa, xét cỡ ống lắp riêng |
| Bình nước | Bình mềm thông thường hoặc bình cách nhiệt, nhiều dung tích | Kiểm tra đường kính thân và gọng, chiều cao/rút bình, khoảng hở khung, số lỗ gắn gọng và hướng rút bình. Dung tích không xác định khả năng lắp. Khung nhỏ có thể cần gọng rút ngang hoặc cách mang khác |
| Bơm | Bơm mini để mang theo, bơm sàn để dùng tại nhà, bình tích áp nếu thiết lập tubeless yêu cầu | Van Presta/Schrader/Dunlop, giới hạn bơm, lưu lượng, đồng hồ nếu cần, đầu bơm thu vào được trên bánh nhỏ/van ngắn. Áp suất bơm tối đa là giới hạn thiết bị. Áp suất sử dụng theo lốp, vành và hướng dẫn liên quan |
| Găng tay | Hở ngón, dài ngón, đệm gel, kiểu chống lạnh hoặc bám tay lái | Đo đúng vị trí hãng yêu cầu như ngang/dài lòng bàn tay hoặc chu vi. So bảng size đúng mã. Nên thử độ vừa khi nắm ghi đông và bóp phanh |

[S13][] · [S14][] · [A05][] · [S15][] · [A13][]

### 4.2. Linh kiện thay thế

| Linh kiện | Dữ liệu phải trùng hoặc được hãng cho phép | Nhầm lẫn thường gặp |
|---|---|---|
| Xích | Số tầng líp sau, họ truyền động, mã xích/khóa nối được duyệt, chiều dài sau lắp và yêu cầu định hướng | Hai xích cùng số tốc độ có thể thuộc hệ khác. Nếu xe thay cassette hoặc đĩa trước, kiểm tra lại chiều dài thiết lập |
| Líp | Xác định cassette hay líp vặn, chuẩn cối như HG/Micro Spline/XD/XDR hoặc chuẩn riêng theo model, số tầng, dải răng, giới hạn líp lớn và sức chứa củ đề | Cùng “12 tốc” vẫn có thể khác cối hoặc cấu hình tay đề/củ đề. SRAM cho phép cassette XD trên cối XDR với spacer 1,85 mm theo hướng dẫn của hãng |
| Lốp | BSD, bề rộng phù hợp lòng vành, độ hở ở khung/phuộc/chắn bùn, có săm hoặc tubeless, vành hooked/hookless, danh sách lốp được duyệt và giới hạn áp suất | Cùng BSD có thể quá rộng hoặc không phù hợp với dạng vành. “Tubeless ready” của một bộ phận chưa xác nhận cả hệ thống |
| Săm | BSD, khoảng bề rộng săm bao gồm bề rộng lốp, kiểu van hợp lỗ vành, chiều dài van đủ với chiều cao vành, chất liệu phù hợp theo quy định hãng | Presta và Schrader dùng lỗ van khác nhau. Săm có nhãn 700C vẫn cần xét khoảng bề rộng và chiều dài van |
| Pedal | Chuẩn ren tay đùi và pedal, bên trái/phải. Với pedal ngàm, kiểm tra hệ cleat, đế giày, số lỗ và tài liệu tương thích | 9/16"-20 phổ biến, 1/2"-20 xuất hiện ở một số đùi liền khối và xe trẻ em. BMX có cả hai, cần tra đúng tay đùi. Cùng đế hai lỗ chưa đủ để xác nhận cleat giữa các hệ |
| Bộ phanh | Phân biệt phanh vành/đĩa, cơ/dầu, tay phanh và heo đúng hệ. Phanh đĩa cần chuẩn gá heo, chuẩn gắn rotor trên moay-ơ, giới hạn đường kính rotor của khung/phuộc, mã má. So loại dầu, ống, đầu nối theo đúng tài liệu hệ thống | Flat Mount/Post Mount/IS nói về gá heo, Center Lock/6-bolt nói về gắn rotor lên moay-ơ. Một hệ thủy lực cần đúng chất lỏng theo hãng. Thay má nên dựa vào mã heo và danh sách hãng |

Mở rộng khi catalog có bán baga, chắn bùn, yên hoặc phuộc. Baga cần điểm bắt, giới hạn tải và khoảng hở; chắn bùn cần bề rộng lốp và điểm gắn; yên/cốt yên cần chuẩn ray/kẹp và đường kính hoặc tiết diện; phuộc cần cổ phuộc, trục, vị trí phanh, chiều dài và hành trình theo khung. [S12][] · [S16][] · [S10][] · [S17][] · [S11][] · [S18][]

**Ví dụ đối chiếu theo mã hãng.** Shimano ghi cassette CS-LG400-9 có 9 tầng và liệt kê xích LINKGLIDE hoặc HG 11-speed. Cần so cả họ truyền động và mã linh kiện. Với bàn đạp, Shimano phân biệt SPD hai lỗ và SPD-SL ba lỗ. Kiểm tra thêm mã cleat được pedal hỗ trợ và ren tay đùi. [S19][] · [S22][] · [S21][]

### 4.3. Quyết định tương thích

Xét từng điều kiện bắt buộc của đúng cặp sản phẩm. Xung đột kỹ thuật đã xác minh loại cặp đó. Nếu thiếu căn cứ hoặc nguồn bất nhất, hỏi lại. Chỉ sau đó xét điều kiện bổ sung và kết luận. Không dùng điểm tương đồng ngữ nghĩa để bỏ qua chuẩn lắp.

| Kết quả | Điều kiện | Cách trả lời khách |
|---|---|---|
| Tương thích | Đủ thông số quan trọng và tài liệu xác nhận lắp theo đúng model/SKU và điều kiện sử dụng | Nêu các chuẩn trùng và nguồn, ví dụ cùng BSD, bề rộng nằm trong dải, van đúng lỗ và đủ dài |
| Tương thích có điều kiện | Hãng cho phép với điều kiện có thể kiểm tra được, như spacer được chỉ định hoặc vị trí gá thay thế | Ghi rõ bộ phận đi kèm cần có, chuẩn và nơi đối chiếu |
| Không tương thích | Có thông số bắt buộc xác nhận khác nhau hoặc tài liệu cấm phối hợp | Nêu đúng thông số xung đột. Ví dụ 406 mm và 451 mm khác nhau dù cùng nhãn 20 inch |
| Chưa đủ dữ liệu | Thiếu model, đời, mã linh kiện, thông số hoặc nguồn mâu thuẫn | Hỏi ảnh tem/khắc mã hoặc phép đo cần thiết. Chuyển nhân viên kỹ thuật khi chưa xác định được cấu hình phanh, trục hoặc điều kiện tubeless |

**Ví dụ đọc dữ liệu.** Khách hỏi săm cho xe có lốp 37-622. Săm ghi 32–47-622 và van Presta dài 48 mm đáp ứng yêu cầu về BSD và bề rộng. Chỉ chốt khi vành dùng Presta và đầu van nhô đủ để gắn bơm. Ví dụ về khả năng tư vấn từ dữ liệu thực: Trek Việt Nam ghi Checkpoint ALR 5 Gen 3 2026 dùng vành có van Presta. Bơm Topeak Mini Morph có đầu Presta. Có thể xác nhận tương thích về **loại đầu van**, rồi kiểm tra độ hở khi gắn bơm vào van của xe thực. [S10][] · [B07V][] · [A12][]

## 5. Quy tắc tư vấn

1. Hỏi mục đích, mặt đường, quãng đường, chiều cao và ngân sách cho xe hay cả bộ. Theo ngữ cảnh, hỏi thêm tải hành lý, chỗ cất, tư thế hoặc thể thức đua. Chọn nhánh theo mục 1. Đèo nhựa ưu tiên dải số nhẹ của Road/Gravel. Đường mòn kỹ thuật cần MTB đúng mức sử dụng.
2. Lọc và sắp xếp theo `effective_price_vnd` của từng SKU. Kỳ giảm giá tính từ thời điểm bắt đầu đến ngay trước thời điểm kết thúc. Thiếu giá niêm yết hợp lệ thì không mở bán. “Liên hệ” chỉ là nhãn hiển thị, không ghi vào trường giá. Trừ chi phí phụ kiện khỏi ngân sách trọn bộ. “Dưới” dùng <, “tối đa” dùng ≤. Ưu tiên khoảng tiền khách nhập. Bộ lọc đề xuất cho xe nguyên chiếc là dưới 10 triệu, 10 đến dưới 30 triệu, từ 30 triệu VND. Giá khảo sát ở B chỉ để nghiên cứu.
3. Dùng đúng bảng cỡ theo model, đời và thị trường. Hỏi chiều dài chân trong đo theo hướng dẫn hãng khi cần, nhất là trẻ em hoặc vùng giao cỡ. Khi hai số đo lệch cỡ, nêu cả hai khả năng, kiểm tra tư thế, reach, standover và đề nghị thử xe. Thiếu bảng thì chưa chốt size. [S03][] [B06][] [B07V][]
4. Chỉ gợi ý mua ngay khi SKU được phép bán, có giá hợp lệ và tồn khả dụng (`on_hand - reserved`) lớn hơn 0. Kiểm tra lại giá và tồn khi đổi biến thể và khi thanh toán theo [quy tắc mua hàng](ecommerce-domain.md).
5. Trả tối đa ba SKU phù hợp, nêu lý do, giá và điều kiện còn thiếu. Nếu không có kết quả, nêu ràng buộc gây thiếu và hỏi khách muốn điều chỉnh gì. Với câu hỏi tiếp theo giữ tiêu chí còn hiệu lực, tính lại khi đổi xe, cỡ hoặc ngân sách. Mọi gợi ý mua cùng phải qua mục 4.

| Tình huống | Tiêu chí bổ sung |
|---|---|
| Đi học, đi làm | Xác định nơi gửi, chỗ neo khóa, tải sách hoặc túi. Xét Folding nếu phải mang xe lên phương tiện khác |
| Tập luyện | Hybrid cho tay ngang, Road endurance cho quãng nhựa dài, Gravel khi có sỏi. Hỏi tốc độ nhóm và kinh nghiệm |
| Đi tour | Kiểm tra tải cả hệ thống, độ hở gót, điểm bắt túi và số leo. Gravel có ngàm phù hợp là lựa chọn khi hành lý nhẹ |
| Thi đấu | Hỏi thể thức Road, XC hay BMX race và quy định giải trước khi chọn xe, pedal và bảo hộ |
| BMX kỹ thuật | Phân biệt street, park và dirt. Đối chiếu top tube, bộ phanh và các chi tiết lắp thêm |

## 6. Bảo hành

Điều 30 Luật Bảo vệ quyền lợi người tiêu dùng số 19/2023/QH15 quy định trách nhiệm khi hàng hóa, linh kiện hoặc phụ kiện được bảo hành. Người bán công khai thời điểm, thời hạn, nội dung, phạm vi, phương thức và trường hợp loại trừ. Khi tiếp nhận, cần có chứng từ hoặc hình thức tương đương ghi thời gian thực hiện. Thời gian xử lý được loại khỏi thời hạn bảo hành. Nếu thay linh kiện/phụ kiện hoặc đổi sản phẩm mới, thời hạn của phần thay hoặc hàng đổi tính lại từ thời điểm tương ứng. Luật còn quy định phương án trong thời gian sửa, cách giải quyết khi hết thời gian xử lý mà vẫn chưa sửa được hoặc đã bảo hành từ ba lần mà lỗi vẫn còn, cùng trách nhiệm chi phí sửa chữa và vận chuyển theo Điều 30. [W06][]

1. **Trước mua.** Công khai bên chịu trách nhiệm, phạm vi từng hạng mục, thời hạn/điều kiện tính, yêu cầu đăng ký nếu có, chứng từ và kênh tiếp nhận.
2. **Tiếp nhận.** Ghi đơn và SKU, số khung/serial khi áp dụng, ngày mua và ngày bàn giao, hạng mục lỗi, bằng chứng, thời điểm nhận và ngày dự kiến xử lý.
3. **Kiểm tra.** Đối chiếu phiên bản chính sách tại thời điểm giao dịch, xác định lỗi và điều kiện, ghi bằng chứng và kết quả kỹ thuật. Nếu cần chuyển đại lý/hãng, ghi nơi xử lý và theo dõi.
4. **Xử lý và kết thúc.** Ghi sửa, thay, đổi hoặc phương án khác theo điều khoản và pháp luật. Lưu thời gian xử lý, serial mới nếu thay, ngày bắt đầu của phần bảo hành tính lại và thông báo kết quả.
5. **Dữ liệu tối thiểu.** Lưu `provider`, `policy_version`, `effective_from`, `covered_part`, `duration_type` và `months` nếu có, `starts_on_event`, `owner_scope`, `registration_deadline_days`, `required_proof`, `coverage`, `exclusions`, `claim_channel`, `source_url`. Yêu cầu bảo hành lưu lịch sử và liên kết đúng đơn hàng/chính sách, giữ dữ liệu cá nhân trong phạm vi phân quyền.

Đối chiếu lỗi vật liệu với hao mòn, va đập, lắp sai hoặc thay đổi cấu hình. Tách quyền lợi theo hạng mục, người sở hữu, kênh bán và thời điểm mua. Xem D trước khi áp dụng thời hạn cụ thể.

## 7. Ca kiểm thử đề xuất và điểm cần chốt

### 7.1. Tình huống và kết quả mong đợi

**Ví dụ ngân sách giả định.** Khách có 12 triệu đồng cho cả bộ, dành 1,5 triệu đồng cho mũ, đèn và khóa. Trần giá xe là 10,5 triệu đồng. Nếu chỉ còn xe 11,79 triệu đồng, báo vượt phần dành cho xe 1,29 triệu đồng. Khi khách nói “dưới 12 triệu”, lọc giá nhỏ hơn 12 triệu. Với “tối đa 12 triệu”, tính cả mốc 12 triệu.

| Tình huống kiểm thử | Phản hồi mong đợi |
|---|---|
| “Cao 1m70, đi làm 8 km đường phố, 12 triệu cả mũ và khóa” | Lọc City/Hybrid và ngân sách sau khi tính phụ kiện. Chỉ gợi size khi có bảng đúng model, hỏi vòng đầu và điểm khóa để chọn phụ kiện |
| “Có xe đi đèo không?” | Hỏi đèo nhựa, đường sỏi hay đường mòn đá, rồi tư vấn dòng và số thấp phù hợp |
| “Bé 7 tuổi đi xe 20 được không?” | Hỏi chiều cao và inseam, đưa bảng đúng model, hướng dẫn thử độ cao và bóp phanh |
| “Đều là 20 inch, lấy săm này cho BMX được không?” | Hỏi ETRTO lốp/vành, khoảng bề rộng và loại van. Từ chối kết luận khi chỉ có nhãn 20 inch |
| “Tôi có Revolt 2 2026, mua xích 9 tốc nào?” | Xác minh đang dùng CUES hay Sora, mã xích đang lắp và bảng tương thích. Chưa chọn SKU xích nếu thiếu thông tin |
| “Tôi muốn đèn sau nhưng cọc yên aero dẹt” | Hỏi hình dạng/kích thước và vị trí định gắn. Ưu tiên gá hãng ghi hỗ trợ ống dẹt hoặc gá chuyên dụng đã xác nhận |
| “Xe 12 triệu có lọt bộ lọc dưới 12 triệu?” | Loại nếu “dưới”, nhận nếu “tối đa” |
| “Xe S, màu cam còn hàng, đổi sang M được chứ?” | Truy vấn đúng SKU M cam, kiểm tra tồn và giá riêng |
| “B07 dùng bơm A12?” | Xác nhận Presta, hỏi độ hở đầu bơm. Nếu đổi sang B12, kiểm tra lại van |
| “Lốp B06 rộng bao nhiêu?” | Nêu hai giá trị mâu thuẫn, yêu cầu ảnh thành lốp |
| “B13 giá 12,29 triệu ở Việt Nam?” | Giải thích đây là số quy đổi, lấy báo giá trong nước |
| Xe niêm yết 12 triệu, giảm còn 10,5 triệu từ 08 giờ đến 18 giờ cùng ngày. Ngân sách tối đa 11 triệu. | Lúc 08 giờ xe đạt điều kiện giá. Đúng 18 giờ giá trở lại 12 triệu, loại khỏi kết quả. |
| Kho có 2 xe cỡ M, cả 2 đã được giữ. Cỡ S còn hàng. | Tồn khả dụng cỡ M bằng 0. Khóa mua cỡ M, không tự đổi sang S. |
| Mẫu chỉ ghi “Liên hệ”, chưa có giá niêm yết. | Không coi giá là 0, không đưa vào danh sách mua ngay hoặc khẳng định vừa ngân sách. |
| “Khung Trinx mua nơi khác được bảo hành 3 năm?” | Hỏi nơi bán, chứng từ và phiên bản chính sách. Không áp dụng mặc định W05 |

Kiểm thử catalog bằng B01/B02/B09 để phân biệt loại xe và phanh. So B04/B07 kèm điều kiện cân. B12/A11 cần kiểm tra khoảng gấp, A01/A02 cần đối chiếu vòng đầu và đúng SKU.

### 7.2. Phạm vi áp dụng

Chốt bộ lọc từng nhóm hàng, chính sách bảo hành của shop và cách hiển thị mẫu chỉ nhận liên hệ. Giá khảo sát dùng để tham khảo. Khi chưa tra được giá hoặc tồn kho, chỉ tư vấn theo nhu cầu.

## A. Mẫu khảo sát ngày 15/12/2026

Đọc giá theo phần B. Mã đầu dòng dẫn tới nguồn cấu hình. Giá B07 và A10 lần lượt theo B07V và A10V. Các mã bắt đầu bằng P là nguồn giá riêng. Các mã cuối dòng bổ sung nguồn bản địa, giá hoặc tài liệu kỹ thuật. CXN theo mục 2. Tổ hợp đĩa và líp B05, B07 suy từ cấu hình. A11 quy đổi dung tích làm tròn.

### Xe đạp

|Mã và mẫu|Loại|Bản và cấu hình|Cỡ, tải hoặc giới hạn|VND và nguồn bổ sung|
|---|---|---|---|---|
|[B01][] Giant Talon 29 4|MTB|VN, 2025 · Nhôm ALUXX, phuộc trước SR Suntour XCE, bánh 29 inch · microSHIFT Acolyte 1×8, líp 12–46T, Tektro MT3.0 đĩa cơ|S, Radiant Orange. Khối lượng CXN|11.790.000|
|[B02][] Giant ATX 830|MTB|VN, 2025 · Nhôm ALUXX, phuộc XCM 100 mm, lốp 27.5×1.95 · Shimano CUES 2×9, líp 11–36T, đĩa dầu|Matt Gray và Matt Charcoal Gray. Khối lượng CXN|14.590.000|
|[B03][] Trinx MAJESTIC M136 Elite|MTB|Trang hãng Trinx, đời SX CXN · Khung hợp kim (hãng ghi Alloy), cỡ 16 hoặc 18 inch, lốp 27.5×2.1, hành trình phuộc 100 mm · 3 đĩa và 7 tầng, TRINX đĩa cơ|Hãng liệt kê nhiều màu, khối lượng CXN. Cần xác minh đúng hậu tố Elite khi đối chiếu cửa hàng|≈7.792.826 (Malaysia, cỡ 16″) [PB03][]|
|[B04][] Trek Domane AL 2 Gen 4|Road|VN, Gen 4 · Nhôm 100 Series Alpha, lốp 700×32, phuộc carbon theo bảng cấu hình · Shimano Claris 2×8 theo bảng đĩa/líp, Tektro C550 đĩa cơ|10,35 kg ở size 56 theo Trek VN, size trong bảng kỹ thuật mở rộng hơn tùy chọn bán hiển thị|24.900.000|
|[B05][] Giant TCR Advanced Pro 2|Road|VN, 2026 · Khung và phuộc composite, lốp tubeless 700×28C · Shimano 105 2×12, líp 11–34T, đĩa dầu 160 mm trước/140 mm sau|Màu Carbon/Orion Nebula, cân nặng CXN|92.990.000|
|[B06][] Giant Revolt 2|Gravel|US, 2026 · Khung nhôm ALUXX, phuộc composite, bánh 700C. **CXN bề rộng lốp** do bảng hình học ghi 700×42C còn mục Tires ghi 700×45C · Shimano CUES hoặc Sora 2×9, Shimano BR-RS305 đĩa cơ|XS, S, M, M/L, L, XL theo hãng. Xác minh bộ đề trên xe thực trước khi thay thế|≈39.300.000|
|[B07][] Trek Checkpoint ALR 5 Gen 3|Gravel|VN 2026, đối chiếu thêm Trek US · Khung nhôm 300 Series Alpha, phuộc carbon, lốp 700×42 Tubeless Ready bản VN · SRAM Apex XPLR 1×12, cassette PG-1231 11–44T bản VN, phanh đĩa dầu|Trek Việt Nam và Trek US cùng ghi 9,87 kg ở ML, có keo tubeless và không săm. Giới hạn tổng tải bản VN là 125 kg|70.000.000 [B07V][]|
|[B08][] Surly Disc Trucker 26|Touring|Trang Surly, màu Hi-Viz Black, bản 26 inch · Khung thép chromoly 4130, bánh 26 inch · 3×9, tay số Shimano Sora và đề sau Alivio, heo TRP Spyre đĩa cơ|Bản bánh 26 có size khung 42–56 cm theo hãng, khối lượng CXN|≈54.993.800|
|[B09][] Giant Escape 3 Disc|City/Hybrid|VN, 2025 · Khung nhôm ALUXX, phuộc thép cứng, lốp 700×38C · Bảng ghi 16 tổ hợp với hai đĩa 30/46 và Shimano CS-HG318; Tektro đĩa dầu|Bảng ghi S/M/L, Ultra Navy hoặc Mineral Green, cân nặng CXN|12.790.000|
|[B10][] Liv Alight 2 Disc|City/Hybrid|VN, 2025 · Khung nhôm ALUXX, phuộc hợp kim, lốp 700×38C · Shimano CUES 2×9, Tektro HD-R280 đĩa dầu|XS, Frost Silver hoặc Mineral Green, cân nặng CXN|14.790.000|
|[B11][] Merida SILEX 200|Gravel|Đan Mạch, 2025 Crayon Teal · Khung nhôm Silex Lite II, phuộc carbon CF2, khung công bố giới hạn 700×45C · Shimano Sora 2×9, Promax DSK-330R đĩa cơ bản Đan Mạch|Màu Crayon Teal, 10,8 kg ở size M. Nguồn ghi lốp Maxxis Rambler 700×45C|≈38.078.392|
|[B12][] Tern Link D8|Folding|US, cấu hình OCL+ trên trang trích dẫn · Khung nhôm, lốp Schwalbe 50-406 (20 inch) · 1×8 với đề sau Shimano Claris, phanh vành V|One size, hãng ghi người lái 142–190 cm, 12,1 kg, gấp 38×79×72 cm|≈28.793.800 (Mỹ, Platinum/Pearl) [PB12][]|
|[B13][] Haro Downtown 20|BMX|US, 2025 · Khung/phuộc thép, lốp 20×2.4 · đĩa 25T. Số tốc độ, số răng líp sau và mã phanh CXN|Top tube 20,5 inch, khác với cỡ bánh 20 inch. Khối lượng CXN|≈12.287.800|
|[B14][] Giant ARX 20|Xe trẻ em|Cấu hình tài liệu Giant Tây Ban Nha · Khung nhôm ALUXX, phuộc hợp kim, lốp 20×1.5 · Shimano Altus, một đĩa 32T và cụm HG200 12–32T, phanh vành linear-pull|One size, màu Phoenix Fire hoặc Cobalt, khối lượng CXN|≈10.858.270|
|[B15][] Specialized Riprock 20|Xe trẻ em|US, trang mã 4222029 · Khung A1 hợp kim, phuộc cứng, bánh 20 inch · microSHIFT Acolyte 8 tầng, Promax DSK-926 đĩa dầu|Trang hãng công bố 9,58 kg. Khoảng inseam CXN|≈18.339.738|

### Phụ kiện

|Mã và mẫu|Nhóm|Thông số|Cần kiểm tra|VND và nguồn bổ sung|
|---|---|---|---|---|
|[A01][] Giant Rev Comp MIPS|Mũ road|VN ghi M/L 53–61 cm. Tuyên bố phù hợp EU liệt kê S 51–55, M 55–59, L 59–63 cm cho tài liệu tương ứng|Hai nguồn ghi dải khác nhau. Đối chiếu tem và SKU thị trường bán trước khi chốt size|1.990.000 [A01E][]|
|[A02][] Giant Relay MIPS Youth|Mũ trẻ em|VN ghi vòng đầu 49–57 cm, dải tuổi gợi ý 5–10|Đo vòng đầu thực, kiểm tra độ vừa và quai|1.190.000|
|[A03][] Giant Recon HL 350|Đèn trước|Sạc USB, 350 lumen theo trang Giant VN|Mã gá và dải đường kính lắp CXN|899.000|
|[A04][] Giant Recon TL 200|Đèn sau|Giant UK công bố tối đa 200 lm, 46 g tính cả gá|Kiểu gá/kích cỡ cọc yên thực tế, thời lượng theo chế độ|≈1.356.615|
|[A05][] Cateye AMPP400 & ViZ150|Bộ đèn|AMPP400 đạt 400 lm, 2 giờ ở High; ViZ150 đạt 150 lm, 15 giờ ở Daytime Hyperflash theo hãng|Đèn sau ghi gá tròn Ø21,5–32 mm và điều kiện hãng nêu cho SP-15. Cần đối chiếu ống dẹt/giá khác|≈1.865.473 (Anh) [PA05][]|
|[A06][] Giant Surelock Gumi Cable|Khóa dây|Trang VN xác nhận loại khóa dây. Trang Giant Nhật ghi khóa số 4 chữ số và dây 13×720 mm cho bản Nhật|Chưa xác nhận số đo của đúng SKU VN. Xem độ dài đủ khóa qua khung/tài sản|549.000 [A06J][]|
|[A07][] Kryptonite KryptoLok Standard 002031|Khóa chữ U|Hãng ghi càng thép 12,7 mm, kích thước 10,2 × 22,9 cm|Xác minh khoảng lọt lòng và điểm neo tại nơi gửi|≈1.963.690 (Mỹ) [PA07][]|
|[A08][] Kryptonite Keeper 785 Integrated Chain|Khóa xích|Phiên bản 001591, mắt xích tiết diện 7 mm, chiều dài 85 cm, khối lượng 1,59 kg|Kiểm tra tầm quấn qua khung, bánh và điểm neo|≈1.361.090 (Mỹ, giá chung, có mã đỏ 001591) [PA08][]|
|[A09][] Giant Doublespring 2019 Pro Team 600cc|Bình nước|Dung tích 600 mL theo tên và trang sản phẩm|Đường kính thân/chiều cao khả dụng cho gọng cụ thể CXN|100.000|
|[A10][] Giant DoubleSpring 750CC|Bình nước|Giant UK ghi 750 mL, 60 g, van DoubleSpring II|Kiểm tra khoảng rút bình với gọng, khung nhỏ|179.000 [A10V][]|
|[A11][] CamelBak Podium Chill 24 oz|Bình nước cách nhiệt|Mã quốc tế CB-1873408071, hai lớp, 24 US fl oz ≈ 710 mL. Hãng ghi kích thước 26,6×7,4×7,4 cm và 122 g|Giá theo mẫu 710 mL tại Việt Nam. Đối chiếu kích thước trên đúng mã màu trước khi chọn gọng|425.000 (mã VN 1873411071) [PA11][]|
|[A12][] Topeak Mini Morph|Bơm mini|Đầu hỗ trợ Presta, Schrader, Dunlop. Hãng ghi tối đa 160 psi, xấp xỉ 11 bar|So van thực, độ hở và áp suất đề nghị của tổ hợp lốp/vành|≈1.256.290 (Mỹ, TMM-2B) [PA12][]|
|[A13][] Topeak JoeBlow Sport III|Bơm sàn|Presta/Schrader/Dunlop, đồng hồ tới 160 psi/11 bar, hãng công bố 318 mL mỗi nhịp|Xác định loại van, áp suất cần, chỗ gắn đầu bơm|≈1.832.690 (Mỹ, TJB-S6) [PA13][]|
|[A14][] Liv Signature Short Finger Gloves|Găng hở ngón|S/M/L, Black và Purple|Khoảng số đo riêng từng size CXN|570.000|
|[A15][] Giant Podium Gel Short Finger Gloves|Găng hở ngón|M/L/XL/XXL, nhiều phối màu, tên model ghi đệm gel|Khoảng số đo từng size CXN, cần bảng cỡ đúng mẫu|549.000|

## B. Giá khảo sát và tỷ giá

Giá VND ngày 15/12/2026 dùng để nghiên cứu. B04 và B07 lấy giá đề xuất. B12, B13 và A05 lấy mức trước giảm. Các dòng khác dùng giá hiển thị. A10 dùng bản trang gần hơn (179.000 ₫), bản cũ 159.000 ₫. Giá tại shop và tồn phải tra lại theo SKU.

Dấu ≈ chỉ quy đổi theo tỷ giá bán Vietcombank lúc 09:47 ngày 15/12/2026 [FX][]. Nhân với tỷ giá rồi làm tròn đến đồng, chưa cộng vận chuyển, thuế nhập khẩu hoặc phí thanh toán. Các mã dưới đây ghi số tiền đầu vào ở thị trường nguồn để kiểm tra phép tính.

|Tiền|VND/đơn vị|Mã và giá nguồn|
|---|---:|---|
|USD|26.200|B06 1500, B08 2099, B12 1099, B13 469, B15 699.99, A07 74.95, A08 51.95, A12 47.95, A13 69.95|
|GBP|33.923,86|A04 39.99, A05 54.99|
|MYR|6.294,69|B03 1238|
|DKK|3.808,22|B11 9999|
|EUR|28.649,79|B14 379|

Giá khuyến mãi quy đổi riêng theo cùng quy tắc.

| Mẫu | Giá trước giảm | Giá khuyến mãi | Nguồn |
|---|---:|---:|---|
| B12 · Tern Link D8 · Folding | ≈ 28.793.800 ₫ | ≈ 26.173.800 ₫ | [PB12][] · [B12][] |
| B13 · Haro Downtown 20 · BMX | ≈ 12.287.800 ₫ | ≈ 9.830.240 ₫ | [B13][] |
| A05 · Cateye AMPP400 & ViZ150 | ≈ 1.865.473 ₫ | ≈ 1.390.878 ₫ | [PA05][] · [A05][] |

Ví dụ phân khúc đề xuất ở mục 5, theo triệu đồng. Phổ thông có Trinx Tempo 1.0 (4,8) và Free 1.0 (4,95) [S08][]. Trung cấp có B01, B09, B10 và B04. Cao cấp có B07 và B05. Mẫu nhỏ, chưa đại diện cho toàn thị trường. Phụ kiện và xe trẻ em cần khoảng lọc riêng.

## C. Chọn cỡ theo mẫu

### Giant Revolt 2 US 2026

Giant công bố dải chiều cao người lái theo cỡ khung. Công cụ chọn cỡ có hướng dẫn đo chiều dài chân trong (inseam) cho từng người. Bảng cỡ công khai không nêu khoảng inseam cố định cho S và M. [B06][]

| Cỡ | Chiều cao người lái (cm) | Chiều cao bước qua khung LOW (cm) | Chiều cao bước qua khung HIGH (cm) | Độ vươn khung (mm) |
|---|---:|---:|---:|---:|
| S | 159–171 | 73,4 | 74,1 | 381 |
| M | 169–181 | 75,2 | 75,9 | 387 |

**Cách đọc.** LOW và HIGH là hai cột trong bảng hình học của Giant. Chiều cao bước qua (standover) là số đo của xe, đã đổi từ mm sang cm. Chỉ dùng thông số này để đối chiếu khoảng hở khi đứng qua khung. Không dùng nó làm ngưỡng chiều dài chân trong của người lái.

### Trek Checkpoint ALR 5 Gen 3 VN 2026

Trek Việt Nam công bố cả hai số đo của người lái trong bảng chọn cỡ. [B07V][]

| Model và nguồn | Cỡ | Chiều cao người lái (cm) | Chiều dài chân trong (cm) |
|---|---|---:|---:|
| [B07V][] | S | 158–164 | 74–77 |
| [B07V][] | M | 164–177 | 77–83 |
| [B07V][] | ML | 177–188 | 83–88 |

**Ví dụ chọn cỡ.** Người cao 170 cm, chân trong 80 cm nằm trong dải M của Trek theo cả hai số đo. Với Giant, chiều cao 170 cm nằm trong vùng giao giữa S và M (169–171 cm). Khung M có độ vươn dài hơn 6 mm và chiều cao bước qua lớn hơn 1,8 cm ở cùng cột LOW hoặc HIGH. Nên thử cả hai cỡ để so khoảng hở và tư thế với tay lái trước khi chọn.

## D. Phạm vi từng chính sách

| Đơn vị và phạm vi | Thời hạn hoặc phạm vi công bố | Điều kiện đáng lưu | Nguồn |
|---|---|---|---|
| Giant International Việt Nam | 1 năm cho lỗi lớp sơn do nhà sản xuất theo chính sách công khai. Các bộ phận được xét khi có lỗi từ nhà cung cấp. Xem thời hạn cụ thể trên phiếu. Linh kiện hãng khác theo chính sách của nhà sản xuất tương ứng | Điểm bán chính thức, chủ đầu tiên, phiếu hợp lệ, còn hạn. Chính sách nêu loại trừ hạng mục hao mòn và các trường hợp can thiệp/số seri bị sửa | [W01][] |
| Trek Việt Nam | Bảo hành trọn đời cho chủ đầu với khung/phuộc cứng và một số bộ phận kết cấu được liệt kê. Nguồn cũng công bố 2 năm cho các nhóm như trang phục, linh kiện/phụ kiện và một số chi tiết giảm xóc sau | Liên hệ đại lý ủy quyền hoặc nhà phân phối, cần chứng từ mua, kiểm tra chi tiết phạm vi theo từng hạng mục và điều kiện | [W02][] |
| Specialized — chính sách toàn cầu công bố qua trang Malaysia | Trọn đời đối với lỗi cấu trúc thuộc phạm vi quy định trên khung/phuộc hiệu Specialized dành cho chủ đầu có đăng ký trong 90 ngày. Một số nhóm sản phẩm 2 năm, một số trang phục/nhóm khác 1 năm theo bảng | Kiểm tra chứng từ, đăng ký, nhóm sản phẩm và chính sách của nhà bán tại Việt Nam. Linh kiện từ bên thứ ba theo chính sách hãng linh kiện | [W03][] |
| Merida Việt Nam | Trang công bố khung cho các mẫu mua từ 01/07/2008 được bảo hành trọn đời trong điều kiện sử dụng bình thường, có ngoại lệ xe gấp. Hãng công bố một năm bảo dưỡng miễn phí cho bộ đề. Thời hạn phụ tùng phụ thuộc nhà cung cấp | Chủ đầu mua từ kênh quy định, sử dụng và bảo dưỡng đúng hướng dẫn, thẻ bảo hành và chứng từ hợp lệ. Có ngoại lệ hao mòn | [W04][] |
| Trinx — ví dụ chính sách riêng của Xedap365 | Cửa hàng công bố 3 năm cho khung, 1 năm cho các nhóm bộ phận liệt kê, 30 ngày cho pedal, lốp và chân chống | Chỉ áp dụng theo phạm vi và điều kiện người bán đó công bố, cần xác nhận chính sách của nhà cung cấp thật trước khi niêm yết | [W05][] |

Bảo hành thường xét lỗi vật liệu, sản xuất hoặc lỗi thuộc phạm vi đã cam kết. Với lốp, săm, xích, má phanh, dây và các chi tiết mòn, phân biệt hao mòn do sử dụng với lỗi sản phẩm theo chính sách áp dụng. Với ngã xe, va đập, lắp sai và sửa đổi, nhân viên cần xem tình trạng thực và điều khoản cụ thể. Hiển thị thời hạn theo **bộ phận** và **điều kiện**, ví dụ khung, lớp sơn, phụ tùng hãng khác. “Trọn đời” cần hiển thị kèm đối tượng, phạm vi và điều kiện của mỗi chính sách. [W01][] · [W02][] · [W03][] · [W04][]

[S01]: https://www.bikemn.org/mn-bicycling-handbook/guide-to-buying-a-bicycle/
[S02]: https://www.rei.com/learn/expert-advice/hybrid-bikes--how-to-choose.html
[S03]: https://electra.trekbikes.com/kids_buyers_guide/
[S04]: https://giant.vn/
[S05]: https://www.specialized.com/us/en/shop/bikes?menuItemId=0&spid=45755
[S06]: https://meridavietnam.com/xe-dap/road-bike/
[S07]: https://xedap.vn/trinx
[S08]: https://haiduongbike.vn/xe-dap-trinx
[S09]: https://www.schwalbe.com/en/technology-faq/tire-sizes/
[S10]: https://www.parktool.com/en-us/blog/repair-help/tire-wheel-and-inner-tube-fit-standards
[S11]: https://www.schwalbe.com/en/technology-faq/hookless/
[S12]: https://productinfo.shimano.com/en/compatibility
[S13]: https://www.rei.com/learn/expert-advice/best-bike-helmets.html
[S14]: https://static.giant-bicycles.com/Images/PageBuilder/PageElements/20240213_Gloves_jp_1716456466.pdf#page=1
[S15]: https://www.kryptonitelock.com/content/dam/kryt-us/en/Inserts/U-locks/INS_ULock_ATPO.pdf#page=1
[S16]: https://support.sram.com/hc/en-us/articles/6129210475035-What-is-the-difference-between-XD-and-XDR-driver-bodies
[S17]: https://www.parktool.com/en-us/blog/repair-help/pedal-installation-and-removal
[S18]: https://www.parktool.com/en-us/blog/repair-help/disc-brake-rotor-removal-installation
[B01]: https://giant.vn/shop/xe-dap-dua-dia-hinh-mtb-giant-talon-29-4-phanh-dia-banh-29-inches-2025/
[B02]: https://giant.vn/shop/xe-dap-dia-hinh-mtb-giant-atx-830-phanh-dia-banh-27-5-inches-2025/
[B03]: https://www.trinx.com/index.php?ac=article&at=read&did=1806
[B04]: https://trekvietnam.vn/products/domane-al-2-gen-4
[B05]: https://giant.vn/shop/xe-dap-dua-duong-truong-road-giant-tcr-advanced-pro-2-phanh-dia-banh-700c-2026/
[B06]: https://www.giant-bicycles.com/us/revolt-2
[B07]: https://www.trekbikes.com/us/en_US/bikes/bikepacking-touring-bikes/checkpoint/checkpoint-alr/f/F224-2/
[B07V]: https://trekvietnam.vn/products/checkpoint-alr-5-gen-3-2026
[B08]: https://surlybikes.com/products/disc-trucker-26-hi-viz-black
[B09]: https://giant.vn/shop/xe-dap-duong-pho-touring-giant-escape-3-disc-phanh-dia-banh-700c-2025/
[B10]: https://giant.vn/shop/xe-dap-duong-pho-touring-liv-alight-2-disc-phanh-dia-banh-700c-2025/
[B11]: https://www.merida.dk/gravelcykel/silex-200-crayon-teal/2025?pdf=#page=2
[B12]: https://www.ternbicycles.com/us/bikes/475/link-d8
[B13]: https://harobikes.com/products/downtown-20-2025
[B14]: https://static.giant-bicycles.com/pdf/giant-arx-20-es-es-3825.pdf#page=1
[B15]: https://www.specialized.com/us/en/riprock-20/p/4222029
[A01]: https://giant.vn/shop/non-bao-hiem-xe-dap-giant-rev-comp-mips-helmet-road/
[A01E]: https://static.giant-bicycles.com/Manuals/RF_060_02DoCGiantRevCompMIPS_1703668792_1710236246.pdf#page=1
[A02]: https://giant.vn/shop/non-bao-hiem-xe-dap-tre-em-5-10-tuoi-49-57cm-giant-relay-mips-youth-helmet/
[A03]: https://giant.vn/shop/den-truoc-xe-dap-giant-recon-hl-350-head-light/
[A04]: https://www.giant-bicycles.com/gb/recon-tl-200-rear-light-2020
[A05]: https://www.cateye.com/intl/products/headlights/HL-EL084RC_TL-LD800/
[A06]: https://giant.vn/shop/day-khoa-xe-dap-giant-gumi/
[A06J]: https://www.giant-bicycles.com/jp/surelock-gumi-cable-lock-70cm
[A07]: https://www.kryptonitelock.com/en/products/product-information/current-key/002031.html
[A08]: https://www.kryptonitelock.com/en/products/product-information/current-key/001591.html
[A09]: https://giant.vn/shop/binh-nuoc-xe-dap-giant-doublespring-600cc-2019-pro-team-water-bottle/
[A10]: https://www.giant-bicycles.com/gb/doublespring-waterbottle-750cc-2019?partnumber=480000353
[A10V]: https://giant.vn/shop/binh-nuoc-xe-dap-750cc-giant-doublespring-water-bottle/
[A11]: https://www.camelbak.com/shop/water-bottles/bike/podium-chill-24oz-bike-bottle/CB-1873408071.html
[A12]: https://www.topeak.com/global/en/product/248-MINI-MORPH
[A13]: https://www.topeak.com/global/en/product/1079-JOEBLOW-SPORT-III
[A14]: https://giant.vn/shop/gang-tay-liv-signature-road-glove-short/
[A15]: https://giant.vn/shop/gang-tay-the-thao-ho-ngon-giant-short-finger-gloves-podium-gel-gloves/
[W01]: https://giant.vn/chinh-sach-bao-hanh-cua-giant/
[W02]: https://trekvietnam.vn/blogs/news/chinh-sach-bao-hanh
[W03]: https://www.specialized.com/my/en/warranty
[W04]: https://meridavietnam.com/chinh-sach-bao-hanh-merida/
[W05]: https://xedap365.vn/chinh-sach-doi-tra-va-bao-hanh.html
[W06]: https://datafiles.chinhphu.vn/cpp/files/vbpq/2023/7/luat19_2023.pdf#page=22
[S19]: https://bike.shimano.com/en-SG/products/components/pdp.P-CS-LG400-9.html
[S20]: https://www.rei.com/learn/expert-advice/bike-frame-materials.html
[S21]: https://www.sheldonbrown.com/numbers.html
[S22]: https://bike.shimano.com/en-UK/technologies/details/pedal-lineup-chart.html
[PB03]: https://hscycling.com/product/trinx-m136-elite-alloy-27-5-mountain-bike/
[PB12]: https://store.ternbicycles.com/products/link-d8
[PA05]: https://www.cyclesolutions.co.uk/accessories/lights/cateye-ampp-400-viz-150-bike-light-set__85637
[PA07]: https://bobs-bicycles.com/shop/accessories/locks-security/u-locks/new-u-kryptolok-standard-u-lock/
[PA08]: https://www.thehubwestlake.com/product/kryptonite-keeper-785-integrated-chain-165572-1.htm
[PA11]: https://camelbak.com.vn/products/binh-giu-lanh-2-lop-camelbak-podium-chill-710ml
[PA12]: https://www.universalcycles.com/shopping/product_details.php?category=134&id=118204
[PA13]: https://www.modernbike.com/590552
[FX]: https://www.vietcombank.com.vn/To-chuc/Doanh-Nghiep/KHTC---Ty-gia
