# 04. Kiến trúc ở mức khái niệm

> Mục 4 của quy trình phân tích. **v0.2, 27/10/2026**.
> **Đã quyết định (D-01)**: ứng dụng **web**, gồm **Next.js** (giao diện), **NestJS** (máy chủ ứng dụng), **PostgreSQL** (CSDL), viết bằng TypeScript [QĐ Q-41, Q-42].
> File này chỉ mô tả thành phần logic, ranh giới, cách giao tiếp và các lựa chọn kiến trúc **bên trong** nền tảng đã chọn. Chưa chọn thư viện, chưa thiết kế chi tiết.

---

## 1. Bức tranh tổng thể

```mermaid
flowchart LR
    subgraph Client[Trình duyệt]
        BO[Back-office<br/>QT, CN, QL, KT]
        TP[Cổng người thuê<br/>tối ưu cho điện thoại]
    end
    subgraph Web[Ứng dụng giao diện<br/>Next.js]
        UI[Trang, form, bảng]
    end
    subgraph API[Máy chủ ứng dụng<br/>NestJS]
        AUTH[Xác thực, phân quyền]
        MOD[Các module nghiệp vụ]
        JOB[Tác vụ định kỳ]
        AUD[Nhật ký]
    end
    DB[(PostgreSQL)]
    MAIL[[Dịch vụ email<br/>Could]]
    BK[[Sao lưu tự động]]

    BO --> UI
    TP --> UI
    UI -->|HTTPS| AUTH
    AUTH --> MOD
    MOD --> DB
    JOB --> DB
    MOD --> AUD --> DB
    JOB -.-> MAIL
    DB -.-> BK
```

**Nguyên tắc**: mọi quy tắc nghiệp vụ và kiểm tra quyền nằm ở **máy chủ ứng dụng**. Giao diện chỉ hiển thị và kiểm tra định dạng cơ bản (NFR-19).

---

## 2. Thành phần logic

| Mã | Thành phần | Trách nhiệm | FR |
|---|---|---|---|
| C1 | Giao diện back-office | Màn hình cho QT, CN, QL, KT | Tất cả FR của nhân viên |
| C2 | Cổng người thuê | Màn hình cho NT, ưu tiên điện thoại | FR-20, FR-41, FR-42 |
| C3 | Xác thực, phân quyền | Đăng nhập, phiên, vai trò, **quyền theo phòng** của người thuê | FR-01…FR-04 |
| C4 | Tài khoản | Tạo, khóa tài khoản; gán vai trò; đặt lại mật khẩu | FR-05…FR-09 |
| C5 | Phòng, người ở | Phòng, trạng thái phòng, người ở, tạm trú | FR-10…FR-16 |
| C6 | Hợp đồng | Tạo, kết thúc hợp đồng; dịch vụ đăng ký | FR-17…FR-20 |
| C7 | Bảng giá, chỉ số | Khoản thu, đơn giá theo hiệu lực, chỉ số công tơ | FR-21, FR-22 |
| C8 | **Hóa đơn** | Kỳ hóa đơn; **tính tiền**; xem trước, phát hành; trạng thái | FR-23…FR-26, FR-28 |
| C9 | **Thanh toán** | Ghi nhận thanh toán, biên lai, số còn nợ | FR-29…FR-31, FR-33 |
| C10 | Yêu cầu, phê duyệt | Vòng đời chung của yêu cầu: điều chỉnh, hủy thanh toán, thay đổi người ở, sửa chữa | FR-14, FR-27, FR-32, FR-42, FR-43 |
| C11 | Báo cáo, thu chi | Công nợ, doanh thu, khoản chi, lợi nhuận, lấp đầy, tìm kiếm, xuất file | FR-34…FR-40 |
| C12 | Thông báo | Thông báo trong ứng dụng; email (Could) | FR-44, FR-45 |
| C13 | Tác vụ định kỳ | Nhắc sắp hạn, báo quá hạn; ẩn dữ liệu cá nhân quá 1 năm. Trạng thái "quá hạn" được tính khi đọc (`08` mục 8) | BR-27, BR-34, BR-37 |
| C14 | Nhật ký | Ghi và tra cứu nhật ký tiền, dữ liệu cá nhân | FR-46, FR-47 |
| C15 | CSDL, sao lưu | Lưu trữ tập trung, ràng buộc toàn vẹn, sao lưu hằng ngày | NFR-07…NFR-13 |

---

## 3. Ranh giới module và phụ thuộc

| Module | Dữ liệu sở hữu (được ghi) | Đọc của module khác | Mức phụ thuộc |
|---|---|---|---|
| C4 Tài khoản | Tài khoản, vai trò | Không | Thấp |
| C5 Phòng, người ở | Phòng, người ở | Hợp đồng (để suy trạng thái phòng) | Thấp |
| C6 Hợp đồng | Hợp đồng, dịch vụ đăng ký | Phòng, người ở; gọi C4 để tạo tài khoản người thuê | Trung bình |
| C7 Bảng giá, chỉ số | Khoản thu, đơn giá, chỉ số | Phòng | Thấp |
| C8 Hóa đơn | Kỳ, hóa đơn, dòng hóa đơn | Hợp đồng, người ở, bảng giá, chỉ số | **Cao** |
| C9 Thanh toán | Thanh toán | Hóa đơn, phiếu điều chỉnh | **Cao** |
| C10 Yêu cầu | Yêu cầu, quyết định duyệt | Gọi C8, C9, C5 để áp dụng kết quả duyệt | Trung bình |
| C11 Báo cáo | Khoản chi | Đọc hầu hết dữ liệu, không ghi dữ liệu của module khác | Trung bình |

**Nguyên tắc ranh giới [Đề xuất]**
1. **Chỉ một module được ghi** mỗi loại dữ liệu. Ví dụ, C10 không trực tiếp sửa thanh toán, mà yêu cầu C9 chuyển thanh toán sang trạng thái đã hủy.
2. **C8 chụp lại** đơn giá, số lượng, số người tại thời điểm tính vào dòng hóa đơn (BR-19). Hóa đơn không đọc lại bảng giá sau khi đã phát hành.
3. **Số còn nợ** của hóa đơn luôn được tính từ một nguồn duy nhất: tổng hóa đơn, điều chỉnh đã duyệt, thanh toán hợp lệ. Tránh lưu ở nhiều nơi rồi bị lệch nhau.

---

## 4. Lựa chọn kiến trúc bên trong nền tảng đã chọn

### 4.1. Một máy chủ nhiều module, hay nhiều dịch vụ nhỏ (microservice)

| Tiêu chí | Một máy chủ chia module | Nhiều dịch vụ |
|---|---|---|
| Phù hợp quy mô (20 phòng, dưới 50 người dùng) | Cao | Thấp, quá mức cần thiết |
| Nhóm mới học lập trình, 4 tuần | Cao | Thấp |
| Giao dịch liên module (phát hành hóa đơn, hủy thanh toán) | Đơn giản: một CSDL, một giao dịch | Phức tạp |
| Giá trị khi phỏng vấn | Tốt, nếu ranh giới module rõ ràng | Tốt, nhưng rủi ro làm dở |

**Khuyến nghị**: **một máy chủ NestJS chia module theo mục 2** (đã chọn khi thiết kế; bản cài đặt có 23 module NestJS, gom theo 13 module thiết kế). Lý do: phù hợp quy mô và năng lực; ranh giới module rõ ràng vẫn thể hiện được kỹ năng thiết kế.

### 4.2. Giao diện gọi thẳng API, hay qua một lớp trung gian ở máy chủ Next.js

| Tiêu chí | Next.js gọi thẳng API NestJS | Máy chủ Next.js làm lớp trung gian |
|---|---|---|
| Đơn giản | Cao | Thấp hơn |
| Ranh giới rõ cho người mới | Cao: giao diện chỉ hiển thị, NestJS giữ toàn bộ nghiệp vụ | Dễ lẫn nghiệp vụ vào phía giao diện |
| Bảo mật | Cần cấu hình chia sẻ tài nguyên khác nguồn (CORS) và bảo vệ phiên đúng cách | Giữ phiên ở phía máy chủ dễ hơn |

**Khuyến nghị**: **gọi thẳng API**, và quy định rõ: **không có quy tắc nghiệp vụ trong Next.js**. Đã chọn khi thiết kế: giao diện gọi thẳng API, phiên bằng cookie HttpOnly, CORS theo danh sách trắng.

### 4.3. Một ứng dụng giao diện chung, hay hai ứng dụng riêng

**Khuyến nghị**: **một ứng dụng Next.js** với hai khu vực, back-office và cổng người thuê, phân theo vai trò sau khi đăng nhập. Lý do: dùng chung đăng nhập và thành phần giao diện; giảm khối lượng triển khai.

---

## 5. Vấn đề xuyên suốt

| Vấn đề | Quy định ở mức kiến trúc |
|---|---|
| Phân quyền | Hai lớp kiểm tra trên máy chủ: (1) theo **vai trò**, (2) theo **quyền sở hữu dữ liệu**, nghĩa là người thuê chỉ truy cập phòng của mình (R-02) |
| Không tự duyệt | Máy chủ chặn người gửi tự duyệt yêu cầu của chính mình (D-16) |
| Giao dịch | Phát hành hóa đơn, ghi nhận thanh toán, áp dụng kết quả duyệt: mỗi thao tác là **một giao dịch CSDL** |
| Ghi đồng thời | Kiểm tra số còn nợ ngay tại thời điểm ghi (T-1) |
| Gửi lại | Ghi nhận thanh toán an toàn khi bị gửi lặp (NFR-10) |
| Tiền | Lưu bằng **số nguyên đồng**; làm tròn chỉ ở tổng hóa đơn (BR-22) |
| Thời gian | Múi giờ thống nhất **Việt Nam (UTC+7)** cho hạn thanh toán, kỳ hóa đơn, "ngày hôm nay" (BR-30) |
| Nhật ký | Ghi trong cùng giao dịch với thao tác tiền (FR-46) |
| Cấu hình, bí mật | Đọc từ biến môi trường, không có trong repo (NFR-21) |

---

## 6. Góc nhìn triển khai (khái niệm)

| Thành phần | Triển khai | Ghi chú |
|---|---|---|
| Next.js | **Vercel** | Môi trường demo cố định để chấm bài |
| NestJS | **Railway** | Gồm cả tác vụ định kỳ C13 |
| PostgreSQL | **Supabase** (chốt 10/11/2026), chỉ dùng làm CSDL; NestJS tự xác thực, không dùng Supabase Auth; bật RLS không policy cho mọi bảng. Gói miễn phí không có sao lưu tự động và tạm dừng sau 7 ngày ít hoạt động, nên cần tác vụ `pg_dump` hằng ngày (chưa làm, xem phần Hiện trạng) | [QĐ Q-43] |
| CI | Chạy kiểm thử tự động, kiểm tra quy ước mã khi có pull request | [QĐ Q-41] |

| Gửi email | **Resend** (US-34) | Khi phát triển và kiểm thử tự động dùng chế độ mock, không gửi thư thật |

**Hiện trạng (21/12/2026)**: đã triển khai giao diện trên Vercel, API trên Railway, CSDL trên Supabase, gửi thư qua Resend. Từ 14/12/2026, CI GitHub Actions chạy lint, tsc, unit test, build, e2e cho mọi pull request và mọi lần push vào `dev`, `main`. Sao lưu tự động ra ngoài Supabase **chưa làm** (R-10, RK-15).
