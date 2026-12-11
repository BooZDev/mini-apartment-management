# 03. Tác nhân, use case, luồng xử lý và trạng thái

> Mục 3 của quy trình phân tích. **v0.2, 27/10/2026**. Luồng mô tả bằng văn bản và Mermaid, không dùng pseudocode.

---

## 1. Tác nhân

| Tác nhân | Loại | Truy cập | Căn cứ |
|---|---|---|---|
| Quản trị hệ thống (QT) | Chính | Back-office | [QĐ Q-01] |
| Chủ nhà (CN) | Chính | Back-office | [QĐ Q-01] |
| Quản lý (QL) | Chính, vận hành | Back-office | [QĐ Q-01] |
| Kế toán (KT) | Chính, tài chính | Back-office | [QĐ Q-01] |
| Người thuê (NT) | Chính, bên ngoài | Cổng người thuê, chủ yếu trên điện thoại | [QĐ Q-02] |
| Tác vụ định kỳ của hệ thống | Phụ | Nội bộ | Gửi nhắc sắp hạn, báo quá hạn; ẩn dữ liệu cá nhân quá 1 năm (BR-27, BR-34, BR-37) |
| Dịch vụ gửi email | Phụ, bên ngoài | Không | Could (BR-34) |

Một người có thể giữ nhiều vai trò (BR-02). Người gửi yêu cầu không được tự duyệt; Quản lý khác hoặc Chủ nhà duyệt (D-16). Với phiếu do nhân viên gửi, người gửi rút lại được khi phiếu còn chờ duyệt (Q-61); người duyệt được báo khi có phiếu mới, người gửi được báo kết quả (Q-63).

---

## 2. Danh sách use case

| ID | Use case | Tác nhân | US | Mức |
|---|---|---|---|---|
| UC-01 | Đăng nhập, đăng xuất | Mọi vai trò | US-01 | Must |
| UC-02 | Quản lý tài khoản nhân viên, vai trò | QT | US-04 | Must |
| UC-03 | Đổi mật khẩu; cập nhật thông tin cá nhân; đặt lại mật khẩu | Mọi vai trò; QL | US-02, US-03, US-05 | Must / Should |
| UC-04 | Quản lý phòng | QL | US-06 | Must |
| UC-05 | Nhập hợp đồng đã ký giấy | QL | US-07 | Must |
| UC-06 | Gia hạn, thanh lý hợp đồng | QL | US-09 | Should |
| UC-07 | Quản lý người ở | QL | US-08, US-11, US-12 | Must |
| UC-08 | Gửi, duyệt yêu cầu thay đổi người ở | NT, QL | US-10 | Should |
| UC-09 | Thiết lập bảng giá | CN | US-13 | Must |
| UC-10 | Ghi chỉ số điện nước, thay công tơ | QL | US-14 | Must |
| UC-11 | **Lập và phát hành hóa đơn tháng** | KT (lên lịch), QL | US-15, US-16 | Must |
| UC-12 | Điều chỉnh hóa đơn (lập phiếu, duyệt) | KT, QL, CN | US-17 | Should |
| UC-13 | **Ghi nhận thanh toán** | KT | US-18, US-19, US-21 | Must |
| UC-14 | Hủy thanh toán (yêu cầu, duyệt) | KT, QL, CN | US-20 | Should |
| UC-15 | **Xem công nợ** | KT | US-22 | Must |
| UC-16 | Báo cáo: doanh thu, thu chi lợi nhuận, lấp đầy | CN, QL | US-23, US-25, US-26 | Must / Should |
| UC-17 | Ghi khoản chi | KT | US-24 | Should |
| UC-18 | Người thuê xem hóa đơn, thanh toán, hợp đồng | NT | US-29, US-30 | Must / Should |
| UC-19 | Gửi, xử lý yêu cầu sửa chữa, phản ánh | NT, QL | US-31 | Should |
| UC-20 | Nhận thông báo trong ứng dụng và qua email | NT, nhân viên | US-32, US-34 | Should / Could |
| UC-21 | Xem nhật ký | CN | US-33 | Should |
| UC-22 | Tìm kiếm, xuất dữ liệu | QL, KT, CN | US-27, US-28 | Should / Could |
| UC-23 | Hoàn tiền trả thừa (trả lại hoặc cấn trừ sang hóa đơn khác); hủy phiếu hoàn (yêu cầu, duyệt) | KT; QL, CN duyệt hủy | US-17, US-20 | Should |

```mermaid
flowchart LR
    QT([Quản trị hệ thống])
    CN([Chủ nhà])
    QL([Quản lý])
    KT([Kế toán])
    NT([Người thuê])
    subgraph HT[Phần mềm quản lý chung cư mini]
        A[UC-01..03 Tài khoản]
        P[UC-04..08 Phòng, hợp đồng, người ở]
        G[UC-09 Bảng giá]
        H[UC-10..12 Chỉ số, hóa đơn, điều chỉnh]
        T[UC-13..15 Thanh toán, hủy, công nợ]
        R[UC-16..17, 21 Báo cáo, khoản chi, nhật ký]
        C[UC-18..20 Cổng người thuê, yêu cầu, thông báo]
    end
    QT --- A
    QL --- P
    QL --- H
    CN --- G
    CN --- R
    KT --- T
    KT --- R
    NT --- C
```

---

## 3. Đặc tả các use case chính

### 3.1. UC-11: Lập và phát hành hóa đơn tháng

| Mục | Nội dung |
|---|---|
| Tác nhân | Kế toán (lên lịch kỳ thu), Quản lý (lập, phát hành) |
| Tiền điều kiện | Đã đăng nhập; có bảng giá hiệu lực; có các phòng đang thuê; đã ghi chỉ số kỳ này (UC-10) |
| Hậu điều kiện | Mỗi phòng đang thuê có **đúng một** hóa đơn trong kỳ, trạng thái chưa thanh toán; người thuê nhận được thông báo (nếu UC-20 đã có) |
| **Luồng chính** | 1. KT lên lịch kỳ thu: tháng thu, ngày thu, hạn thanh toán (BR-20); QL chọn kỳ đã lên lịch. 2. Hệ thống lấy các phòng đang thuê, bảng giá hiệu lực, chỉ số, số người ở, dịch vụ đăng ký. 3. Hệ thống tính từng dòng và tổng (làm tròn, BR-22) và hiển thị **bản xem trước**. 4. QL kiểm tra, thêm khoản phát sinh nếu cần (US-16). 5. QL xác nhận phát hành. 6. Hệ thống lưu hóa đơn, sinh mã, ghi nhật ký, tạo thông báo |
| **Luồng thay thế** | A1. Phòng trống hoặc bảo trì: bỏ qua (AC-15-03). A2. Hợp đồng bắt đầu giữa tháng: tiền phòng và khoản cố định tháng đầu tính theo số ngày ở; người ở thêm giữa tháng tính từ kỳ sau (Q-49, AC-15-13) |
| **Luồng lỗi** | E1. Phòng thiếu chỉ số: liệt kê, không phát hành cho phòng đó (AC-15-04, R-07). E2. Phòng đã có hóa đơn kỳ này: bỏ qua, không tạo trùng (AC-15-05) |
| Tình huống biên | B1. QL thoát ở bước 3-4: không phát hành gì (AC-15-06). B2. Chủ nhà đổi giá trong lúc QL đang xem trước: hóa đơn dùng giá hiệu lực của kỳ, không dùng giá có ngày hiệu lực sau kỳ. B3. Hai quản lý cùng phát hành một kỳ: chỉ một hóa đơn mỗi phòng (NFR-08) |

### 3.2. UC-13: Ghi nhận thanh toán

| Mục | Nội dung |
|---|---|
| Tác nhân | Kế toán |
| Tiền điều kiện | Hóa đơn đã phát hành, còn nợ |
| Hậu điều kiện | Có bản ghi thanh toán; trạng thái hóa đơn và công nợ được cập nhật; có biên lai; có nhật ký |
| **Luồng chính** | 1. KT tìm hóa đơn (theo phòng, mã). 2. Hệ thống hiển thị tổng, đã trả, còn nợ. 3. KT nhập số tiền, hình thức, người nộp, ngày nộp. 4. Hệ thống kiểm tra (BR-30, BR-33, Q-57). 5. Hệ thống lưu, cập nhật trạng thái, tạo biên lai |
| **Luồng thay thế** | A1. Trả một phần (AC-18-02). A2. Người nộp "Khác" (AC-18-03). A3. Chuyển khoản: ghi mã tham chiếu giao dịch (R-16) |
| **Luồng lỗi** | E1. Thiếu hóa đơn hoặc người nộp (AC-18-04). E2. Hóa đơn đã trả đủ (AC-18-05). E3. Nộp vượt (AC-18-06). E4. Ngày sau hôm nay (AC-18-07) |
| Tình huống biên | B1. Hai kế toán đồng thời (T-1, AC-18-09). B2. Bấm lưu hai lần hoặc mạng chập chờn (NFR-10). B3. Hóa đơn vừa được điều chỉnh (T-3, AC-18-10). B4. Hóa đơn quá hạn: vẫn nhận (AC-18-08) |

### 3.3. UC-15: Xem công nợ

| Mục | Nội dung |
|---|---|
| Tác nhân | Kế toán (Chủ nhà xem tổng hợp) |
| Luồng chính | KT mở công nợ, hệ thống hiện danh sách phòng còn nợ (tính theo hợp đồng, gồm cả hợp đồng đã kết thúc), tổng nợ, số hóa đơn chưa đủ, đánh dấu quá hạn (AC-22-01) |
| Thay thế | Lọc quá hạn (AC-22-02); mở chi tiết hóa đơn của một phòng |
| Lỗi | Không có nợ: danh sách rỗng (AC-22-03) |
| Biên | Thanh toán bị hủy làm nợ tăng lại (AC-22-05); chuyển quá hạn khi qua hạn (AC-22-04) |

### 3.4. UC-05: Nhập hợp đồng đã ký giấy

| Mục | Nội dung |
|---|---|
| Tác nhân | Quản lý |
| Tiền điều kiện | Hợp đồng giấy đã được hai bên ký (BR-12) |
| Luồng chính | 1. Chọn phòng. 2. Nhập số hợp đồng, ngày ký, người đứng tên (thông tin bắt buộc BR-14), ngày bắt đầu, ngày kết thúc, tiền cọc, giá thuê, dịch vụ đăng ký. 3. Thêm người ở cùng (tùy chọn). 4. Lưu: hệ thống tạo tài khoản người thuê cho người đứng tên và cấp mật khẩu ban đầu (NFR-16); phòng chuyển **đang thuê** từ ngày bắt đầu |
| Thay thế | A1. Ngày bắt đầu trong tương lai: hợp đồng chưa hiệu lực, phòng vẫn trống đến ngày đó (AC-07-05). A2. Phòng đang có người thuê, hợp đồng mới bắt đầu sau khi hợp đồng cũ hết hạn: nhập được (AC-07-02). A3. Nhập muộn, ngày bắt đầu đã qua (AC-07-06). A4. Sửa lỗi nhập (AC-07-07) |
| Lỗi | Trùng thời gian với hợp đồng khác của phòng (AC-07-02); ngày không hợp lệ (AC-07-03); thiếu trường bắt buộc (AC-07-04) |
| Biên | Người đứng tên đã từng thuê trước đây: tạo hồ sơ và tài khoản mới; Q-53 (chuyển phòng) |

### 3.5. Mô hình chung "Yêu cầu và duyệt" (UC-08, UC-12, UC-14, UC-19)

| Loại yêu cầu | Người gửi | Người duyệt / xử lý | Hệ quả khi được duyệt |
|---|---|---|---|
| Thay đổi người ở | Người thuê | Quản lý | Cập nhật danh sách người ở (áp dụng từ kỳ sau) |
| Điều chỉnh hóa đơn | Kế toán | Quản lý hoặc Chủ nhà | Phiếu điều chỉnh có hiệu lực; số còn nợ thay đổi |
| Hủy thanh toán | Kế toán | Quản lý hoặc Chủ nhà | Thanh toán chuyển trạng thái đã hủy; công nợ tăng lại |
| Sửa chữa, phản ánh | Người thuê | Quản lý (xử lý) | Trạng thái xử lý thay đổi; có thể phát sinh khoản thu (Q-55) |

Mọi yêu cầu đều có: người gửi, thời điểm, nội dung, lý do, người duyệt, thời điểm duyệt, kết quả. Tất cả được ghi nhật ký.

---

## 4. Trạng thái

### 4.1. Phòng

```mermaid
stateDiagram-v2
    [*] --> Trong: Tạo phòng
    Trong --> DangThue: Đến ngày bắt đầu hợp đồng
    DangThue --> Trong: Kết thúc hợp đồng
    Trong --> BaoTri: Quản lý đặt bảo trì
    BaoTri --> Trong: Hoàn tất bảo trì
    Trong: Trống
    DangThue: Đang thuê
    BaoTri: Bảo trì
```

Không được chuyển phòng đang thuê sang trống hoặc bảo trì bằng tay (AC-06-04).

### 4.2. Hợp đồng

```mermaid
stateDiagram-v2
    [*] --> ChuaHieuLuc: Nhập hợp đồng, ngày bắt đầu trong tương lai
    [*] --> HieuLuc: Nhập hợp đồng, ngày bắt đầu không sau hôm nay
    ChuaHieuLuc --> HieuLuc: Đến ngày bắt đầu
    ChuaHieuLuc --> DaKetThuc: Hủy trước khi vào ở
    HieuLuc --> HieuLuc: Gia hạn theo phụ lục (Q-53)
    HieuLuc --> DaKetThuc: Kết thúc (đúng hạn hoặc sớm, Q-53)
    DaKetThuc --> [*]
    ChuaHieuLuc: Chưa hiệu lực
    HieuLuc: Hiệu lực
    DaKetThuc: Đã kết thúc
```

Tài khoản người thuê: **hoạt động** khi hợp đồng chưa kết thúc, sau đó **chỉ đọc** trong 30 ngày sau khi kết thúc, rồi **khóa** (D-17).

### 4.3. Hóa đơn

```mermaid
stateDiagram-v2
    [*] --> Nhap: Tính, xem trước
    Nhap --> [*]: Hủy xem trước (không lưu)
    Nhap --> ChuaTT: Phát hành
    ChuaTT --> MotPhan: Thanh toán một phần
    MotPhan --> DaTT: Trả đủ
    ChuaTT --> DaTT: Trả đủ một lần
    DaTT --> MotPhan: Duyệt hủy thanh toán, phiếu cấn trừ hoặc điều chỉnh tăng
    DaTT --> TraThua: Duyệt điều chỉnh giảm dưới số đã trả hoặc duyệt hủy phiếu hoàn
    TraThua --> DaTT: Hoàn tiền hoặc cấn trừ hết phần trả thừa
    ChuaTT --> QuaHan: Qua hạn
    MotPhan --> QuaHan: Qua hạn
    QuaHan --> DaTT: Trả đủ
    Nhap: Bản xem trước
    ChuaTT: Chưa thanh toán
    MotPhan: Thanh toán một phần
    DaTT: Đã thanh toán
    QuaHan: Quá hạn
    TraThua: Trả thừa (BR-39)
```

"Quá hạn" là trạng thái suy ra từ hạn thanh toán và số còn nợ (R-13). Khuyến nghị **tính khi đọc**; tác vụ định kỳ chỉ gửi nhắc hạn (`08-FeasibilityAndIssues.md` mục 8).

### 4.4. Thanh toán

```mermaid
stateDiagram-v2
    [*] --> HopLe: Ghi nhận
    HopLe --> ChoHuy: Kế toán gửi yêu cầu hủy
    ChoHuy --> HopLe: Quản lý từ chối
    ChoHuy --> HopLe: Người gửi rút lại
    ChoHuy --> DaHuy: Quản lý duyệt
    HopLe: Hợp lệ
    ChoHuy: Chờ duyệt hủy
    DaHuy: Đã hủy (không xóa)
```

### 4.5. Yêu cầu (dùng chung cho 4 loại ở mục 3.5)

```mermaid
stateDiagram-v2
    [*] --> Moi: Gửi
    Moi --> DangXuLy: Tiếp nhận (sửa chữa)
    Moi --> DaDuyet: Duyệt
    Moi --> TuChoi: Từ chối
    Moi --> DaRut: Người gửi rút lại (phiếu của nhân viên)
    DangXuLy --> HoanThanh: Xử lý xong
    DangXuLy --> TuChoi: Không xử lý được
    Moi: Mới
    DangXuLy: Đang xử lý
    DaDuyet: Đã duyệt
    TuChoi: Từ chối
    HoanThanh: Hoàn thành
    DaRut: Đã rút
```

---

## 5. Phụ thuộc giữa các chức năng

```mermaid
flowchart TD
    A[UC-01 Đăng nhập] --> B[UC-02 Tài khoản nhân viên]
    B --> C[UC-04 Phòng]
    C --> D[UC-05 Hợp đồng + UC-07 Người ở]
    B --> G[UC-09 Bảng giá]
    D --> E[UC-10 Chỉ số]
    G --> F[UC-11 Hóa đơn]
    E --> F
    D --> F
    F --> H[UC-13 Thanh toán]
    H --> I[UC-15 Công nợ]
    H --> J[UC-16 Doanh thu]
    F --> K[UC-18 Cổng người thuê]
    H --> K
    F -.-> L[UC-12 Điều chỉnh]
    H -.-> M[UC-14 Hủy thanh toán]
    F -.-> N[UC-20 Thông báo]
```

---

## 6. Chu kỳ nghiệp vụ hằng tháng

```mermaid
sequenceDiagram
    actor QL as Quản lý
    actor KT as Kế toán
    actor NT as Người thuê
    participant HT as Hệ thống
    QL->>HT: Ghi chỉ số điện nước (UC-10)
    QL->>HT: Lập, xem trước, phát hành hóa đơn (UC-11)
    HT-->>NT: Thông báo hóa đơn mới (UC-20)
    NT->>HT: Xem hóa đơn (UC-18)
    NT->>KT: Trả tiền mặt hoặc chuyển khoản
    KT->>HT: Ghi nhận thanh toán (UC-13)
    HT-->>NT: Biên lai, cập nhật trạng thái
    HT-->>NT: Nhắc sắp hạn / quá hạn (tác vụ định kỳ)
    KT->>HT: Xem công nợ (UC-15)
```
