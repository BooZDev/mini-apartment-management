# 01 – Yêu cầu chức năng

> Mục 2 của quy trình phân tích. **v0.2 – 27/10/2026**, bài toán chung cư mini cho thuê.
> Đây là góc nhìn hệ thống của các User Story. Mỗi FR có mức ưu tiên theo `PrioritizedBacklog.md`, dẫn về BR và US. Luồng, điều kiện, ngoại lệ được mô tả ở `03-UseCasesAndFlows.md`.

---

## 1. Danh mục

### Nhóm 1. Xác thực, tài khoản

| ID | Yêu cầu | Mức | BR | US |
|---|---|---|---|---|
| FR-01 | Đăng nhập bằng tên đăng nhập và mật khẩu; thông báo lỗi chung khi sai | Must | BR-01, BR-05 | US-01 |
| FR-02 | Hiển thị chức năng theo **hợp các vai trò** của người dùng | Must | BR-02 | US-01 |
| FR-03 | Đăng xuất | Must | – | US-01 |
| FR-04 | Đổi mật khẩu | Must | – | US-02 |
| FR-05 | Cập nhật thông tin cá nhân (SĐT, email) | Should | – | US-03 |
| FR-06 | Quản trị hệ thống tạo tài khoản nhân viên, gán một hoặc nhiều vai trò; khóa, mở khóa tài khoản | Must | BR-02, BR-03 | US-04 |
| FR-07 | Tạo tài khoản người thuê khi nhập hợp đồng (cho người đứng tên) | Must | BR-03 | US-07 |
| FR-08 | Khi hợp đồng kết thúc, tài khoản người thuê chỉ đọc trong 30 ngày rồi khóa | Should | BR-04 | US-09 |
| FR-09 | Quản lý đặt lại mật khẩu cho người thuê; tài khoản nhân viên do Quản trị hệ thống đặt lại | Should | BR-06 | US-05 |

### Nhóm 2. Phòng, người ở

| ID | Yêu cầu | Mức | BR | US |
|---|---|---|---|---|
| FR-10 | Thêm, sửa phòng: mã, tầng, diện tích, giá niêm yết; đặt trạng thái **bảo trì** | Must | BR-10 | US-06 |
| FR-11 | Trạng thái **trống / đang thuê** tự cập nhật theo hợp đồng | Must | BR-10, BR-11 | US-06, US-07 |
| FR-12 | Thêm, sửa người ở của phòng; ghi ngày vào ở, ngày rời đi; kiểm tra trường bắt buộc | Must | BR-14 | US-08 |
| FR-13 | Ẩn CCCD và thông tin cá nhân với mọi vai trò trừ Quản lý | Must | BR-08, BR-09 | US-08, US-29 |
| FR-14 | Người thuê gửi yêu cầu thay đổi người ở; Quản lý duyệt hoặc từ chối | Should | BR-15 | US-10 |
| FR-15 | Ghi nhận tình trạng khai báo tạm trú | Could | BR-16 | US-11 |
| FR-16 | Xuất danh sách người ở (có ghi nhật ký) | Could | BR-09, BR-36 | US-12 |

### Nhóm 3. Hợp đồng

| ID | Yêu cầu | Mức | BR | US |
|---|---|---|---|---|
| FR-17 | Nhập hợp đồng đã ký giấy: số hợp đồng, ngày ký, phòng, người đứng tên, ngày bắt đầu, ngày kết thúc, tiền cọc, giá thuê, dịch vụ đăng ký (số xe…) | Must | BR-11, BR-12, BR-13 | US-07 |
| FR-18 | Chặn hợp đồng có thời gian giao với hợp đồng khác của phòng | Must | BR-11 | US-07 |
| FR-19 | Gia hạn hợp đồng theo phụ lục; kết thúc hợp đồng có thanh lý: hóa đơn thanh lý, chỉ số trả phòng, cấn trừ tiền cọc | Should | BR-04, BR-38 | US-09 |
| FR-20 | Người thuê xem hợp đồng của mình | Should | BR-07 | US-30 |

### Nhóm 4. Bảng giá, chỉ số

| ID | Yêu cầu | Mức | BR | US |
|---|---|---|---|---|
| FR-21 | Chủ nhà thiết lập khoản thu (tên, cách tính, bắt buộc hay tùy chọn) và đơn giá theo **ngày hiệu lực** | Must | BR-17, BR-18, BR-24 | US-13 |
| FR-22 | Ghi chỉ số điện, nước theo tháng cho từng phòng; chặn chỉ số mới nhỏ hơn cũ; thay công tơ bằng phiếu do Quản lý lập (rút lại được khi chưa duyệt), Chủ nhà duyệt (Q-51, Q-61) | Must | BR-17 | US-14 |

### Nhóm 5. Hóa đơn

| ID | Yêu cầu | Mức | BR | US |
|---|---|---|---|---|
| FR-23 | Kế toán lên lịch kỳ thu: tháng thu, ngày thu, hạn thanh toán | Must | BR-20 | US-15 |
| FR-24 | Tính hóa đơn cho mọi phòng đang thuê theo bảng giá hiệu lực, chỉ số, số người ở, dịch vụ đăng ký; làm tròn tổng; sinh mã | Must | BR-19, BR-21, BR-22, BR-23 | US-15 |
| FR-25 | Xem trước rồi phát hành; liệt kê phòng thiếu dữ liệu; không tạo trùng hóa đơn trong kỳ | Must | BR-20 | US-15 |
| FR-26 | Thêm khoản phát sinh trước khi phát hành | Should | BR-17 | US-16 |
| FR-27 | Phiếu điều chỉnh hóa đơn (cộng hoặc trừ, lý do) do Kế toán lập (rút lại được khi chưa duyệt), Quản lý hoặc Chủ nhà duyệt; hóa đơn trả thừa xử lý bằng phiếu hoàn tiền (trả lại hoặc cấn trừ); phiếu hoàn lập sai thì hủy qua yêu cầu có duyệt | Should | BR-25, BR-39 | US-17 |
| FR-28 | Trạng thái hóa đơn: chưa thanh toán, thanh toán một phần, đã thanh toán, quá hạn | Must | BR-27 | US-15, US-18 |

### Nhóm 6. Thanh toán

| ID | Yêu cầu | Mức | BR | US |
|---|---|---|---|---|
| FR-29 | Ghi nhận thanh toán: số tiền, hình thức, người nộp, ngày nộp (không sau hôm nay), ghi chú, mã tham chiếu chuyển khoản | Must | BR-27…BR-30 | US-18 |
| FR-30 | Chặn thanh toán cho hóa đơn đã trả đủ và chặn nộp vượt số còn nợ (Q-57) | Must | BR-33 | US-18 |
| FR-31 | Biên lai để xem, in | Should | BR-29 | US-19 |
| FR-32 | Kế toán gửi yêu cầu hủy thanh toán, rút lại được khi chưa duyệt; Quản lý hoặc Chủ nhà duyệt; không xóa | Should | BR-31 | US-20 |
| FR-33 | Đóng trước nhiều kỳ tiền phòng: thu tiền phòng theo chu kỳ nhiều tháng ghi trong hợp đồng, bằng hóa đơn tiền phòng thu trước ở đầu mỗi chu kỳ (Q-56) | Could | BR-26 | US-21 |

### Nhóm 7. Công nợ, thu chi, báo cáo

| ID | Yêu cầu | Mức | BR | US |
|---|---|---|---|---|
| FR-34 | Công nợ theo phòng, tính theo hợp đồng; lọc quá hạn | Must | BR-32, BR-35 | US-22 |
| FR-35 | Doanh thu theo tháng (mặc định: tiền thực thu, Q-59) | Must | BR-35 | US-23 |
| FR-36 | Ghi nhận khoản chi (loại chi: Q-54) | Should | BR-35 | US-24 |
| FR-37 | Báo cáo thu – chi – lợi nhuận | Should | BR-35 | US-25 |
| FR-38 | Tỷ lệ lấp đầy, phòng trống, hợp đồng sắp hết hạn | Should | BR-35 | US-26 |
| FR-39 | Tìm kiếm không dấu theo mã phòng, tên, SĐT, mã hóa đơn | Should | – | US-27 |
| FR-40 | Xuất báo cáo Excel | Could | – | US-28 |

### Nhóm 8. Cổng người thuê

| ID | Yêu cầu | Mức | BR | US |
|---|---|---|---|---|
| FR-41 | Người thuê xem hóa đơn, trạng thái, lịch sử thanh toán **của phòng mình** | Must | BR-07 | US-29 |
| FR-42 | Người thuê gửi yêu cầu sửa chữa, phản ánh; theo dõi trạng thái | Should | BR-07 | US-31 |
| FR-43 | Quản lý tiếp nhận, cập nhật trạng thái yêu cầu sửa chữa (trạng thái mặc định: Q-55) | Should | – | US-31 |

### Nhóm 9. Thông báo, nhật ký

| ID | Yêu cầu | Mức | BR | US |
|---|---|---|---|---|
| FR-44 | Thông báo trong ứng dụng: hóa đơn mới, sắp đến hạn, quá hạn, yêu cầu đã xử lý; phiếu chờ duyệt cho người duyệt, kết quả duyệt cho người gửi | Should | BR-34 | US-32 |
| FR-45 | Gửi thông báo qua email khi người dùng có email | Could | BR-34 | US-34 |
| FR-46 | Ghi nhật ký thao tác tiền (thanh toán, điều chỉnh, hủy, phát hành) và việc xem, xuất dữ liệu cá nhân | Must (ghi) | BR-36 | US-17, US-20, US-33 |
| FR-47 | Chủ nhà xem nhật ký | Should | BR-36 | US-33 |

### Nhóm 10. Để phiên bản sau

| ID | Yêu cầu | Mức | US |
|---|---|---|---|
| FR-48 | Thanh toán trực tuyến | Won't | US-35 |
| FR-49 | Phí phạt trễ hạn | Won't | US-36 |
| FR-50 | SMS, Zalo | Won't | US-37 |

FR-46 được xếp **Must** cho phần *ghi* nhật ký, dù story xem nhật ký (US-33) là Should. Lý do: nhật ký phải được ghi từ thao tác đầu tiên mới có giá trị; không thể bổ sung ngược.

---

## 2. Tổng hợp

| Mức | Số FR |
|---|---|
| Must | 24 |
| Should | 18 |
| Could | 5 |
| Won't | 3 |
| **Tổng** | **50** |

## 3. Ánh xạ 4 luồng của học phần

| Luồng | FR |
|---|---|
| Đăng nhập | FR-01, FR-02 |
| Tạo khoản thu | FR-21, FR-23…FR-25 |
| Thu phí | FR-29, FR-30 |
| Thống kê | FR-34, FR-35 |
