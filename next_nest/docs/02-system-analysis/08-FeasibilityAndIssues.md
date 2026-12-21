# 08. Tính khả thi và các vấn đề tiềm ẩn

> Mục 8 của quy trình phân tích. **v0.2, 27/10/2026**. Chỉ phân tích, chưa đưa ra giải pháp kỹ thuật cụ thể.

---

## 1. Đánh giá khả thi tổng thể

| Khía cạnh | Đánh giá | Lý do |
|---|---|---|
| Nghiệp vụ | Khả thi | Câu hỏi mức Cao đã trả lời hết; 9 câu còn lại có mặc định tạm (Q-48…Q-60, trừ Q-49, Q-50, Q-52, Q-53), đã chốt toàn bộ ngày 01/12/2026 |
| Kỹ thuật | Khả thi | CRUD, giao dịch, phân quyền; không có thuật toán khó; tải nhỏ (dưới 50 người dùng) |
| Tích hợp | Khả thi | MVP không tích hợp nghiệp vụ với hệ thống bên ngoài (`06` mục 4) |
| Bảo mật | Cần chú ý | Ứng dụng có internet và người thuê đăng nhập; nhóm chưa có kinh nghiệm bảo mật web (RK-01…RK-06) |
| Năng lực, thời gian | **Rủi ro cao nhất** | 62 SP Must trong 4 tuần lập trình; phần lớn thành viên chưa biết code (RK-16, RK-17) |
| Chi phí | Khả thi | Dùng gói miễn phí; cần kiểm tra giới hạn (RK-15) |

### 1.1. Ước lượng năng lực [Giả định]

| Yếu tố | Giá trị | Ghi chú |
|---|---|---|
| Cặp lập trình | 3 cặp (A, B, C) | `SprintPlan.md` mục 3 |
| Năng lực ước lượng | Khoảng 10-12 SP một cặp trong sprint 2 tuần | Giả định cho nhóm mới học, ghép với người đã biết code |
| Năng lực mỗi sprint | Khoảng 30-36 SP | 3 cặp × 10-12 SP |
| Kế hoạch | Sprint 2: 32 SP; Sprint 3: 30 SP | `PrioritizedBacklog.md` mục 3 |

**Kết luận**: kế hoạch **vừa sát năng lực ước lượng**, không có dư địa. Vì vậy cần thứ tự cắt giảm (`PrioritizedBacklog.md` mục 4) và đo velocity thật ở cuối Sprint 2.

---

## 2. Điểm nghẽn hiệu năng

| Điểm | Mức | Phân tích |
|---|---|---|
| Lập hóa đơn cả tòa | Thấp | Khoảng 20 phòng × khoảng 8 dòng; khối lượng rất nhỏ. Mục tiêu "dưới 10 phút" (NFR-02) phụ thuộc chủ yếu vào **thao tác ghi chỉ số**, không phụ thuộc tốc độ tính |
| Ghi chỉ số | Trung bình (về thao tác) | Nhập từng phòng sẽ chậm. Cần một màn hình nhập nhiều phòng (IF-07) |
| Báo cáo công nợ, doanh thu | Thấp | Dữ liệu nhỏ; tránh tính lại số còn nợ từng hóa đơn bằng nhiều truy vấn riêng lẻ |
| Ứng dụng "ngủ" trên gói miễn phí | **Trung bình** | Lần truy cập đầu sau khi nghỉ có thể chậm hàng chục giây, ảnh hưởng demo (RK-15) |
| Cổng người thuê trên mạng di động | Thấp | Trang hóa đơn gọn; không tải dữ liệu không cần (NFR-03) |

---

## 3. Điểm lỗi đơn

| Điểm | Hậu quả | Giảm thiểu |
|---|---|---|
| CSDL duy nhất | Mất CSDL là mất toàn bộ dữ liệu | Sao lưu tự động; chạy thử khôi phục (NFR-12, NFR-13) |
| Một máy chủ ứng dụng | Máy chủ dừng thì không ai dùng được | Chấp nhận với quy mô này; không cam kết 24/7 (NFR-11) |
| Người duy nhất biết cách triển khai | Người đó vắng thì không triển khai được | Viết hướng dẫn triển khai; ít nhất 2 người làm được (NFR-39) |
| Hai người đã biết lập trình (TV5, TV6) | Nhóm phụ thuộc vào 2 người để gỡ vướng | Ghép cặp; Sprint 1 đào tạo; ghi lại cách xử lý các lỗi thường gặp |
| Bộ dữ liệu mẫu | Sai hoặc mất thì demo không chạy | Có người phụ trách; tạo lại được từ đầu (RK-13) |

---

## 4. Tranh chấp dữ liệu khi nhiều người cùng thao tác

| Tình huống | Hậu quả nếu không xử lý | Hướng xử lý (mức thiết kế) | Căn cứ |
|---|---|---|---|
| Hai KT cùng ghi nhận thanh toán cho một hóa đơn | Thu vượt số nợ | Kiểm tra số còn nợ trong giao dịch, khóa theo hóa đơn | T-1, AC-18-09 |
| KT ghi nhận đúng lúc QL duyệt điều chỉnh giảm, hoặc duyệt hủy thanh toán | Số còn nợ sai | Tính số còn nợ từ dữ liệu mới nhất **khi lưu** | T-3, AC-18-10 |
| Hai QL cùng tạo hợp đồng cho một phòng | Phòng có hai hợp đồng hiệu lực | Ràng buộc "một hợp đồng hiệu lực mỗi phòng" ở CSDL | BR-11, I-03 |
| QL phát hành hóa đơn hai lần gần như cùng lúc | Hóa đơn trùng | Ràng buộc "một hóa đơn mỗi phòng mỗi kỳ" ở CSDL | AC-15-05, I-05 |
| QL sửa chỉ số đúng lúc phát hành hóa đơn | Hóa đơn dùng chỉ số cũ | Khóa chỉ số khi đã phát hành; phát hành đọc chỉ số trong cùng giao dịch | Q-51 |
| CN thêm đơn giá mới đúng lúc lập hóa đơn | Không rõ dùng giá nào | Giá được chọn theo **ngày hiệu lực so với kỳ**, không theo thời điểm bấm | BR-18, BR-19 |

---

## 5. Trùng lặp và thử lại

| Thao tác | Nguy cơ | Hướng xử lý |
|---|---|---|
| Ghi nhận thanh toán | Bấm hai lần, mạng chập chờn gửi lại | Chống gửi lặp (NFR-10); vô hiệu nút sau khi bấm là chưa đủ |
| Phát hành hóa đơn | Gửi lại sau khi hết thời gian chờ | Phát hành lại chỉ xử lý phòng chưa có hóa đơn (AC-15-05) |
| Tạo hợp đồng | Bấm hai lần | Bị chặn bởi I-03 |
| Gửi yêu cầu (điều chỉnh, hủy, sửa chữa) | Tạo hai yêu cầu giống nhau | [Đề xuất] chặn yêu cầu hủy thứ hai khi đã có một yêu cầu chờ duyệt cho cùng thanh toán |
| Tác vụ định kỳ chạy hai lần | Gửi nhắc trùng | Đánh dấu thông báo đã gửi cho (hóa đơn, loại nhắc) |

---

## 6. Tính nhất quán

| Dữ liệu | Rủi ro lệch | Nguyên tắc |
|---|---|---|
| Số còn nợ | Lưu ở nhiều nơi rồi lệch nhau | Một nguồn duy nhất: tổng hóa đơn + điều chỉnh đã duyệt − thanh toán hợp lệ (`04` mục 3) |
| Trạng thái hóa đơn | Không khớp số còn nợ | Cập nhật cùng giao dịch với thanh toán, điều chỉnh, hủy |
| Trạng thái phòng | Không khớp hợp đồng | Suy ra từ hợp đồng hiệu lực; chỉ "bảo trì" là đặt tay |
| Báo cáo | Tổng không khớp chi tiết | Tổng và chi tiết lấy từ cùng một lần truy vấn hoặc cùng thời điểm |
| Dòng hóa đơn | Đổi khi bảng giá đổi | Chụp lại giá trị khi phát hành (BR-19, I-09) |

---

## 7. Rủi ro kỹ thuật, rủi ro nghiệp vụ, phụ thuộc chưa giải quyết

| Loại | Nội dung | Ảnh hưởng | Khi nào giải quyết |
|---|---|---|---|
| Câu hỏi để sau | Q-51 sai chỉ số; Q-60 làm tròn | US-14, US-15 (Must) | Planning Sprint 3 |
| Câu hỏi để sau | Q-57 nộp thừa; Q-59 doanh thu | US-18, US-23 (Must) | Planning Sprint 3 |
| Câu hỏi để sau | Q-54…Q-56, Q-58 | Story Should, Could | Khi làm story liên quan |
| Kỹ thuật | Chọn nhà cung cấp hosting, CSDL; kiểm tra giới hạn | Triển khai | Sprint 1 |
| Kỹ thuật | Cách quản lý phiên (cookie hay token), chống gửi lặp, khóa khi ghi đồng thời | IF-01, IF-10 | Thiết kế Sprint 1 |
| Pháp lý | Văn bản hiện hành về bảo vệ dữ liệu cá nhân | R-03 | Khi viết báo cáo |

---

## 8. Các đánh đổi

| Vấn đề | Phương án A | Phương án B | Khuyến nghị |
|---|---|---|---|
| Trạng thái "quá hạn" | Lưu, do tác vụ định kỳ cập nhật | **Tính khi đọc** từ hạn thanh toán và số còn nợ | **B**: luôn đúng, không phụ thuộc tác vụ định kỳ; tác vụ chỉ để gửi nhắc |
| Số còn nợ | Lưu sẵn trên hóa đơn | Tính khi cần | Lưu sẵn **nếu** được cập nhật trong cùng giao dịch; với 20 phòng, tính khi cần cũng đủ nhanh. Quyết định ở thiết kế |
| Thông báo | Tạo khi có sự kiện, trong ứng dụng | Thêm email | Trong ứng dụng cho MVP (Should); email để Could |
| Đóng trước nhiều kỳ | Tạo sẵn hóa đơn các tháng sau | Lưu số dư trả trước | Chốt 01/12/2026 (Q-56): biến thể của A, mỗi chu kỳ nhiều tháng ghi trong hợp đồng có một hóa đơn tiền phòng thu trước, loại riêng không thuộc kỳ tháng, giống hóa đơn thanh lý. Không cần lưu số dư trả trước |
| Chỉ số điện nước | Nhập chỉ số cũ, mới | Nhập số đã dùng | A (đúng nghiệp vụ, phát hiện sai); B là phương án cắt giảm |
| Kiểm thử | Chỉ kiểm thử thủ công theo test case | Thêm kiểm thử tự động cho quy tắc tiền | **B** cho tính hóa đơn và thanh toán (NFR-38); phần còn lại kiểm thử thủ công |
| Mức độ bảo mật | Chỉ những gì framework có sẵn | Thêm rà soát bảo mật theo danh sách kiểm tra | B, ở mức danh sách kiểm tra trong pull request; không làm kiểm thử xâm nhập |

---

## 9. Hiện trạng (11/12/2026)

- Đánh giá khả thi ở mục 1 đã được kiểm chứng: 34 story trong phạm vi đã cài đặt và kiểm thử; 3 story Won't để phiên bản sau.
- Tranh chấp dữ liệu (mục 4) xử lý bằng giao dịch và khóa dòng: khóa theo hóa đơn khi ghi nhận thanh toán, khóa dòng phiếu trước khi duyệt hoặc rút lại; có kịch bản kiểm thử cho hai người thao tác cùng lúc.
- Gửi lặp (mục 5) xử lý bằng khóa chống gửi lặp (`Idempotency-Key`) cho ghi nhận thanh toán, phát hành hóa đơn, lập phiếu hoàn tiền.
- Tính nhất quán (mục 6): số phải trả, đã trả, còn nợ và trạng thái hóa đơn do CSDL tự tính bằng trigger; trạng thái quá hạn tính khi đọc như đánh đổi ở mục 8.
- Còn mở: sao lưu tự động chưa làm; CI chạy cho mọi pull request nhưng chưa là điều kiện bắt buộc trước khi gộp; chuyển khoản vẫn do Kế toán xác nhận thủ công.
