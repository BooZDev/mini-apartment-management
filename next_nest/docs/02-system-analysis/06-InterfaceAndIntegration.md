# 06. Phân tích giao diện chức năng và tích hợp

> Mục 6 của quy trình phân tích. **v0.2, 27/10/2026**.
> Với kiến trúc đã chọn (D-01, `04-ConceptualArchitecture.md`), "giao diện chức năng" là **API giữa ứng dụng Next.js và máy chủ NestJS**. Ở bước phân tích chỉ xác định **nhóm** giao diện: mục đích, bên gọi, dữ liệu vào ra, lỗi nghiệp vụ.
> **Không** có đường dẫn, định dạng thông điệp, mã trạng thái hay đặc tả triển khai. Những nội dung đó thuộc bước thiết kế (Sprint 1, tài liệu thiết kế API).

---

## 1. Các nhóm giao diện chức năng

### IF-01. Xác thực

| Mục | Nội dung |
|---|---|
| Mục đích | Đăng nhập, đăng xuất, đổi mật khẩu, lấy thông tin người dùng hiện tại |
| Bên gọi | Mọi vai trò |
| Đầu vào | Tên đăng nhập, mật khẩu; mật khẩu cũ và mới |
| Đầu ra | Danh tính, **danh sách vai trò**, phòng của người thuê (nếu có), cờ "bắt buộc đổi mật khẩu" |
| Lỗi nghiệp vụ | Sai thông tin, với **một** thông báo chung (BR-05); tài khoản bị khóa; đăng nhập sai quá số lần cho phép (NFR-17); mật khẩu mới không đạt chính sách (NFR-16) |
| FR | FR-01…FR-04 |

### IF-02. Tài khoản

| Mục | Nội dung |
|---|---|
| Mục đích | Tạo tài khoản nhân viên, gán vai trò, khóa / mở khóa; đặt lại mật khẩu; cập nhật thông tin cá nhân |
| Bên gọi | QT (tài khoản nhân viên); QL (đặt lại mật khẩu); chủ tài khoản (thông tin của mình) |
| Đầu vào | Tên đăng nhập, họ tên, SĐT, email, danh sách vai trò |
| Đầu ra | Tài khoản đã tạo; mật khẩu tạm thời (chỉ hiện một lần) |
| Lỗi nghiệp vụ | Tên đăng nhập đã tồn tại; không đủ quyền; QT tự khóa chính mình hoặc gỡ vai trò QT cuối cùng ([Đề xuất] chặn) |
| FR | FR-05, FR-06, FR-09 |

### IF-03. Phòng

| Mục | Nội dung |
|---|---|
| Mục đích | Thêm, sửa phòng; đặt / bỏ trạng thái bảo trì; xem danh sách phòng kèm trạng thái |
| Bên gọi | QL (ghi); CN (đọc) |
| Đầu vào | Mã phòng, tầng, diện tích, giá niêm yết |
| Đầu ra | Phòng; trạng thái suy ra từ hợp đồng |
| Lỗi nghiệp vụ | Mã phòng trùng; đặt bảo trì khi phòng đang có hợp đồng hiệu lực |
| FR | FR-10, FR-11 |

### IF-04. Hợp đồng

| Mục | Nội dung |
|---|---|
| Mục đích | Nhập hợp đồng đã ký giấy (kèm người đứng tên, người ở, dịch vụ đăng ký); sửa lỗi nhập; kết thúc hợp đồng; xem hợp đồng |
| Bên gọi | QL (ghi); NT (đọc hợp đồng của mình) |
| Đầu vào | Số hợp đồng giấy, ngày ký, phòng, người đứng tên, ngày bắt đầu, ngày kết thúc, tiền cọc, giá thuê, chỉ số điện nước bàn giao, dịch vụ đăng ký và số lượng |
| Đầu ra | Hợp đồng; **tài khoản người thuê** được tạo kèm (FR-07) |
| Lỗi nghiệp vụ | Thời gian trùng với hợp đồng khác của phòng (BR-11); phòng đang bảo trì; ngày kết thúc không sau ngày bắt đầu; thiếu trường bắt buộc của người đứng tên |
| FR | FR-07, FR-08, FR-17…FR-20 |
| Tính nhất quán | Tạo hợp đồng + người ở + tài khoản là **một giao dịch**; phòng chuyển đang thuê từ ngày bắt đầu |

### IF-05. Người ở

| Mục | Nội dung |
|---|---|
| Mục đích | Thêm, sửa người ở; ghi ngày vào, ngày rời; tình trạng tạm trú; xuất danh sách |
| Bên gọi | QL |
| Đầu vào | Thông tin người ở (Q-31) |
| Đầu ra | Người ở; CCCD **chỉ trả về cho QL** (BR-09) |
| Lỗi nghiệp vụ | Thiếu trường bắt buộc; CCCD trùng với người ở khác chưa bị ẩn (I-11) |
| Ghi nhật ký | Xem chi tiết, xuất danh sách (BR-36) |
| FR | FR-12, FR-13, FR-15, FR-16 |

### IF-06. Bảng giá

| Mục | Nội dung |
|---|---|
| Mục đích | Thêm khoản thu; thêm đơn giá mới có ngày hiệu lực; ngừng dùng khoản thu |
| Bên gọi | CN (ghi); QL, KT (đọc) |
| Đầu vào | Tên, cách tính, đơn giá, ngày hiệu lực |
| Đầu ra | Bảng giá hiện hành và lịch sử đơn giá |
| Lỗi nghiệp vụ | Tên khoản thu đã tồn tại (mã do hệ thống tự sinh nên không kiểm tra mã trùng, R-08); đơn giá âm hoặc quá lớn; ngày hiệu lực trùng với đơn giá đã có |
| FR | FR-21 |

### IF-07. Chỉ số

| Mục | Nội dung |
|---|---|
| Mục đích | Ghi chỉ số điện, nước của kỳ cho nhiều phòng trên một màn hình |
| Bên gọi | QL |
| Đầu vào | Kỳ, danh sách (phòng, loại, chỉ số mới) |
| Đầu ra | Chỉ số cũ (lấy từ kỳ trước), chỉ số mới, lượng tiêu thụ |
| Lỗi nghiệp vụ | Chỉ số mới nhỏ hơn cũ khi không thay công tơ (Q-51); sửa chỉ số khi hóa đơn kỳ đó đã phát hành; kỳ có phiếu thay công tơ chờ duyệt |
| Thay công tơ | QL lập phiếu thay công tơ, rút lại được khi còn chờ duyệt (Q-61); CN duyệt, từ chối |
| FR | FR-22 |

### IF-08. Hóa đơn

| Mục | Nội dung |
|---|---|
| Mục đích | Lên lịch kỳ thu; **xem trước** hóa đơn của mọi phòng đang thuê; thêm khoản phát sinh; **phát hành**; xem hóa đơn |
| Bên gọi | KT (lên lịch kỳ thu); QL (lập, phát hành); KT, CN (đọc); NT (đọc hóa đơn phòng mình) |
| Đầu vào | Tháng thu, ngày thu, hạn thanh toán; khoản phát sinh (phòng, nội dung, số tiền) |
| Đầu ra | Danh sách hóa đơn dự kiến từng dòng; **danh sách phòng thiếu dữ liệu**; hóa đơn đã phát hành |
| Lỗi nghiệp vụ | Kỳ đã tồn tại; phòng thiếu chỉ số (AC-15-04); phát hành lại phòng đã có hóa đơn trong kỳ (AC-15-05) |
| Tính nhất quán | Phát hành: mỗi phòng trọn vẹn hoặc không có gì (NFR-08); thông báo cho người thuê được tạo trong cùng giao dịch |
| FR | FR-23…FR-26, FR-28, FR-41 |

### IF-09. Điều chỉnh hóa đơn

| Mục | Nội dung |
|---|---|
| Mục đích | KT lập phiếu điều chỉnh, rút lại phiếu còn chờ duyệt (Q-61); QL hoặc CN duyệt, từ chối |
| Đầu vào | Hóa đơn, số tiền (+/−), lý do |
| Lỗi nghiệp vụ | Thiếu lý do; điều chỉnh làm số phải trả nhỏ hơn 0 (nhỏ hơn số đã trả thì hóa đơn thành trả thừa, BR-39); người gửi tự duyệt (D-16); người khác người lập rút lại phiếu |
| FR | FR-27, FR-46 |

### IF-10. Thanh toán

| Mục | Nội dung |
|---|---|
| Mục đích | Ghi nhận thanh toán; xem biên lai; yêu cầu hủy, rút lại yêu cầu (Q-61), duyệt hủy; lập phiếu hoàn tiền trả thừa và hủy phiếu hoàn qua yêu cầu có duyệt (BR-39, Q-62) |
| Bên gọi | KT (ghi, yêu cầu hủy); QL, CN (duyệt hủy); NT (đọc lịch sử phòng mình) |
| Đầu vào | Hóa đơn, số tiền, hình thức, mã tham chiếu chuyển khoản, người nộp, ngày nộp, ghi chú; **khóa chống gửi lặp** (khái niệm, NFR-10) |
| Đầu ra | Thanh toán, trạng thái hóa đơn mới, số còn nợ, biên lai |
| Lỗi nghiệp vụ | Hóa đơn đã trả đủ; số tiền ≤ 0 hoặc vượt số còn nợ (BR-33, Q-57); ngày nộp sau hôm nay (BR-30); hóa đơn vừa thay đổi do người khác thao tác (T-1, T-3) |
| Tính nhất quán | Kiểm tra số còn nợ và ghi thanh toán, nhật ký trong **một giao dịch** |
| FR | FR-29…FR-32, FR-46 |

### IF-11. Báo cáo, thu chi, tìm kiếm

| Mục | Nội dung |
|---|---|
| Mục đích | Công nợ theo phòng; doanh thu tháng; khoản chi; thu, chi, lợi nhuận; lấp đầy; tìm kiếm; xuất Excel |
| Bên gọi | KT (công nợ, khoản chi); CN (mọi báo cáo); QL (lấp đầy, tìm kiếm) |
| Đầu vào | Khoảng thời gian, bộ lọc (quá hạn, phòng), từ khóa tìm kiếm |
| Đầu ra | Bảng số liệu; tổng phải **khớp** với danh sách chi tiết |
| FR | FR-34…FR-40 |

### IF-12. Yêu cầu của người thuê

| Mục | Nội dung |
|---|---|
| Mục đích | NT gửi yêu cầu thay đổi người ở, yêu cầu sửa chữa / phản ánh; QL xử lý; NT theo dõi trạng thái |
| Đầu vào | Loại, nội dung; với thay đổi người ở: thông tin người ở |
| Lỗi nghiệp vụ | NT gửi cho phòng không phải của mình; chuyển trạng thái không hợp lệ (Q-55) |
| FR | FR-14, FR-42, FR-43 |

### IF-13. Thông báo, nhật ký

| Mục | Nội dung |
|---|---|
| Mục đích | Liệt kê thông báo của tôi, đánh dấu đã đọc; báo người duyệt có phiếu chờ duyệt, báo người gửi kết quả (Q-63); gửi thư cho người thuê có email; CN tra cứu nhật ký |
| FR | FR-44, FR-45, FR-47 |

---

## 2. Xác thực, phân quyền, giới hạn truy cập

| Khía cạnh | Phân tích |
|---|---|
| Xác thực | Mọi nhóm giao diện, trừ đăng nhập, yêu cầu người dùng đã đăng nhập (BR-01) |
| Phân quyền theo vai trò | Theo ma trận dưới đây; quyền của một người là **hợp** các vai trò (BR-02) |
| Phân quyền theo dữ liệu | Với NT: mọi truy vấn chỉ trả dữ liệu **phòng có hợp đồng của mình**, kiểm tra ở máy chủ, không dựa vào tham số giao diện gửi lên (R-02, T-4) |
| Lọc trường | CCCD, ngày sinh, quê quán chỉ có trong phản hồi cho QL (BR-09, NFR-22) |
| Giới hạn truy cập | Giới hạn số lần đăng nhập sai (NFR-17); phiên hết hạn (NFR-18) |

**Ma trận quyền** (dựng từ [QĐ Q-01, Q-05, Q-06, Q-45]; nhóm xác nhận ngày 10/11/2026)

| Nhóm giao diện | QT | CN | QL | KT | NT |
|---|---|---|---|---|---|
| IF-01 Xác thực | Có | Có | Có | Có | Có |
| IF-02 Tài khoản nhân viên | Ghi | Không | Đặt lại mật khẩu | Không | Chỉ của mình |
| IF-03 Phòng | Không | Đọc | Ghi | Đọc | Không |
| IF-04 Hợp đồng | Không | Đọc | Ghi | Đọc | Đọc (của mình) |
| IF-05 Người ở | Không | Số liệu tổng hợp | Ghi | Tên + phòng | Họ tên người cùng phòng |
| IF-06 Bảng giá | Không | Ghi | Đọc | Đọc | Không |
| IF-07 Chỉ số | Không | Đọc | Ghi | Đọc | Không |
| IF-08 Hóa đơn | Không | Đọc | Ghi (lập, phát hành) | Lên lịch kỳ thu; đọc | Đọc (phòng mình) |
| IF-09 Điều chỉnh | Không | Đọc, duyệt | Duyệt | Lập phiếu | Không |
| IF-10 Thanh toán | Không | Đọc, duyệt hủy | Duyệt hủy | Ghi, yêu cầu hủy | Đọc (phòng mình) |
| IF-11 Báo cáo, thu chi | Không | Có | Lấp đầy, tìm kiếm | Công nợ, khoản chi | Không |
| IF-12 Yêu cầu | Không | Không | Xử lý | Không | Gửi, theo dõi |
| IF-13 Nhật ký | Không | Đọc | Không | Không | Không |

Ô "Không": không có quyền. Người gửi **không được tự duyệt** (IF-09, IF-10; D-16).

---

## 3. Tính nhất quán và khả năng tương thích

| Vấn đề | Phân tích |
|---|---|
| Thao tác nhiều bước | Tạo hợp đồng (IF-04), phát hành hóa đơn (IF-08), duyệt điều chỉnh / hủy (IF-09, IF-10): thành công **trọn vẹn** hoặc không thay đổi gì |
| Ghi lặp lại | Ghi nhận thanh toán phải an toàn khi bị gửi lại (NFR-10); phát hành lại cùng kỳ không tạo hóa đơn thứ hai (I-05) |
| Đọc trong lúc ghi | Báo cáo chấp nhận độ trễ nhỏ; nhưng con số trên cùng một báo cáo phải khớp nhau |
| Tiền và thời gian | Tiền là **số nguyên đồng** ở mọi giao diện; ngày theo **giờ Việt Nam** (`04` mục 5) |
| Thông báo lỗi | Có mã lỗi nghiệp vụ ổn định để giao diện hiển thị thông báo tiếng Việt (NFR-28) |
| Tương thích phiên bản | Ứng dụng web: giao diện và máy chủ triển khai cùng lúc; không cần quản lý phiên bản API cho MVP |

---

## 4. Hệ thống bên ngoài và phụ thuộc

| Hệ thống / phụ thuộc | Mục đích | MVP? | Căn cứ | Rủi ro |
|---|---|---|---|---|
| Supabase (PostgreSQL) | Lưu trữ toàn bộ dữ liệu | **Có** | [QĐ Q-43], chốt 10/11/2026 | Điểm lỗi đơn; gói miễn phí không sao lưu tự động, tạm dừng sau 7 ngày ít hoạt động (R-10) |
| Dịch vụ lưu trữ web, chạy ứng dụng | Triển khai Next.js (Vercel), NestJS (Railway) có HTTPS | **Có** | [QĐ Q-41] | Ứng dụng "ngủ" khi không dùng ở gói miễn phí |
| Hệ thống CI | Chạy kiểm thử khi có pull request | **Có** (GitHub Actions, từ 14/12/2026) | [QĐ Q-41] | Thời gian chạy giới hạn; chạy lint, tsc, unit test, build, e2e cho mọi pull request và push vào `dev`, `main` |
| Dịch vụ gửi email | Thông báo cho người thuê qua email (Resend); đặt lại mật khẩu không gửi qua email | Could (đã làm, US-34) | [QĐ Q-07, Q-30] | Thư vào hộp thư rác; giới hạn số thư |
| File Excel | Xuất báo cáo, danh sách người ở | Could | [QĐ Q-34, Q-37] | Lộ dữ liệu khi file rời hệ thống (ghi nhật ký) |
| Ngân hàng | Nhận chuyển khoản; KT xác nhận thủ công | Thủ công | [QĐ Q-23] | Chưa đối soát tự động (R-16) |
| Cổng thanh toán trực tuyến | Người thuê trả tiền trực tuyến | **Không** (để sau) | [QĐ Q-02] | Không |
| SMS, Zalo | Thông báo | **Không** (để sau) | [QĐ Q-30] | Không |

**Kết luận**: MVP chỉ phụ thuộc vào **hạ tầng** (CSDL, nơi chạy ứng dụng, CI). Không có tích hợp nghiệp vụ bắt buộc với hệ thống bên ngoài. Đây là điểm thuận lợi cho tính khả thi.
