# 10 – Khuyến nghị, quyết định và tổng kết

> Mục 9 và 10 của quy trình phân tích. **v0.2 – 27/10/2026**, bài toán chung cư mini cho thuê. **Cập nhật 11/12/2026**: thêm Phần C (hiện trạng).
> File này **không** chuyển sang thiết kế chi tiết hay lập trình.

---

# Phần A – Đề xuất và kế hoạch ở mức phân tích (mục 9)

## A1. Khuyến nghị

| # | Khuyến nghị | Lý do |
|---|---|---|
| K-01 | Quyết định **D-16, D-17** (đã thực hiện 09/11/2026) | Hai điểm từng còn mở ảnh hưởng tới quy tắc nghiệp vụ (R-04, R-05) |
| K-02 | Lập **bảng thuật ngữ**: phòng, hợp đồng, người đứng tên, người ở, khoản thu, đơn giá, kỳ hóa đơn, hóa đơn, dòng hóa đơn, phiếu điều chỉnh, thanh toán, số còn nợ, công nợ | Bảng thuật ngữ là phần bắt buộc của SRS [C7]; tránh dùng lẫn "khoản thu" và "hóa đơn" |
| K-03 | Giữ phạm vi MVP đúng **13 story Must (62 SP)**; chỉ thêm Should khi Must đã xong | RK-16 (điểm 9) |
| K-04 | Làm theo thứ tự phụ thuộc: tài khoản → phòng → người ở → hợp đồng → bảng giá → chỉ số → hóa đơn → thanh toán → công nợ, doanh thu → cổng người thuê | `03-UseCasesAndFlows.md` mục 5 |
| K-05 | Chốt ba nguyên tắc dữ liệu tiền **trước khi thiết kế CSDL**: (a) chụp lại giá trị vào dòng hóa đơn; (b) số còn nợ có một nguồn duy nhất; (c) không sửa, xóa, chỉ điều chỉnh hoặc hủy có duyệt | RK-07, RK-08, RK-09 |
| K-06 | Thiết kế **kiểm tra quyền theo phòng** cho người thuê như một cơ chế chung, không viết riêng từng màn hình | RK-01; có test case cho mọi màn hình của người thuê |
| K-07 | Ghi **nhật ký** ngay từ story đầu tiên có thao tác tiền (Sprint 2) | FR-46 Must; không bổ sung ngược được |
| K-08 | Chọn và **thử triển khai** dịch vụ hosting, CSDL trong Sprint 1 (bằng bài luyện tập, không phải mã dự án) | RK-15; phát hiện giới hạn gói miễn phí sớm |
| K-09 | Làm **mẫu thử giao diện** cho luồng lập hóa đơn, ghi nhận thanh toán, cổng người thuê; đánh giá theo [C7] mục 7.8 | Người dùng chưa quen phần mềm (P8) |
| K-10 | Chuẩn bị **bộ dữ liệu mẫu** theo luồng demo (20 phòng, 3 tháng, có trả một phần, có quá hạn) và ví dụ tính tay P101 | RK-13; dùng làm dữ liệu kiểm thử |

## A2. Quyết định

### Đã quyết định (27/10/2026)

| ID | Quyết định | Kết quả | Câu hỏi |
|---|---|---|---|
| **D-01** | Nền tảng, kiến trúc | Ứng dụng web Next.js + NestJS + PostgreSQL (TypeScript); một máy chủ chia module (`04`) | Q-41, Q-42 |
| **D-02** | Vai trò, ma trận quyền | 5 vai trò, một người nhiều vai trò; ma trận ở `06` mục 2 (xác nhận chi tiết ở Sprint 1) | Q-01, Q-05, Q-45 |
| **D-03** | Người thuê dùng hệ thống | Có: xem hợp đồng, hóa đơn, lịch sử thanh toán; gửi yêu cầu | Q-02 |
| **D-04** | Cách tạo tài khoản | Cấp tài khoản, không tự đăng ký; QL đặt lại mật khẩu | Q-06, Q-07 |
| **D-05** | Đối tượng tính tiền | Hóa đơn theo **phòng**, gắn hợp đồng hiệu lực; người đứng tên chịu trách nhiệm | Q-08, Q-09, Q-11 |
| **D-06** | Danh mục và cách tính phí | Tiền phòng, điện, nước, dịch vụ, gửi xe, phát sinh; bảng giá có ngày hiệu lực | Q-12, Q-13, Q-16, Q-17, Q-40 |
| **D-07** | Khoản thu và kỳ | Khoản thu là loại phí; kỳ hóa đơn theo tháng, có hạn thanh toán | Q-14, Q-18 |
| **D-08** | Thanh toán | Một phần, nhiều lần; tiền mặt, chuyển khoản; ngày không sau hôm nay | Q-21…Q-23, Q-25 |
| **D-09** | Sửa sai dữ liệu tiền | Phiếu điều chỉnh, yêu cầu hủy có QL duyệt; không xóa; nhật ký | Q-19, Q-24 |
| **D-10** | Dữ liệu ban đầu | Dữ liệu mới; nhóm chuẩn bị dữ liệu mẫu | Q-39 |
| **D-11** | Thông báo | Trong ứng dụng (Should); email (Could); SMS, Zalo để sau | Q-26, Q-30 |
| **D-12** | Dữ liệu cá nhân | Chỉ QL xem; nhật ký xem, xuất; ẩn sau 1 năm | Q-36, Q-45 |
| **D-13** | Lịch trình | Tuần 9 → 16; Sprint 0 (1 tuần), Sprint 1 không code (2 tuần), Sprint 2–3 (2 tuần), Sprint 4 (1 tuần); 8 thành viên | Q-47 |
| **D-14** | Chủ đề | **Quản lý chung cư mini cho thuê ASHES**; giảng viên đồng ý; đáp ứng 4 luồng của học phần | Q-01…Q-46 |
| **D-15** | Tiêu chí thành công, vận hành | Demo trọn luồng; lập hóa đơn cả tòa dưới 10 phút; test case Chương 9 đạt; bản triển khai thật, CI, sao lưu hằng ngày | Q-43, Q-46 |
| **D-16** | Tự duyệt (09/11/2026) | Người gửi yêu cầu **không được tự duyệt**; Quản lý khác hoặc Chủ nhà duyệt | BR-25, BR-31 |
| **D-17** | Tài khoản khi hợp đồng kết thúc (09/11/2026) | Chỉ đọc thêm 30 ngày kể từ ngày kết thúc rồi khóa, dù còn nợ hay đã trả hết | BR-04 |
| **D-18** | Nhập hợp đồng (09/11/2026) | Hợp đồng ký giấy trước, QL nhập lên web sau; ngày bắt đầu có thể ở quá khứ hoặc tương lai; phòng chỉ đang thuê từ ngày bắt đầu | BR-11, BR-12 |
| **D-19** | Lịch thu (09/11/2026) | Kế toán lên lịch từng kỳ: tháng thu, ngày thu, hạn thanh toán; không cố định, tùy từng tòa | Q-50 |
| **D-20** | Tháng đầu của hợp đồng (10/11/2026) | Tiền phòng và khoản cố định hằng tháng tính theo số ngày ở; điện nước theo chỉ số bàn giao | Q-49 |
| **D-21** | Gia hạn, chuyển phòng (10/11/2026) | Gia hạn trên hợp đồng đang có theo phụ lục, giữ tài khoản, có thể đổi giá từ ngày gia hạn; chuyển phòng là kết thúc rồi nhập hợp đồng mới | Q-53 |
| **D-22** | Cách tính nước (10/11/2026) | Theo khối (công tơ) | Q-52 |
| **D-23** | CSDL, phiên đăng nhập, ma trận quyền (10/11/2026) | CSDL trên Supabase (NestJS tự xác thực, không dùng Supabase Auth); phiên bằng cookie `HttpOnly`; ma trận quyền 5 vai trò như tài liệu API | Q-41, Q-43 |

### Chờ quyết định

Không còn quyết định nào đang chờ.

## A3. Thứ tự xử lý các điểm còn mở

```mermaid
flowchart LR
    W1["Đầu Sprint 1<br/>K-02<br/>xác nhận ma trận quyền"] --> W2["Đóng Sprint 1 (10/11)<br/>Q-52, Q-53, ma trận quyền,<br/>phiên đăng nhập, Supabase: đã chốt"]
    W2 --> W3["Planning Sprint 3<br/>Q-51, Q-60 (hóa đơn)<br/>Q-57, Q-59 (thanh toán, doanh thu)"]
    W3 --> W4["Khi làm story Should, Could<br/>Q-54, Q-55, Q-56, Q-58"]
```

## A4. Cần hoàn tất trước khi lập trình (cuối Sprint 1)

- [x] Câu hỏi mức Cao đã trả lời (Q-01…Q-47)
- [x] Danh sách MVP đã chốt (13 story Must)
- [x] D-16, D-17 đã quyết định
- [x] Bảng thuật ngữ (K-02)
- [x] Ma trận quyền được nhóm xác nhận (`06` mục 2)
- [x] AC chi tiết cho 10 story Must đang ở dạng rút gọn
- [x] Chỉ tiêu bảo mật tối thiểu được xác nhận: NFR-14…NFR-18, NFR-21
- [x] Thiết kế CSDL, API, kiến trúc được rà soát
- [x] Dịch vụ hosting, CSDL đã thử triển khai (K-08)
- [x] Bộ dữ liệu mẫu và ví dụ tính tay (K-10)

---

# Phần B – Tổng kết (mục 10)

## B1. Những gì đã hiểu rõ

| # | Nội dung | Nguồn |
|---|---|---|
| 1 | Mục đích: phần mềm web cho **một tòa chung cư mini cho thuê**, quản lý phòng, hợp đồng, người ở, hóa đơn tháng, thanh toán, công nợ, thu chi; có cổng cho người thuê | [QĐ Q-01, Q-02, Q-09] |
| 2 | 5 vai trò, một người có thể giữ nhiều vai trò; không có tự đăng ký | [QĐ Q-01, Q-06] |
| 3 | Hóa đơn theo phòng, gắn hợp đồng; khoản thu, đơn giá có ngày hiệu lực; giá trị được chụp lại khi phát hành | [QĐ Q-08, Q-12, Q-13, Q-17] |
| 4 | Thanh toán một phần, nhiều lần; không sửa, xóa tiền; điều chỉnh, hủy có duyệt; nhật ký | [QĐ Q-19, Q-21, Q-24] |
| 5 | Báo cáo bắt buộc: công nợ, doanh thu tháng | [QĐ Q-37] |
| 6 | Bảo vệ dữ liệu cá nhân: chỉ QL xem CCCD; ẩn sau 1 năm | [QĐ Q-36, Q-45] |
| 7 | Bốn luồng của học phần vẫn được giữ: đăng nhập, tạo khoản thu, thu phí, thống kê | [GT][C9]; `BusinessProblem.md` |
| 8 | Nền tảng, triển khai, CI, sao lưu; tiêu chí thành công đo được | [QĐ Q-41…Q-46] |
| 9 | Lịch trình 8 tuần, 8 thành viên, 5 sprint | [QĐ Q-47] |

## B2. Giả định đang sử dụng

| ID | Giả định | File |
|---|---|---|
| A-01 | Quy trình as-is phản ánh đúng cách quản lý chung cư mini thủ công | `BusinessProblem.md` |
| A-02 | Tên tòa và tên ứng dụng là ASHES | `BusinessProblem.md` |
| A-03 | Khoảng 20 phòng, dưới 50 người dùng đồng thời | `BusinessProblem.md`, `02-NonFunctionalRequirements.md` |
| A-04 | Q-48…Q-60 dùng mặc định tạm | `BusinessProblem.md`, `BusinessRules.md` mục 2 |
| – | Năng lực khoảng 10–12 SP một cặp mỗi sprint | `08-FeasibilityAndIssues.md` mục 1.1 |
| – | Giờ Việt Nam cho mọi mốc thời gian; tiền là số nguyên đồng | `04-ConceptualArchitecture.md` mục 5 |
| – | AC-15-04: phòng thiếu chỉ số không được phát hành, các phòng khác vẫn phát hành | `AcceptanceCriteria.md` (R-07) |

## B3. Thiếu hoặc mâu thuẫn còn lại

| # | Vấn đề | R |
|---|---|---|
| 1 | 9 câu để sau đang dùng mặc định tạm | R-06 |
| 2 | Test case "mã khoản thu trùng" của Chương 9 không còn áp dụng | R-08 |
| 3 | Chính sách mật khẩu, phiên, đăng nhập sai chưa được nhóm xác nhận | R-09 |
| 4 | Giới hạn của gói hosting miễn phí chưa kiểm tra | R-10 |

Không còn mâu thuẫn mức High về nghiệp vụ.

## B4. Rủi ro lớn nhất

| # | Rủi ro | Điểm |
|---|---|---|
| 1 | RK-16: phạm vi vượt năng lực | 9 |
| 2 | RK-01: người thuê xem dữ liệu phòng khác | 6 |
| 3 | RK-07: tính sai hóa đơn | 6 |
| 4 | RK-08: thanh toán trùng, vượt | 6 |
| 5 | RK-17: học công nghệ chậm | 6 |

## B5. Quyết định quan trọng cần đưa ra

Không còn quyết định nào đang chờ. D-01…D-19 ở A2.

## B6. Câu hỏi cần trả lời

Không còn câu hỏi mở. Các câu **để sau** (Q-48…Q-60) đã chốt ngày 01/12/2026; Q-61…Q-63 phát sinh khi làm phần phê duyệt và chốt ngày 11/12/2026. Danh sách đầy đủ ở `01-requirement-context/RequirementClarification.md` mục 1.L.

## B7. Đánh giá mức sẵn sàng chuyển sang thiết kế

| Phần | Mức sẵn sàng | Ghi chú |
|---|---|---|
| Mục tiêu, phạm vi | 🟢 **Sẵn sàng** | Đã chốt MVP |
| Tài khoản, phân quyền | 🟢 **Sẵn sàng** | Ma trận quyền đã xác nhận |
| Phòng, người ở, hợp đồng | 🟢 **Sẵn sàng** | Gia hạn, chuyển phòng đã chốt (Q-53) |
| Bảng giá, chỉ số, hóa đơn | 🟢 **Sẵn sàng** | Có AC chi tiết và ví dụ số; Q-51, Q-60 mặc định tạm |
| Thanh toán, công nợ | 🟢 **Sẵn sàng** | Có AC chi tiết; Q-57 mặc định tạm |
| Báo cáo | 🟡 **Một phần** | Doanh thu (Q-59) mặc định tạm; báo cáo Should chưa có AC |
| Cổng người thuê | 🟢 **Sẵn sàng** | AC-29 có kiểm tra quyền theo phòng |
| Yêu cầu, thông báo | 🟡 **Một phần** | Story Should; Q-55 |
| Yêu cầu phi chức năng | 🟡 **Một phần** | 17 NFR là đề xuất, cần nhóm xác nhận |
| Kiến trúc | 🟢 **Sẵn sàng** | Nền tảng đã chọn; còn chọn cách quản lý phiên, nhà cung cấp hosting ở thiết kế |
| Dữ liệu | 🟢 **Sẵn sàng** | 20 thực thể, quy tắc toàn vẹn I-01…I-12 |
| Kế hoạch dự án | 🟡 **Một phần** | Đã có lịch, phân công TV1…TV8; thiếu họ tên thật |

**Kết luận chung**: yêu cầu **đã sẵn sàng** cho thiết kế ở Sprint 1.
- **Bắt đầu ngay**: bảng thuật ngữ; thiết kế CSDL, API theo `05`, `06`; mẫu thử giao diện; test case từ AC.
- **Theo dõi**: các câu để sau được chốt theo lịch ở A3.

---

# Phần C – Hiện trạng (11/12/2026)

| Hạng mục | Hiện trạng |
|---|---|
| Phạm vi | 34 story trong phạm vi đã cài đặt (13 Must, 16 Should, 5 Could); 3 story Won't (US-35…US-37) để phiên bản sau |
| Yêu cầu | 50 yêu cầu chức năng, 39 yêu cầu phi chức năng, 39 quy tắc nghiệp vụ; 63 câu hỏi làm rõ (58 đã trả lời, 5 không áp dụng) |
| Thiết kế, cài đặt | 13 module NestJS, 109 endpoint, 69 mã lỗi; 31 bảng trên Supabase (14 migration); 29 màn hình Next.js cho 5 vai trò |
| Kiểm thử | 307 tiêu chí chấp nhận, 503 test case hộp đen cho 34 story; unit test và 488 kịch bản API đầu cuối đạt toàn bộ |
| Triển khai | Giao diện trên Vercel, API trên Railway, CSDL trên Supabase, gửi thư qua Resend |
| Còn mở | CI tự động, sao lưu tự động ra ngoài Supabase; đối soát chuyển khoản tự động để phiên bản sau |

Thiết kế chi tiết, cài đặt và kết quả kiểm thử nằm ở `report/` (báo cáo `report/project-report/report.md`, đặc tả API, CSDL, user story và test case).
