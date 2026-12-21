# 07. Bảo mật và rủi ro

> Mục 7 của quy trình phân tích. **v0.2, 27/10/2026**. Biện pháp giảm thiểu chỉ nêu **ở mức thiết kế**, chưa phải giải pháp kỹ thuật.
> Hệ thống là **ứng dụng web truy cập từ internet**, có **người thuê** đăng nhập [QĐ Q-02, Q-41, Q-42], nên bề mặt tấn công lớn.
> **Chưa có bằng chứng nào cho thấy hệ thống sẽ an toàn.** File này chỉ liệt kê các rủi ro **đã nhận diện được** ở giai đoạn phân tích. Cần đánh giá lại sau thiết kế và kiểm thử.

---

## 1. Tài sản cần bảo vệ

| Tài sản | Vì sao quan trọng | Hậu quả nếu bị xâm phạm |
|---|---|---|
| Dữ liệu cá nhân người ở (CCCD, ngày sinh, quê quán, SĐT) | Thông tin định danh; có nghĩa vụ pháp lý bảo vệ (R-03) | Lộ thông tin, lừa đảo, vi phạm pháp luật về dữ liệu cá nhân |
| Hóa đơn, thanh toán, công nợ | Liên quan trực tiếp đến tiền | Thất thoát, gian lận, tranh chấp với người thuê |
| Doanh thu, chi phí, lợi nhuận | Thông tin kinh doanh của Chủ nhà | Lộ thông tin kinh doanh |
| Tài khoản, mật khẩu, phiên đăng nhập | Chìa khóa vào mọi chức năng | Chiếm quyền thao tác |
| Bí mật cấu hình (mật khẩu CSDL, khóa ký phiên) | Cho phép bỏ qua mọi kiểm tra của ứng dụng | Đọc hoặc sửa toàn bộ dữ liệu; giả mạo bất kỳ người dùng nào |
| Nhật ký | Bằng chứng khi kiểm tra, đối soát (BR-36) | Không truy được trách nhiệm |
| Bản sao lưu | Chứa toàn bộ dữ liệu | Lộ dữ liệu hàng loạt; không khôi phục được |
| File xuất (Excel, biên lai in) | Dữ liệu rời khỏi hệ thống | Không còn kiểm soát được |

---

## 2. Ranh giới tin cậy

```mermaid
flowchart LR
    subgraph NET[Internet - không tin cậy]
        NT[Người thuê<br/>điện thoại cá nhân hoặc dùng chung]
        NV[Nhân viên<br/>máy tính]
        X[Người lạ]
    end
    subgraph HOST[Hạ tầng triển khai]
        FE[Next.js]
        BE[NestJS<br/>xác thực, phân quyền, nghiệp vụ]
        DB[(PostgreSQL)]
        BK[(Bản sao lưu)]
    end
    subgraph DEV[Nhóm phát triển]
        REPO[Repo mã nguồn]
        CI[CI]
    end
    NT -->|B1 HTTPS| FE
    NV -->|B1 HTTPS| FE
    X -.->|B1 thử truy cập| FE
    FE -->|B2 gọi API| BE
    BE -->|B3| DB
    DB --> BK
    REPO --> CI -->|B4 triển khai| HOST
    BE -.->|B5 file xuất, email| NET
```

| Ranh giới | Mô tả | Điểm cần chú ý |
|---|---|---|
| B1 | Trình duyệt và ứng dụng, qua internet | Mọi thứ từ trình duyệt đều có thể bị sửa: tham số, mã phòng, vai trò. Chỉ dùng HTTPS (NFR-14) |
| B2 | Next.js và NestJS | NestJS **không tin** bất kỳ kiểm tra nào ở giao diện; tự xác thực và phân quyền cho mọi yêu cầu (NFR-19) |
| B3 | NestJS và CSDL | Chỉ máy chủ ứng dụng có thông tin truy cập CSDL; CSDL không mở trực tiếp ra internet |
| B4 | Repo, CI và hạ tầng | Bí mật cấu hình không nằm trong repo (NFR-21); chỉ người được giao mới có quyền triển khai |
| B5 | Dữ liệu rời hệ thống | File xuất và email: ghi nhật ký, chỉ chứa dữ liệu cần thiết |

---

## 3. Phân tích theo từng khía cạnh

| Khía cạnh | Căn cứ | Khoảng trống | Hướng xử lý ở mức thiết kế |
|---|---|---|---|
| Xác thực | BR-01, BR-05 | Chưa chốt chính sách mật khẩu, số lần sai, thời gian hết phiên (R-09) | Mật khẩu băm một chiều; tối thiểu 8 ký tự; đổi mật khẩu lần đầu; giới hạn đăng nhập sai (NFR-15…NFR-17) |
| Phân quyền | BR-02, BR-07…BR-09 | Ma trận quyền đã được nhóm xác nhận ngày 10/11/2026 (`06` mục 2) | Mặc định **không có quyền**; kiểm tra vai trò **và** quyền sở hữu dữ liệu ở máy chủ |
| Phiên | Không | Điện thoại dùng chung của người thuê (R-17) | Hết phiên khi không hoạt động; đăng xuất rõ ràng (NFR-18) |
| Dữ liệu nhạy cảm | BR-09, BR-37 | Cách "ẩn" dữ liệu sau 1 năm | Lọc trường theo vai trò; không trả CCCD cho vai trò khác QL; ẩn theo `05` mục 7 |
| Dữ liệu đầu vào | Không | Không | Kiểm tra mọi dữ liệu vào ở máy chủ; không ghép trực tiếp dữ liệu người dùng vào câu truy vấn hay nội dung hiển thị |
| Nhật ký | BR-36 | Không | Ghi trong cùng giao dịch với thao tác tiền; không sửa, xóa được từ ứng dụng |
| Bí mật cấu hình | Không | Nhóm 8 người mới học Git | Biến môi trường; danh sách file không đưa lên repo; rà soát trong pull request |
| Sao lưu | Q-43 | Không | Bản sao lưu được bảo vệ như dữ liệu gốc; chạy thử khôi phục (NFR-13) |

---

## 4. Sổ rủi ro

**Thang đánh giá**: Xác suất (XS) và Tác động (TĐ) theo **Thấp (1) / Vừa (2) / Cao (3)**. **Điểm = XS × TĐ**: 1-2 **Thấp**; 3-4 **Trung bình**; 6-9 **Cao**.

### 4.1. Bảo mật và quyền riêng tư

| ID | Rủi ro | XS | TĐ | Điểm | Mức | Giảm thiểu (mức thiết kế) | Liên quan |
|---|---|---|---|---|---|---|---|
| RK-01 | Người thuê đổi tham số trên đường dẫn hoặc yêu cầu để xem hóa đơn, hợp đồng của phòng khác | 2 | 3 | 6 | Cao | Kiểm tra quyền theo phòng ở máy chủ cho **mọi** yêu cầu; test case riêng | R-02, T-4, AC-29-04, NFR-19 |
| RK-02 | Lộ CCCD, dữ liệu cá nhân: phản hồi trả thừa trường, file xuất, bản demo dùng dữ liệu thật | 2 | 3 | 6 | Cao | Lọc trường theo vai trò; nhật ký xem, xuất; chỉ dùng dữ liệu giả | R-03, NFR-22…NFR-25 |
| RK-03 | Chiếm tài khoản: mật khẩu yếu, đoán mật khẩu, quên đăng xuất trên máy dùng chung | 2 | 3 | 6 | Cao | Chính sách mật khẩu; giới hạn đăng nhập sai; hết phiên | R-09, R-17, NFR-15…NFR-18 |
| RK-04 | Bí mật cấu hình bị đưa lên repo | 2 | 3 | 6 | Cao | Biến môi trường; rà soát trong pull request; đổi bí mật ngay nếu bị lộ | NFR-21 |
| RK-05 | Người kiêm nhiều vai trò tự duyệt điều chỉnh hoặc hủy thanh toán của mình | 2 | 2 | 4 | TB | Quy tắc "người gửi không tự duyệt" | R-04, T-5, D-16 |
| RK-06 | Lỗ hổng web phổ biến: chèn mã qua ô nhập liệu, giả mạo yêu cầu từ trang khác, cấu hình chia sẻ tài nguyên khác nguồn quá rộng | 2 | 3 | 6 | Cao | Kiểm tra dữ liệu vào ở máy chủ; dùng cơ chế bảo vệ có sẵn của framework; có mục bảo mật trong danh sách rà soát pull request | NFR-19 |

### 4.2. Nghiệp vụ

| ID | Rủi ro | XS | TĐ | Điểm | Mức | Giảm thiểu | Liên quan |
|---|---|---|---|---|---|---|---|
| RK-07 | Tính sai hóa đơn: sai đơn giá hiệu lực, số người ở, chỉ số, làm tròn | 2 | 3 | 6 | Cao | Có bước xem trước; ví dụ tính tay P101 làm chuẩn; kiểm thử tự động cho quy tắc tính | AC-15-01…09, NFR-38 |
| RK-08 | Ghi nhận thanh toán trùng hoặc vượt số nợ do thao tác đồng thời hoặc bấm hai lần | 2 | 3 | 6 | Cao | Kiểm tra số còn nợ trong giao dịch; chống gửi lặp | T-1, BR-33, NFR-07, NFR-10 |
| RK-09 | Sửa hoặc xóa dữ liệu tiền không để lại dấu vết | 1 | 3 | 3 | TB | Không có chức năng sửa, xóa; điều chỉnh, hủy có duyệt; nhật ký | BR-25, BR-31, BR-36, NFR-09 |
| RK-10 | Mặc định tạm của Q-48…Q-60 khác kỳ vọng khi demo, phải làm lại | 2 | 2 | 4 | TB | Chốt câu hỏi liên quan ở Planning của sprint làm story đó; đã chốt toàn bộ ngày 01/12/2026 | R-06 |
| RK-11 | Người thuê bị tính quá hạn khi không nhận được thông báo | 1 | 2 | 2 | Thấp | Hóa đơn luôn xem được trên cổng; không có phí phạt ở phiên bản này | T-2 |

### 4.3. Dữ liệu và vận hành

| ID | Rủi ro | XS | TĐ | Điểm | Mức | Giảm thiểu | Liên quan |
|---|---|---|---|---|---|---|---|
| RK-12 | Mất dữ liệu: không có sao lưu, hoặc sao lưu không khôi phục được | 1 | 3 | 3 | TB | Supabase gói miễn phí không sao lưu tự động: sao lưu bằng `pg_dump` ra ngoài Supabase trước các mốc quan trọng (tác vụ hằng ngày chưa làm); chạy thử khôi phục trước khi nộp | NFR-12, NFR-13 |
| RK-13 | Dữ liệu mẫu thiếu hoặc không nhất quán, demo không chạy trọn luồng | 2 | 2 | 4 | TB | Bộ dữ liệu mẫu (20 phòng, 3 tháng) có người phụ trách, được kiểm tra theo luồng demo | [QĐ Q-39, Q-46] |
| RK-14 | Sai múi giờ làm sai "hôm nay", hạn thanh toán, kỳ hóa đơn | 2 | 2 | 4 | TB | Quy ước giờ Việt Nam ở mọi nơi; test case quanh nửa đêm và ngày cuối tháng | BR-30, `04` mục 5 |

### 4.4. Phụ thuộc bên ngoài

| ID | Rủi ro | XS | TĐ | Điểm | Mức | Giảm thiểu | Liên quan |
|---|---|---|---|---|---|---|---|
| RK-15 | Gói hosting miễn phí bị giới hạn: ứng dụng "ngủ", hết dung lượng, đổi chính sách, demo lỗi | 2 | 2 | 4 | TB | Supabase tạm dừng dự án sau 7 ngày ít hoạt động: dùng thử ứng dụng thường xuyên để giữ dự án hoạt động (tác vụ `pg_dump` hằng ngày chưa làm); khởi động ứng dụng trước giờ demo; có phương án chạy trên máy cá nhân | R-10 |

### 4.5. Dự án

| ID | Rủi ro | XS | TĐ | Điểm | Mức | Giảm thiểu | Liên quan |
|---|---|---|---|---|---|---|---|
| RK-16 | Phạm vi vượt năng lực: 13 story Must (62 SP), 4 tuần lập trình, phần lớn thành viên chưa biết code | 3 | 3 | **9** | Cao | Chỉ cam kết Must; thứ tự cắt giảm; đo velocity ở Sprint 2 | R-01, `PrioritizedBacklog.md` mục 4 |
| RK-17 | Thành viên học TypeScript, NestJS, Next.js chậm hơn dự kiến | 3 | 2 | 6 | Cao | Sprint 1 có luồng đào tạo; ghép cặp có người đã biết lập trình; bài luyện tập bắt buộc | `SprintPlan.md` |
| RK-18 | Xung đột mã khi 8 người cùng làm | 2 | 2 | 4 | TB | Chia việc theo module (`04` mục 3); pull request nhỏ; review bắt buộc | NFR-37 |
| RK-19 | Tài liệu phân tích, thiết kế lệch với mã khi yêu cầu thay đổi | 2 | 2 | 4 | TB | Cập nhật tài liệu là một mục của Definition of Done; dùng ma trận truy vết (`09`) | Không |

---

## 5. Tổng hợp

| Mức | Số rủi ro | Rủi ro |
|---|---|---|
| Cao | 9 | RK-01, 02, 03, 04, 06, 07, 08, 16, 17 |
| Trung bình | 9 | RK-05, 09, 10, 12, 13, 14, 15, 18, 19 |
| Thấp | 1 | RK-11 |
| **Tổng** | **19** | |

**Năm rủi ro cần xử lý sớm nhất**:
1. **RK-16** (9): phạm vi so với năng lực. Xử lý bằng **kế hoạch**: chỉ Must, thứ tự cắt giảm.
2. **RK-01**: người thuê xem dữ liệu phòng khác. Xử lý bằng **quyết định thiết kế**: kiểm tra quyền theo phòng ở máy chủ.
3. **RK-07**: tính sai hóa đơn. Xử lý bằng **AC có ví dụ số** và kiểm thử tự động.
4. **RK-08**: thanh toán trùng, vượt. Xử lý bằng **giao dịch** và chống gửi lặp.
5. **RK-17**: học công nghệ chậm. Xử lý bằng **Sprint 1** đào tạo và ghép cặp.

Rủi ro "chọn sai nền tảng" và "thiếu dữ liệu ban đầu" không còn vì Q-41, Q-39 đã trả lời. Rủi ro lớn nhất là **bảo mật internet** (RK-01…RK-06).

---

## 6. Hiện trạng (11/12/2026)

| Nhóm | Đã làm | Còn thiếu |
|---|---|---|
| Xác thực, phiên | Mật khẩu băm bcrypt; chặn đăng nhập khi sai 5 lần trong 15 phút theo tên đăng nhập và IP; phiên bằng cookie HttpOnly, thu hồi phiên khi khóa tài khoản, đặt lại, đổi mật khẩu | |
| Phân quyền | Kiểm tra vai trò ở máy chủ cho mọi endpoint; người thuê chỉ truy cập dữ liệu của hợp đồng mình (RK-01); chặn tự duyệt; chỉ người gửi rút lại được phiếu | |
| Dữ liệu cá nhân | Lọc trường theo vai trò; ghi nhật ký xem, xuất; ẩn dữ liệu người đã rời đi sau 1 năm | |
| Bí mật cấu hình | Đọc từ biến môi trường; API báo lỗi khi khởi động ở production nếu còn tài khoản dùng mật khẩu mẫu của dữ liệu thử | |
| Vận hành | Bản triển khai Vercel, Railway, Supabase; CI GitHub Actions chạy lint, tsc, unit test, build, e2e cho mọi pull request; nhánh `dev`, `main` chỉ nhận thay đổi qua pull request | **Sao lưu tự động** ra ngoài Supabase chưa làm (RK-12, RK-15); CI chưa là điều kiện bắt buộc trước khi gộp |

Lần rà soát bảo mật ngày 11/12/2026 cho phần rút lại phiếu, hủy phiếu hoàn tiền, thông báo duyệt phiếu không phát hiện lỗ hổng mức cao hoặc trung bình; các lần rà trước ghi ở báo cáo dự án (`report/project-report/report.md`), mục 5.8.
