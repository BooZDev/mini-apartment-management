# Bước 2: Requirement Clarification Log

> **Cập nhật 27/10/2026 (v0.2)**: nhóm đã chốt câu trả lời cho Q-01…Q-46. Các câu trả lời xác định bài toán **phần mềm quản lý chung cư mini cho thuê ASHES**. Cột *Câu trả lời / Quyết định* là quyết định cuối cùng của nhóm.
> Bản điền chi tiết (kèm ý kiến ban đầu của nhóm) nằm trong [`ClarificationLog_TraLoi.xlsx`](ClarificationLog_TraLoi.xlsx).

**Ký hiệu stakeholder**

| Mã | Stakeholder |
|---|---|
| CN | Chủ nhà (đại diện khách hàng) |
| QL | Quản lý tòa nhà |
| KT | Kế toán (đại diện người dùng tài chính) |
| PM | Quản lý dự án, nhóm phát triển |

**Nhóm đóng vai khách hàng**: người trả lời các câu hỏi là cả nhóm.

**Mức ưu tiên**: **Cao** = chặn việc viết User Story, Acceptance Criteria hoặc mô hình dữ liệu. **TB** = ảnh hưởng một phần chức năng. **Thấp** = có thể trả lời sau MVP.

---

## 1. Requirement Clarification Log

### A. Tác nhân, quyền hạn, tài khoản

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-01 | Danh sách vai trò người dùng chưa rõ | Hệ thống có chính xác những vai trò nào? Mỗi vai trò làm những việc gì? Chủ nhà, quản lý, kế toán, người quản trị kỹ thuật có phải là các vai trò riêng không? | Quyết định toàn bộ use case, phân quyền và màn hình | CN | Cao | 5 vai trò: Quản trị hệ thống (tài khoản, phân quyền, cấu hình); Chủ nhà (doanh thu, chi phí, lợi nhuận, công nợ, báo cáo); Quản lý (phòng, người thuê, hợp đồng, hóa đơn, xử lý yêu cầu); Kế toán (ghi nhận thanh toán, hóa đơn, khoản thu, khoản chi, công nợ); Người thuê (xem hợp đồng, hóa đơn của mình, gửi yêu cầu sửa chữa, phản ánh). Một người có thể giữ nhiều vai trò. | Answered |
| Q-02 | Người thuê có dùng hệ thống hay không | Người thuê có được đăng nhập để xem hóa đơn, lịch sử thanh toán hoặc tự thanh toán không, hay chỉ nhân viên tòa nhà dùng? | Thay đổi lớn về phạm vi, bảo mật, kiến trúc | CN | Cao | Có. Người thuê đăng nhập để xem hợp đồng, hóa đơn, lịch sử thanh toán và gửi yêu cầu. Thanh toán trực tuyến để phiên bản sau. | Answered |
| Q-03 | Chia khu để quản lý | Các phòng có được chia theo khu, dãy hoặc tổ dân phố để quản lý và tính phí riêng không? | Xác định tập phòng thuộc phạm vi quản lý và tính phí | CN, QL | Cao | Không áp dụng: chỉ một tòa chung cư mini, không có tổ dân phố. | Không áp dụng |
| Q-04 | Vai trò phụ | Có cần vai trò phụ (ví dụ phó quản lý) chỉ được tra cứu, thống kê mà không được cập nhật dữ liệu không? | Phân quyền | QL | TB | Không áp dụng: không có vai trò phụ, chỉ dùng 5 vai trò ở Q-01. | Không áp dụng |
| Q-05 | Quyền xem chéo giữa dữ liệu tài chính và dữ liệu cá nhân | Kế toán có được xem hoặc sửa thông tin cá nhân của người thuê không? Quản lý có được ghi nhận thanh toán, xem số liệu thu không? | Phân quyền, bảo vệ dữ liệu cá nhân | CN | TB | Kế toán chỉ truy cập dữ liệu tài chính; thấy tên người thuê và số phòng, không thấy CCCD hay thông tin cá nhân khác. | Answered |
| Q-06 | Cách tạo tài khoản | Người dùng tự đăng ký tài khoản hay được cấp sẵn? Nếu tự đăng ký thì ai duyệt? Ai cấp tài khoản và phân quyền? | Quyết định có chức năng đăng ký hay không; rủi ro truy cập trái phép | CN | Cao | Không có tự đăng ký. Quản trị hệ thống tạo tài khoản nhân viên; Quản lý tạo tài khoản người thuê khi ký hợp đồng; tài khoản người thuê bị khóa khi hợp đồng kết thúc. Người thuê chỉ xem dữ liệu tài chính nhưng được gửi yêu cầu. | Answered |
| Q-07 | Xử lý quên mật khẩu | Màn hình đăng nhập có cần chức năng "Quên mật khẩu" không? Người dùng lấy lại mật khẩu bằng cách nào? Người dùng có email không? | Chức năng và phụ thuộc kênh liên lạc | CN | Thấp | Người dùng có số điện thoại, email không bắt buộc. Quên mật khẩu: Quản lý đặt lại; đặt lại qua email (Could) khi người dùng có email. | Answered |

### B. Phòng và người thuê

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-08 | Đối tượng chịu phí | Phí được tính và thu theo **người thuê**, theo **hợp đồng** hay theo **phòng**? | Là thực thể trung tâm của toàn bộ phần thu phí | CN, KT | Cao | Hóa đơn lập theo phòng, gắn với hợp đồng đang hiệu lực; khoản tính theo người dùng số người đang ở trong phòng. | Answered |
| Q-09 | Dữ liệu phòng | Tòa có bao nhiêu phòng? Thông tin từng phòng (tầng, diện tích, giá) lấy từ đâu, ai cập nhật? Một phòng có thể có nhiều hợp đồng cùng lúc (ở ghép) không? Phòng trống có phải tính phí dịch vụ không? | Là dữ liệu gốc của hợp đồng, hóa đơn và tỷ lệ lấp đầy | CN, KT | Cao | Một tòa chung cư mini. Quản lý nhập phòng: mã phòng, tầng, diện tích, giá niêm yết, trạng thái (trống / đang thuê / bảo trì). Một phòng tại một thời điểm chỉ có một hợp đồng hiệu lực. | Answered |
| Q-10 | Loại phòng | Ngoài căn hộ mini, tòa có kiot, mặt bằng kinh doanh hay penthouse cần quản lý, thu phí không? Các loại này có đơn giá riêng không? | Danh sách đối tượng thu, đơn giá | CN | TB | Chỉ có căn hộ mini (không có kiot, penthouse). | Answered |
| Q-11 | Người đứng tên và người ở cùng | Mọi người ở trong phòng có được quản lý như nhau không? Ai chịu trách nhiệm thanh toán? | Đối tượng thu, dữ liệu người ở | CN, QL | TB | Mọi người ở đều là người thuê. Người đứng tên hợp đồng chịu trách nhiệm thanh toán; người ở cùng được ghi trong danh sách người ở của phòng. | Answered |

### C. Khoản thu và cách tính

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-12 | Danh mục phí bắt buộc | Hóa đơn tháng gồm những khoản nào: tiền phòng, điện, nước, dịch vụ (wifi, vệ sinh, thang máy), gửi xe? Mỗi khoản tính theo cách nào? | Quyết định cấu trúc bảng giá và cách tính hóa đơn | CN, KT | Cao | Danh mục: tiền phòng (theo hợp đồng); điện (chỉ số công tơ × đơn giá); nước (theo khối hoặc theo người); dịch vụ gồm wifi, vệ sinh, thang máy (theo phòng hoặc theo người); gửi xe (theo xe); phát sinh (nhập tay). | Answered |
| Q-13 | Đơn giá | Ai nhập đơn giá các khoản? Đơn giá có thay đổi theo thời gian không? Khi đổi đơn giá thì áp dụng từ kỳ nào? | Tính đúng số tiền; lịch sử đơn giá | KT | Cao | Chủ nhà nhập bảng giá; mỗi mức giá có ngày bắt đầu hiệu lực; đổi giá không ảnh hưởng hóa đơn đã phát hành. | Answered |
| Q-14 | Chu kỳ thu | Các khoản thu hằng tháng hay có khoản thu một lần mỗi năm? Người thuê có được đóng trước nhiều kỳ không? | Đơn vị thời gian của khoản thu và đợt thu | KT | Cao | Hóa đơn theo tháng; được đóng trước nhiều kỳ tiền phòng. | Answered |
| Q-15 | Làm tròn | Số tiền tính ra số lẻ (điện theo kWh, tiền phòng theo ngày) thì làm tròn thế nào? | Số tiền chính xác, tránh tranh chấp | KT | TB | Tính chính xác đến đồng; tổng hóa đơn làm tròn đến 1.000 đ. | Answered |
| Q-16 | Ý nghĩa trường "Số tiền" | Trường "Số tiền" khi tạo khoản thu là đơn giá, số tiền cố định mỗi phòng, hay tổng số tiền? | Diễn giải dữ liệu nhập | KT | Cao | 'Số tiền' của khoản thu là đơn giá trong bảng giá; số tiền trên hóa đơn được tính từ đơn giá. | Answered |
| Q-17 | Số người ở dùng để tính phí | Số người ở được chốt tại thời điểm nào? Có tính người vắng mặt dài ngày không? Nếu giữa kỳ có người vào ở hoặc rời đi thì số tiền đã lập có thay đổi không? | Tính đúng phí theo người | KT, QL | Cao | Đơn giá và số người ở chốt theo thời điểm hiệu lực; hóa đơn đã phát hành không đổi; thay đổi chỉ áp dụng từ kỳ sau. | Answered |
| Q-18 | "Khoản thu" và "đợt thu" | Hai khái niệm khác nhau thế nào? Thống kê theo khoản thu hay theo đợt? Khoản thu có hạn nộp không? | Mô hình dữ liệu cốt lõi của thu phí | KT | Cao | Khoản thu là loại phí; đợt thu là kỳ hóa đơn theo tháng, có hạn thanh toán. | Answered |
| Q-19 | Sửa, xóa khoản thu | Khi đã có người nộp tiền cho một khoản thu, có được sửa số tiền hoặc xóa khoản thu đó không? | Toàn vẹn số liệu tài chính | KT, CN | Cao | Không sửa, xóa hóa đơn đã có thanh toán. Sửa sai bằng phiếu điều chỉnh (cộng hoặc trừ tiền) có ghi lý do. | Answered |
| Q-20 | Ràng buộc mã và tên khoản thu | Mã khoản thu, mã hóa đơn do người dùng nhập hay hệ thống tự sinh? Tên khoản thu, số tiền có giới hạn độ dài không? | Kiểm tra dữ liệu, test case | KT | Thấp | Mã do hệ thống tự sinh (ví dụ HD-202612-P101), người dùng không nhập mã. | Answered |

### D. Ghi nhận nộp tiền

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-21 | Nộp nhiều lần, nộp thiếu | Người thuê có được trả một phần hoặc trả nhiều lần cho một hóa đơn không? Khi ghi nhận có cần nhập số tiền không? | Quy tắc ghi nhận, trạng thái nợ | KT | Cao | Được thanh toán một phần nhiều lần hoặc trả hết trong hạn. Trạng thái: chưa thanh toán, thanh toán một phần, đã thanh toán; quá hạn nếu qua hạn mà chưa trả đủ. | Answered |
| Q-22 | Đơn vị ghi nhận | Ghi nhận thanh toán theo **phòng** (hóa đơn) hay theo **từng người nộp**? Người nộp có phải là người đang ở trong phòng không? | Tránh thu trùng khi hai người trong cùng phòng cùng nộp | KT | Cao | Thanh toán gắn với hóa đơn của phòng; người nộp chọn từ danh sách người ở trong phòng, hoặc chọn 'Khác' và nhập tên. | Answered |
| Q-23 | Hình thức nộp và chứng từ | Chỉ nhận tiền mặt, hay có cả chuyển khoản? Có cần in phiếu thu, biên lai, hay chữ ký người nộp không? | Dữ liệu lưu, chứng từ | KT | TB | Tiền mặt và chuyển khoản (kế toán xác nhận thủ công); có biên lai để xem hoặc in. Cổng thanh toán trực tuyến để sau. | Answered |
| Q-24 | Sửa, hủy bản ghi nộp | Khi nhập sai thì ai được sửa hoặc hủy? Có phải lưu lại lịch sử (ai, lúc nào, lý do) không? | Kiểm soát gian lận, đối soát quỹ | CN, KT | Cao | Kế toán gửi yêu cầu điều chỉnh, Quản lý duyệt. Không xóa thanh toán, chỉ hủy kèm lý do. Mọi thay đổi ghi nhật ký, Chủ nhà xem được. | Answered |
| Q-25 | Ngày nộp và hạn nộp | Ngày nộp có được là ngày quá khứ hoặc tương lai không? Nộp sau hạn có bị xử lý gì không? | Quy tắc kiểm tra, báo cáo quá hạn | KT | TB | Ngày thanh toán không được sau ngày hôm nay; qua hạn thì đánh dấu quá hạn. Phí phạt trễ hạn để phiên bản sau. | Answered |
| Q-26 | Theo dõi phòng chưa nộp | Có cần danh sách phòng chưa nộp hoặc nợ đọng, nhắc nợ, báo cáo công nợ không? | Chức năng thống kê, nhắc nợ | KT, CN | TB | Có danh sách công nợ theo phòng; nhắc nợ bằng thông báo trong ứng dụng cho người thuê. | Answered |

### E. Khoản đóng góp

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-27 | Khoản đóng góp tự nguyện | Tòa có thu các khoản đóng góp tự nguyện (quỹ, ủng hộ) không? Nếu có thì có số tiền tối thiểu không, một phòng có được đóng nhiều lần trong một đợt không? | Kiểm tra số tiền, cách ghi nhận | KT | TB | Không áp dụng: chung cư mini cho thuê không có khoản đóng góp tự nguyện. | Không áp dụng |
| Q-28 | Thống kê, báo cáo đóng góp | Có cần ghi nhận phòng từ chối đóng góp, thống kê và báo cáo số liệu đóng góp cho chính quyền không? | Dữ liệu cần lưu, mẫu báo cáo | CN, KT | TB | Không áp dụng (như Q-27). Thống kê chỉ gồm khoản thu và công nợ. | Không áp dụng |
| Q-29 | Nhiều quỹ trong một đợt | Một đợt vận động có thể gồm nhiều quỹ cùng lúc không? | Cấu trúc khoản thu đóng góp | KT | Thấp | Không áp dụng (như Q-27). | Không áp dụng |

### F. Thông báo

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-30 | Gửi thông báo thu tiền | Việc gửi thông báo thu tiền có thuộc phần mềm không? Nếu có thì qua kênh nào (in giấy, bảng tin, tin nhắn, email, Zalo) và nội dung gồm những gì? Người thuê có thông tin liên lạc trong hệ thống không? | Có thêm chức năng, tích hợp bên ngoài hay không | CN, KT | TB | Có: thông báo trong ứng dụng (hóa đơn mới, sắp đến hạn, quá hạn, yêu cầu đã xử lý). Email: Could. SMS, Zalo: để sau. | Answered |

### G. Người ở, tạm trú

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-31 | Trường thông tin bắt buộc | Cần lưu những thông tin gì của người ở (họ tên, ngày sinh, giới tính, quê quán, CCCD, số điện thoại, nơi làm việc, ghi chú)? Trường nào bắt buộc? | Mô hình dữ liệu, form nhập | QL | Cao | Người ở: họ tên, ngày sinh (lưu ngày sinh thay cho tuổi), giới tính, quê quán, số điện thoại, CCCD, quan hệ với người đứng tên hợp đồng, ngày vào ở, ngày rời đi, ghi chú. Bắt buộc: họ tên, ngày sinh, quê quán, CCCD. | Answered |
| Q-32 | Quy trình thay đổi người ở | Thay đổi người ở do người thuê gửi yêu cầu và Quản lý duyệt, hay Quản lý cập nhật trực tiếp? Có cần lưu giấy tờ kèm theo không? Có những loại thay đổi nào (thêm người, người rời đi, sửa thông tin)? | Luồng xử lý, trạng thái, dữ liệu lịch sử | QL | Cao | Người thuê gửi yêu cầu (thêm người, người rời đi, sửa thông tin); Quản lý duyệt. | Answered |
| Q-33 | Thẩm quyền tạm trú, tạm vắng | Tòa nhà **cấp** tạm trú, tạm vắng cho người thuê, hay chỉ **ghi nhận** việc người thuê đã khai báo với cơ quan công an? | Đúng nghiệp vụ và pháp lý; trạng thái dữ liệu | QL | TB | Chỉ ghi nhận tình trạng khai báo tạm trú (đã hoặc chưa khai báo với công an), không cấp. | Answered |
| Q-34 | Báo cáo cho cơ quan chức năng | Thông tin cung cấp cho cơ quan chức năng theo mẫu nào, định dạng gì, tần suất ra sao? | Chức năng xuất dữ liệu | QL, CN | TB | Xuất danh sách người ở (Excel) để khai báo tạm trú khi cần. Mức Could. | Answered |
| Q-35 | Thống kê người ở | Cần thống kê gì về người ở: theo độ tuổi, số người vào ở, rời đi theo khoảng thời gian, hay số người tại một thời điểm? | Định nghĩa báo cáo | QL | TB | Thay bằng thống kê cho thuê: tỷ lệ lấp đầy, số phòng trống, số người ở, hợp đồng sắp hết hạn. | Answered |
| Q-36 | Lưu trữ, xóa dữ liệu | Dữ liệu của người thuê, người ở đã chuyển đi được giữ bao lâu? Có được xóa không? | Lưu trữ lịch sử, bảo vệ dữ liệu cá nhân | CN, QL | TB | Dữ liệu tài chính giữ lâu dài; dữ liệu cá nhân của người đã chuyển đi giữ 1 năm rồi ẩn đi. | Answered |

### H. Thống kê, tra cứu, báo cáo

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-37 | Danh mục báo cáo | Cần những báo cáo, thống kê nào? Có cần xuất file không, và xuất định dạng gì (Excel, PDF, bản in)? | Phạm vi chức năng thống kê | CN, KT | TB | Must: doanh thu theo tháng, công nợ. Should: thu, chi, lợi nhuận cho Chủ nhà, tỷ lệ lấp đầy. Xuất Excel: Could. | Answered |
| Q-38 | Tiêu chí tìm kiếm | Người dùng cần tìm phòng, người thuê, hóa đơn, thanh toán theo những tiêu chí nào (tên, mã phòng, số điện thoại, CCCD, khoảng ngày…)? | Chức năng tra cứu | KT, QL | Thấp | Tìm theo mã phòng, tên người thuê (gõ không dấu vẫn tìm được), số điện thoại, mã hóa đơn. | Answered |

### I. Dữ liệu ban đầu

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-39 | Chuyển đổi dữ liệu | Dữ liệu hiện có trong sổ giấy và Excel do ai nhập vào hệ thống? Có cần chức năng nhập hàng loạt từ Excel không? Dữ liệu cũ (các tháng trước) có phải chuyển vào không? | Hệ thống không dùng được nếu không có dữ liệu phòng, hợp đồng, người ở | CN, PM | Cao | Bắt đầu với dữ liệu mới; nhóm chuẩn bị dữ liệu mẫu cho demo (khoảng 20 phòng, 3 tháng hóa đơn). | Answered |

### J. Phí gửi xe, thu hộ

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-40 | Phí gửi xe, thu hộ | Phí gửi xe tính theo loại xe (xe máy, ô tô, xe đạp, xe điện) hay theo số xe? Có cần module quản lý xe riêng không? Tiền điện, nước, internet của tòa nhận từ đơn vị cung cấp ở dạng nào? | Đơn giá, cách nhập liệu | CN, KT | Thấp | Gửi xe là một loại phí trong bảng giá (tính theo số xe), không cần module riêng. | Answered |

### K. Phi chức năng, nền tảng, dự án

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-41 | Nền tảng | Hệ thống là ứng dụng desktop hay ứng dụng web? Dùng ngôn ngữ, cơ sở dữ liệu nào? Có cần bản triển khai thật không? | Quyết định kiến trúc, công cụ, bàn giao | CN, PM | Cao | Ứng dụng web: Next.js + NestJS + PostgreSQL (TypeScript). Có bản triển khai thật và CI chạy kiểm thử tự động. | Answered |
| Q-42 | Số người dùng và mạng | Có bao nhiêu máy, bao nhiêu người dùng cùng lúc? Chỉ dùng trong mạng văn phòng hay cần truy cập từ xa? | Kiến trúc, hiệu năng, bảo mật | CN | TB | Ứng dụng web, truy cập từ xa, giao diện dùng tốt trên điện thoại; dưới khoảng 50 người dùng đồng thời. | Answered |
| Q-43 | Sao lưu và vận hành | Ai vận hành máy chủ cơ sở dữ liệu? Có yêu cầu sao lưu định kỳ, khôi phục khi mất dữ liệu không? | Độ tin cậy, khả năng phục hồi | CN, PM | TB | Dùng dịch vụ PostgreSQL có sao lưu tự động hằng ngày; nhóm ghi lại quy trình khôi phục. | Answered |
| Q-44 | Trợ năng | Các yêu cầu tương thích phần mềm phóng to, đọc màn hình, màn hình cảm ứng là bắt buộc hay mong muốn? | Phạm vi giao diện | CN | Thấp | Mong muốn, không bắt buộc: điều khiển được bằng bàn phím, độ tương phản đủ, giao diện tương thích điện thoại. | Answered |
| Q-45 | Bảo vệ dữ liệu cá nhân | Ai được xem CCCD, ngày sinh, dân tộc, tôn giáo, nơi làm việc của người thuê? Có yêu cầu ghi nhật ký truy cập hoặc thay đổi không? | Tuân thủ pháp luật về dữ liệu cá nhân, phân quyền | CN | Cao | Chỉ Quản lý xem CCCD và thông tin cá nhân; Chủ nhà xem số liệu tổng hợp; người thuê chỉ xem dữ liệu của mình. Có nhật ký cho thao tác tiền và việc xem hoặc xuất dữ liệu cá nhân. | Answered |
| Q-46 | Tiêu chí thành công đo được | Chủ nhà đánh giá thành công bằng chỉ số nào (thời gian lập hóa đơn tháng, số lỗi sai, thời gian học sử dụng…)? Pain point nào quan trọng nhất? | Tiêu chí nghiệm thu | CN, KT | TB | Thành công khi: (1) demo trọn luồng tạo phòng, hợp đồng, hóa đơn, thanh toán, công nợ; (2) lập hóa đơn tháng cho cả tòa dưới 10 phút; (3) toàn bộ test case đều đạt; (4) có bản triển khai thật. | Answered |
| Q-47 | Lịch trình dự án | Dự án bắt đầu và phải bàn giao vào ngày nào? Có những mốc kiểm tra nào? Sprint dài bao lâu? | Kế hoạch dự án, Agile Project Plan | PM | Cao | Nhóm xác nhận ngày 27/10/2026: dự án chạy từ 26/10/2026, hạn bàn giao **20/12/2026** (8 tuần), nhóm **8 thành viên**. Sprint 0: 1 tuần; Sprint 1: 2 tuần không code; Sprint 2, 3: 2 tuần; Sprint 4: 1 tuần. Xem `03-project-plan/SprintPlan.md` | Answered |


### L. Câu hỏi để sau (xử lý trong sprint phát triển)

Phát sinh sau khi chốt bài toán. Nhóm quyết định trả lời khi phát triển; cột *Câu trả lời* ghi **mặc định tạm** để MVP không bị chặn. Ngày 01/12/2026, trước Sprint 3, nhóm chốt toàn bộ: giữ mặc định tạm, riêng Q-56 chọn đóng tiền phòng theo chu kỳ nhiều tháng. Ngày 11/12/2026, khi làm phần phê duyệt, nhóm bổ sung và chốt Q-61 đến Q-63.

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ | Vì sao quan trọng | Stakeholder | Ưu tiên | Câu trả lời / Quyết định | Status |
|---|---|---|---|---|---|---|---|
| Q-48 | Xử lý tiền cọc | Khi trả phòng, tiền cọc được hoàn hay khấu trừ (công nợ, hư hỏng) thế nào? Ai xác nhận? | Kết thúc hợp đồng, công nợ | CN, QL | TB | Đã chốt 18/11/2026: khi kết thúc, Quản lý thanh lý: hệ thống lập hóa đơn thanh lý (tiền phòng ngày lẻ chưa có hóa đơn tháng, điện nước đến chỉ số trả phòng, khoản phát sinh); tiền cọc cấn trừ vào khoản còn nợ, phần còn lại trả người thuê (BR-38) | Answered |
| Q-49 | Tháng lẻ ngày | Người thuê vào ở hoặc rời đi giữa tháng: tiền phòng tính theo số ngày hay tròn tháng? | Tính đúng hóa đơn | CN | TB | Tháng đầu của hợp đồng tính theo số ngày ở: tiền phòng và các khoản cố định hằng tháng = đơn giá × số ngày ở ÷ số ngày của tháng; điện nước theo chỉ số; người ở thêm giữa tháng tính từ kỳ sau; trả phòng giữa tháng xử lý khi thanh lý (Q-48). Nhóm chốt 10/11/2026. | Answered |
| Q-50 | Lịch lập hóa đơn | Hóa đơn tháng lập vào ngày nào? Hạn thanh toán mặc định bao nhiêu ngày? | Trạng thái quá hạn, thông báo | CN, QL | TB | Kế toán lên lịch cho từng kỳ: tháng thu, ngày thu, hạn thanh toán. Không cố định ở đầu hay cuối tháng, tùy từng tòa (nhóm chốt 09/11/2026). | Answered |
| Q-51 | Sai sót chỉ số công tơ | Chỉ số công tơ nhập sai, thay công tơ mới, chỉ số mới nhỏ hơn cũ: xử lý thế nào? | Tính đúng tiền điện, nước | QL | TB | Chặn chỉ số mới nhỏ hơn cũ khi không thay công tơ; chỉ sửa được khi hóa đơn chưa phát hành. Thay công tơ hoặc công tơ quay vòng về 0: Quản lý lập phiếu thay công tơ (chỉ số cuối công tơ cũ, chỉ số đầu công tơ mới), Chủ nhà duyệt; hóa đơn tách một dòng cho mỗi công tơ, áp dụng cả khi thanh lý. Nhóm chốt lại 02/12/2026. | Answered |
| Q-52 | Cách tính nước của tòa | Tòa đang tính nước theo khối (có công tơ) hay theo người? | Cấu hình bảng giá ban đầu | CN | TB | Tòa tính nước theo khối (công tơ, có chỉ số bàn giao); hệ thống vẫn cho cấu hình theo người nếu cần. Nhóm chốt 10/11/2026. | Answered |
| Q-53 | Gia hạn, chấm dứt sớm, chuyển phòng | Quy trình gia hạn, chấm dứt hợp đồng trước hạn và chuyển sang phòng khác là gì? | Vòng đời hợp đồng | CN, QL | Thấp | Gia hạn ngay trên hợp đồng đang có theo phụ lục (ngày kết thúc mới, số và ngày ký phụ lục, có thể đổi giá thuê từ ngày gia hạn), giữ nguyên tài khoản người thuê; chấm dứt sớm = kết thúc hợp đồng; chuyển phòng = kết thúc hợp đồng cũ và nhập hợp đồng mới. Nhóm chốt 10/11/2026. | Answered |
| Q-54 | Phân loại khoản chi | Khoản chi được phân loại thế nào (sửa chữa, điện nước chung, lương, khác)? | Báo cáo thu, chi, lợi nhuận | CN, KT | Thấp | Một danh sách loại chi do Chủ nhà cấu hình. Giữ mặc định tạm, nhóm chốt 01/12/2026. | Answered |
| Q-55 | Yêu cầu sửa chữa | Yêu cầu sửa chữa có những trạng thái nào, thời hạn xử lý, có tính phí cho người thuê không? | Cổng người thuê | QL | Thấp | Mới, Đang xử lý, Hoàn thành hoặc Từ chối; phí (nếu có) thêm vào hóa đơn dưới dạng khoản phát sinh. Giữ mặc định tạm, nhóm chốt 01/12/2026. | Answered |
| Q-56 | Đóng trước nhiều kỳ | Khi đóng trước nhiều tháng: tạo sẵn hóa đơn các tháng sau, hay ghi nhận số dư trả trước? | Mô hình dữ liệu thanh toán | CN, KT | TB | Đóng tiền phòng theo chu kỳ nhiều tháng ghi trong hợp đồng (1 đến 12 tháng, mặc định 1 tháng). Chu kỳ 1 tháng giữ như hiện tại: tiền phòng nằm trong hóa đơn tháng. Chu kỳ từ 2 tháng: tiền phòng thu trước, ở đầu mỗi chu kỳ, bằng một hóa đơn tiền phòng riêng cho cả chu kỳ; chu kỳ đầu thu ngay khi vào ở (lập khi nhập hợp đồng, hạn thanh toán là ngày bắt đầu hợp đồng); các chu kỳ sau lập tự động 5 ngày trước ngày bắt đầu chu kỳ, hạn thanh toán là ngày bắt đầu chu kỳ. Hóa đơn tháng của các hợp đồng này chỉ có điện nước, dịch vụ, gửi xe. Chu kỳ tính theo tháng dương lịch: tháng đầu lẻ ngày tính theo ngày (Q-49); chu kỳ cuối không vượt ngày kết thúc hợp đồng. Chu kỳ chỉ đổi khi gia hạn; giá mới và chu kỳ mới áp dụng từ ngày sau ngày kết thúc cũ. Hóa đơn tiền phòng là loại riêng, không thuộc kỳ hóa đơn tháng. Thanh lý không tính lại tiền phòng của những ngày đã có hóa đơn; kết thúc trước hạn thì tôn trọng hợp đồng: không tự hoàn tiền phòng; hợp đồng quy định hoàn thì lập phiếu điều chỉnh giảm như BR-38, phần trả thừa cấn trừ công nợ hoặc trả lại người thuê bằng phiếu hoàn tiền (BR-39). Nhóm chốt 01/12/2026. | Answered |
| Q-57 | Nộp thừa | Có được nộp vượt số còn nợ của hóa đơn không? Nếu có, tiền thừa xử lý ra sao? | Quy tắc ghi nhận thanh toán | KT | TB | Chặn nộp vượt số còn nợ. Giữ mặc định tạm, nhóm chốt 01/12/2026. | Answered |
| Q-58 | Mẫu hóa đơn, biên lai | Hóa đơn và biên lai cần những thông tin gì? Có mẫu in không? | Biên lai, xuất file | CN | Thấp | Thông tin tối thiểu: mã, phòng, kỳ, từng khoản, tổng, đã trả, còn nợ. Giữ mặc định tạm, nhóm chốt 01/12/2026. | Answered |
| Q-59 | Cách tính doanh thu | Doanh thu tháng tính theo tiền thực thu trong tháng hay theo tổng hóa đơn đã phát hành trong tháng? | Báo cáo cho Chủ nhà | CN | TB | Tiền thực thu trong tháng (không tính thanh toán đã hủy). Giữ mặc định tạm, nhóm chốt 01/12/2026. | Answered |
| Q-60 | Hướng làm tròn | Tổng hóa đơn làm tròn đến 1.000 đ theo hướng nào: lên, xuống hay gần nhất? | Số tiền trên hóa đơn | CN | Thấp | Làm tròn gần nhất. Giữ mặc định tạm, nhóm chốt 01/12/2026. | Answered |
| Q-61 | Rút lại phiếu gửi nhầm | Người gửi phiếu điều chỉnh, yêu cầu hủy thanh toán, phiếu thay công tơ gửi nhầm thì làm gì khi phiếu chưa được duyệt? | Tránh phải chờ người duyệt từ chối | KT, QL, CN | TB | Người gửi rút lại được khi phiếu còn chờ duyệt: phiếu chuyển sang đã rút, không đổi số tiền nào; người khác, kể cả cùng vai trò, không rút được; muốn làm lại thì gửi phiếu mới. Không áp dụng cho yêu cầu thay đổi người ở của người thuê. Nhóm chốt 11/12/2026. | Answered |
| Q-62 | Hủy phiếu hoàn tiền lập sai | Phiếu hoàn tiền lập sai (sai số tiền, sai cách hoàn) xử lý thế nào? | Sửa sai tiền mà vẫn giữ dấu vết | KT, QL, CN | TB | Không sửa, không xóa. Kế toán gửi yêu cầu hủy kèm lý do, Quản lý hoặc Chủ nhà duyệt như hủy thanh toán (BR-31); người gửi không tự duyệt, rút lại được khi còn chờ duyệt. Phiếu chờ duyệt hủy vẫn tính vào số đã hoàn. Duyệt hủy phiếu cấn trừ thì khoản cấn trừ ở hóa đơn được cấn trừ hủy theo, hóa đơn đó nợ lại. Nhóm chốt 11/12/2026. | Answered |
| Q-63 | Báo phiếu chờ duyệt | Người duyệt biết có phiếu chờ duyệt bằng cách nào? Người gửi biết kết quả bằng cách nào? | Phiếu không bị bỏ quên | QL, CN, KT | TB | Thông báo trong ứng dụng: phiếu điều chỉnh, yêu cầu hủy thanh toán, yêu cầu hủy phiếu hoàn mới thì báo mọi Quản lý, Chủ nhà đang hoạt động (trừ người gửi); phiếu thay công tơ mới thì báo Chủ nhà; duyệt hoặc từ chối thì báo người gửi kèm ghi chú. Không gửi email cho nhân viên. Nhóm chốt 11/12/2026. | Answered |

---

## 2. Thống kê

| Trạng thái | Số câu | Ghi chú |
|---|---|---|
| Answered | 58 | Q-01…Q-46 (trừ 5 câu Không áp dụng), Q-47…Q-63 |
| Không áp dụng | 5 | Q-03, Q-04 (chỉ một tòa, không có vai trò phụ); Q-27, Q-28, Q-29 (không còn khoản đóng góp) |
| Open | 0 | Nhóm câu hỏi **để sau** (Q-51, Q-54…Q-60) đã chốt ngày 01/12/2026; Q-61 đến Q-63 phát sinh và chốt ngày 11/12/2026 |
| **Tổng** | **63** | |

Toàn bộ 22 câu mức **Cao** ban đầu đã được trả lời hoặc xác định không áp dụng. Không còn câu hỏi nào **chặn** việc thiết kế.

---

## 3. Ba quyết định quan trọng nhất (dùng cho slide)

1. **Q-01 + Q-02 + Q-06**: 5 vai trò (Quản trị hệ thống, Chủ nhà, Quản lý, Kế toán, Người thuê); người thuê có tài khoản do Quản lý cấp, chỉ xem dữ liệu tài chính và được gửi yêu cầu.
2. **Q-08 + Q-12 + Q-17**: hóa đơn tháng lập **theo phòng** gắn với hợp đồng; khoản thu gồm tiền phòng, điện, nước, dịch vụ, gửi xe, phát sinh; đơn giá và số người ở chốt theo thời điểm hiệu lực.
3. **Q-19 + Q-21 + Q-24**: không sửa, xóa dữ liệu tiền; sửa sai bằng phiếu điều chỉnh hoặc yêu cầu hủy do Quản lý duyệt; cho thanh toán một phần.

---

## 4. Human Checkpoint

| Việc cần làm | Kết quả |
|---|---|
| Review và hoàn thiện Clarification Log | Xong: Nhóm chốt ngày 27/10/2026, đồng ý toàn bộ đề xuất (kể cả cách xử lý 5 mâu thuẫn) |
| Bổ sung câu hỏi còn thiếu, loại bỏ câu hỏi không phù hợp | Xong: thêm Q-48…Q-60 (để sau); 5 câu chuyển sang Không áp dụng |
| Xác định stakeholder và thu thập câu trả lời | Xong: Nhóm đóng vai khách hàng và là bên quyết định |
| Cập nhật log và chuyển sang bước User Stories | Xong: `UserStories.md` đã viết lại theo bài toán mới (v0.2) |
