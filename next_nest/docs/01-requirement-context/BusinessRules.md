# Business Rules: Quy tắc nghiệp vụ

**Trạng thái**

| Trạng thái | Ý nghĩa |
|---|---|
| **Đã chốt** | Nhóm đã quyết định |
| **Mặc định tạm** | Câu trả lời tạm cho câu hỏi để sau (Q-48…Q-60) trong lúc chờ nhóm quyết định; ngày 01/12/2026 nhóm đã chốt toàn bộ, không còn quy tắc nào ở trạng thái này |

---

## 1. Quy tắc

### 1.1. Tài khoản, phân quyền

| ID | Quy tắc | Nguồn | Trạng thái |
|---|---|---|---|
| BR-01 | Mọi chức năng chỉ dùng được sau khi đăng nhập | [QĐ Q-02, Q-06] | Đã chốt |
| BR-02 | Có 5 vai trò: **Quản trị hệ thống, Chủ nhà, Quản lý, Kế toán, Người thuê**; một người có thể giữ **nhiều vai trò** | [QĐ Q-01] | Đã chốt |
| BR-03 | **Không có tự đăng ký.** Quản trị hệ thống tạo tài khoản nhân viên; Quản lý tạo tài khoản người thuê khi nhập hợp đồng lên hệ thống. Người thuê cũ ký hợp đồng mới được cấp **tài khoản mới** và hồ sơ người ở mới; tên đăng nhập gợi ý đã tồn tại thì thêm hậu tố `.2`, `.3` | [QĐ Q-06; 18/11/2026] | Đã chốt |
| BR-04 | Khi hợp đồng kết thúc, tài khoản người thuê chuyển **chỉ đọc trong 30 ngày** kể từ ngày kết thúc (đăng nhập, xem hóa đơn; không gửi yêu cầu), sau đó bị **khóa** | [QĐ Q-06; D-17] | Đã chốt |
| BR-05 | Sai tên đăng nhập **hoặc** sai mật khẩu đều trả **cùng một** thông báo "Tài khoản hoặc mật khẩu không chính xác" | Nhóm chốt, chống dò tên đăng nhập | Đã chốt |
| BR-06 | Quên mật khẩu: Quản lý đặt lại cho tài khoản người thuê; tài khoản nhân viên do Quản trị hệ thống đặt lại [23/11/2026]; đặt lại qua email (Could) chỉ khi người dùng có email | [QĐ Q-07; API-D08] | Đã chốt |
| BR-07 | Người thuê **chỉ xem** dữ liệu tài chính của phòng mình; **được gửi** yêu cầu sửa chữa, phản ánh, thay đổi người ở | [QĐ Q-02, Q-06, Q-32] | Đã chốt |
| BR-08 | Kế toán chỉ truy cập dữ liệu tài chính; chỉ thấy tên người thuê và số phòng | [QĐ Q-05] | Đã chốt |
| BR-09 | **Chỉ Quản lý** xem CCCD và thông tin cá nhân; Chủ nhà xem số liệu tổng hợp | [QĐ Q-45] | Đã chốt |

### 1.2. Phòng, người ở, hợp đồng

| ID | Quy tắc | Nguồn | Trạng thái |
|---|---|---|---|
| BR-10 | Hệ thống quản lý **một tòa**. Phòng có mã phòng, tầng, diện tích, giá niêm yết, trạng thái (**trống / đang thuê / bảo trì**) | [QĐ Q-09, Q-10] | Đã chốt |
| BR-11 | Một phòng tại một thời điểm có **tối đa một hợp đồng hiệu lực**; thời gian các hợp đồng của một phòng **không được giao nhau**. Hợp đồng có ngày bắt đầu trong tương lai thì phòng chỉ chuyển **đang thuê** từ ngày bắt đầu. Hợp đồng **hủy trước khi vào ở** (ngày kết thúc thực tế trước ngày bắt đầu) không giữ thời gian nào của phòng và hiển thị "Đã hủy" | [QĐ Q-09; 09/11/2026; 18/11/2026] | Đã chốt |
| BR-12 | Hợp đồng được **ký giấy trước**, Quản lý **nhập lên hệ thống sau**. Thông tin gồm: số hợp đồng giấy (nếu có), ngày ký, phòng, người đứng tên, ngày bắt đầu, ngày kết thúc, tiền cọc, giá thuê, chỉ số điện nước bàn giao. **Gia hạn** ghi trên chính hợp đồng đó theo phụ lục (có thể đổi giá thuê từ ngày gia hạn), giữ nguyên tài khoản người thuê; **chuyển phòng** là kết thúc hợp đồng cũ và nhập hợp đồng mới (Q-53) | [QĐ Q-01; đề xuất được chấp nhận; 09/11/2026, 10/11/2026] | Đã chốt |
| BR-13 | **Người đứng tên hợp đồng** chịu trách nhiệm thanh toán; người ở cùng được ghi trong danh sách người ở của phòng | [QĐ Q-11] | Đã chốt |
| BR-14 | Thông tin người ở: họ tên, ngày sinh, giới tính, quê quán, SĐT, CCCD, quan hệ với người đứng tên, ngày vào ở, ngày rời đi, ghi chú. **Bắt buộc**: họ tên, ngày sinh, quê quán, CCCD. CCCD không trùng với người ở khác trong cùng thời gian ở; ngày rời đi không tính là còn ở, nên chuyển phòng trong cùng một ngày vẫn hợp lệ | [QĐ Q-31; 18/11/2026] | Đã chốt |
| BR-15 | Người thuê gửi yêu cầu thay đổi người ở (thêm người, người rời đi, sửa thông tin); **Quản lý duyệt** | [QĐ Q-32] | Đã chốt |
| BR-16 | Hệ thống chỉ **ghi nhận** tình trạng khai báo tạm trú, không cấp | [QĐ Q-33] | Đã chốt |
| BR-38 | **Thanh lý khi kết thúc hợp đồng.** Quản lý ghi chỉ số điện nước trả phòng và các khoản phát sinh (hư hỏng, phạt chấm dứt trước hạn theo hợp đồng). Hệ thống lập **hóa đơn thanh lý** gồm: tiền phòng và khoản cố định cho những ngày chưa có hóa đơn tháng, tính theo số ngày; điện nước từ chỉ số gần nhất đến chỉ số trả phòng; khoản phát sinh. Tiền cọc được **cấn trừ** vào hóa đơn thanh lý rồi các hóa đơn còn nợ khác của hợp đồng; phần còn lại trả người thuê. Cọc không đủ thì phần thiếu là công nợ. Khoản cấn trừ cọc không hủy được, sửa sai bằng phiếu điều chỉnh. Trả phòng sau khi hóa đơn tháng đã phát hành thì việc hoàn tiền ngày chưa ở (nếu hợp đồng quy định) làm bằng phiếu điều chỉnh | [QĐ Q-48, 18/11/2026] | Đã chốt |

### 1.3. Khoản thu, bảng giá, hóa đơn

| ID | Quy tắc | Nguồn | Trạng thái |
|---|---|---|---|
| BR-17 | Danh mục khoản thu và cách tính: **tiền phòng** (theo hợp đồng); **điện** (chỉ số công tơ × đơn giá); **nước** (theo khối hoặc theo người; tòa này dùng **theo khối**, Q-52); **dịch vụ** (theo phòng hoặc theo người); **gửi xe** (theo xe); **phát sinh** (nhập tay). Khoản thu **bắt buộc** áp dụng cho mọi hợp đồng; khoản **tùy chọn** (ví dụ wifi, gửi xe) chỉ áp dụng khi hợp đồng có đăng ký | [QĐ Q-12, Q-40; API-D06] | Đã chốt |
| BR-18 | **Chủ nhà** thiết lập bảng giá; mỗi mức giá có **ngày bắt đầu hiệu lực** | [QĐ Q-13] | Đã chốt |
| BR-19 | Đơn giá và số người ở được **chốt theo thời điểm hiệu lực**. Hóa đơn đã phát hành **không đổi**; thay đổi chỉ áp dụng từ kỳ sau | [QĐ Q-17] | Đã chốt |
| BR-20 | **Khoản thu** là loại phí; **kỳ hóa đơn** (đợt thu) là theo **tháng**, có **hạn thanh toán**. **Kế toán lên lịch** từng kỳ: tháng thu, ngày thu, hạn thanh toán; không cố định ở đầu hay cuối tháng, tùy từng tòa | [QĐ Q-14, Q-18, Q-50] | Đã chốt |
| BR-21 | Hóa đơn lập **theo phòng**, gắn với hợp đồng hiệu lực; khoản tính theo người dùng **số người đang ở** trong phòng. Tháng đầu của hợp đồng (vào ở giữa tháng) tính tiền phòng và các khoản cố định hằng tháng **theo số ngày ở**; điện nước theo chỉ số | [QĐ Q-08, Q-49] | Đã chốt |
| BR-22 | Tính chính xác đến đồng; **tổng hóa đơn làm tròn đến 1.000 đ** | [QĐ Q-15] | Đã chốt |
| BR-23 | Mã hóa đơn do hệ thống **tự sinh** | [QĐ Q-20] | Đã chốt |
| BR-24 | Kiểm tra dữ liệu khoản thu: tên khoản thu hợp lệ; đơn giá là số hợp lệ; mỗi lỗi có thông báo riêng | [QĐ Q-20] | Đã chốt |
| BR-25 | **Không sửa, xóa** hóa đơn đã có thanh toán. Sửa sai bằng **phiếu điều chỉnh** (cộng hoặc trừ tiền) có ghi lý do, **Quản lý hoặc Chủ nhà duyệt**; người lập phiếu không được tự duyệt, được **rút lại** phiếu còn chờ duyệt (phiếu chuyển sang đã rút, không đổi số tiền nào). Phiếu giảm được làm số phải trả nhỏ hơn số đã trả, kể cả hóa đơn đã trả đủ hoặc đã cấn trừ tiền cọc; phần trả thừa xử lý theo BR-39 | [QĐ Q-19, Q-24, Q-61; D-16; 01/12/2026] | Đã chốt |
| BR-26 | Được đóng trước nhiều kỳ tiền phòng: tiền phòng thu theo **chu kỳ nhiều tháng** ghi trong hợp đồng (1 đến 12 tháng, mặc định 1). Chu kỳ từ 2 tháng thì tiền phòng **thu trước ở đầu mỗi chu kỳ** bằng hóa đơn tiền phòng riêng: chu kỳ đầu thu ngay khi vào ở, chu kỳ sau lập tự động 5 ngày trước ngày bắt đầu chu kỳ; điện nước, dịch vụ, gửi xe vẫn thu hằng tháng; chu kỳ tính theo tháng dương lịch, tháng lẻ ngày tính theo ngày; chu kỳ cuối không vượt ngày kết thúc hợp đồng. Chu kỳ **chỉ đổi khi gia hạn**; giá mới và chu kỳ mới áp dụng từ ngày sau ngày kết thúc cũ. Kết thúc trước hạn thì **tôn trọng hợp đồng**: không tự hoàn tiền phòng đã thu; hợp đồng quy định hoàn thì lập phiếu điều chỉnh giảm hóa đơn tiền phòng (BR-25), phần trả thừa cấn trừ công nợ hoặc trả lại người thuê bằng phiếu hoàn tiền (BR-39) | [QĐ Q-14, Q-56] | Đã chốt (01/12/2026) |

### 1.4. Thanh toán, công nợ

| ID | Quy tắc | Nguồn | Trạng thái |
|---|---|---|---|
| BR-27 | Được thanh toán **một phần, nhiều lần** hoặc trả hết. Trạng thái hóa đơn: **chưa thanh toán, thanh toán một phần, đã thanh toán**; **quá hạn** khi qua hạn mà chưa trả đủ | [QĐ Q-21, Q-25] | Đã chốt |
| BR-28 | Người nộp chọn từ danh sách người ở trong phòng, hoặc chọn "Khác" và nhập tên | [QĐ Q-22] | Đã chốt |
| BR-29 | Hình thức: **tiền mặt, chuyển khoản** (Kế toán xác nhận thủ công); có **biên lai** để xem, in | [QĐ Q-23] | Đã chốt |
| BR-30 | Ngày thanh toán **không được sau ngày hôm nay** | [QĐ Q-25] | Đã chốt |
| BR-31 | **Không xóa** thanh toán. Muốn hủy: Kế toán gửi yêu cầu kèm lý do, **Quản lý hoặc Chủ nhà duyệt**; người gửi không được tự duyệt, được **rút lại** yêu cầu còn chờ duyệt (thanh toán trở về hợp lệ). Thanh toán đang chờ duyệt hủy vẫn được tính vào số đã trả | [QĐ Q-24, Q-61; D-16] | Đã chốt |
| BR-32 | Công nợ hiển thị theo phòng nhưng **tính theo hợp đồng** của người đứng tên, gồm cả hợp đồng đã kết thúc; nhắc nợ bằng **thông báo trong ứng dụng** | [QĐ Q-26; API-D12] | Đã chốt |
| BR-33 | Hóa đơn đã thanh toán đủ thì không nhận thêm thanh toán | [QĐ Q-21, Q-57] | Đã chốt |
| BR-39 | **Hoàn tiền trả thừa.** Hóa đơn có số đã trả lớn hơn số phải trả (sau phiếu điều chỉnh giảm đã duyệt) chuyển trạng thái **trả thừa**. Kế toán lập **phiếu hoàn tiền**: trả lại người thuê (tiền mặt, chuyển khoản) hoặc cấn trừ vào hóa đơn còn nợ khác của cùng hợp đồng. Số hoàn không vượt số trả thừa; phiếu không sửa, không xóa; doanh thu của tháng trừ đi tiền trả lại. Phiếu lập sai thì **hủy qua yêu cầu có duyệt** như BR-31: Kế toán gửi yêu cầu kèm lý do, Quản lý hoặc Chủ nhà duyệt, người gửi không tự duyệt, rút lại được khi còn chờ duyệt; phiếu chờ duyệt hủy vẫn được tính vào số đã hoàn; hủy phiếu cấn trừ thì khoản cấn trừ ở hóa đơn kia hủy theo | [QĐ 01/12/2026; Q-62] | Đã chốt |

### 1.5. Thông báo, báo cáo, dữ liệu

| ID | Quy tắc | Nguồn | Trạng thái |
|---|---|---|---|
| BR-34 | Thông báo trong ứng dụng khi: có hóa đơn mới, hóa đơn sắp đến hạn, quá hạn, yêu cầu đã được xử lý; nhân viên được báo khi có phiếu, yêu cầu chờ mình duyệt và khi phiếu mình gửi được duyệt hoặc bị từ chối. Email: Could, chỉ gửi cho người thuê | [QĐ Q-30, Q-63] | Đã chốt |
| BR-35 | Báo cáo bắt buộc: **doanh thu theo tháng**, **công nợ**. Nên có: thu, chi, lợi nhuận, tỷ lệ lấp đầy, phòng trống, hợp đồng sắp hết hạn | [QĐ Q-35, Q-37] | Đã chốt |
| BR-36 | Mọi thay đổi về tiền, mọi lần xem hoặc xuất dữ liệu cá nhân đều được **ghi nhật ký**; Chủ nhà xem được nhật ký | [QĐ Q-24, Q-45] | Đã chốt |
| BR-37 | Dữ liệu tài chính lưu lâu dài; dữ liệu cá nhân của người đã chuyển đi giữ **1 năm** rồi ẩn đi (giữ họ tên để đọc hóa đơn cũ). Người đứng tên còn công nợ (còn nợ hoặc còn tiền trả thừa chưa hoàn) thì **hoãn** đến khi thanh toán xong. Khi ẩn, tên đăng nhập của tài khoản người thuê đổi sang dạng ẩn danh | [QĐ Q-36] | Đã chốt |

---

## 2. Quy tắc từ câu hỏi để sau (đã chốt)

| Câu hỏi | Chủ đề | Quyết định | Ảnh hưởng |
|---|---|---|---|
| Q-51 | Chỉ số công tơ sai, thay công tơ | **Chặn** chỉ số mới nhỏ hơn chỉ số cũ khi không thay công tơ; chỉ sửa được khi hóa đơn chưa phát hành. Thay công tơ hoặc công tơ quay vòng về 0: Quản lý lập **phiếu thay công tơ**, Chủ nhà duyệt; hóa đơn tách dòng theo từng công tơ, cả khi thanh lý (chốt lại 02/12/2026); Quản lý rút lại được phiếu còn chờ duyệt (Q-61, 11/12/2026) | US-14 |
| Q-54 | Loại khoản chi | Danh sách loại chi do Chủ nhà cấu hình | US-24 |
| Q-55 | Trạng thái yêu cầu sửa chữa | Mới, Đang xử lý, Hoàn thành hoặc Từ chối | US-31 |
| Q-56 | Đóng trước nhiều kỳ | Thu tiền phòng theo **chu kỳ nhiều tháng** ghi trong hợp đồng (BR-26) | US-21 |
| Q-57 | Nộp thừa | **Chặn** nộp vượt số còn nợ | US-18 |
| Q-58 | Mẫu hóa đơn, biên lai | Tối thiểu: mã, phòng, kỳ, từng khoản, tổng, đã trả, còn nợ | US-19 |
| Q-59 | Cách tính doanh thu | Theo **tiền thực thu** trong tháng, không tính thanh toán đã hủy | US-23, US-25 |
| Q-60 | Hướng làm tròn tổng hóa đơn | Làm tròn **gần nhất** đến 1.000 đ | US-15 |

---
