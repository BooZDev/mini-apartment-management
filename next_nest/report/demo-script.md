# Kịch bản Video Demo Hệ thống Quản lý Chung cư Mini ASHES

> **Môi trường quay:** Bản triển khai thực tế tại `https://ashes.eladevz.site` (đã có sẵn dữ liệu demo chuẩn hóa).  
> **Mục tiêu:** Trình diễn **đầy đủ 100% chức năng** của hệ thống (US-01 → US-34, Phiếu thay công tơ, Phiếu hoàn tiền) theo mạch vòng đời nghiệp vụ thực tế, kết hợp các điểm nhấn bảo mật và quy tắc nghiệp vụ cốt lõi.  
> **Thời lượng:** Không giới hạn (nên quay liền mạch theo từng phân đoạn, cắt ghép gọn ở các đoạn chờ chuyển trang).

---

## 0. Chuẩn bị trước khi bấm quay

### Thiết lập 2 cửa sổ trình duyệt
1. **Cửa sổ 1 (Trình duyệt thường):** Dùng cho các vai trò nhân viên (`quantri01`, `chunha01`, `quanly01`, `ketoan01`, `chuquanly01`). Đăng nhập/đăng xuất qua `/login` khi chuyển vai trò.
2. **Cửa sổ 2 (Trình duyệt Ẩn danh / Incognito):** Đăng nhập sẵn hoặc đăng nhập ở Phần 5 bằng tài khoản **Người thuê** (`nguoithue_p101`, `nguoithue_p301`, `nguoithue_p302`) để đối chiếu **thông báo real-time** và **phân quyền dữ liệu** ngay lập tức với Cửa sổ 1.

### Bảng tài khoản sử dụng trong kịch bản *(Mật khẩu chung: `Abc@12345`)*
| Tài khoản | Vai trò | Mục đích trong video |
|---|---|---|
| `quantri01` | Quản trị hệ thống (**QT**) | Tạo tài khoản nhân viên, gán nhiều vai trò, khóa/mở khóa, test đăng nhập tài khoản bị khóa (`ketoan_cu`) |
| `chunha01` | Chủ nhà (**CN**) | Thiết lập bảng giá, duyệt phiếu thay công tơ, duyệt điều chỉnh/hủy, xem 4 báo cáo & nhật ký |
| `quanly01` | Quản lý (**QL**) | Phòng, hợp đồng, người ở, tạm trú, xuất Excel, chỉ số điện nước, khoản phát sinh, phát hành hóa đơn, duyệt yêu cầu, thanh lý |
| `ketoan01` | Kế toán (**KT**) | Lên lịch kỳ thu, thu tiền, in biên lai, phiếu điều chỉnh, yêu cầu hủy thanh toán, phiếu hoàn tiền, khoản chi, công nợ |
| `chuquanly01` | Chủ nhà + Quản lý (**CN + QL**) | Minh họa tài khoản đa vai trò (BR-02) và quy tắc **chặn tự duyệt D-16** (hoặc dùng bất kỳ tài khoản nào tự duyệt phiếu mình tạo) |
| `nguoithue_p101` | Người thuê (**NT**) | Xem hóa đơn, biên lai, hợp đồng, gửi yêu cầu thêm người ở & sửa chữa, nhận chuông thông báo |
| `nguoithue_p301` | Người thuê đã thanh lý | Minh họa tài khoản **chỉ đọc trong 30 ngày** sau thanh lý (BR-04) |

*(Mẹo quay: Chuẩn bị sẵn 1 phòng trống như `P104` hoặc `P203` để lập hợp đồng mới, và 1 phòng đang ở như `P202` để demo gia hạn/thanh lý nếu muốn thao tác thật mà không làm hỏng dữ liệu `P101`.)*

---

## Tổng quan mạch kịch bản (8 Phân đoạn)

| Phần | Chủ đề | User Story bao phủ | Vai trò chính |
|---|---|---|---|
| **Phần 1** | Giới thiệu, Đăng nhập & Quản trị hệ thống | US-01, US-02, US-03, US-04, US-05 | Khách → QT |
| **Phần 2** | Thiết lập bảng giá & Lịch thu tòa nhà | US-13, US-15 (cài đặt lịch) | CN → KT |
| **Phần 3** | Vận hành Phòng, Hợp đồng & Quản lý Người ở | US-06, US-07, US-08, US-11, US-12, US-21 | QL → KT → CN |
| **Phần 4** | Chỉ số điện nước, Thay công tơ & Lập hóa đơn tháng | US-14, MTR-03..06, US-16, US-15 | QL → CN → KT |
| **Phần 5** | Thu phí, Biên lai, Điều chỉnh, Hủy thanh toán & Hoàn tiền | US-18, US-19, US-17, US-20, REF-01..03 | KT → QL/CN |
| **Phần 6** | Cổng Người thuê, Duyệt yêu cầu & Thông báo | US-29, US-30, US-10, US-31, US-32, US-34 | NT ↔ QL |
| **Phần 7** | Gia hạn, Thanh lý hợp đồng & Chế độ chỉ đọc | US-09, US-05 (đặt lại MK) | QL → NT (`p301`) |
| **Phần 8** | Tìm kiếm không dấu, Báo cáo tài chính & Nhật ký | US-27, US-22, US-23, US-24, US-25, US-26, US-28, US-33 | KT → QL → CN |

---

## Chi tiết từng phân đoạn quay

### PHẦN 1: Mở đầu, Đăng nhập & Quản trị Tài khoản (US-01 → US-05)

| Cảnh | US | Vai trò / Tài khoản | Thao tác từng bước trên màn hình | Lời thoại gợi ý & Điểm nhấn |
|---|---|---|---|---|
| **1.1** | Mở đầu & **US-01** | Chưa đăng nhập (`Cửa sổ 1`) | 1. Mở `https://ashes.eladevz.site` (tự chuyển về `/login`).<br>2. Thử nhập `ketoan_cu` / `Abc@12345` → bấm **Đăng nhập** (hiện thông báo tài khoản đã bị khóa).<br>3. Thử nhập sai mật khẩu cho `quantri01` (hiện thông báo chung *"Tài khoản hoặc mật khẩu không chính xác"* — BR-05).<br>4. Đăng nhập đúng `quantri01` / `Abc@12345`.<br>5. Bấm nút **Đổi giao diện Sáng / Tối** trên thanh đầu trang. | *"Chào mừng thầy/cô và các bạn đến với phần demo hệ thống quản lý chung cư mini **ASHES**. Trước tiên ở màn hình đăng nhập, hệ thống bảo vệ tài khoản bị khóa và trả thông báo lỗi thống nhất để tránh dò tên đăng nhập. Sau khi đăng nhập bằng tài khoản Quản trị hệ thống, giao diện tự động hiển thị đúng các menu được phân quyền và hỗ trợ chế độ Sáng/Tối."* |
| **1.2** | **US-04** | **QT** (`quantri01`) | 1. Vào **Tài khoản & Hệ thống → Quản lý tài khoản** (`/users`).<br>2. Chỉ vào danh sách tài khoản, bộ lọc vai trò/trạng thái.<br>3. Bấm **Tạo tài khoản**: nhập tên đăng nhập `nhanvien_demo`, họ tên `Trần Minh Demo`, chọn **2 vai trò cùng lúc** (VD: Quản lý + Kế toán) → bấm Lưu.<br>4. Hộp thoại hiện **mật khẩu tạm ngẫu nhiên 1 lần** → bấm **Sao chép** rồi đóng.<br>5. Chọn 1 tài khoản thử (hoặc `nhanvien_demo` vừa tạo) → bấm **Khóa**, nhập lý do → kiểm tra trạng thái chuyển *Đã khóa*, sau đó bấm **Mở khóa**. | *"Quản trị hệ thống quản lý toàn bộ tài khoản nhân viên. Điểm đặc biệt là một nhân viên có thể kiêm nhiều vai trò theo quy tắc BR-02. Khi tạo mới, hệ thống sinh mật khẩu tạm dùng 1 lần và bắt buộc người dùng đổi ở lần đăng nhập đầu tiên."* |
| **1.3** | **US-02, US-03** | **QT** (`quantri01`) *(hoặc đăng nhập `nhanvien_demo` để demo đổi MK lần đầu)* | 1. Mở **Thông tin tài khoản** (`/account`): cập nhật SĐT và email cá nhân → bấm **Lưu**.<br>2. Mở **Đổi mật khẩu** (`/change-password`): giới thiệu màn hình đổi mật khẩu an toàn.<br>3. *(Tùy chọn nhanh)* Đăng nhập thử bằng `nhanvien_demo` + mật khẩu tạm trên Cửa sổ 2 để thấy hệ thống tự chuyển hướng bắt buộc đổi mật khẩu trước khi dùng bất kỳ tính năng nào, đổi xong rồi đóng tab. | *"Mọi người dùng đều có thể tự cập nhật thông tin liên lạc và đổi mật khẩu. Riêng tài khoản mới cấp mật khẩu tạm hoặc vừa được đặt lại mật khẩu sẽ bị chặn ở màn hình đổi mật khẩu lần đầu cho tới khi hoàn tất."* |

---

### PHẦN 2: Thiết lập Bảng giá & Lịch thu (US-13, US-15)

| Cảnh | US | Vai trò / Tài khoản | Thao tác từng bước trên màn hình | Lời thoại gợi ý & Điểm nhấn |
|---|---|---|---|---|
| **2.1** | **US-13** | **CN** (`chunha01`) | 1. Đăng xuất `quantri01`, đăng nhập `chunha01` (`Abc@12345`).<br>2. Vào **Quản lý vận hành → Bảng giá khoản thu** (`/charge-types`).<br>3. Xem danh sách khoản thu đang áp dụng: Tiền phòng (hệ thống), Điện (theo công tơ), Nước (theo công tơ), Vệ sinh (theo người), Internet (tùy chọn theo phòng), Gửi xe (theo xe).<br>4. Bấm vào khoản **Điện** hoặc **Nước** để xem **Lịch sử đơn giá theo ngày hiệu lực** (thấy mức giá cũ đã dùng bị khóa xóa, mức giá tương lai chưa dùng có thể xóa).<br>5. Bấm **Thêm khoản thu** (VD: *Phí thang máy*, tính *Theo phòng*, tùy chọn, đơn giá `50.000 đ`) → Lưu; hoặc thêm một mức giá mới có ngày hiệu lực tháng sau cho 1 khoản thu. | *"Chủ nhà là người duy nhất thiết lập bảng giá và lịch sử đơn giá theo ngày hiệu lực. Đơn giá đã được dùng trong hóa đơn sẽ được giữ nguyên lịch sử và khóa xóa, đảm bảo minh bạch khi tra cứu lại hóa đơn các tháng trước."* |
| **2.2** | **US-15** (cài đặt) | **KT** (`ketoan01`) | 1. Đăng xuất, đăng nhập `ketoan01`.<br>2. Vào **Hóa đơn & Thu phí → Kỳ thu & Lập hóa đơn** (`/billing-periods`).<br>3. Bấm **Thiết lập lịch thu mặc định** (ngày thu hằng tháng, số ngày hạn thanh toán) → xem cấu hình hiện tại. | *"Kế toán là người thiết lập lịch thu mặc định và lên lịch cho từng kỳ hóa đơn hằng tháng."* |

---

### PHẦN 3: Phòng, Hợp đồng, Chu kỳ đóng tiền & Quản lý Người ở (US-06, US-07, US-08, US-11, US-12, US-21)

| Cảnh | US | Vai trò / Tài khoản | Thao tác từng bước trên màn hình | Lời thoại gợi ý & Điểm nhấn |
|---|---|---|---|---|
| **3.1** | **US-06** | **QL** (`quanly01`) | 1. Đăng xuất `ketoan01`, đăng nhập `quanly01`.<br>2. Vào **Quản lý vận hành → Căn hộ & Phòng trọ** (`/rooms`).<br>3. Lọc theo trạng thái (*Đang thuê*, *Trống*, *Bảo trì*), mở chi tiết 1 phòng.<br>4. Bấm **Thêm phòng**: tạo phòng mới `P304` (Tầng 3, 25m², giá `3.200.000 đ`) → Lưu.<br>5. Thử bật/tắt **Bảo trì** cho phòng trống `P304`, sau đó tắt bảo trì về trạng thái *Trống*. | *"Chuyển sang vai trò Quản lý vận hành. Tại danh sách phòng, Quản lý nắm ngay trạng thái trống, đang thuê hay bảo trì — trạng thái đang thuê được suy ra tự động từ hợp đồng hiệu lực."* |
| **3.2** | **US-07 & US-21** | **QL** (`quanly01`) | 1. Vào **Hợp đồng thuê** (`/contracts`) → bấm **Lập hợp đồng** (hoặc từ phòng trống `P304` chọn lập hợp đồng).<br>2. Nhập số hợp đồng `HDG-P304-2026`, ngày ký, ngày bắt đầu (hôm nay), thời hạn 1 năm, tiền thuê `3.200.000 đ`, tiền cọc `3.200.000 đ`.<br>3. Chọn **Chu kỳ thu tiền phòng: `3 tháng`** (nhấn mạnh **US-21** — đóng trước nhiều kỳ theo chu kỳ).<br>4. Nhập chỉ số bàn giao điện/nước, chọn dịch vụ đăng ký (Internet, Gửi xe).<br>5. Nhập thông tin **Người đứng tên hợp đồng** + **1 người ở cùng** → Lưu.<br>6. Hộp thoại hiện **tài khoản người thuê vừa được cấp tự động** và **hóa đơn tiền phòng kỳ đầu (chu kỳ 3 tháng)** → bấm xem chi tiết hóa đơn kỳ thuê đó. | *"Khi ký hợp đồng giấy xong, Quản lý nhập lên hệ thống. Điểm nổi bật là tính năng thu tiền phòng theo chu kỳ (từ 1 đến 12 tháng): khi chọn chu kỳ 3 tháng, hệ thống tự động lập ngay hóa đơn tiền phòng cho 3 tháng đầu và cấp tài khoản đăng nhập cho người đứng tên."* |
| **3.3** | **US-08, US-11, US-12** | **QL** (`quanly01`) → đối chiếu **KT** (`ketoan01`) & **CN** (`chunha01`) | 1. Vào **Người ở** (`/occupants`), chọn phòng **`P101`**.<br>2. Chỉ vào bảng danh sách: CCCD được che (`••••`), bấm **Xem hồ sơ** của 1 người để xem đủ 10 trường & CCCD *(nhấn mạnh: lượt xem này tự động ghi nhật ký E20)*.<br>3. Bấm **Thêm người ở**: nhập đủ 4 trường bắt buộc (họ tên, ngày sinh, quê quán, CCCD 12 số) + thông tin tùy chọn → Lưu.<br>4. Bấm **Sửa** để cập nhật **Tình trạng tạm trú** từ *Chưa khai báo* sang *Đã khai báo* (**US-11**).<br>5. Bật công tắc **Hiển thị cả người đã rời đi** (thấy lịch sử người cũ ở `P102`/`P101`), và thử **Ghi nhận rời đi** cho người ở cùng vừa thêm *(cũng có thể bấm thử trên chủ hợp đồng để thấy hệ thống chặn và yêu cầu thanh lý hợp đồng)*.<br>6. Bấm **Xuất Excel** (**US-12**) → tải file `.xlsx` danh sách khai báo tạm trú về máy.<br>7. **Điểm nhấn bảo mật (AC-08-05):** Chuyển nhanh sang `ketoan01` vào `/occupants` (chỉ thấy tên + mã phòng, ẩn hoàn toàn CCCD/SĐT/ngày sinh), rồi `chunha01` (chỉ thấy số liệu tổng hợp). | *"Ở phân hệ Quản lý người ở, hệ thống áp dụng phân quyền bảo mật dữ liệu cá nhân cực kỳ chặt chẽ: chỉ Quản lý mới xem được CCCD chi tiết và xuất Excel khai báo tạm trú — mọi lần xem hay xuất đều ghi nhật ký. Kế toán chỉ thấy họ tên và mã phòng để tính phí, còn Chủ nhà chỉ xem được số lượng tổng hợp."* |

---

### PHẦN 4: Chỉ số điện nước, Thay công tơ & Lập hóa đơn tháng (US-14, MTR-03..06, US-16, US-15)

| Cảnh | US | Vai trò / Tài khoản | Thao tác từng bước trên màn hình | Lời thoại gợi ý & Điểm nhấn |
|---|---|---|---|---|
| **4.1** | **US-14** | **QL** (`quanly01`) | 1. Đăng nhập lại `quanly01` → vào **Dịch vụ & Điện nước** (`/utilities`).<br>2. Chọn kỳ tháng hiện tại.<br>3. Chỉ vào phòng đã phát hành hóa đơn (VD `P101`) bị **khóa không cho sửa chỉ số** (nếu muốn sửa phải dùng phiếu điều chỉnh).<br>4. Chọn phòng **`P202`** (trong dữ liệu demo đang thiếu chỉ số nước) → nhập chỉ số nước mới hợp lệ (hệ thống tự điền chỉ số cũ và tính sản lượng tiêu thụ) → bấm **Lưu**. | *"Ở màn hình ghi chỉ số điện nước, chỉ số cũ được tự động kế thừa từ kỳ trước (hoặc từ chỉ số bàn giao nếu là kỳ đầu). Đặc biệt, những phòng đã phát hành hóa đơn sẽ tự động khóa chỉ số để đảm bảo tính bất biến."* |
| **4.2** | **MTR-03..06** | **QL** (`quanly01`) → **CN** (`chunha01`) | 1. Vào **Phiếu thay công tơ** (`/meter-replacements`).<br>2. Bấm **Lập phiếu thay công tơ** cho 1 phòng chưa phát hành kỳ này (VD `P102` hoặc `P304`), chọn loại công tơ (Điện), nhập chỉ số chốt công tơ cũ và chỉ số đầu công tơ mới → Lưu (*Chờ duyệt*).<br>3. Đăng nhập `chunha01` → vào `/meter-replacements` → bấm **Duyệt** phiếu thay công tơ. | *"Khi tòa nhà thay công tơ mới hoặc công tơ quay vòng, Quản lý lập phiếu chốt chỉ số cũ và chỉ số ban đầu công tơ mới để Chủ nhà phê duyệt; hóa đơn sau đó sẽ tự động tách tính sản lượng đúng theo từng đoạn công tơ."* |
| **4.3** | **US-16** | **QL** (`quanly01`) | 1. Đăng nhập `quanly01` → vào **Hóa đơn & Thu phí → Khoản phát sinh** (`/billing/extra-charges`).<br>2. Chọn kỳ hiện tại, chọn phòng **`P102`** (chưa phát hành) → xem khung **Xem trước hóa đơn** bên phải.<br>3. Nhập nội dung `Sửa khóa ban công`, số tiền `120000` → bấm **Lưu khoản phát sinh** → chỉ vào bảng xem trước thấy dòng *Phát sinh* đã tự cộng vào tổng dự kiến.<br>4. Chọn thử phòng `P101` (đã phát hành) để cho thấy cảnh báo chặn thêm phát sinh trực tiếp. | *"Trước khi phát hành hóa đơn kỳ, Quản lý có thể thêm các khoản phát sinh ngoài bảng giá như sửa chữa, vệ sinh riêng — hệ thống cộng ngay vào bản xem trước của phòng đó. Với phòng đã phát hành hóa đơn, hệ thống chặn thêm trực tiếp mà chuyển sang luồng Phiếu điều chỉnh."* |
| **4.4** | **US-15** | **KT** (`ketoan01`) → **QL** (`quanly01`) | 1. *(Tùy chọn)* Với `ketoan01`, vào **Kỳ thu & Lập hóa đơn** (`/billing-periods`), cho thấy nút **Lên lịch kỳ thu** cho tháng tiếp theo.<br>2. Với `quanly01`, bấm vào **Xem trước & Phát hành** của kỳ hiện tại (`/billing-periods/[periodId]/preview`).<br>3. Chỉ vào bảng tổng hợp phòng *Sẵn sàng*, *Thiếu dữ liệu* (nếu có), *Đã phát hành*.<br>4. Tích chọn phòng `P102` (hoặc tất cả phòng *Sẵn sàng*) → bấm **Phát hành hóa đơn** → xác nhận.<br>5. Vào **Hóa đơn** (`/invoices`) → mở chi tiết 1 hóa đơn vừa phát hành để thấy đầy đủ từng dòng tiền điện, nước, dịch vụ, phát sinh và **làm tròn đến 1.000 đ** (BR-22). | *"Kế toán lên lịch kỳ thu, còn Quản lý xem trước bảng tính tự động cho toàn tòa nhà rồi phát hành hàng loạt chỉ bằng một lần bấm. Tổng hóa đơn tự động làm tròn đến hàng nghìn đồng và chụp cố định toàn bộ đơn giá, số người ở tại thời điểm phát hành."* |

---

### PHẦN 5: Thu phí, Biên lai, Điều chỉnh, Hủy thanh toán & Hoàn tiền (US-18, US-19, US-17, US-20, REF)

| Cảnh | US | Vai trò / Tài khoản | Thao tác từng bước trên màn hình | Lời thoại gợi ý & Điểm nhấn |
|---|---|---|---|---|
| **5.1** | **US-18 & US-19** | **KT** (`ketoan01`) | 1. Đăng nhập `ketoan01` → vào **Hóa đơn & Thu phí → Thanh toán** (`/payments`).<br>2. Bấm **Ghi nhận thanh toán**: chọn hóa đơn còn nợ của `P101`, chọn người nộp từ danh sách người ở (hoặc *Khác*), nhập **thanh toán một phần** (VD `1.000.000 đ`), chọn hình thức *Chuyển khoản* + mã tham chiếu → Lưu.<br>3. Chỉ vào hóa đơn chuyển trạng thái *Thanh toán một phần* (BR-27).<br>4. Mở **Xem biên lai** vừa tạo (**US-19**) → thấy số biên lai tự sinh, lũy kế đã trả, số còn lại → bấm **In biên lai** (mở preview in). | *"Kế toán ghi nhận thanh toán linh hoạt một phần hoặc toàn bộ, bằng tiền mặt hay chuyển khoản. Hệ thống tự động sinh số biên lai, tính số dư còn nợ theo thời gian thực và hỗ trợ in chứng từ ngay tại chỗ."* |
| **5.2** | **US-17** | **KT** (`ketoan01`) → **QL/CN** (`quanly01` / `chuquanly01`) | 1. Vẫn với `ketoan01`, vào **Phiếu điều chỉnh** (`/adjustments`).<br>2. Bấm **Lập phiếu điều chỉnh**: chọn 1 hóa đơn đã **Thanh toán đủ (`PAID`)**, nhập số tiền âm `-100000` (giảm trừ), nhập lý do → Lưu (*Chờ duyệt*, công nợ chưa đổi).<br>3. *(Điểm nhấn D-16)* Nếu có phiếu do `chuquanly01` tự lập, cho thấy nút **Duyệt** bị vô hiệu hóa không cho tự duyệt.<br>4. Đổi sang `quanly01` (hoặc `chunha01`) vào `/adjustments` → thấy sẵn phiếu chờ duyệt của `P102` và phiếu vừa lập → bấm **Duyệt** 1 phiếu (thấy hóa đơn `PAID` tự chuyển sang trạng thái **Trả thừa / `OVERPAID`**) và bấm **Từ chối** 1 phiếu khác kèm lý do. | *"Khi hóa đơn đã phát hành bị sai sót, hệ thống tuyệt đối không cho sửa xóa mà phải lập Phiếu điều chỉnh để Quản lý hoặc Chủ nhà duyệt — và người lập không được phép tự duyệt phiếu của mình. Đặc biệt, nếu phiếu giảm làm số phải trả nhỏ hơn số đã nộp, hóa đơn tự động chuyển trạng thái Trả thừa để hoàn tiền minh bạch."* |
| **5.3** | **REF-01..03** *(BR-39)* | **KT** (`ketoan01`) | 1. Đăng nhập lại `ketoan01` → vào **Phiếu hoàn tiền** (`/refunds`).<br>2. Bấm **Lập phiếu hoàn tiền** cho hóa đơn đang ở trạng thái *Trả thừa (`OVERPAID`)* vừa duyệt ở bước 5.2.<br>3. Chọn hình thức hoàn (*Tiền mặt / Chuyển khoản* hoặc *Cấn trừ sang hóa đơn nợ khác*) → Lưu.<br>4. Xem danh sách và chi tiết phiếu hoàn tiền (hóa đơn chuyển về `PAID`). | *"Với hóa đơn trả thừa sau điều chỉnh, Kế toán lập Phiếu hoàn tiền trả lại người thuê hoặc cấn trừ trực tiếp vào hóa đơn còn nợ khác cùng hợp đồng."* |
| **5.4** | **US-20** | **KT** (`ketoan01`) → **QL/CN** (`quanly01`) | 1. Vào **Thanh toán** (`/payments`).<br>2. Chọn 1 giao dịch thanh toán hợp lệ → bấm **Yêu cầu hủy**, nhập lý do → Lưu (trạng thái thanh toán chuyển *Chờ duyệt hủy*, số tiền hóa đơn vẫn chưa bị trừ).<br>3. Đổi sang `quanly01` vào mục yêu cầu hủy trong `/payments`: bấm **Duyệt hủy** cho yêu cầu chờ duyệt của `P201` (thấy thanh toán chuyển *Đã hủy*, không bị xóa khỏi lịch sử, công nợ hóa đơn tự cộng lại phần vừa hủy) và demo **Từ chối** 1 yêu cầu (thanh toán quay về *Hợp lệ*). | *"Tương tự với giao dịch thanh toán ghi nhầm: Kế toán không thể xóa giao dịch mà phải gửi yêu cầu hủy có lý do để Quản lý hoặc Chủ nhà phê duyệt, giữ nguyên toàn bộ dấu vết kiểm toán."* |

---

### PHẦN 6: Cổng Người thuê, Phản ánh & Thông báo (US-29, US-30, US-10, US-31, US-32, US-34)

| Cảnh | US | Vai trò / Tài khoản | Thao tác từng bước trên màn hình | Lời thoại gợi ý & Điểm nhấn |
|---|---|---|---|---|
| **6.1** | **US-29, US-30, US-19** | **NT** (`nguoithue_p101` — *Cửa sổ 2*) | 1. Mở **Cửa sổ 2 (Ẩn danh)**, đăng nhập `nguoithue_p101` / `Abc@12345`.<br>2. Bấm biểu tượng **Chuông thông báo** trên góc phải (**US-32**) → xem danh sách thông báo hóa đơn mới / nhắc hạn, lọc *Chưa đọc*, bấm **Đánh dấu đã đọc**.<br>3. Vào **Người thuê → Hóa đơn của tôi** (`/me/invoices`): xem tổng tiền còn nợ, mở chi tiết 1 hóa đơn (**US-29**) thấy các dòng phí, phiếu điều chỉnh *đã duyệt*, lịch sử thanh toán (kể cả giao dịch đã hủy) và phiếu hoàn tiền → bấm xem **Biên lai**.<br>4. Vào **Hợp đồng thuê** (`/contracts` - **US-30**) và **Người ở** (`/occupants`) → chỉ vào việc Người thuê **chỉ xem được họ tên thành viên phòng mình**, tuyệt đối không thấy CCCD hay dữ liệu phòng khác (R-15). | *"Chuyển sang góc nhìn của Người thuê ở cửa sổ ẩn danh. Ngay khi đăng nhập, người thuê thấy ngay chuông thông báo hóa đơn mới và hạn thanh toán. Người thuê xem được chi tiết hóa đơn, biên lai và hợp đồng của riêng phòng mình, đồng thời ở mục Người ở chỉ hiển thị họ tên các thành viên cùng phòng nhằm bảo mật thông tin cá nhân."* |
| **6.2** | **US-10 & US-31** | **NT** (`nguoithue_p101`) ↔ **QL** (`quanly01`) | 1. Trên **Cửa sổ 2 (`nguoithue_p101`)**, vào **Yêu cầu của tôi** (`/me/requests`).<br>2. Gửi 1 **Yêu cầu thay đổi người ở** (Thêm người ở mới, nhập đủ thông tin) → Lưu (**US-10**).<br>3. Gửi 1 **Yêu cầu sửa chữa** (VD: *Điều hòa chảy nước*) → Lưu (**US-31**).<br>4. Chuyển sang **Cửa sổ 1 (`quanly01`)**, vào **Yêu cầu cần xử lý** (`/requests`):<br>   - Mở chi tiết yêu cầu thêm người ở → bấm **Duyệt** (hệ thống tự thêm người vào danh sách phòng `P101`).<br>   - Mở chi tiết yêu cầu sửa chữa → đổi trạng thái sang *Đang xử lý* hoặc *Hoàn thành* kèm phản hồi.<br>5. Quay lại **Cửa sổ 2 (`nguoithue_p101`)**, tải lại chuông thông báo (**US-32**) & `/me/requests` → thấy trạng thái cập nhật và thông báo kết quả *(cùng cơ chế gửi email thông báo tự động **US-34** nếu người thuê có email và bật cấu hình Resend)*. | *"Người thuê gửi yêu cầu thêm người ở hoặc báo sửa chữa ngay trên cổng cá nhân. Quản lý tiếp nhận, duyệt hoặc cập nhật tiến độ xử lý tại danh sách yêu cầu — ngay lập tức người thuê nhận được thông báo kết quả trên ứng dụng và qua email nếu có đăng ký."* |

---

### PHẦN 7: Gia hạn, Thanh lý hợp đồng & Chế độ chỉ đọc (US-09, US-05)

| Cảnh | US | Vai trò / Tài khoản | Thao tác từng bước trên màn hình | Lời thoại gợi ý & Điểm nhấn |
|---|---|---|---|---|
| **7.1** | **US-09** (Gia hạn & Thanh lý) | **QL** (`quanly01`) | 1. Trên **Cửa sổ 1 (`quanly01`)**, vào **Hợp đồng thuê** (`/contracts`).<br>2. Mở hợp đồng phòng `P304` (hoặc `P202`) → bấm **Gia hạn hợp đồng**: nhập số phụ lục, ngày kết thúc mới, giữ nguyên hoặc đổi giá thuê/chu kỳ mới từ ngày gia hạn → Lưu và chỉ vào lịch sử phụ lục.<br>3. Mở hợp đồng phòng `P304` (vừa tạo ở phần 3) → bấm **Kết thúc / Thanh lý hợp đồng**: nhập ngày thanh lý, chỉ số điện nước trả phòng, khoản phát sinh hư hỏng (nếu có), bật **Cấn trừ tiền cọc** → bấm **Xem trước thanh lý** để đối chiếu hóa đơn thanh lý & số tiền cọc hoàn lại/còn thiếu → bấm **Xác nhận thanh lý**.<br>4. Kiểm tra phòng `P304` tự động chuyển về trạng thái **Trống**. | *"Khi hợp đồng sắp hết hạn, Quản lý có thể lập phụ lục gia hạn ngay trên hợp đồng cũ mà vẫn giữ nguyên tài khoản người thuê. Còn khi khách trả phòng, chức năng thanh lý giúp chốt chỉ số điện nước ngày trả, tính tiền phòng theo ngày lẻ, cấn trừ tiền cọc và tự động giải phóng phòng về trạng thái trống."* |
| **7.2** | **BR-04 & US-05** | **NT** (`nguoithue_p301`) & **QL** (`quanly01`) | 1. Trên **Cửa sổ 2 (Ẩn danh)**, đăng xuất `nguoithue_p101` và đăng nhập **`nguoithue_p301`** (`Abc@12345` — hợp đồng đã thanh lý).<br>2. Chỉ vào biểu ngữ **Chỉ đọc 30 ngày**: vẫn xem được hóa đơn thanh lý, nhưng không thể gửi yêu cầu mới.<br>3. Trên **Cửa sổ 1 (`quanly01`)**, vào **Quản lý tài khoản** (`/users`), chọn `nguoithue_p102` → bấm **Đặt lại mật khẩu** (**US-05**) để cấp mật khẩu tạm mới khi người thuê quên mật khẩu. | *"Sau khi hợp đồng thanh lý, tài khoản người thuê tự động chuyển sang chế độ chỉ đọc trong 30 ngày để tra cứu hóa đơn cũ trước khi khóa hẳn. Nếu người thuê quên mật khẩu trong quá trình sử dụng, Quản lý có thể đặt lại mật khẩu tạm trực tiếp mà không làm gián đoạn."* |

---

### PHẦN 8: Tìm kiếm thông minh, Báo cáo Tài chính, Xuất Excel & Nhật ký (US-27, US-22 → US-26, US-28, US-33)

| Cảnh | US | Vai trò / Tài khoản | Thao tác từng bước trên màn hình | Lời thoại gợi ý & Điểm nhấn |
|---|---|---|---|---|
| **8.1** | **US-27** | **QL** (`quanly01`) / **KT** (`ketoan01`) | 1. Vào **Tìm kiếm chung** (`/search`).<br>2. Gõ tên người thuê **không dấu** (VD: `nguyen van an`), rồi thử tìm theo **mã phòng** (`P101`), **SĐT** hoặc **mã hóa đơn** (`HD-`) → bấm mở nhanh kết quả. | *"Tính năng tìm kiếm chung hỗ trợ tra cứu nhanh theo mã phòng, tên người thuê kể cả khi gõ tiếng Việt không dấu, số điện thoại hoặc mã hóa đơn."* |
| **8.2** | **US-24 & US-22** | **KT** (`ketoan01`) | 1. Đăng nhập `ketoan01` → vào **Khoản chi** (`/expenses` - **US-24**): tạo nhanh 1 loại chi hoặc ghi nhận 1 khoản chi mới (VD: *Bảo trì thang máy `500.000 đ`*) → Lưu.<br>2. Vào **Báo cáo & Thống kê → Công nợ theo phòng** (`/reports/debts` - **US-22**): xem tổng công nợ, lọc *Quá hạn*, bật **Gồm hợp đồng đã kết thúc** (thấy nợ còn lại của `P301` sau thanh lý) → bấm **Xuất Excel** (**US-28**). | *"Kế toán ghi nhận các khoản chi vận hành của tòa nhà và theo dõi báo cáo công nợ theo hợp đồng — bao gồm cả hợp đồng đã thanh lý còn nợ — đồng thời xuất nhanh ra Excel."* |
| **8.3** | **US-26, US-23, US-25, US-28** | **CN** (`chunha01`) | 1. Đăng xuất `ketoan01`, đăng nhập `chunha01`.<br>2. Vào **Báo cáo lấp đầy** (`/reports/occupancy` - **US-26**): xem tỷ lệ lấp đầy, danh sách phòng trống, hợp đồng sắp hết hạn (có thể điều chỉnh số ngày lọc) → bấm **Xuất Excel**.<br>3. Vào **Doanh thu theo tháng** (`/reports/revenue` - **US-23**): xem biểu đồ doanh thu thực thu theo tháng (không tính các thanh toán đã hủy) → bấm **Xuất Excel**.<br>4. Vào **Thu, chi và lợi nhuận** (`/reports/profit` - **US-25**): xem bảng tổng hợp Thu – Chi – Lợi nhuận nhiều tháng, bấm xem chi tiết khoản chi của 1 tháng → bấm **Xuất Excel**. | *"Cuối cùng, trên phân hệ Chủ nhà, hệ thống cung cấp bộ 4 báo cáo trực quan: Tỷ lệ lấp đầy & hợp đồng sắp hết hạn, Doanh thu thực thu theo tháng, Công nợ và Báo cáo Thu – Chi – Lợi nhuận, tất cả đều hỗ trợ xuất file Excel để lưu trữ và đối soát."* |
| **8.4** | **US-33** & Kết thúc | **CN** (`chunha01`) | 1. Vào **Tài khoản & Hệ thống → Nhật ký hoạt động** (`/audit-logs`).<br>2. Lọc theo loại đối tượng (`OCCUPANT`, `INVOICE_ADJUSTMENT`, `PAYMENT`...) để chỉ lại toàn bộ dấu vết các thao tác vừa quay trong video (xem CCCD, xuất Excel, thêm phát sinh, duyệt điều chỉnh, duyệt hủy thanh toán, thanh lý hợp đồng) — mọi nhật ký chỉ đọc, không thể sửa xóa.<br>3. Kết thúc lời chào. | *"Toàn bộ các thay đổi liên quan đến tiền bạc và việc xem, xuất dữ liệu cá nhân đều được ghi lại đầy đủ trong Nhật ký hoạt động bất biến để Chủ nhà kiểm soát minh bạch. Phần trình bày demo hệ thống ASHES đến đây là kết thúc, cảm ơn thầy/cô và các bạn đã theo dõi!"* |

---

## Checklist kiểm tra nhanh trước khi bấm ghi hình
- [ ] Đã đăng nhập thử được `quantri01`, `chunha01`, `quanly01`, `ketoan01`, `nguoithue_p101`, `nguoithue_p301` trên `https://ashes.eladevz.site`.
- [ ] Xác nhận trên CSDL đang có ít nhất 1 phòng trống (`P104` / `P203`) để quay cảnh lập hợp đồng mới và 1 kỳ thu đang mở chưa phát hành hết để quay cảnh ghi chỉ số + thêm khoản phát sinh + phát hành hóa đơn.
- [ ] Chuẩn bị sẵn Cửa sổ 1 (Nhân viên) và Cửa sổ 2 (Ẩn danh — Người thuê) ở tỷ lệ zoom 100% (màn hình 1440px hoặc Full HD) để bố cục 3 vùng hiển thị chuẩn nhất.
