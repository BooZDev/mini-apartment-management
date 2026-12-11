# 11 – Ghi chú thiết kế API

> Phần tách ra từ `report/api/API-Specification.md` ngày 09/11/2026, để tài liệu API chỉ còn nội dung về API. Mã endpoint (`PAY-01`…) và cụm "mục x" trong các bảng dưới là của tài liệu API.

---

## 1. Endpoint → story, mức ưu tiên

| Mã | Story | Mức |
|---|---|---|
| AUTH-01 | US-01 | Must |
| AUTH-02 | US-01 | Must |
| AUTH-03 | US-01 | Must |
| AUTH-04 | US-02 | Must |
| AUTH-05 | US-01 | Must |
| USR-01 | US-04 | Must |
| USR-02 | US-04 | Must |
| USR-03 | US-04 | Must |
| USR-04 | US-04 | Must |
| USR-05 | US-04 | Must |
| USR-06 | US-04 | Must |
| USR-07 | US-04 | Must |
| USR-08 | US-05 | Should |
| USR-09 | US-03 | Should |
| ROOM-01 | US-06 | Must |
| ROOM-02 | US-06 | Must |
| ROOM-03 | US-06 | Must |
| ROOM-04 | US-06 | Must |
| CTR-01 | US-07 | Must |
| CTR-02 | US-07, US-21 | Must |
| CTR-03 | US-07 | Must |
| CTR-04 | US-09, US-21 | Should |
| CTR-05 | Đề xuất | Should |
| CTR-06 | US-07 | Must |
| CTR-07 | US-09, US-21 | Should |
| CTR-08 | US-09, US-21 | Should |
| CTR-09 | US-07 | Must |
| OCC-01 | US-08 | Must |
| OCC-02 | US-08 | Must |
| OCC-03 | US-08 | Must |
| OCC-04 | US-08, US-11 | Must |
| OCC-05 | US-08 | Must |
| OCC-06 | US-12 | Could |
| CHG-01 | US-13 | Must |
| CHG-02 | US-13 | Must |
| CHG-03 | US-13 | Must |
| CHG-04 | US-13 | Must |
| CHG-05 | US-13 | Must |
| CHG-06 | Đề xuất | Should |
| MTR-01 | US-14 | Must |
| MTR-02 | US-14 | Must |
| MTR-03 | US-14 | Must |
| MTR-04 | US-14 | Must |
| MTR-05 | US-14 | Must |
| MTR-06 | US-14 | Must |
| MTR-07 | US-14 | Must |
| BIL-01 | US-15 | Must |
| BIL-02 | US-15 | Must |
| BIL-03 | US-15 | Must |
| BIL-04 | US-15 | Must |
| BIL-05 | US-15 | Must |
| BIL-06 | US-16 | Should |
| BIL-07 | US-16 | Should |
| BIL-08 | US-15 | Must |
| BIL-09 | US-15 | Must |
| SET-01 | US-15 | Must |
| SET-02 | US-15 | Must |
| INV-01 | US-15, US-22 | Must |
| INV-02 | US-15, US-18 | Must |
| ADJ-01 | US-17 | Should |
| ADJ-02 | US-17 | Should |
| ADJ-03 | US-17 | Should |
| ADJ-04 | US-17 | Should |
| ADJ-05 | US-17 | Should |
| PAY-01 | US-18 | Must |
| PAY-02 | US-18 | Must |
| PAY-03 | US-18 | Must |
| PAY-04 | US-19 | Should |
| PAY-05 | US-20 | Should |
| PAY-06 | US-20 | Should |
| PAY-07 | US-20 | Should |
| PAY-08 | US-20 | Should |
| PAY-09 | US-20 | Should |
| REF-01 | US-20, US-21 | Should |
| REF-02 | US-20, US-21 | Should |
| REF-03 | US-20, US-21 | Should |
| REF-04 | US-20 | Should |
| REF-05 | US-20 | Should |
| REF-06 | US-20 | Should |
| REF-07 | US-20 | Should |
| REF-08 | US-20 | Should |
| RPT-01 | US-22 | Must |
| RPT-02 | US-23 | Must |
| RPT-03 | US-25 | Should |
| RPT-04 | US-26 | Should |
| RPT-05 | US-28 | Could |
| EXP-01 | US-24 | Should |
| EXP-02 | US-24 | Should |
| EXP-03 | US-24 | Should |
| EXP-04 | US-24 | Should |
| SRCH-01 | US-27 | Should |
| TEN-01 | US-29 | Must |
| TEN-02 | US-29 | Must |
| TEN-03 | US-29 | Must |
| TEN-04 | US-29 | Must |
| TEN-05 | US-19 | Should |
| TEN-06 | US-30 | Should |
| TEN-07 | US-10, US-31 | Should |
| TEN-08 | US-10, US-31 | Should |
| REQ-01 | US-10, US-31 | Should |
| REQ-02 | US-10, US-31 | Should |
| REQ-03 | US-10 | Should |
| REQ-04 | US-10 | Should |
| REQ-05 | US-31 | Should |
| NTF-01 | US-32 | Should |
| NTF-02 | US-32 | Should |
| NTF-03 | US-32 | Should |
| AUD-01 | US-33 | Should |
| SYS-01 | Đề xuất (RK-15) | Must |

---

## 2. Ánh xạ Acceptance Criteria → endpoint

Dùng để viết test case API (Sprint 1, việc 2.10). Số AC theo `report/us/detailed/` (cập nhật 10/11/2026) và `AcceptanceCriteria.md`. Cột *Kết quả mong đợi* ghi mã HTTP và mã lỗi hoặc giá trị cần kiểm tra.

| AC | Endpoint | Kết quả mong đợi |
|---|---|---|
| AC-01-01 | AUTH-01 | 200; `roles` gồm `MANAGER` |
| AC-01-02 | AUTH-01 | 401 `INVALID_CREDENTIALS` |
| AC-01-03 | AUTH-01 | 401 `INVALID_CREDENTIALS`, cùng thông báo như AC-01-02 |
| AC-01-04 | AUTH-01 | 400 `VALIDATION_ERROR` (giao diện chặn trước khi gửi) |
| AC-01-05 | AUTH-01 | 403 `ACCOUNT_LOCKED` (hợp đồng kết thúc quá 30 ngày) |
| AC-01-06 | AUTH-01, AUTH-03 | `roles` gồm `OWNER` và `MANAGER` |
| AC-01-07 | Mọi endpoint cần đăng nhập | 401 `UNAUTHENTICATED` |
| AC-01-08 | CTR-02 với TENANT | 403 `FORBIDDEN` |
| AC-01-09 | AUTH-01, TEN-02, TEN-07 | Đăng nhập được, `status = READ_ONLY`; TEN-02 trả 200; TEN-07 trả 403 `TENANT_READ_ONLY` |
| AC-01-10 | AUTH-01 | Lần 6 trả 429 `TOO_MANY_LOGIN_ATTEMPTS` |
| AC-02-01 | AUTH-04, AUTH-01 | 204; đăng nhập bằng mật khẩu mới được 200, mật khẩu cũ trả 401 |
| AC-02-02 | AUTH-04 | 400 `WRONG_CURRENT_PASSWORD` |
| AC-02-03 | AUTH-04 | 400 `VALIDATION_ERROR` |
| AC-02-04 | Giao diện | Ô xác nhận không khớp thì giao diện không gửi yêu cầu |
| AC-02-05 | AUTH-04 | 400 `WEAK_PASSWORD` với 7 ký tự hoặc không có chữ số; 8 ký tự có chữ và số được 204 |
| AC-02-06 | AUTH-04 | 400 `WEAK_PASSWORD` |
| AC-02-07 | AUTH-04 | 401 `UNAUTHENTICATED` |
| AC-02-08 | AUTH-04 | Không có tham số tài khoản; chỉ đổi được mật khẩu của người gọi |
| AC-04-01 | USR-02 | 201; `roles` gồm `MANAGER`, `ACCOUNTANT` |
| AC-04-02 | USR-02 | 409 `USERNAME_TAKEN` |
| AC-04-03 | USR-02 | 403 `FORBIDDEN` |
| AC-06-01 | ROOM-02 | 201; `status = VACANT` |
| AC-06-02 | ROOM-02 | 409 `ROOM_CODE_TAKEN` |
| AC-06-03 | ROOM-02, ROOM-04 | 400 `VALIDATION_ERROR`; tầng 0 và giá niêm yết 0 vẫn hợp lệ |
| AC-06-04 | ROOM-04 | Gửi `status`: 400 `READ_ONLY_FIELD`; đặt bảo trì khi có HĐ hiệu lực hoặc sắp hiệu lực: 409 `ROOM_HAS_ACTIVE_CONTRACT` |
| AC-06-05 | ROOM-04 | 200; `listedPrice`, `isUnderMaintenance` đã đổi |
| AC-06-06 | ROOM-02, ROOM-04 | 403 `FORBIDDEN` |
| AC-07-01 | CTR-02, ROOM-03 | 201; có `tenantAccount`, `initialReadings`; phòng `OCCUPIED` |
| AC-07-02 | CTR-02 | Bắt đầu 15/11: 409 `CONTRACT_PERIOD_OVERLAP`; bắt đầu 01/12: 201 |
| AC-07-03 | CTR-02 | 400; `details` có `endDate`, `END_BEFORE_START` |
| AC-07-04 | CTR-02 | 400; `details` liệt kê đúng trường thiếu |
| AC-07-05 | CTR-02, ROOM-03 | 201; hợp đồng `UPCOMING`; phòng `VACANT` đến ngày bắt đầu, từ ngày đó `OCCUPIED` |
| AC-07-06 | CTR-02, BIL-04, BIL-05 | 201; phòng `OCCUPIED` ngay; kỳ đã phát hành cho phòng khác vẫn phát hành được cho phòng này |
| AC-07-07 | CTR-06 | Chưa có hóa đơn: 200; đã có hóa đơn, đổi `startDate`, `monthlyRent` hoặc `initialReadings`: 409 `CONTRACT_HAS_INVOICE` |
| AC-07-08 | CTR-02, CTR-06 | 403 `FORBIDDEN` với ACCOUNTANT, TENANT |
| AC-07-09 | CTR-09, CTR-02 | CTR-09 gợi ý `0912345678.2` khi `0912345678` đã có; CTR-02 với tên đã có: 409 `USERNAME_TAKEN`; tên có hậu tố `.2`: 201, tài khoản và người ở mới |
| AC-08-01 | OCC-02, BIL-04 | 201; người mới chỉ được tính từ kỳ sau |
| AC-08-02 | OCC-02 | 400; `details` có trường thiếu, `REQUIRED` |
| AC-08-03 | OCC-02 | Sai định dạng: 400 `INVALID_FORMAT`; trùng người đang ở: 409 `ID_NUMBER_TAKEN`; trùng người đã rời đi, không giao thời gian: 201 |
| AC-08-04 | OCC-05, BIL-04 | 200; kỳ 2026-12 không tính người đã rời |
| AC-08-05 | OCC-01, OCC-03, TEN-01 | KT: danh sách không có `phone`, `idNumber`, OCC-03 trả 403; NT: chỉ có `fullName`; QL xem OCC-03 thì ghi nhật ký `PERSONAL_DATA_VIEWED` |
| AC-08-06 | OCC-02 | Vào ở đúng ngày người cùng CCCD rời đi: 201; vào ở trước đó một ngày: 409 `ID_NUMBER_TAKEN` |
| AC-09-01 | CTR-07 | 200; `endDate` mới, `tenantUserId` không đổi, `renewals` có 1 dòng |
| AC-09-02 | CTR-07 | 409 `CONTRACT_PERIOD_OVERLAP` |
| AC-09-03 | CTR-07, BIL-04 | Kỳ 2026-11: tiền phòng 3.000.000; kỳ 2026-12: 3.200.000 |
| AC-09-04 | CTR-08, CTR-04 | `totalAmount` 1.459.000; `deposit.applied` 1.459.000, `deposit.refund` 1.541.000; hợp đồng `ENDED` |
| AC-09-05 | CTR-04, RPT-01 | Cấn trừ 3.000.000; `remainingDebt` 1.309.000; công nợ của hợp đồng 1.309.000 |
| AC-09-06 | CTR-04 | 400 `VALIDATION_ERROR`, `code = FINAL_READING_REQUIRED` ở chỉ số nước |
| AC-09-07 | CTR-08 | `uncoveredFrom` `null`; chỉ một dòng điện 34.560, `totalAmount` 35.000 |
| AC-09-08 | CTR-04 | `settlementInvoice` `null`; `deposit.refund` 3.000.000 |
| AC-10-01 | TEN-07 | 201; `status = PENDING`; người ở chưa đổi |
| AC-10-02 | REQ-03 | 200; `status = APPROVED`; người ở mới có trong OCC-01; có thông báo `REQUEST_PROCESSED` |
| AC-10-03 | TEN-07 | 400 `VALIDATION_ERROR` |
| AC-10-04 | REQ-03 | 409 `PRIMARY_TENANT_CANNOT_MOVE_OUT`; yêu cầu vẫn `PENDING` |
| AC-10-05 | OCC-02, TEN-07 | NT gọi OCC-02: 403; MOVE_OUT người phòng khác: 404; QL gọi TEN-07: 403 |
| AC-10-06 | REQ-04, REQ-03 | Thiếu phản hồi: 400; có phản hồi: 200 `REJECTED`; duyệt yêu cầu đã xử lý: 409 `REQUEST_ALREADY_PROCESSED` |
| AC-10-07 | TEN-07 | 403 `TENANT_READ_ONLY` |
| AC-11-01 | OCC-04 | 200; `residenceRegistrationStatus = REGISTERED`; nhật ký `OCCUPANT_UPDATED` |
| AC-11-02 | Danh mục endpoint | Không có endpoint cấp tạm trú |
| AC-11-03 | OCC-04 | 403 `FORBIDDEN` với ACCOUNTANT |
| AC-11-04 | TEN-01 | `occupants` chỉ có `fullName`, `isPrimary` |
| AC-13-01 | CHG-02 | 201 |
| AC-13-02 | CHG-05, INV-02, BIL-04, CHG-06 | 201; hóa đơn kỳ 2026-11 không đổi; kỳ 2026-12 dùng giá mới; xóa giá đã dùng: 409 `PRICE_IN_USE` |
| AC-13-03 | CHG-02 | 400; "Hãy nhập vào 1 tên khoản thu hợp lệ!" |
| AC-13-04 | CHG-02, CHG-05 | 400; "Hãy nhập vào số tiền hợp lệ!"; đơn giá 0 vẫn hợp lệ |
| AC-13-05 | CHG-02, CHG-05 | Trùng tên: 409 `CHARGE_NAME_TAKEN`; trùng ngày hiệu lực: 409 `PRICE_EFFECTIVE_DATE_TAKEN` |
| AC-13-06 | CHG-02, CHG-03, CHG-05 | 403 `FORBIDDEN` |
| AC-14-01 | MTR-01, MTR-02 | 200; `consumption` đúng; MTR-01 thấy chỉ số mới; kỳ đầu của hợp đồng có `previousReading` bằng chỉ số bàn giao |
| AC-14-02 | MTR-02 | 400 `VALIDATION_ERROR` |
| AC-14-03 | MTR-02 | 400; `READING_DECREASED` |
| AC-14-04 | MTR-02 | Chưa khóa: 200, cập nhật bản ghi cũ; đã khóa: 409 `METER_READING_LOCKED` |
| AC-14-05 | MTR-02 | Phòng trống: 409 `ROOM_NOT_OCCUPIED`; KT, NT: 403 |
| AC-14-06 | MTR-02 | 404 `PERIOD_NOT_FOUND` |
| AC-15-01 | BIL-04, BIL-05 | Mỗi phòng đang thuê một hóa đơn `UNPAID`, có `dueDate` |
| AC-15-02 | BIL-04 | P101: `subtotal` 3.978.400, `roundingAmount` -400, `totalAmount` 3.978.000 |
| AC-15-03 | BIL-04 | P102, P103 không có trong `rooms` |
| AC-15-04 | BIL-04, BIL-05 | P104 `SKIPPED`, `MISSING_METER_READING`; phòng khác vẫn phát hành |
| AC-15-05 | BIL-05 | P101 nằm trong `skipped`, `ALREADY_ISSUED`; không có hóa đơn thứ hai |
| AC-15-06 | BIL-04, INV-01 | Sau xem trước, INV-01 không có hóa đơn mới |
| AC-15-07 | CHG-05, INV-02 | Hóa đơn kỳ 2026-11 không đổi |
| AC-15-08 | OCC-02, BIL-04 | "Vệ sinh" kỳ 2026-11: 2; kỳ 2026-12: 3 |
| AC-15-09 | BIL-04, BIL-05 | 403 với ACCOUNTANT, TENANT |
| AC-15-10 | BIL-02, BIL-05 | Hóa đơn có `billingDate` 25/11/2026, `dueDate` 05/12/2026 |
| AC-15-11 | BIL-02 | 400; `DUE_BEFORE_BILLING` |
| AC-15-12 | BIL-02 | 403 với vai trò không phải ACCOUNTANT |
| AC-15-13 | BIL-04 | P102: tiền phòng 1.100.000, wifi 36.667, vệ sinh 11.000 (`daysCharged` 11, `daysInPeriod` 30); `totalAmount` 1.430.000 |
| AC-18-01 | PAY-01 | 201; hóa đơn `PAID`; có `receiptNumber` |
| AC-18-02 | PAY-01 (2 lần) | `PARTIALLY_PAID`, `balance` 1.978.000; rồi `PAID` |
| AC-18-03 | PAY-01 | 201; `method = BANK_TRANSFER`, `payer.name` đúng tên đã nhập |
| AC-18-04 | PAY-01 | 400; "Vui lòng nhập khoản nộp hợp lí!" |
| AC-18-05 | PAY-01 | 409 `INVOICE_ALREADY_PAID` |
| AC-18-06 | PAY-01 | 409 `AMOUNT_EXCEEDS_BALANCE` |
| AC-18-07 | PAY-01 | 400; `DATE_IN_FUTURE` |
| AC-18-08 | PAY-01 | 201 với hóa đơn `OVERDUE`; sau đó `PAID` |
| AC-18-09 | PAY-01 (2 yêu cầu đồng thời, khác `Idempotency-Key`) | Một 201, một 409 `INVOICE_ALREADY_PAID` |
| AC-18-10 | INV-02 | `amountDue` 3.778.000 |
| AC-18-11 | PAY-01 | 403 `FORBIDDEN` với TENANT |
| AC-22-01 | RPT-01 | Dòng P101, P105; P105 `hasOverdue = true` |
| AC-22-02 | RPT-01 `overdueOnly=true` | Chỉ P105 |
| AC-22-03 | RPT-01 | `data` rỗng |
| AC-22-04 | RPT-01, INV-02 | Ngày 11/11, hóa đơn hạn 10/11 còn nợ có `status = OVERDUE` |
| AC-22-05 | PAY-07, RPT-01 | P101 xuất hiện lại với `totalBalance` 2.000.000 |
| AC-22-06 | RPT-01, TEN-02 | RPT-01 trả 403 với TENANT; TEN-02 chỉ có hóa đơn P101 |
| AC-23-01 | RPT-02 | Tháng 2026-11: `totalCollected` 50.000.000 |
| AC-23-02 | RPT-02 | `totalCollected` 0 |
| AC-29-01 | TEN-02 | Chỉ hóa đơn của P101; không có kỳ chưa phát hành |
| AC-29-02 | TEN-03 | 200; `lines` đã chụp, `balance` đúng |
| AC-29-03 | TEN-04 | Có cả thanh toán `CANCELLED`, không cộng vào `paidAmount` |
| AC-29-04 | TEN-03, INV-02 | Hóa đơn của P202: 404; INV-02 với TENANT: 403 |
| AC-29-05 | TEN-02, TEN-04 | `data` rỗng |
| AC-29-06 | TEN-01 | `occupants` không có `idNumber`, `dateOfBirth`, `phone` |

**Bổ sung cho mọi endpoint `/me/…` và mọi endpoint nhân viên** (RK-01): mỗi endpoint có ít nhất một test case "người thuê phòng A truy cập dữ liệu phòng B" và một test case "người thuê gọi endpoint của nhân viên".

---

## 3. Quyết định thiết kế và điểm cần xác nhận

### 3.1. Quyết định thiết kế đề xuất trong tài liệu này

| ID | Quyết định | Lý do | Ảnh hưởng nếu đổi |
|---|---|---|---|
| API-D01 | Phiên bằng cookie `HttpOnly` thay vì token lưu ở trình duyệt | Mã của trang không đọc được phiên, giảm hậu quả của lỗi chèn mã (RK-06) | Nhóm chốt 10/11/2026 |
| API-D02 | Người thuê dùng nhóm `/me/…`; truy cập dữ liệu phòng khác trả `404` | Không cần tham số phòng, giảm rủi ro RK-01; không lộ dữ liệu có tồn tại | Test case AC-29-02 kiểm tra `404` thay vì `403` |
| API-D03 | `OVERDUE` tính khi đọc | Luôn đúng, không phụ thuộc tác vụ định kỳ (`08-FeasibilityAndIssues.md` mục 8) | – |
| API-D04 | Đơn giá của kỳ = đơn giá có `effectiveFrom` muộn nhất không sau ngày chốt | Khớp AC-13-01, AC-15-07. Giá đổi giữa tháng áp dụng từ kỳ sau | Nhóm đã xác nhận (API-Q6) |
| API-D05 | Ngày chốt = ngày muộn hơn giữa ngày đầu tháng thu và ngày bắt đầu hợp đồng; không phụ thuộc ngày thu | Khớp AC-15-08, AC-08-04: người ở thêm giữa tháng tính từ kỳ sau; hợp đồng bắt đầu giữa tháng dùng ngày bắt đầu làm ngày chốt | Q-49 đã chốt: tháng đầu tính theo ngày ở (API-D21) |
| API-D06 | Khoản thu có cờ `isMandatory`; khoản không bắt buộc chỉ áp khi hợp đồng đăng ký | Phân biệt điện, nước, vệ sinh (mọi phòng) với wifi, gửi xe (tùy phòng) | Nhóm đã đồng ý; đã ghi vào BR-17, E08 |
| API-D07 | Ghi chỉ số theo lô: lưu tất cả hoặc không lưu dòng nào | Đơn giản, dễ kiểm thử; QL sửa dòng lỗi rồi gửi lại | – |
| API-D08 | Quản lý chỉ đặt lại mật khẩu cho tài khoản người thuê | Tránh Quản lý chiếm tài khoản nhân viên khác | Đã chốt 23/11/2026; đã ghi vào BR-06 |
| API-D09 | CCCD chỉ trả ở OCC-03, mỗi lần xem đều ghi nhật ký | Giảm lộ dữ liệu cá nhân (RK-02); nhật ký có ý nghĩa | – |
| API-D10 | `Idempotency-Key` bắt buộc với ghi nhận thanh toán | NFR-10, RK-08 | – |
| API-D11 | CCCD không trùng với người ở khác có **thời gian ở giao nhau**, thay cho "người ở chưa bị ẩn" (I-11) | Người thuê cũ quay lại, hoặc chuyển phòng, vẫn nhập được hợp đồng | Nhóm đã đồng ý; đã sửa I-11 |
| API-D12 | Công nợ tính theo **hợp đồng**, hiển thị theo phòng | Nợ thuộc người đứng tên; phòng có thể đã đổi người thuê | Nhóm đã đồng ý; đã ghi vào US-22, BR-32 |
| API-D13 | `UPCOMING`, `ACTIVE` và trạng thái phòng tính khi đọc theo `startDate` | Luôn đúng, không phụ thuộc tác vụ định kỳ, giống API-D03 | – |
| API-D14 | Kiểm tra **thời gian hợp đồng không giao nhau** thay vì "phòng đã có hợp đồng hiệu lực" | Hợp đồng giấy của người thuê mới có thể nhập trước khi người cũ trả phòng | I-03 đã đổi theo |
| API-D15 | Cho sửa hợp đồng đã nhập (CTR-06); sau khi có hóa đơn khóa `startDate`, `monthlyRent` | Nhập lại từ bản giấy nên dễ sai; hóa đơn đã phát hành phải giữ nguyên | – |
| API-D16 | `billingDate` chỉ để ghi nhận và in trên hóa đơn; không tự phát hành, không chặn phát hành | Quản lý vẫn xem trước rồi phát hành (US-15) | Muốn tự phát hành hoặc nhắc Quản lý thì thêm tác vụ định kỳ |
| API-D17 | Một bộ thiết lập lịch thu cho cả tòa (SET-01, SET-02) | Hệ thống quản lý một tòa (BR-10) | Nhiều tòa thì gắn thiết lập theo tòa |
| API-D18 | Chủ nhà được duyệt cùng Quản lý (ADJ-03, ADJ-04, PAY-07, PAY-08) | Đã chặn tự duyệt, nên tòa chỉ có một Quản lý vẫn phải có người duyệt (R-04) | Đã ghi vào BR-25, BR-31 |
| API-D19 | Chỉ đọc 30 ngày áp dụng cho mọi hợp đồng kết thúc, tính từ `endedOn`, tính khi đọc | Không phụ thuộc việc đã trả hết nợ hay chưa; không cần tác vụ định kỳ | – |
| API-D20 | Chỉ số bàn giao nhập cùng hợp đồng (CTR-02), là chỉ số cũ của kỳ đầu | Người thuê mới chỉ trả phần dùng từ lúc nhận phòng, không gánh phần dùng khi phòng trống; số có sẵn trên biên bản bàn giao | Phần dùng của người cũ từ lần ghi cuối đến lúc trả phòng chưa tính (tính ở hóa đơn thanh lý, API-D22) |
| API-D22 | Thanh lý khi kết thúc hợp đồng (CTR-04, CTR-08): hóa đơn thanh lý riêng (`invoiceType = SETTLEMENT`), chỉ số trả phòng lưu ở hợp đồng, tiền cọc cấn trừ bằng thanh toán `DEPOSIT` | Đúng cách chủ nhà chốt điện nước, trừ cọc khi trả phòng; giữ nguyên một hóa đơn tháng mỗi phòng mỗi kỳ | Nhóm chốt 18/11/2026 (Q-48) |
| API-D23 | Số phải trả, đã trả, còn nợ, trạng thái hóa đơn do CSDL tự tính bằng trigger; máy chủ không ghi | Một nguồn duy nhất, không sót ở ba thao tác tiền (thanh toán, hủy, điều chỉnh); chặn thu vượt khi ghi đồng thời | Nhóm chốt 18/11/2026 |
| API-D21 | Tháng đầu của hợp đồng tính tiền phòng và khoản cố định theo số ngày ở; dòng hóa đơn ghi `daysCharged`, `daysInPeriod` | Công bằng với người vào giữa tháng, đúng cách nhiều nhà cho thuê ghi trong hợp đồng (Q-49) | Trả phòng giữa tháng tính theo ngày ở hóa đơn thanh lý (API-D22) |
| API-D24 | Đóng trước nhiều kỳ (Q-56, BR-26): hóa đơn tiền phòng theo chu kỳ là loại riêng `RENT_CYCLE`, không thuộc kỳ tháng, lập ở CTR-02 và bởi tác vụ định kỳ; chu kỳ tính riêng trong từng đoạn của hợp đồng (đoạn gốc, mỗi lần gia hạn); hoàn tiền phòng khi kết thúc sớm bằng phiếu điều chỉnh rồi phiếu hoàn tiền (API-D25) | Theo khuôn hóa đơn thanh lý nên kỳ tháng giữ nguyên quy trình; kỳ tháng có thể chưa được lên lịch lúc cần lập (5 ngày trước chu kỳ) | Gắn hóa đơn chu kỳ vào kỳ tháng thì phải bỏ ràng buộc mỗi phòng một hóa đơn mỗi kỳ. Chốt 01/12/2026 |
| API-D25 | Hoàn tiền trả thừa (BR-39): phiếu điều chỉnh giảm được làm số phải trả nhỏ hơn số đã trả; hóa đơn thành `OVERPAID` với `refundDue`; phiếu hoàn tiền (REF-01) trả lại người thuê hoặc cấn trừ sang hóa đơn còn nợ khác của cùng hợp đồng bằng thanh toán `CREDIT`; doanh thu RPT-02 trừ tiền trả lại | Trước đây trigger chặn mọi phiếu làm số phải trả nhỏ hơn số đã trả và khoản cấn trừ cọc không hủy được, nên hóa đơn đã trả đủ có sai sót không có cách sửa (kiểm chứng ngày 01/12/2026). Một cơ chế dùng chung cho mọi loại hóa đơn, gồm cả hoàn tiền phòng của BR-26 | Phiếu hoàn tiền chưa có thao tác hủy; cần thì làm theo khuôn hủy thanh toán (PAY-05 đến PAY-08). Chốt 01/12/2026 |
| API-D26 | Rút lại phiếu còn chờ duyệt (Q-61): `POST .../withdraw` cho phiếu điều chỉnh, yêu cầu hủy thanh toán, phiếu thay công tơ, yêu cầu hủy phiếu hoàn; trạng thái mới `WITHDRAWN`; người khác người gửi nhận `NOT_REQUESTER` | Sửa nhầm ngay mà không chờ người duyệt từ chối; giữ dấu vết như phiếu bị từ chối | – |
| API-D27 | Hủy phiếu hoàn tiền qua yêu cầu (Q-62, BR-39): bảng `refund_cancellation_requests`, duyệt, từ chối như hủy thanh toán; duyệt hủy phiếu cấn trừ thì hủy luôn thanh toán `CREDIT` ở hóa đơn được cấn trừ | Phiếu hoàn không sửa, không xóa; cùng quy trình với hủy thanh toán để dễ học | – |
| API-D28 | Thông báo duyệt phiếu (Q-63): `APPROVAL_REQUESTED` cho người có quyền duyệt (trừ người gửi), `APPROVAL_DECIDED` cho người gửi; ghi trong cùng giao dịch với thao tác | Phiếu không bị bỏ quên khi tòa có nhiều người duyệt | – |

### 3.2. Điểm đã được nhóm trả lời (09/11/2026)

| ID | Câu hỏi | Trả lời | Áp dụng ở |
|---|---|---|---|
| API-Q1 | Tiền phòng, điện nước thu theo tháng nào, ngày nào? | Kế toán lên lịch tháng thu, ngày thu; không nhất thiết cuối tháng, tùy từng tòa | BIL-02, BIL-08, SET-01, SET-02 |
| API-Q2 | Chỉ số công tơ ban đầu của hợp đồng mới lấy ở đâu? | Chọn cách B (10/11/2026): nhập chỉ số bàn giao khi nhập hợp đồng; kỳ đầu của hợp đồng lấy số này làm chỉ số cũ | CTR-02, CTR-06, MTR-01, MTR-02 |
| API-Q3 | Người thuê cũ ký hợp đồng mới dùng tài khoản nào? | Tạo tài khoản mới | CTR-02 |
| API-Q4 (D-16) | Người giữ nhiều vai trò có được tự duyệt phiếu của chính mình không? | Không. Quản lý khác hoặc Chủ nhà duyệt | ADJ-03, PAY-07 |
| API-Q4 (D-17) | Người thuê trả phòng mà còn nợ thì khóa tài khoản khi nào? | Chỉ đọc thêm 30 ngày rồi khóa | CTR-04, AUTH-01, TEN-07, USR-09 |
| API-Q5 | Hợp đồng có ngày bắt đầu trong tương lai? | Phòng chỉ chuyển "đang thuê" từ ngày bắt đầu | CTR-02, ROOM-01…04, BIL-04 |
| API-Q6 | Đơn giá có hiệu lực giữa tháng? | Theo mặc định: áp dụng từ kỳ sau | BIL-04 |
| API-Q7 | Mã chuyển khoản có bắt buộc không? | Không | PAY-01 |
| API-Q8 | Có lưu ảnh chụp hợp đồng giấy trên hệ thống không? | Không lưu | Không có endpoint tải lên |
| – | Lưu ý của nhóm: hợp đồng ký giấy trước, Quản lý mới thêm lên web | Hệ thống nhập lại hợp đồng đã ký: có số hợp đồng, ngày ký; cho phép nhập muộn; cho sửa lỗi nhập | CTR-02, CTR-06 |

Không còn câu hỏi nào đang mở ở tài liệu này.

---

## 4. Truy vết

### 4.1. Nhóm giao diện (IF) → endpoint

| IF | Endpoint |
|---|---|
| IF-01 Xác thực | AUTH-01…AUTH-04 |
| IF-02 Tài khoản | USR-01…USR-09 |
| IF-03 Phòng | ROOM-01…ROOM-04 |
| IF-04 Hợp đồng | CTR-01…CTR-07 |
| IF-05 Người ở | OCC-01…OCC-06 |
| IF-06 Bảng giá | CHG-01…CHG-06 |
| IF-07 Chỉ số | MTR-01, MTR-02 |
| IF-08 Hóa đơn | BIL-01…BIL-08, SET-01, SET-02, INV-01, INV-02 |
| IF-09 Điều chỉnh | ADJ-01…ADJ-04 |
| IF-10 Thanh toán | PAY-01…PAY-08 |
| IF-11 Báo cáo, thu chi, tìm kiếm | RPT-01…RPT-05, EXP-01…EXP-04, SRCH-01 |
| IF-12 Yêu cầu của người thuê | TEN-01…TEN-08, REQ-01…REQ-05 |
| IF-13 Thông báo, nhật ký | NTF-01…NTF-03, AUD-01, SYS-01 |

### 4.2. Story Must → endpoint

| Story | Endpoint | Sprint |
|---|---|---|
| US-01 Đăng nhập | AUTH-01, AUTH-02, AUTH-03 | 2 |
| US-02 Đổi mật khẩu | AUTH-04 | 2 |
| US-04 Tạo tài khoản nhân viên | USR-01…USR-07 | 2 |
| US-06 Quản lý phòng | ROOM-01…ROOM-04 | 2 |
| US-07 Nhập hợp đồng đã ký giấy | CTR-01…CTR-03, CTR-06 | 2 |
| US-08 Người ở | OCC-01…OCC-05 | 2 |
| US-13 Bảng giá | CHG-01…CHG-05 | 2 |
| US-14 Chỉ số | MTR-01, MTR-02 | 3 |
| US-15 Lập hóa đơn theo lịch thu | BIL-01…BIL-05, BIL-08, SET-01, SET-02, INV-01, INV-02 | 3 |
| US-18 Ghi nhận thanh toán | PAY-01…PAY-03 | 3 |
| US-22 Công nợ | RPT-01 | 3 |
| US-23 Doanh thu | RPT-02 | 3 |
| US-29 Người thuê xem hóa đơn | TEN-01…TEN-04 | 3 |

Ngoài ra SYS-01 (kiểm tra máy chủ) làm ngay từ Sprint 2 để phục vụ triển khai.

### 4.3. Bốn luồng của học phần

| Luồng | Endpoint chính |
|---|---|
| (1) Đăng nhập | AUTH-01 |
| (2) Tạo khoản thu | CHG-02, CHG-05, BIL-02, BIL-04, BIL-05 |
| (3) Thu phí | PAY-01 |
| (4) Thống kê | RPT-01, RPT-02 |
