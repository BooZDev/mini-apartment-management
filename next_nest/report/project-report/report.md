# Báo cáo phân tích và thiết kế phần mềm quản lý chung cư mini cho thuê

**Đề tài**: Phần mềm quản lý chung cư mini cho thuê (chung cư ASHES)

**Nội dung báo cáo**: Phân tích yêu cầu, thiết kế, cài đặt và kiểm thử hệ thống

**Thành viên**

| Họ và tên | MSSV | Vai trò |
|---|---|---|
| Trần Tuấn Anh | 20235266 | Project manager, Scrum master, Backend dev, Frontend dev, Tester |
| Đoàn Minh Hùng | 202416503 | Frontend dev, Tester |
| Nguyễn Tuấn Dũng | 202416460 | Frontend dev, Tester |
| Ngô Đình Ninh | 202416310 | Frontend dev |
| Ngô Minh Quang | 202416593 | Frontend dev, Tester, thiết kế CSDL |
| Dương Tuấn Phong | 202416588 | Frontend dev, Tester |
| Dương Đình Thanh | 202416350 | Frontend dev, Tester |
| Phí Vũ Trung Kiên | 202416538 | Frontend dev, Tester |

Hà Nội, tháng 12 năm 2026

<<<PAGEBREAK>>>

## Lời mở đầu

Báo cáo trình bày kết quả phân tích yêu cầu, thiết kế, cài đặt và kiểm thử của phần mềm quản lý chung cư mini cho thuê ASHES. Phần mềm giúp chủ nhà và nhân viên vận hành quản lý phòng, hợp đồng, người ở, bảng giá, chỉ số điện nước, hóa đơn tháng, thanh toán, công nợ và báo cáo; đồng thời cho người thuê tự tra cứu hóa đơn, hợp đồng và gửi yêu cầu qua một cổng riêng.

Nội dung được tổ chức theo trình tự của quy trình phát triển phần mềm: tổng quan đề tài (chương 1), phân tích yêu cầu (chương 2), thiết kế hệ thống gồm kiến trúc, dữ liệu, giao diện lập trình, bảo mật và giao diện người dùng (chương 3), cài đặt (chương 4), thiết kế và kết quả kiểm thử (chương 5), và đánh giá kết quả (chương 6).

Các tên bảng, tên cột, tên API, tên trường dữ liệu và giá trị liệt kê được giữ bằng tiếng Anh để thống nhất với mã nguồn; phần mô tả viết bằng tiếng Việt.

## Chương 1. Tổng quan đề tài

### 1.1. Bối cảnh

ASHES là một tòa **chung cư mini cho thuê**: chủ nhà sở hữu cả tòa, chia thành các phòng cho thuê theo hợp đồng, giao việc vận hành cho quản lý và việc thu chi cho kế toán. Dự án xây dựng phần mềm quản lý cho tòa ASHES, giúp chủ nhà và nhân viên quản lý phòng, hợp đồng, người ở, bảng giá, hóa đơn, thanh toán và báo cáo trên một hệ thống chung, đồng thời cho người thuê tự tra cứu qua một cổng riêng. Tên ASHES dùng chung cho tòa nhà và ứng dụng.

Phần mềm có bốn luồng nghiệp vụ chính:

Bảng 1.1: Các luồng nghiệp vụ chính của chung cư ASHES

| Luồng nghiệp vụ | Nội dung trong chung cư ASHES |
|---|---|
| Đăng nhập | Đăng nhập; tài khoản do Quản trị hệ thống và Quản lý cấp, không có tự đăng ký |
| Tạo khoản thu | Chủ nhà thiết lập bảng giá các khoản thu; Quản lý lập hóa đơn tháng cho các phòng |
| Thu phí | Kế toán ghi nhận thanh toán cho hóa đơn, cho phép trả một phần |
| Thống kê | Công nợ theo phòng, doanh thu theo tháng, thu chi và lợi nhuận |

### 1.2. Hiện trạng và vấn đề

Phần mềm bắt đầu với dữ liệu mới, không chuyển dữ liệu cũ. Bảng dưới mô tả cách một chung cư mini thường được quản lý thủ công, làm cơ sở xác định vấn đề cần giải quyết.

Bảng 1.2: Quy trình quản lý thủ công hiện nay

| Bước | Cách làm thủ công |
|---|---|
| Cho thuê | Ký hợp đồng giấy, ghi người ở vào sổ hoặc Excel |
| Cuối kỳ | Đi ghi chỉ số điện, nước từng phòng; tính tiền bằng tay hoặc Excel; nhắn tin báo tiền cho từng phòng |
| Thu tiền | Nhận tiền mặt hoặc chuyển khoản, đánh dấu vào sổ |
| Đối soát | Đối chiếu sao kê ngân hàng với sổ; tìm phòng còn nợ |
| Báo cáo | Chủ nhà tự cộng doanh thu, chi phí để biết lãi lỗ |
| Sự cố | Người thuê gọi điện hoặc nhắn tin báo hỏng, dễ bị quên |

Từ đó nhóm xác định các vấn đề chính:

Bảng 1.3: Các vấn đề của cách quản lý hiện tại

| Mã | Vấn đề |
|---|---|
| P1 | Quản lý thủ công bằng sổ, Excel cho hiệu quả thấp |
| P2 | Tính tiền điện, nước, dịch vụ theo người mỗi tháng dễ sai và mất thời gian |
| P3 | Khó biết phòng nào còn nợ, nợ bao nhiêu, quá hạn bao lâu |
| P4 | Người thuê không tự tra được hóa đơn, lịch sử thanh toán, hợp đồng |
| P5 | Chủ nhà không có số liệu doanh thu, chi phí, lợi nhuận tức thời |
| P6 | Sửa tay số liệu tiền không để lại dấu vết |
| P7 | Yêu cầu sửa chữa, phản ánh bị thất lạc |
| P8 | Người dùng chưa quen phần mềm, cần giao diện đơn giản |

### 1.3. Mục tiêu

Bảng 1.4: Mục tiêu của dự án

| Mã | Mục tiêu |
|---|---|
| G1 | Lập hóa đơn tháng cho cả tòa nhanh và đúng, theo bảng giá và chỉ số điện nước |
| G2 | Biết ngay công nợ của từng phòng và các hóa đơn quá hạn |
| G3 | Người thuê tự xem hóa đơn, hợp đồng, lịch sử thanh toán và gửi yêu cầu trực tuyến |
| G4 | Chủ nhà có số liệu doanh thu, chi phí, lợi nhuận và tỷ lệ lấp đầy |
| G5 | Dữ liệu tiền minh bạch: không sửa, xóa ngầm; mọi điều chỉnh đều có duyệt và nhật ký |

### 1.4. Phạm vi

**Phiên bản tối thiểu (MVP)**: đăng nhập và phân quyền 5 vai trò; quản lý phòng, người ở, hợp đồng; bảng giá có ngày hiệu lực; ghi chỉ số điện nước; lập và phát hành hóa đơn tháng; ghi nhận thanh toán (cho trả một phần); công nợ; doanh thu theo tháng; người thuê xem hóa đơn và lịch sử thanh toán.

**Trong phạm vi, sau MVP**: gia hạn, kết thúc và thanh lý hợp đồng (cấn trừ tiền cọc); thu tiền phòng trước theo chu kỳ nhiều tháng; phiếu điều chỉnh hóa đơn, yêu cầu hủy thanh toán, phiếu thay công tơ và yêu cầu hủy phiếu hoàn tiền có duyệt (người gửi rút lại được khi còn chờ duyệt); phiếu hoàn tiền trả thừa; khoản chi và báo cáo lợi nhuận; yêu cầu sửa chữa, phản ánh, thay đổi người ở; thông báo trong ứng dụng; nhật ký; tỷ lệ lấp đầy; tìm kiếm không dấu; xuất Excel; email.

**Ngoài phạm vi phiên bản này**: thanh toán trực tuyến; phí phạt trễ hạn; thông báo qua SMS, Zalo; khoản đóng góp tự nguyện; quản lý nhiều tòa; nhập dữ liệu cũ.

### 1.5. Các bên liên quan

Bảng 1.5: Các bên liên quan

| Bên liên quan | Vai trò với hệ thống | Nhu cầu chính |
|---|---|---|
| Chủ nhà | Người dùng, người ra quyết định | Bảng giá; doanh thu, chi phí, lợi nhuận, công nợ; duyệt điều chỉnh, hủy thanh toán, hủy phiếu hoàn, thay công tơ |
| Quản lý | Người vận hành chính | Phòng, người ở, hợp đồng, chỉ số, hóa đơn; xử lý yêu cầu; duyệt điều chỉnh, hủy thanh toán, hủy phiếu hoàn |
| Kế toán | Người dùng tài chính | Lên lịch kỳ thu; ghi nhận thanh toán; lập phiếu điều chỉnh; công nợ; khoản chi |
| Người thuê | Người dùng bên ngoài, truy cập từ xa | Xem hợp đồng, hóa đơn, lịch sử thanh toán; gửi yêu cầu |
| Quản trị hệ thống | Người dùng kỹ thuật | Tài khoản nhân viên, vai trò |
| Cơ quan công an địa phương | Bên ngoài | Thông tin khai báo tạm trú của người ở khi cần |
| Nhóm phát triển | Phát triển, bảo trì | Hoàn thành sản phẩm đúng hạn, bàn giao tài liệu |

### 1.6. Ràng buộc

Bảng 1.6: Ràng buộc của dự án

| Loại | Ràng buộc |
|---|---|
| Nền tảng | Ứng dụng web: Next.js (giao diện), NestJS (máy chủ ứng dụng), PostgreSQL trên Supabase (CSDL), viết bằng TypeScript; dùng được trên điện thoại |
| Triển khai | Có bản triển khai thật trên internet; CI chạy kiểm thử tự động |
| Quy trình | Agile, khung Scrum |
| Thời gian | Hạn nộp 20/12/2026 |
| Nhân lực | 8 thành viên, phần lớn mới học lập trình |
| Dữ liệu cá nhân | Chỉ Quản lý xem CCCD; việc xem, xuất dữ liệu cá nhân được ghi nhật ký |

### 1.7. Tiêu chí thành công

1. Chạy trọn luồng: tạo phòng, nhập hợp đồng, lập hóa đơn, ghi nhận thanh toán, xem công nợ.
2. Lập hóa đơn tháng cho cả tòa (gồm ghi chỉ số) trong dưới 10 phút thao tác.
3. Toàn bộ test case của các luồng nghiệp vụ chính (đăng nhập, tạo khoản thu, thu phí) đều đạt.
4. Có bản triển khai thật truy cập được qua internet.

### 1.8. Phương pháp thực hiện

Dự án áp dụng mô hình Agile với khung Scrum. Các bước thực hiện như sau, mỗi bước dùng kết quả của bước trước:

Bảng 1.7: Các bước thực hiện và kết quả

| Bước | Kết quả |
|---|---|
| 1. Bối cảnh nghiệp vụ | Hiện trạng, vấn đề, mục tiêu, phạm vi, ràng buộc (chương 1) |
| 2. Làm rõ yêu cầu | Danh sách câu hỏi gửi nhóm và quyết định; từ đó lập quy tắc nghiệp vụ (mục 2.2) |
| 3. User story và ưu tiên | Product backlog có mức MoSCoW và story point (mục 2.11) |
| 4. Tiêu chí chấp nhận | Tiêu chí dạng Given, When, Then có dữ liệu ví dụ cụ thể (mục 2.12) |
| 5. Phân tích hệ thống | Tác nhân, use case, luồng hoạt động, trạng thái, yêu cầu chức năng và phi chức năng (chương 2) |
| 6. Thiết kế | Kiến trúc, module, lớp phân tích, biểu đồ trình tự, CSDL, API, bảo mật, triển khai, giao diện (chương 3) |
| 7. Thiết kế kiểm thử | Bảng quyết định và test case hộp đen sinh từ tiêu chí chấp nhận (chương 5) |
| 8. Cài đặt | Giao diện web nối với API, chia theo màn hình và vai trò (chương 4) |
| 9. Kiểm thử | Unit test và kịch bản API đầu cuối chạy tự động; test case giao diện chạy bằng kịch bản điều khiển trình duyệt; kiểm thử hộp trắng cho chức năng nhiều nhánh (chương 5) |
| 10. Triển khai | Giao diện trên Vercel, API trên Railway, CSDL trên Supabase (mục 3.10) |

### 1.9. Thuật ngữ

Bảng 1.8: Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| Phòng | Một căn hộ mini cho thuê trong tòa; có mã phòng, tầng, diện tích, giá niêm yết |
| Hợp đồng | Hợp đồng thuê phòng đã ký trên giấy, được Quản lý nhập lại lên hệ thống |
| Người đứng tên | Người ký hợp đồng, chịu trách nhiệm thanh toán, được cấp tài khoản người thuê |
| Người ở | Người sống trong phòng theo hợp đồng, gồm người đứng tên và người ở cùng |
| Phụ lục gia hạn | Văn bản kéo dài thời hạn hợp đồng, có thể kèm giá thuê mới |
| Khoản thu | Một loại phí: tiền phòng, điện, nước, vệ sinh, wifi, gửi xe… |
| Đơn giá có hiệu lực | Mức giá của khoản thu áp dụng từ một ngày nhất định |
| Dịch vụ đăng ký | Khoản thu tùy chọn (wifi, gửi xe) mà hợp đồng đăng ký sử dụng, kèm số lượng |
| Kỳ hóa đơn | Một tháng thu tiền (`YYYY-MM`), có ngày thu và hạn thanh toán do Kế toán lên lịch |
| Ngày chốt | Ngày dùng để chọn đơn giá và số người của một phòng trong kỳ: ngày muộn hơn giữa ngày đầu tháng thu và ngày bắt đầu hợp đồng |
| Chỉ số bàn giao | Chỉ số công tơ điện, nước ghi trên biên bản nhận phòng; là chỉ số cũ của kỳ đầu tiên |
| Khoản phát sinh | Khoản tiền nhập tay cho một phòng trong kỳ, trước khi phát hành |
| Bản xem trước | Kết quả tính hóa đơn của cả kỳ, chưa lưu |
| Phát hành | Lưu hóa đơn chính thức cho phòng và gửi thông báo cho người thuê |
| Phiếu điều chỉnh | Phiếu cộng hoặc trừ tiền của hóa đơn đã phát hành, cần duyệt |
| Số còn nợ | Tổng phải trả (gồm điều chỉnh đã duyệt) trừ tổng đã trả (không tính thanh toán đã hủy) |
| Công nợ | Tổng số còn nợ của các hóa đơn, tính theo hợp đồng và hiển thị theo phòng |
| Back-office | Khu vực giao diện dành cho nhân viên: Quản trị, Chủ nhà, Quản lý, Kế toán |
| Cổng người thuê | Khu vực giao diện dành cho người thuê, ưu tiên điện thoại |
| QT, CN, QL, KT, NT | Viết tắt của Quản trị hệ thống, Chủ nhà, Quản lý, Kế toán, Người thuê |

### 1.10. Tổ chức nhóm và kế hoạch thực hiện

Nhóm gồm 8 thành viên (Bảng 1.10), làm theo Scrum từ 26/10 đến 20/12/2026, chia ba sprint và một tuần dự phòng.

Bảng 1.9: Kế hoạch và kết quả các sprint

| Sprint | Thời gian | Mục tiêu | Kết quả |
|---|---|---|---|
| Sprint 1: Thiết kế | 28/10 đến 10/11 | Tiêu chí chấp nhận chi tiết, thiết kế giao diện, CSDL, API, test case hộp đen | Xong 5/6 việc đúng hạn; thiết kế giao diện xong ở tuần đầu Sprint 2 |
| Sprint 2: Lập trình vòng 1 | 11/11 đến 29/11 | Tài khoản, phòng, người ở, hợp đồng, bảng giá | Xong 7/7 story cam kết (32 story point), làm thêm 5 story; tốc độ 42 story point |
| Sprint 3: Lập trình vòng 2 | 30/11 đến 13/12 | 19 story cam kết (77 story point): chỉ số, hóa đơn, thanh toán, báo cáo, cổng người thuê; bản triển khai | Cài đặt đủ 19 story cam kết và 3 story mức Could (US-21, US-28, US-34); toàn bộ unit test và kịch bản API đạt (mục 5.7) |
| Dự phòng | 14/12 đến 20/12 | Trình bày, sửa lỗi phát sinh, bàn giao | |

Biểu đồ Gantt dưới đây thể hiện các việc chính và các mốc của từng sprint. Việc thiết kế giao diện được vẽ theo thời gian thực tế, kéo sang tuần đầu Sprint 2.

![Hình 1.1: Biểu đồ Gantt kế hoạch thực hiện dự án](images/gantt-ke-hoach.png)

Bảng 1.10: Thành viên và vai trò

| Họ và tên | MSSV | Vai trò |
|---|---|---|
| Trần Tuấn Anh | 20235266 | Project manager, Scrum master, Backend dev, Frontend dev, Tester |
| Đoàn Minh Hùng | 202416503 | Frontend dev, Tester |
| Nguyễn Tuấn Dũng | 202416460 | Frontend dev, Tester |
| Ngô Đình Ninh | 202416310 | Frontend dev |
| Ngô Minh Quang | 202416593 | Frontend dev, Tester, thiết kế CSDL |
| Dương Tuấn Phong | 202416588 | Frontend dev, Tester |
| Dương Đình Thanh | 202416350 | Frontend dev, Tester |
| Phí Vũ Trung Kiên | 202416538 | Frontend dev, Tester |

Vai trò ghi theo phần việc mỗi người đã làm trong lịch sử commit: Backend dev viết API và CSDL; Frontend dev làm màn hình; Tester viết unit test, chạy test case và ghi kết quả. Mỗi thành viên tự viết đặc tả và test case cho story mình làm.

Nhịp làm việc gồm họp lập kế hoạch đầu sprint, cập nhật hằng ngày 15 phút (hoặc bằng tin nhắn), demo cuối sprint và họp rút kinh nghiệm. Một story lập trình được coi là xong khi:

1. Đạt toàn bộ tiêu chí chấp nhận của story.
2. Mã vào nhánh tích hợp qua pull request được người phụ trách duyệt, gồm các mục bảo mật: kiểm tra quyền ở máy chủ, không có bí mật trong mã.
3. Người kiểm thử khác người làm story đã chạy test case và ghi kết quả.
4. Tuân thủ quy ước mã (mục 4.5) và chạy được trên bản triển khai.
5. Tài liệu được cập nhật nếu story làm thay đổi yêu cầu hoặc thiết kế.

### 1.11. Quản lý cấu hình

Toàn bộ mã nguồn và tài liệu nằm trong một kho Git trên GitHub:

Bảng 1.11: Cấu trúc kho mã nguồn

| Thư mục | Nội dung |
|---|---|
| `next_nest/apis/` | Máy chủ NestJS: mã nguồn `src/`, unit test và kịch bản API `test/`, script `scripts/` (CSDL thử, dữ liệu mẫu, kiểm tra quy ước mã) |
| `next_nest/client/` | Giao diện Next.js |
| `next_nest/supabase/` | Migration CSDL đánh số theo thời gian, cấu hình Supabase CLI |
| `next_nest/report/` | Tài liệu bàn giao: đặc tả API (`api/`), CSDL (`db/`), user story và test case (`us/`), thiết kế giao diện (`ui-ux/`), báo cáo này (`project-report/`) |
| `next_nest/docs/` | Tài liệu làm việc: bối cảnh và làm rõ yêu cầu, phân tích hệ thống, kế hoạch sprint |
| `next_nest/docker-compose.yml` | Chạy API và giao diện bằng Docker trên máy |

Bảng 1.12: Quy ước quản lý cấu hình

| Quy ước | Nội dung |
|---|---|
| Nhánh | `main` là bản nộp; `dev` là nhánh tích hợp; mỗi user story một nhánh tách từ `dev`. Nhánh `main`, `dev` đã khóa: mọi thay đổi phải qua pull request, chỉ gộp bằng merge commit, không xóa nhánh, không force push |
| Gộp nhánh | Kiểm tra xung đột, đối chiếu đặc tả, chạy kiểm tra kiểu, quy ước mã, unit test và thử giao diện rồi mới gộp bằng `merge --no-ff` để giữ nguyên commit của thành viên |
| Commit | Dạng `loại(phạm vi): nội dung`, ví dụ `feat(us-21): ...`, `fix(ui): ...`, `test(us-04): ...`, `docs(report): ...` |
| CSDL | Mỗi thay đổi lược đồ là một migration mới; không sửa migration đã chạy |
| Bí mật | File `.env` không đưa lên kho; kho chỉ có `.env.example` không chứa giá trị thật |

## Chương 2. Phân tích yêu cầu

### 2.1. Tác nhân

Bảng 2.1: Tác nhân của hệ thống

| Tác nhân | Loại | Mô tả |
|---|---|---|
| Quản trị hệ thống (QT) | Chính | Tạo tài khoản nhân viên, gán vai trò, khóa và mở khóa tài khoản |
| Chủ nhà (CN) | Chính | Thiết lập bảng giá; xem báo cáo tài chính, công nợ, nhật ký; duyệt điều chỉnh, hủy thanh toán, hủy phiếu hoàn và phiếu thay công tơ |
| Quản lý (QL) | Chính | Quản lý phòng, người ở, hợp đồng; ghi chỉ số, lập phiếu thay công tơ; lập và phát hành hóa đơn; xử lý yêu cầu; duyệt điều chỉnh, hủy thanh toán, hủy phiếu hoàn |
| Kế toán (KT) | Chính | Lên lịch kỳ thu; ghi nhận thanh toán; lập phiếu điều chỉnh, phiếu hoàn tiền, gửi yêu cầu hủy thanh toán, hủy phiếu hoàn; công nợ; khoản chi |
| Người thuê (NT) | Chính, bên ngoài | Xem dữ liệu của phòng mình; gửi yêu cầu sửa chữa, thay đổi người ở |
| Tác vụ định kỳ | Phụ, nội bộ | Lập hóa đơn tiền phòng theo chu kỳ; gửi nhắc sắp hạn, báo quá hạn; ẩn dữ liệu cá nhân quá 1 năm; gửi thư thông báo |
| Dịch vụ gửi email | Phụ, bên ngoài | Gửi thông báo qua email khi người dùng có email (mức Could) |

Một nhân viên có thể giữ nhiều vai trò; quyền của người đó là hợp các vai trò. Tài khoản người thuê chỉ có vai trò Người thuê. Người gửi phiếu điều chỉnh, phiếu thay công tơ, yêu cầu hủy thanh toán hoặc yêu cầu hủy phiếu hoàn không được tự duyệt phiếu của mình.

### 2.2. Quy tắc nghiệp vụ

**Tài khoản, phân quyền**

Bảng 2.2: Quy tắc nghiệp vụ về tài khoản, phân quyền

| Mã | Quy tắc |
|---|---|
| BR-01 | Mọi chức năng chỉ dùng được sau khi đăng nhập |
| BR-02 | Có 5 vai trò; một người có thể giữ nhiều vai trò |
| BR-03 | Không có tự đăng ký. Quản trị hệ thống tạo tài khoản nhân viên; Quản lý tạo tài khoản người thuê khi nhập hợp đồng |
| BR-04 | Khi hợp đồng kết thúc, tài khoản người thuê chỉ đọc trong 30 ngày kể từ ngày kết thúc (đăng nhập, xem; không gửi yêu cầu), sau đó bị khóa |
| BR-05 | Sai tên đăng nhập hoặc sai mật khẩu đều trả cùng một thông báo "Tài khoản hoặc mật khẩu không chính xác" |
| BR-06 | Quên mật khẩu: Quản lý đặt lại, trừ tài khoản Quản trị hệ thống và Chủ nhà (do Quản trị hệ thống đặt lại) |
| BR-07 | Người thuê chỉ xem dữ liệu của phòng mình; được gửi yêu cầu sửa chữa, phản ánh, thay đổi người ở |
| BR-08 | Kế toán chỉ truy cập dữ liệu tài chính; chỉ thấy tên người thuê và số phòng |
| BR-09 | Chỉ Quản lý xem CCCD và thông tin cá nhân; Chủ nhà xem số liệu tổng hợp |

**Phòng, người ở, hợp đồng**

Bảng 2.3: Quy tắc nghiệp vụ về phòng, người ở, hợp đồng

| Mã | Quy tắc |
|---|---|
| BR-10 | Hệ thống quản lý một tòa. Phòng có mã, tầng, diện tích, giá niêm yết, trạng thái trống, đang thuê hoặc bảo trì |
| BR-11 | Thời gian các hợp đồng của một phòng không được giao nhau. Hợp đồng có ngày bắt đầu trong tương lai thì phòng chỉ chuyển đang thuê từ ngày bắt đầu |
| BR-12 | Hợp đồng được ký giấy trước, Quản lý nhập lên hệ thống sau: số hợp đồng giấy (nếu có), ngày ký, phòng, người đứng tên, ngày bắt đầu, ngày kết thúc, tiền cọc, giá thuê, chỉ số bàn giao. Gia hạn ghi trên chính hợp đồng theo phụ lục (có thể đổi giá thuê), giữ nguyên tài khoản người thuê. Chuyển phòng là kết thúc hợp đồng cũ và nhập hợp đồng mới |
| BR-13 | Người đứng tên chịu trách nhiệm thanh toán; người ở cùng được ghi trong danh sách người ở |
| BR-14 | Thông tin người ở gồm họ tên, ngày sinh, giới tính, quê quán, SĐT, CCCD, quan hệ với người đứng tên, ngày vào ở, ngày rời đi. Bắt buộc: họ tên, ngày sinh, quê quán, CCCD |
| BR-15 | Người thuê gửi yêu cầu thay đổi người ở; Quản lý duyệt |
| BR-16 | Hệ thống chỉ ghi nhận tình trạng khai báo tạm trú, không cấp |
| BR-38 | Thanh lý khi kết thúc hợp đồng: Quản lý ghi chỉ số trả phòng và khoản phát sinh; hệ thống lập hóa đơn thanh lý (tiền phòng, khoản cố định cho những ngày chưa có hóa đơn, tính theo ngày; điện nước đến chỉ số trả phòng; khoản phát sinh); tiền cọc cấn trừ vào hóa đơn thanh lý rồi các hóa đơn còn nợ khác, phần còn lại trả người thuê |

**Khoản thu, bảng giá, hóa đơn**

Bảng 2.4: Quy tắc nghiệp vụ về khoản thu, bảng giá, hóa đơn

| Mã | Quy tắc |
|---|---|
| BR-17 | Cách tính: tiền phòng theo hợp đồng; điện theo chỉ số × đơn giá; nước theo khối; dịch vụ theo phòng hoặc theo người; gửi xe theo xe; khoản phát sinh nhập tay. Khoản bắt buộc áp cho mọi hợp đồng; khoản tùy chọn chỉ áp khi hợp đồng đăng ký |
| BR-18 | Chủ nhà thiết lập bảng giá; mỗi mức giá có ngày bắt đầu hiệu lực |
| BR-19 | Đơn giá và số người ở chốt theo thời điểm hiệu lực. Hóa đơn đã phát hành không đổi; thay đổi chỉ áp dụng từ kỳ sau |
| BR-20 | Kỳ hóa đơn theo tháng. Kế toán lên lịch từng kỳ: tháng thu, ngày thu, hạn thanh toán; không cố định đầu hay cuối tháng |
| BR-21 | Hóa đơn lập theo phòng, gắn với hợp đồng; khoản theo người dùng số người đang ở. Tháng đầu của hợp đồng tính tiền phòng và các khoản cố định theo số ngày ở; điện nước theo chỉ số |
| BR-22 | Tính chính xác đến đồng; chỉ tổng hóa đơn làm tròn đến 1.000 đ theo hướng gần nhất |
| BR-23 | Mã hóa đơn do hệ thống tự sinh |
| BR-24 | Tên khoản thu và đơn giá phải hợp lệ; nhập sai thì báo "Hãy nhập vào 1 tên khoản thu hợp lệ!" hoặc "Hãy nhập vào số tiền hợp lệ!" |
| BR-25 | Không sửa, xóa hóa đơn đã phát hành. Sửa sai bằng phiếu điều chỉnh có lý do, do Quản lý hoặc Chủ nhà duyệt; người lập không tự duyệt, được rút lại khi phiếu còn chờ duyệt. Phiếu giảm được làm số phải trả nhỏ hơn số đã trả, phần trả thừa xử lý theo BR-39 |
| BR-26 | Được đóng trước nhiều kỳ tiền phòng: hợp đồng ghi chu kỳ thu tiền phòng từ 1 đến 12 tháng (mặc định 1). Chu kỳ từ 2 tháng thì tiền phòng thu trước ở đầu mỗi chu kỳ bằng hóa đơn tiền phòng riêng; điện nước, dịch vụ vẫn thu hằng tháng. Chu kỳ chỉ đổi khi gia hạn. Kết thúc trước hạn thì hoàn tiền phòng theo điều khoản hợp đồng |

**Thanh toán, công nợ**

Bảng 2.5: Quy tắc nghiệp vụ về thanh toán, công nợ

| Mã | Quy tắc |
|---|---|
| BR-27 | Được trả một phần, nhiều lần. Trạng thái hóa đơn: chưa thanh toán, thanh toán một phần, đã thanh toán; quá hạn khi qua hạn mà chưa trả đủ |
| BR-28 | Người nộp chọn từ danh sách người ở của phòng, hoặc chọn "Khác" và nhập tên |
| BR-29 | Hình thức tiền mặt hoặc chuyển khoản (Kế toán xác nhận thủ công); có biên lai để xem, in |
| BR-30 | Ngày thanh toán không được sau ngày hôm nay |
| BR-31 | Không xóa thanh toán. Muốn hủy: Kế toán gửi yêu cầu kèm lý do, Quản lý hoặc Chủ nhà duyệt; người gửi không tự duyệt, được rút lại khi yêu cầu còn chờ duyệt |
| BR-32 | Công nợ hiển thị theo phòng nhưng tính theo hợp đồng, gồm cả hợp đồng đã kết thúc; nhắc nợ bằng thông báo trong ứng dụng |
| BR-33 | Hóa đơn đã trả đủ thì không nhận thêm thanh toán; không nhận nộp vượt số còn nợ |
| BR-39 | Hóa đơn trả thừa (sau phiếu điều chỉnh giảm đã duyệt) được xử lý bằng phiếu hoàn tiền: trả lại người thuê hoặc cấn trừ vào hóa đơn còn nợ khác của cùng hợp đồng. Phiếu hoàn tiền không sửa, không xóa; lập sai thì hủy theo quy trình như BR-31; hủy phiếu cấn trừ thì khoản cấn trừ ở hóa đơn kia hủy theo |

**Thông báo, báo cáo, dữ liệu**

Bảng 2.6: Quy tắc nghiệp vụ về thông báo, báo cáo, dữ liệu

| Mã | Quy tắc |
|---|---|
| BR-34 | Thông báo trong ứng dụng khi có hóa đơn mới, sắp đến hạn, quá hạn, yêu cầu đã được xử lý; nhân viên được báo khi có phiếu, yêu cầu chờ mình duyệt và khi phiếu mình gửi được duyệt hoặc bị từ chối |
| BR-35 | Báo cáo bắt buộc: doanh thu theo tháng (tiền thực thu), công nợ. Nên có: thu chi lợi nhuận, tỷ lệ lấp đầy, phòng trống, hợp đồng sắp hết hạn |
| BR-36 | Mọi thay đổi về tiền, mọi lần xem hoặc xuất dữ liệu cá nhân đều ghi nhật ký; Chủ nhà xem được nhật ký |
| BR-37 | Dữ liệu tài chính lưu lâu dài; dữ liệu cá nhân của người đã chuyển đi giữ 1 năm rồi được ẩn |

### 2.3. Mô hình hóa nghiệp vụ

#### 2.3.1. Chu kỳ thu tiền hằng tháng

Nghiệp vụ trung tâm của phần mềm là chu kỳ thu tiền diễn ra mỗi tháng, có sự tham gia của Kế toán, Quản lý, người thuê và hệ thống.

![Hình 2.1: Biểu đồ hoạt động nghiệp vụ thu tiền hằng tháng](images/act-nghiep-vu-thang.png)

Diễn giải:

1. Kế toán lên lịch kỳ thu: tháng thu, ngày thu, hạn thanh toán. Lịch mặc định của tòa (ngày thu, số ngày đến hạn) được dùng để điền sẵn.
2. Quản lý ghi chỉ số điện, nước của các phòng đang thuê trên một màn hình nhập nhiều phòng.
3. Quản lý xem trước hóa đơn; hệ thống tính hóa đơn từng phòng. Phòng thiếu chỉ số hoặc thiếu đơn giá được liệt kê để bổ sung.
4. Quản lý phát hành; hệ thống lưu hóa đơn và gửi thông báo cho người thuê.
5. Người thuê xem hóa đơn trên cổng người thuê, trả tiền mặt hoặc chuyển khoản.
6. Kế toán ghi nhận thanh toán; hệ thống cập nhật số còn nợ, trạng thái hóa đơn và tạo biên lai.
7. Hóa đơn chưa trả đủ được nhắc khi sắp hạn và khi quá hạn; Kế toán theo dõi công nợ để đôn đốc.

#### 2.3.2. Vòng đời thuê phòng

Bảng 2.7: Các giai đoạn trong vòng đời thuê phòng

| Giai đoạn | Diễn biến |
|---|---|
| Chuẩn bị | Quản lý tạo phòng với giá niêm yết; Chủ nhà thiết lập khoản thu và đơn giá |
| Ký hợp đồng | Hai bên ký hợp đồng giấy; Quản lý nhập hợp đồng, người đứng tên, người ở cùng, dịch vụ đăng ký, chỉ số bàn giao; hệ thống cấp tài khoản người thuê |
| Đang thuê | Hằng tháng lập hóa đơn và thu tiền; người ở thay đổi qua yêu cầu của người thuê hoặc do Quản lý cập nhật; dịch vụ đăng ký có thể đổi từ một kỳ chưa phát hành |
| Gia hạn | Quản lý ghi phụ lục gia hạn trên chính hợp đồng, có thể kèm giá thuê mới áp dụng từ ngày sau ngày kết thúc cũ |
| Kết thúc | Quản lý thanh lý hợp đồng: ghi ngày trả phòng, chỉ số trả phòng; hệ thống lập hóa đơn thanh lý và cấn trừ tiền cọc; phòng trở về trống; tài khoản người thuê chỉ đọc 30 ngày rồi khóa; công nợ còn lại vẫn được theo dõi theo hợp đồng |
| Chuyển phòng | Kết thúc hợp đồng cũ và nhập hợp đồng mới cho phòng mới |

#### 2.3.3. Phân rã chức năng

![Hình 2.2: Biểu đồ phân rã chức năng](images/phan-ra-chuc-nang.png)

### 2.4. Biểu đồ use case tổng quan

![Hình 2.3: Biểu đồ use case tổng quan](images/uc-tong-quan.png)

"Người dùng" là tác nhân khái quát của cả 5 vai trò; mọi vai trò đều đăng nhập, đăng xuất, đổi mật khẩu, cập nhật thông tin cá nhân và xem thông báo. Danh sách use case:

Bảng 2.8: Danh sách use case

| Mã | Use case | Tác nhân | Mức |
|---|---|---|---|
| UC-01 | Đăng nhập, đăng xuất | Mọi vai trò | Must |
| UC-02 | Quản lý tài khoản nhân viên, vai trò | QT | Must |
| UC-03 | Đổi mật khẩu; cập nhật thông tin cá nhân; đặt lại mật khẩu | Mọi vai trò; QL | Must, Should |
| UC-04 | Quản lý phòng | QL | Must |
| UC-05 | Nhập hợp đồng đã ký giấy | QL | Must |
| UC-06 | Gia hạn, thanh lý hợp đồng | QL | Should |
| UC-07 | Quản lý người ở | QL | Must |
| UC-08 | Gửi, duyệt yêu cầu thay đổi người ở | NT, QL | Should |
| UC-09 | Thiết lập bảng giá | CN | Must |
| UC-10 | Ghi chỉ số điện nước, thay công tơ | QL; CN duyệt phiếu thay | Must |
| UC-11 | Lập và phát hành hóa đơn tháng | KT (lên lịch), QL | Must |
| UC-12 | Điều chỉnh hóa đơn (lập phiếu, duyệt) | KT, QL, CN | Should |
| UC-13 | Ghi nhận thanh toán | KT | Must |
| UC-14 | Hủy thanh toán (yêu cầu, duyệt) | KT, QL, CN | Should |
| UC-15 | Xem công nợ | KT, CN | Must |
| UC-16 | Báo cáo doanh thu, thu chi lợi nhuận, lấp đầy | CN, QL | Must, Should |
| UC-17 | Ghi khoản chi | KT | Should |
| UC-18 | Người thuê xem hóa đơn, thanh toán, hợp đồng | NT | Must, Should |
| UC-19 | Gửi, xử lý yêu cầu sửa chữa, phản ánh | NT, QL | Should |
| UC-20 | Nhận thông báo trong ứng dụng và qua email | Mọi vai trò, tác vụ định kỳ | Should, Could |
| UC-21 | Xem nhật ký | CN | Should |
| UC-22 | Tìm kiếm, xuất dữ liệu | QL, KT, CN | Should, Could |
| UC-23 | Hoàn tiền trả thừa (trả lại hoặc cấn trừ sang hóa đơn khác); hủy phiếu hoàn (yêu cầu, duyệt) | KT; QL, CN duyệt hủy | Should |

### 2.5. Biểu đồ use case phân rã

![Hình 2.4: Use case phân rã: tài khoản và phân quyền](images/uc-tai-khoan.png)

![Hình 2.5: Use case phân rã: quản lý phòng và hợp đồng](images/uc-phong-hop-dong.png)

Nhập hợp đồng luôn kèm việc tạo tài khoản người thuê và kiểm tra không trùng thời gian thuê với hợp đồng khác của phòng; gia hạn cũng kiểm tra điều này để không chồng lên hợp đồng của người thuê kế tiếp. Thanh lý hợp đồng kèm việc lập hóa đơn thanh lý theo chỉ số trả phòng, cấn trừ tiền cọc và chuyển tài khoản người thuê sang chỉ đọc. Chủ nhà và Kế toán được xem danh sách phòng, hợp đồng nhưng không sửa.

![Hình 2.6: Use case phân rã: quản lý người ở](images/uc-nguoi-o.png)

![Hình 2.7: Use case phân rã: bảng giá, chỉ số và hóa đơn](images/uc-hoa-don.png)

![Hình 2.8: Use case phân rã: thanh toán, công nợ và báo cáo](images/uc-thanh-toan-bao-cao.png)

![Hình 2.9: Use case phân rã: cổng người thuê](images/uc-cong-nguoi-thue.png)

### 2.6. Đặc tả chi tiết use case

Các use case dưới đây là những use case chính của bốn luồng nghiệp vụ chính (Bảng 1.1) và của cổng người thuê. Mỗi đặc tả gồm tác nhân, tiền điều kiện, luồng sự kiện chính, luồng thay thế, luồng ngoại lệ và hậu điều kiện.

#### 2.6.1. UC-01 Đăng nhập

Bảng 2.9: Đặc tả UC-01 Đăng nhập

| Mục | Nội dung |
|---|---|
| Mã, tên | UC-01 Đăng nhập |
| Tác nhân chính | Mọi vai trò |
| Tiền điều kiện | Người dùng có tài khoản do Quản trị hệ thống hoặc Quản lý cấp |
| Hậu điều kiện | Có phiên đăng nhập; người dùng thấy đúng các chức năng của mình |

**Luồng sự kiện chính**

Bảng 2.10: Luồng sự kiện chính của UC-01

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 1 | Người dùng | Mở trang đăng nhập, nhập tên đăng nhập và mật khẩu, nhấn Đăng nhập |
| 2 | Hệ thống | Kiểm tra tên đăng nhập có đang bị tạm chặn trên máy này (theo địa chỉ IP) do sai nhiều lần |
| 3 | Hệ thống | So khớp mật khẩu với mật khẩu đã băm của tài khoản |
| 4 | Hệ thống | Kiểm tra trạng thái tài khoản; với người thuê, tính trạng thái từ hợp đồng |
| 5 | Hệ thống | Tạo phiên, đặt cookie phiên, xóa bộ đếm sai, ghi thời điểm đăng nhập |
| 6 | Hệ thống | Chuyển đến giao diện theo hợp các vai trò của tài khoản |

**Luồng thay thế**

Bảng 2.11: Luồng thay thế của UC-01

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 4a | Hệ thống | Người thuê có hợp đồng đã kết thúc chưa quá 30 ngày: đăng nhập ở chế độ chỉ đọc |
| 5a | Hệ thống | Tài khoản được cấp mật khẩu tạm: buộc đổi mật khẩu trước khi dùng chức năng khác |

**Luồng ngoại lệ**

Bảng 2.12: Luồng ngoại lệ của UC-01

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 1a | Hệ thống | Bỏ trống tên đăng nhập hoặc mật khẩu: báo "Vui lòng nhập tên đăng nhập và mật khẩu!" |
| 2a | Hệ thống | Cùng tên đăng nhập sai 5 lần liên tiếp trong 15 phút từ một máy: tạm chặn tên đăng nhập đó trên máy này 15 phút, báo "Bạn đã đăng nhập sai nhiều lần, vui lòng thử lại sau 15 phút"; máy khác vẫn đăng nhập được |
| 3a | Hệ thống | Sai tên đăng nhập hoặc sai mật khẩu: báo "Tài khoản hoặc mật khẩu không chính xác", tăng bộ đếm sai; thời gian phản hồi hai trường hợp như nhau |
| 4b | Hệ thống | Mật khẩu đúng nhưng tài khoản bị khóa: báo "Tài khoản đã bị khóa" |

#### 2.6.2. UC-05 Nhập hợp đồng đã ký giấy

Bảng 2.13: Đặc tả UC-05 Nhập hợp đồng đã ký giấy

| Mục | Nội dung |
|---|---|
| Mã, tên | UC-05 Nhập hợp đồng đã ký giấy |
| Tác nhân chính | Quản lý |
| Tiền điều kiện | Đã đăng nhập với vai trò Quản lý; hợp đồng giấy đã được hai bên ký; phòng đã có trên hệ thống |
| Hậu điều kiện | Có hợp đồng, người ở, dịch vụ đăng ký, chỉ số bàn giao; có tài khoản người thuê với mật khẩu tạm; phòng đang thuê từ ngày bắt đầu; có nhật ký |

**Luồng sự kiện chính**

Bảng 2.14: Luồng sự kiện chính của UC-05

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 1 | Quản lý | Chọn phòng, mở biểu mẫu nhập hợp đồng; giá thuê được điền sẵn bằng giá niêm yết |
| 2 | Quản lý | Nhập số hợp đồng giấy (nếu có), ngày ký, ngày bắt đầu, ngày kết thúc, giá thuê, tiền cọc, chỉ số điện nước bàn giao |
| 3 | Quản lý | Nhập người đứng tên (đủ 4 trường bắt buộc), người ở cùng và quan hệ với người đứng tên, dịch vụ đăng ký và số lượng, tên đăng nhập cho người thuê |
| 4 | Hệ thống | Kiểm tra trường bắt buộc và ngày: ngày ký không sau hôm nay, ngày kết thúc sau ngày bắt đầu |
| 5 | Hệ thống | Kiểm tra phòng không bảo trì; thời gian không giao với hợp đồng khác của phòng; số hợp đồng, CCCD (trong cùng thời gian ở), tên đăng nhập chưa được dùng |
| 6 | Hệ thống | Lưu hợp đồng, người ở, dịch vụ đăng ký, chỉ số bàn giao trong một giao dịch |
| 7 | Hệ thống | Tạo tài khoản người thuê mới gắn với hợp đồng, sinh mật khẩu tạm, đặt buộc đổi mật khẩu |
| 8 | Hệ thống | Ghi nhật ký, hiển thị mật khẩu tạm một lần để Quản lý giao cho người thuê |

**Luồng thay thế**

Bảng 2.15: Luồng thay thế của UC-05

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 5a | Hệ thống | Phòng đang có người thuê nhưng hợp đồng mới bắt đầu sau ngày kết thúc của hợp đồng cũ: nhập được |
| 6a | Hệ thống | Ngày bắt đầu trong tương lai: hợp đồng ở trạng thái chưa hiệu lực, phòng vẫn trống đến ngày đó; người thuê vẫn đăng nhập xem được hợp đồng |
| 6b | Hệ thống | Nhập muộn, ngày bắt đầu đã qua: phòng đang thuê ngay; nếu kỳ đó đã phát hành cho phòng khác, phòng này vẫn phát hành được |
| 7a | Hệ thống | Người đứng tên từng thuê trước đây: vẫn tạo tài khoản mới cho hợp đồng này |

**Luồng ngoại lệ**

Bảng 2.16: Luồng ngoại lệ của UC-05

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 4a | Hệ thống | Thiếu trường hoặc ngày không hợp lệ: không lưu, chỉ rõ từng trường lỗi |
| 5b | Hệ thống | Trùng thời gian với hợp đồng khác của phòng, phòng đang bảo trì, trùng số hợp đồng, CCCD hoặc tên đăng nhập: không lưu, báo lỗi tương ứng |

#### 2.6.3. UC-09 Thiết lập bảng giá

Bảng 2.17: Đặc tả UC-09 Thiết lập bảng giá

| Mục | Nội dung |
|---|---|
| Mã, tên | UC-09 Thiết lập bảng giá |
| Tác nhân chính | Chủ nhà |
| Tiền điều kiện | Đã đăng nhập với vai trò Chủ nhà |
| Hậu điều kiện | Khoản thu và đơn giá có ngày hiệu lực được lưu; hóa đơn đã phát hành không đổi; có nhật ký |

**Luồng sự kiện chính**

Bảng 2.18: Luồng sự kiện chính của UC-09

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 1 | Chủ nhà | Mở bảng giá; hệ thống hiển thị các khoản thu kèm đơn giá hiện hành |
| 2 | Chủ nhà | Chọn thêm khoản thu; nhập tên, cách tính (theo chỉ số, theo người, theo phòng, theo xe), loại công tơ nếu theo chỉ số, bắt buộc hay tùy chọn, đơn giá ban đầu và ngày hiệu lực |
| 3 | Hệ thống | Kiểm tra tên hợp lệ và chưa dùng, đơn giá là số hợp lệ, mỗi loại công tơ chỉ có một khoản thu đang dùng |
| 4 | Hệ thống | Lưu khoản thu và đơn giá, ghi nhật ký |

**Luồng thay thế**

Bảng 2.19: Luồng thay thế của UC-09

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 2a | Chủ nhà | Thêm đơn giá mới cho khoản thu đã có, kèm ngày hiệu lực; kỳ có ngày chốt từ ngày đó trở đi dùng giá mới |
| 2b | Chủ nhà | Sửa tên, đơn vị, cờ bắt buộc hoặc ngừng dùng khoản thu |
| 2c | Chủ nhà | Xóa đơn giá chưa từng dùng để lập hóa đơn |

**Luồng ngoại lệ**

Bảng 2.20: Luồng ngoại lệ của UC-09

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 3a | Hệ thống | Tên thiếu hoặc không hợp lệ: báo "Hãy nhập vào 1 tên khoản thu hợp lệ!" |
| 3b | Hệ thống | Đơn giá thiếu hoặc không phải số hợp lệ: báo "Hãy nhập vào số tiền hợp lệ!" |
| 3c | Hệ thống | Đã có đơn giá cùng ngày hiệu lực, hoặc xóa đơn giá đã dùng: không lưu, báo lỗi |

"Tiền phòng" là khoản thu có sẵn, lấy giá từ hợp đồng; không tạo thêm và không ngừng dùng được.

#### 2.6.4. UC-10 Ghi chỉ số điện nước

Bảng 2.21: Đặc tả UC-10 Ghi chỉ số điện nước

| Mục | Nội dung |
|---|---|
| Mã, tên | UC-10 Ghi chỉ số điện nước |
| Tác nhân chính | Quản lý |
| Tiền điều kiện | Kế toán đã lên lịch kỳ thu; có phòng được lập hóa đơn trong kỳ |
| Hậu điều kiện | Mỗi phòng có chỉ số mới của kỳ cho từng loại công tơ đang dùng |

**Luồng sự kiện chính**

Bảng 2.22: Luồng sự kiện chính của UC-10

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 1 | Quản lý | Chọn kỳ; hệ thống hiển thị bảng các phòng được lập hóa đơn, mỗi loại công tơ một dòng, có sẵn chỉ số cũ |
| 2 | Quản lý | Nhập chỉ số mới cho nhiều phòng, nhấn Lưu |
| 3 | Hệ thống | Kiểm tra từng dòng: chỉ số mới không nhỏ hơn chỉ số cũ, kỳ trước đã có chỉ số |
| 4 | Hệ thống | Lưu tất cả các dòng trong một lần |

**Luồng thay thế**: chỉ số cũ của kỳ đầu tiên của hợp đồng là chỉ số bàn giao, kể cả khi phòng đã có chỉ số của người thuê trước; ghi lại một dòng chưa khóa là cập nhật.

**Luồng ngoại lệ**: có dòng sai thì không lưu dòng nào và chỉ rõ dòng lỗi; phòng đã phát hành hóa đơn kỳ này thì chỉ số bị khóa, phải dùng phiếu điều chỉnh; dòng thuộc phòng trống hoặc bảo trì bị từ chối.

#### 2.6.5. UC-11 Lập và phát hành hóa đơn tháng

Bảng 2.23: Đặc tả UC-11 Lập và phát hành hóa đơn tháng

| Mục | Nội dung |
|---|---|
| Mã, tên | UC-11 Lập và phát hành hóa đơn tháng |
| Tác nhân chính | Quản lý (lập, phát hành); Kế toán (lên lịch kỳ thu) |
| Tác nhân phụ | Người thuê (nhận thông báo) |
| Tiền điều kiện | Có bảng giá hiệu lực; có phòng đang thuê; đã ghi chỉ số kỳ này |
| Hậu điều kiện | Mỗi phòng đủ dữ liệu có đúng một hóa đơn trong kỳ, trạng thái chưa thanh toán; chỉ số của phòng bị khóa; người thuê nhận thông báo; có nhật ký |

**Luồng sự kiện chính**

Bảng 2.24: Luồng sự kiện chính của UC-11

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 1 | Kế toán | Lên lịch kỳ thu: tháng thu, ngày thu, hạn thanh toán (mặc định theo thiết lập của tòa) |
| 2 | Hệ thống | Kiểm tra kỳ chưa tồn tại, hạn thanh toán không trước ngày thu; lưu kỳ |
| 3 | Quản lý | Chọn kỳ, mở xem trước |
| 4 | Hệ thống | Xác định các phòng có hợp đồng chưa kết thúc và bắt đầu không sau ngày cuối tháng; tính ngày chốt của từng phòng |
| 5 | Hệ thống | Với mỗi phòng: chọn đơn giá có ngày hiệu lực muộn nhất không sau ngày chốt; đếm số người ở tại ngày chốt; lấy các khoản bắt buộc, dịch vụ đăng ký, khoản phát sinh; tính từng dòng |
| 6 | Hệ thống | Cộng các dòng, làm tròn tổng đến 1.000 đ; hiển thị bản xem trước gồm phòng sẵn sàng, phòng bỏ qua (kèm dữ liệu thiếu) và phòng đã có hóa đơn |
| 7 | Quản lý | Kiểm tra, xác nhận phát hành |
| 8 | Hệ thống | Tính lại từ dữ liệu trên máy chủ; phát hành từng phòng trong một giao dịch riêng: lưu hóa đơn và các dòng đã chụp, sinh mã `HD-YYYYMM-<mã phòng>`, khóa chỉ số, ghi nhật ký |
| 9 | Hệ thống | Gửi thông báo hóa đơn mới cho người thuê; trả danh sách đã phát hành và bỏ qua |

**Luồng thay thế**

Bảng 2.25: Luồng thay thế của UC-11

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 5a | Hệ thống | Hợp đồng bắt đầu giữa tháng: tiền phòng và các khoản theo người, theo phòng, theo xe tính theo số ngày ở; điện nước tính từ chỉ số bàn giao |
| 5b | Hệ thống | Người ở thêm giữa tháng: được tính từ kỳ sau |
| 5c | Hệ thống | Hợp đồng đã gia hạn với giá mới: kỳ có ngày chốt từ ngày hiệu lực của giá mới dùng giá mới |
| 7a | Quản lý | Thêm hoặc xóa khoản phát sinh của phòng, ghi chỉ số còn thiếu, rồi xem trước lại |
| 7b | Quản lý | Thoát khỏi bản xem trước: không có hóa đơn nào được phát hành |

**Luồng ngoại lệ**

Bảng 2.26: Luồng ngoại lệ của UC-11

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 2a | Hệ thống | Hạn thanh toán trước ngày thu, hoặc kỳ đã tồn tại: không lưu, báo lỗi |
| 6a | Hệ thống | Phòng thiếu chỉ số hoặc khoản thu không có đơn giá hiệu lực: phòng bị bỏ qua, các phòng khác vẫn phát hành |
| 8a | Hệ thống | Phòng đã có hóa đơn trong kỳ (phát hành lại, hoặc hai người phát hành cùng lúc): không tạo hóa đơn thứ hai |

#### 2.6.6. UC-13 Ghi nhận thanh toán

Bảng 2.27: Đặc tả UC-13 Ghi nhận thanh toán

| Mục | Nội dung |
|---|---|
| Mã, tên | UC-13 Ghi nhận thanh toán |
| Tác nhân chính | Kế toán |
| Tiền điều kiện | Hóa đơn đã phát hành và còn nợ |
| Hậu điều kiện | Có thanh toán hợp lệ và biên lai; số đã trả, số còn nợ, trạng thái hóa đơn được cập nhật; có nhật ký |

**Luồng sự kiện chính**

Bảng 2.28: Luồng sự kiện chính của UC-13

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 1 | Kế toán | Tìm hóa đơn theo phòng hoặc mã hóa đơn |
| 2 | Hệ thống | Hiển thị tổng phải trả, đã trả, còn nợ |
| 3 | Kế toán | Nhập số tiền, hình thức, người nộp, ngày nộp, ghi chú; nhấn Lưu |
| 4 | Hệ thống | Kiểm tra có hóa đơn, có người nộp, ngày nộp không sau hôm nay |
| 5 | Hệ thống | Khóa hóa đơn, tính số còn nợ mới nhất (cộng điều chỉnh đã duyệt, bỏ thanh toán đã hủy) |
| 6 | Hệ thống | Kiểm tra hóa đơn còn nợ và số tiền không vượt số còn nợ |
| 7 | Hệ thống | Lưu thanh toán, sinh số biên lai `BL-YYYYMM-xxxx`, cập nhật trạng thái hóa đơn, ghi nhật ký |
| 8 | Kế toán | Xem, in biên lai |

**Luồng thay thế**

Bảng 2.29: Luồng thay thế của UC-13

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 3a | Kế toán | Trả một phần: hóa đơn chuyển thanh toán một phần; trả tiếp đến khi đủ |
| 3b | Kế toán | Người nộp không có trong danh sách người ở: chọn "Khác" và nhập tên |
| 3c | Kế toán | Chuyển khoản: nhập mã giao dịch ngân hàng (không bắt buộc) |
| 6a | Hệ thống | Hóa đơn đã quá hạn: vẫn nhận bình thường, không tính phí phạt |

**Luồng ngoại lệ**

Bảng 2.30: Luồng ngoại lệ của UC-13

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 3d | Hệ thống | Bấm Lưu hai lần hoặc mạng gửi lại: trả lại kết quả lần đầu, không tạo thanh toán thứ hai |
| 4a | Hệ thống | Thiếu hóa đơn hoặc người nộp: báo "Vui lòng nhập khoản nộp hợp lí!" |
| 4b | Hệ thống | Ngày nộp sau hôm nay: không lưu, báo lỗi |
| 6b | Hệ thống | Hóa đơn đã trả đủ (kể cả khi kế toán khác vừa ghi nhận): báo hóa đơn đã được thanh toán đủ |
| 6c | Hệ thống | Số tiền vượt số còn nợ: không lưu, báo số còn nợ hiện tại |

#### 2.6.7. UC-15 Xem công nợ

Bảng 2.31: Đặc tả UC-15 Xem công nợ

| Mục | Nội dung |
|---|---|
| Mã, tên | UC-15 Xem công nợ |
| Tác nhân chính | Kế toán; Chủ nhà |
| Tiền điều kiện | Đã đăng nhập với vai trò Kế toán hoặc Chủ nhà |
| Hậu điều kiện | Không thay đổi dữ liệu |

**Luồng sự kiện chính**

Bảng 2.32: Luồng sự kiện chính của UC-15

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 1 | Kế toán | Mở màn hình công nợ |
| 2 | Hệ thống | Lấy các hợp đồng có ít nhất một hóa đơn còn nợ, kể cả hợp đồng đã kết thúc |
| 3 | Hệ thống | Hiển thị theo phòng: người đứng tên, số hóa đơn còn nợ, tổng còn nợ, phần quá hạn, hạn sớm nhất, đánh dấu quá hạn; kèm tổng toàn tòa |

**Luồng thay thế**: lọc chỉ hóa đơn quá hạn; tìm theo mã phòng hoặc tên người đứng tên; mở chi tiết hóa đơn của một phòng; xuất ra Excel.

**Luồng ngoại lệ**: không có công nợ thì hiển thị "Không có công nợ"; người thuê gọi chức năng này bị từ chối.

Trạng thái quá hạn được tính tại thời điểm xem; thanh toán bị hủy làm nợ của phòng xuất hiện lại.

#### 2.6.8. UC-08 Gửi và duyệt yêu cầu thay đổi người ở

Bảng 2.33: Đặc tả UC-08 Gửi và duyệt yêu cầu thay đổi người ở

| Mục | Nội dung |
|---|---|
| Mã, tên | UC-08 Gửi và duyệt yêu cầu thay đổi người ở |
| Tác nhân chính | Người thuê (gửi); Quản lý (duyệt) |
| Tiền điều kiện | Người thuê có hợp đồng chưa kết thúc |
| Hậu điều kiện | Yêu cầu được duyệt và áp dụng vào danh sách người ở, hoặc bị từ chối kèm phản hồi; người thuê nhận thông báo |

**Luồng sự kiện chính**

Bảng 2.34: Luồng sự kiện chính của UC-08

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 1 | Người thuê | Chọn thay đổi: thêm người, người rời đi, sửa thông tin |
| 2 | Người thuê | Nhập tiêu đề và dữ liệu đề xuất (người mới cần đủ 4 trường bắt buộc), gửi |
| 3 | Hệ thống | Kiểm tra tài khoản còn quyền gửi, dữ liệu hợp lệ, người ở được nhắc tới thuộc phòng mình |
| 4 | Hệ thống | Lưu yêu cầu ở trạng thái chờ duyệt; danh sách người ở chưa đổi |
| 5 | Quản lý | Mở yêu cầu, đối chiếu dữ liệu đề xuất, nhấn Duyệt |
| 6 | Hệ thống | Áp dụng thay đổi vào danh sách người ở trong một giao dịch, ghi nhật ký, gửi thông báo cho người thuê |

**Luồng thay thế**: Quản lý từ chối kèm phản hồi bắt buộc; yêu cầu chuyển từ chối, người ở không đổi, người thuê nhận thông báo. Người ở mới được tính tiền theo người từ kỳ sau.

**Luồng ngoại lệ**: thiếu dữ liệu thì không lưu và chỉ rõ trường thiếu; người ở thuộc phòng khác thì báo không tìm thấy; tài khoản chỉ đọc thì báo "Hợp đồng đã kết thúc, tài khoản chỉ còn quyền xem"; duyệt yêu cầu cho người đứng tên rời đi thì báo "Người đứng tên rời đi thì cần kết thúc hợp đồng" và yêu cầu vẫn chờ duyệt; yêu cầu đã xử lý thì không xử lý lại.

#### 2.6.9. UC-18 Người thuê xem hóa đơn và lịch sử thanh toán

Bảng 2.35: Đặc tả UC-18 Người thuê xem hóa đơn và lịch sử thanh toán

| Mục | Nội dung |
|---|---|
| Mã, tên | UC-18 Người thuê xem hóa đơn, thanh toán, hợp đồng |
| Tác nhân chính | Người thuê |
| Tiền điều kiện | Đã đăng nhập với tài khoản người thuê đang hoạt động hoặc chỉ đọc |
| Hậu điều kiện | Không thay đổi dữ liệu |

**Luồng sự kiện chính**

Bảng 2.36: Luồng sự kiện chính của UC-18

| STT | Thực hiện bởi | Hành động |
|---|---|---|
| 1 | Người thuê | Mở cổng người thuê |
| 2 | Hệ thống | Xác định hợp đồng của người thuê từ phiên đăng nhập |
| 3 | Hệ thống | Hiển thị phòng, hợp đồng tóm tắt, họ tên người cùng phòng; danh sách hóa đơn với tổng, đã trả, còn nợ, hạn, trạng thái |
| 4 | Người thuê | Mở một hóa đơn để xem từng dòng; mở lịch sử thanh toán, biên lai; mở hợp đồng |

**Luồng ngoại lệ**: truy cập hóa đơn, thanh toán, yêu cầu không thuộc hợp đồng của mình thì báo không tìm thấy, không tiết lộ dữ liệu đó có tồn tại; hợp đồng chưa đến ngày bắt đầu thì chưa có hóa đơn.

### 2.7. Biểu đồ hoạt động của các use case chính

![Hình 2.10: Biểu đồ hoạt động UC-11 Lập và phát hành hóa đơn tháng](images/act-phat-hanh-hoa-don.png)

![Hình 2.11: Biểu đồ hoạt động UC-13 Ghi nhận thanh toán](images/act-ghi-nhan-thanh-toan.png)

![Hình 2.12: Biểu đồ hoạt động UC-05 Nhập hợp đồng đã ký giấy](images/act-nhap-hop-dong.png)

![Hình 2.13: Biểu đồ hoạt động UC-08 Gửi và duyệt yêu cầu thay đổi người ở](images/act-yeu-cau-nguoi-o.png)

### 2.8. Trạng thái của các đối tượng chính

**Phòng**: trạng thái trống và đang thuê được suy ra từ hợp đồng; chỉ trạng thái bảo trì do Quản lý đặt, và chỉ đặt được khi phòng không có hợp đồng hiệu lực hoặc sắp hiệu lực.

![Hình 2.14: Trạng thái phòng](images/st-phong.png)

**Hợp đồng và tài khoản người thuê**: trạng thái chưa hiệu lực và hiệu lực được tính khi đọc theo ngày bắt đầu; gia hạn không tạo hợp đồng mới. Tài khoản người thuê chuyển chỉ đọc khi hợp đồng kết thúc và bị khóa sau 30 ngày, cũng tính khi đọc nên không phụ thuộc tác vụ định kỳ.

![Hình 2.15: Trạng thái hợp đồng](images/st-hop-dong.png)

![Hình 2.16: Trạng thái tài khoản người thuê](images/st-tai-khoan-nguoi-thue.png)

**Hóa đơn**: không có trạng thái nháp được lưu, vì bản xem trước không lưu gì. Chưa thanh toán, thanh toán một phần và quá hạn là ba trạng thái con của trạng thái còn nợ; trạng thái quá hạn được suy ra khi đọc từ hạn thanh toán và số còn nợ. Hóa đơn chuyển sang trả thừa khi phiếu điều chỉnh giảm được duyệt làm số phải trả nhỏ hơn số đã trả; Kế toán lập phiếu hoàn tiền (trả lại người thuê hoặc cấn trừ sang hóa đơn khác) để đưa hóa đơn về đã thanh toán; phiếu hoàn bị hủy thì hóa đơn trở lại trả thừa.

![Hình 2.17: Trạng thái hóa đơn](images/st-hoa-don.png)

**Thanh toán và phiếu hoàn tiền**: thanh toán đang chờ duyệt hủy vẫn được tính vào số đã trả cho đến khi được duyệt hủy; yêu cầu bị từ chối hoặc người gửi rút lại thì thanh toán trở về hợp lệ; không có thao tác xóa. Phiếu hoàn tiền đi theo cùng các trạng thái; phiếu chờ duyệt hủy vẫn được tính vào số đã hoàn.

![Hình 2.18: Trạng thái thanh toán và phiếu hoàn tiền](images/st-thanh-toan.png)

**Phiếu điều chỉnh, yêu cầu hủy thanh toán, yêu cầu hủy phiếu hoàn tiền, phiếu thay công tơ, yêu cầu thay đổi người ở** dùng chung một vòng đời phê duyệt. Người duyệt phải khác người gửi; người gửi có quyền duyệt thì được tự từ chối phiếu của mình. Với bốn loại phiếu do nhân viên gửi (không gồm yêu cầu thay đổi người ở của người thuê), người gửi rút lại được khi phiếu còn chờ duyệt: phiếu chuyển sang đã rút, không làm đổi số tiền nào; muốn làm lại thì gửi phiếu mới.

![Hình 2.19: Vòng đời phê duyệt](images/st-phe-duyet.png)

**Yêu cầu sửa chữa, phản ánh** có vòng đời xử lý riêng; phí sửa chữa (nếu có) được Quản lý thêm vào hóa đơn dưới dạng khoản phát sinh.

![Hình 2.20: Trạng thái yêu cầu sửa chữa](images/st-sua-chua.png)

### 2.9. Yêu cầu chức năng

Bảng 2.37: Yêu cầu chức năng

| Mã | Yêu cầu | Mức |
|---|---|---|
| FR-01 | Đăng nhập bằng tên đăng nhập và mật khẩu; thông báo lỗi chung khi sai | Must |
| FR-02 | Hiển thị chức năng theo hợp các vai trò của người dùng | Must |
| FR-03 | Đăng xuất | Must |
| FR-04 | Đổi mật khẩu | Must |
| FR-05 | Cập nhật thông tin cá nhân (SĐT, email) | Should |
| FR-06 | Quản trị hệ thống tạo tài khoản nhân viên, gán một hoặc nhiều vai trò; khóa, mở khóa | Must |
| FR-07 | Tạo tài khoản người thuê khi nhập hợp đồng | Must |
| FR-08 | Tài khoản người thuê chỉ đọc 30 ngày sau khi hợp đồng kết thúc rồi khóa | Should |
| FR-09 | Quản lý đặt lại mật khẩu cho người thuê; tài khoản nhân viên do Quản trị hệ thống đặt lại; không đặt lại cho chính mình hoặc tài khoản đang khóa | Should |
| FR-10 | Thêm, sửa phòng; đặt, bỏ trạng thái bảo trì | Must |
| FR-11 | Trạng thái trống, đang thuê tự cập nhật theo hợp đồng | Must |
| FR-12 | Thêm, sửa người ở; ghi ngày vào ở, ngày rời đi; kiểm tra trường bắt buộc | Must |
| FR-13 | Ẩn CCCD và thông tin cá nhân với mọi vai trò trừ Quản lý | Must |
| FR-14 | Người thuê gửi yêu cầu thay đổi người ở; Quản lý duyệt hoặc từ chối | Should |
| FR-15 | Ghi nhận tình trạng khai báo tạm trú | Could |
| FR-16 | Xuất danh sách người ở, có ghi nhật ký | Could |
| FR-17 | Nhập hợp đồng đã ký giấy với đầy đủ thông tin và chỉ số bàn giao | Must |
| FR-18 | Chặn hợp đồng có thời gian giao với hợp đồng khác của phòng | Must |
| FR-19 | Gia hạn hợp đồng theo phụ lục; kết thúc hợp đồng, lập hóa đơn thanh lý và cấn trừ tiền cọc | Should |
| FR-20 | Người thuê xem hợp đồng của mình | Should |
| FR-21 | Chủ nhà thiết lập khoản thu và đơn giá theo ngày hiệu lực | Must |
| FR-22 | Ghi chỉ số điện, nước theo kỳ; chặn chỉ số mới nhỏ hơn chỉ số cũ; thay công tơ bằng phiếu do Quản lý lập (rút lại được khi chưa duyệt), Chủ nhà duyệt | Must |
| FR-23 | Kế toán lên lịch kỳ thu: tháng thu, ngày thu, hạn thanh toán | Must |
| FR-24 | Tính hóa đơn mọi phòng theo bảng giá hiệu lực, chỉ số, số người, dịch vụ đăng ký; làm tròn tổng; sinh mã | Must |
| FR-25 | Xem trước rồi phát hành; liệt kê phòng thiếu dữ liệu; không tạo trùng hóa đơn trong kỳ | Must |
| FR-26 | Thêm khoản phát sinh trước khi phát hành | Should |
| FR-27 | Phiếu điều chỉnh hóa đơn do Kế toán lập (rút lại được khi chưa duyệt), Quản lý hoặc Chủ nhà duyệt; hóa đơn trả thừa xử lý bằng phiếu hoàn tiền (trả lại hoặc cấn trừ); phiếu hoàn lập sai thì hủy qua yêu cầu có duyệt | Should |
| FR-28 | Trạng thái hóa đơn: chưa thanh toán, thanh toán một phần, đã thanh toán, quá hạn | Must |
| FR-29 | Ghi nhận thanh toán: số tiền, hình thức, người nộp, ngày nộp, ghi chú, mã chuyển khoản | Must |
| FR-30 | Chặn thanh toán cho hóa đơn đã trả đủ và chặn nộp vượt số còn nợ | Must |
| FR-31 | Biên lai để xem, in | Should |
| FR-32 | Kế toán gửi yêu cầu hủy thanh toán, rút lại được khi chưa duyệt; Quản lý hoặc Chủ nhà duyệt; không xóa | Should |
| FR-33 | Đóng trước nhiều kỳ tiền phòng | Could |
| FR-34 | Công nợ theo phòng, tính theo hợp đồng; lọc quá hạn | Must |
| FR-35 | Doanh thu theo tháng theo tiền thực thu | Must |
| FR-36 | Ghi nhận khoản chi theo loại chi do Chủ nhà cấu hình | Should |
| FR-37 | Báo cáo thu, chi, lợi nhuận | Should |
| FR-38 | Tỷ lệ lấp đầy, phòng trống, hợp đồng sắp hết hạn | Should |
| FR-39 | Tìm kiếm không dấu theo mã phòng, tên, SĐT, mã hóa đơn | Should |
| FR-40 | Xuất báo cáo Excel | Could |
| FR-41 | Người thuê xem hóa đơn, trạng thái, lịch sử thanh toán của phòng mình | Must |
| FR-42 | Người thuê gửi yêu cầu sửa chữa, phản ánh; theo dõi trạng thái | Should |
| FR-43 | Quản lý tiếp nhận, cập nhật trạng thái yêu cầu sửa chữa | Should |
| FR-44 | Thông báo trong ứng dụng: hóa đơn mới, sắp hạn, quá hạn, yêu cầu đã xử lý; phiếu chờ duyệt cho người duyệt, kết quả duyệt cho người gửi | Should |
| FR-45 | Gửi thông báo qua email khi người dùng có email | Could |
| FR-46 | Ghi nhật ký thao tác tiền và việc xem, xuất dữ liệu cá nhân | Must |
| FR-47 | Chủ nhà xem nhật ký | Should |
| FR-48 | Thanh toán trực tuyến | Won't |
| FR-49 | Phí phạt trễ hạn | Won't |
| FR-50 | Thông báo qua SMS, Zalo | Won't |

Tổng cộng 50 yêu cầu chức năng: 24 Must, 18 Should, 5 Could, 3 Won't. Phần ghi nhật ký (FR-46) xếp Must dù chức năng xem nhật ký là Should, vì nhật ký phải được ghi từ thao tác đầu tiên mới có giá trị.

### 2.10. Yêu cầu phi chức năng

Hệ thống phục vụ một tòa khoảng 20 phòng, dưới 50 người dùng đồng thời, đỉnh tải vào đầu kỳ thu. Tải nhỏ, nên rủi ro chính nằm ở bảo mật, toàn vẹn tiền, dữ liệu cá nhân và khả năng hoàn thành của nhóm.

Bảng 2.38: Yêu cầu phi chức năng

| Nhóm | Mã | Yêu cầu |
|---|---|---|
| Hiệu năng | NFR-01 | Thao tác thường dùng phản hồi trong khoảng 2 giây |
| | NFR-02 | Lập hóa đơn cho cả tòa (gồm ghi chỉ số) dưới 10 phút thao tác; bước tính và phát hành dưới 10 giây |
| | NFR-03 | Trang hóa đơn của người thuê tải trong khoảng 3 giây trên mạng di động |
| Mở rộng | NFR-04 | Phục vụ đến khoảng 50 người dùng đồng thời |
| | NFR-05 | Thêm loại phí bằng cấu hình bảng giá, không sửa mã nguồn |
| | NFR-06 | Kiến trúc không cản trở thêm thanh toán trực tuyến, nhiều tòa ở phiên bản sau |
| Tin cậy, toàn vẹn | NFR-07 | Không ghi nhận vượt số còn nợ, kể cả khi nhiều người thao tác đồng thời |
| | NFR-08 | Mỗi phòng được phát hành trọn vẹn hoặc không có gì; không trùng hóa đơn trong một kỳ |
| | NFR-09 | Không xóa dữ liệu tiền; mọi thay đổi đi qua điều chỉnh hoặc hủy có duyệt và có nhật ký |
| | NFR-10 | Ghi nhận thanh toán an toàn khi bị gửi lại |
| Sẵn sàng, phục hồi | NFR-11 | Bản triển khai truy cập được qua internet trong thời gian demo và chấm bài |
| | NFR-12 | Sao lưu CSDL tự động hằng ngày |
| | NFR-13 | Quy trình khôi phục được ghi lại và chạy thử ít nhất một lần |
| Bảo mật | NFR-14 | Mọi truy cập qua HTTPS |
| | NFR-15 | Mật khẩu lưu dạng băm một chiều |
| | NFR-16 | Mật khẩu tối thiểu 8 ký tự, có chữ và số; buộc đổi mật khẩu được cấp ở lần đăng nhập đầu |
| | NFR-17 | Giới hạn số lần đăng nhập sai liên tiếp |
| | NFR-18 | Phiên hết hạn sau thời gian không hoạt động |
| | NFR-19 | Kiểm tra quyền ở phía máy chủ cho mọi yêu cầu, gồm quyền theo phòng của người thuê |
| | NFR-20 | Thông báo đăng nhập sai không tiết lộ tên đăng nhập có tồn tại hay không |
| | NFR-21 | Không đưa bí mật (mật khẩu CSDL, khóa ký phiên) vào mã nguồn hay kho mã |
| Quyền riêng tư | NFR-22 | Chỉ Quản lý xem CCCD và thông tin cá nhân |
| | NFR-23 | Ghi nhật ký việc xem, xuất dữ liệu cá nhân |
| | NFR-24 | Ẩn dữ liệu cá nhân của người đã chuyển đi sau 1 năm |
| | NFR-25 | Bản demo, bản triển khai chỉ dùng dữ liệu giả |
| Sử dụng, tương thích | NFR-26 | Giao diện tiếng Việt; tiền có dấu chấm phân cách hàng nghìn; ngày dd/mm/yyyy |
| | NFR-27 | Người dùng mới làm được luồng lập hóa đơn, ghi nhận thanh toán sau một buổi hướng dẫn |
| | NFR-28 | Thông báo lỗi tiếng Việt, nói rõ cần sửa gì |
| | NFR-29 | Hỏi xác nhận trước thao tác không hoàn tác được (phát hành, duyệt hủy) |
| | NFR-30 | Giao diện người thuê dùng tốt trên điện thoại |
| | NFR-31 | Điều khiển được bằng bàn phím, độ tương phản đủ |
| | NFR-32 | Chạy trên phiên bản hiện hành của các trình duyệt phổ biến |
| Triển khai, bảo trì, kiểm thử | NFR-33 | CI chạy kiểm thử tự động mỗi lần đưa mã lên nhánh chính |
| | NFR-34 | Có bản triển khai thật; cấu hình tách theo môi trường |
| | NFR-35 | Máy chủ ghi log lỗi đủ để tìm nguyên nhân |
| | NFR-36 | Toàn bộ mã bằng TypeScript, có quy ước và công cụ kiểm tra tự động |
| | NFR-37 | Quản lý mã bằng Git; mọi thay đổi qua pull request có review |
| | NFR-38 | Kiểm thử tự động cho quy tắc tính hóa đơn và ghi nhận thanh toán; bộ test case hộp đen |
| | NFR-39 | Tài liệu bàn giao: đặc tả yêu cầu, thiết kế, kiểm thử, hướng dẫn sử dụng, hướng dẫn triển khai |

### 2.11. Product backlog

Mỗi user story theo mẫu "Là [vai trò], tôi muốn [khả năng], để [giá trị]". Story point ước lượng theo thang S = 2, M = 5, L = 8.

Bảng 2.39: Product backlog

| Mã | User story (rút gọn) | Tác nhân | Mức | SP |
|---|---|---|---|---|
| US-01 | Đăng nhập để dùng đúng chức năng của vai trò | Mọi vai trò | Must | 2 |
| US-02 | Đổi mật khẩu | Mọi vai trò | Must | 2 |
| US-03 | Cập nhật thông tin cá nhân | Mọi vai trò | Should | 2 |
| US-04 | Tạo tài khoản nhân viên, gán một hoặc nhiều vai trò | QT | Must | 5 |
| US-05 | Đặt lại mật khẩu cho người dùng quên mật khẩu | QL | Should | 2 |
| US-06 | Quản lý danh sách phòng | QL | Must | 5 |
| US-07 | Nhập hợp đồng đã ký giấy và cấp tài khoản người thuê | QL | Must | 8 |
| US-08 | Quản lý danh sách người ở của phòng | QL | Must | 5 |
| US-09 | Gia hạn, kết thúc hợp đồng | QL | Should | 5 |
| US-10 | Gửi yêu cầu thay đổi người ở để Quản lý duyệt | NT, QL | Should | 5 |
| US-11 | Ghi nhận tình trạng khai báo tạm trú | QL | Could | 2 |
| US-12 | Xuất danh sách người ở | QL | Could | 2 |
| US-13 | Thiết lập bảng giá có ngày hiệu lực | CN | Must | 5 |
| US-14 | Ghi chỉ số điện, nước hằng tháng | QL | Must | 5 |
| US-15 | Lập hóa đơn tháng cho tất cả phòng theo lịch thu, xem trước rồi phát hành | QL, KT | Must | 8 |
| US-16 | Thêm khoản phát sinh trước khi phát hành | QL | Should | 2 |
| US-17 | Lập phiếu điều chỉnh hóa đơn để duyệt | KT, QL | Should | 5 |
| US-18 | Ghi nhận thanh toán một phần hoặc toàn bộ | KT | Must | 5 |
| US-19 | Xem và in biên lai | KT, NT | Should | 2 |
| US-20 | Gửi yêu cầu hủy thanh toán ghi sai để duyệt | KT, QL | Should | 5 |
| US-21 | Ghi nhận tiền phòng đóng trước nhiều kỳ | KT | Could | 5 |
| US-22 | Xem công nợ theo phòng, gồm hóa đơn quá hạn | KT | Must | 5 |
| US-23 | Xem doanh thu theo tháng | CN | Must | 2 |
| US-24 | Ghi nhận khoản chi | KT | Should | 2 |
| US-25 | Xem báo cáo thu, chi, lợi nhuận | CN | Should | 5 |
| US-26 | Xem tỷ lệ lấp đầy, phòng trống, hợp đồng sắp hết hạn | CN, QL | Should | 2 |
| US-27 | Tìm kiếm không dấu | QL, KT | Should | 2 |
| US-28 | Xuất báo cáo ra Excel | CN, KT | Could | 5 |
| US-29 | Người thuê xem hóa đơn và lịch sử thanh toán của phòng mình | NT | Must | 5 |
| US-30 | Người thuê xem hợp đồng của mình | NT | Should | 2 |
| US-31 | Gửi yêu cầu sửa chữa, phản ánh và theo dõi | NT, QL | Should | 5 |
| US-32 | Nhận thông báo trong ứng dụng | NT, nhân viên | Should | 5 |
| US-33 | Xem nhật ký thao tác tiền và dữ liệu cá nhân | CN | Should | 2 |
| US-34 | Nhận thông báo qua email | NT | Could | 2 |
| US-35 | Thanh toán trực tuyến | NT | Won't | 8 |
| US-36 | Tự động tính phí phạt trễ hạn | CN | Won't | 5 |
| US-37 | Nhận thông báo qua SMS, Zalo | NT | Won't | 5 |

Bảng 2.40: Số story và story point theo mức ưu tiên

| Mức | Số story | Story point |
|---|---|---|
| Must | 13 | 62 |
| Should | 16 | 53 |
| Could | 5 | 16 |
| Won't | 3 | Không ước lượng |

Chuỗi phụ thuộc chính, story sau cần story trước: phòng (US-06); hợp đồng, người ở (US-07, US-08) và bảng giá (US-13); chỉ số (US-14); hóa đơn (US-15); thanh toán (US-18); công nợ, doanh thu (US-22, US-23) và cổng người thuê (US-29). Nếu thiếu thời gian, phần lõi không cắt là US-01, 06, 07, 08, 13, 15, 18, 22, 29.

### 2.12. Tiêu chí chấp nhận

Tiêu chí chấp nhận (AC) viết theo cấu trúc Given, When, Then, dùng dữ liệu ví dụ cụ thể để kiểm thử được. Mỗi story có đủ các loại tình huống: luồng thành công, luồng thay thế, ngoại lệ do dữ liệu sai, tình huống bỏ dở hoặc quá hạn, xung đột (dữ liệu đã thay đổi, thao tác đồng thời) và phân quyền.

Bảng 2.41: Số tiêu chí chấp nhận của từng story

| Story | Số AC | Story | Số AC |
|---|---|---|---|
| US-01 Đăng nhập | 10 | US-14 Ghi chỉ số | 6 |
| US-02 Đổi mật khẩu | 8 | US-15 Lập hóa đơn tháng | 24 |
| US-04 Tài khoản nhân viên | 19 | US-18 Ghi nhận thanh toán | 12 |
| US-06 Quản lý phòng | 6 | US-22 Công nợ | 12 |
| US-07 Nhập hợp đồng | 9 | US-23 Doanh thu | 5 |
| US-08 Quản lý người ở | 6 | US-29 Người thuê xem hóa đơn | 6 |
| US-09 Gia hạn hợp đồng | 10 | US-10 Yêu cầu thay đổi người ở | 7 |
| US-11 Khai báo tạm trú | 4 | US-13 Bảng giá | 6 |

Tổng cộng 150 tiêu chí chấp nhận cho 16 story trên; số tiêu chí của cả 34 story ở Bảng 5.1. Dữ liệu ví dụ dùng chung cho các AC về tiền:

Bảng 2.42: Đơn giá ví dụ dùng chung cho các tiêu chí chấp nhận về tiền

| Khoản | Cách tính | Đơn giá ví dụ |
|---|---|---|
| Tiền phòng P101 | Theo hợp đồng | 3.000.000 đ/tháng |
| Điện | Chỉ số × đơn giá | 3.456 đ/kWh |
| Nước | Theo khối | 25.000 đ/m³ |
| Wifi | Theo phòng, tùy chọn | 100.000 đ/tháng |
| Vệ sinh | Theo người, bắt buộc | 30.000 đ/người/tháng |
| Gửi xe máy | Theo xe, tùy chọn | 100.000 đ/xe/tháng |

Ví dụ tiêu chí chấp nhận của US-15 Lập hóa đơn tháng:

Bảng 2.43: Tiêu chí chấp nhận của US-15 Lập hóa đơn tháng

| Mã | Loại | Given | When | Then |
|---|---|---|---|---|
| AC-15-01 | Thành công | Kỳ 11/2026; P101 có hợp đồng hiệu lực, 2 người ở, 1 xe máy; điện từ 1.200 đến 1.350, nước từ 40 đến 48 | Quản lý xem trước rồi phát hành | Mỗi phòng đang thuê có đúng một hóa đơn, mã do hệ thống sinh, từng dòng có số lượng, đơn giá, thành tiền; trạng thái chưa thanh toán |
| AC-15-02 | Ví dụ tính | Như AC-15-01 | Hệ thống tính hóa đơn P101 | 3.000.000 + 518.400 + 200.000 + 100.000 + 60.000 + 100.000 = 3.978.400; sau làm tròn 3.978.000 |
| AC-15-03 | Thay thế | P102 trống, P103 bảo trì | Lập hóa đơn kỳ 11 | Không lập hóa đơn cho P102, P103 |
| AC-15-04 | Thiếu dữ liệu | P104 đang thuê, chưa có chỉ số kỳ 11 | Xem trước | Liệt kê phòng thiếu chỉ số; không phát hành phòng đó, các phòng khác vẫn phát hành |
| AC-15-05 | Trùng kỳ | P101 đã có hóa đơn kỳ 11 | Lập lại kỳ 11 | Không tạo hóa đơn thứ hai |
| AC-15-06 | Bỏ dở | Đang ở bước xem trước | Thoát trước khi phát hành | Không hóa đơn nào được phát hành |
| AC-15-07 | Giá thay đổi | Hóa đơn kỳ 11 đã phát hành; giá điện mới hiệu lực 01/12 | Xem lại hóa đơn kỳ 11 | Giữ nguyên; giá mới áp dụng từ kỳ 12 |
| AC-15-08 | Số người thay đổi | Ngày 15/11 P101 thêm một người | Lập kỳ 11 và kỳ 12 | Kỳ 11 tính 2 người, kỳ 12 tính 3 người |
| AC-15-09 | Phân quyền | Người dùng chỉ có vai trò Kế toán hoặc Người thuê | Thử lập hóa đơn | Bị từ chối |
| AC-15-10 | Lên lịch | Kỳ 11 có ngày thu 25/11, hạn 05/12 | Phát hành kỳ đó | Hóa đơn có ngày thu 25/11, hạn 05/12 |
| AC-15-11 | Lịch sai | Kế toán lên lịch | Đặt hạn trước ngày thu | Không lưu, báo lỗi |
| AC-15-12 | Phân quyền | Không có vai trò Kế toán | Thử lên lịch kỳ thu | Bị từ chối |
| AC-15-13 | Vào ở giữa tháng | P102 bắt đầu 20/11, giá 3.000.000, 1 người, wifi; bàn giao điện 500, nước 30; kỳ 11 điện 560, nước 33 | Xem trước kỳ 11 | Tính 11/30 ngày: tiền phòng 1.100.000; wifi 36.667; vệ sinh 11.000; điện 207.360; nước 75.000; tổng 1.430.027, làm tròn 1.430.000 |

### 2.13. Giả định và vấn đề còn mở

Các điểm nghiệp vụ dưới đây chưa được quyết định cuối cùng. Phân tích và thiết kế dùng giá trị mặc định ở cột giữa; nếu nhóm quyết định khác thì cập nhật quy tắc, AC và test case tương ứng.

Bảng 2.44: Giả định và vấn đề còn mở

| Vấn đề | Giá trị mặc định đang dùng | Ảnh hưởng |
|---|---|---|
| Chỉ số công tơ ghi sai | Chặn chỉ số mới nhỏ hơn cũ (kỳ có phiếu thay công tơ đã duyệt thì so với chỉ số đầu công tơ mới); chỉ sửa khi hóa đơn chưa phát hành | Ghi chỉ số |
| Danh mục loại chi | Do Chủ nhà cấu hình | Khoản chi |
| Trạng thái yêu cầu sửa chữa | Mới, đang xử lý, hoàn thành, từ chối | Yêu cầu sửa chữa |
| Nộp thừa | Chặn nộp vượt số còn nợ; trả thừa do phiếu điều chỉnh giảm thì lập phiếu hoàn tiền (BR-39) | Thanh toán |
| Mẫu hóa đơn, biên lai | Tối thiểu: mã, phòng, kỳ, từng khoản, tổng, đã trả, còn nợ | Biên lai |
| Cách tính doanh thu | Theo tiền thực thu trong tháng, không tính thanh toán đã hủy | Báo cáo |
| Hướng làm tròn tổng hóa đơn | Gần nhất, đến 1.000 đ | Hóa đơn |

Ba điểm từng để mở đã được nhóm chốt thành quy tắc nghiệp vụ: đóng trước nhiều kỳ tiền phòng (BR-26); tiền cọc cấn trừ vào hóa đơn thanh lý, tiền phòng và khoản cố định khi trả phòng giữa tháng tính theo ngày (BR-38).

## Chương 3. Thiết kế hệ thống

### 3.1. Yếu tố chi phối thiết kế

Bảng 3.1: Yếu tố chi phối thiết kế

| Yếu tố | Hệ quả thiết kế |
|---|---|
| Ứng dụng web có người thuê truy cập từ internet | Mọi kiểm tra quyền và quy tắc nghiệp vụ nằm ở máy chủ; giao diện chỉ hiển thị và kiểm tra định dạng |
| Dữ liệu tiền phải đúng và minh bạch | Tiền là số nguyên đồng; hóa đơn chụp lại số liệu khi phát hành; không xóa; sửa sai qua phiếu có duyệt; nhật ký trong cùng giao dịch |
| Thao tác đồng thời, gửi lặp | Giao dịch CSDL, khóa theo hóa đơn, khóa duy nhất (phòng, kỳ), khóa chống gửi lặp |
| Quy mô nhỏ, nhóm mới học lập trình | Một máy chủ chia module thay cho nhiều dịch vụ nhỏ; một ứng dụng giao diện cho cả hai khu vực |
| Dùng dịch vụ có sẵn, ít vận hành | Giao diện trên Vercel, API trên Railway, CSDL trên Supabase, gửi thư qua Resend; nhóm không phải quản trị máy chủ |
| Trạng thái phụ thuộc thời gian | Trạng thái hợp đồng, phòng, quá hạn, tài khoản người thuê được tính khi đọc, không phụ thuộc tác vụ định kỳ |

### 3.2. Kiến trúc tổng thể

Hệ thống theo kiến trúc ba tầng: trình duyệt, ứng dụng giao diện Next.js, máy chủ ứng dụng NestJS và CSDL PostgreSQL. Trình duyệt gọi thẳng API của NestJS bằng HTTPS, gửi kèm cookie phiên; không có quy tắc nghiệp vụ nào trong Next.js.

![Hình 3.1: Kiến trúc tổng thể](images/kien-truc.png)

Bảng 3.2: Thành phần của kiến trúc tổng thể

| Thành phần | Trách nhiệm |
|---|---|
| Khu vực back-office | Màn hình cho Quản trị, Chủ nhà, Quản lý, Kế toán |
| Cổng người thuê | Màn hình cho người thuê, ưu tiên điện thoại |
| Ứng dụng giao diện (Next.js) | Một ứng dụng chung cho hai khu vực, điều hướng theo vai trò sau khi đăng nhập; dùng chung đăng nhập và thành phần giao diện |
| Xác thực, phân quyền | Đăng nhập, phiên, kiểm tra vai trò và quyền theo dữ liệu cho mọi yêu cầu |
| Các module nghiệp vụ | Thực hiện quy tắc nghiệp vụ, mỗi module sở hữu một nhóm dữ liệu |
| Ghi nhật ký | Ghi nhật ký trong cùng giao dịch với thao tác được ghi |
| Tác vụ định kỳ | Hằng ngày lúc 07:00: lập hóa đơn tiền phòng theo chu kỳ đến hạn, tạo thông báo sắp hạn, quá hạn, ẩn dữ liệu cá nhân quá 1 năm, dọn phiên và khóa chống gửi lặp đã hết hạn. Mỗi phút: chép và gửi thư thông báo |
| PostgreSQL trên Supabase | Lưu trữ tập trung, bảo đảm ràng buộc toàn vẹn |
| Dịch vụ gửi email Resend | Gửi thư thông báo cho người thuê khi bật chế độ gửi thật |

Ba lựa chọn kiến trúc đã được cân nhắc:

Bảng 3.3: Các lựa chọn kiến trúc

| Lựa chọn | Phương án chọn | Lý do |
|---|---|---|
| Một máy chủ chia module hay nhiều dịch vụ nhỏ | Một máy chủ NestJS chia module | Phù hợp quy mô 20 phòng, dưới 50 người dùng; giao dịch liên module (phát hành, hủy thanh toán) đơn giản vì dùng một CSDL; ranh giới module rõ vẫn thể hiện được thiết kế |
| Giao diện gọi thẳng API hay qua lớp trung gian ở Next.js | Gọi thẳng API | Ranh giới rõ cho người mới: giao diện chỉ hiển thị, NestJS giữ toàn bộ nghiệp vụ. Cấu hình CORS chỉ cho địa chỉ của ứng dụng và bảo vệ phiên bằng cookie |
| Một hay hai ứng dụng giao diện | Một ứng dụng, hai khu vực | Dùng chung đăng nhập, thành phần giao diện; giảm khối lượng triển khai |

### 3.3. Phân chia module

![Hình 3.2: Các module của máy chủ ứng dụng](images/module.png)

Module tầng trên chỉ dùng module tầng dưới. Mỗi loại dữ liệu chỉ có một module được ghi; module khác muốn thay đổi phải gọi module sở hữu.

Bảng 3.4: Phân chia module

| Module | Dữ liệu sở hữu | Đọc hoặc gọi module khác | Mức phụ thuộc |
|---|---|---|---|
| Tài khoản | Tài khoản, vai trò | Không | Thấp |
| Phòng, người ở | Phòng, người ở | Hợp đồng (để suy trạng thái phòng) | Thấp |
| Hợp đồng | Hợp đồng, gia hạn, dịch vụ đăng ký | Phòng, người ở; gọi Tài khoản để tạo tài khoản người thuê | Trung bình |
| Bảng giá, chỉ số | Khoản thu, đơn giá, chỉ số, phiếu thay công tơ | Phòng | Thấp |
| Hóa đơn | Kỳ thu, khoản phát sinh, hóa đơn, dòng hóa đơn | Hợp đồng, người ở, bảng giá, chỉ số | Cao |
| Thanh toán | Thanh toán, phiếu hoàn tiền | Hóa đơn, phiếu điều chỉnh | Cao |
| Yêu cầu, phê duyệt | Phiếu điều chỉnh, yêu cầu hủy thanh toán, yêu cầu hủy phiếu hoàn, yêu cầu người thuê | Gọi Hóa đơn, Thanh toán, Phòng người ở để áp dụng kết quả duyệt | Trung bình |
| Báo cáo, thu chi | Loại chi, khoản chi | Đọc hầu hết dữ liệu, không ghi dữ liệu của module khác | Trung bình |
| Cổng người thuê | Không có | Đọc hợp đồng, hóa đơn, thanh toán của phòng mình; gọi Yêu cầu để gửi yêu cầu | Trung bình |
| Tác vụ định kỳ | Không có | Gọi Hóa đơn để lập hóa đơn tiền phòng theo chu kỳ, Thông báo để nhắc hạn và gửi thư, Phòng người ở để ẩn dữ liệu cá nhân | Trung bình |
| Xác thực, phân quyền | Phiên đăng nhập, lượt đăng nhập sai | Tài khoản | Thấp |
| Nhật ký | Nhật ký hoạt động | Không; các module khác gọi để ghi trong cùng giao dịch | Thấp |
| Thông báo | Thông báo, thư thông báo | Không; các module khác gọi để tạo thông báo | Thấp |

Ba nguyên tắc ranh giới:

1. Chỉ một module được ghi mỗi loại dữ liệu. Ví dụ module Yêu cầu không trực tiếp sửa thanh toán, mà yêu cầu module Thanh toán chuyển thanh toán sang đã hủy.
2. Module Hóa đơn chụp lại đơn giá, số lượng, số người tại thời điểm phát hành vào dòng hóa đơn. Hóa đơn không đọc lại bảng giá sau khi phát hành.
3. Số còn nợ của hóa đơn luôn tính từ một nguồn: tổng hóa đơn, điều chỉnh đã duyệt, thanh toán chưa hủy.

### 3.4. Mô hình lớp

#### 3.4.1. Lớp phân tích

Mô hình lớp phân tích tách ba loại lớp: lớp biên (boundary) là màn hình tương tác với tác nhân; lớp điều khiển (control) chứa logic của use case; lớp thực thể (entity) là dữ liệu nghiệp vụ, tương ứng với các bảng ở mục 3.6.

![Hình 3.3: Lớp phân tích cho UC-13 Ghi nhận thanh toán](images/lop-phan-tich-thanh-toan.png)

Bảng 3.5: Lớp phân tích của UC-13 Ghi nhận thanh toán

| Lớp | Loại | Trách nhiệm |
|---|---|---|
| Màn hình ghi nhận thanh toán | Biên | Chọn hóa đơn, nhận thông tin nộp, hiển thị biên lai hoặc lỗi |
| Điều khiển thanh toán | Điều khiển | Kiểm tra dữ liệu, chống gửi lặp, khóa hóa đơn, tính số còn nợ, lưu thanh toán, cập nhật trạng thái, ghi nhật ký |
| Invoice | Thực thể | Hóa đơn với số phải trả, đã trả, còn nợ, trạng thái |
| Payment | Thực thể | Lần thanh toán, số biên lai, người nộp, trạng thái |
| Occupant | Thực thể | Người ở được chọn làm người nộp |
| IdempotencyKey | Thực thể | Khóa chống gửi lặp và kết quả lần xử lý đầu |
| AuditLog | Thực thể | Bản ghi nhật ký |

![Hình 3.4: Lớp phân tích cho UC-11 Lập và phát hành hóa đơn tháng](images/lop-phan-tich-hoa-don.png)

Bảng 3.6: Lớp phân tích của UC-11 Lập và phát hành hóa đơn tháng

| Lớp | Loại | Trách nhiệm |
|---|---|---|
| Màn hình lên lịch kỳ thu | Biên | Kế toán nhập tháng thu, ngày thu, hạn thanh toán |
| Màn hình xem trước, phát hành | Biên | Quản lý chọn kỳ, xem bản xem trước, thêm khoản phát sinh, xác nhận phát hành |
| Điều khiển lập hóa đơn | Điều khiển | Xác định phòng và ngày chốt, chọn đơn giá hiệu lực, tính từng dòng và làm tròn, phát hành từng phòng trong một giao dịch |
| BillingPeriod, Contract, ChargePrice, MeterReading, ExtraCharge | Thực thể | Dữ liệu đầu vào của việc tính hóa đơn |
| Invoice, InvoiceLine | Thực thể | Hóa đơn và các dòng đã chụp |
| Notification | Thực thể | Thông báo hóa đơn mới cho người thuê |
| AuditLog | Thực thể | Bản ghi nhật ký phát hành hóa đơn |

![Hình 3.5: Lớp phân tích cho UC-01 Đăng nhập](images/lop-phan-tich-dang-nhap.png)

LoginAttempt đếm số lần nhập sai theo tên đăng nhập và địa chỉ IP để chặn tạm thời. Một tài khoản (User) có thể có nhiều phiên đăng nhập (UserSession); máy chủ chỉ lưu bản băm của mật khẩu và của mã phiên.

![Hình 3.6: Lớp phân tích cho UC-18 Người thuê xem hóa đơn](images/lop-phan-tich-xem-hoa-don.png)

Lớp điều khiển tìm hợp đồng của người thuê trước, rồi mới tìm hóa đơn trong hợp đồng đó, nên người thuê không mở được hóa đơn của phòng khác. Các dòng InvoiceLine thuộc về đúng một hóa đơn.

#### 3.4.2. Lớp thiết kế chi tiết: ghi nhận thanh toán

Lớp phân tích của UC-13 (Hình 3.3) được chi tiết hóa thành các lớp trong mã nguồn theo cách tổ chức của NestJS: controller nhận yêu cầu HTTP và kiểm quyền, service chứa quy tắc nghiệp vụ, DTO mô tả và kiểm tra dữ liệu vào, các dịch vụ dùng chung lo chống gửi lặp và ghi nhật ký. Thực thể được đọc, ghi bằng câu SQL có tham số; số còn nợ và trạng thái hóa đơn do trigger trong CSDL tính lại sau mỗi lần ghi thanh toán. Hình 3.7 vẽ phần ghi nhận và xem thanh toán, không gồm các phương thức hủy thanh toán.

![Hình 3.7: Biểu đồ lớp thiết kế chi tiết cho chức năng ghi nhận thanh toán](images/lop-chi-tiet-thanh-toan.png)

Bảng 3.7: Lớp thiết kế tương ứng với lớp phân tích của UC-13

| Lớp phân tích | Lớp thiết kế | Trách nhiệm |
|---|---|---|
| Màn hình ghi nhận thanh toán | Hộp `RecordPaymentDialog` ở giao diện; `PaymentsController` ở máy chủ | Nhận dữ liệu; chỉ vai trò Kế toán được gọi; đọc header `Idempotency-Key` |
| Điều khiển thanh toán | `PaymentsService` | Kiểm tra người nộp, khóa hóa đơn, kiểm tra số còn nợ, sinh số biên lai, lưu thanh toán, trả kết quả |
| (dùng chung) | `IdempotencyService` | Lưu kết quả theo khóa; gửi lại cùng khóa, cùng nội dung thì trả lại kết quả lần đầu |
| AuditLog | `AuditLogsService` | Ghi nhật ký trong cùng giao dịch với thao tác |
| (dữ liệu vào) | `CreatePaymentDto` | Hóa đơn, số tiền nguyên dương, hình thức tiền mặt hoặc chuyển khoản, người nộp, ngày nộp không sau hôm nay |
| Invoice, Payment | Bảng `invoices`, `payments` | Hóa đơn với số phải trả, đã trả, còn nợ; lần thanh toán với số biên lai, trạng thái |

### 3.5. Biểu đồ trình tự

Các đối tượng trong biểu đồ trình tự là đối tượng của những lớp phân tích ở mục 3.4.1; mỗi thông điệp là một phương thức của lớp nhận. Tác nhân chỉ làm việc với lớp biên, lớp biên chỉ gọi lớp điều khiển.

![Hình 3.8: Biểu đồ trình tự đăng nhập](images/sd-dang-nhap.png)

![Hình 3.9: Biểu đồ trình tự xem trước hóa đơn của kỳ](images/sd-xem-truoc.png)

![Hình 3.10: Biểu đồ trình tự phát hành hóa đơn](images/sd-phat-hanh.png)

Mỗi phòng được phát hành trong một giao dịch riêng, nên phòng lỗi không làm hỏng phòng khác. Khóa duy nhất (phòng, kỳ) của CSDL bảo đảm không có hóa đơn thứ hai khi phát hành lại hoặc hai người phát hành cùng lúc.

![Hình 3.11: Biểu đồ trình tự ghi nhận thanh toán](images/sd-thanh-toan.png)

Khóa theo hóa đơn bảo đảm khi hai kế toán cùng ghi nhận số tiền còn nợ, chỉ một thanh toán được lưu; người sau nhận lỗi hóa đơn đã trả đủ.

![Hình 3.12: Biểu đồ trình tự người thuê xem hóa đơn](images/sd-nguoi-thue.png)

Máy chủ xác định hợp đồng của người thuê từ phiên, không dùng mã phòng do giao diện gửi lên. Hóa đơn không thuộc hợp đồng của người thuê trả "không tìm thấy" thay cho "không có quyền", để không tiết lộ dữ liệu đó có tồn tại.

### 3.6. Thiết kế cơ sở dữ liệu

#### 3.6.1. Mô hình khái niệm

Hệ quản trị đích là PostgreSQL trên Supabase. Phân tích dữ liệu xác định 20 thực thể, ánh xạ thành 31 bảng (29 bảng nghiệp vụ và 2 bảng kỹ thuật).

Bảng 3.8: Thực thể và bảng dữ liệu

| Mã | Thực thể | Bảng | Nội dung chính |
|---|---|---|---|
| E01 | Tài khoản | `users`, `user_sessions` | Tên đăng nhập, mật khẩu băm, họ tên, SĐT, email, trạng thái khóa, buộc đổi mật khẩu, phiên bản phiên; các phiên đăng nhập |
| E02 | Vai trò của tài khoản | `user_roles` | Quan hệ nhiều nhiều giữa tài khoản và 5 vai trò |
| E03 | Cấu hình tòa nhà | `building_settings` | Tên tòa, địa chỉ, ngày thu mặc định, số ngày đến hạn, quy tắc làm tròn |
| E04 | Phòng | `rooms` | Mã, tầng, diện tích, giá niêm yết, cờ bảo trì |
| E05 | Người ở | `occupants` | Thông tin cá nhân, CCCD, tình trạng tạm trú, tài khoản liên kết, cờ đã ẩn |
| E06 | Hợp đồng | `contracts`, `contract_renewals` | Phòng, người đứng tên, tài khoản, số hợp đồng, ngày, giá thuê, chu kỳ thu tiền phòng, cọc, chỉ số bàn giao, ngày kết thúc thực tế; các lần gia hạn (có thể đổi giá, chu kỳ) |
| E07 | Người ở theo hợp đồng | `contract_occupants` | Người đứng tên hay ở cùng, quan hệ, ngày vào ở, ngày rời đi |
| E08 | Khoản thu | `charge_types` | Tên, cách tính, loại công tơ, đơn vị, bắt buộc, đang dùng |
| E09 | Đơn giá | `charge_prices` | Đơn giá, ngày hiệu lực, đã dùng lập hóa đơn |
| E10 | Dịch vụ đăng ký | `contract_services` | Khoản tùy chọn, số lượng, kỳ bắt đầu, kỳ kết thúc |
| E11 | Chỉ số công tơ, thay công tơ | `meter_readings`, `meter_replacements` | Phòng, loại công tơ, kỳ, chỉ số cũ, mới, tiêu thụ, đã khóa; phiếu thay công tơ (chỉ số cuối công tơ cũ, chỉ số đầu công tơ mới, lý do) chờ Chủ nhà duyệt |
| E12 | Kỳ hóa đơn, khoản phát sinh | `billing_periods`, `extra_charges` | Kỳ, ngày thu, hạn; khoản phát sinh chờ phát hành |
| E13 | Hóa đơn | `invoices` | Mã, loại (tháng, thanh lý, tiền phòng theo chu kỳ), kỳ hoặc khoảng ngày của chu kỳ, phòng, hợp đồng, tổng trước và sau làm tròn, điều chỉnh, phải trả, đã trả, đã hoàn, còn nợ, trả thừa, trạng thái |
| E14 | Dòng hóa đơn | `invoice_lines` | Mô tả, cách tính, số lượng, đơn giá, thành tiền, chỉ số, số ngày tính, đã chụp |
| E15 | Phiếu điều chỉnh | `invoice_adjustments` | Số tiền âm hoặc dương, lý do, trạng thái duyệt (chờ duyệt, đã duyệt, từ chối, đã rút), người lập, người duyệt |
| E16 | Thanh toán, phiếu hoàn tiền và các yêu cầu hủy | `payments`, `payment_cancellation_requests`, `invoice_refunds`, `refund_cancellation_requests` | Số biên lai, số tiền, hình thức, người nộp, ngày nộp, trạng thái; yêu cầu hủy thanh toán có duyệt; phiếu hoàn tiền trả thừa (trả lại hoặc cấn trừ sang hóa đơn khác) kèm trạng thái hủy; yêu cầu hủy phiếu hoàn có duyệt |
| E17 | Yêu cầu của người thuê | `tenant_requests` | Loại, tiêu đề, mô tả, hành động thay đổi người ở, dữ liệu đề xuất, trạng thái, người xử lý |
| E18 | Loại chi, khoản chi | `expense_categories`, `expenses` | Danh mục loại chi; khoản chi theo ngày chi |
| E19 | Thông báo | `notifications`, `notification_email_captures` | Người nhận, loại (gồm phiếu chờ duyệt và kết quả duyệt cho nhân viên), nội dung, đối tượng liên quan, đã đọc; thư email gửi kèm thông báo (địa chỉ, tiêu đề, trạng thái gửi, số lần thử) |
| E20 | Nhật ký | `audit_logs` | Thời điểm, người thực hiện, hành động, đối tượng, dữ liệu trước và sau |
| Kỹ thuật | Chống gửi lặp | `idempotency_keys` | Khóa, nội dung yêu cầu, kết quả, thời hạn |
| Kỹ thuật | Đăng nhập sai | `login_attempts` | Lần đăng nhập sai theo tên đăng nhập và địa chỉ IP, để tạm chặn mà không lộ tên đăng nhập |

#### 3.6.2. Sơ đồ thực thể liên kết

ERD được chia thành ba phần để dễ đọc; các bảng xuất hiện ở nhiều phần (`users`, `rooms`, `contracts`, `occupants`, `charge_types`) là cùng một bảng.

![Hình 3.13: ERD phần tài khoản, phòng, hợp đồng, người ở](images/erd-hop-dong.png)

![Hình 3.14: ERD phần bảng giá, chỉ số, hóa đơn, thanh toán](images/erd-hoa-don.png)

![Hình 3.15: ERD phần yêu cầu, thông báo, nhật ký, thu chi](images/erd-ho-tro.png)

Các quan hệ đáng chú ý:

Bảng 3.9: Các quan hệ đáng chú ý giữa các thực thể

| Quan hệ | Bội số | Ghi chú |
|---|---|---|
| Phòng, hợp đồng | 1 phòng có 0 đến nhiều hợp đồng | Thời gian các hợp đồng không giao nhau |
| Hợp đồng, người ở | Nhiều nhiều qua `contract_occupants` | Mỗi hợp đồng có đúng một người đứng tên; một người có thể ở theo nhiều hợp đồng ở các thời điểm khác nhau |
| Hợp đồng, tài khoản | Mỗi hợp đồng gắn một tài khoản người thuê | Người thuê cũ ký hợp đồng mới được cấp tài khoản mới |
| Kỳ, phòng, hóa đơn | Mỗi (phòng, kỳ) tối đa một hóa đơn tháng | Bảo đảm bằng khóa duy nhất |
| Hợp đồng, hóa đơn tiền phòng theo chu kỳ | 1 hợp đồng có 0 đến nhiều hóa đơn chu kỳ | Mỗi (hợp đồng, ngày bắt đầu chu kỳ) tối đa một hóa đơn; không thuộc kỳ tháng |
| Hóa đơn, dòng hóa đơn | 1 hóa đơn có 1 đến nhiều dòng | Dòng lưu giá trị đã chụp, chỉ tham chiếu khoản thu để thống kê |
| Hóa đơn, thanh toán | 1 hóa đơn có 0 đến nhiều thanh toán | Cho trả một phần nhiều lần |
| Thanh toán, yêu cầu hủy | 1 thanh toán có 0 đến nhiều yêu cầu hủy | Tại một thời điểm tối đa một yêu cầu đang chờ |
| Phiếu hoàn tiền, yêu cầu hủy | 1 phiếu hoàn có 0 đến nhiều yêu cầu hủy | Tại một thời điểm tối đa một yêu cầu đang chờ |
| Hóa đơn, phiếu hoàn tiền | 1 hóa đơn trả thừa có 0 đến nhiều phiếu hoàn tiền | Phiếu cấn trừ trỏ thêm tới hóa đơn được cấn trừ và thanh toán `CREDIT` tạo ra ở hóa đơn đó |

#### 3.6.3. Đặc tả các bảng chính

Quy ước chung: khóa chính kiểu `UUID` sinh tự động (riêng `building_settings` chỉ có một dòng `id = 1`); tiền kiểu `BIGINT` theo đồng; thời điểm kiểu `TIMESTAMPTZ`; mọi bảng có `created_at` và các bảng được sửa có `updated_at`. Đặc tả đầy đủ 31 bảng nằm trong tài liệu thiết kế CSDL; dưới đây là bốn bảng quan trọng nhất của luồng tiền.

**Bảng** `contracts`

Bảng 3.10: Đặc tả bảng contracts

| Cột | Kiểu | Bắt buộc | Ràng buộc, mô tả |
|---|---|---|---|
| `id` | `UUID` | Có | Khóa chính |
| `room_id` | `UUID` | Có | Khóa ngoại tới `rooms` |
| `contract_number` | `VARCHAR(50)` | Không | Số hợp đồng giấy; duy nhất khi có |
| `signed_on` | `DATE` | Có | Ngày ký trên hợp đồng giấy |
| `primary_occupant_id` | `UUID` | Có | Khóa ngoại tới `occupants`; người đứng tên |
| `tenant_user_id` | `UUID` | Có | Khóa ngoại tới `users`; tài khoản người thuê |
| `start_date`, `end_date` | `DATE` | Có | `end_date > start_date` |
| `monthly_rent` | `BIGINT` | Có | `> 0` |
| `rent_cycle_months` | `SMALLINT` | Có | Chu kỳ thu tiền phòng, 1 đến 12 tháng, mặc định 1; từ 2 thì tiền phòng thu trước bằng hóa đơn chu kỳ; chỉ đổi khi gia hạn |
| `deposit` | `BIGINT` | Có | `>= 0` |
| `initial_electricity_reading`, `initial_water_reading` | `INTEGER` | Điều kiện | Chỉ số bàn giao; bắt buộc khi có khoản thu theo chỉ số của loại công tơ đó |
| `ended_on` | `DATE` | Không | Ngày kết thúc thực tế; có giá trị thì hợp đồng đã kết thúc |
| `end_note` | `TEXT` | Không | Ghi chú kết thúc, xử lý tiền cọc |
| `final_electricity_reading`, `final_water_reading` | `INTEGER` | Điều kiện | Chỉ số trả phòng ghi khi thanh lý; bắt buộc khi kết thúc hợp đồng đang hiệu lực có khoản thu theo chỉ số của loại công tơ đó |
| `deposit_refund_amount` | `BIGINT` | Không | Tiền cọc trả lại khi thanh lý; cộng tiền cọc đã cấn trừ không vượt `deposit` |
| `created_by` | `UUID` | Có | Người nhập |

**Bảng** `invoices`

Bảng 3.11: Đặc tả bảng invoices

| Cột | Kiểu | Bắt buộc | Ràng buộc, mô tả |
|---|---|---|---|
| `id` | `UUID` | Có | Khóa chính |
| `code` | `VARCHAR(30)` | Có | Duy nhất: hóa đơn tháng `HD-YYYYMM-<mã phòng>`, thanh lý `TL-YYYYMMDD-<mã phòng>`, tiền phòng theo chu kỳ `TP-YYYYMMDD-<mã phòng>` |
| `invoice_type` | `VARCHAR(20)` | Có | `MONTHLY`, `SETTLEMENT`, `RENT_CYCLE` |
| `period_id` | `UUID` | Điều kiện | Khóa ngoại, chỉ hóa đơn tháng; (`room_id`, `period_id`) duy nhất |
| `room_id`, `contract_id` | `UUID` | Có | Khóa ngoại |
| `primary_tenant_name` | `VARCHAR(100)` | Có | Họ tên người đứng tên chụp khi phát hành |
| `billing_date`, `due_date` | `DATE` | Có | Chụp từ kỳ hóa đơn; hóa đơn chu kỳ là ngày bắt đầu chu kỳ |
| `coverage_from`, `coverage_to` | `DATE` | Điều kiện | Khoảng ngày của chu kỳ, chỉ hóa đơn `RENT_CYCLE`; (`contract_id`, `coverage_from`) duy nhất |
| `subtotal` | `BIGINT` | Có | Tổng các dòng trước làm tròn |
| `rounding_amount` | `INTEGER` | Có | `total_amount - subtotal`, từ -499 đến 500 |
| `total_amount` | `BIGINT` | Có | Tổng sau làm tròn, chia hết cho 1.000 |
| `adjustment_total` | `BIGINT` | Có | Tổng phiếu điều chỉnh đã duyệt, có thể âm |
| `amount_due` | `BIGINT` | Có | `total_amount + adjustment_total >= 0` |
| `paid_amount` | `BIGINT` | Có | Tổng thanh toán chưa hủy, `>= 0` |
| `refunded_amount` | `BIGINT` | Có | Tổng phiếu hoàn tiền chưa hủy, không vượt `paid_amount` |
| `balance` | `BIGINT` | Có | Còn nợ: `amount_due - (paid_amount - refunded_amount)` nếu dương, ngược lại 0 |
| `refund_due` | `BIGINT` | Có | Trả thừa: `(paid_amount - refunded_amount) - amount_due` nếu dương, ngược lại 0 |
| `status` | `VARCHAR(20)` | Có | `UNPAID`, `PARTIALLY_PAID`, `PAID`, `OVERPAID` (trả thừa); `OVERDUE` tính khi đọc |
| `issued_by` | `UUID` | Điều kiện | Người phát hành; trống khi tác vụ định kỳ lập hóa đơn chu kỳ |
| `issued_at` | `TIMESTAMPTZ` | Có | Thời điểm phát hành |

**Bảng** `invoice_lines`

Bảng 3.12: Đặc tả bảng invoice_lines

| Cột | Kiểu | Bắt buộc | Ràng buộc, mô tả |
|---|---|---|---|
| `id` | `UUID` | Có | Khóa chính |
| `invoice_id` | `UUID` | Có | Khóa ngoại tới `invoices` |
| `charge_type_id` | `UUID` | Không | Khoản thu; trống với khoản phát sinh |
| `description`, `calculation_method`, `unit` | `VARCHAR` | Có | Đã chụp khi phát hành |
| `quantity` | `INTEGER` | Có | `>= 0`: số kWh, m³, người, xe hoặc 1 |
| `unit_price` | `BIGINT` | Có | Đơn giá đã chụp |
| `amount` | `BIGINT` | Có | `quantity × unit_price`; dòng tính theo ngày thì làm tròn đến đồng của `quantity × unit_price × days_charged ÷ days_in_period` |
| `previous_reading`, `current_reading` | `INTEGER` | Điều kiện | Bắt buộc với dòng theo chỉ số |
| `days_charged`, `days_in_period` | `SMALLINT` | Không | Chỉ có ở dòng tính theo ngày (tháng đầu hợp đồng, tháng lẻ ngày của hóa đơn chu kỳ) |
| `sort_order` | `SMALLINT` | Có | Thứ tự hiển thị |

**Bảng** `payments`

Bảng 3.13: Đặc tả bảng payments

| Cột | Kiểu | Bắt buộc | Ràng buộc, mô tả |
|---|---|---|---|
| `id` | `UUID` | Có | Khóa chính |
| `receipt_number` | `VARCHAR(30)` | Có | Duy nhất, dạng `BL-YYYYMM-xxxx` |
| `invoice_id` | `UUID` | Có | Khóa ngoại tới `invoices` |
| `amount` | `BIGINT` | Có | `> 0` |
| `method` | `VARCHAR(20)` | Có | `CASH`, `BANK_TRANSFER`; `DEPOSIT` (cấn trừ tiền cọc khi thanh lý) và `CREDIT` (cấn trừ tiền trả thừa) do hệ thống tạo, không hủy được |
| `reference_code` | `VARCHAR(50)` | Không | Mã giao dịch ngân hàng |
| `payer_occupant_id` | `UUID` | Không | Người nộp trong danh sách người ở; trống khi chọn "Khác" |
| `payer_name` | `VARCHAR(100)` | Có | Họ tên người nộp in trên biên lai |
| `paid_on` | `DATE` | Có | Không sau hôm nay theo giờ Việt Nam |
| `status` | `VARCHAR(25)` | Có | `VALID`, `PENDING_CANCELLATION`, `CANCELLED` |
| `recorded_by`, `recorded_at` | `UUID`, `TIMESTAMPTZ` | Có | Kế toán ghi nhận |
| `cancelled_at`, `cancel_reason` | `TIMESTAMPTZ`, `TEXT` | Không | Thông tin hủy khi được duyệt |

**Bảng** `invoice_refunds`

Bảng 3.14: Đặc tả bảng invoice_refunds

| Cột | Kiểu | Bắt buộc | Ràng buộc, mô tả |
|---|---|---|---|
| `id` | `UUID` | Có | Khóa chính |
| `refund_number` | `VARCHAR(30)` | Có | Duy nhất, dạng `PH-YYYYMM-xxxx` |
| `invoice_id` | `UUID` | Có | Khóa ngoại tới hóa đơn trả thừa |
| `amount` | `BIGINT` | Có | `> 0`, không vượt `refund_due` của hóa đơn khi lập |
| `method` | `VARCHAR(20)` | Có | `CASH`, `BANK_TRANSFER` (trả lại người thuê), `OFFSET` (cấn trừ sang hóa đơn khác) |
| `target_invoice_id`, `credit_payment_id` | `UUID` | Điều kiện | Chỉ khi `OFFSET`: hóa đơn được cấn trừ (cùng hợp đồng) và thanh toán `CREDIT` tạo ra ở hóa đơn đó |
| `recipient_name` | `VARCHAR(100)` | Điều kiện | Người nhận tiền khi trả lại; trống khi cấn trừ |
| `refunded_on` | `DATE` | Có | Không sau hôm nay |
| `recorded_by`, `recorded_at` | `UUID`, `TIMESTAMPTZ` | Có | Kế toán lập phiếu; phiếu không sửa, không xóa |
| `status` | `VARCHAR(30)` | Có | `VALID`, `PENDING_CANCELLATION` (vẫn tính vào số đã hoàn), `CANCELLED`; chỉ đổi qua yêu cầu hủy có duyệt |
| `cancelled_at`, `cancel_reason` | `TIMESTAMPTZ`, `TEXT` | Không | Thời điểm và lý do hủy; có khi và chỉ khi `CANCELLED` |

#### 3.6.4. Ràng buộc toàn vẹn

Thiết kế có 22 ràng buộc duy nhất, 21 ràng buộc miền giá trị và 17 quy tắc toàn vẹn liên bảng. Các ràng buộc quan trọng nhất:

Bảng 3.15: Ràng buộc toàn vẹn

| Loại | Ràng buộc |
|---|---|
| Duy nhất | Tên đăng nhập, mã phòng, tên khoản thu (không phân biệt hoa thường); (khoản thu, ngày hiệu lực); (phòng, loại công tơ, kỳ); kỳ hóa đơn; (phòng, kỳ) của hóa đơn; mã hóa đơn; số biên lai; một người đứng tên mỗi hợp đồng; tối đa một yêu cầu hủy đang chờ mỗi thanh toán và mỗi phiếu hoàn tiền; số hợp đồng giấy khi có; (hợp đồng, ngày bắt đầu chu kỳ) của hóa đơn chu kỳ; số phiếu hoàn tiền |
| Miền giá trị | Chỉ số mới không nhỏ hơn chỉ số cũ và tiêu thụ bằng hiệu hai chỉ số; hạn thanh toán không trước ngày thu; các cột tiền của hóa đơn khớp công thức ở bảng `invoices`; người duyệt phiếu điều chỉnh, yêu cầu hủy và phiếu thay công tơ khác người gửi, riêng phiếu đã rút thì người đóng phiếu là người gửi; người ở chưa ẩn phải đủ họ tên, ngày sinh, quê quán, CCCD 12 chữ số; chu kỳ thu tiền phòng từ 1 đến 12 tháng; phiếu cấn trừ phải có hóa đơn được cấn trừ, phiếu trả lại phải có người nhận; phiếu hoàn đã hủy phải có thời điểm và lý do hủy |
| Liên bảng | Không giao thời gian hợp đồng của một phòng; không đặt bảo trì khi phòng có hợp đồng hiệu lực hoặc sắp hiệu lực; hợp đồng hiệu lực luôn có ít nhất một người đang ở; chỉ số cũ của kỳ bằng chỉ số mới của kỳ trước hoặc chỉ số bàn giao; chỉ số bị khóa sau khi phát hành; đơn giá đã dùng không sửa, xóa; hợp đồng đã có hóa đơn không đổi ngày bắt đầu, phòng, giá thuê, chu kỳ, chỉ số bàn giao; CCCD không trùng giữa những người có thời gian ở giao nhau; mỗi ngày ở chỉ tính tiền phòng một lần (hóa đơn tháng, thanh lý bỏ những ngày đã thu trước theo chu kỳ); phiếu hoàn tiền không vượt số trả thừa; không hủy thanh toán khi số đã trả còn lại nhỏ hơn số đã hoàn; phiếu hoàn chỉ đổi trạng thái qua yêu cầu hủy có duyệt, hủy phiếu cấn trừ thì hủy kèm khoản cấn trừ và không được làm số đã trả còn lại của hóa đơn được cấn trừ nhỏ hơn số hóa đơn đó đã hoàn; chỉ người gửi rút được phiếu, yêu cầu còn chờ duyệt và rút lại không đổi số tiền nào |
| Bất biến | Không xóa vật lý tài khoản, hợp đồng, hóa đơn, phiếu điều chỉnh, thanh toán, phiếu hoàn tiền, yêu cầu, nhật ký; mọi thay đổi tiền, hợp đồng, tài khoản và việc xem, xuất CCCD đều ghi nhật ký trong cùng giao dịch |

#### 3.6.5. Quy ước dữ liệu

Bảng 3.16: Quy ước dữ liệu

| Vấn đề | Quy ước |
|---|---|
| Tiền | Số nguyên đồng (`BIGINT`), không dùng số thực; chỉ tổng hóa đơn được làm tròn |
| Thời gian | Múi giờ `Asia/Ho_Chi_Minh` cho "hôm nay", hạn thanh toán, kỳ hóa đơn |
| Trạng thái suy ra | Trạng thái phòng (trống, đang thuê), hợp đồng (chưa hiệu lực, hiệu lực), hóa đơn quá hạn, tài khoản người thuê chỉ đọc hoặc khóa đều tính khi đọc |
| Ẩn dữ liệu cá nhân | Sau 1 năm kể từ ngày rời đi, xóa ngày sinh, quê quán, CCCD, SĐT; giữ họ tên để đọc hóa đơn cũ |
| Bảo vệ CSDL | NestJS kết nối trực tiếp bằng chuỗi kết nối riêng; không dùng Supabase Auth; mọi bảng bật RLS và không có policy, để API tự động của Supabase không đọc được dữ liệu |
| Sao lưu | Gói miễn phí của Supabase không có sao lưu tự động và tạm dừng dự án sau 7 ngày ít hoạt động. Bản hiện tại chưa có tác vụ sao lưu tự động ra ngoài Supabase; sao lưu bằng `pg_dump` làm thủ công (mục 6.4) |

### 3.7. Thiết kế giao diện lập trình (API)

#### 3.7.1. Quy ước chung

Bảng 3.17: Quy ước chung của API

| Mục | Quy ước |
|---|---|
| Đường dẫn gốc | `/api/v1`; chỉ HTTPS ở bản triển khai |
| Định dạng | JSON, UTF-8; tên trường tiếng Anh dạng camelCase; trường bị ẩn theo quyền không xuất hiện |
| Kiểu dữ liệu | `id` là UUID; `money` là số nguyên đồng; `date` dạng `YYYY-MM-DD`; `period` dạng `YYYY-MM`; `enum` chữ in hoa |
| Phản hồi thành công | `data`; danh sách có thêm `meta` (`page`, `pageSize`, `totalItems`, `totalPages`) |
| Phản hồi lỗi | `error.code` (mã ổn định), `error.message` (tiếng Việt), `error.details` (lỗi từng trường), `error.requestId` |
| Phân trang, lọc | `page` (mặc định 1), `pageSize` (mặc định 20, tối đa 100), `sort` (dấu `-` để giảm dần), `q` (không phân biệt hoa thường và không dấu) |
| Mã HTTP | 200, 201, 204 thành công; 400 dữ liệu sai; 401 chưa đăng nhập hoặc sai thông tin; 403 không có quyền; 404 không tìm thấy; 409 trạng thái không cho phép; 429 sai đăng nhập quá số lần; 500 lỗi máy chủ |
| Chống gửi lặp | Header `Idempotency-Key` bắt buộc khi ghi nhận thanh toán và lập phiếu hoàn tiền, khuyến nghị khi nhập hợp đồng và phát hành hóa đơn; cùng khóa, cùng nội dung trong 24 giờ trả lại kết quả lần đầu |
| Giao dịch | Nhập hợp đồng, phát hành, ghi nhận thanh toán, duyệt điều chỉnh, duyệt hủy, lập phiếu hoàn tiền, duyệt yêu cầu người ở chạy trong một giao dịch |

#### 3.7.2. Danh mục endpoint

API gồm 109 endpoint chia 13 nhóm.

Bảng 3.18: Danh mục endpoint theo nhóm

| Nhóm | Số endpoint | Endpoint chính | Vai trò |
|---|---|---|---|
| Xác thực | 5 | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password`, `POST /auth/refresh` | Mọi vai trò |
| Tài khoản | 9 | `GET`, `POST /users`; `PUT /users/{userId}/roles`; khóa, mở khóa; `POST /users/{userId}/reset-password`; `PATCH /me/profile` | QT; QL đặt lại mật khẩu |
| Phòng | 4 | `GET`, `POST /rooms`; `GET`, `PATCH /rooms/{roomId}` | QL ghi; CN, KT đọc |
| Hợp đồng | 9 | `POST /contracts`; `PATCH /contracts/{contractId}`; `POST .../renew`; `POST .../end`; `PUT .../services` | QL ghi; CN, KT đọc |
| Người ở | 6 | `GET`, `POST /rooms/{roomId}/occupants`; `GET`, `PATCH /occupants/{occupantId}`; `POST .../move-out`; `GET /occupants/export` | QL |
| Bảng giá | 6 | `GET`, `POST /charge-types`; `PATCH /charge-types/{chargeTypeId}`; `GET`, `POST`, `DELETE .../prices` | CN ghi |
| Chỉ số, thay công tơ | 7 | `GET`, `PUT /meter-readings`; `POST`, `GET /meter-replacements`; duyệt, từ chối, rút lại phiếu thay | QL ghi chỉ số, lập và rút lại phiếu thay; CN duyệt |
| Kỳ hóa đơn, hóa đơn | 13 | `POST /billing-periods`; `GET .../preview`; `POST .../issue`; khoản phát sinh; `GET`, `PUT /billing-settings`; `GET /invoices`, `GET /invoices/{invoiceId}` | KT lên lịch; QL phát hành |
| Điều chỉnh hóa đơn | 5 | `POST /invoices/{invoiceId}/adjustments`; `POST /adjustments/{adjustmentId}/approve`, `.../reject`, `.../withdraw` | KT lập, rút lại; QL, CN duyệt |
| Thanh toán, hoàn tiền | 17 | `POST`, `GET /payments`; `GET .../receipt`; `POST .../cancellation-requests`; duyệt, từ chối, rút lại yêu cầu hủy; `POST /invoices/{invoiceId}/refunds`, `GET /refunds`; `POST /refunds/{refundId}/cancellation-requests`, `GET /refund-cancellation-requests`; duyệt, từ chối, rút lại yêu cầu hủy phiếu hoàn | KT ghi, gửi và rút lại yêu cầu hủy; QL, CN duyệt hủy |
| Báo cáo, thu chi, tìm kiếm | 10 | `GET /reports/debts`, `/reports/revenue`, `/reports/profit`, `/reports/occupancy`; xuất Excel; loại chi, khoản chi; `GET /search` | KT, CN, QL theo báo cáo |
| Cổng người thuê, yêu cầu | 13 | `GET /me/room`, `/me/invoices`, `/me/payments`, `/me/contract`; `POST`, `GET /me/requests`; `GET /requests`; duyệt, từ chối, cập nhật trạng thái yêu cầu | NT; QL xử lý |
| Thông báo, nhật ký, hệ thống | 5 | `GET /notifications`; đánh dấu đã đọc; `GET /audit-logs`; `GET /health` | Mọi vai trò; CN xem nhật ký |

#### 3.7.3. Đặc tả mẫu: ghi nhận thanh toán

Bảng 3.19: Thông tin chung của API ghi nhận thanh toán

| Mục | Nội dung |
|---|---|
| Endpoint | `POST /api/v1/payments` |
| Vai trò | `ACCOUNTANT` |
| Header | `Idempotency-Key` (bắt buộc) |
| Ghi nhật ký | Có (`PAYMENT_CREATED`) |

Bảng 3.20: Dữ liệu vào của API ghi nhận thanh toán

| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| `invoiceId` | id | Có | Hóa đơn đã phát hành |
| `amount` | money | Có | `> 0`; không vượt số còn nợ |
| `method` | enum | Có | `CASH`, `BANK_TRANSFER` |
| `referenceCode` | string | Không | Tối đa 50 ký tự |
| `payerOccupantId` | id | Điều kiện | Một trong hai trường người nộp; phải là người ở của phòng thuộc hóa đơn |
| `payerName` | string | Điều kiện | Khi chọn "Khác"; 1 đến 100 ký tự |
| `paidOn` | date | Có | Không sau hôm nay |
| `note` | string | Không | Tối đa 500 ký tự |

Phản hồi `201` gồm thanh toán vừa tạo và tóm tắt hóa đơn (`amountDue`, `paidAmount`, `balance`, `status`). Lỗi: `VALIDATION_ERROR` (400) với thông báo "Vui lòng nhập khoản nộp hợp lí!" khi thiếu hóa đơn hoặc người nộp; `INVOICE_ALREADY_PAID` (409); `AMOUNT_EXCEEDS_BALANCE` (409); `IDEMPOTENCY_KEY_REQUIRED` (400); `IDEMPOTENCY_KEY_REUSED` (409); `FORBIDDEN` (403).

Ví dụ: hóa đơn 3.978.000 đ. Lần 1 nộp 2.000.000 đ: trạng thái `PARTIALLY_PAID`, còn nợ 1.978.000 đ. Lần 2 nộp 1.978.000 đ: trạng thái `PAID`, còn nợ 0.

#### 3.7.4. Quy tắc tính hóa đơn

Bảng 3.21: Quy tắc tính hóa đơn

| Bước | Quy tắc |
|---|---|
| Phòng được lập | Có hợp đồng chưa kết thúc, bắt đầu không sau ngày cuối tháng thu; bỏ phòng trống, bảo trì |
| Ngày chốt | Ngày muộn hơn giữa ngày đầu tháng thu và ngày bắt đầu hợp đồng |
| Đơn giá | Đơn giá có ngày hiệu lực muộn nhất không sau ngày chốt |
| Số người | Người ở có ngày vào không sau ngày chốt và chưa rời đi trước ngày chốt |
| Khoản áp dụng | Khoản bắt buộc đang dùng; khoản tùy chọn mà hợp đồng đăng ký trong kỳ; khoản phát sinh của phòng |
| Số lượng | Tiền phòng: 1 × giá thuê tại ngày chốt; theo chỉ số: chỉ số mới trừ chỉ số cũ; theo người: số người; theo phòng: 1; theo xe: số xe đăng ký; phát sinh: 1 × số tiền |
| Tháng đầu | Nếu hợp đồng bắt đầu sau ngày đầu tháng: các dòng tiền phòng, theo người, theo phòng, theo xe nhân tỷ lệ số ngày ở trên số ngày của tháng, làm tròn đến đồng |
| Tiền phòng theo chu kỳ | Hợp đồng có chu kỳ từ 2 tháng: hóa đơn tháng không có tiền phòng của những ngày đã thu trước bằng hóa đơn chu kỳ (mục 3.7.5); các khoản khác tính như trên |
| Tổng | Cộng các dòng; làm tròn tổng đến 1.000 đ theo hướng gần nhất (phần lẻ từ 500 đ làm tròn lên) |
| Số còn nợ | Phải trả = tổng + điều chỉnh đã duyệt; đã trả = thanh toán hợp lệ và đang chờ hủy; đã hoàn = tổng phiếu hoàn tiền; còn nợ = phải trả trừ (đã trả trừ đã hoàn) nếu dương, ngược lại phần chênh là tiền trả thừa (mục 3.7.6) |
| Trạng thái | Trả thừa nếu có tiền trả thừa; đã thanh toán nếu còn nợ bằng 0; quá hạn nếu hôm nay sau hạn; thanh toán một phần nếu đã trả lớn hơn 0; còn lại chưa thanh toán |

Ví dụ hóa đơn phòng P101 kỳ 2026-11 (2 người ở, 1 xe máy, điện từ 1.200 đến 1.350, nước từ 40 đến 48):

Bảng 3.22: Ví dụ hóa đơn phòng P101 kỳ 2026-11

| Dòng | Số lượng | Đơn giá | Thành tiền |
|---|---|---|---|
| Tiền phòng | 1 | 3.000.000 | 3.000.000 |
| Điện | 150 | 3.456 | 518.400 |
| Nước | 8 | 25.000 | 200.000 |
| Wifi | 1 | 100.000 | 100.000 |
| Vệ sinh | 2 | 30.000 | 60.000 |
| Gửi xe máy | 1 | 100.000 | 100.000 |
| Tổng trước làm tròn | | | 3.978.400 |
| Làm tròn | | | -400 |
| Tổng hóa đơn | | | 3.978.000 |

#### 3.7.5. Tiền phòng thu trước theo chu kỳ

Hợp đồng ghi chu kỳ thu tiền phòng từ 1 đến 12 tháng (BR-26). Mỗi lần gia hạn mở một đoạn mới của hợp đồng với giá thuê và chu kỳ riêng; chu kỳ chỉ đổi khi gia hạn. Với đoạn có chu kỳ từ 2 tháng:

Bảng 3.23: Quy tắc thu tiền phòng theo chu kỳ

| Quy tắc | Nội dung |
|---|---|
| Chia chu kỳ | Theo tháng dương lịch: chu kỳ đầu từ ngày bắt đầu đoạn đến hết tháng thứ N (tính cả tháng bắt đầu); các chu kỳ sau bắt đầu ngày 1, mỗi chu kỳ N tháng; chu kỳ cuối dừng ở ngày kết thúc đoạn |
| Hóa đơn | Mỗi chu kỳ một hóa đơn `RENT_CYCLE`, không thuộc kỳ tháng; mỗi tháng một dòng tiền phòng, tháng lẻ tính theo ngày; ngày lập là ngày bắt đầu chu kỳ, hạn thanh toán là ngày đó cộng số ngày đến hạn mặc định (như hóa đơn tháng) |
| Thời điểm lập | Chu kỳ đầu lập ngay khi nhập hợp đồng; các chu kỳ sau do tác vụ hằng ngày lập trước 5 ngày, chạy lại không lập trùng |
| Không tính trùng | Hóa đơn tháng và hóa đơn thanh lý bỏ tiền phòng của những ngày đã thu trước; những ngày ở quá hạn chưa thanh lý thì tính ở hóa đơn tháng |
| Kết thúc trước hạn | Tôn trọng hợp đồng: không tự hoàn. Hợp đồng quy định hoàn thì Kế toán lập phiếu điều chỉnh giảm hóa đơn chu kỳ, được duyệt rồi xử lý phần trả thừa như mục 3.7.6 |

Ví dụ phòng P102, hợp đồng từ 20/11/2026 đến 19/11/2027, giá thuê 3.000.000 đ, chu kỳ 3 tháng:

Bảng 3.24: Ví dụ chia chu kỳ tiền phòng của phòng P102

| Chu kỳ | Khoảng ngày | Lập ngày | Số tiền |
|---|---|---|---|
| 1 | 20/11/2026 đến 31/01/2027 | Khi nhập hợp đồng | 3.000.000 × 11/30 + 2 × 3.000.000 = 7.100.000 |
| 2 | 01/02/2027 đến 30/04/2027 | 27/01/2027 | 9.000.000 |
| 3 | 01/05/2027 đến 31/07/2027 | 26/04/2027 | 9.000.000 |
| 4 | 01/08/2027 đến 31/10/2027 | 27/07/2027 | 9.000.000 |
| 5 | 01/11/2027 đến 19/11/2027 | 27/10/2027 | 3.000.000 × 19/30 = 1.900.000 |

Tổng 36.000.000 đ, đúng 12 tháng tiền phòng. Hóa đơn tháng của phòng này chỉ còn điện nước và dịch vụ.

#### 3.7.6. Hoàn tiền trả thừa

Phiếu điều chỉnh giảm được làm số phải trả nhỏ hơn số đã trả, kể cả với hóa đơn đã trả đủ hoặc đã cấn trừ tiền cọc (BR-25). Khi phiếu được duyệt, hóa đơn chuyển trạng thái trả thừa. Kế toán lập phiếu hoàn tiền (`POST /invoices/{invoiceId}/refunds`, BR-39): trả lại người thuê bằng tiền mặt hoặc chuyển khoản, hoặc cấn trừ vào hóa đơn còn nợ khác của cùng hợp đồng (hệ thống tạo thanh toán `CREDIT` ở hóa đơn đó). Số hoàn không vượt số trả thừa; phiếu không sửa, không xóa; không hủy được thanh toán nếu hủy xong số đã trả còn lại nhỏ hơn số đã hoàn. Phiếu lập sai thì Kế toán gửi yêu cầu hủy kèm lý do (`POST /refunds/{refundId}/cancellation-requests`), Quản lý hoặc Chủ nhà khác người gửi duyệt. Phiếu chờ hủy vẫn tính vào số đã hoàn; duyệt hủy thì hóa đơn tính lại và trở lại trả thừa. Hủy phiếu cấn trừ thì thanh toán `CREDIT` đi kèm cũng hủy, hóa đơn được cấn trừ nợ lại; không hủy được nếu bỏ khoản đó làm số đã trả còn lại của hóa đơn được cấn trừ nhỏ hơn số hóa đơn đó đã hoàn. Doanh thu của tháng bằng tiền thực thu trừ tiền trả lại (không tính phiếu đã hủy); khoản cấn trừ không làm đổi doanh thu.

Bảng 3.25: Số liệu hóa đơn qua các bước hoàn tiền trả thừa

| Bước | Phải trả | Đã trả | Đã hoàn | Còn nợ | Trả thừa | Trạng thái |
|---|---|---|---|---|---|---|
| Hóa đơn đã trả đủ | 3.978.000 | 3.978.000 | 0 | 0 | 0 | Đã thanh toán |
| Duyệt phiếu giảm 150.000 do thu thừa | 3.828.000 | 3.978.000 | 0 | 0 | 150.000 | Trả thừa |
| Trả lại 150.000 tiền mặt | 3.828.000 | 3.978.000 | 150.000 | 0 | 0 | Đã thanh toán |
| Duyệt hủy phiếu trả lại vì lập nhầm | 3.828.000 | 3.978.000 | 0 | 0 | 150.000 | Trả thừa |

#### 3.7.7. Mã lỗi

API định nghĩa 69 mã lỗi nghiệp vụ ổn định để giao diện hiển thị thông báo tiếng Việt: 5 mã cho dữ liệu sai (400), 2 mã xác thực (401), 6 mã phân quyền (403), 2 mã không tìm thấy (404), 50 mã xung đột trạng thái (409), 1 mã dữ liệu quá lớn (413), 2 mã giới hạn tần suất (429) và 1 mã lỗi máy chủ (500). Một số mã tiêu biểu:

Bảng 3.26: Một số mã lỗi tiêu biểu của API

| Mã lỗi | HTTP | Thông báo |
|---|---|---|
| `INVALID_CREDENTIALS` | 401 | Tài khoản hoặc mật khẩu không chính xác |
| `ACCOUNT_LOCKED` | 403 | Tài khoản đã bị khóa |
| `PASSWORD_CHANGE_REQUIRED` | 403 | Bạn cần đổi mật khẩu trước khi tiếp tục |
| `SELF_APPROVAL_NOT_ALLOWED` | 403 | Bạn không thể tự duyệt yêu cầu do chính mình gửi |
| `NOT_REQUESTER` | 403 | Chỉ người gửi mới rút lại được |
| `TENANT_READ_ONLY` | 403 | Hợp đồng đã kết thúc, tài khoản chỉ còn quyền xem |
| `RESOURCE_NOT_FOUND` | 404 | Không tìm thấy dữ liệu |
| `CONTRACT_PERIOD_OVERLAP` | 409 | Thời gian hợp đồng trùng với hợp đồng khác của phòng |
| `METER_READING_LOCKED` | 409 | Hóa đơn kỳ này đã phát hành, hãy dùng phiếu điều chỉnh |
| `INVOICE_ALREADY_PAID` | 409 | Hóa đơn đã được thanh toán đủ |
| `AMOUNT_EXCEEDS_BALANCE` | 409 | Số tiền vượt quá số còn nợ (kèm số còn nợ) |
| `ADJUSTMENT_EXCEEDS_TOTAL` | 409 | Số tiền giảm vượt quá tổng phải trả của hóa đơn |
| `AMOUNT_EXCEEDS_REFUND_DUE` | 409 | Số tiền vượt quá số tiền trả thừa (kèm số trả thừa) |
| `REFUND_TARGET_HAS_REFUND` | 409 | Hóa đơn được cấn trừ đã hoàn tiền, không hủy được phiếu cấn trừ này |
| `CONTRACT_HAS_INVOICE` | 409 | Hợp đồng đã có hóa đơn, không đổi được ngày bắt đầu, ngày kết thúc, giá thuê, chu kỳ thu tiền phòng hoặc chỉ số bàn giao |
| `TOO_MANY_LOGIN_ATTEMPTS` | 429 | Bạn đã đăng nhập sai nhiều lần, vui lòng thử lại sau 15 phút |

### 3.8. Thiết kế bảo mật và phân quyền

#### 3.8.1. Xác thực và phiên

Bảng 3.27: Thiết kế xác thực và phiên

| Mục | Thiết kế |
|---|---|
| Phiên | Sau khi đăng nhập, máy chủ đặt cookie phiên `HttpOnly`, `Secure`, `SameSite=Lax`; mã JavaScript của trang không đọc được phiên |
| Hết hạn | 30 phút không hoạt động; tối đa 12 giờ từ khi đăng nhập |
| Thu hồi phiên | Mỗi tài khoản có số phiên bản phiên; đổi mật khẩu, đặt lại mật khẩu hoặc khóa tài khoản làm tăng số này, mọi phiên cũ hết hiệu lực |
| Chống giả mạo yêu cầu | Với yêu cầu thay đổi dữ liệu, máy chủ kiểm tra header `Origin` khớp địa chỉ của ứng dụng |
| Mật khẩu | Lưu dạng băm một chiều; 8 đến 72 ký tự, có chữ và số; mật khẩu tạm buộc đổi ở lần đăng nhập đầu |
| Đăng nhập sai | 5 lần sai liên tiếp trong 15 phút với cùng tên đăng nhập từ cùng địa chỉ IP thì tạm chặn 15 phút; đếm trong bảng riêng theo tên đăng nhập và địa chỉ IP nên không lộ tài khoản có tồn tại |
| Giới hạn tần suất | Mỗi địa chỉ IP tối đa 120 yêu cầu mỗi phút; đăng nhập và đổi mật khẩu tối đa 10 lần mỗi phút |

#### 3.8.2. Phân quyền

Máy chủ kiểm tra hai lớp cho mọi yêu cầu: theo vai trò (không có vai trò phù hợp trả 403) và theo dữ liệu (người thuê chỉ truy cập dữ liệu của hợp đồng mình đứng tên; không thuộc thì trả 404).

Bảng 3.28: Phân quyền theo nhóm chức năng

| Nhóm chức năng | QT | CN | QL | KT | NT |
|---|---|---|---|---|---|
| Xác thực | Có | Có | Có | Có | Có |
| Tài khoản nhân viên | Ghi | Không | Đặt lại mật khẩu | Không | Chỉ của mình |
| Phòng | Không | Đọc | Ghi | Đọc | Không |
| Hợp đồng | Không | Đọc | Ghi | Đọc | Đọc của mình |
| Người ở | Không | Số liệu tổng hợp | Ghi | Tên và phòng | Họ tên người cùng phòng |
| Bảng giá | Không | Ghi | Đọc | Đọc | Không |
| Chỉ số, thay công tơ | Không | Đọc, duyệt phiếu thay | Ghi, lập và rút lại phiếu thay | Đọc | Không |
| Hóa đơn | Không | Đọc | Lập, phát hành | Lên lịch kỳ thu, đặt lịch thu mặc định, đọc | Đọc phòng mình |
| Điều chỉnh | Không | Đọc, duyệt | Đọc, duyệt | Lập, rút lại phiếu | Không |
| Thanh toán, hoàn tiền | Không | Đọc, duyệt hủy thanh toán và phiếu hoàn | Đọc, duyệt hủy thanh toán và phiếu hoàn | Ghi, lập phiếu hoàn tiền, gửi và rút lại yêu cầu hủy | Đọc phòng mình |
| Báo cáo, thu chi | Không | Doanh thu, lợi nhuận, công nợ, lấp đầy, khoản chi, thêm loại chi | Lấp đầy, tìm kiếm | Công nợ, khoản chi, tìm kiếm | Không |
| Yêu cầu người thuê | Không | Không | Xử lý | Không | Gửi, theo dõi |
| Nhật ký | Không | Đọc | Không | Không | Không |

Người gửi phiếu điều chỉnh, yêu cầu hủy thanh toán, yêu cầu hủy phiếu hoàn hoặc phiếu thay công tơ không được tự duyệt; chỉ người gửi được rút lại phiếu còn chờ duyệt, người khác gọi thì nhận lỗi `NOT_REQUESTER` dù có cùng vai trò. Chủ nhà được duyệt cùng Quản lý để tòa chỉ có một Quản lý vẫn có người duyệt.

#### 3.8.3. Bảo vệ dữ liệu cá nhân

Bảng 3.29: Trường dữ liệu người ở được xem theo vai trò

| Trường của người ở | QL | KT | CN | NT |
|---|---|---|---|---|
| Họ tên, phòng | Có | Có | Chỉ số liệu tổng hợp | Họ tên người cùng phòng |
| SĐT, quan hệ, ngày vào, ngày rời | Có | Không | Không | Không |
| CCCD, ngày sinh, giới tính, quê quán | Chỉ ở màn hình chi tiết, mỗi lần xem ghi nhật ký | Không | Không | Không |

Xuất danh sách người ở cũng được ghi nhật ký. Dữ liệu cá nhân của người đã chuyển đi được ẩn sau 1 năm. Bản demo chỉ dùng dữ liệu giả.

#### 3.8.4. Ranh giới tin cậy

Bảng 3.30: Ranh giới tin cậy

| Ranh giới | Thiết kế |
|---|---|
| Trình duyệt và ứng dụng | Mọi dữ liệu từ trình duyệt đều có thể bị sửa; chỉ dùng HTTPS; máy chủ kiểm tra lại toàn bộ |
| Next.js và NestJS | NestJS không tin bất kỳ kiểm tra nào của giao diện; CORS chỉ cho địa chỉ của ứng dụng |
| NestJS và CSDL | Chỉ máy chủ ứng dụng có chuỗi kết nối; khóa của Supabase không đưa ra giao diện; RLS chặn API tự động của Supabase |
| Kho mã và hạ tầng | Bí mật nằm trong biến môi trường của Vercel, Railway, không nằm trong kho mã; chỉ người được giao mới có quyền triển khai |
| Dữ liệu rời hệ thống | File xuất ghi nhật ký và chỉ chứa dữ liệu cần thiết |

### 3.9. Thiết kế xử lý đồng thời và toàn vẹn

Bảng 3.31: Tình huống đồng thời và cách xử lý

| Tình huống | Thiết kế |
|---|---|
| Hai kế toán cùng ghi nhận cho một hóa đơn | Khóa theo hóa đơn, tính lại số còn nợ khi lưu; người sau nhận lỗi đã trả đủ hoặc vượt số còn nợ |
| Ghi nhận đúng lúc duyệt điều chỉnh giảm hoặc duyệt hủy | Mọi thao tác tiền khóa hóa đơn và tính số còn nợ từ dữ liệu mới nhất; điều chỉnh làm phải trả nhỏ hơn đã trả thì hóa đơn chuyển trả thừa |
| Hai kế toán cùng lập phiếu hoàn tiền cho một hóa đơn | Khóa hóa đơn trả thừa và hóa đơn được cấn trừ (theo thứ tự cố định để tránh khóa chéo) rồi tính lại số trả thừa; người sau nhận lỗi vượt số trả thừa |
| Bấm lưu hai lần, mạng gửi lại | Khóa chống gửi lặp: cùng khóa và cùng nội dung trả lại kết quả lần đầu |
| Hai quản lý cùng phát hành một kỳ | Khóa duy nhất (phòng, kỳ); phòng đã có hóa đơn nằm trong danh sách bỏ qua |
| Hai quản lý cùng nhập hợp đồng cho một phòng | Khóa phòng khi nhập; CSDL bảo đảm không giao thời gian; chỉ một người thành công |
| Chủ nhà đổi giá khi Quản lý đang xem trước | Phát hành tính lại tại thời điểm phát hành theo quy tắc ngày chốt; không dùng số liệu giao diện gửi lên |
| Người gửi rút lại đúng lúc người duyệt đang duyệt | Khóa dòng phiếu trước khi kiểm tra trạng thái; thao tác nào ghi trước thì thành công, thao tác sau nhận lỗi yêu cầu đã được xử lý |
| Duyệt hủy phiếu cấn trừ đúng lúc có thao tác tiền trên hóa đơn được cấn trừ | Khóa cả hai hóa đơn theo cùng thứ tự như khi lập phiếu, rồi kiểm tra lại số đã hoàn của hóa đơn được cấn trừ ngay lúc duyệt |
| Tác vụ định kỳ chạy lại | Mỗi (hóa đơn, loại thông báo) chỉ tạo một thông báo; mỗi (hợp đồng, ngày bắt đầu chu kỳ) chỉ có một hóa đơn chu kỳ |
| Lập hóa đơn chu kỳ đúng lúc kết thúc hoặc gia hạn hợp đồng | Tác vụ khóa hợp đồng khi lập; hợp đồng đã kết thúc thì không lập; mỗi hợp đồng một giao dịch riêng, hợp đồng lỗi không làm hỏng hợp đồng khác |

### 3.10. Thiết kế triển khai

![Hình 3.16: Sơ đồ triển khai](images/trien-khai.png)

Bảng 3.32: Thành phần triển khai

| Thành phần | Nơi chạy | Ghi chú |
|---|---|---|
| Next.js | Vercel | Triển khai từ thư mục `client` của kho mã; địa chỉ API đặt bằng biến `NEXT_PUBLIC_API_URL` lúc build, đổi địa chỉ thì phải build lại |
| NestJS | Railway | Chạy ảnh Docker build từ `apis/Dockerfile` dưới quyền người dùng thường; gồm API, tác vụ định kỳ và gửi thư; Railway tự đặt cổng |
| PostgreSQL | Supabase | Chỉ dùng làm CSDL; RLS bật, không policy; tắt Supabase Auth |
| Gửi email | Resend | Dùng khi đặt `EMAIL_NOTIFICATIONS=resend`; khi phát triển và kiểm thử dùng chế độ `mock` chỉ chép thư, không gửi |
| Chạy trên máy | Docker Compose và Supabase CLI | Dùng khi phát triển; cũng là phương án dự phòng khi dịch vụ trực tuyến gặp sự cố |

Cấu hình đọc từ biến môi trường, tách theo môi trường phát triển và triển khai: chuỗi kết nối `DATABASE_URL`, khóa ký phiên `JWT_SECRET` (tối thiểu 32 ký tự), danh sách địa chỉ được gọi API `CORS_ORIGINS` (địa chỉ Vercel), `TRUST_PROXY` để đọc đúng địa chỉ IP sau proxy của Railway, khóa Resend. Kho mã có `.env.example` không chứa giá trị thật. CI GitHub Actions chạy kiểm thử cho mọi pull request và mỗi lần đưa mã lên nhánh `dev`, `main`; chưa có sao lưu tự động ra ngoài Supabase (mục 6.4).

### 3.11. Thiết kế giao diện

#### 3.11.1. Bố cục và quy ước chung

Mọi màn hình làm việc dùng chung một bố cục **trái, đầu, thân** trên khung màn hình rộng 1440 điểm ảnh. Trang đăng nhập chưa có menu nên dùng bố cục **đầu, thân, đuôi**.

Bảng 3.33: Các vùng của bố cục chung

| Vùng | Loại vùng | Nội dung |
|---|---|---|
| Bên trái | Vùng tương tác | Logo ASHES; menu chức năng chia nhóm "Tài khoản & Hệ thống", "Người thuê", "Quản lý vận hành", "Hóa đơn & Thu phí", "Báo cáo & Thống kê", chỉ hiện mục mà vai trò được dùng; các trang cùng việc gom dưới một mục cha thả xuống (Phòng & người ở, Điện nước, Kỳ thu & hóa đơn, Thanh toán & phiếu, Báo cáo), mục cha chứa trang đang mở thì mở sẵn, vai trò chỉ dùng một mục con thì hiện thẳng mục đó; nút người dùng (họ tên, vai trò) ở cuối mở menu Thông tin tài khoản, Đổi mật khẩu, Đăng xuất; thu gọn được thành thanh biểu tượng, khi đó bấm mục cha thì danh sách mục con hiện bên phải |
| Phần đầu | Vùng tương tác | Nút thu gọn menu; đường dẫn vị trí theo nhóm menu; chuông thông báo kèm số chưa đọc; nút đổi giao diện sáng, tối; họ tên, tên đăng nhập của người dùng |
| Phần thân | Vùng kết xuất | Tiêu đề màn hình, mô tả ngắn, nút thao tác chính ở góc phải; bộ lọc; bảng dữ liệu hoặc các thẻ thông tin |

Quy ước chung cho mọi màn hình:

- Màu chủ đạo xanh đậm (#124e3b) theo logo ASHES; chữ Inter có đủ dấu tiếng Việt; có giao diện sáng và tối.
- Ngày hiện dạng dd/mm/yyyy, giờ theo múi giờ Việt Nam; tiền hiện dạng "3.000.000 ₫".
- Ô bắt buộc được ghi rõ; lỗi dữ liệu hiện ngay dưới ô nhập; lỗi chung hiện trong khung đỏ ở đầu biểu mẫu.
- Kết quả thao tác hiện bằng thông báo nổi ở góc phải phía trên.
- Thao tác khó hoàn tác (khóa tài khoản, đặt lại mật khẩu, xóa đơn giá, ngừng áp dụng khoản thu, rút lại phiếu, duyệt hủy phiếu hoàn) luôn có hộp xác nhận nêu rõ hậu quả.
- Thao tác phụ của mỗi dòng trong bảng gom vào menu "…" để bảng gọn.
- Mở màn hình không thuộc quyền thì hiện "Không có quyền truy cập" kèm nút "Về trang chính".

#### 3.11.2. Màn hình đăng nhập

![Hình 3.17: Màn hình đăng nhập](images/gd-dang-nhap.png)

Bảng 3.34: Đặc tả màn hình đăng nhập

| Phần tử giao diện | Nội dung | Loại | Thuộc tính | Ghi chú |
|---|---|---|---|---|
| Logo, tên ứng dụng | Nội dung một chiều, logo và chữ ASHES | Image, text label | Hiển thị | |
| Tiêu đề "Đăng nhập" | Nội dung một chiều, tên màn hình | Text label | Hiển thị | |
| Ô "Tên đăng nhập" | Nội dung tương tác, nhập tên đăng nhập | Text label + text input | Hiển thị; tự đặt con trỏ khi mở trang | Bắt buộc; không phân biệt hoa thường |
| Ô "Mật khẩu" | Nội dung tương tác, nhập mật khẩu | Text label + password input | Hiển thị; nút con mắt để hiện, ẩn ký tự | Bắt buộc |
| Nút "Đăng nhập" | Nội dung tương tác, gửi thông tin đăng nhập | Button | Sự kiện click, phím Enter | Khi đang gửi đổi thành "Đang đăng nhập..." và không bấm lại được |
| Khung thông báo lỗi | Nội dung một chiều, lý do không đăng nhập được | Alert | Hiện khi có lỗi | Bỏ trống thông tin; sai tài khoản hoặc mật khẩu; tài khoản bị khóa; bị tạm chặn |
| Khung hướng dẫn | Nội dung một chiều, cách lấy lại mật khẩu | Text label | Hiển thị | Không có chức năng tự đăng ký |
| Nút sáng, tối | Nội dung tương tác, đổi giao diện | Button | Sự kiện click | |

Đăng nhập thành công thì quay lại trang đang mở dở trước đó; nếu không có thì vào trang chính của vai trò: Quản lý, Chủ nhà, Kế toán vào danh sách phòng; Người thuê vào hợp đồng của mình; Quản trị hệ thống vào trang quản lý tài khoản. Tài khoản đang dùng mật khẩu tạm được chuyển sang màn hình Đổi mật khẩu.

#### 3.11.3. Màn hình thông tin tài khoản

![Hình 3.18: Màn hình thông tin tài khoản](images/gd-tai-khoan.png)

Bảng 3.35: Đặc tả màn hình thông tin tài khoản

| Phần tử giao diện | Nội dung | Loại | Thuộc tính | Ghi chú |
|---|---|---|---|---|
| Thẻ hồ sơ | Nội dung một chiều: chữ viết tắt, họ tên, tên đăng nhập, tình trạng, các vai trò | Card | Hiển thị | |
| Ô "Họ tên" | Nội dung một chiều | Text input | Chỉ đọc | Người thuê liên hệ ban quản lý, nhân viên liên hệ Quản trị hệ thống để sửa |
| Ô "Số điện thoại" | Nội dung tương tác | Text input | Sửa được | 10 chữ số, bắt đầu bằng 0; để trống là xóa |
| Ô "Email" | Nội dung tương tác | Text input | Sửa được | Đúng định dạng email, tối đa 150 ký tự; để trống là xóa |
| Nút "Lưu thay đổi", "Hoàn tác" | Nội dung tương tác | Button | Sự kiện click; chỉ bật khi có thay đổi | |
| Thẻ "Đăng nhập và bảo mật" | Tên đăng nhập, lần đăng nhập gần nhất, ngày tạo; nút sang Đổi mật khẩu | Card + button | Hiển thị | |
| Thẻ "Phòng đang thuê" | Mã phòng, hạn chỉ xem; nút xem hợp đồng | Card + button | Chỉ hiện với người thuê | |

Tài khoản người thuê có hợp đồng đã kết thúc (chỉ đọc) thấy thông báo chỉ còn quyền xem; các ô sửa bị khóa và không có nút lưu.

#### 3.11.4. Màn hình quản lý tài khoản

![Hình 3.19: Màn hình quản lý tài khoản với menu thao tác của một tài khoản](images/gd-quan-ly-tai-khoan.png)

Bảng 3.36: Đặc tả màn hình quản lý tài khoản

| Phần tử giao diện | Nội dung | Loại | Thuộc tính | Ghi chú |
|---|---|---|---|---|
| Nút "Tạo tài khoản" | Nội dung tương tác, mở hộp tạo tài khoản nhân viên | Button | Sự kiện click | |
| Bộ lọc | Tìm theo tên đăng nhập, họ tên; lọc theo vai trò, tình trạng; xóa bộ lọc | Text input, dropdown box, button | Sự kiện nhập, chọn | |
| Bảng tài khoản | Tên đăng nhập, họ tên, vai trò, tình trạng, lần đăng nhập gần nhất | Table | Sắp xếp theo cột; chia trang | Bấm tên đăng nhập để xem chi tiết |
| Menu "…" của dòng | Xem chi tiết, Sửa thông tin, Gán lại vai trò, Đặt lại mật khẩu, Khóa tài khoản hoặc Mở khóa | Dropdown menu | Sự kiện click | Không có Gán lại vai trò với tài khoản người thuê; tài khoản của chính mình không có Khóa và Đặt lại mật khẩu |
| Hộp chi tiết | Vai trò, tình trạng, nhãn mật khẩu tạm, họ tên, số điện thoại, email, lần đăng nhập, ngày tạo, phòng thuê; các nút thao tác nhanh | Dialog | Hiển thị | |
| Hộp sửa thông tin | Ô họ tên, số điện thoại, email | Dialog + text input | Sự kiện click "Lưu thay đổi" | Họ tên bắt buộc, tối đa 100 ký tự; tên đăng nhập không sửa được |
| Hộp khóa, mở khóa | Ô lý do, nút xác nhận | Dialog + textarea | Sự kiện click | Lý do không bắt buộc, tối đa 200 ký tự |
| Hộp đặt lại mật khẩu | Hỏi xác nhận, sau đó hiện mật khẩu tạm kèm nút sao chép | Alert dialog, dialog | Sự kiện click | Mật khẩu tạm chỉ hiện một lần |

#### 3.11.5. Màn hình hợp đồng thuê

![Hình 3.20: Màn hình danh sách hợp đồng thuê](images/gd-hop-dong-danh-sach.png)

Bảng 3.37: Đặc tả màn hình danh sách hợp đồng thuê

| Phần tử giao diện | Nội dung | Loại | Thuộc tính | Ghi chú |
|---|---|---|---|---|
| Nút "Lập hợp đồng" | Nội dung tương tác, mở hộp chọn phòng rồi sang màn hình lập hợp đồng | Button | Sự kiện click | Chỉ Quản lý; phòng bảo trì không chọn được |
| Bốn ô số liệu | Số hợp đồng đang hiệu lực, sắp hiệu lực, hết hạn trong 30 ngày, đã kết thúc hoặc đã hủy | Button | Sự kiện click để lọc | |
| Ô tìm kiếm | Tên người thuê chính hoặc mã phòng | Text input | Sự kiện nhập | Gõ không dấu vẫn tìm được |
| Ô "Tình trạng" | Lọc theo tình trạng hợp đồng | Dropdown box | Sự kiện chọn | |
| Bảng hợp đồng | Phòng, số hợp đồng, người thuê chính, thời hạn, số ngày còn lại, giá thuê hiện tại, tình trạng | Table | Sắp xếp theo phòng, ngày bắt đầu, ngày kết thúc; chia trang 10, 20, 50 dòng | Nhãn "Còn N ngày" khi sắp hết hạn; "Đã hủy" khi kết thúc trước ngày bắt đầu |
| Nút "Chi tiết", menu "…" | Sang trang chi tiết; sửa hợp đồng, xem người ở, đặt lại mật khẩu người thuê | Button, dropdown menu | Sự kiện click | Mục trong menu hiện theo quyền |

![Hình 3.21: Màn hình chi tiết hợp đồng thuê](images/gd-hop-dong-chi-tiet.png)

Bảng 3.38: Đặc tả màn hình chi tiết hợp đồng thuê

| Phần tử giao diện | Nội dung | Loại | Thuộc tính | Ghi chú |
|---|---|---|---|---|
| Tiêu đề | Số hợp đồng, nhãn tình trạng, phòng, ngày ký | Text label, badge | Hiển thị | |
| Nút thao tác | Người ở của phòng, Đặt lại mật khẩu người thuê, Sửa hợp đồng | Button | Sự kiện click | Chỉ hiện với vai trò có quyền |
| Thẻ "Điều khoản thuê" | Người thuê chính, thời hạn, giá thuê hiện tại, tiền cọc, ghi chú, thanh tiến độ thời hạn | Card | Hiển thị | |
| Thẻ "Người ở" | Họ tên, vai trò, số điện thoại, thời gian ở | Card + table | Hiển thị | Kế toán chỉ thấy họ tên, vai trò; Chủ nhà không thấy thẻ này |
| Thẻ "Phụ lục gia hạn" | Ngày ký, ngày kết thúc mới, giá thuê mới của mỗi lần gia hạn | Card | Chỉ hiện khi có | |
| Thẻ "Thanh lý hợp đồng" | Ngày kết thúc thực tế, hóa đơn thanh lý, tiền cọc cấn trừ, hoàn lại, chỉ số chốt | Card | Chỉ hiện khi hợp đồng đã kết thúc | |
| Thẻ chỉ số, dịch vụ, mốc thời gian | Chỉ số điện nước bàn giao, dịch vụ đăng ký theo kỳ, các mốc ngày | Card | Hiển thị | |

Người thuê mở cùng màn hình thì thấy "Hợp đồng thuê của tôi" với cùng bố cục, không có nút thao tác.

#### 3.11.6. Màn hình bảng giá khoản thu

![Hình 3.22: Màn hình bảng giá khoản thu](images/gd-bang-gia.png)

Bảng 3.39: Đặc tả màn hình bảng giá khoản thu

| Phần tử giao diện | Nội dung | Loại | Thuộc tính | Ghi chú |
|---|---|---|---|---|
| Nút "Thêm khoản thu" | Nội dung tương tác, mở hộp thêm khoản thu kèm đơn giá ban đầu | Button | Sự kiện click | Chỉ Chủ nhà |
| Ô "Tình trạng" | Lọc Đang áp dụng, Ngừng áp dụng, Tất cả | Dropdown box | Sự kiện chọn | Mặc định Đang áp dụng |
| Bảng khoản thu | Tên, cách tính và phạm vi, đơn giá hiện hành, ngày hiệu lực, tình trạng | Table | Hiển thị | Khoản tiền phòng lấy theo hợp đồng nên không có trong bảng |
| Nút "Lịch sử giá" | Mở hộp lịch sử đơn giá | Button | Sự kiện click | Xóa được mức giá chưa dùng và không phải mức duy nhất |
| Nút "Thêm giá" | Mở hộp thêm mức giá có ngày hiệu lực | Button | Sự kiện click | Chỉ Chủ nhà; hóa đơn đã phát hành giữ giá cũ |
| Menu "…" | Sửa khoản thu; Ngừng áp dụng hoặc Áp dụng lại | Dropdown menu | Sự kiện click | Chỉ Chủ nhà |
| Hộp thêm, sửa khoản thu | Tên, cách tính, loại công tơ, đơn vị, phạm vi áp dụng, đơn giá, ngày hiệu lực | Dialog | Sự kiện click "Lưu" | Tên 1 đến 50 ký tự; đơn giá 0 đến 1.000.000.000; không đổi được cách tính khi khoản thu đã có trong hóa đơn |

#### 3.11.7. Màn hình kỳ thu và xem trước, phát hành hóa đơn

![Hình 3.23: Màn hình kỳ thu và lập hóa đơn tháng](images/gd-ky-thu.png)

Bảng 3.40: Đặc tả màn hình kỳ thu và lập hóa đơn tháng

| Phần tử giao diện | Nội dung | Loại | Thuộc tính | Ghi chú |
|---|---|---|---|---|
| Thẻ "Thiết lập lịch thu mặc định của tòa" | Nội dung một chiều: ngày thu gợi ý hằng tháng, số ngày đến hạn, người cập nhật | Card | Hiển thị | Kế toán sửa bằng nút "Lịch thu mặc định" |
| Nút "Lên lịch kỳ thu" | Nội dung tương tác, mở hộp nhập tháng thu, ngày thu, hạn thanh toán | Button | Sự kiện click; chỉ hiện với Kế toán | Ngày thu, hạn lấy sẵn theo lịch thu của tòa |
| Nút "Danh sách hóa đơn" | Nội dung tương tác, sang màn hình Hóa đơn | Button | Sự kiện click | |
| Bảng kỳ thu | Nội dung một chiều: kỳ, ngày thu, hạn thanh toán, tiến độ phát hành, người lên lịch | Table | Phân trang | Tiến độ dạng "Đã phát hành đủ (5/5)" |
| Nút "Hóa đơn (n)" | Nội dung tương tác, xem hóa đơn đã phát hành của kỳ | Button | Sự kiện click | |
| Nút "Sửa lịch" | Nội dung tương tác, sửa ngày thu, hạn thanh toán | Button | Chỉ bật khi kỳ chưa có hóa đơn nào | Kế toán; xóa được kỳ tạo nhầm khi chưa phát hành |
| Nút "Xem trước & Phát hành" | Nội dung tương tác, sang màn hình xem trước | Button | Chỉ hiện với Quản lý | |

![Hình 3.24: Màn hình xem trước và phát hành hóa đơn của kỳ](images/gd-xem-truoc-phat-hanh.png)

Bảng 3.41: Đặc tả màn hình xem trước và phát hành hóa đơn

| Phần tử giao diện | Nội dung | Loại | Thuộc tính | Ghi chú |
|---|---|---|---|---|
| Tiêu đề | Kỳ, ngày thu, hạn thanh toán | Text label | Hiển thị | |
| Nút "Tải lại", "Phát hành hóa đơn (n)" | Nội dung tương tác: tính lại bản xem trước; phát hành các phòng đang chọn | Button | Nút phát hành chỉ bật khi có phòng được chọn; khóa khi đang gửi | Phát hành tính lại tại thời điểm bấm |
| Khung lưu ý | Bản xem trước chưa lưu hóa đơn nào | Alert | Hiển thị | |
| Bốn ô số liệu | Sẵn sàng phát hành, thiếu dữ liệu (bỏ qua), đã phát hành, tổng tiền sẵn sàng | Card | Hiển thị | Tổng sau khi làm tròn từng hóa đơn đến 1.000 ₫ |
| Khung cảnh báo thiếu dữ liệu | Danh sách phòng và dữ liệu còn thiếu | Alert | Hiện khi có phòng thiếu | Thiếu chỉ số, thiếu đơn giá hoặc có phiếu thay công tơ chờ duyệt |
| Nhóm lọc, ô lọc | Tất cả, sẵn sàng, thiếu dữ liệu, đã phát hành; lọc theo mã phòng, người thuê | Tabs + text input | Sự kiện click, gõ phím | |
| Bảng phòng | Ô chọn, phòng, số khoản thu, người đứng tên, trạng thái, ghi chú, tổng tiền; mở rộng để xem từng dòng tính tiền | Table + checkbox | Chỉ chọn được phòng sẵn sàng | Tổng tiền của phòng thiếu dữ liệu chỉ là phần tạm tính |
| Nút "Chi tiết", "Xem hóa đơn" | Xem các dòng tính tiền; mở hóa đơn đã phát hành | Button | Sự kiện click | |

#### 3.11.8. Hộp ghi nhận thanh toán

![Hình 3.25: Hộp ghi nhận thanh toán](images/gd-ghi-nhan-thanh-toan.png)

Bảng 3.42: Đặc tả hộp ghi nhận thanh toán

| Phần tử giao diện | Nội dung | Loại | Thuộc tính | Ghi chú |
|---|---|---|---|---|
| Nhóm "1. Chọn hóa đơn" | Lọc "Còn nợ" hoặc "Tất cả hóa đơn"; ô tìm theo mã hóa đơn hoặc mã phòng | Tabs + text input | Sự kiện click, gõ phím | Tìm không phân biệt hoa thường |
| Danh sách hóa đơn | Mã, loại, phòng, người đứng tên, kỳ, số còn nợ, nhãn "Quá hạn" | List | Sự kiện click để chọn | |
| Thẻ hóa đơn đã chọn | Tổng hóa đơn, điều chỉnh đã duyệt, phải trả và đã trả, còn nợ và hạn; nút tải lại | Card | Hiển thị | Hóa đơn quá hạn vẫn ghi nhận bình thường, không tính phí phạt |
| Ô "Số tiền nộp (đồng)" và nút "Trả hết" | Nội dung tương tác | Number input + button | Bắt buộc; lớn hơn 0, không vượt số còn nợ | "Trả hết" điền đúng số còn nợ; dòng nhỏ dưới ô hiện số có dấu chấm ngăn cách |
| Ô "Ngày nộp" | Nội dung tương tác | Date input | Bắt buộc; mặc định hôm nay | Không được sau hôm nay |
| Nút "Tiền mặt", "Chuyển khoản" | Chọn hình thức thanh toán | Toggle button | Bắt buộc | Chuyển khoản thì nhập thêm mã giao dịch (không bắt buộc) |
| Ô "Người nộp" | Chọn người ở của phòng hoặc "Khác" kèm họ tên | Select + text input | Bắt buộc | Họ tên in trên biên lai |
| Ô "Ghi chú" | Nội dung tương tác | Textarea | Không bắt buộc | |
| Nút "Lưu thanh toán" | Gửi lên máy chủ kèm khóa chống gửi lặp sinh khi mở hộp | Button | Khóa khi đang gửi, đổi chữ thành "Đang lưu…" | Thành công thì hiện biên lai |

#### 3.11.9. Màn hình công nợ theo phòng

![Hình 3.26: Màn hình công nợ theo phòng](images/gd-cong-no.png)

Bảng 3.43: Đặc tả màn hình công nợ theo phòng

| Phần tử giao diện | Nội dung | Loại | Thuộc tính | Ghi chú |
|---|---|---|---|---|
| Nút "Làm mới", "Xuất Excel" | Nội dung tương tác | Button | "Xuất Excel" khóa khi danh sách rỗng; hiện "Đang xuất…" khi chờ | File theo đúng bộ lọc và thứ tự đang xem |
| Ba ô số liệu | Hợp đồng còn nợ, tổng còn nợ, nợ quá hạn | Card | Tính theo bộ lọc hiện tại | |
| Ô tìm theo mã phòng hoặc người đứng tên | Nội dung tương tác | Text input | Tìm không dấu | |
| Công tắc "Chỉ hiện phòng có hóa đơn quá hạn" | Nội dung tương tác | Switch | Sự kiện bật, tắt | |
| Bảng công nợ | Phòng, người đứng tên, trạng thái hợp đồng kèm liên kết "Xem hợp đồng", số hóa đơn nợ, tổng còn nợ, nợ quá hạn có nhãn "Quá hạn", hạn sớm nhất | Table | Sắp xếp theo cột; phân trang | Tính theo hợp đồng của người đứng tên, gồm cả hợp đồng đã kết thúc |

#### 3.11.10. Màn hình hóa đơn của người thuê

![Hình 3.27: Màn hình hóa đơn của người thuê](images/gd-nguoi-thue-hoa-don.png)

Bảng 3.44: Đặc tả màn hình hóa đơn của người thuê

| Phần tử giao diện | Nội dung | Loại | Thuộc tính | Ghi chú |
|---|---|---|---|---|
| Tiêu đề | "Hóa đơn của tôi" kèm mã phòng, người đại diện | Text label | Hiển thị | Chế độ chỉ xem |
| Thẻ "Tổng quan công nợ" | Tổng còn phải trả, số hóa đơn chờ thanh toán, hạn thanh toán gần nhất | Card | Hiển thị | |
| Thẻ chọn "Hóa đơn", "Lịch sử thanh toán" | Nội dung tương tác, kèm số lượng | Tabs | Sự kiện click | Lịch sử thanh toán có nút xem biên lai |
| Ô lọc trạng thái | Nội dung tương tác | Select | Sự kiện chọn | |
| Bảng hóa đơn | Kỳ thu, mã hóa đơn, ngày ban hành, hạn thanh toán, tổng tiền, còn phải trả, trạng thái | Table | Kỳ mới nhất lên đầu | Chỉ có hóa đơn của hợp đồng mình; máy chủ lấy hợp đồng từ phiên đăng nhập |
| Nút "Xem chi tiết" | Sang chi tiết hóa đơn: các dòng tính tiền, chỉ số, thanh toán, biên lai | Button | Sự kiện click | Có nút in phiếu báo tiền |

## Chương 4. Cài đặt

Chương này trình bày công nghệ, cách tổ chức mã nguồn và các chức năng đã cài đặt trên giao diện web theo thiết kế ở chương 3. Mọi màn hình gọi API thật của máy chủ. Xử lý nghiệp vụ, kiểm tra quyền và ràng buộc dữ liệu nằm ở máy chủ; giao diện chỉ kiểm tra trước lỗi nhập liệu để báo nhanh cho người dùng.

### 4.1. Công nghệ và công cụ

Bảng 4.1: Công nghệ và công cụ

| Thành phần | Công nghệ | Vai trò |
|---|---|---|
| Giao diện web | Next.js 16, React 19, TypeScript | Định tuyến theo thư mục, mỗi màn hình là một trang |
| Thư viện giao diện | Tailwind CSS 4, bộ thành phần shadcn/ui (Radix UI), biểu tượng Lucide | Nút, ô nhập, bảng, hộp thoại, menu thống nhất; giao diện sáng, tối |
| Gọi API, lưu đệm | Axios, TanStack Query 5 | Gửi cookie phiên; tự làm mới phiên khi hết hạn; lưu đệm và làm mới dữ liệu sau khi thay đổi |
| Biểu mẫu | React Hook Form, Zod | Kiểm tra dữ liệu nhập trước khi gửi, cùng ràng buộc với máy chủ |
| Máy chủ ứng dụng | NestJS 12, TypeORM, class-validator | API REST `/api/v1`, kiểm tra quyền, kiểm tra dữ liệu vào |
| Cơ sở dữ liệu | PostgreSQL (Supabase) | Khi phát triển và kiểm thử dùng bản PostgreSQL chạy trong bộ nhớ, nạp dữ liệu mẫu |
| Quản lý mã nguồn | Git, GitHub | Mỗi user story một nhánh, kiểm tra xong mới gộp vào nhánh `dev` |
| Kiểm tra mã | TypeScript (`tsc`); oxlint có kiểm tra kiểu ở máy chủ, ESLint ở giao diện | Chạy trước khi gộp nhánh và trong CI |
| CI | GitHub Actions | Mỗi pull request và mỗi lần đưa mã lên `dev`, `main`: kiểm tra kiểu, quy ước mã, unit test, build, kịch bản API đầu cuối, khởi động thử bản build của giao diện |
| Tác vụ định kỳ | `@nestjs/schedule` | Lập hóa đơn tiền phòng theo chu kỳ, nhắc hạn, ẩn dữ liệu cá nhân, gửi thư thông báo |
| Xuất Excel | `exceljs` | Tạo file báo cáo và danh sách người ở |
| Mật khẩu | `bcryptjs` | Băm mật khẩu 12 vòng |
| Gửi email | Resend (gọi API qua HTTPS) | Gửi thư thông báo cho người thuê |
| Kiểm thử | Jest, PGlite (PostgreSQL chạy trong bộ nhớ), Playwright điều khiển Chrome | Unit test, kịch bản API đầu cuối, test case giao diện |
| Triển khai | Docker, Vercel, Railway, Supabase | Mục 3.10 |

### 4.2. Tổ chức mã nguồn

Mã nguồn giao diện (`client/`):

Bảng 4.2: Tổ chức mã nguồn giao diện

| Thư mục | Nội dung |
|---|---|
| `app/` | Mỗi thư mục con là một đường dẫn, ví dụ `app/contracts/[contractId]/page.tsx` là trang chi tiết hợp đồng |
| `components/` | Thành phần giao diện theo nhóm chức năng: `auth`, `account`, `users`, `rooms`, `occupants`, `contracts`, `charge-types`, `meter-readings`, `billing`, `invoices`, `payments`, `refunds`, `expenses`, `reports`, `search`, `audit-logs`, `notifications`, `tenant-billing`, `tenant-requests`, `approvals` (bảng yêu cầu hủy, hộp rút lại phiếu dùng chung cho các loại phiếu), `brand` (biểu trưng ASHES), `layout`, `dev` (trang đăng nhập nhanh chỉ bật khi phát triển); `components/ui` là thành phần dùng chung |
| `hooks/` | Hàm đọc, ghi dữ liệu theo nhóm chức năng, ví dụ `use-contracts.ts`, `use-users.ts` |
| `lib/api/` | Hàm gọi từng API, ghi kèm mã API tương ứng (ví dụ CTR-01) |
| `lib/types/` | Kiểu dữ liệu khớp với đối tượng API trả về; hàm kiểm tra quyền theo vai trò |
| `lib/validations/` | Lược đồ kiểm tra dữ liệu nhập của các biểu mẫu |

Mã nguồn máy chủ (`apis/`):

Bảng 4.3: Tổ chức mã nguồn máy chủ

| Thư mục | Nội dung |
|---|---|
| `src/<module>/` | Mỗi module nghiệp vụ một thư mục: `*.controller.ts` khai báo đường dẫn và vai trò được gọi (`@Roles`), `*.service.ts` chứa quy tắc nghiệp vụ và truy vấn có tham số, `dto/` mô tả, kiểm tra dữ liệu vào |
| Các module | `auth`, `users`, `rooms`, `occupants`, `contracts`, `charge-types`, `meter-readings`, `billing`, `billing-settings`, `invoices`, `adjustments`, `payments`, `refunds`, `expenses`, `reports`, `search`, `tenant-portal`, `tenant-requests`, `notifications`, `audit-logs`, `scheduler`, `idempotency`, `health` |
| `src/entities/` | Lớp thực thể TypeORM ánh xạ các bảng |
| `src/config/` | Đọc và kiểm tra biến môi trường khi khởi động, cấu hình kết nối CSDL |
| `src/cli/` | Lệnh tạo tài khoản quản trị đầu tiên |
| `src/common/` | Guard kiểm tra phiên và vai trò, pipe kiểm tra dữ liệu vào, bộ lọc lỗi trả về khuôn lỗi chung, middleware chống giả mạo yêu cầu, tiện ích ngày giờ Việt Nam và tiền |
| `test/` | Unit test theo từng user story; kịch bản API đầu cuối |
| `scripts/` | CSDL thử chạy trong bộ nhớ, nạp dữ liệu mẫu, kiểm tra quy ước mã |
| `supabase/migrations/` | 14 migration SQL: bảng, ràng buộc, trigger tính số còn nợ và trạng thái hóa đơn, RLS |

Mỗi trang cần đăng nhập được bọc trong một thành phần kiểm tra phiên: chưa đăng nhập thì chuyển sang trang đăng nhập kèm đường dẫn cần quay lại; đang dùng mật khẩu tạm thì chuyển sang trang đổi mật khẩu; vai trò không phù hợp thì hiện màn hình không có quyền. Menu bên trái cũng chỉ hiện các mục mà vai trò được dùng. Việc ẩn trên giao diện chỉ để tiện dùng; máy chủ vẫn kiểm tra quyền cho mọi yêu cầu (mục 3.8).

### 4.3. Các màn hình đã cài đặt

Bảng 4.4: Các màn hình đã cài đặt

| Màn hình | Đường dẫn | Vai trò dùng | Chức năng chính |
|---|---|---|---|
| Đăng nhập | `/login` | Mọi người dùng | Đăng nhập; quay lại trang đang mở; vào trang chính theo vai trò |
| Đổi mật khẩu | `/change-password` | Mọi vai trò | Đổi mật khẩu; bắt buộc khi dùng mật khẩu tạm |
| Thông tin tài khoản | `/account` | Mọi vai trò | Xem thông tin; tự sửa số điện thoại, email |
| Quản lý tài khoản | `/users` | Quản trị hệ thống | Tạo tài khoản nhân viên, gán vai trò, xem chi tiết, sửa, khóa, mở khóa, đặt lại mật khẩu |
| Nhật ký hoạt động | `/audit-logs` | Chủ nhà | Lọc theo khoảng ngày, thao tác, loại đối tượng; xem dữ liệu trước và sau thao tác |
| Tìm kiếm chung | `/search` | Quản lý, Kế toán | Tìm không dấu trên phòng, người ở, hóa đơn |
| Danh sách phòng | `/rooms` | Quản lý, Chủ nhà, Kế toán | Xem, lọc phòng; Quản lý thêm, sửa phòng, đặt bảo trì |
| Người ở | `/occupants`, `/rooms/{id}/occupants` | Quản lý, Kế toán, Người thuê | Danh sách người ở theo phòng; Quản lý thêm, sửa, ghi nhận rời đi, xem hồ sơ, xuất Excel; người thuê chỉ thấy họ tên người cùng phòng |
| Yêu cầu cần xử lý | `/requests`, `/requests/{id}` | Quản lý | Lọc theo loại, trạng thái, phòng; duyệt, từ chối yêu cầu thay đổi người ở; tiếp nhận, hoàn thành, từ chối yêu cầu sửa chữa kèm phản hồi |
| Lập, sửa hợp đồng | `/rooms/{id}/contracts/new`, `/rooms/{id}/contracts/{id}/edit` | Quản lý | Nhập hợp đồng đã ký giấy, chọn chu kỳ thu tiền phòng và dịch vụ đăng ký; cấp tài khoản người thuê kèm mật khẩu tạm |
| Hợp đồng thuê | `/contracts`, `/contracts/{id}` | Quản lý, Chủ nhà, Kế toán, Người thuê | Danh sách, tìm kiếm, chi tiết; Quản lý gia hạn, thanh lý, hủy trước khi vào ở, cập nhật dịch vụ, đặt lại mật khẩu người thuê; người thuê xem hợp đồng của mình |
| Ghi chỉ số điện nước | `/utilities` | Quản lý | Ghi chỉ số mới theo kỳ và phòng; lập phiếu thay công tơ cho từng dòng điện, nước; báo dòng có phiếu chờ duyệt |
| Phiếu thay công tơ | `/meter-replacements` | Quản lý, Chủ nhà, Kế toán | Lọc theo trạng thái, công tơ, phòng; Chủ nhà duyệt, từ chối phiếu do người khác lập; Quản lý rút lại phiếu mình lập khi còn chờ duyệt |
| Bảng giá khoản thu | `/charge-types` | Chủ nhà, Quản lý, Kế toán | Xem bảng giá, lịch sử giá; Chủ nhà thêm, sửa, ngừng khoản thu và thêm, xóa mức giá |
| Khoản chi | `/expenses` | Chủ nhà, Kế toán | Chủ nhà thêm loại chi; Kế toán ghi khoản chi; lọc theo ngày, loại chi |
| Kỳ thu và lập hóa đơn | `/billing-periods` | Kế toán, Quản lý, Chủ nhà | Kế toán lên lịch, sửa, xóa kỳ chưa phát hành, đặt lịch thu mặc định |
| Xem trước và phát hành | `/billing-periods/{id}/preview` | Quản lý | Xem trước hóa đơn từng phòng, phát hành các phòng đủ dữ liệu |
| Khoản phát sinh | `/billing/extra-charges` | Quản lý | Thêm, xóa khoản phát sinh của phòng trước khi phát hành |
| Hóa đơn | `/invoices`, `/invoices/{id}` | Quản lý, Chủ nhà, Kế toán | Lọc theo kỳ, phòng, trạng thái, loại; chi tiết các dòng, điều chỉnh, thanh toán, phiếu hoàn tiền; Kế toán lập phiếu điều chỉnh và phiếu hoàn tiền cho hóa đơn trả thừa; bấm số phiếu thu để mở chi tiết thanh toán |
| Thanh toán | `/payments` (thẻ Phiếu thu, Yêu cầu hủy) | Kế toán, Quản lý, Chủ nhà | Kế toán ghi nhận, xem, in biên lai, gửi và rút lại yêu cầu hủy; Quản lý, Chủ nhà duyệt, từ chối yêu cầu hủy ở thẻ Yêu cầu hủy hoặc trong hộp chi tiết thanh toán |
| Phiếu điều chỉnh | `/adjustments` | Kế toán, Quản lý, Chủ nhà | Danh sách phiếu, lọc theo trạng thái; Kế toán rút lại phiếu mình lập khi còn chờ duyệt; Quản lý, Chủ nhà duyệt, từ chối |
| Phiếu hoàn tiền | `/refunds` (thẻ Phiếu hoàn, Yêu cầu hủy) | Kế toán, Quản lý, Chủ nhà | Lọc theo cách hoàn, trạng thái, phòng, khoảng ngày; xem, in phiếu; Kế toán gửi, rút lại yêu cầu hủy phiếu; Quản lý, Chủ nhà duyệt, từ chối |
| Công nợ theo phòng | `/reports/debts` | Kế toán, Chủ nhà | Công nợ theo hợp đồng, lọc quá hạn, xuất Excel |
| Báo cáo lấp đầy | `/reports/occupancy` | Chủ nhà, Quản lý | Tỷ lệ lấp đầy, phòng trống, hợp đồng sắp hết hạn, xuất Excel |
| Doanh thu theo tháng | `/reports/revenue` | Chủ nhà | Thực thu theo tháng và hình thức, xuất Excel |
| Thu, chi và lợi nhuận | `/reports/profit` | Chủ nhà | Doanh thu, chi phí, lợi nhuận theo tháng, chi phí theo loại, xuất Excel |
| Hóa đơn của tôi | `/me/invoices`, `/me/invoices/{id}` | Người thuê | Hóa đơn, lịch sử thanh toán, biên lai, in phiếu báo tiền |
| Yêu cầu của tôi | `/me/requests` | Người thuê | Gửi yêu cầu sửa chữa, phản ánh hoặc thay đổi người ở; theo dõi trạng thái và phản hồi |
| Thông báo | Chuông ở phần đầu mọi trang | Mọi vai trò | Xem, lọc chưa đọc, đánh dấu đã đọc; người thuê mở hóa đơn liên quan, nhân viên mở trang phiếu chờ duyệt bằng nút Xem phiếu |

Quyền của từng vai trò trên các màn hình tài khoản, hợp đồng và bảng giá (quyền của các nhóm chức năng khác theo mục 3.8.2):

Bảng 4.5: Quyền của từng vai trò trên các màn hình tài khoản, hợp đồng và bảng giá

| Chức năng | Quản trị hệ thống | Chủ nhà | Quản lý | Kế toán | Người thuê |
|---|---|---|---|---|---|
| Đăng nhập, đổi mật khẩu, thông tin tài khoản | Có | Có | Có | Có | Có |
| Xem danh sách, chi tiết hợp đồng | | Có | Có | Có | |
| Xem người ở trong chi tiết hợp đồng | | | Đầy đủ | Chỉ họ tên | Chỉ họ tên |
| Xem hợp đồng của mình | | | | | Có |
| Đặt lại mật khẩu người thuê | Có | | Có | | |
| Xem, sửa, khóa, mở khóa, đặt lại mật khẩu mọi tài khoản | Có | | | | |
| Xem bảng giá, lịch sử đơn giá | | Có | Có | Có | |
| Thêm, sửa, ngừng khoản thu; thêm, xóa đơn giá | | Có | | | |

### 4.4. Cài đặt các chức năng

#### 4.4.1. Đăng nhập và điều hướng theo vai trò

- Bỏ trống thông tin thì báo "Vui lòng nhập tên đăng nhập và mật khẩu!" ngay trên giao diện, không gửi lên máy chủ.
- Các lỗi còn lại dùng nguyên văn thông báo của máy chủ: sai tên đăng nhập hoặc sai mật khẩu đều là "Tài khoản hoặc mật khẩu không chính xác"; tài khoản bị khóa là "Tài khoản đã bị khóa"; nhập sai quá nhiều lần thì báo tạm chặn.
- Phiên nằm trong cookie do máy chủ đặt. Khi phiên truy cập hết hạn, giao diện tự gọi làm mới phiên một lần rồi gửi lại yêu cầu; làm mới thất bại thì về trang đăng nhập.
- Đường dẫn quay lại sau khi đăng nhập chỉ nhận đường dẫn bên trong ứng dụng, không chuyển ra trang ngoài.
- Đăng xuất thì xóa dữ liệu đã lưu đệm của phiên và tải lại trang đăng nhập, để người dùng sau không thấy dữ liệu của người trước.
- Đăng nhập lần đầu bằng mật khẩu tạm: đổi mật khẩu xong thì vào trang chính của vai trò.

![Hình 4.1: Người thuê mở màn hình không thuộc quyền](images/gd-khong-co-quyen.png)

#### 4.4.2. Thông tin tài khoản

- Chỉ gửi lên máy chủ các trường đã thay đổi; lưu xong, họ tên và thông tin liên hệ hiển thị ở mọi nơi trên giao diện được cập nhật ngay.
- Tài khoản chỉ đọc bị khóa ô nhập; nếu yêu cầu sửa vẫn đến được máy chủ thì máy chủ từ chối.

![Hình 4.2: Thông tin tài khoản của người thuê](images/gd-nguoi-thue-tai-khoan.png)

#### 4.4.3. Quản lý tài khoản và đặt lại mật khẩu

- Hộp chi tiết đọc dữ liệu mới nhất của tài khoản; từ hộp này mở được hộp sửa, khóa, đặt lại mật khẩu.
- Khóa tài khoản làm mọi phiên đang mở của tài khoản đó hết hiệu lực ngay. Máy chủ không cho khóa chính mình và không cho khóa Quản trị hệ thống cuối cùng đang hoạt động.
- Quản trị hệ thống đặt lại mật khẩu cho mọi tài khoản trừ chính mình. Quản lý không vào được trang quản lý tài khoản nên đặt lại mật khẩu người thuê ngay từ hợp đồng: nút trên trang chi tiết và mục trong menu "…" của danh sách hợp đồng.
- Mật khẩu tạm chỉ được trả về một lần nên hiện trong hộp riêng có nút sao chép. Sau khi đặt lại, mọi phiên của tài khoản bị đăng xuất và người dùng phải đổi mật khẩu ở lần đăng nhập kế tiếp.

![Hình 4.3: Hộp chi tiết tài khoản](images/gd-tai-khoan-chi-tiet.png)

![Hình 4.4: Khóa tài khoản kèm lý do](images/gd-tai-khoan-khoa.png)

![Hình 4.5: Quản lý xác nhận đặt lại mật khẩu người thuê](images/gd-dat-lai-mk-xac-nhan.png)

![Hình 4.6: Mật khẩu tạm sau khi đặt lại (mật khẩu được làm mờ trong hình)](images/gd-dat-lai-mk-mat-khau-tam.png)

#### 4.4.4. Hợp đồng thuê

- Bốn ô số liệu dùng cùng API danh sách hợp đồng với bộ lọc tương ứng, chỉ đọc tổng số bản ghi.
- Ô tìm kiếm chờ người dùng ngừng gõ 0,3 giây rồi mới gọi API.
- Số ngày còn lại tính theo ngày Việt Nam; hợp đồng đang hiệu lực còn từ 30 ngày trở xuống được gắn nhãn sắp hết hạn.
- Thông tin người ở do máy chủ lọc theo vai trò trước khi trả về; giao diện chỉ hiện những trường nhận được.
- Người thuê dùng API riêng để xem hợp đồng của mình, không xem được hợp đồng khác.
- Khi lập hợp đồng, Quản lý chọn các dịch vụ không bắt buộc đang áp dụng (gửi xe, internet) kèm số lượng từ 1 đến 1.000.
- Dịch vụ của hợp đồng chưa kết thúc được đổi từ một kỳ chọn trong hộp "Cập nhật dịch vụ": kỳ đã có hóa đơn phát hành thì máy chủ từ chối và hộp giữ nguyên để chọn kỳ khác; lưu xong thì dịch vụ cũ dừng ở kỳ liền trước.

![Hình 4.7: Chọn phòng để lập hợp đồng](images/gd-hop-dong-chon-phong.png)

![Hình 4.8: Chi tiết hợp đồng đã thanh lý](images/gd-hop-dong-thanh-ly.png)

![Hình 4.9: Người thuê xem hợp đồng của mình](images/gd-nguoi-thue-hop-dong.png)

![Hình 4.10: Cập nhật dịch vụ đăng ký của hợp đồng](images/gd-hop-dong-cap-nhat-dich-vu.png)

#### 4.4.5. Bảng giá khoản thu

- Sửa khoản thu chỉ gửi các trường thay đổi. Đổi cách tính của khoản thu đã có trong hóa đơn thì máy chủ từ chối và hộp sửa hiện lý do.
- Ngừng áp dụng không xóa khoản thu; khoản đã ngừng không được tính ở các kỳ lập hóa đơn mới và xem lại được bằng bộ lọc tình trạng.
- Ngày hiệu lực mặc định là hôm nay theo giờ Việt Nam.

![Hình 4.11: Thêm khoản thu](images/gd-bang-gia-them.png)

![Hình 4.12: Sửa khoản thu](images/gd-bang-gia-sua.png)

![Hình 4.13: Xác nhận ngừng áp dụng khoản thu](images/gd-bang-gia-ngung-xac-nhan.png)

![Hình 4.14: Lịch sử đơn giá](images/gd-bang-gia-lich-su.png)

#### 4.4.6. Ghi chỉ số điện nước và thay công tơ

![Hình 4.15: Ghi chỉ số điện nước của một phòng](images/gd-chi-so.png)

![Hình 4.16: Lập phiếu thay công tơ từ màn ghi chỉ số](images/gd-thay-cong-to-lap.png)

![Hình 4.17: Chủ nhà xem và duyệt phiếu thay công tơ](images/gd-phieu-thay-cong-to.png)

- Quản lý chọn kỳ và phòng; chỉ số cũ tự lấy từ kỳ trước hoặc chỉ số bàn giao, tiêu thụ và đơn giá hiện ngay khi nhập.
- Chỉ số mới nhỏ hơn chỉ số cũ thì bị từ chối. Công tơ hỏng thay mới hoặc quay vòng về 0 thì Quản lý bấm "Thay công tơ" ở dòng điện hoặc nước để lập phiếu: ngày thay nằm trong kỳ đang ghi và không sau hôm nay, chỉ số cuối của công tơ cũ không nhỏ hơn chỉ số cũ của kỳ, chỉ số đầu của công tơ mới, lý do từ 5 đến 500 ký tự.
- Dòng có phiếu chờ duyệt bị khóa ô chỉ số, kèm ghi chú "Phiếu thay công tơ đang chờ duyệt"; phòng đó bị bỏ qua khi phát hành hóa đơn của kỳ.
- Kỳ đã phát hành hóa đơn thì ô chỉ số bị khóa, kèm lý do "Hóa đơn kỳ này đã phát hành", và không còn nút lập phiếu thay.
- Trang "Phiếu thay công tơ" liệt kê phiếu theo trạng thái, công tơ, phòng. Chủ nhà duyệt hoặc từ chối (từ chối phải ghi lý do); người lập không tự duyệt được phiếu của mình. Kế toán chỉ xem.
- Duyệt phiếu thì chỉ số đã ghi của kỳ cho công tơ đó bị xóa; hộp duyệt cảnh báo trước để Quản lý ghi lại theo công tơ mới. Tiêu thụ của kỳ bằng phần chạy của công tơ cũ cộng phần chạy của công tơ mới.
- Phiếu lập nhầm mà chưa được duyệt thì Quản lý bấm "Rút lại" ở dòng phiếu của mình; phiếu chuyển "Đã rút", dòng ghi chỉ số không còn gắn phiếu và lập được phiếu mới cho cùng phòng, công tơ, kỳ. Chủ nhà được thông báo khi có phiếu mới, người lập được thông báo kết quả duyệt.

#### 4.4.7. Lập và phát hành hóa đơn

![Hình 4.18: Danh sách hóa đơn](images/gd-hoa-don.png)

![Hình 4.19: Chi tiết hóa đơn](images/gd-hoa-don-chi-tiet.png)

- Kế toán lên lịch kỳ thu; ngày thu và hạn thanh toán lấy sẵn theo lịch thu mặc định của tòa. Kỳ chưa có hóa đơn nào thì sửa, xóa được.
- Quản lý xem trước (mục 3.11.7): máy chủ tính hóa đơn từng phòng nhưng không lưu. Phát hành tính lại tại thời điểm bấm, mỗi phòng một giao dịch; phòng đã có hóa đơn trong kỳ, thiếu chỉ số, thiếu đơn giá hoặc có phiếu thay công tơ chờ duyệt bị bỏ qua kèm lý do. Khoản phát sinh được thêm cho từng phòng trước khi phát hành.
- Hợp đồng thu tiền phòng theo chu kỳ nhiều tháng: tiền phòng nằm ở hóa đơn chu kỳ (mã `TP-`), lập ngay khi nhập hợp đồng và do tác vụ hằng ngày lập cho chu kỳ kế tiếp; hạn là ngày bắt đầu chu kỳ cộng số ngày đến hạn mặc định. Hóa đơn tháng của các hợp đồng này không có dòng tiền phòng.
- Danh sách hóa đơn lọc theo kỳ, phòng, trạng thái và loại (tháng, thanh lý, tiền phòng theo chu kỳ). Chi tiết hóa đơn có các dòng đã chụp lúc phát hành, phiếu điều chỉnh, các lần thanh toán và phiếu hoàn tiền.

#### 4.4.8. Thanh toán, biên lai và hoàn tiền

![Hình 4.20: Danh sách thanh toán](images/gd-thanh-toan.png)

![Hình 4.21: Biên lai thanh toán](images/gd-bien-lai.png)

![Hình 4.22: Chi tiết thanh toán đang chờ duyệt hủy, mở từ chi tiết hóa đơn](images/gd-chi-tiet-thanh-toan.png)

![Hình 4.23: Lập phiếu hoàn tiền cấn trừ sang hóa đơn khác](images/gd-hoan-tien-lap.png)

![Hình 4.24: Danh sách phiếu hoàn tiền](images/gd-phieu-hoan-tien.png)

![Hình 4.25: Thẻ Yêu cầu hủy của trang Phiếu hoàn tiền](images/gd-phieu-hoan-tien-yeu-cau-huy.png)

- Kế toán ghi nhận một phần hoặc toàn bộ (mục 3.11.8). Hộp ghi nhận sinh khóa chống gửi lặp khi mở, nên bấm lưu hai lần không tạo hai khoản.
- Ghi xong thì hiện biên lai. Lệnh in chỉ in phần biên lai, không in menu và các nút.
- Khoản ghi sai thì Kế toán gửi yêu cầu hủy kèm lý do; Quản lý hoặc Chủ nhà (khác người gửi) duyệt hoặc từ chối ở thẻ "Yêu cầu hủy" hoặc ngay trong hộp chi tiết thanh toán. Hộp chi tiết mở được từ danh sách thanh toán, từ thẻ "Yêu cầu hủy" hoặc từ số phiếu thu trong chi tiết hóa đơn, và hiện yêu cầu hủy gần nhất (lý do, người gửi, người duyệt). Người gửi rút lại được khi yêu cầu còn chờ duyệt, thanh toán trở lại hợp lệ. Khoản đang chờ duyệt hủy vẫn được tính vào số đã trả.
- Hóa đơn trả thừa hiện số trả thừa và danh sách phiếu hoàn tiền. Kế toán lập phiếu ngay trên chi tiết hóa đơn: trả lại người thuê bằng tiền mặt hoặc chuyển khoản, hoặc cấn trừ sang hóa đơn còn nợ của cùng hợp đồng. Người nhận mặc định là người đứng tên hợp đồng, ngày hoàn mặc định là hôm nay; nút "Điền tối đa" điền số nhỏ hơn giữa số trả thừa và số còn nợ của hóa đơn được cấn trừ.
- Hộp lập phiếu sinh khóa chống gửi lặp khi mở. Nếu người khác vừa lập phiếu cho cùng hóa đơn thì hộp báo số trả thừa mới và tải lại số liệu; hết trả thừa thì nút lập phiếu bị khóa.
- Trang "Phiếu hoàn tiền" có hai thẻ. Thẻ "Phiếu hoàn" liệt kê mọi phiếu, lọc theo cách hoàn, trạng thái, phòng, khoảng ngày; bấm số phiếu để xem và in phiếu. Thẻ "Yêu cầu hủy" liệt kê các yêu cầu hủy phiếu, kèm số yêu cầu đang chờ duyệt.
- Phiếu hoàn lập sai thì Kế toán bấm "Gửi yêu cầu hủy" trong hộp chi tiết phiếu và ghi lý do; Quản lý hoặc Chủ nhà (khác người gửi) duyệt hoặc từ chối; người gửi rút lại được khi còn chờ duyệt. Hộp duyệt hủy phiếu cấn trừ báo trước khoản cấn trừ ở hóa đơn kia sẽ hủy theo. Người thuê thấy phiếu đã hủy được đánh dấu, khoản cấn trừ đã hủy không còn trừ vào hóa đơn.

#### 4.4.9. Phiếu điều chỉnh

![Hình 4.26: Danh sách phiếu điều chỉnh](images/gd-phieu-dieu-chinh.png)

- Kế toán lập phiếu tăng hoặc giảm số phải trả kèm lý do từ chi tiết hóa đơn; Quản lý hoặc Chủ nhà duyệt, từ chối; người lập không tự duyệt được.
- Phiếu được duyệt cập nhật số phải trả của hóa đơn. Giảm xuống dưới số đã trả thì hóa đơn chuyển sang trả thừa.
- Phiếu lập nhầm mà chưa được duyệt thì Kế toán bấm "Rút lại" ở dòng phiếu của mình; phiếu chuyển "Đã rút", hóa đơn không đổi, muốn điều chỉnh lại thì lập phiếu mới. Danh sách lọc được theo trạng thái, gồm cả "Đã rút".

#### 4.4.10. Báo cáo và xuất Excel

![Hình 4.27: Báo cáo doanh thu theo tháng](images/gd-bao-cao-doanh-thu.png)

![Hình 4.28: Báo cáo thu, chi và lợi nhuận](images/gd-bao-cao-loi-nhuan.png)

![Hình 4.29: Báo cáo lấp đầy với hợp đồng hết hạn trong 365 ngày tới](images/gd-bao-cao-lap-day.png)

- Bốn báo cáo: công nợ theo phòng (mục 3.11.9); doanh thu theo tháng, tách tiền mặt, chuyển khoản, cấn trừ tiền cọc, khoản đã hủy để đối chiếu và tiền trả lại người thuê; thu, chi và lợi nhuận; lấp đầy gồm tỷ lệ, phòng trống và hợp đồng sắp hết hạn.
- Khoảng thống kê tối đa 12 tháng. Khoảng tháng của doanh thu, lợi nhuận và số ngày của báo cáo lấp đầy nằm trên đường dẫn, nên tải lại hay quay lại trang vẫn giữ.
- Xuất Excel theo đúng tham số đang áp dụng; tên file `bao-cao-<loại>-YYYYMMDD.xlsx` theo ngày Việt Nam; xuất lỗi thì báo "Không xuất được file Excel, vui lòng thử lại".

#### 4.4.11. Khoản chi, tìm kiếm và nhật ký

![Hình 4.30: Khoản chi](images/gd-khoan-chi.png)

![Hình 4.31: Tìm kiếm không dấu](images/gd-tim-kiem.png)

![Hình 4.32: Nhật ký hoạt động](images/gd-nhat-ky.png)

- Chủ nhà quản lý loại chi; Kế toán ghi khoản chi theo loại đang hoạt động. Không còn loại chi đang hoạt động thì nút ghi bị khóa kèm thông báo; loại đã ngừng vẫn lọc được.
- Ô tìm chung tìm không dấu trên phòng, người ở và hóa đơn, mỗi nhóm tối đa 10 kết quả; Kế toán không tìm được theo số điện thoại.
- Chủ nhà xem nhật ký các thao tác về tiền, hợp đồng, tài khoản và việc xem, xuất dữ liệu cá nhân; lọc theo khoảng ngày, thao tác, loại đối tượng; mở chi tiết để xem dữ liệu trước và sau.

#### 4.4.12. Cổng người thuê, yêu cầu và thông báo

![Hình 4.33: Người thuê xem chi tiết hóa đơn](images/gd-nguoi-thue-hoa-don-chi-tiet.png)

![Hình 4.34: Người thuê gửi yêu cầu sửa chữa, phản ánh](images/gd-nguoi-thue-yeu-cau.png)

![Hình 4.35: Quản lý xem các yêu cầu cần xử lý](images/gd-yeu-cau-xu-ly.png)

![Hình 4.36: Quản lý tiếp nhận yêu cầu sửa chữa kèm phản hồi](images/gd-yeu-cau-cap-nhat.png)

![Hình 4.37: Hộp thông báo của người thuê](images/gd-thong-bao.png)

![Hình 4.38: Thông báo phiếu chờ duyệt của Quản lý](images/gd-thong-bao-duyet-phieu.png)

- Người thuê xem hóa đơn, lịch sử thanh toán, biên lai, hợp đồng và họ tên người cùng phòng của hợp đồng mình. Máy chủ lấy hợp đồng từ phiên đăng nhập nên đổi mã trên đường dẫn không xem được dữ liệu phòng khác (trả 404).
- Người thuê chọn loại yêu cầu: sửa chữa, phản ánh hoặc thay đổi người ở (thêm, sửa thông tin, rời đi). Các trường người ở chỉ hiện khi chọn thay đổi người ở. Lịch sử có cả hai loại, kèm phản hồi và người xử lý.
- Yêu cầu sửa chữa đi theo vòng đời Mới, Đang xử lý, Hoàn thành hoặc Từ chối. Quản lý tiếp nhận, hoàn thành hoặc từ chối kèm phản hồi tối đa 500 ký tự; từ chối phải ghi lý do. Người thuê nhận thông báo khi yêu cầu hoàn thành hoặc bị từ chối. Yêu cầu thay đổi người ở do Quản lý duyệt hoặc từ chối.
- Chuông thông báo của người thuê có hóa đơn mới, sắp đến hạn (còn 3 ngày), quá hạn và kết quả xử lý yêu cầu; mở hóa đơn từ thông báo thì thông báo được đánh dấu đã đọc.
- Nhân viên nhận thông báo duyệt phiếu. Quản lý và Chủ nhà được báo khi có phiếu điều chỉnh, yêu cầu hủy thanh toán, yêu cầu hủy phiếu hoàn mới; phiếu thay công tơ chỉ báo Chủ nhà. Người gửi được báo khi phiếu được duyệt hoặc bị từ chối, kèm ghi chú hoặc lý do. Không ai nhận thông báo về phiếu của chính mình; rút lại không tạo thông báo. Nút "Xem phiếu" mở đúng trang xử lý (với yêu cầu hủy là thẻ "Yêu cầu hủy") và đánh dấu thông báo đã đọc. Thông báo của nhân viên chỉ hiện trong ứng dụng, không gửi email.
- Hợp đồng kết thúc thì tài khoản người thuê chỉ còn quyền xem trong 30 ngày, sau đó bị khóa.

#### 4.4.13. Tác vụ định kỳ và thông báo qua email

- Hằng ngày lúc 07:00 giờ Việt Nam: lập hóa đơn tiền phòng của các chu kỳ đến hạn; tạo thông báo sắp đến hạn, quá hạn (mỗi hóa đơn, mỗi loại một lần dù tác vụ chạy lại); ẩn dữ liệu cá nhân của người ở đã rời đi đủ 1 năm (hoãn nếu hợp đồng còn công nợ); dọn phiên, khóa chống gửi lặp và lượt đăng nhập sai đã hết hạn.
- Mỗi phút: chép thông báo của người thuê có email thành thư và gửi qua Resend, tối đa 100 thư mỗi lượt; lỗi tạm thời thì thử lại, đến lần thứ 5 thì thôi. Chế độ `mock` chỉ chép thư mà không gửi, dùng khi kiểm thử.
- Đặt `SCHEDULER=false` để tắt mọi tác vụ định kỳ khi chạy kiểm thử.

### 4.5. Quy ước mã nguồn

- Tên tệp, biến, hàm, kiểu dữ liệu bằng tiếng Anh. Tên tệp viết thường, nối bằng gạch ngang (`contract-detail-view.tsx`); tên thành phần giao diện viết hoa chữ đầu mỗi từ (`ContractDetailView`).
- Chuỗi hiển thị cho người dùng bằng tiếng Việt; thông báo lỗi nghiệp vụ lấy nguyên văn từ máy chủ để thống nhất.
- Chú thích ngắn, giải thích ý nghĩa nghiệp vụ; hàm gọi API ghi kèm mã API.
- Hạn chế tối đa xử lý nghiệp vụ trên giao diện; giao diện chỉ hiển thị, kiểm tra nhập liệu và gửi yêu cầu.
- Mỗi chức năng phát triển trên nhánh riêng; trước khi gộp phải qua kiểm tra kiểu, kiểm tra quy ước mã (oxlint ở máy chủ, ESLint ở giao diện) và chạy thử giao diện.

### 4.6. Tái cấu trúc mã nguồn

Sau khi các chức năng đã chạy đúng, nhóm rà lại mã nguồn để tìm các dấu hiệu mã xấu (code smell) rồi tái cấu trúc. Việc này chỉ đổi cách tổ chức mã; dữ liệu API trả về, câu thông báo và giao diện giữ nguyên.

#### 4.6.1. Cách thực hiện

1. Chạy toàn bộ kiểm thử tự động để có kết quả làm mốc. Chỗ chưa có kiểm thử thì viết thêm trước khi sửa.
2. Với giao diện, ghi lại nội dung, thông báo lỗi, lời gọi API và ảnh chụp của các màn hình bị ảnh hưởng ở ba bề rộng 360, 768, 1280 px.
3. Sửa từng phần nhỏ, sau mỗi phần chạy lại kiểm thử và so với mốc.

#### 4.6.2. Các dấu hiệu mã xấu và cách xử lý

Bảng 4.6: Dấu hiệu mã xấu và cách tái cấu trúc

| Dấu hiệu | Vị trí | Vấn đề | Cách xử lý |
|---|---|---|---|
| Duplicate Code, Shotgun Surgery | Bốn service duyệt phiếu: điều chỉnh, thay công tơ, hủy thanh toán, hủy phiếu hoàn | Luật duyệt viết lặp bốn lần, đổi một luật phải sửa bốn nơi | Gom vào `approval-request` và `approval-notification` |
| Phụ thuộc lớp cụ thể | `NotificationEmailService` | Gọi thẳng lớp của Resend, đổi nhà cung cấp phải sửa nơi gọi | Thêm lớp trừu tượng `EmailSender` |
| Divergent Change | `ReportsService` | Vừa tính số liệu vừa dựng file Excel | Tách `ReportExportService` |
| Long Parameter List, Data Clump | Hàm tạo dòng hóa đơn | Tám tham số luôn đi cùng nhau, dễ truyền nhầm thứ tự | Gói thành đối tượng `FixedLineInput`, `ChargeSpan` |
| Long Method | `ContractsService.create`, `RecordPaymentDialogBody` | Một hàm làm nhiều việc | Tách thành các bước, các thành phần nhỏ |
| Duplicate Code | Nút chuyển trang ở 15 màn hình, bảng; hai bảng yêu cầu hủy | Mỗi nơi tự viết lại gần như cùng một đoạn | Dùng chung `pagination`, `CancellationRequestsTable` |

#### 4.6.3. Biểu đồ lớp trước và sau khi tái cấu trúc

**Luật duyệt phiếu.** Trước đây bốn service tự kiểm tra ba điều: phiếu còn chờ duyệt, người duyệt khác người gửi, chỉ người gửi được rút lại. Mỗi service cũng tự viết câu SQL lưu kết quả và đoạn báo cho người gửi (Hình 4.39). Các phần này nay nằm ở một chỗ (Hình 4.40). Thứ tự khóa dữ liệu khác nhau theo từng loại phiếu nên vẫn để ở từng service.

![Hình 4.39: Các service duyệt phiếu trước khi tái cấu trúc](images/lop-tai-cau-truc-duyet-truoc.png)

![Hình 4.40: Các service duyệt phiếu sau khi tái cấu trúc](images/lop-tai-cau-truc-duyet-sau.png)

**Gửi email.** `NotificationEmailService` chỉ còn biết `EmailSender` (Hình 4.41). Muốn đổi nhà cung cấp thì viết một lớp mới và đổi một dòng khai báo trong module; khi kiểm thử thì thay bằng lớp giả, không gửi thư thật. `EmailSender` đóng vai trò interface nhưng được viết bằng `abstract class`, vì interface của TypeScript không còn tồn tại lúc chạy nên NestJS không dùng để tiêm phụ thuộc được.

![Hình 4.41: Lớp gửi email trước và sau khi tái cấu trúc](images/lop-tai-cau-truc-email.png)

**Báo cáo.** `ReportsService` chỉ tính số liệu. `ReportExportService` kiểm quyền theo loại báo cáo, lấy số liệu từ `ReportsService` và dựng file Excel (Hình 4.42).

![Hình 4.42: Lớp báo cáo trước và sau khi tái cấu trúc](images/lop-tai-cau-truc-bao-cao.png)

#### 4.6.4. Tách hàm dài và mã giao diện dùng chung

Bảng 4.7: Kích thước trước và sau khi tái cấu trúc

| Thành phần | Trước | Sau |
|---|---|---|
| `ContractsService.create` | 154 dòng | 51 dòng |
| `RecordPaymentDialogBody` | 826 dòng | 185 dòng |
| `ReportsService` | 328 dòng | 241 dòng, phần xuất Excel ở lớp riêng 100 dòng |
| Hai bảng yêu cầu hủy | 316 và 318 dòng | 39 và 41 dòng, dùng chung một bảng 335 dòng |
| Hàm tạo dòng hóa đơn `fixedLine` | 8 tham số | 1 đối tượng |

- Hàm tạo hợp đồng gọi lần lượt các bước: khóa và kiểm tra phòng, tạo tài khoản người thuê, lưu hợp đồng, ghi nhật ký, lập hóa đơn chu kỳ đầu. Tất cả vẫn nằm trong một giao dịch.
- Hộp ghi nhận thanh toán tách thành bốn phần: tìm và chọn hóa đơn, thẻ công nợ, các ô nhập, màn hình kết quả.

#### 4.6.5. Lỗi phát hiện trong lúc tái cấu trúc

- Hai thư mục `app/rooms/[id]` và `app/rooms/[roomId]` đặt tên tham số khác nhau cho cùng một đường dẫn. Bản build vẫn thành công nhưng ứng dụng không khởi động được. Nhóm gộp về một tên và thêm bước khởi động thử bản build vào CI.
- Khung báo lỗi ở đầu hộp ghi nhận thanh toán chỉ hiện từ lần bấm lưu thứ hai. Đã sửa để hiện ngay lần đầu.

Hai lỗi này được sửa riêng, không gộp vào phần tái cấu trúc.

#### 4.6.6. Kết quả kiểm tra

Bảng 4.8: Kết quả kiểm tra sau khi tái cấu trúc

| Nội dung | Trước | Sau |
|---|---|---|
| Unit test | 64 bộ, 663/663 đạt | 67 bộ, 680/680 đạt (thêm 17 ca cho phần duyệt phiếu và gửi email) |
| Kịch bản API đầu cuối | 488/488 đạt | 488/488 đạt |
| Kiểm tra kiểu, quy ước mã, build | Đạt | Đạt |
| Hộp ghi nhận thanh toán: 34 bước ở ba bề rộng | Dùng làm mốc | Nội dung, thông báo lỗi và lời gọi API giống mốc, trừ khung báo lỗi đã sửa ở mục 4.6.5 |

Còn hai chỗ chưa xử lý: hai hộp duyệt yêu cầu hủy còn giống nhau phần lớn, và bốn màn hình dùng kiểu nút chuyển trang bằng chữ nên chưa dùng chung thành phần.

## Chương 5. Thiết kế và kết quả kiểm thử

### 5.1. Phương pháp

Test case được thiết kế theo kiểm thử hộp đen, sinh trực tiếp từ tiêu chí chấp nhận:

1. Lập **dữ liệu nền** dùng chung cho mỗi story: tài khoản, phòng, hợp đồng, người ở, hóa đơn mẫu với giá trị cụ thể, và ngày hiện tại giả định.
2. Lập **bảng quyết định**: mỗi điều kiện là một hàng, mỗi quy tắc là một cột với giá trị Đúng, Sai hoặc Không xét, và kết quả mong đợi ở hàng cuối. Bảng giúp thấy đủ các tổ hợp điều kiện và loại bỏ tổ hợp không xảy ra.
3. Kết hợp **phân vùng tương đương** và **giá trị biên** cho dữ liệu vào: số tiền bằng số còn nợ và lớn hơn số còn nợ; ngày nộp là hôm nay và ngày mai; hợp đồng kết thúc 29 ngày và quá 30 ngày; chỉ số mới bằng và nhỏ hơn chỉ số cũ.
4. Viết **test case**: mã, vai trò, chức năng, dữ liệu đầu vào, kết quả mong đợi, cột kết quả thực tế để đánh dấu khi chạy.
5. Với chức năng nhiều nhánh (đăng nhập, ghi nhận thanh toán), bổ sung **kiểm thử hộp trắng**: vẽ đồ thị luồng điều khiển từ mã nguồn, tính độ phức tạp chu trình, chọn tập đường độc lập và chỉ ra ca kiểm thử phủ từng đường.
6. **Tự động hóa**: unit test (Jest) chạy trên PostgreSQL trong bộ nhớ; kịch bản API đầu cuối gọi API thật như trình duyệt; test case giao diện chạy bằng kịch bản điều khiển Chrome. Kết quả ghi ở mục 5.4 và 5.7.

### 5.2. Tổng hợp bộ test case

Mỗi user story có một file đặc tả tiêu chí chấp nhận (`report/us/detailed/`) và một file test case hộp đen kèm kết quả chạy (`report/us/testcase/`). Các file test case có cùng khuôn: dữ liệu nền, bảng test case (mã, vai trò, thao tác, dữ liệu vào, kết quả mong đợi, kết quả), chú giải và kết quả kiểm thử.

Bảng 5.1: Số tiêu chí chấp nhận và test case theo story

| Story | Số tiêu chí chấp nhận | Số test case |
|---|---|---|
| US-01 Đăng nhập | 10 | 12 |
| US-02 Đổi mật khẩu | 8 | 11 |
| US-03 Cập nhật thông tin cá nhân | 11 | 13 |
| US-04 Tạo tài khoản nhân viên, gán vai trò | 19 | 41 |
| US-05 Đặt lại mật khẩu | 11 | 13 |
| US-06 Quản lý phòng | 6 | 9 |
| US-07 Nhập hợp đồng, cấp tài khoản người thuê | 9 | 11 |
| US-08 Quản lý người ở | 6 | 10 |
| US-09 Gia hạn, kết thúc, thanh lý hợp đồng | 10 | 10 |
| US-10 Yêu cầu thay đổi người ở | 7 | 11 |
| US-11 Khai báo tạm trú | 4 | 5 |
| US-12 Xuất danh sách người ở | 9 | 9 |
| US-13 Bảng giá có ngày hiệu lực | 6 | 9 |
| US-14 Ghi chỉ số điện, nước | 6 | 10 |
| US-15 Lập hóa đơn tháng | 24 | 46 |
| US-16 Khoản phát sinh | 6 | 11 |
| US-17 Phiếu điều chỉnh hóa đơn | 10 | 17 |
| US-18 Ghi nhận thanh toán | 12 | 16 |
| US-19 Xem, in biên lai | 5 | 5 |
| US-20 Hủy thanh toán có duyệt | 11 | 21 |
| US-21 Tiền phòng theo chu kỳ | 7 | 7 |
| US-22 Công nợ theo phòng | 12 | 27 |
| US-23 Doanh thu theo tháng | 5 | 9 |
| US-24 Khoản chi | 8 | 20 |
| US-25 Thu, chi và lợi nhuận | 5 | 8 |
| US-26 Lấp đầy, phòng trống, hợp đồng sắp hết hạn | 6 | 6 |
| US-27 Tìm kiếm không dấu | 6 | 9 |
| US-28 Xuất báo cáo ra Excel | 14 | 41 |
| US-29 Người thuê xem hóa đơn, thanh toán | 6 | 10 |
| US-30 Người thuê xem hợp đồng | 11 | 12 |
| US-31 Yêu cầu sửa chữa, phản ánh | 14 | 16 |
| US-32 Thông báo trong ứng dụng | 8 | 10 |
| US-33 Nhật ký | 15 | 45 |
| US-34 Thông báo qua email | Đặc tả dạng mô tả | Kiểm bằng unit test (mục 5.7) |
| **Tổng** | **307** | **510** |

### 5.3. Ví dụ: kiểm thử đăng nhập

#### 5.3.1. Kiểm thử hộp đen

Dữ liệu nền gồm các tài khoản `quanly01` (Quản lý, hoạt động), `nguoithue_p101` (người thuê, hoạt động), `nguoithue_p102` (người thuê, hợp đồng kết thúc quá 30 ngày, bị khóa), `nguoithue_p105` (người thuê, hợp đồng kết thúc chưa quá 30 ngày, chỉ đọc), `chuquanly01` (Chủ nhà và Quản lý); tên `khongtontai` không có trong hệ thống; ngày kiểm thử 20/11/2026.

**Bảng quyết định**

Bảng 5.2: Bảng quyết định cho chức năng đăng nhập

| Điều kiện, kết quả | Quy tắc 1 | Quy tắc 2 | Quy tắc 3 | Quy tắc 4 | Quy tắc 5 | Quy tắc 6 |
|---|---|---|---|---|---|---|
| Nhập đủ tên đăng nhập và mật khẩu | S | Đ | Đ | Đ | Đ | Đ |
| Tên đăng nhập tồn tại | Không xét | S | Đ | Đ | Đ | Đ |
| Mật khẩu đúng | Không xét | Không xét | S | Đ | Đ | Đ |
| Tài khoản không bị khóa | Không xét | Không xét | Không xét | S | Đ | Đ |
| Số vai trò | Không xét | Không xét | Không xét | Không xét | 1 | 2 trở lên |
| Kết quả | "Vui lòng nhập tên đăng nhập và mật khẩu!" | "Tài khoản hoặc mật khẩu không chính xác" | "Tài khoản hoặc mật khẩu không chính xác" | "Tài khoản đã bị khóa" | Vào giao diện của vai trò | Vào giao diện hợp các vai trò |

**Test case**

Bảng 5.3: Test case hộp đen cho chức năng đăng nhập

| Mã | Dữ liệu vào | Kết quả mong đợi |
|---|---|---|
| TC-01-01 | `quanly01`, mật khẩu đúng | Đăng nhập; vào giao diện Quản lý |
| TC-01-02 | `nguoithue_p101`, mật khẩu đúng | Đăng nhập; chỉ thấy dữ liệu phòng P101 |
| TC-01-03 | `quanly01`, mật khẩu sai | "Tài khoản hoặc mật khẩu không chính xác" |
| TC-01-04 | `khongtontai` | Cùng thông báo như TC-01-03 |
| TC-01-05 | Bỏ trống tên đăng nhập | "Vui lòng nhập tên đăng nhập và mật khẩu!" |
| TC-01-06 | Bỏ trống mật khẩu | "Vui lòng nhập tên đăng nhập và mật khẩu!" |
| TC-01-07 | `nguoithue_p102`, mật khẩu đúng | "Tài khoản đã bị khóa" |
| TC-01-08 | `chuquanly01`, mật khẩu đúng | Thấy chức năng của Chủ nhà và Quản lý, không thấy của Kế toán, Quản trị |
| TC-01-09 | Chưa đăng nhập, mở đường dẫn danh sách hóa đơn | Chuyển về trang đăng nhập |
| TC-01-10 | `nguoithue_p101` mở chức năng tạo hợp đồng | Bị từ chối (403) |
| TC-01-11 | `nguoithue_p105`, mật khẩu đúng | Đăng nhập chỉ đọc; gửi yêu cầu bị chặn |
| TC-01-12 | `ketoan01` sai 5 lần, lần 6 đúng | Lần 6 bị tạm chặn 15 phút |

#### 5.3.2. Kiểm thử hộp trắng

Hàm `AuthService.validateUser` kiểm tra tên đăng nhập và mật khẩu ở máy chủ. Đồ thị luồng điều khiển vẽ từ mã nguồn của hàm:

![Hình 5.1: Đồ thị luồng điều khiển của hàm kiểm tra đăng nhập](images/cfg-dang-nhap.png)

Bảng 5.4: Các nút của đồ thị luồng điều khiển hàm kiểm tra đăng nhập

| Nút | Câu lệnh hoặc điều kiện |
|---|---|
| 1 | Nhận tên đăng nhập, mật khẩu, địa chỉ IP |
| 2 | Cặp tên đăng nhập và IP đang bị tạm chặn? |
| 3 | Báo 429 `TOO_MANY_LOGIN_ATTEMPTS` |
| 4 | Tìm thông tin đăng nhập; so mật khẩu với mã băm (tên không tồn tại thì so với mã băm giả để thời gian xử lý như nhau) |
| 5 | Có tên đăng nhập? |
| 6 | Mật khẩu khớp? |
| 7 | Ghi một lượt sai; báo 401 `INVALID_CREDENTIALS` |
| 8 | Xóa bộ đếm lượt sai; đọc tài khoản |
| 9 | Còn tài khoản? |
| 10 | Báo 401 `INVALID_CREDENTIALS` |
| 11 | Tài khoản bị khóa (khóa tay, hoặc người thuê quá 30 ngày sau khi hợp đồng kết thúc)? |
| 12 | Báo 403 `ACCOUNT_LOCKED` |
| 13 | Trả mã tài khoản để tạo phiên |

Đồ thị có 5 nút quyết định (2, 5, 6, 9, 11) nên độ phức tạp chu trình V(G) = 5 + 1 = 6, cần 6 đường độc lập. Mỗi đường có ít nhất một ca unit test trong `apis/test/us-01-login.spec.ts`:

Bảng 5.5: Các đường độc lập và ca kiểm thử hàm kiểm tra đăng nhập

| Đường | Các nút | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Kết quả |
|---|---|---|---|---|---|
| 1 | 1, 2, 3 | `ketoan01` khi máy đang bị chặn | 429, không đọc mật khẩu, không ghi thêm lượt sai | AC-01-10 | Đạt |
| 2 | 1, 2, 4, 5, 7 | `khongtontai`, mật khẩu bất kỳ | 401, ghi một lượt sai, cùng lỗi như sai mật khẩu | AC-01-03 | Đạt |
| 3 | 1, 2, 4, 5, 6, 7 | `quanly01`, mật khẩu `Sai@12345` | 401, ghi một lượt sai | AC-01-02 | Đạt |
| 4 | 1, 2, 4, 5, 6, 8, 9, 10 | Mật khẩu đúng nhưng tài khoản vừa bị xóa | 401, không lộ lý do | Ca bổ sung khi lập bảng này | Đạt |
| 5 | 1, 2, 4, 5, 6, 8, 9, 11, 12 | Tài khoản khóa tay; người thuê có hợp đồng kết thúc quá 30 ngày | 403 `ACCOUNT_LOCKED` | AC-01-05 (2 ca) | Đạt |
| 6 | 1, 2, 4, 5, 6, 8, 9, 11, 13 | `quanly01` đúng mật khẩu; người thuê có hợp đồng kết thúc đúng 30 ngày | Trả mã tài khoản | AC-01-01, AC-01-09 | Đạt |

Đường 4 không tạo được bằng thao tác thường trên giao diện nên được kiểm bằng unit test giả lập tài khoản bị xóa giữa hai lần đọc.

### 5.4. Kết quả kiểm thử giao diện

Mục này ghi kết quả chạy test case trên các màn hình đã cài đặt ở chương 4. Test case được thiết kế theo kiểm thử hộp đen như mục 5.1 và chạy trên trình duyệt thật. Lượt chạy gần nhất ngày 11/12/2026 trên bản build mới nhất của giao diện; ảnh trong mục 5.4.4 và các ảnh màn hình ở chương 3, 4 được chụp ở lượt này. Ảnh các màn của bốn chức năng ở mục 5.4.6 và ba chức năng ở mục 5.4.7 chụp cùng ngày, sau khi chạy các kịch bản của từng mục.

#### 5.4.1. Môi trường và dữ liệu kiểm thử

Bảng 5.6: Môi trường kiểm thử giao diện

| Thành phần | Cấu hình |
|---|---|
| Máy chủ giao diện | Next.js 16, bản build chạy bằng `next start`, cổng 3100 |
| Máy chủ API | NestJS 12, cổng 3101 |
| Cơ sở dữ liệu | PostgreSQL thử chạy trong bộ nhớ, dựng mới cho lượt chạy, nạp dữ liệu mẫu bằng `apis/scripts/seed-demo.mjs`: 10 phòng, 6 hợp đồng, 3 kỳ hóa đơn, các tài khoản thử |
| Trình duyệt | Google Chrome chạy ẩn, hồ sơ trống riêng cho mỗi lượt chạy, khung nhìn 1440 × 900 |
| Cách chạy | Kịch bản tự động điều khiển trình duyệt như người dùng thật (gõ phím, bấm chuột), đọc nội dung trang để so với kết quả mong đợi và chụp ảnh màn hình |

Tài khoản dùng khi kiểm thử (mật khẩu chung `Abc@12345`, trừ tài khoản đang dùng mật khẩu tạm; bản `seed-demo.mjs` hiện tại đặt mặc định `ashes1234`, đổi bằng biến `DEMO_PASSWORD`):

Bảng 5.7: Tài khoản dùng khi kiểm thử giao diện

| Tên đăng nhập | Vai trò, tình trạng | Dùng cho |
|---|---|---|
| `quanly01` | Quản lý | Hợp đồng thuê, đặt lại mật khẩu người thuê, thông tin tài khoản |
| `chunha01` | Chủ nhà | Bảng giá khoản thu |
| `ketoan01` | Kế toán | Quyền xem hợp đồng và bảng giá |
| `quantri01` | Quản trị hệ thống | Quản lý tài khoản |
| `ketoan_cu` | Kế toán, đã khóa | Đăng nhập tài khoản bị khóa |
| `nguoithue_p101` | Người thuê phòng P101 | Hợp đồng của mình, trang không có quyền |
| `nguoithue_p301` | Người thuê phòng P301, chỉ đọc | Hợp đồng đã kết thúc |
| `nguoithue_p302` | Người thuê phòng P302 | Quản lý đặt lại mật khẩu |
| `kiemthu_us04` | Kế toán, tạo riêng để kiểm thử | Sửa, khóa, mở khóa, đặt lại mật khẩu, đăng nhập lần đầu |

Các thao tác làm thay đổi dữ liệu chỉ thực hiện trên tài khoản và khoản thu tạo riêng để kiểm thử; khoản thu thử được chuyển sang ngừng áp dụng nên không ảnh hưởng hóa đơn. Số điện thoại của tài khoản Quản lý được trả lại như cũ sau khi thử.

#### 5.4.2. Bảng quyết định: đặt lại mật khẩu

Bảng 5.8: Bảng quyết định đặt lại mật khẩu

| Điều kiện, kết quả | Quy tắc 1 | Quy tắc 2 | Quy tắc 3 | Quy tắc 4 |
|---|---|---|---|---|
| Người thực hiện là Quản trị hệ thống (S: là Quản lý) | Đ | Đ | S | S |
| Tài khoản cần đặt lại là của chính mình | Đ | S | Không xét | Không xét |
| Tài khoản cần đặt lại là người thuê | Không xét | Không xét | Đ | S |
| Kết quả | Không có lựa chọn đặt lại; máy chủ từ chối nếu gọi thẳng | Cấp mật khẩu tạm | Cấp mật khẩu tạm | Không có lựa chọn; máy chủ từ chối (403) |
| Test case | TC-GD-28 | TC-GD-33 | TC-GD-11 | Gọi thẳng API: máy chủ trả 403 |

#### 5.4.3. Kết quả thực hiện các test case

Bảng 5.9: Kết quả các test case giao diện

| Mã | Kịch bản | Dữ liệu vào, thao tác | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| TC-GD-01 | Chưa đăng nhập mở trang Hợp đồng thuê | Chưa đăng nhập, mở `/contracts` | Chuyển sang trang đăng nhập, giữ lại trang cần quay về | Đạt |
| TC-GD-02 | Bỏ trống tên đăng nhập và mật khẩu | Để trống cả hai ô, bấm Đăng nhập | Báo "Vui lòng nhập tên đăng nhập và mật khẩu!" | Đạt |
| TC-GD-03 | Sai mật khẩu | `quanly01`, mật khẩu `Sai@12345` | Báo "Tài khoản hoặc mật khẩu không chính xác" | Đạt |
| TC-GD-04 | Tài khoản đã bị khóa, nhập đúng mật khẩu | `ketoan_cu`, mật khẩu đúng | Báo "Tài khoản đã bị khóa" | Đạt |
| TC-GD-05 | Quản lý đăng nhập đúng | `quanly01`, mật khẩu đúng, tiếp theo TC-GD-01 | Vào lại đúng trang Hợp đồng thuê đã mở trước đó | Đạt |
| TC-GD-06 | Danh sách hợp đồng | `quanly01` mở Hợp đồng thuê | Có ô số liệu theo tình trạng, bảng hợp đồng, nút Lập hợp đồng | Đạt |
| TC-GD-07 | Tìm không dấu theo tên người thuê | Gõ "nguyen van" vào ô tìm kiếm | Ra đúng hợp đồng của Nguyễn Văn An, phòng P101 | Đạt |
| TC-GD-08 | Chọn phòng để lập hợp đồng | Bấm Lập hợp đồng, mở ô chọn phòng | Liệt kê phòng, phòng bảo trì không chọn được | Đạt |
| TC-GD-09 | Chi tiết hợp đồng đang hiệu lực | Mở chi tiết hợp đồng phòng P101 | Có điều khoản, tiến độ thời hạn, người ở, chỉ số bàn giao, dịch vụ | Đạt |
| TC-GD-10 | Chi tiết hợp đồng đã thanh lý | Mở chi tiết hợp đồng phòng P301 | Có mục Thanh lý hợp đồng với tiền cọc và chỉ số chốt | Đạt |
| TC-GD-11 | Quản lý đặt lại mật khẩu người thuê từ trang hợp đồng | `quanly01`, hợp đồng P302, bấm Đặt lại mật khẩu người thuê, xác nhận | Hỏi xác nhận, cấp mật khẩu tạm và chỉ hiện một lần | Đạt |
| TC-GD-12 | Xem thông tin tài khoản | `quanly01` mở Thông tin tài khoản | Hiện họ tên, vai trò, tình trạng, thông tin đăng nhập | Đạt |
| TC-GD-13 | Nhập số điện thoại sai định dạng | Số điện thoại `12345`, bấm Lưu thay đổi | Báo "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0" | Đạt |
| TC-GD-14 | Lưu số điện thoại hợp lệ | Số điện thoại `0912345678`, bấm Lưu thay đổi | Lưu thành công, nút Lưu và Hoàn tác tắt lại | Đạt |
| TC-GD-15 | Người thuê đăng nhập | `nguoithue_p101`, mật khẩu đúng | Vào thẳng trang Hợp đồng thuê của tôi, chỉ thấy họ tên người cùng phòng | Đạt |
| TC-GD-16 | Người thuê xem thông tin tài khoản | `nguoithue_p101` mở Thông tin tài khoản | Có thẻ Phòng đang thuê | Đạt |
| TC-GD-17 | Người thuê mở trang của Quản lý | `nguoithue_p101` mở `/rooms`, bấm Về trang chính | Báo không có quyền, có nút Về trang chính | Đạt |
| TC-GD-18 | Người thuê có hợp đồng đã kết thúc | `nguoithue_p301` (chỉ đọc) đăng nhập, mở hợp đồng và Thông tin tài khoản | Thấy thông báo chỉ còn quyền xem, không sửa được thông tin liên hệ | Đạt |
| TC-GD-19 | Kế toán xem chi tiết hợp đồng | `ketoan01` mở chi tiết hợp đồng P101 | Chỉ thấy họ tên người ở, không có nút sửa hay đặt lại mật khẩu | Đạt |
| TC-GD-20 | Kế toán xem bảng giá | `ketoan01` mở Bảng giá khoản thu | Chỉ xem, không có nút thêm, sửa, ngừng khoản thu | Đạt |
| TC-GD-21 | Danh sách khoản thu | `chunha01` mở Bảng giá khoản thu | Mặc định lọc khoản đang áp dụng, có phạm vi áp dụng và menu thao tác cho Chủ nhà | Đạt |
| TC-GD-22 | Thêm khoản thu mới | Tên "Phí bảo vệ", theo phòng, đơn giá 50000, hiệu lực hôm nay | Tạo "Phí bảo vệ" tính theo phòng, đơn giá 50.000 | Đạt |
| TC-GD-23 | Sửa tên và đơn vị khoản thu | Đổi tên thành "Phí bảo vệ (thử nghiệm)", đơn vị "phòng/tháng" | Đổi tên thành "Phí bảo vệ (thử nghiệm)" | Đạt |
| TC-GD-24 | Đổi cách tính của khoản thu đã có trong hóa đơn | Khoản "Vệ sinh" (đã có trong hóa đơn), đổi cách tính sang Theo phòng | Bị từ chối, báo khoản thu đã dùng trong hóa đơn | Đạt |
| TC-GD-25 | Ngừng áp dụng khoản thu | Ngừng áp dụng "Phí bảo vệ (thử nghiệm)", xác nhận; chọn lọc Ngừng áp dụng | Hỏi xác nhận, sau đó khoản thu chuyển sang Ngừng áp dụng | Đạt |
| TC-GD-26 | Xem lịch sử đơn giá | Bấm Lịch sử giá của khoản "Gửi xe máy" | Hiện các mức giá, ngày hiệu lực dạng dd/mm/yyyy | Đạt |
| TC-GD-27 | Menu thao tác của một tài khoản | `quantri01` tìm `kiemthu_us04`, mở menu "…" | Có Xem chi tiết, Sửa, Gán vai trò, Đặt lại mật khẩu, Khóa | Đạt |
| TC-GD-28 | Menu của chính mình | `quantri01` mở menu "…" của chính mình | Không có Khóa tài khoản và Đặt lại mật khẩu | Đạt |
| TC-GD-29 | Xem chi tiết tài khoản | Bấm tên đăng nhập `kiemthu_us04` | Hiện vai trò, tình trạng, liên hệ, lần đăng nhập, ngày tạo | Đạt |
| TC-GD-30 | Sửa thông tin, nhập email sai | Email `abc`, bấm Lưu thay đổi; sau đó nhập email hợp lệ | Báo "Email không hợp lệ" | Đạt |
| TC-GD-31 | Khóa tài khoản có lý do | Khóa `kiemthu_us04`, lý do "Nhân viên tạm nghỉ" | Tài khoản chuyển sang Đã khóa | Đạt |
| TC-GD-32 | Mở khóa tài khoản | Mở khóa `kiemthu_us04` | Tài khoản trở lại Hoạt động | Đạt |
| TC-GD-33 | Đặt lại mật khẩu tài khoản nhân viên | Đặt lại mật khẩu `kiemthu_us04`, xác nhận | Cấp mật khẩu tạm, tài khoản phải đổi mật khẩu ở lần đăng nhập kế tiếp | Đạt |
| TC-GD-34 | Đăng nhập bằng mật khẩu tạm | `kiemthu_us04` đăng nhập bằng mật khẩu tạm của TC-GD-33, đổi mật khẩu mới | Bị chuyển sang Đổi mật khẩu; đổi xong vào trang chính của vai trò | Đạt |
| TC-GD-35 | Đăng xuất | Bấm họ tên ở cuối menu, chọn Đăng xuất | Về trang đăng nhập | Đạt |

Kết quả lượt chạy ngày 11/12/2026: **35/35** test case đạt. Bảng điều khiển của trình duyệt chỉ ghi nhận hai phản hồi lỗi đúng như mong đợi của ca kiểm thử âm: 403 khi đăng nhập tài khoản đã khóa (TC-GD-04) và 409 khi đổi cách tính khoản thu đã dùng (TC-GD-24). Kiểm tra kiểu (`tsc`), ESLint và build của mã giao diện không có lỗi.

#### 5.4.4. Hình ảnh kết quả kiểm thử

![Hình 5.2: TC-GD-02 Đăng nhập khi bỏ trống thông tin](images/gd-dang-nhap-bo-trong.png)

![Hình 5.3: TC-GD-03 Đăng nhập sai mật khẩu](images/gd-dang-nhap-sai.png)

![Hình 5.4: TC-GD-04 Đăng nhập tài khoản đã bị khóa](images/gd-dang-nhap-khoa.png)

![Hình 5.5: TC-GD-07 Tìm hợp đồng theo tên người thuê, gõ không dấu](images/gd-hop-dong-tim-kiem.png)

![Hình 5.6: TC-GD-13 Số điện thoại sai định dạng](images/gd-tai-khoan-loi.png)

![Hình 5.7: TC-GD-14 Lưu thông tin liên hệ thành công](images/gd-tai-khoan-luu.png)

![Hình 5.8: TC-GD-18 Người thuê có hợp đồng đã kết thúc xem hợp đồng](images/gd-nguoi-thue-chi-doc.png)

![Hình 5.9: TC-GD-18 Tài khoản chỉ đọc không sửa được thông tin liên hệ](images/gd-nguoi-thue-chi-doc-tai-khoan.png)

![Hình 5.10: TC-GD-19 Kế toán xem chi tiết hợp đồng](images/gd-ke-toan-hop-dong.png)

![Hình 5.11: TC-GD-20 Kế toán xem bảng giá khoản thu](images/gd-ke-toan-bang-gia.png)

![Hình 5.12: TC-GD-24 Đổi cách tính của khoản thu đã có trong hóa đơn](images/gd-bang-gia-doi-cach-tinh.png)

![Hình 5.13: TC-GD-25 Khoản thu sau khi ngừng áp dụng](images/gd-bang-gia-sau-ngung.png)

![Hình 5.14: TC-GD-30 Sửa tài khoản với email sai](images/gd-tai-khoan-sua-loi.png)

![Hình 5.15: TC-GD-31 Tài khoản sau khi bị khóa](images/gd-tai-khoan-da-khoa.png)

![Hình 5.16: TC-GD-33 Mật khẩu tạm khi Quản trị hệ thống đặt lại (mật khẩu được làm mờ trong hình)](images/gd-tai-khoan-mat-khau-tam.png)

![Hình 5.17: TC-GD-34 Đăng nhập lần đầu bằng mật khẩu tạm](images/gd-doi-mat-khau-lan-dau.png)

#### 5.4.5. Kiểm thử giao diện bổ sung

Các test case chỉ kiểm được trên giao diện trong bộ test case của từng story được chạy ngày 10/12/2026: thao tác tay trên Chrome, hoặc bằng kịch bản Playwright khi cần đặt giờ của trình duyệt, chặn yêu cầu mạng để giả lập máy chủ lỗi, hay tải file thật để đọc lại. Kết quả chi tiết ghi trong file test case của từng story.

Bảng 5.10: Kết quả kiểm thử giao diện bổ sung

| Mã | Nội dung kiểm tra | Kết quả mong đợi | Kết quả |
|---|---|---|---|
| TC-02-05 | Xác nhận mật khẩu không khớp | Báo "Xác nhận mật khẩu không khớp!", không gửi yêu cầu | Đạt |
| TC-03-08 | Lưu thông tin khi không có thay đổi | Nút Lưu khóa khi chưa sửa và khi trả lại giá trị cũ; chỉ thêm khoảng trắng thì báo "Thông tin chưa thay đổi"; không gửi yêu cầu | Đạt |
| TC-04-27 | Sửa tài khoản mà không đổi gì | Báo "Không có thay đổi nào để lưu", không gửi yêu cầu | Đạt |
| TC-05-04 | Hủy đặt lại mật khẩu người thuê | Hộp thoại đóng, không gửi yêu cầu; người thuê vẫn đăng nhập bằng mật khẩu cũ | Đạt |
| TC-19-05 | In biên lai | Bản in một trang, chỉ có nội dung biên lai | Đạt |
| TC-24-20 | Không có loại chi đang hoạt động | Nút ghi khoản chi bị khóa kèm thông báo; vẫn xem và lọc được | Đạt |
| TC-26-05 | Liên kết từ báo cáo lấp đầy | Mở đúng hợp đồng; danh sách phòng lọc "Còn trống" khớp số phòng trống của báo cáo | Đạt |
| TC-28-35 đến TC-28-41 | Xuất Excel ở 4 báo cáo | File đúng tên, đúng bộ lọc và thứ tự đang xem; nút hiện "Đang xuất…" khi chờ, bị khóa khi danh sách rỗng hoặc chưa chọn khoảng tháng; máy chủ lỗi thì báo lỗi, không tải file | Đạt (7 ca) |
| TC-30-04 | Nhãn sắp hết hạn của hợp đồng | Còn 31 ngày không có nhãn; còn 30 ngày có nhãn nhắc; còn 7 ngày đổi sang kiểu cảnh báo; ngày cuối ghi "Hết hạn hôm nay" | Đạt |
| TC-30-11 | Lỗi tải hợp đồng của người thuê | Có khung chờ; lỗi thì báo "Không thể tải hợp đồng của bạn" kèm nút "Thử lại"; thử lại thì hiện hợp đồng | Đạt |
| TC-32-02 | Mở thông báo hóa đơn | Đủ tiêu đề, nội dung, thời gian; mở đúng hóa đơn; số chưa đọc giảm | Đạt |

Hai điểm phát hiện trong lượt này đã được sửa và kiểm lại: báo cáo lấp đầy nay giữ số ngày đang xem trên đường dẫn khi quay lại trang; menu của người thuê đưa "Người ở", "Hợp đồng thuê" về nhóm "Người thuê".

#### 5.4.6. Kiểm thử giao diện: dịch vụ hợp đồng, yêu cầu sửa chữa, thay công tơ, hoàn tiền

Bốn chức năng này không nằm trong bộ test case ở mục 5.4.3 nên được kiểm riêng ngày 11/12/2026 theo cùng cách: kịch bản điều khiển Chrome trên bản build của giao diện, CSDL thử dựng mới và nạp dữ liệu mẫu. Ngoài các tài khoản ở mục 5.4.1 còn dùng `chuquanly01` (vừa là Chủ nhà vừa là Quản lý) để kiểm việc không tự duyệt phiếu của mình. Một số bước tạo dữ liệu qua API để giả lập người khác thao tác cùng lúc.

Bảng 5.11: Kết quả kiểm thử giao diện bốn chức năng làm thêm

| Mã | Kịch bản | Dữ liệu vào, thao tác | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| TC-GD-36 | Lập hợp đồng kèm dịch vụ | `quanly01` lập hợp đồng phòng P104, chọn Gửi xe máy số lượng 2 và Internet | Hợp đồng lưu hai dịch vụ từ kỳ 12/2026 | Đạt |
| TC-GD-37 | Đổi dịch vụ từ kỳ đã phát hành | Hợp đồng P101, Gửi xe máy đổi thành 3, bỏ Internet, áp dụng từ kỳ 12/2026 | Hộp điền sẵn dịch vụ đang dùng; báo "Đã có hóa đơn phát hành trong kỳ này", hộp vẫn mở | Đạt |
| TC-GD-38 | Đổi dịch vụ từ kỳ sau | Như TC-GD-37, áp dụng từ kỳ 01/2027 | Lưu Gửi xe máy số lượng 3 từ kỳ 01/2027; chi tiết hợp đồng hiện dòng "Từ kỳ 01/2027" | Đạt |
| TC-GD-39 | Kế toán xem dịch vụ | `ketoan01` mở chi tiết hợp đồng P101 | Không có nút "Cập nhật dịch vụ" | Đạt |
| TC-GD-40 | Gửi yêu cầu sửa chữa thiếu, sai tiêu đề | `nguoithue_p101` chọn loại "Sửa chữa, phản ánh"; tiêu đề trống, sau đó "  Hỏng  " | Báo "Tiêu đề không được để trống", sau đó "Tiêu đề từ 5 đến 100 ký tự"; không có ô thao tác thay đổi người ở | Đạt |
| TC-GD-41 | Gửi yêu cầu sửa chữa hợp lệ | Tiêu đề "Vòi nước nhà tắm bị rỉ", có mô tả | Báo gửi thành công; lịch sử có yêu cầu mới, trạng thái Mới | Đạt |
| TC-GD-42 | Quản lý tiếp nhận và hoàn thành | `quanly01` lọc loại sửa chữa, trạng thái Mới; tiếp nhận với phản hồi "Thợ sẽ đến sáng 03/12", hoàn thành với "Đã thay vòi mới" | Trạng thái chuyển Đang xử lý rồi Hoàn thành; hết nút chuyển trạng thái | Đạt |
| TC-GD-43 | Từ chối yêu cầu sửa chữa | Từ chối yêu cầu thứ hai, lần đầu không ghi lý do | Báo "Cần ghi lý do từ chối"; ghi lý do thì trạng thái Từ chối | Đạt |
| TC-GD-44 | Người thuê theo dõi yêu cầu | `nguoithue_p101` mở Yêu cầu của tôi và chuông thông báo | Lịch sử hiện Hoàn thành kèm phản hồi và Từ chối; có thông báo "Yêu cầu đã hoàn thành", "Yêu cầu bị từ chối" | Đạt |
| TC-GD-45 | Tài khoản chỉ đọc gửi yêu cầu | `nguoithue_p301` mở Yêu cầu của tôi | Nút "Gửi yêu cầu" bị khóa | Đạt |
| TC-GD-46 | Nút lập phiếu thay công tơ | `quanly01` mở ghi chỉ số kỳ 12/2026, phòng P101 (đã phát hành), sau đó phòng P202 | P101 không có nút "Thay công tơ"; P202 có nút ở dòng Nước | Đạt |
| TC-GD-47 | Lập phiếu với dữ liệu sai | P202 nước: bỏ trống; chỉ số cuối 400 khi chỉ số cũ là 431, lý do "Hỏng"; ngày thay 30/11/2026; ngày thay là ngày mai | Báo thiếu chỉ số cuối và lý do; "Chỉ số cuối công tơ cũ nhỏ hơn chỉ số cũ của kỳ (431)", "Lý do từ 5 đến 500 ký tự"; "Ngày thay phải thuộc kỳ 12/2026"; "Ngày thay không được sau hôm nay" | Đạt |
| TC-GD-48 | Lập phiếu hợp lệ | Ngày thay 05/12/2026, chỉ số cuối 435, lý do hợp lệ | Báo đã gửi phiếu; dòng Nước khóa ô chỉ số, ghi "Phiếu thay công tơ đang chờ duyệt" | Đạt |
| TC-GD-49 | Lập trùng phiếu | Trang ghi chỉ số đang mở thì phiếu điện P102 được lập ở nơi khác; lập lại trên trang cũ | Báo kỳ đã có phiếu chờ duyệt hoặc đã duyệt; dòng tải lại thành chờ duyệt | Đạt |
| TC-GD-50 | Kế toán xem phiếu thay | `ketoan01` mở Phiếu thay công tơ, lọc công tơ Nước | Thấy 3 phiếu, không có nút Duyệt, Từ chối; lọc còn 1 phiếu | Đạt |
| TC-GD-51 | Không tự duyệt phiếu của mình | `chuquanly01` lập phiếu P102 nước rồi mở danh sách | Dòng phiếu ghi "Cần người khác duyệt", không có nút Duyệt | Đạt |
| TC-GD-52 | Chủ nhà duyệt phiếu | `chunha01` duyệt phiếu P202 nước, sau đó phiếu P102 điện (đã ghi chỉ số của kỳ) | Phiếu Đã duyệt kèm ghi chú; hộp duyệt cảnh báo chỉ số đã ghi sẽ bị xóa; báo chỉ số điện đã xóa, cần ghi lại | Đạt |
| TC-GD-53 | Chủ nhà từ chối phiếu | Từ chối phiếu P202 điện, lần đầu không ghi lý do | Báo "Cần ghi lý do từ chối"; ghi lý do thì phiếu Từ chối và dòng Điện lập lại phiếu được | Đạt |
| TC-GD-54 | Ghi chỉ số theo công tơ mới | `quanly01` ghi chỉ số nước P202 là 12, lưu | Tiêu thụ (435 - 431) + (12 - 0) = 16 m³; lưu thành công; ô điện P102 trống để ghi lại | Đạt |
| TC-GD-55 | Người thuê mở trang phiếu thay | `nguoithue_p101` mở `/meter-replacements` | Báo không có quyền | Đạt |
| TC-GD-56 | Giá trị mặc định khi lập phiếu hoàn | `ketoan01` mở hóa đơn P101 kỳ 10/2026 trả thừa 300.000, bấm Lập phiếu hoàn tiền | Hiện trả thừa 300.000 ₫; mặc định tiền mặt, người nhận là người đứng tên, ngày hoàn hôm nay | Đạt |
| TC-GD-57 | Số tiền hoàn thiếu hoặc vượt | Bỏ trống số tiền; nhập 400.000 | "Số tiền không được để trống"; sửa thì lỗi cũ mất; "Số tiền vượt quá số tiền trả thừa (còn 300.000 ₫)" | Đạt |
| TC-GD-58 | Cấn trừ sang hóa đơn khác | Chọn cấn trừ, 100.000, chưa chọn hóa đơn; sau đó chọn hóa đơn P101 kỳ 12/2026 | Ẩn ô người nhận; báo "Chọn hóa đơn được cấn trừ"; lập được phiếu; hóa đơn được trừ có khoản "Cấn trừ tiền trả thừa" 100.000 ₫ | Đạt |
| TC-GD-59 | Trả tiền mặt phần còn lại | Mở lại hộp, bấm Điền tối đa; chọn ngày mai, xóa người nhận; sửa lại rồi lập phiếu | Điền 200.000; báo "Ngày hoàn tiền không được sau hôm nay", "Tên người nhận không được để trống"; hóa đơn chuyển Đã thanh toán, hết nút lập phiếu | Đạt |
| TC-GD-60 | Xem và in phiếu hoàn | Bấm số phiếu ở chi tiết hóa đơn, chọn in | Phiếu có người nhận, số tiền, cách hoàn, hóa đơn, ghi chú; bản in chỉ có nội dung phiếu | Đạt |
| TC-GD-61 | Người khác vừa lập phiếu | Hóa đơn P201 trả thừa 200.000, hợp đồng không còn hóa đơn nợ; đang mở hộp thì nơi khác hoàn 150.000, lập 100.000; nơi khác hoàn nốt 50.000, lập 50.000 | Không chọn được cấn trừ, có ghi chú; báo vượt số trả thừa mới (50.000) và tải lại; hết trả thừa thì báo rõ, khóa nút Lập phiếu | Đạt |
| TC-GD-62 | Danh sách phiếu hoàn tiền | Mở Phiếu hoàn tiền; lọc cấn trừ; lọc phòng P201; đến ngày là hôm qua | 4 phiếu; lọc còn 1 và 2 phiếu; báo "Không có phiếu phù hợp bộ lọc" | Đạt |
| TC-GD-63 | Quyền với phiếu hoàn tiền | `chunha01`, `quanly01` mở danh sách và hóa đơn trả thừa; `nguoithue_p101` mở `/refunds` | Chủ nhà, Quản lý xem được 4 phiếu, không có nút lập phiếu; người thuê bị báo không có quyền | Đạt |

Kết quả lượt chạy ngày 11/12/2026: **28/28** test case đạt (111 bước kiểm tra). Các màn hình và hộp thoại của bốn chức năng không tràn ngang ở bề rộng 360 và 768 px, ô lọc không bị cắt chữ. Bảng điều khiển của trình duyệt chỉ ghi nhận các phản hồi lỗi đúng như mong đợi: 401 khi trang đăng nhập kiểm tra phiên lúc chưa đăng nhập, 409 ở các ca đổi dịch vụ vào kỳ đã phát hành, lập trùng phiếu thay công tơ và hoàn vượt số trả thừa.

#### 5.4.7. Kiểm thử giao diện: rút lại phiếu, hủy phiếu hoàn tiền, thông báo duyệt phiếu

Ba chức năng này được kiểm ngày 11/12/2026 theo cách của mục 5.4.6: kịch bản điều khiển Chrome trên bản build của giao diện, CSDL thử dựng mới và nạp dữ liệu mẫu, mỗi lượt kết thúc bằng ảnh chụp ở bề rộng 360 px và kiểm tra bảng điều khiển của trình duyệt. Một số bước chuẩn bị dữ liệu (lập phiếu hoàn, gửi yêu cầu từ tài khoản khác) gọi qua API.

Bảng 5.12: Kết quả kiểm thử giao diện rút lại phiếu, hủy phiếu hoàn tiền, thông báo duyệt phiếu

| Mã | Kịch bản | Dữ liệu vào, thao tác | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| TC-GD-64 | Mở chi tiết thanh toán đang chờ hủy | `ketoan01` mở hóa đơn có biên lai BL-202612-0008 đang chờ duyệt hủy, bấm số biên lai | Hộp chi tiết thanh toán có khối "Đang chờ duyệt hủy"; Kế toán không có nút Duyệt hủy | Đạt |
| TC-GD-65 | Gửi yêu cầu hủy trong hộp chi tiết | `ketoan01` mở biên lai BL-202612-0011, gửi yêu cầu hủy kèm lý do | Hộp chuyển sang "Đang chờ duyệt hủy"; lịch sử thanh toán của hóa đơn ghi Chờ duyệt hủy | Đạt |
| TC-GD-66 | Từ chối hủy trong hộp chi tiết | `quanly01` mở biên lai đang chờ, bấm Từ chối, lần đầu bỏ trống lý do | Thấy lý do hủy của người gửi; báo lỗi tại ô lý do; ghi lý do thì phiếu Hợp lệ, hiện lý do từ chối; Kế toán mở lại thấy yêu cầu trước bị từ chối | Đạt |
| TC-GD-67 | Duyệt hủy trong hộp chi tiết | `ketoan01` gửi lại yêu cầu hủy BL-202612-0011; `chunha01` mở biên lai từ chi tiết hóa đơn, duyệt hủy kèm ghi chú | Hộp hiện "Giao dịch đã hủy" kèm người gửi, người duyệt, ghi chú duyệt; lịch sử thanh toán của hóa đơn ghi Đã hủy | Đạt |
| TC-GD-68 | Quyền rút phiếu điều chỉnh | `ketoan01` lập phiếu điều chỉnh chờ duyệt cho HD-202612-P101; `quanly01` mở danh sách phiếu | Quản lý không thấy nút Rút lại ở phiếu của Kế toán | Đạt |
| TC-GD-69 | Rút lại phiếu điều chỉnh | `ketoan01` bấm Rút lại, xác nhận; lọc trạng thái Đã rút | Phiếu chuyển Đã rút, hết nút Rút lại; lọc Đã rút thấy phiếu | Đạt |
| TC-GD-70 | Rút lại phiếu thay công tơ | `quanly01` lập phiếu thay công tơ nước P202; `chunha01` mở danh sách; `quanly01` rút phiếu rồi lập lại | Chủ nhà không thấy nút Rút lại; phiếu Đã rút; dòng ghi chỉ số của phòng không còn gắn phiếu; lập lại được phiếu cùng phòng, công tơ, kỳ | Đạt |
| TC-GD-71 | Rút lại yêu cầu hủy thanh toán | `ketoan01` gửi yêu cầu hủy BL-202612-0011, rút ở thẻ Yêu cầu hủy; gửi lại rồi rút trong hộp chi tiết thanh toán | Lọc Đã rút thấy yêu cầu; phiếu thu trở về Hợp lệ ở cả hai cách rút | Đạt |
| TC-GD-72 | Nhật ký rút lại | Mở Nhật ký hoạt động | Có nhãn "Rút lại phiếu điều chỉnh", "Rút lại phiếu thay công tơ", "Rút lại yêu cầu hủy thanh toán" | Đạt |
| TC-GD-73 | Gửi và rút yêu cầu hủy phiếu hoàn | Hóa đơn P101 đã trả đủ được giảm 300.000, có phiếu trả tiền mặt PH-202612-0001 (100.000) và phiếu cấn trừ PH-202612-0002 (100.000) sang HD-202612-P101; `ketoan01` gửi yêu cầu hủy PH-202612-0001 trong hộp chi tiết phiếu rồi rút | Kế toán không có nút Duyệt hủy; rút xong phiếu Hợp lệ, lại có nút Gửi yêu cầu hủy | Đạt |
| TC-GD-74 | Từ chối hủy phiếu hoàn | Gửi lại yêu cầu; `quanly01` mở thẳng thẻ Yêu cầu hủy qua đường dẫn, từ chối kèm lý do | Thẻ có số 1 yêu cầu đang chờ; từ chối xong phiếu Hợp lệ; Kế toán thấy yêu cầu trước bị từ chối kèm lý do | Đạt |
| TC-GD-75 | Duyệt hủy phiếu trả tiền mặt | `ketoan01` gửi lại yêu cầu hủy PH-202612-0001; `chunha01` mở phiếu từ chi tiết hóa đơn, duyệt hủy | Phiếu Đã hủy; hóa đơn tính lại: đã hoàn 100.000, trả thừa 200.000 | Đạt |
| TC-GD-76 | Duyệt hủy phiếu cấn trừ | `ketoan01` gửi yêu cầu hủy PH-202612-0002; `quanly01` duyệt ở thẻ Yêu cầu hủy; `nguoithue_p101` mở hóa đơn nguồn | Hộp duyệt báo khoản cấn trừ ở hóa đơn kia hủy theo; khoản cấn trừ đã hủy, HD-202612-P101 nợ lại 100.000; trang người thuê đánh dấu phiếu Đã hủy | Đạt |
| TC-GD-77 | Lọc và nhật ký phiếu hoàn đã hủy | Lọc trạng thái Đã hủy; mở Nhật ký hoạt động | 2 phiếu; có nhãn "Yêu cầu hủy phiếu hoàn tiền", "Duyệt hủy phiếu hoàn tiền", "Từ chối hủy phiếu hoàn tiền", "Rút lại yêu cầu hủy phiếu hoàn tiền" | Đạt |
| TC-GD-78 | Quản lý mở thông báo chờ duyệt | `quanly01` bấm Xem phiếu ở thông báo yêu cầu hủy phiếu thu, sau đó ở thông báo yêu cầu hủy phiếu hoàn | Mở thẻ Yêu cầu hủy của trang Thanh toán, sau đó của trang Phiếu hoàn tiền; số thông báo chưa đọc giảm từ 4 còn 3 sau lần bấm đầu | Đạt |
| TC-GD-79 | Chủ nhà mở thông báo chờ duyệt | `chunha01` bấm Xem phiếu ở thông báo phiếu điều chỉnh và phiếu thay công tơ | Mở đúng trang Phiếu điều chỉnh và Phiếu thay công tơ | Đạt |
| TC-GD-80 | Người gửi nhận kết quả, không tự nhận thông báo | Quản lý duyệt yêu cầu hủy phiếu thu của TC-GD-78, `ketoan01` bấm Xem phiếu ở thông báo kết quả; `quanly01` lập phiếu thay công tơ | Kế toán mở thẻ Yêu cầu hủy của trang Thanh toán; Quản lý không nhận thông báo chờ duyệt cho phiếu của mình | Đạt |
| TC-GD-81 | Người thuê không nhận thông báo duyệt phiếu | `nguoithue_p101` mở chuông thông báo, bấm Xem hóa đơn | Không có thông báo duyệt phiếu; mở đúng hóa đơn | Đạt |

Kết quả lượt chạy ngày 11/12/2026: **18/18** test case đạt (60 bước kiểm tra trong 4 lượt chạy). Ảnh chụp ở bề rộng 360 px không tràn ngang; bảng điều khiển của trình duyệt không có lỗi ở cả 4 lượt.

### 5.5. Kiểm thử API: hoàn tiền trả thừa, hủy phiếu hoàn tiền, rút lại phiếu và tiền phòng theo chu kỳ

Các chức năng này được kiểm thử ở mức API bằng bộ kịch bản đầu cuối tự động, vì nhiều nhánh của chúng (gửi lặp cùng khóa, hủy thanh toán sau khi đã hoàn, rút lại phiếu của người khác, tác vụ hằng ngày lập hóa đơn chu kỳ) khó tạo lại trên giao diện; giao diện lập phiếu hoàn tiền được kiểm ở mục 5.4.6, giao diện hủy phiếu hoàn tiền và rút lại phiếu ở mục 5.4.7. Máy chủ chạy với CSDL PostgreSQL trong bộ nhớ, nạp đủ migration và tài khoản mẫu; kịch bản gọi API như trình duyệt (cookie phiên, header `Origin`, khóa chống gửi lặp). Lần chạy gần nhất ngày 11/12/2026 đạt 488/488 kịch bản của toàn bộ API (mục 5.7). Phép chia chu kỳ có thêm 8 kiểm thử đơn vị theo ví dụ ở mục 3.7.5. Ba test case TC-HT-16, TC-CK-10, TC-CK-11 chạy trực tiếp trên CSDL thử bằng script (tác vụ hằng ngày dùng ngày giả lập), không nằm trong bộ tự động.

**Bảng quyết định: lập phiếu hoàn tiền**

Bảng 5.13: Bảng quyết định lập phiếu hoàn tiền

| Điều kiện, kết quả | Quy tắc 1 | Quy tắc 2 | Quy tắc 3 | Quy tắc 4 | Quy tắc 5 | Quy tắc 6 |
|---|---|---|---|---|---|---|
| Có khóa chống gửi lặp | S | Đ | Đ | Đ | Đ | Đ |
| Hóa đơn có tiền trả thừa | Không xét | S | Đ | Đ | Đ | Đ |
| Số tiền không vượt số trả thừa | Không xét | Không xét | S | Đ | Đ | Đ |
| Cách hoàn là cấn trừ | Không xét | Không xét | Không xét | Đ | Đ | S |
| Hóa đơn được cấn trừ cùng hợp đồng, còn nợ | Không xét | Không xét | Không xét | S | Đ | Không xét |
| Kết quả | 400 thiếu mã chống gửi lặp | 409 không có tiền trả thừa | 409 vượt số trả thừa | 400 hóa đơn được cấn trừ không hợp lệ | Lập phiếu, tạo thanh toán `CREDIT` ở hóa đơn đích | Lập phiếu trả lại người thuê |
| Test case | TC-HT-04 | TC-HT-13 | TC-HT-05 | TC-HT-07 | TC-HT-09 | TC-HT-11 |

**Kết quả: hoàn tiền trả thừa**

Bảng 5.14: Kết quả kiểm thử API hoàn tiền trả thừa

| Mã | Kịch bản | Dữ liệu vào, thao tác | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| TC-HT-01 | Giảm hóa đơn đã trả đủ bằng tiền cọc | Hóa đơn thanh lý đã trả đủ, có khoản cấn trừ cọc; Kế toán lập phiếu -100.000, Quản lý duyệt | Phiếu được lập và duyệt; hóa đơn trả thừa 100.000, còn nợ 0 | Đạt |
| TC-HT-02 | Giảm vượt tổng phải trả | Phiếu giảm lớn hơn tổng hóa đơn 1.000 | 409 `ADJUSTMENT_EXCEEDS_TOTAL` | Đạt |
| TC-HT-03 | Nộp thêm vào hóa đơn trả thừa | Ghi nhận 1.000 | 409 `INVOICE_ALREADY_PAID` | Đạt |
| TC-HT-04 | Thiếu khóa chống gửi lặp | Lập phiếu hoàn không có header `Idempotency-Key` | 400 `IDEMPOTENCY_KEY_REQUIRED` | Đạt |
| TC-HT-05 | Hoàn vượt số trả thừa | 100.001 | 409 `AMOUNT_EXCEEDS_REFUND_DUE`, kèm số trả thừa 100.000 | Đạt |
| TC-HT-06 | Ngày hoàn sau hôm nay | Ngày hoàn là ngày mai | 400, `refundedOn` có mã `DATE_IN_FUTURE` | Đạt |
| TC-HT-07 | Cấn trừ sang hóa đơn của hợp đồng khác | Cấn trừ 10.000 sang hóa đơn phòng B102 | 400, `targetInvoiceId` không hợp lệ | Đạt |
| TC-HT-08 | Quản lý lập phiếu hoàn | `quanly01` gọi lập phiếu | 403 | Đạt |
| TC-HT-09 | Cấn trừ đúng | Cấn trừ 40.000 sang hóa đơn tháng còn nợ của cùng hợp đồng | Số phiếu `PH-YYYYMM-xxxx`; trả thừa còn 60.000; hóa đơn đích giảm nợ 40.000; có thanh toán `CREDIT`, người nộp là người đứng tên | Đạt |
| TC-HT-10 | Hủy khoản cấn trừ | Gửi yêu cầu hủy thanh toán `CREDIT` | 409 `PAYMENT_NOT_CANCELLABLE` | Đạt |
| TC-HT-11 | Trả lại tiền mặt | Trả lại 60.000 | Người nhận mặc định là người đứng tên; hóa đơn về đã thanh toán, đã hoàn 100.000 | Đạt |
| TC-HT-12 | Gửi lặp cùng khóa | Gửi lại TC-HT-11 với cùng khóa | Trả lại phiếu cũ, không tạo phiếu mới | Đạt |
| TC-HT-13 | Hết tiền trả thừa | Trả lại thêm 1.000 | 409 `NO_REFUND_DUE` | Đạt |
| TC-HT-14 | Người thuê xem hóa đơn | Người thuê mở chi tiết hóa đơn thanh lý | Thấy 2 phiếu hoàn tiền, không thấy người lập phiếu | Đạt |
| TC-HT-15 | Hủy thanh toán của hóa đơn đã hoàn | Hóa đơn B102 trả đủ, giảm 30.000, hoàn 30.000 chuyển khoản, rồi gửi yêu cầu hủy thanh toán | 409 `PAYMENT_HAS_REFUND` | Đạt |
| TC-HT-16 | Duyệt hủy sau khi đã hoàn | Gửi yêu cầu hủy trước; sau đó giảm hóa đơn về 0, hoàn hết, rồi duyệt hủy | 409 `PAYMENT_HAS_REFUND`; thanh toán vẫn chờ hủy | Đạt |
| TC-HT-17 | Doanh thu tháng | Xem doanh thu, lợi nhuận tháng hiện tại | Không tính thanh toán `CREDIT`; trừ 90.000 đã trả lại; lợi nhuận dùng doanh thu sau khi trừ | Đạt |

**Bảng quyết định: hủy phiếu hoàn tiền**

Bảng 5.15: Bảng quyết định gửi và duyệt yêu cầu hủy phiếu hoàn tiền

| Điều kiện, kết quả | Quy tắc 1 | Quy tắc 2 | Quy tắc 3 | Quy tắc 4 | Quy tắc 5 | Quy tắc 6 | Quy tắc 7 |
|---|---|---|---|---|---|---|---|
| Người gửi là Kế toán | S | Đ | Đ | Đ | Đ | Đ | Đ |
| Lý do từ 5 đến 500 ký tự | Không xét | S | Đ | Đ | Đ | Đ | Đ |
| Phiếu chưa hủy | Không xét | Không xét | S | Đ | Đ | Đ | Đ |
| Phiếu chưa có yêu cầu hủy chờ duyệt | Không xét | Không xét | Không xét | S | Đ | Đ | Đ |
| Người duyệt là Quản lý hoặc Chủ nhà, khác người gửi | Không xét | Không xét | Không xét | Không xét | S | Đ | Đ |
| Phiếu là cấn trừ | Không xét | Không xét | Không xét | Không xét | Không xét | S | Đ |
| Kết quả | 403 `FORBIDDEN` | 400, `reason` không hợp lệ | 409 `REFUND_ALREADY_CANCELLED` | 409 `REFUND_CANCELLATION_ALREADY_PENDING` | 403 `FORBIDDEN` hoặc `SELF_APPROVAL_NOT_ALLOWED` | Phiếu `CANCELLED`; hóa đơn tính lại số đã hoàn và số trả thừa | Như quy tắc 6, kèm hủy thanh toán `CREDIT` ở hóa đơn được cấn trừ; hóa đơn đó nợ lại |
| Test case | TC-HH-01 | TC-HH-02 | TC-HH-11 | TC-HH-04 | TC-HH-09 | TC-HH-10 | TC-HH-14 |

Phiếu cấn trừ mà hóa đơn được cấn trừ đã hoàn tiền thì bị chặn cả lúc gửi lẫn lúc duyệt (409 `REFUND_TARGET_HAS_REFUND`); trường hợp này được kiểm bằng unit test.

**Kết quả: hủy phiếu hoàn tiền** (hóa đơn thanh lý trả thừa 100.000, đã lập phiếu cấn trừ 40.000 và phiếu trả lại tiền mặt 60.000 ở bảng 5.14)

Bảng 5.16: Kết quả kiểm thử API hủy phiếu hoàn tiền

| Mã | Kịch bản | Dữ liệu vào, thao tác | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| TC-HH-01 | Chủ nhà gửi yêu cầu hủy | Chủ nhà gửi yêu cầu hủy phiếu trả lại 60.000 | 403 `FORBIDDEN` | Đạt |
| TC-HH-02 | Lý do quá ngắn | Kế toán gửi với lý do "Ab" | 400, `reason` không hợp lệ | Đạt |
| TC-HH-03 | Gửi yêu cầu hợp lệ | Lý do "Lập nhầm, khách chưa nhận tiền" | 201, yêu cầu `PENDING` kèm số phiếu, cách hoàn; phiếu `PENDING_CANCELLATION`, hóa đơn vẫn tính đã hoàn 100.000; Chủ nhà có một thông báo `APPROVAL_REQUESTED` | Đạt |
| TC-HH-04 | Gửi lần hai khi đang chờ | Gửi thêm một yêu cầu cho cùng phiếu | 409 `REFUND_CANCELLATION_ALREADY_PENDING` | Đạt |
| TC-HH-05 | Người khác rút yêu cầu | Tài khoản Kế toán kiêm Quản lý rút yêu cầu của Kế toán | 403 `NOT_REQUESTER` | Đạt |
| TC-HH-06 | Người gửi rút yêu cầu | Kế toán rút | 200 `WITHDRAWN`; phiếu về `VALID`, chi tiết kèm yêu cầu đã rút; không có thông báo kết quả | Đạt |
| TC-HH-07 | Từ chối hủy | Gửi lại; Chủ nhà từ chối không ghi lý do, sau đó ghi "Khách đã ký nhận tiền" | 400, `note` bắt buộc; sau đó 200 `REJECTED` kèm ghi chú | Đạt |
| TC-HH-08 | Duyệt yêu cầu đã xử lý | Chủ nhà duyệt yêu cầu vừa từ chối | 409 `REQUEST_ALREADY_PROCESSED` | Đạt |
| TC-HH-09 | Tự duyệt, sai vai trò | Tài khoản Kế toán kiêm Quản lý gửi rồi tự duyệt; Kế toán duyệt | 403 `SELF_APPROVAL_NOT_ALLOWED`; 403 `FORBIDDEN` | Đạt |
| TC-HH-10 | Duyệt hủy phiếu trả lại | Chủ nhà duyệt kèm ghi chú "Đồng ý hủy" | 200 `APPROVED`; người gửi nhận `APPROVAL_DECIDED` kèm ghi chú; hóa đơn đã hoàn 40.000, trả thừa 60.000, `OVERPAID`; phiếu `CANCELLED` kèm lý do, thời điểm hủy, người duyệt | Đạt |
| TC-HH-11 | Hủy phiếu đã hủy | Gửi yêu cầu hủy phiếu vừa hủy | 409 `REFUND_ALREADY_CANCELLED` | Đạt |
| TC-HH-12 | Báo cáo và danh sách | Xem doanh thu tháng; lọc phiếu `CANCELLED`; lọc yêu cầu `PENDING` | Số đã trả lại người thuê giảm 60.000; có 1 phiếu đã hủy; không còn yêu cầu chờ | Đạt |
| TC-HH-13 | Lập lại phiếu sau khi hủy | Trả lại 60.000 tiền mặt | 201, hóa đơn về `PAID` | Đạt |
| TC-HH-14 | Duyệt hủy phiếu cấn trừ | Gửi yêu cầu hủy phiếu cấn trừ 40.000, Quản lý duyệt | 200 `APPROVED`; thanh toán `CREDIT` chuyển `CANCELLED` với lý do "Hủy cùng phiếu hoàn" kèm số phiếu; hóa đơn được cấn trừ nợ lại 40.000; hóa đơn nguồn đã hoàn 60.000, trả thừa 40.000 | Đạt |
| TC-HH-15 | Nhật ký | Tra nhật ký `REFUND_CANCELLED` của phiếu cấn trừ | Có 1 bản ghi | Đạt |

**Kết quả: rút lại phiếu thay công tơ** (phiếu điện phòng B102 do Quản lý lập, kỳ hiện tại)

Rút lại phiếu điều chỉnh và yêu cầu hủy thanh toán có test case trong file của US-17, US-20 và cùng nằm trong bộ kịch bản này.

Bảng 5.17: Kết quả kiểm thử API rút lại phiếu thay công tơ

| Mã | Kịch bản | Dữ liệu vào, thao tác | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| TC-RL-01 | Người khác rút phiếu | Tài khoản Kế toán kiêm Quản lý gọi rút phiếu của Quản lý | 403 `NOT_REQUESTER` | Đạt |
| TC-RL-02 | Chủ nhà rút phiếu | Chủ nhà gọi rút | 403 `FORBIDDEN` | Đạt |
| TC-RL-03 | Người lập rút phiếu | Quản lý rút | 200 `WITHDRAWN`, người đóng phiếu là người lập | Đạt |
| TC-RL-04 | Sau khi rút | Chủ nhà duyệt phiếu đã rút; xem dòng ghi chỉ số điện B102; lập phiếu điện mới cùng phòng, kỳ | 409 `REQUEST_ALREADY_PROCESSED`; dòng chỉ số không gắn phiếu đã rút; lập được phiếu mới (201) | Đạt |

**Kết quả: tiền phòng theo chu kỳ** (chạy ngày 02/12/2026, hợp đồng phòng B103 từ 20/01/2027, giá 3.000.000 đ)

Bảng 5.18: Kết quả kiểm thử API tiền phòng theo chu kỳ

| Mã | Kịch bản | Dữ liệu vào, thao tác | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| TC-CK-01 | Chu kỳ ngoài khoảng cho phép | Nhập hợp đồng chu kỳ 13 tháng | 400, `rentCycleMonths` có mã `OUT_OF_RANGE` | Đạt |
| TC-CK-02 | Nhập hợp đồng chu kỳ 3 tháng | Hợp đồng B103 từ 20/01/2027 | Lập ngay `TP-20270120-B103`: 20/01 đến 31/03/2027, hạn 20/01/2027, 3 dòng tiền phòng, tháng 1 tính 12/31 ngày, tổng 7.161.000 | Đạt |
| TC-CK-03 | Hợp đồng chu kỳ 1 tháng | Nhập hợp đồng không ghi chu kỳ | Không có hóa đơn tiền phòng riêng | Đạt |
| TC-CK-04 | Tra cứu, nhật ký | Lọc hóa đơn loại `RENT_CYCLE`; tra nhật ký | Có hóa đơn vừa lập; có nhật ký `RENT_CYCLE_INVOICE_ISSUED` | Đạt |
| TC-CK-05 | Sửa chu kỳ khi đã có hóa đơn | Sửa chu kỳ thành 1 tháng | 409 `CONTRACT_HAS_INVOICE` | Đạt |
| TC-CK-06 | Sửa ngày kết thúc vào chu kỳ đã lập | Ngày kết thúc mới 30/03/2027 | 409 `CONTRACT_HAS_INVOICE` | Đạt |
| TC-CK-07 | Hóa đơn tháng của hợp đồng thu theo chu kỳ | Xem trước kỳ 2027-01 khi đã có chỉ số | Phòng sẵn sàng phát hành, không có dòng tiền phòng; vệ sinh tính 12/31 ngày | Đạt |
| TC-CK-08 | Xem trước thanh lý khi hủy trước khi vào ở | Ngày kết thúc là hôm nay | Tiền phòng đã thu trước chưa dùng: 20/01 đến 31/03/2027, 7.161.290 | Đạt |
| TC-CK-09 | Gia hạn đổi chu kỳ | Gia hạn đến 19/01/2029, chu kỳ mới 6 tháng | Lần gia hạn lưu chu kỳ 6; chu kỳ đang áp dụng vẫn là 3 | Đạt |
| TC-CK-10 | Tác vụ hằng ngày trước 5 ngày | Ngày giả lập 27/03/2027, chạy hai lần | Lần 1 lập `TP-20270401-B103` (01/04 đến 30/06/2027, 9.000.000), người lập trống, nhật ký ghi "Hệ thống", có thông báo; lần 2 không lập thêm | Đạt |
| TC-CK-11 | Lập bù và chu kỳ của đoạn gia hạn | Ngày giả lập 15/01/2028 | Lập bù 4 hóa đơn; chu kỳ cuối đoạn cũ 01/01 đến 19/01/2028 (1.839.000); chu kỳ đầu đoạn gia hạn 20/01 đến 30/06/2028 (16.161.000) | Đạt |

### 5.6. Kiểm thử hộp trắng: ghi nhận thanh toán

Hàm `PaymentsService.create` ghi nhận một lần nộp tiền. Đồ thị luồng điều khiển vẽ từ mã nguồn:

![Hình 5.18: Đồ thị luồng điều khiển của hàm ghi nhận thanh toán](images/cfg-thanh-toan.png)

Bảng 5.19: Các nút của đồ thị luồng điều khiển hàm ghi nhận thanh toán

| Nút | Câu lệnh hoặc điều kiện |
|---|---|
| 1 | Nhận dữ liệu khoản nộp đã qua kiểm tra kiểu (số tiền nguyên dương, ngày nộp không sau hôm nay) |
| 2 | Chọn đúng một trong hai: người ở của phòng, hoặc tên người nộp khác? |
| 3 | Báo 400 "Vui lòng nhập khoản nộp hợp lí!" |
| 4 | Khóa chống gửi lặp đã có kết quả với cùng nội dung? |
| 5 | Trả lại kết quả lần đầu, không lưu thêm |
| 6 | Mở giao dịch, khóa hóa đơn: hóa đơn tồn tại? |
| 7 | Báo 404 `RESOURCE_NOT_FOUND` |
| 8 | Số còn nợ bằng 0? |
| 9 | Báo 409 `INVOICE_ALREADY_PAID` |
| 10 | Số tiền lớn hơn số còn nợ? |
| 11 | Báo 409 `AMOUNT_EXCEEDS_BALANCE` kèm số còn nợ hiện tại |
| 12 | Người nộp là người ở? |
| 13 | Người ở thuộc hợp đồng của hóa đơn? |
| 14 | Báo 400 "Người nộp không phải người ở của phòng" |
| 15 | Sinh số biên lai, lưu thanh toán trạng thái `VALID`, ghi nhật ký; trigger tính lại số còn nợ, trạng thái hóa đơn |
| 16 | Trả 201 kèm thanh toán và hóa đơn sau khi ghi |

Đồ thị có 7 nút quyết định (2, 4, 6, 8, 10, 12, 13) nên V(G) = 7 + 1 = 8. Nút 4 còn hai lối ra lỗi của dịch vụ chống gửi lặp (thiếu khóa; cùng khóa nhưng khác nội dung) được kiểm riêng bằng hai ca. Các đường độc lập và ca kiểm thử trong `apis/test/us-18-payments.spec.ts`:

Bảng 5.20: Các đường độc lập và ca kiểm thử hàm ghi nhận thanh toán

| Đường | Các nút | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Kết quả |
|---|---|---|---|---|---|
| 1 | 1, 2, 3 | Chọn cả người ở và tên khác; hoặc chọn "Khác" nhưng để trống tên | 400, không lưu | 2 ca theo AC-18-04 | Đạt |
| 2 | 1, 2, 4, 5 | Bấm lưu hai lần với cùng khóa, cùng nội dung | Lần hai trả lại kết quả lần đầu, chỉ có một khoản | Chống gửi lặp | Đạt |
| 3 | 1, 2, 4, 6, 7 | Mã hóa đơn không tồn tại | 404 | Hóa đơn không tồn tại | Đạt |
| 4 | 1, 2, 4, 6, 8, 9 | Hóa đơn đã trả đủ | 409, không ghi thêm | AC-18-05 | Đạt |
| 5 | 1, 2, 4, 6, 8, 10, 11 | Nộp vượt số còn nợ | 409 kèm số còn nợ | AC-18-06 | Đạt |
| 6 | 1, 2, 4, 6, 8, 10, 12, 13, 14 | Người nộp là người ở của phòng khác | 400, không lưu | Người nộp không ở phòng | Đạt |
| 7 | 1, 2, 4, 6, 8, 10, 12, 13, 15, 16 | Người ở của phòng nộp đủ bằng tiền mặt | 201, sinh biên lai, hóa đơn `PAID`, có nhật ký | AC-18-01 | Đạt |
| 8 | 1, 2, 4, 6, 8, 10, 12, 15, 16 | Người nộp "Khác", chuyển khoản kèm mã giao dịch | 201, lưu tên đã nhập và mã giao dịch | AC-18-03 | Đạt |

### 5.7. Kết quả kiểm thử tự động

Chạy ngày 20/12/2026 trên máy của nhóm, sau khi tái cấu trúc mã nguồn (mục 4.6); CSDL thử chạy trong bộ nhớ, không dùng CSDL dùng chung. Các bước này cũng chạy tự động bằng CI GitHub Actions (`.github/workflows/ci.yml`) cho mọi pull request và mỗi lần đưa mã lên `dev`, `main`: phía máy chủ chạy kiểm tra kiểu, quy ước mã, unit test, build và kịch bản API đầu cuối; phía giao diện chạy kiểm tra kiểu, quy ước mã, build và khởi động thử bản build.

**Unit test** (`pnpm test` trong `apis/`): 67 bộ, **680/680** ca đạt.

Bảng 5.21: Kết quả unit test theo nhóm chức năng

| Nhóm chức năng | Số bộ | Số ca | Kết quả |
|---|---|---|---|
| Xác thực, phiên, tài khoản (US-01 đến US-05) | 8 | 119 | Đạt |
| Phòng, người ở, hợp đồng (US-06 đến US-12) | 10 | 110 | Đạt |
| Bảng giá, chỉ số, thay công tơ, hóa đơn, tiền phòng theo chu kỳ (US-13 đến US-17, US-21) | 13 | 133 | Đạt |
| Thanh toán, hoàn tiền, công nợ, báo cáo, khoản chi, tìm kiếm, xuất Excel (US-18 đến US-20, US-22 đến US-28) | 13 | 166 | Đạt |
| Cổng người thuê, yêu cầu, thông báo, nhật ký, email (US-29 đến US-34) | 11 | 98 | Đạt |
| Phần dùng chung: kiểm tra dữ liệu vào, mật khẩu, ngày giờ, biến môi trường, lỗi CSDL, đọc phần thân yêu cầu, tạo Quản trị đầu tiên, trạng thái tài khoản, luật duyệt phiếu | 12 | 54 | Đạt |
| **Tổng** | **67** | **680** | **Đạt** |

**Kịch bản API đầu cuối** (`pnpm test:e2e`, API chạy với CSDL mới): `api.e2e.mjs` đạt 178/178 kịch bản (tài khoản, phòng, hợp đồng, người ở, bảng giá, lịch thu), `billing.e2e.mjs` đạt 310/310 kịch bản (chỉ số, thay công tơ, hóa đơn, thanh toán, điều chỉnh, hoàn tiền, hủy phiếu hoàn tiền, rút lại phiếu, thông báo duyệt phiếu, báo cáo, cổng người thuê, yêu cầu, thanh lý, tiền phòng theo chu kỳ). Tổng **488/488**. Ở lượt chạy ngày 10/12/2026, một kịch bản lúc đầu báo lỗi vì vẫn mong hạn của hóa đơn chu kỳ bằng ngày bắt đầu, trong khi quy tắc đã đổi thành ngày bắt đầu cộng số ngày đến hạn mặc định; kịch bản được sửa theo quy tắc mới.

**Kiểm tra mã**: `tsc --noEmit`, kiểm tra quy ước mã (`pnpm lint`: oxlint ở `apis/`, ESLint ở `client/`) và build đều không có lỗi ở cả `apis/` và `client/`.


### 5.8. Rà soát bảo mật

Mã nguồn được rà theo danh mục OWASP Top 10:2025, đi từ các điểm nhận dữ liệu từ bên ngoài (đường dẫn API, cookie, header, file xuất) tới nơi dữ liệu được dùng. Không phát hiện lỗ hổng khai thác được. Các biện pháp đã kiểm:

Bảng 5.22: Rà soát bảo mật theo OWASP Top 10:2025

| Nhóm rủi ro | Biện pháp trong hệ thống | Cách kiểm |
|---|---|---|
| Phân quyền, truy cập bản ghi của người khác | Kiểm vai trò ở mọi route; người thuê chỉ truy cập dữ liệu theo hợp đồng lấy từ phiên; tự duyệt phiếu bị chặn; chỉ người gửi rút lại được phiếu của mình | Unit test 401, 403, 404 cho từng nhóm API; TC-01-10, TC-19-04, TC-29 |
| Xác thực, phiên | Mật khẩu băm bcrypt 12 vòng; cookie `HttpOnly`, `SameSite=Lax`, `Secure` khi chạy HTTPS; làm mới phiên có phát hiện dùng lại; tạm chặn sau 5 lần sai | Unit test US-01, US-02, US-05 |
| Giả mạo yêu cầu, CORS | Kiểm header `Origin` với yêu cầu thay đổi dữ liệu; CORS theo danh sách địa chỉ | Kịch bản API đầu cuối gửi `Origin` |
| Chèn mã | Chỉ dùng câu SQL có tham số; dữ liệu vào kiểm bằng DTO, từ chối trường thừa | Unit test kiểm tra dữ liệu vào |
| Cấu hình | Mọi bảng bật RLS và thu hồi quyền của API tự động Supabase; header bảo mật (CSP, chặn nhúng iframe); khóa ký phiên tối thiểu 32 ký tự | Unit test biến môi trường; đọc migration |
| Dữ liệu cá nhân | Lọc trường theo vai trò; ghi nhật ký khi xem, xuất CCCD; ẩn dữ liệu sau 1 năm | TC-08, TC-12, TC-33 |
| Thư viện | Kiểm cảnh báo bảo mật của các gói đang dùng (`pnpm audit`) | Mục dưới |

Ba điểm được xử lý sau lượt rà:

- Máy chủ không nhận phần thân yêu cầu đã nén, tránh lỗi của thư viện đọc phần thân có thể làm dừng tiến trình; có unit test cho trường hợp gửi dữ liệu nén.
- Nâng Next.js lên bản đã vá cảnh báo bảo mật đã công bố.
- Tắt chức năng đăng ký của Supabase Auth vì hệ thống tự xác thực, không dùng Supabase Auth.

## Chương 6. Đánh giá

### 6.1. Kết quả đạt được

Bảng 6.1: Kết quả đạt được

| Hạng mục | Kết quả |
|---|---|
| Nghiệp vụ | Bối cảnh, 8 vấn đề, 5 mục tiêu, phạm vi, 39 quy tắc nghiệp vụ |
| Yêu cầu | 37 user story có mức ưu tiên và story point; 50 yêu cầu chức năng; 39 yêu cầu phi chức năng; 150 tiêu chí chấp nhận của 16 story trong báo cáo và 307 tiêu chí chi tiết trong đặc tả từng story |
| Mô hình hóa | 23 use case, 7 biểu đồ use case, 9 đặc tả chi tiết, 5 biểu đồ hoạt động, 7 biểu đồ trạng thái |
| Thiết kế | Kiến trúc ba tầng, 13 module thiết kế (Hình 3.2), 4 mô hình lớp phân tích, 1 biểu đồ lớp thiết kế chi tiết, 5 biểu đồ trình tự, sơ đồ triển khai |
| Dữ liệu | 20 thực thể, 31 bảng, 22 ràng buộc duy nhất, 21 ràng buộc miền giá trị, 17 quy tắc liên bảng |
| API | 109 endpoint, 69 mã lỗi, quy ước chung về phiên, phân quyền, chống gửi lặp, giao dịch |
| Giao diện | Bố cục trái, đầu, thân và quy ước chung; bảng đặc tả cho 10 màn hình (mục 3.11) |
| Cài đặt | 29 màn hình chạy trên API thật, phân quyền theo 5 vai trò; tác vụ định kỳ và gửi thư thông báo (chương 4) |
| Tái cấu trúc | Xử lý 6 nhóm dấu hiệu mã xấu: gom luật duyệt phiếu, tách lớp gửi email và lớp xuất báo cáo, gom tham số dòng hóa đơn, tách hàm dài, dùng chung phân trang và bảng yêu cầu hủy; 4 biểu đồ lớp trước và sau; kiểm thử lại toàn bộ (mục 4.6) |
| Triển khai | Giao diện trên Vercel, API trên Railway, CSDL trên Supabase, gửi thư qua Resend (mục 3.10); CI GitHub Actions chạy kiểm thử cho mỗi pull request |
| Kiểm thử | 307 tiêu chí chấp nhận và 510 test case hộp đen cho 34 story; kiểm thử hộp trắng cho đăng nhập và ghi nhận thanh toán; 680 unit test và 488 kịch bản API đầu cuối đạt toàn bộ; 35 test case giao diện, 17 test case giao diện bổ sung, 28 test case giao diện cho bốn chức năng làm thêm và 18 test case giao diện cho rút lại phiếu, hủy phiếu hoàn tiền, thông báo duyệt phiếu đạt (chương 5) |

### 6.2. Tính khả thi

Bảng 6.2: Đánh giá tính khả thi

| Khía cạnh | Đánh giá | Lý do |
|---|---|---|
| Nghiệp vụ | Khả thi | Các điểm quan trọng đã quyết định; điểm còn mở có giá trị mặc định |
| Kỹ thuật | Khả thi | Chủ yếu là thêm, sửa, tra cứu, giao dịch và phân quyền; không có thuật toán khó; tải nhỏ |
| Tích hợp | Khả thi | Phiên bản tối thiểu không tích hợp nghiệp vụ với hệ thống bên ngoài |
| Bảo mật | Cần chú ý | Ứng dụng mở ra internet, có người thuê đăng nhập; nhóm chưa có kinh nghiệm bảo mật web |
| Năng lực, thời gian | Rủi ro cao nhất | 62 story point mức Must; phần lớn thành viên mới học lập trình |
| Chi phí | Khả thi | Dùng gói miễn phí; cần tự sao lưu và giữ dự án Supabase hoạt động vì gói miễn phí không sao lưu tự động và tạm dừng dự án ít hoạt động |

### 6.3. Rủi ro chính

Rủi ro được đánh giá theo xác suất và tác động (thấp 1, vừa 2, cao 3); điểm bằng tích hai giá trị. Có 19 rủi ro: 9 mức cao, 9 mức trung bình, 1 mức thấp. Các rủi ro cần xử lý sớm nhất:

Bảng 6.3: Rủi ro chính và hướng giảm thiểu

| Rủi ro | Điểm | Hướng giảm thiểu |
|---|---|---|
| Phạm vi vượt năng lực của nhóm | 9 | Chỉ cam kết mức Must; có thứ tự cắt giảm; đo tốc độ thực tế để điều chỉnh |
| Người thuê đổi tham số để xem dữ liệu phòng khác | 6 | Kiểm tra quyền theo hợp đồng ở máy chủ cho mọi yêu cầu; test case riêng |
| Tính sai hóa đơn | 6 | Bước xem trước; ví dụ tính tay làm chuẩn; kiểm thử tự động cho quy tắc tính |
| Thanh toán trùng hoặc vượt số nợ | 6 | Giao dịch, khóa theo hóa đơn, khóa chống gửi lặp |
| Lộ dữ liệu cá nhân | 6 | Lọc trường theo vai trò; nhật ký xem, xuất; chỉ dùng dữ liệu giả khi demo |
| Chiếm tài khoản | 6 | Chính sách mật khẩu; giới hạn đăng nhập sai; hết phiên; thu hồi phiên |
| Bí mật cấu hình bị đưa lên kho mã | 6 | Biến môi trường; rà soát trong pull request; đổi bí mật ngay nếu lộ |
| Thành viên học công nghệ chậm | 6 | Ghép cặp với người đã biết lập trình; bài luyện tập; chia việc theo module |
| Mất dữ liệu | 3 | Sao lưu bằng `pg_dump` ra ngoài Supabase trước các mốc quan trọng (chưa tự động hóa); chạy thử khôi phục |

### 6.4. Hạn chế và hướng phát triển

**Hạn chế của phiên bản hiện tại**

- CI chạy cho mọi pull request nhưng chưa là điều kiện bắt buộc trước khi gộp; nhánh `dev`, `main` đã bắt buộc gộp qua pull request.
- Chưa có sao lưu tự động ra ngoài Supabase, trong khi gói miễn phí của Supabase không tự sao lưu.
- Chuyển khoản do Kế toán xác nhận thủ công, chưa đối soát tự động với ngân hàng.
- Một số điểm nghiệp vụ dùng giá trị mặc định (mục 2.13).

**Hướng phát triển**

- Bắt buộc CI xanh trước khi gộp; tác vụ sao lưu `pg_dump` hằng ngày ra ngoài Supabase và chạy thử khôi phục.
- Ở phiên bản sau: thanh toán trực tuyến, phí phạt trễ hạn, thông báo qua SMS, Zalo, quản lý nhiều tòa. Kiến trúc chia module và quy ước API có phiên bản (`/api/v1`) cho phép bổ sung các tính năng này mà không phải thay đổi lớn.

## Tài liệu tham khảo

1. R. Pressman, *Software Engineering: A Practitioner's Approach*, 8th ed., McGraw-Hill, 2016.
2. I. Sommerville, *Software Engineering*, 10th ed., Addison-Wesley, 2017.
3. Supabase, *Pricing*, https://supabase.com/pricing.
4. Supabase, *Free project pausing*, https://supabase.com/docs/guides/platform/free-project-pausing.
5. Vercel, *Next.js Documentation*, https://nextjs.org/docs.
6. NestJS, *NestJS Documentation*, https://docs.nestjs.com.

## Phụ lục A. Hướng dẫn cài đặt và chạy

Cần Node.js, pnpm, Docker và Supabase CLI (chạy bằng `npx supabase`). Các lệnh chạy trong thư mục `next_nest`.

Bảng A.1: Các việc cài đặt và chạy

| Việc | Cách làm |
|---|---|
| Chạy toàn bộ bằng Docker | `npx supabase start` để dựng CSDL và chạy migration; chép `.env.example` thành `.env`, điền `JWT_SECRET`; `docker compose up --build`. Giao diện ở `http://localhost:3000`, API ở `http://localhost:3001/api/v1` |
| Chạy khi phát triển | Trong `apis/`: `pnpm install`, khai báo biến môi trường theo `.env.example`, `pnpm dev`. Trong `client/`: `pnpm install`, đặt `NEXT_PUBLIC_API_URL`, `pnpm dev` |
| Tạo tài khoản Quản trị đầu tiên | Trong `apis/` sau khi build: `node dist/cli/create-admin.js --username <tên> --full-name "<họ tên>"` |
| Nạp dữ liệu mẫu | `node apis/scripts/seed-demo.mjs <địa chỉ API>` trên CSDL thử |
| Kiểm thử máy chủ | Trong `apis/`: `pnpm test` (unit test), `pnpm lint`; `pnpm test:e2e` khi API chạy ở cổng 3101 với CSDL mới |
| Kiểm tra giao diện | Trong `client/`: `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm build` |
| Triển khai | Giao diện: Vercel, thư mục gốc `next_nest/client`, biến `NEXT_PUBLIC_API_URL`. API: Railway, thư mục gốc `next_nest/apis` (dùng `Dockerfile`), biến `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS`, `TRUST_PROXY=1`. CSDL: Supabase, chạy migration trong `supabase/migrations` |

## Phụ lục B. Hướng dẫn sử dụng

Phụ lục này hướng dẫn các thao tác thường dùng của từng vai trò. Tên mục menu và tên nút ghi đúng như trên giao diện; ảnh các màn hình ở chương 4. Một tài khoản có thể có nhiều vai trò, khi đó menu hiện đủ các mục của các vai trò đó.

### B.1. Bắt đầu sử dụng

1. Mở địa chỉ của ứng dụng, nhập tên đăng nhập và mật khẩu, bấm **Đăng nhập**. Sai 5 lần liên tiếp trong 15 phút thì tên đăng nhập đó bị tạm chặn 15 phút trên máy đang dùng; máy khác vẫn đăng nhập được.
2. Lần đầu đăng nhập bằng mật khẩu tạm, ứng dụng chuyển sang trang **Đổi mật khẩu**; đổi xong mới vào được trang chính của vai trò.
3. Menu bên trái chỉ hiện các mục mà vai trò được dùng, chia theo nhóm: Tài khoản & Hệ thống, Người thuê, Quản lý vận hành, Hóa đơn & Thu phí, Báo cáo & Thống kê. Các trang cùng việc gom dưới một mục cha, bấm mục cha để mở hoặc đóng danh sách mục con. Mở một trang không thuộc quyền thì ứng dụng báo không có quyền và có nút **Về trang chính**.
4. Chuông ở đầu trang hiện số thông báo chưa đọc. Người thuê bấm vào thông báo để mở hóa đơn hoặc yêu cầu liên quan. Nhân viên được báo khi có phiếu chờ mình duyệt và khi phiếu mình gửi đã được duyệt hoặc bị từ chối; bấm **Xem phiếu** để mở trang xử lý phiếu. Bấm **Đánh dấu tất cả đã đọc** khi đã xem hết.
5. Bấm họ tên ở cuối menu để mở menu tài khoản gồm **Thông tin tài khoản**, **Đổi mật khẩu** và **Đăng xuất**. **Thông tin tài khoản**: xem vai trò, tình trạng; tự sửa số điện thoại, email rồi bấm **Lưu thay đổi**. **Đổi mật khẩu**: nhập mật khẩu hiện tại và mật khẩu mới.
6. Bấm **Đăng xuất** trong menu tài khoản khi dùng xong, nhất là trên máy dùng chung.

Quy ước nhập liệu chung: ngày nhập theo dạng dd/mm/yyyy, gõ cả dấu gạch chéo; số tiền nhập số nguyên, dòng nhỏ dưới ô hiện số có dấu chấm ngăn cách; ô có dấu * là bắt buộc. Ô nhập sai được báo ngay dưới ô, kèm cách sửa.

### B.2. Quản trị hệ thống

1. Tạo tài khoản nhân viên: mở **Quản lý tài khoản**, bấm **Tạo tài khoản**, nhập họ tên, tên đăng nhập, chọn vai trò. Mật khẩu tạm chỉ hiện một lần trong hộp riêng; bấm sao chép rồi gửi cho nhân viên qua kênh riêng.
2. Sửa thông tin, gán vai trò, khóa, mở khóa, đặt lại mật khẩu: mở menu "…" ở dòng tài khoản. Khi khóa có thể ghi lý do (không bắt buộc); tài khoản bị khóa bị đăng xuất khỏi mọi phiên ngay. Không khóa và không đặt lại mật khẩu được cho chính mình.

### B.3. Chủ nhà

1. Bảng giá: mở **Bảng giá khoản thu**, bấm **Thêm khoản thu**, nhập tên, cách tính, đơn vị, đơn giá và ngày hiệu lực. Đổi giá từ một ngày: bấm **Thêm giá** ở dòng khoản thu, nhập đơn giá mới và ngày hiệu lực; các kỳ trước ngày đó vẫn dùng giá cũ. **Lịch sử giá** cho xem các mức giá đã dùng.
2. Thôi thu một khoản: menu "…" ở dòng khoản thu, chọn **Ngừng áp dụng**. Khoản đã ngừng không còn vào hóa đơn của kỳ mới.
3. Duyệt phiếu do người khác lập (từ chối thì phải ghi lý do): phiếu tăng, giảm số tiền hóa đơn ở **Phiếu điều chỉnh**; phiếu thay công tơ ở **Phiếu thay công tơ** (lọc **Chờ duyệt**, bấm **Duyệt** hoặc **Từ chối**; duyệt thì chỉ số đã ghi của kỳ cho công tơ đó bị xóa để Quản lý ghi lại); yêu cầu hủy khoản thanh toán ghi sai ở thẻ **Yêu cầu hủy** của trang **Thanh toán** hoặc ngay trong hộp chi tiết thanh toán; yêu cầu hủy phiếu hoàn tiền ở thẻ **Yêu cầu hủy** của trang **Phiếu hoàn tiền** (duyệt hủy phiếu cấn trừ thì khoản cấn trừ ở hóa đơn được cấn trừ hủy theo).
4. Khoản chi: mở **Khoản chi**, bấm **Thêm loại chi** để tạo danh mục chi cho Kế toán dùng.
5. Báo cáo: **Công nợ theo phòng**, **Báo cáo lấp đầy**, **Doanh thu theo tháng**, **Thu, chi và lợi nhuận**. Chọn khoảng tháng (tối đa 12 tháng) hoặc số ngày, bấm **Xuất Excel** để tải file theo đúng bộ lọc đang xem.
6. **Nhật ký hoạt động**: lọc theo khoảng ngày, thao tác, loại đối tượng; mở một dòng để xem dữ liệu trước và sau thao tác.

### B.4. Quản lý

1. Phòng: mở **Căn hộ & Phòng trọ**, bấm **Thêm phòng**. Phòng cần sửa chữa thì mở hộp sửa phòng và bật **Trạng thái bảo trì**; phòng bảo trì không chọn được khi lập hợp đồng.
2. Lập hợp đồng cho phòng trống: mở **Hợp đồng thuê**, bấm **Lập hợp đồng**, chọn phòng. Nhập thông tin trên hợp đồng giấy (ngày ký, thời hạn, tiền cọc, chu kỳ thu tiền phòng), chỉ số điện nước bàn giao, người đứng tên, tên đăng nhập cho người thuê và các dịch vụ đăng ký, rồi bấm **Lưu hợp đồng**. Mật khẩu tạm của người thuê chỉ hiện một lần.
3. Trên trang chi tiết hợp đồng: **Gia hạn**; **Kết thúc hợp đồng** (nhập ngày kết thúc thực tế, chỉ số điện nước cuối, các khoản phát sinh, chọn có cấn trừ tiền cọc hay không, bấm **Xem trước thanh lý** để xem số tiền trước khi xác nhận); **Cập nhật dịch vụ** từ một kỳ chưa phát hành hóa đơn; **Đặt lại mật khẩu người thuê**.
4. Người ở: mở **Người ở**, chọn phòng, bấm **Thêm người ở** hoặc **Ghi nhận người rời đi**; **Xuất Excel** để tải danh sách.
5. Ghi chỉ số hằng tháng: mở **Dịch vụ & Điện nước**, chọn kỳ và phòng, nhập chỉ số mới của điện, nước, bấm **Lưu chỉ số điện nước** rồi xác nhận.
6. Công tơ hỏng được thay hoặc quay vòng về 0: ở màn ghi chỉ số, bấm **Thay công tơ** trên dòng điện hoặc nước, nhập ngày thay, chỉ số cuối của công tơ cũ, chỉ số đầu của công tơ mới, lý do, bấm **Gửi phiếu**. Khi Chủ nhà duyệt, ghi chỉ số của kỳ theo công tơ mới. Phiếu lập nhầm mà còn chờ duyệt thì bấm **Rút lại** ở dòng phiếu trong **Phiếu thay công tơ**, sau đó lập phiếu mới nếu cần.
7. Khoản phát sinh của phòng trong kỳ (sửa chữa, phí khác): mở **Khoản phát sinh**, chọn kỳ và phòng, thêm khoản trước khi phát hành hóa đơn.
8. Phát hành hóa đơn tháng: mở **Kỳ thu & Lập hóa đơn**, bấm **Xem trước & Phát hành** ở dòng kỳ. Kiểm tra số liệu từng phòng, chọn các phòng đủ dữ liệu, bấm **Phát hành hóa đơn**. Phòng thiếu chỉ số, thiếu đơn giá hoặc có phiếu thay công tơ chờ duyệt bị bỏ qua kèm lý do; bổ sung xong thì phát hành tiếp các phòng đó.
9. Yêu cầu của người thuê: mở **Yêu cầu cần xử lý**, lọc theo loại, trạng thái, phòng, bấm **Chi tiết**. Yêu cầu thay đổi người ở: đối chiếu với danh sách người ở hiện tại rồi **Duyệt** hoặc **Từ chối**. Yêu cầu sửa chữa, phản ánh: bấm **Tiếp nhận xử lý** khi bắt đầu, **Hoàn thành** khi xong, hoặc **Từ chối** kèm lý do; phản hồi ghi trong hộp hiện cho người thuê xem.
10. Duyệt phiếu điều chỉnh, yêu cầu hủy thanh toán và yêu cầu hủy phiếu hoàn tiền như Chủ nhà (mục B.3), trừ phiếu do chính mình lập.

### B.5. Kế toán

1. Lịch thu: mở **Kỳ thu & Lập hóa đơn**, bấm **Lịch thu mặc định** để đặt ngày thu hằng tháng và số ngày đến hạn thanh toán của tòa; bấm **Lên lịch kỳ thu**, chọn tháng thu (ngày thu và hạn thanh toán để trống thì lấy theo lịch mặc định). Kỳ chưa có hóa đơn nào thì sửa, xóa được.
2. Ghi nhận tiền thu: mở **Thanh toán**, bấm **Ghi nhận thanh toán**, chọn hóa đơn, nhập số tiền (không vượt số còn nợ), hình thức, người nộp, ngày nộp rồi lưu. Biên lai hiện ngay sau khi lưu; bấm **In biên lai** để in.
3. Khoản ghi sai: mở khoản thanh toán, bấm **Gửi yêu cầu hủy** kèm lý do; khoản chỉ bị hủy khi Quản lý hoặc Chủ nhà duyệt. Gửi nhầm thì khi yêu cầu còn chờ duyệt, bấm **Rút lại yêu cầu** trong hộp chi tiết thanh toán hoặc **Rút lại** ở thẻ **Yêu cầu hủy**.
4. Điều chỉnh hóa đơn đã phát hành: mở chi tiết hóa đơn, bấm **Lập phiếu điều chỉnh**, chọn tăng hoặc giảm, nhập số tiền và lý do. Phiếu có hiệu lực khi được duyệt; phiếu lập nhầm mà còn chờ duyệt thì bấm **Rút lại** ở dòng phiếu trong **Phiếu điều chỉnh**.
5. Hoàn tiền trả thừa: ở **Hóa đơn**, lọc trạng thái **Trả thừa**, mở chi tiết, bấm **Lập phiếu hoàn tiền**. Chọn trả lại bằng tiền mặt, chuyển khoản (ghi mã giao dịch) hoặc cấn trừ sang hóa đơn còn nợ của cùng hợp đồng; nhập số tiền (nút **Điền tối đa** điền sẵn số lớn nhất được phép) và ngày hoàn, bấm **Lập phiếu**. Danh sách phiếu ở **Phiếu hoàn tiền**; bấm số phiếu để xem và **In phiếu**. Phiếu lập sai: mở phiếu, bấm **Gửi yêu cầu hủy** kèm lý do; phiếu chỉ bị hủy khi Quản lý hoặc Chủ nhà duyệt, khi đó hóa đơn trở lại trả thừa để lập phiếu đúng. Gửi nhầm thì bấm **Rút lại yêu cầu** khi yêu cầu còn chờ duyệt.
6. Công nợ: mở **Công nợ theo phòng**, bật **Chỉ hiện phòng có hóa đơn quá hạn** để nhắc nợ, **Xuất Excel** khi cần gửi đi.
7. Khoản chi: mở **Khoản chi**, bấm **Ghi nhận khoản chi**, chọn loại chi, nhập số tiền, ngày chi và mô tả nếu cần.

### B.6. Người thuê

1. **Hóa đơn của tôi**: xem các hóa đơn của phòng; mở một hóa đơn để xem từng khoản, lịch sử thanh toán, biên lai; bấm **In phiếu báo tiền** để in hóa đơn.
2. **Yêu cầu của tôi**: chọn **Loại yêu cầu** (sửa chữa, phản ánh hoặc thay đổi người ở), nhập tiêu đề, mô tả, bấm **Gửi yêu cầu**. Trạng thái và phản hồi của Quản lý hiện ở phần **Lịch sử yêu cầu**; khi yêu cầu sửa chữa hoàn thành hoặc bị từ chối, chuông có thông báo.
3. **Hợp đồng thuê** và **Người ở**: xem hợp đồng của mình và họ tên người cùng phòng.
4. Khi hợp đồng kết thúc, tài khoản chỉ còn quyền xem trong 30 ngày (không gửi yêu cầu được), sau đó bị khóa.
