# Checklist kiểm thử hồi quy

Chạy lại sau mỗi thay đổi để chắc chức năng cũ không bị hỏng.

**Khi nào chạy**

- Trước khi gộp một nhánh vào `dev`: phần 1.
- Trước khi gộp `dev` vào `main` và triển khai: phần 1 và phần 2.
- Sau khi triển khai: phần 3.
- Sau khi sửa một lỗi: phần 1 và các dòng của phần 2 liên quan tới lỗi đó.

Chỉ chạy trên CSDL thử (`pnpm db:test` trong `apis/`), không chạy trên CSDL thật.

## 1. Kiểm tra tự động

| # | Việc | Lệnh | Thư mục | Kết quả cần đạt |
|---|---|---|---|---|
| 1 | Kiểm tra kiểu mã máy chủ | `pnpm exec tsc --noEmit` | `apis/` | Không có lỗi |
| 2 | Quy ước mã máy chủ | `pnpm lint` | `apis/` | Không có lỗi |
| 3 | Unit test | `pnpm test` | `apis/` | Toàn bộ đạt (hiện có 680 test trong 67 bộ) |
| 4 | Kịch bản API đầu cuối | `pnpm test:e2e` (API chạy cổng 3101 trên CSDL thử) | `apis/` | Toàn bộ đạt (hiện có 488 lệnh kiểm tra) |
| 5 | Kiểm tra kiểu mã giao diện | `pnpm exec tsc --noEmit` | `client/` | Không có lỗi |
| 6 | Quy ước mã giao diện | `pnpm lint` | `client/` | Không có lỗi |
| 7 | Build giao diện | `pnpm build` (không chạy cùng lúc với `pnpm dev`) | `client/` | Build thành công |
| 8 | Khởi động thử bản build | `pnpm start`, chạy ngay sau dòng 7; kiểm tra xong nhấn Ctrl+C để dừng | `client/` | Không báo lỗi (bỏ qua cảnh báo về `standalone`); mở `http://localhost:3000/login` thấy trang đăng nhập |

## 2. Kiểm tra trên giao diện

Dùng dữ liệu demo (`pnpm db:demo`), kiểm tra ở bề rộng 360, 768 và 1280 px. Ghi Đạt hoặc Không đạt vào cột cuối.

| # | Vai trò | Thao tác | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| 1 | Mọi vai trò | Đăng nhập đúng, sai mật khẩu, tài khoản đã khóa; đăng xuất | Vào đúng trang theo vai trò; báo lỗi rõ ràng; đăng xuất về trang đăng nhập | |
| 2 | Quản trị hệ thống | Tạo tài khoản nhân viên, gán vai trò, khóa, mở khóa, đặt lại mật khẩu | Lưu đúng; tài khoản bị khóa không đăng nhập được; mật khẩu tạm buộc đổi ở lần đầu | |
| 3 | Chủ nhà | Thêm khoản thu, thêm đơn giá có ngày hiệu lực | Bảng giá cập nhật; hóa đơn đã phát hành giữ đơn giá cũ | |
| 4 | Quản lý | Thêm phòng; nhập hợp đồng và tạo tài khoản người thuê; thêm người ở | Phòng chuyển trạng thái đúng; người thuê đăng nhập được bằng mật khẩu tạm | |
| 5 | Kế toán, Quản lý | Lên lịch kỳ thu; ghi chỉ số; xem trước và phát hành hóa đơn | Phòng thiếu dữ liệu được báo rõ; hóa đơn đúng số tiền; người thuê nhận thông báo | |
| 6 | Kế toán | Ghi nhận thanh toán trả một phần và trả hết; in biên lai | Số còn nợ và trạng thái hóa đơn đúng; không nhập được quá số còn nợ | |
| 7 | Kế toán, Chủ nhà | Lập phiếu điều chỉnh, gửi yêu cầu hủy thanh toán, rút lại phiếu chờ duyệt; người khác duyệt | Người gửi không tự duyệt được; số tiền hóa đơn tính lại sau khi duyệt; hai bên nhận thông báo | |
| 8 | Kế toán | Lập phiếu hoàn tiền cho hóa đơn trả thừa, cấn trừ sang hóa đơn khác | Số trả thừa và số còn nợ của hai hóa đơn đúng | |
| 9 | Chủ nhà, Kế toán | Xem công nợ, doanh thu, lợi nhuận, lấp đầy; xuất Excel | Số liệu khớp với hóa đơn và thanh toán; file Excel mở được | |
| 10 | Người thuê | Xem hóa đơn, lịch sử thanh toán, hợp đồng; gửi yêu cầu sửa chữa | Chỉ thấy dữ liệu phòng mình; không có nút sửa, xóa | |
| 11 | Người thuê | Đổi mã hóa đơn trên đường dẫn sang hóa đơn phòng khác | Báo không tìm thấy dữ liệu | |
| 12 | Mọi vai trò | Mở đường dẫn của chức năng không có quyền | Hiện màn hình không có quyền | |
| 13 | Mọi vai trò | Gõ số tiền và ngày bằng bộ gõ tiếng Việt; tìm kiếm chung rồi mở kết quả | Số tiền không lặp chữ số; ngày nhận dạng dd/mm/yyyy; mở đúng chi tiết | |
| 14 | Quản lý | Mở chi tiết người ở có CCCD | Chỉ Quản lý xem được CCCD; nhật ký ghi lại lần xem | |

## 3. Sau khi triển khai

| # | Việc | Kết quả cần đạt | Kết quả |
|---|---|---|---|
| 1 | Mở trang đăng nhập của bản triển khai | Trang tải xong, không có lỗi trong console | |
| 2 | Đăng nhập bằng một tài khoản demo mỗi vai trò | Vào đúng trang chính, dữ liệu tải được từ API | |
| 3 | Làm thử dòng 5 và dòng 6 của phần 2 | Chạy trọn luồng lập hóa đơn và thu tiền | |
