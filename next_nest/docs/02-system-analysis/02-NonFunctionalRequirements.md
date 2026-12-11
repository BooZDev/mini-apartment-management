# 02 – Yêu cầu phi chức năng

> Mục 2 của quy trình phân tích (phần phi chức năng). **v0.2 – 27/10/2026**.
> Thay đổi lớn so với v0.1: hệ thống thành **ứng dụng web có cổng cho người thuê truy cập từ internet** [QĐ Q-02, Q-41, Q-42]. Vì vậy yêu cầu bảo mật nặng hơn nhiều so với ứng dụng desktop nội bộ.
> **Loại**: **Có căn cứ** = từ quyết định của nhóm, quy tắc hoặc tài liệu học phần. **Đề xuất** = người phân tích đưa ra, nhóm xác nhận ở Sprint 1.

## 1. Bối cảnh tải

| Yếu tố | Giá trị | Căn cứ |
|---|---|---|
| Quy mô | Một tòa, khoảng 20 phòng (dữ liệu mẫu) | [QĐ Q-09, Q-39] |
| Người dùng đồng thời | Dưới khoảng 50 | [QĐ Q-42] |
| Đỉnh tải | Đầu tháng: lập hóa đơn, người thuê xem hóa đơn | Suy từ BR-20 |
| Truy cập | Internet; nhân viên dùng máy tính, người thuê chủ yếu dùng điện thoại | [QĐ Q-42] |

Tải **nhỏ**. Rủi ro chính nằm ở **bảo mật**, **toàn vẹn tiền**, **dữ liệu cá nhân** và **khả năng nhóm hoàn thành**, không nằm ở hiệu năng.

---

## 2. Danh mục

### 2.1. Hiệu năng

| ID | Yêu cầu | Căn cứ | Loại |
|---|---|---|---|
| NFR-01 | Thao tác thường dùng phản hồi trong khoảng 2 giây | – | Đề xuất |
| NFR-02 | Toàn bộ việc lập hóa đơn tháng cho cả tòa (gồm ghi chỉ số) hoàn thành **dưới 10 phút** thao tác; bước tính và phát hành dưới 10 giây | [QĐ Q-46] | Có căn cứ |
| NFR-03 | Trang hóa đơn của người thuê tải trong khoảng 3 giây trên mạng di động | – | Đề xuất |

### 2.2. Khả năng mở rộng

| ID | Yêu cầu | Căn cứ | Loại |
|---|---|---|---|
| NFR-04 | Phục vụ đến khoảng 50 người dùng đồng thời | [QĐ Q-42] | Có căn cứ |
| NFR-05 | Thêm loại phí mới bằng **cấu hình bảng giá**, không sửa mã nguồn (trong các cách tính đã định nghĩa ở BR-17) | Suy từ [QĐ Q-12, Q-40] | Có căn cứ |
| NFR-06 | Kiến trúc không cản trở việc thêm thanh toán trực tuyến, nhiều tòa ở phiên bản sau | [QĐ Q-02] | Đề xuất |

### 2.3. Độ tin cậy, toàn vẹn dữ liệu

| ID | Yêu cầu | Căn cứ | Loại |
|---|---|---|---|
| NFR-07 | Không ghi nhận vượt số còn nợ, kể cả khi nhiều người thao tác đồng thời | BR-33, Q-57, T-1 | Có căn cứ |
| NFR-08 | Phát hành hóa đơn: mỗi phòng hoặc được phát hành trọn vẹn, hoặc không có gì; không tạo trùng hóa đơn trong một kỳ | AC-15-05, AC-15-06 | Có căn cứ |
| NFR-09 | Không xóa dữ liệu tiền; mọi thay đổi đi qua điều chỉnh hoặc hủy có duyệt và có nhật ký | BR-25, BR-31, BR-36 | Có căn cứ |
| NFR-10 | Ghi nhận thanh toán an toàn khi bị gửi lại (bấm hai lần, mạng chập chờn) | – | Đề xuất |

### 2.4. Tính sẵn sàng, phục hồi

| ID | Yêu cầu | Căn cứ | Loại |
|---|---|---|---|
| NFR-11 | Bản triển khai truy cập được qua internet trong thời gian demo và chấm bài; không cam kết 24/7 | [QĐ Q-41, Q-46] | Đề xuất |
| NFR-12 | Sao lưu CSDL tự động hằng ngày | [QĐ Q-43] | Có căn cứ |
| NFR-13 | Quy trình khôi phục được ghi lại và chạy thử ít nhất một lần trước khi nộp | [QĐ Q-43] | Có căn cứ |

### 2.5. Bảo mật

| ID | Yêu cầu | Căn cứ | Loại |
|---|---|---|---|
| NFR-14 | Mọi truy cập qua **HTTPS** | Ứng dụng truy cập từ internet | Đề xuất (nên coi là bắt buộc) |
| NFR-15 | Mật khẩu lưu dạng băm một chiều, không thể đọc ngược | – | Đề xuất |
| NFR-16 | Mật khẩu tối thiểu 8 ký tự; buộc đổi mật khẩu ở lần đăng nhập đầu tiên với mật khẩu được cấp | R-09 | Đề xuất |
| NFR-17 | Giới hạn số lần đăng nhập sai liên tiếp | R-09 | Đề xuất |
| NFR-18 | Phiên làm việc hết hạn sau một thời gian không hoạt động | R-09 | Đề xuất |
| NFR-19 | Kiểm tra quyền **ở phía máy chủ** cho mọi yêu cầu, gồm quyền **theo phòng** của người thuê | BR-07, R-02 | Có căn cứ |
| NFR-20 | Thông báo đăng nhập sai không tiết lộ tên đăng nhập có tồn tại hay không | BR-05 | Có căn cứ |
| NFR-21 | Không đưa bí mật (mật khẩu CSDL, khóa ký phiên) vào mã nguồn hay repo | – | Đề xuất |

### 2.6. Quyền riêng tư

| ID | Yêu cầu | Căn cứ | Loại |
|---|---|---|---|
| NFR-22 | Chỉ Quản lý xem CCCD và thông tin cá nhân | BR-09 | Có căn cứ |
| NFR-23 | Ghi nhật ký việc xem, xuất dữ liệu cá nhân | BR-36 | Có căn cứ |
| NFR-24 | Ẩn dữ liệu cá nhân của người đã chuyển đi sau 1 năm | BR-37 | Có căn cứ |
| NFR-25 | Bản demo, bản triển khai chỉ dùng **dữ liệu giả** | R-03 | Đề xuất |

### 2.7. Khả năng sử dụng, trợ năng, tương thích

| ID | Yêu cầu | Căn cứ | Loại |
|---|---|---|---|
| NFR-26 | Giao diện tiếng Việt; tiền VNĐ có dấu chấm phân cách hàng nghìn; ngày dd/mm/yyyy | – | Đề xuất |
| NFR-27 | Người dùng mới làm được luồng lập hóa đơn → ghi nhận thanh toán sau một buổi hướng dẫn | [TLĐ] persona | Đề xuất |
| NFR-28 | Thông báo lỗi tiếng Việt, nói rõ cần sửa gì | [C9] | Có căn cứ |
| NFR-29 | Hỏi xác nhận trước thao tác không hoàn tác được (phát hành hóa đơn, duyệt hủy thanh toán) | [C7] Bảng 7-4 (chịu lỗi) | Đề xuất |
| NFR-30 | Giao diện người thuê dùng tốt trên điện thoại | [QĐ Q-42] | Có căn cứ |
| NFR-31 | Điều khiển được bằng bàn phím, độ tương phản đủ (mong muốn) | [QĐ Q-44] | Có căn cứ |
| NFR-32 | Chạy trên phiên bản hiện hành của các trình duyệt phổ biến trên máy tính và điện thoại | – | Đề xuất |

### 2.8. Triển khai, vận hành, bảo trì, kiểm thử

| ID | Yêu cầu | Căn cứ | Loại |
|---|---|---|---|
| NFR-33 | CI chạy kiểm thử tự động mỗi lần đưa mã lên nhánh chính | [QĐ Q-41] | Có căn cứ |
| NFR-34 | Có bản triển khai thật; cấu hình tách theo môi trường (phát triển, triển khai) | [QĐ Q-41, Q-46] | Có căn cứ |
| NFR-35 | Máy chủ ghi log lỗi đủ để tìm nguyên nhân | – | Đề xuất |
| NFR-36 | Toàn bộ mã bằng TypeScript; quy ước viết mã thống nhất, có công cụ kiểm tra tự động | [QĐ Q-41]; [C8] | Có căn cứ |
| NFR-37 | Quản lý mã nguồn bằng Git; mọi thay đổi qua pull request có review | [C5]; Definition of Done | Có căn cứ |
| NFR-38 | Kiểm thử tự động cho quy tắc tính hóa đơn và ghi nhận thanh toán; bộ test case hộp đen theo Chương 9 | [C9] | Có căn cứ |
| NFR-39 | Tài liệu bàn giao: SRS, thiết kế, kiểm thử, hướng dẫn sử dụng, hướng dẫn triển khai | [C4] | Có căn cứ |

---

## 3. Tổng hợp

| Nhóm | Có căn cứ | Đề xuất |
|---|---|---|
| Hiệu năng | 1 | 2 |
| Mở rộng | 2 | 1 |
| Tin cậy, toàn vẹn | 3 | 1 |
| Sẵn sàng, phục hồi | 2 | 1 |
| Bảo mật | 2 | 6 |
| Quyền riêng tư | 3 | 1 |
| Sử dụng, trợ năng, tương thích | 3 | 4 |
| Triển khai, bảo trì, kiểm thử | 6 | 1 |
| **Tổng** | **22** | **17** |

**Cần nhóm xác nhận ở Sprint 1**: NFR-14…NFR-18 (bảo mật đăng nhập, phiên), NFR-21, NFR-25. Với ứng dụng có người thuê truy cập từ internet, nên coi các yêu cầu này là **bắt buộc**.
