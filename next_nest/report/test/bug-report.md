# Báo cáo lỗi

Danh sách lỗi phát hiện trong quá trình kiểm thử, rà soát bảo mật, gộp nhánh, dùng thử và tái cấu trúc mã nguồn phần mềm quản lý chung cư mini cho thuê ASHES. Tất cả lỗi dưới đây đã được sửa và có kiểm thử lại.

**Mức độ**

| Mức | Ý nghĩa |
|---|---|
| Cao | Sai số liệu tiền, lỗ hổng bảo mật hoặc làm hỏng thao tác chính |
| Trung bình | Sai một chức năng, người dùng phải thao tác lại hoặc không làm được việc phụ |
| Thấp | Sai hiển thị, điều hướng hoặc thông báo, không làm sai dữ liệu |

## 1. Danh sách lỗi

| Mã | Lỗi | Mức | Phát hiện khi | Cách sửa | Sửa trong | Trạng thái |
|---|---|---|---|---|---|---|
| BUG-01 | Ô số tiền lặp chữ số khi gõ bằng bộ gõ thay cả cụm chữ đang soạn: gõ 50000 thành 555.550.000.000 | Cao | Dùng thử | Ô chỉ giữ chữ số người dùng gõ, dòng nhỏ bên dưới hiện số đã chia nhóm nghìn | PR #51 | Đã sửa |
| BUG-02 | Ô ngày tự chèn dấu gạch chéo nên lỗi tương tự với bộ gõ trên: gõ 12122026 thành 11/12/1220 | Trung bình | Dùng thử | Người dùng gõ cả dấu gạch chéo, ô không tự chèn ký tự | PR #51 | Đã sửa |
| BUG-03 | Câu truy vấn trong cùng một giao dịch gửi chồng lên nhau trên một kết nối khi ghi chỉ số và khi đọc hóa đơn lúc thanh lý hợp đồng | Cao | Kiểm thử tự động | Chạy lần lượt từng câu truy vấn, thêm unit test cho hai trường hợp | PR #44 | Đã sửa |
| BUG-04 | Máy chủ nhận phần thân yêu cầu đã nén; thư viện đọc phần thân có lỗi có thể làm dừng tiến trình | Cao | Rà soát bảo mật | Từ chối phần thân nén, thêm unit test | PR #45 | Đã sửa |
| BUG-05 | Phiên bản Next.js đang dùng có lỗ hổng bảo mật đã công bố | Cao | Rà soát bảo mật | Nâng lên Next.js 16.4.6 | PR #45 | Đã sửa |
| BUG-06 | Chức năng đăng ký của Supabase Auth đang bật dù hệ thống tự xác thực | Trung bình | Rà soát bảo mật | Tắt đăng ký Supabase Auth | PR #45 | Đã sửa |
| BUG-07 | Số phòng cần lập hóa đơn của kỳ bỏ sót phòng đã có hóa đơn (hợp đồng thanh lý sau khi phát hành), lệch với bản xem trước | Trung bình | Kiểm thử chức năng lập hóa đơn | Tính cả phòng đã có hóa đơn trong kỳ, giống bản xem trước | PR #25 | Đã sửa |
| BUG-08 | Màn phiếu điều chỉnh không xử lý lỗi xung đột (409) từ máy chủ; duyệt phiếu không hỏi xác nhận; khó tìm hóa đơn khi lập phiếu | Trung bình | Gộp nhánh phiếu điều chỉnh | Bắt lỗi 409 và hiện thông báo, thêm bước xác nhận, thêm ô tìm hóa đơn | PR #33 | Đã sửa |
| BUG-09 | Tải lại trang khoản phát sinh rồi xóa một khoản thì không xóa được do mất kỳ đang chọn | Trung bình | Gộp nhánh khoản phát sinh | Lấy kỳ từ đường dẫn, thêm hộp xác nhận xóa | PR #33 | Đã sửa |
| BUG-10 | Không mở được chi tiết phòng từ kết quả tìm kiếm chung | Trung bình | Dùng thử | Sửa liên kết từ kết quả tìm kiếm tới chi tiết phòng | PR #53 | Đã sửa |
| BUG-11 | Đề xuất thêm người ở thiếu trường giới tính | Thấp | Kiểm thử yêu cầu thay đổi người ở | Thêm trường giới tính vào biểu mẫu và API | PR #31 | Đã sửa |
| BUG-12 | Cổng người thuê hiện sai trạng thái và hình thức thanh toán so với đặc tả; thiếu mục điều hướng; tiêu đề trang tìm kiếm sai | Thấp | Gộp nhánh cổng người thuê và tìm kiếm | Sửa nhãn trạng thái, hình thức thanh toán, mục điều hướng và tiêu đề | PR #20 | Đã sửa |
| BUG-13 | API báo lỗi độ dài hoặc giới hạn trước lỗi sai kiểu dữ liệu, thông báo gây hiểu nhầm | Thấp | Unit test | Kiểm tra kiểu dữ liệu trước các ràng buộc khác | PR #44 | Đã sửa |
| BUG-14 | Menu và đường dẫn phân cấp của người thuê sai; báo cáo lấp đầy mất số ngày đã chọn khi tải lại trang | Thấp | Kiểm thử giao diện | Sửa menu, đường dẫn phân cấp; giữ số ngày trên đường dẫn | PR #45 | Đã sửa |
| BUG-15 | Thông báo lỗi khi người thuê lọc hóa đơn theo trạng thái không hợp lệ thiếu trạng thái OVERPAID | Thấp | Đối chiếu tài liệu với mã nguồn | Liệt kê đủ 5 trạng thái, thêm kiểm tra vào unit test | PR #52 | Đã sửa |
| BUG-16 | Hai thư mục trang phòng đặt tên tham số đường dẫn khác nhau (`[id]` và `[roomId]`): build vẫn thành công nhưng giao diện không khởi động được | Cao | Tái cấu trúc mã nguồn | Gộp về một tên `[roomId]`, thêm bước khởi động thử bản build vào CI | PR #65 | Đã sửa |
| BUG-17 | Khung báo lỗi ở đầu hộp ghi nhận thanh toán chỉ hiện từ lần bấm lưu thứ hai | Thấp | Tái cấu trúc mã nguồn | Lấy danh sách lỗi của chính lần bấm lưu đó để hiện khung ngay lần đầu | PR #67 | Đã sửa |

## 2. Tổng hợp

| Mức | Số lỗi | Đã sửa |
|---|---|---|
| Cao | 5 | 5 |
| Trung bình | 6 | 6 |
| Thấp | 6 | 6 |
| **Tổng** | **17** | **17** |

| Phát hiện khi | Số lỗi |
|---|---|
| Kiểm thử tự động, kiểm thử chức năng, kiểm thử giao diện | 5 |
| Rà soát bảo mật | 3 |
| Gộp nhánh | 3 |
| Dùng thử | 3 |
| Tái cấu trúc mã nguồn | 2 |
| Đối chiếu tài liệu với mã nguồn | 1 |

Mỗi lỗi được sửa trên nhánh riêng, kèm kiểm thử tái hiện lỗi khi có thể, rồi chạy lại checklist kiểm thử hồi quy (`regression-checklist.md`) trước khi gộp.
