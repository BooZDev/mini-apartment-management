# 05. Phân tích dữ liệu

> Mục 5 của quy trình phân tích. **v0.2, 27/10/2026**. Mô hình **ở mức khái niệm**: thực thể, thuộc tính quan trọng, quan hệ, vòng đời, toàn vẹn. Không có kiểu dữ liệu vật lý, SQL hay migration.
> Theo yêu cầu, phân tích này **không** dựa trên lược đồ cũ trong `next_nest/supabase/`.

---

## 1. Thực thể

| Mã | Thực thể | Thuộc tính quan trọng | Nguồn |
|---|---|---|---|
| E01 | Tài khoản | Tên đăng nhập, mật khẩu (băm), họ tên, SĐT, email, trạng thái (hoạt động / chỉ đọc / khóa), bắt buộc đổi mật khẩu | BR-03, BR-06, NFR-16 |
| E02 | Vai trò của tài khoản | Tài khoản và vai trò (nhiều-nhiều) | BR-02 |
| E03 | Tòa nhà / cấu hình | Tên tòa, địa chỉ, ngày thu mặc định, số ngày đến hạn thanh toán mặc định, quy tắc làm tròn | BR-10, BR-20, Q-60 |
| E04 | Phòng | Mã phòng, tầng, diện tích, giá niêm yết, trạng thái | BR-10 |
| E05 | Người ở | Họ tên, ngày sinh, giới tính, quê quán, SĐT, CCCD, tình trạng tạm trú, tài khoản (nếu có), đã ẩn hay chưa | BR-14, BR-16, BR-37 |
| E06 | Hợp đồng | Số hợp đồng giấy, ngày ký, phòng, người đứng tên, ngày bắt đầu, ngày kết thúc, tiền cọc, giá thuê, **chu kỳ thu tiền phòng** (1 đến 12 tháng), chỉ số điện nước bàn giao, trạng thái, ngày kết thúc thực tế, chỉ số trả phòng; các lần gia hạn theo phụ lục | BR-11, BR-12 |
| E07 | Người ở theo hợp đồng | Hợp đồng, người ở, quan hệ với người đứng tên, ngày vào, ngày rời | BR-13, BR-14, BR-19 |
| E08 | Khoản thu | Tên, cách tính (theo hợp đồng / chỉ số / theo người / theo phòng / theo xe / nhập tay), bắt buộc hay tùy chọn, đang dùng | BR-17 |
| E09 | Đơn giá | Khoản thu, đơn giá, **ngày bắt đầu hiệu lực** | BR-18, BR-19 |
| E10 | Dịch vụ đăng ký của hợp đồng | Hợp đồng, khoản thu, số lượng (ví dụ số xe), ngày bắt đầu, ngày kết thúc | BR-17, BR-19 |
| E11 | Chỉ số công tơ | Phòng, loại (điện / nước), kỳ, chỉ số cũ, chỉ số mới, người ghi; **phiếu thay công tơ** (chỉ số cuối công tơ cũ, chỉ số đầu công tơ mới, trạng thái duyệt, gồm đã rút) | BR-17, Q-51 |
| E12 | Kỳ hóa đơn | Tháng thu, ngày thu, hạn thanh toán, trạng thái phát hành; khoản phát sinh của phòng chờ phát hành | BR-20 |
| E13 | Hóa đơn | Mã (tự sinh), loại (tháng, thanh lý, tiền phòng theo chu kỳ), kỳ hoặc khoảng ngày của chu kỳ, phòng, hợp đồng, tổng trước làm tròn, tổng, phải trả, đã trả, đã hoàn, còn nợ, trạng thái (gồm trả thừa), thời điểm phát hành | BR-21…BR-23, BR-27 |
| E14 | Dòng hóa đơn | Hóa đơn, khoản thu, **số lượng, đơn giá, thành tiền đã chụp lại** | BR-19 |
| E15 | Phiếu điều chỉnh | Hóa đơn, số tiền (+/−), lý do, trạng thái (chờ duyệt, đã duyệt, từ chối, đã rút), người lập, người duyệt | BR-25 |
| E16 | Thanh toán | Hóa đơn, số tiền, hình thức, mã tham chiếu chuyển khoản, người nộp (người ở hoặc tên tự do), ngày nộp, người ghi, trạng thái (hợp lệ / chờ hủy / đã hủy), lý do hủy; phiếu hoàn tiền trả thừa (trả lại hoặc cấn trừ) đi theo cùng các trạng thái | BR-27…BR-31, BR-39 |
| E17 | Yêu cầu | Loại (thay đổi người ở / điều chỉnh / hủy thanh toán / hủy phiếu hoàn / sửa chữa), đối tượng liên quan, nội dung, người gửi, trạng thái (gồm đã rút với phiếu của nhân viên), người xử lý, kết quả | BR-15, BR-25, BR-31, BR-39, Q-55, Q-61 |
| E18 | Khoản chi | Ngày, loại chi, số tiền, mô tả, người ghi | BR-35, Q-54 |
| E19 | Thông báo | Người nhận, loại (gồm phiếu chờ duyệt và kết quả duyệt cho nhân viên), nội dung, đối tượng liên quan, đã đọc; thư email gửi kèm thông báo cho người thuê (trạng thái gửi, số lần thử) | BR-34, Q-63 |
| E20 | Nhật ký | Người dùng, hành động, đối tượng, thời điểm, giá trị trước / sau | BR-36 |

---

## 2. Quan hệ

```mermaid
erDiagram
    TAI_KHOAN }o--o{ VAI_TRO : "có"
    PHONG ||--o{ HOP_DONG : "được thuê theo"
    NGUOI_O ||--o{ HOP_DONG : "đứng tên"
    HOP_DONG ||--|{ NGUOI_O_THEO_HD : "gồm"
    NGUOI_O ||--o{ NGUOI_O_THEO_HD : "ở trong"
    NGUOI_O |o--o| TAI_KHOAN : "đăng nhập bằng"
    KHOAN_THU ||--|{ DON_GIA : "có giá theo thời gian"
    HOP_DONG ||--o{ DICH_VU_DANG_KY : "đăng ký"
    KHOAN_THU ||--o{ DICH_VU_DANG_KY : "là"
    PHONG ||--o{ CHI_SO : "ghi"
    KY_HOA_DON ||--o{ HOA_DON : "gồm"
    PHONG ||--o{ HOA_DON : "nhận"
    HOP_DONG ||--o{ HOA_DON : "căn cứ"
    HOA_DON ||--|{ DONG_HOA_DON : "có"
    KHOAN_THU ||--o{ DONG_HOA_DON : "thuộc"
    HOA_DON ||--o{ PHIEU_DIEU_CHINH : "được điều chỉnh"
    HOA_DON ||--o{ THANH_TOAN : "được trả bởi"
    YEU_CAU }o--o| HOA_DON : "liên quan"
    YEU_CAU }o--o| THANH_TOAN : "liên quan"
    TAI_KHOAN ||--o{ YEU_CAU : "gửi"
    TAI_KHOAN ||--o{ THONG_BAO : "nhận"
    TAI_KHOAN ||--o{ NHAT_KY : "thực hiện"
```

| Quan hệ | Bội số | Quy tắc |
|---|---|---|
| Phòng và hợp đồng hiệu lực | Mỗi phòng có **tối đa 1** hợp đồng hiệu lực tại một thời điểm | BR-11 |
| Hợp đồng và người ở | Mỗi hợp đồng có ≥ 1 người ở (người đứng tên luôn là một người ở) | BR-13 |
| Phòng, kỳ và hóa đơn | Mỗi (phòng, kỳ) có **tối đa 1** hóa đơn | AC-15-05 |
| Hóa đơn và thanh toán | 1-n (cho trả nhiều lần) | BR-27 |
| Người ở và tài khoản | 0..1 với 0..1 (chỉ người đứng tên được cấp tài khoản) | BR-03 |
| Khoản thu và đơn giá | 1-n theo ngày hiệu lực | BR-18 |

---

## 3. Vòng đời, nguồn dữ liệu, quyền sở hữu

| Thực thể | Tạo bởi | Sửa | Kết thúc | Xóa? |
|---|---|---|---|---|
| Tài khoản | QT (nhân viên), hệ thống khi tạo hợp đồng (người thuê) | QT; chủ tài khoản (thông tin cá nhân) | Khóa | **Không**, chỉ khóa |
| Phòng | QL | QL | Không | Chỉ khi chưa từng có hợp đồng |
| Người ở | QL; NT qua yêu cầu | QL | Rời đi; **ẩn sau 1 năm** (BR-37) | Không xóa; ẩn |
| Hợp đồng | QL, nhập từ hợp đồng giấy đã ký | Sửa lỗi nhập; đã có hóa đơn thì không đổi ngày bắt đầu, giá thuê | Kết thúc | Không |
| Bảng giá | CN | Thêm đơn giá mới có hiệu lực; không sửa đơn giá đã dùng | Không | Không |
| Chỉ số | QL | Chỉ khi hóa đơn kỳ đó chưa phát hành (Q-51) | Không | Không |
| Hóa đơn | Hệ thống (QL phát hành) | **Không sửa** sau phát hành; chỉ điều chỉnh | Đã thanh toán | Không |
| Thanh toán | KT | **Không sửa** | Đã hủy (duyệt) | Không |
| Yêu cầu | Người gửi | Người duyệt (trạng thái) | Đã duyệt / từ chối / hoàn thành | Không |
| Nhật ký | Hệ thống | Không | Không | Không |

---

## 4. Quy tắc toàn vẹn

| # | Quy tắc | Căn cứ | Nơi bảo đảm |
|---|---|---|---|
| I-01 | Tên đăng nhập duy nhất | Không | CSDL |
| I-02 | Mã phòng duy nhất | AC-06-02 | CSDL |
| I-03 | Thời gian các hợp đồng của một phòng không giao nhau (mỗi thời điểm tối đa một hợp đồng hiệu lực) | BR-11 | CSDL và nghiệp vụ |
| I-04 | Ngày kết thúc hợp đồng sau ngày bắt đầu | AC-07-03 | Nghiệp vụ |
| I-05 | Mỗi (phòng, kỳ) tối đa một hóa đơn | AC-15-05 | CSDL |
| I-06 | Chỉ số mới không nhỏ hơn chỉ số cũ, trừ khi có phiếu thay công tơ đã duyệt | Q-51 | Nghiệp vụ |
| I-07 | Tổng thanh toán hợp lệ không vượt (tổng hóa đơn + điều chỉnh đã duyệt) | BR-33, Q-57 | Nghiệp vụ, **trong giao dịch** |
| I-08 | Ngày thanh toán không sau hôm nay (giờ Việt Nam) | BR-30 | Nghiệp vụ |
| I-09 | Dòng hóa đơn giữ giá trị đã chụp, không tham chiếu ngược để tính lại | BR-19 | Thiết kế dữ liệu |
| I-10 | Mã hóa đơn duy nhất | BR-23 | CSDL |
| I-11 | Số CCCD không trùng với người ở khác có thời gian ở giao nhau | API-D11 | Nghiệp vụ |
| I-12 | Người duyệt khác người gửi | D-16 | Nghiệp vụ |

---

## 5. Lịch sử, truy vấn

**Lịch sử cần giữ**: đơn giá theo thời gian (E09); người ở vào, rời (E07); hợp đồng cũ; mọi thanh toán kể cả đã hủy; mọi phiếu điều chỉnh; nhật ký.

**Truy vấn chính**

| Truy vấn | Phục vụ |
|---|---|
| Phòng đang thuê kèm hợp đồng, số người ở, dịch vụ, chỉ số của kỳ | UC-11 |
| Số còn nợ của một hóa đơn | UC-13, UC-15 |
| Công nợ theo phòng, lọc quá hạn | UC-15 |
| Tổng thanh toán hợp lệ theo tháng | UC-16 (Q-59) |
| Hóa đơn, thanh toán của **một phòng** (người thuê) | UC-18 |
| Tỷ lệ lấp đầy; hợp đồng hết hạn trong N ngày | UC-16 |
| Tìm kiếm không dấu theo tên người ở | UC-22 |

---

## 6. Dữ liệu nhạy cảm và quyền truy cập

| Dữ liệu | Mức nhạy cảm | QT | CN | QL | KT | NT |
|---|---|---|---|---|---|---|
| Mật khẩu | Rất cao | Không ai đọc được | | | | |
| CCCD, ngày sinh, quê quán | Cao | Không | Không | Có | Không | Chỉ của mình |
| Họ tên, SĐT người ở | Trung bình | Không | Tổng hợp | Có | Tên + phòng | Họ tên người cùng phòng |
| Hóa đơn, thanh toán | Trung bình | Không | Có | Có | Có | Chỉ phòng mình |
| Doanh thu, chi phí, lợi nhuận | Trung bình | Không | Có | Không | Có (thu chi) | Không |
| Nhật ký | Trung bình | Không | Có | Không | Không | Không |

Căn cứ: BR-07…BR-09, BR-36. Ô "Không" nghĩa là không có quyền.

---

## 7. Lưu giữ, sao lưu

| Nội dung | Quy định |
|---|---|
| Dữ liệu tài chính | Lưu lâu dài (BR-37) |
| Dữ liệu cá nhân người đã chuyển đi | Ẩn sau 1 năm: giữ họ tên tối thiểu để hóa đơn cũ còn đọc được; xóa CCCD, ngày sinh, SĐT (đề xuất cách "ẩn") |
| Sao lưu | Hằng ngày, tự động (NFR-12); diễn tập khôi phục (NFR-13) |
| Dữ liệu demo | Chỉ dữ liệu giả (NFR-25); khoảng 20 phòng, 3 tháng hóa đơn [QĐ Q-39] |
