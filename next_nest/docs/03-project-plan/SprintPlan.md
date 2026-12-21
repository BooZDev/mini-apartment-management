# Kế hoạch sprint: Phần mềm quản lý chung cư mini cho thuê

> Phiên bản **v0.8, 21/12/2026**: ghi nhận đã khóa push thẳng vào dev, main. Bản v0.7, 14/12/2026: thêm CI GitHub Actions; cập nhật đối chiếu điều kiện hoàn thành bản đầu (mục 6.5). Bản v0.5, 11/12/2026: cập nhật kết quả Sprint 3 đến ngày chốt mã (mục 6.5) và các quyết định Q-61…Q-63. Bản v0.4, 01/12/2026: đóng Sprint 2 theo kết quả thật; lập kế hoạch Sprint 3 để **hoàn thành bản đầu trước 14/12/2026**: cam kết 31 story Must, Should; 3 story Could làm nếu còn thời gian (US-35 đến US-37 để phiên bản sau). Trình bày ngày 15/12; tuần 14/12 đến 20/12 chỉ để dự phòng, trình bày và nộp.
> File Excel `AgileProjectPlan.xlsx` đã cập nhật cùng nội dung: trạng thái Sprint 2, 4 story làm thêm, 34 việc của Sprint 3, biểu đồ Gantt đến 13/12.

## 1. Thông tin đầu vào

| Thông tin | Giá trị |
|---|---|
| Thời gian dự án | 26/10/2026 đến 13/12/2026; hạn nộp 20/12/2026 |
| Số thành viên | 8 (mục 3) |
| Lịch sprint | Sprint 1 Thiết kế (28/10 đến 10/11); Sprint 2 Lập trình vòng 1 (11/11 đến 29/11); Sprint 3 Lập trình vòng 2 (30/11 đến 13/12) |
| Nền tảng | Web: Next.js 16, NestJS 12, PostgreSQL trên **Supabase** (TypeScript) |
| Phạm vi bản đầu | Cam kết 31 story Must, Should; 3 story Could còn lại (US-21, US-28, US-34) làm nếu còn thời gian; 3 story Won't để phiên bản sau (`01-requirement-context/PrioritizedBacklog.md`) |
| Tài liệu thiết kế | `report/api/` (API), `report/db/db.md` (CSDL), `report/us/` (user story, test case) |

**Trần Tuấn Anh** là Project manager kiêm Scrum Master. Sprint 1 dùng mã TV1…TV8 vì chưa đủ họ tên (mục 3.2).

---

## 2. Lịch tổng quan

| Sprint | Ngày | Phụ trách | Mục tiêu | Trạng thái |
|---|---|---|---|---|
| **Sprint 1** Thiết kế | 28/10 đến 10/11 | Trần Tuấn Anh | AC chi tiết, thiết kế giao diện, CSDL, API, test case hộp đen | Xong 5/6 việc đúng hạn; thiết kế giao diện xong ở tuần đầu Sprint 2 |
| **Sprint 2** Lập trình vòng 1 | 11/11 đến 29/11 | Trần Tuấn Anh | Tài khoản, phòng, người ở, hợp đồng, bảng giá | Xong 7/7 story cam kết, thêm 5 story |
| **Sprint 3** Lập trình vòng 2 | 30/11 đến 13/12 | Trần Tuấn Anh | Cam kết 19 story (77 SP): đợt 1 làm 6 story Must và US-16, đợt 2 làm 12 story Should còn lại; 3 story Could nếu kịp; CI, bản triển khai; tài liệu, slide, video | Đã cài đặt 19 story cam kết và 3 story Could; đủ tài liệu, slide, video demo; CI GitHub Actions chạy xanh (mục 6.5) |
| Dự phòng | 14/12 đến 20/12 | Cả nhóm | Trình bày ngày 15/12; sửa lỗi phát sinh; nộp | |

```mermaid
gantt
    title Kế hoạch chung cư mini ASHES (26/10 đến 20/12/2026)
    dateFormat YYYY-MM-DD
    axisFormat %d/%m
    section Thiết kế
    Sprint 1, Thiết kế                 :done, s1, 2026-10-28, 14d
    section Lập trình
    Sprint 2, Lập trình vòng 1         :done, s2, 2026-11-11, 19d
    Sprint 3, Lập trình vòng 2         :done, s3, 2026-11-30, 14d
    Đợt 1, 6 story Must                :done, w1, 2026-12-01, 5d
    Đợt 2, 12 story Should             :done, w2, 2026-12-06, 5d
    Mốc demo Must                      :milestone, 2026-12-05, 0d
    Mốc kiểm tra đợt 2                 :milestone, 2026-12-08, 0d
    Chốt mã                            :milestone, 2026-12-11, 0d
    Hoàn thành dự án                   :milestone, 2026-12-13, 0d
    section Dự phòng
    Dự phòng, trình bày, nộp           :active, s4, 2026-12-14, 7d
    Trình bày                          :milestone, 2026-12-15, 0d
    Hạn nộp                            :milestone, 2026-12-20, 0d
```

**Lịch trình bày**: ngày 15/12/2026, demo trên bản triển khai mới nhất kèm tài liệu thiết kế.

---

## 3. Thành viên và vai trò

### 3.1. Vai trò thực tế (từ Sprint 2)

| Thành viên | Vai trò | Sprint 2 |
|---|---|---|
| Trần Tuấn Anh | Project manager, Scrum master, Backend dev, Frontend dev | API, CSDL, khung giao diện; US-01, làm thêm US-03, 05, 30; gộp nhánh |
| Đoàn Minh Hùng | Frontend dev, Tester | US-02 |
| Nguyễn Tuấn Dũng | Frontend dev | US-13 |
| Ngô Đình Ninh | Frontend dev | US-06 |
| Ngô Minh Quang | Frontend dev | US-08, làm thêm US-11, 12 |
| Dương Tuấn Phong | | |
| Dương Đình Thanh | Frontend dev | US-04 |
| Phí Vũ Trung Kiên | Frontend dev, Tester | US-07 |

Sprint 2 đổi từ ghép cặp sang **mỗi story một người phụ trách**, mỗi story một nhánh; Trần Tuấn Anh làm API trước nên các bạn chỉ làm giao diện. **Phân công Sprint 3 do nhóm họp chốt ở buổi Planning**, rồi ghi tên người phụ trách vào bảng Scrum và cột RESPONSIBLE của file Excel.

### 3.2. Vai trò dự kiến ở Sprint 1

| Mã | Vai trò | Sprint 1 (thiết kế) |
|---|---|---|
| TV1 | Product Owner / BA | AC, thiết kế giao diện |
| TV2 | Scrum Master / PM | Điều phối |
| TV3, TV4 | Thiết kế UI/UX | Hỗ trợ thiết kế giao diện |
| TV5, TV6 | Kiến trúc, hướng dẫn kỹ thuật | Thiết kế CSDL |
| TV7, TV8 | Kiểm thử, tài liệu | AC, test case, thiết kế giao diện |

---

## 4. Sprint 1: Thiết kế (28/10 đến 10/11)

### 4.1. Kết quả các việc

| # | Việc | Phụ trách | Ngày | Trạng thái trên Excel | Kết quả thực tế | Khi đóng sprint |
|---|---|---|---|---|---|---|
| 1.1 | Viết AC chi tiết cho 10 story Must đang ở dạng rút gọn | TV1 (PO), TV7 | 28/10 đến 03/11 | Complete | Xong 8/10: US-01, 02, 06, 07, 08, 13, 14, 29 (`report/us/detailed/`); còn US-04, US-23 | Complete; US-04, US-23 chuyển sang Sprint 2 |
| 1.2 | Thiết kế giao diện UI/UX | TV1, TV8 | 30/10 đến 05/11 | Complete | Đưa lên repo ngày 17/11 (20 màn M01 đến M19) | Làm xong ở tuần đầu Sprint 2 |
| 1.3 | Thiết kế CSDL: ERD, đặc tả bảng, ràng buộc toàn vẹn | TV5, TV6 | 31/10 đến 06/11 | Complete | `report/db/db.md`: ERD, 26 bảng, ràng buộc toàn vẹn | Complete |
| 1.4 | Thiết kế API theo nhóm IF-01…IF-13 và ma trận quyền | Backend | 04/11 đến 08/11 | Complete | `report/api/`: API v0.7, 90 endpoint, bản Markdown và Word | Complete |
| 1.5 | Test case hộp đen từ AC | TV7, TV8 | 31/10 đến 08/11 | Complete | Có test case cho 10 story (`report/us/testcase/`); còn US-04, 15, 18, 22, 23 | Complete phần đã có; phần còn lại chuyển sang Sprint 2 |
| 1.6 | Sprint Review, Retrospective, Planning Sprint 2 | Cả nhóm | 10/11 | Complete | | Họp ngày 10/11 |

### 4.2. Quyết định đã chốt khi đóng Sprint 1 (10/11/2026)

| Nội dung | Quyết định |
|---|---|
| Vào ở giữa tháng (Q-49) | Tháng đầu tính tiền phòng và khoản cố định theo số ngày ở; điện nước theo chỉ số bàn giao |
| Gia hạn, chuyển phòng (Q-53) | Gia hạn trên hợp đồng đang có theo phụ lục, giữ tài khoản; chuyển phòng là kết thúc rồi nhập hợp đồng mới |
| Cách tính nước (Q-52) | Theo khối |
| Phiên đăng nhập | Cookie `HttpOnly` |
| Ma trận quyền | 5 vai trò như tài liệu API |
| CSDL | Supabase; NestJS tự xác thực, bật RLS không policy, CI chạy `pg_dump` hằng ngày |
| Thông báo giao diện | Giữ nguyên như trong file user story |

---

## 5. Sprint 2: Lập trình vòng 1 (11/11 đến 29/11), đã đóng

### 5.1. Kết quả story

| Story | Phụ trách | SP | Kết quả |
|---|---|---|---|
| US-01 Đăng nhập | Trần Tuấn Anh | 2 | Xong; trang đăng nhập riêng, tạm chặn sau 5 lần sai trong 15 phút |
| US-02 Đổi mật khẩu | Đoàn Minh Hùng | 2 | Xong; bắt buộc đổi khi dùng mật khẩu tạm |
| US-04 Tạo tài khoản nhân viên, gán vai trò | Dương Đình Thanh | 5 | Xong; Trần Tuấn Anh bổ sung xem chi tiết, khóa có lý do khi gộp |
| US-06 Quản lý phòng | Ngô Đình Ninh | 5 | Xong |
| US-07 Nhập hợp đồng đã ký giấy | Phí Vũ Trung Kiên | 8 | Xong; gồm sửa hợp đồng nhập sai, gợi ý tên đăng nhập |
| US-08 Quản lý người ở | Ngô Minh Quang | 5 | Xong |
| US-13 Bảng giá có ngày hiệu lực | Nguyễn Tuấn Dũng | 5 | Xong |
| **Tổng cam kết** | | **32** | **32/32** |
| Làm thêm: US-03, US-05, US-30 | Trần Tuấn Anh | 6 | Xong |
| Làm thêm: US-11, US-12 | Ngô Minh Quang | 4 | Xong |

Velocity Sprint 2: **42 SP** trong 19 ngày.

### 5.2. Việc kỹ thuật và kiểm thử

| Việc | Kết quả |
|---|---|
| CSDL | 6 migration, 27 bảng, RLS; CSDL thử trong bộ nhớ (`pnpm db:test`) và dữ liệu demo (`pnpm db:demo`) |
| API | 93 endpoint trên 21 controller, đủ cho cả Sprint 3 (chỉ số, hóa đơn, thanh toán, công nợ, báo cáo, cổng người thuê) |
| Giao diện | 13 trang |
| Kiểm thử | Unit test 26/26; e2e 170/170 và 134/134; 35/35 kịch bản giao diện; tsc, ESLint, build qua |
| CI, bản triển khai | **Chưa làm**, chuyển sang Sprint 3 |

Definition of Done: đạt mục 1, 2, 3 (trừ phần CI), 4, 6; chưa đạt mục 5 (chạy trên bản triển khai).

### 5.3. Bài học cho Sprint 3

| Vấn đề | Cách làm ở Sprint 3 |
|---|---|
| Hai người cùng làm màn chi tiết tài khoản của US-04 | Nhận việc trên bảng Scrum trước khi làm; story nhiều người thì chia rõ màn nào của ai |
| Nhiều nhánh sửa file dùng chung (kiểu dữ liệu, hook, khung trang), có xung đột git không báo | Gộp vào dev ít nhất 2 lần mỗi tuần; chạy tsc, lint, e2e sau mỗi lần gộp; CI làm việc này tự động |
| CSDL thử chỉ có một kết nối gây lỗi khi chạy thử | Đặt `DATABASE_POOL_MAX=1`, đã ghi trong hướng dẫn |
| Chưa có CI, bản triển khai nên chưa đạt Definition of Done | Làm trong 3 ngày đầu Sprint 3 |
| Đóng góp chưa đều giữa các thành viên | Mỗi người có việc tên mình trên bảng; Daily Scrum báo tiến độ |

### 5.4. Việc chuyển sang Sprint 3

| Việc | Hạn |
|---|---|
| Test case US-15, 18, 22, 23 | 03/12 |
| Phác giao diện ghi nhận thanh toán, công nợ, doanh thu (chưa có trong M01 đến M19) | 03/12 |
| CI: chạy kiểm thử khi có pull request; `pg_dump` hằng ngày | 03/12 |
| Bản triển khai đầu tiên | 05/12 |

---

## 6. Sprint 3: Lập trình vòng 2 (30/11 đến 13/12)

**Mục tiêu**: hoàn thành bản đầu trước 14/12 chạy trên bản triển khai, cùng tài liệu, slide và video demo, kịp trình bày ngày 15/12. Sprint 3 **cam kết 19 story, 77 SP** (Must, Should); 3 story Could (US-21, US-28, US-34, 12 SP) làm nếu còn thời gian.

Trước khi phân công, nhóm chốt các vấn đề ở mục 6.1.

**Chia hai đợt**: đợt 1 (01/12 đến 05/12) làm 6 story Must và US-16 cùng màn; đợt 2 (06/12 đến 10/12) làm các story Should, Could. Story Must luôn được ưu tiên: ai xong trước thì hỗ trợ Must còn dở rồi mới sang đợt 2.

### 6.1. Vấn đề cần chốt trước khi phân công

Chốt ở buổi Planning, ghi quyết định vào cột cuối. Câu nghiệp vụ nào không chốt được thì giữ mặc định tạm. API hiện đã làm theo mặc định tạm, nên **chốt khác mặc định nghĩa là phải sửa API**; tính thêm việc đó trước khi chia story.

**Nghiệp vụ** (câu hỏi còn mở trong `RequirementClarification.md`)

| Mã | Câu hỏi | Story | API đang làm theo mặc định tạm | Quyết định |
|---|---|---|---|---|
| Q-56 | Đóng trước nhiều tháng: tạo sẵn hóa đơn các tháng sau, hay ghi số dư trả trước rồi trừ dần khi phát hành hóa đơn? | US-21 | Chưa hỗ trợ; muốn làm US-21 thì phải chọn một cách và viết API | Đóng tiền phòng theo chu kỳ nhiều tháng (xem dưới bảng), chốt 01/12/2026 |
| Q-57 | Có cho nộp vượt số còn nợ của hóa đơn không? Tiền thừa xử lý ra sao? | US-18, US-21 | Chặn nộp vượt (`AMOUNT_EXCEEDS_BALANCE`) | Giữ mặc định tạm, chốt 01/12/2026 |
| Q-51 | Chỉ số nhập sai, thay công tơ, chỉ số mới nhỏ hơn cũ thì xử lý thế nào? | US-14 | Chặn chỉ số mới nhỏ hơn cũ; chỉ sửa được khi hóa đơn của kỳ chưa phát hành | Giữ mặc định tạm, chốt 01/12/2026 |
| Q-59 | Doanh thu tháng tính theo tiền thực thu hay theo tổng hóa đơn phát hành trong tháng? | US-23, US-25 | Tiền thực thu trong tháng, không tính thanh toán đã hủy | Giữ mặc định tạm, chốt 01/12/2026 |
| Q-60 | Tổng hóa đơn làm tròn đến 1.000 đ theo hướng nào? | US-15 | Làm tròn gần nhất (từ 500 đ làm tròn lên) | Giữ mặc định tạm, chốt 01/12/2026 |
| Q-58 | Hóa đơn, biên lai cần thông tin gì, có mẫu in không? | US-19 | Tối thiểu: số biên lai, phòng, kỳ, từng khoản, tổng, đã trả, còn nợ | Giữ mặc định tạm, chốt 01/12/2026 |
| Q-55 | Yêu cầu sửa chữa có những trạng thái nào, có tính phí cho người thuê không? | US-31 | Mới, Đang xử lý, Hoàn thành, Từ chối; phí (nếu có) thêm vào hóa đơn dạng khoản phát sinh | Giữ mặc định tạm, chốt 01/12/2026 |
| Q-54 | Khoản chi phân loại thế nào? | US-24, US-25 | Danh sách loại chi do Chủ nhà tạo | Giữ mặc định tạm, chốt 01/12/2026 |
| Q-61 | Người gửi phiếu chờ duyệt gửi nhầm thì làm gì? | US-14, US-17, US-20 | Rút lại khi còn chờ duyệt, trạng thái `WITHDRAWN` | Chốt 11/12/2026 |
| Q-62 | Phiếu hoàn tiền lập sai thì xử lý thế nào? | US-17 | Hủy qua yêu cầu có duyệt như hủy thanh toán | Chốt 11/12/2026 |
| Q-63 | Người duyệt, người gửi được báo thế nào về phiếu chờ duyệt? | US-32 | Thông báo trong ứng dụng cho người duyệt và người gửi | Chốt 11/12/2026 |


**Q-56 đã chọn**: Đóng tiền phòng theo chu kỳ nhiều tháng ghi trong hợp đồng (1 đến 12 tháng, mặc định 1 tháng). Chu kỳ 1 tháng giữ như hiện tại: tiền phòng nằm trong hóa đơn tháng. Chu kỳ từ 2 tháng: tiền phòng **thu trước, ở đầu mỗi chu kỳ**, bằng một hóa đơn tiền phòng riêng cho cả chu kỳ; chu kỳ đầu thu ngay khi vào ở (lập khi nhập hợp đồng, hạn thanh toán là ngày bắt đầu hợp đồng); các chu kỳ sau lập tự động 5 ngày trước ngày bắt đầu chu kỳ, hạn thanh toán là ngày bắt đầu chu kỳ. Hóa đơn tháng của các hợp đồng này chỉ có điện nước, dịch vụ, gửi xe. Chu kỳ tính theo tháng dương lịch: tháng đầu lẻ ngày tính theo ngày (Q-49); chu kỳ cuối không vượt ngày kết thúc hợp đồng. Chu kỳ chỉ đổi khi gia hạn; giá mới và chu kỳ mới áp dụng từ ngày sau ngày kết thúc cũ. Hóa đơn tiền phòng là loại riêng, không thuộc kỳ hóa đơn tháng. Thanh lý không tính lại tiền phòng của những ngày đã có hóa đơn; kết thúc trước hạn thì tôn trọng hợp đồng: không tự hoàn tiền phòng; hợp đồng quy định hoàn thì lập phiếu điều chỉnh giảm như BR-38, phần trả thừa cấn trừ công nợ hoặc trả lại người thuê bằng phiếu hoàn tiền (BR-39). Thanh toán, công nợ, báo cáo, cổng người thuê dùng chung luồng hóa đơn, giống hóa đơn thanh lý hiện có.

**Kỹ thuật và cách làm**

| # | Vấn đề | Lựa chọn cần chốt | Quyết định |
|---|---|---|---|
| K1 | Phạm vi cam kết | Cam kết đủ 89 SP; hoặc chỉ Must, Should (77 SP), còn Could (US-21, 28, 34) để nếu kịp | Cam kết 77 SP: 6 story Must (30 SP) và 13 story Should (47 SP). 3 story Could (US-21, US-28, US-34) làm nếu còn thời gian |
| K2 | Nơi triển khai | Dự án Supabase dùng cho bản triển khai; nơi chạy NestJS và Next.js; ai tạo và giữ tài khoản các dịch vụ này | CSDL trên Supabase; NestJS chạy trên Railway; Next.js chạy trên Vercel. PM tạo và giữ tài khoản các dịch vụ |
| K3 | Gửi email cho US-34 | Khi phát triển dùng mock; khi demo dùng dịch vụ email sandbox hay chỉ demo bằng mock | Gửi bằng Resend; khi phát triển và kiểm thử tự động dùng mock, không gửi email thật |
| K4 | CI và quy tắc gộp | CI chạy khi có pull request vào dev, main; pull request cần mấy người duyệt, ai duyệt; ai gộp vào dev, mấy lần mỗi tuần | CI GitHub Actions chạy cho mọi PR và push vào dev, main: lint, tsc, unit test, build, e2e trên CSDL thử. PM duyệt mọi PR. Người viết tự gộp vào dev khi đã được duyệt và CI xanh; PM gộp dev vào main trước các mốc 05/12, 08/12 và lúc chốt mã 11/12. Gộp bằng merge commit để giữ commit của từng người; khóa push thẳng vào dev và main. **Hiện trạng**: CI GitHub Actions (`.github/workflows/ci.yml`) chạy lint, tsc, unit test, build, e2e cho mọi PR và push vào dev, main; đã khóa push thẳng vào dev, main: mọi thay đổi phải qua pull request, chỉ gộp bằng merge commit, không xóa nhánh, không force push |
| K5 | Thiết kế các màn chưa có | Thanh toán, công nợ, doanh thu, khoản chi, báo cáo, thông báo, nhật ký, yêu cầu sửa chữa, gia hạn hợp đồng chưa có bản thiết kế: phác trước, hay làm thẳng bằng bộ thành phần đang dùng | Người nhận story tự quyết: phác trước hoặc làm thẳng bằng bộ thành phần đang dùng |
| K6 | Kiểm thử | Ai viết test case cho từng story; người kiểm thử phải khác người làm story | Chốt trong buổi họp phân công |
| K7 | Lịch họp | Giờ, kênh Daily Scrum; giờ họp các mốc 05/12, 08/12, 13/12 | Đồng ý các mốc 05/12, 08/12, 13/12; giờ và kênh Daily Scrum thống nhất trong nhóm |
| K8 | Ngày nhóm trình bày | Nếu trình bày trước 13/12 thì demo bản của mốc gần nhất | Trình bày ngày 15/12 (sau khi đóng Sprint 3), demo bản đầu trên bản triển khai |

**Việc tồn của Sprint 2 cần xác nhận**

| # | Vấn đề | Quyết định |
|---|---|---|
| T1 | Buổi Sprint Review, Retrospective ngày 29/11 đã họp chưa (để cập nhật Excel) | Đã họp |
| T2 | Phần việc của từng thành viên làm ngoài repo ở Sprint 1, 2 (nếu có), để ghi vào checklist đóng góp | Mỗi thành viên tự ghi |
| T3 | Có đưa thư mục `docs/03-project-plan` lên repo không (hiện bị `.gitignore`) | Đưa lên repo ngày 11/12/2026, cùng `docs/02-system-analysis` và `docs/README.md` |

### 6.2. Story

API của 20/22 story đã có và đã qua e2e, việc còn lại là giao diện và kiểm thử. Riêng US-21 và US-34 cần thêm API.

**Đợt 1 (01/12 đến 05/12)**

| Story | Mức | SP | Màn hình | Ngày | Ghi chú |
|---|---|---|---|---|---|
| US-14 Ghi chỉ số điện, nước | Must | 5 | M14 | 01/12 đến 04/12 | Kỳ đầu hợp đồng lấy chỉ số bàn giao |
| US-15 Lập và phát hành hóa đơn tháng | Must | 8 | M15, M16 | 01/12 đến 05/12 | Story lớn nhất, đánh dấu rủi ro. Nếu nhiều người cùng làm thì chia theo màn: M15 (chuẩn bị, xem trước, phát hành), M16 (chi tiết hóa đơn). Dùng chỉ số trong dữ liệu mẫu để làm song song với US-14 |
| US-16 Thêm khoản phát sinh trước khi phát hành | Should | 2 | Trong M15 | 04/12 đến 05/12 | Cùng màn với US-15 nên làm luôn ở đợt 1 |
| US-18 Ghi nhận thanh toán | Must | 5 | Phác mới | 02/12 đến 05/12 | Thanh toán một phần hoặc toàn bộ |
| US-22 Công nợ theo phòng | Must | 5 | Phác mới | 02/12 đến 04/12 | Gồm hóa đơn quá hạn |
| US-23 Doanh thu theo tháng | Must | 2 | Phác mới | 04/12 đến 05/12 | Doanh thu là tiền thực thu trong tháng (Q-59) |
| US-29 Người thuê xem hóa đơn, lịch sử thanh toán | Must | 5 | M17 đến M19 | 02/12 đến 05/12 | Chỉ thấy dữ liệu phòng mình |
| **Tổng đợt 1** | | **32** | | | Must 30 SP |

**Đợt 2 (06/12 đến 10/12)**

| Story | Mức | SP | Ngày | Ghi chú |
|---|---|---|---|---|
| US-26 Tỷ lệ lấp đầy, phòng trống, hợp đồng sắp hết hạn | Should | 2 | 06/12 đến 07/12 | |
| US-27 Tìm kiếm không dấu (ô tìm chung) | Should | 2 | 07/12 đến 08/12 | Danh sách hợp đồng đã tìm không dấu từ Sprint 2 |
| *Nếu kịp*: US-28 Xuất báo cáo ra Excel | Could | 5 | 08/12 đến 10/12 | API xuất đã có |
| US-09 Gia hạn, kết thúc hợp đồng | Should | 5 | 06/12 đến 09/12 | API gia hạn, xem trước thanh lý, kết thúc đã có |
| US-17 Lập phiếu điều chỉnh hóa đơn để duyệt | Should | 5 | 06/12 đến 08/12 | |
| US-32 Thông báo trong ứng dụng | Should | 5 | 08/12 đến 10/12 | |
| US-19 Xem và in biên lai | Should | 2 | 06/12 đến 07/12 | |
| US-20 Gửi yêu cầu hủy thanh toán ghi sai để duyệt | Should | 5 | 07/12 đến 08/12 | |
| *Nếu kịp*: US-21 Ghi nhận tiền phòng đóng trước nhiều kỳ | Could | 5 | 06/12 đến 10/12 | **Cần thêm API** theo Q-56 (mục 6.1): trường chu kỳ trong hợp đồng; loại hóa đơn tiền phòng (lập khi nhập hợp đồng và tự động trước mỗi chu kỳ); bỏ dòng tiền phòng khỏi hóa đơn tháng của hợp đồng có chu kỳ; đổi chu kỳ khi gia hạn; hóa đơn thanh lý không thu trùng; hoàn tiền phòng theo hợp đồng bằng phiếu điều chỉnh và phiếu hoàn tiền (BR-39). Đặc tả API 0.12 (01/12/2026): CTR-02, 04, 06, 07, 08, BIL-04, mục 5.8, REF-01 đến REF-03. Giao diện: ô chu kỳ ở màn hợp đồng và gia hạn; màn phiếu hoàn tiền ở chi tiết hóa đơn trả thừa. Khối lượng lớn hơn ước lượng ban đầu, nên ước lượng lại ở Planning. Đánh dấu rủi ro |
| US-24 Ghi nhận khoản chi | Should | 2 | 06/12 đến 07/12 | |
| US-25 Báo cáo thu, chi, lợi nhuận | Should | 5 | 07/12 đến 09/12 | Cần khoản chi của US-24 |
| US-10 Gửi và duyệt yêu cầu thay đổi người ở | Should | 5 | 06/12 đến 08/12 | Đã có thiết kế M09 đến M11 |
| US-31 Gửi yêu cầu sửa chữa, phản ánh và theo dõi | Should | 5 | 08/12 đến 10/12 | Dùng chung API yêu cầu với US-10 |
| US-33 Xem nhật ký thao tác tiền và dữ liệu cá nhân | Should | 2 | 06/12 đến 08/12 | Màn chỉ xem, có lọc |
| *Nếu kịp*: US-34 Nhận thông báo qua email | Could | 2 | 07/12 đến 09/12 | **Chưa có API**; gửi bằng Resend, khi phát triển và kiểm thử dùng mock (K3) |
| **Tổng đợt 2** | | **57** | | Should 45 SP, Could 12 SP |

**Sprint 3 cam kết 77 SP** (Must 30, Should 47); Could 12 SP làm nếu kịp. Khối lượng gần gấp đôi velocity Sprint 2 (42 SP trong 19 ngày), nhưng ở Sprint 2 phần giao diện chủ yếu làm trong tuần cuối khi API đã có, và Sprint 3 cũng chỉ còn giao diện cho 20/22 story. Kế hoạch giữ được nếu đạt hai mốc 05/12 và 08/12; nếu chậm thì cắt theo mục 9.

### 6.3. Lịch theo ngày

| Ngày | Việc |
|---|---|
| 30/11 đến 01/12 | Sprint Planning: chốt câu hỏi mở, **họp phân công**, ghi tên người phụ trách lên bảng Scrum và file Excel |
| 01/12 đến 03/12 | CI GitHub Actions cho mọi PR và push vào dev, main: lint, tsc, unit test, build, e2e; khóa push thẳng vào dev, main; `pg_dump` hằng ngày |
| 01/12 đến 03/12 | Test case US-15, 18, 22, 23; phác giao diện thanh toán, công nợ, doanh thu |
| 01/12 đến 05/12 | Đợt 1: 6 story Must và US-16 |
| 02/12 đến 05/12 | Bản triển khai: CSDL Supabase, NestJS trên Railway, Next.js trên Vercel; nạp dữ liệu demo |
| 04/12 đến 07/12 | Test case cho các story đợt 2 |
| **05/12 (Thứ Sáu)** | **Mốc 1**: demo 6 story Must trên bản triển khai. Must nào chưa xong thì dồn người hỗ trợ trước khi sang đợt 2 |
| 06/12 đến 10/12 | Đợt 2: 12 story Should còn lại; 3 story Could nếu kịp |
| 06/12 đến 11/12 | Kiểm thử theo test case, kiểm thử hồi quy trên bản triển khai, đủ vai trò (đợt 1 từ 06/12, đợt 2 từ 09/12); ghi kết quả; lập danh sách lỗi và checklist hồi quy |
| **08/12 (Thứ Ba)** | **Mốc 2**: kiểm tra đợt 2; story nào không kịp 10/12 thì cắt theo thứ tự ở mục 9 |
| 09/12 đến 12/12 | Tài liệu: báo cáo (cài đặt, kiểm thử), hướng dẫn sử dụng, hướng dẫn cài đặt và triển khai |
| 10/12 đến 12/12 | Slide trình bày, kịch bản demo, quay video demo |
| **11/12 (Thứ Sáu)** | **Chốt mã**: sau mốc này chỉ sửa lỗi, không thêm tính năng |
| 11/12 đến 12/12 | Triển khai bản cuối; chạy thử khôi phục từ bản `pg_dump` |
| **13/12 (Chủ Nhật)** | Sprint Review, Retrospective; đóng dự án |
| **15/12 (Thứ Ba)** | Trình bày, demo bản đầu trên bản triển khai |

### 6.4. Điều kiện để coi là hoàn thành bản đầu (trước 14/12)

1. 31 story Must, Should đạt AC và chạy trên bản triển khai; story Could nào chưa làm, hoặc story bị cắt ở mốc 08/12, thì ghi rõ lý do và chuyển sang phiên bản sau.
2. CI chạy qua trên nhánh main.
3. Có danh sách lỗi đã tìm, đã sửa và checklist kiểm thử hồi quy.
4. Báo cáo cập nhật phần cài đặt và kiểm thử của Sprint 3; có hướng dẫn sử dụng, hướng dẫn cài đặt và triển khai.
5. Có đường dẫn demo kèm tài khoản mẫu cho từng vai trò.
6. Slide trình bày và video demo xong.
7. File Excel kế hoạch dự án cập nhật số liệu cuối.

### 6.5. Kết quả Sprint 3 (cập nhật 11/12/2026, ngày chốt mã)

**Story**: cài đặt đủ 19 story cam kết (77 SP) và cả 3 story Could (US-21, US-28, US-34; 12 SP). Toàn bộ 34 story trong phạm vi đã có mã, đặc tả và test case.

**Việc làm thêm ngoài kế hoạch**

| Việc | Căn cứ |
|---|---|
| Giao diện lập, duyệt phiếu thay công tơ | Q-51 (chốt lại 02/12/2026) |
| Giao diện lập, xem, in phiếu hoàn tiền trả thừa | BR-39 |
| Cập nhật dịch vụ đăng ký của hợp đồng từ một kỳ; xóa kỳ thu tạo nhầm | US-07, US-15 |
| Mở phiếu thu từ chi tiết hóa đơn, duyệt yêu cầu hủy ngay trong hộp chi tiết | US-18, US-20 |
| Rút lại phiếu chờ duyệt; hủy phiếu hoàn tiền qua yêu cầu có duyệt; thông báo phiếu chờ duyệt và kết quả duyệt | Q-61, Q-62, Q-63 (chốt 11/12/2026) |

**Kiểm thử**: 64 bộ unit test (663 test) và 488 kịch bản API đầu cuối đạt toàn bộ; kết quả các test case giao diện ghi trong báo cáo dự án (chương 5).

**Triển khai**: giao diện trên Vercel, API trên Railway, CSDL trên Supabase, gửi thư qua Resend.

**Đối chiếu điều kiện hoàn thành (mục 6.4), cập nhật 14/12/2026**

| # | Điều kiện | Hiện trạng |
|---|---|---|
| 1 | 31 story Must, Should đạt AC, chạy trên bản triển khai | Đạt; thêm 3 story Could |
| 2 | CI chạy qua trên nhánh main | Đạt: CI GitHub Actions xanh trên nhánh main |
| 3 | Danh sách lỗi, checklist kiểm thử hồi quy | Đạt: `report/test/bug-report.md` (17 lỗi, đã sửa hết), `report/test/regression-checklist.md` |
| 4 | Báo cáo có phần cài đặt, kiểm thử; hướng dẫn sử dụng, cài đặt và triển khai | Đạt (báo cáo chương 4, 5, phụ lục A, B) |
| 5 | Đường dẫn demo kèm tài khoản mẫu cho từng vai trò | Đạt: https://ashes.eladevz.site, tài khoản demo cho 5 vai trò ghi trong checklist |
| 6 | Slide trình bày và video demo | Đạt: slide `report/slides/bao-cao-ashes.pdf`; video demo (đường dẫn trong checklist) |
| 7 | File Excel kế hoạch dự án cập nhật số liệu cuối | Đạt: 60/61 việc Complete; việc còn Overdue là sao lưu `pg_dump` hằng ngày, khóa push thẳng đã làm sau khi đóng sprint |

**Chưa làm so với kế hoạch**: sao lưu `pg_dump` hằng ngày. Khóa push thẳng vào dev, main (K4) làm sau khi đóng sprint. Sprint Review, Retrospective diễn ra ngày 13/12.

---

## 7. Định nghĩa hoàn thành (Definition of Done) cho story lập trình

1. Đạt toàn bộ Acceptance Criteria của story.
2. Mã được đưa vào qua pull request, PM duyệt, gồm các mục bảo mật: kiểm tra quyền ở máy chủ, không có bí mật trong mã.
3. Người kiểm thử (không phải người làm story) đã chạy test case tương ứng và ghi kết quả; CI chạy qua.
4. Tuân thủ quy ước viết mã đã thống nhất.
5. Đã chạy trên bản triển khai, không chỉ trên máy cá nhân.
6. Cập nhật tài liệu nếu story làm thay đổi yêu cầu hoặc thiết kế.
7. Cập nhật trạng thái trên bảng Scrum và trong file Excel (cột STATUS).

---

## 8. Nhịp làm việc

| Sự kiện | Thời lượng | Ghi chú |
|---|---|---|
| Sprint Planning | Khoảng 1,5 đến 2 giờ | Đầu sprint |
| Daily Scrum | 15 phút | Có thể cập nhật bằng tin nhắn nếu không gặp được hằng ngày |
| Mốc kiểm tra Sprint 3 | Khoảng 1 giờ | 05/12 và 08/12, demo trên bản triển khai |
| Sprint Review | Khoảng 1 giờ | Demo trên bản triển khai |
| Retrospective | Khoảng 45 phút | |
| Báo cáo tiến độ | Hằng tuần | Qua kênh liên lạc chung của nhóm |

---

## 9. Rủi ro của Sprint 3 và phương án cắt giảm

| Rủi ro | Mức | Cách xử lý |
|---|---|---|
| Cam kết 77 SP trong 2 tuần, gần gấp đôi velocity Sprint 2; phải xong trước 14/12 | **Cao** | API đã có cho 20/22 story, chỉ làm giao diện; hai mốc 05/12 và 08/12; chốt mã 11/12; cắt theo thứ tự bên dưới |
| US-15 lớn nhất, hai người cùng làm dễ trùng việc | **Cao** | Chia màn rõ ràng (mục 6.2); làm trên dữ liệu mẫu, không chờ US-14 |
| US-21, US-34 chưa có API | TB | Là story Could, chỉ làm khi phần cam kết đã xong; Q-56 và cách gửi email đã chốt |
| PM duyệt mọi PR, dễ nghẽn khi nhiều story xong cùng lúc | **Cao** | Mở PR sớm, mỗi PR nhỏ; PM dành giờ duyệt cố định mỗi ngày; PR nào chờ quá 1 ngày thì báo ở Daily Scrum |
| Trung bình mỗi người khoảng 11 SP, nhiều hơn hẳn Sprint 2 | TB | Chia việc đều ở buổi Planning; Daily Scrum báo tiến độ; người xong trước hỗ trợ story của người chậm |
| Chưa có CI, bản triển khai | TB | Làm trong 3 đến 5 ngày đầu; từ 06/12 mọi story kiểm tra trên bản triển khai |
| Xung đột khi gộp nhánh, nhiều story đụng màn hóa đơn, thanh toán | TB | Gộp ít nhất 2 lần mỗi tuần; CI chạy tsc, lint, e2e; story cùng màn (US-15, 16, 17, 19, 20) gộp theo thứ tự |
| Gói miễn phí Supabase không sao lưu tự động, tạm dừng sau 7 ngày ít hoạt động; dịch vụ chạy NestJS có thể "ngủ" | TB | `pg_dump` hằng ngày; khởi động trước giờ demo; phương án dự phòng chạy trên máy cá nhân |
| Thiếu thiết kế giao diện cho thanh toán, công nợ, doanh thu, báo cáo | Thấp | Dùng bộ thành phần chung shadcn/ui như các màn đã làm; phác nhanh trước khi làm |
| Đóng góp chưa đều | TB | Việc có tên người trên bảng Scrum và trong Excel; Daily Scrum báo tiến độ |

**Thứ tự cắt giảm** nếu không kịp ở mốc 08/12 (PO quyết định):
1. 3 story Could: US-21 Đóng trước nhiều kỳ, US-34 Thông báo qua email, US-28 Xuất báo cáo ra Excel (đã để nếu kịp từ đầu).
2. US-33 Nhật ký, US-27 Tìm kiếm chung, US-26 Tỷ lệ lấp đầy.
3. US-20 Hủy thanh toán, US-17 Phiếu điều chỉnh (luồng duyệt).
4. US-31 Yêu cầu sửa chữa, US-10 Yêu cầu thay đổi người ở.
5. US-25 Báo cáo thu, chi, lợi nhuận và US-24 Khoản chi.
6. US-32 Thông báo, US-09 Gia hạn, kết thúc hợp đồng, US-19 Biên lai, US-16 Khoản phát sinh.

Nếu chính story Must bị chậm ở mốc 05/12: US-23 thu gọn (lấy tổng thu từ màn công nợ), US-14 thu gọn (nhập trực tiếp số kWh, số khối đã dùng).

**Lõi không được cắt**: US-15, US-18, US-22, US-29, cùng các story đã xong ở Sprint 2. Chuỗi này phủ luồng nghiệp vụ chính (đăng nhập, lập hóa đơn, ghi nhận thanh toán, công nợ) và cổng người thuê.
