# Đặc tả Test Case Kiểm thử Hộp đen (Bổ sung): US-29 Người thuê xem hóa đơn và lịch sử thanh toán của phòng mình

> [!NOTE]
> **Tài liệu bổ sung độc lập** cho [`tc-29.md`](./tc-29.md), chuẩn hóa theo cấu trúc bảng của `tc-02.md`, `tc-07.md`, `tc-29.md` và đồng bộ 100% với quyền chỉ xem của `TENANT` cùng logic Backend thực tế trong `next_nest/apis/src/tenant-portal/` (`TEN-02` đến `TEN-05`). Không sửa đè lên `tc-29.md` gốc.
> - **Giả định nghiệp vụ theo Backend**: Công nợ `balance` được tính trên từng hóa đơn (`amountDue - paidAmount`); `Tổng còn phải trả` trên UI là tổng `balance` các hóa đơn thuộc hợp đồng người thuê. Chỉ phiếu điều chỉnh `APPROVED` mới hiển thị trong `TEN-03`; trường `recordedBy` bị ẩn trong `TEN-03` và `TEN-04`; hóa đơn/biên lai phòng khác trả về `404 RESOURCE_NOT_FOUND`.

**Vai trò** [QĐ Q-01]: **QT** Quản trị hệ thống · **CN** Chủ nhà · **QL** Quản lý · **KT** Kế toán · **NT** Người thuê. Một người có thể giữ nhiều vai trò (BR-02).

---

## 1. Dữ liệu nền phục vụ Kiểm thử

* **Ngày hiện tại giả định khi kiểm thử**: `2026-11-20`.
* **E01, E02 (Tài khoản & Vai trò)**:
  * `chunha01` (**CN**), `quanly01` (**QL**), `ketoan01` (**KT**), `nguoithue_p101` (**NT**, phòng `P101`), `nguoithue_p202` (**NT**, phòng `P202`), `nguoithue_p103` (**NT**, phòng `P103` mới thuê, chưa có hóa đơn).
* **E04, E06 (Phòng & Hợp đồng)**:
  * Phòng `P101`: `floor = 1`, `areaM2 = 25`, `listedPrice = 3000000`, hợp đồng `HDG-P101-2026` (`tenantUsername = nguoithue_p101`, `startDate = 2026-09-01`).
  * Phòng `P202`: `floor = 2`, `areaM2 = 28`, `listedPrice = 3500000`, hợp đồng `HDG-P202-2026` (`tenantUsername = nguoithue_p202`).
  * Phòng `P103`: `floor = 1`, `areaM2 = 22`, `listedPrice = 2800000`, hợp đồng `HDG-P103-2026` (`tenantUsername = nguoithue_p103`, mới ký, chưa phát hành hóa đơn).
* **E13, E14 (Hóa đơn & Dòng hóa đơn)** và **E16 (Thanh toán)**:

| Mã HĐ (`E13`) | `roomCode` | `period` | `totalAmount` | `adjustmentTotal` | `paidAmount` | `balance` | `dueDate` | `status` (`E13` / khi đọc) | Giao dịch thanh toán (`E16`) |
|---|---|---|---|---|---|---|---|---|---|
| `HD-202609-P101` | `P101` | `09/2026` | `3530000` | `0` | `3530000` | `0` | `2026-10-05` | `PAID` | `TT-01`: `3530000` đ (`BANK_TRANSFER`, `2026-10-03`, `VALID`) |
| `HD-202610-P101` | `P101` | `10/2026` | `3800000` | `0` | `2000000` | `1800000` | `2026-11-05` | `OVERDUE` (vì `2026-11-20 > 2026-11-05`) | `TT-02`: `2000000` đ (`BANK_TRANSFER`, `2026-11-02`, `VALID`); `TT-03`: `500000` đ (`CASH`, `2026-11-03`, `CANCELLED`) |
| `HD-202610-P202` | `P202` | `10/2026` | `4250000` | `0` | `0` | `4250000` | `2026-11-05` | `OVERDUE` | `TT-04`: `1000000` đ (`CASH`, `2026-11-04`, `VALID`) |

Kỳ `11/2026` mới được Quản lý **xem trước**, chưa phát hành, nên chưa có bản ghi trong `public.invoices`.

---

## 2. Test Case Kiểm thử Hộp đen: Người thuê xem hóa đơn và lịch sử thanh toán (US-29)

**Bảng quyết định cho Người thuê xem hóa đơn và lịch sử thanh toán (US-29)**

| Điều kiện / Kết quả | Rule 1 | Rule 2 | Rule 3 | Rule 4 | Rule 5 | Rule 6 | Rule 7 |
|---|---|---|---|---|---|---|---|
| Tài khoản đăng nhập có vai trò `Người thuê (NT)` | **S** (QL/KT/CN hoặc chưa ĐN) | Đ | Đ | Đ | Đ | Đ | Đ |
| Hóa đơn / Biên lai truy cập thuộc đúng hợp đồng phòng `X` (`BR-07`) | Không xét | **S** (Phòng `Y`) | Đ | Đ | Đ | Đ | Đ |
| Kỳ hóa đơn đã phát hành (có bản ghi trong `E13`) | Không xét | Không xét | **S** (mới xem trước / chưa có) | Đ | Đ | Đ | Không xét |
| Thao tác thực hiện (`Xem DS`, `Xem CT`, `Xem TT/Biên lai`, `Sửa/Xóa`) | Gọi `/me/invoices` | Xem CT HĐ / Biên lai | Xem DS | Xem DS & lọc | Xem CT (`E14`) | Xem TT (`E16`) & Biên lai | **Sửa / Xóa HĐ** |
| **Kết quả** | Từ chối `401`/`403` | Báo không tìm thấy (`404`), ẩn dữ liệu phòng `Y` | Không hiện kỳ xem trước / hiện TB *"Chưa có hóa đơn phát hành"* | Hiện HĐ phòng `X`, tính đúng `Tổng còn phải trả` | Hiện dòng **E14**, chỉ hiện ĐC `APPROVED`, ẩn `recordedBy` | Hiện GD **E16** phòng `X` (ẩn `recordedBy`), GD `CANCELLED` không cộng vào `paidAmount`, xem được biên lai | Từ chối (`403`/`404`), chỉ đọc |

**Các test case kiểm thử hộp đen với Người thuê xem hóa đơn và lịch sử thanh toán (US-29)**

| TC | Vai trò & Tài khoản (`E01/E02`) | Hợp đồng & Phòng (`E06/E04`) | Thao tác / Dữ liệu đầu vào | Thực thể truy vấn (`E13/E14/E16`) | expected outcome | Kết quả | Ghi chú |
|---|---|---|---|---|---|---|---|
| **TC-29-01** | `nguoithue_p101` (NT) | `P101` (`HDG-P101-2026`) | Mở `/me/invoices` (M17) gọi `GET /api/v1/me/invoices` | `E13` (`HD-202609-P101`, `HD-202610-P101`, `HD-202610-P202`) | Chỉ hiển thị 2 hóa đơn của `P101` (`HD-202610-P101` đứng trước `HD-202609-P101`); không có `HD-202610-P202`; hiển thị `Tổng còn phải trả = 1.800.000 ₫` | `[ ]` | Danh sách HĐ & tổng công nợ phòng mình (`TEN-02`, AC-29-01) |
| **TC-29-02** | `nguoithue_p101` (NT) | `P101` (`HDG-P101-2026`) | Chọn `Xem chi tiết` `HD-202610-P101` (`/me/invoices/:id`, M18) | `E13`, `E14`, `E16` | Hiển thị đủ các dòng `lines` đã chụp (Tiền phòng, Điện `1080` đến `1200`, Nước, Dịch vụ); `totalAmount = 3.800.000 ₫`, `paidAmount = 2.000.000 ₫`, `balance = 1.800.000 ₫`; chỉ hiện điều chỉnh `APPROVED`; ẩn `recordedBy`; không có nút Sửa/Xóa | `[ ]` | Chi tiết hóa đơn chỉ đọc (`TEN-03`, AC-29-02) |
| **TC-29-03** | `nguoithue_p101` (NT) | `P101` (`HDG-P101-2026`) | Mở tab `Lịch sử thanh toán` (M19) và bấm `Xem biên lai` của `TT-02` | `E16` (`TT-01`, `TT-02`, `TT-03`) | Hiển thị `TT-01` (`VALID`), `TT-02` (`VALID`) và `TT-03` (`CANCELLED`, không cộng vào `paidAmount`); không trả về `recordedBy`; bấm `Xem biên lai` `TT-02` hiển thị đúng biên lai `TEN-05` | `[ ]` | Lịch sử thanh toán & biên lai (`TEN-04`, `TEN-05`, AC-29-03) |
| **TC-29-04** | `nguoithue_p101` (NT) | `P101` (`HDG-P101-2026`) | Đổi URL/API sang `HD-202610-P202` hoặc biên lai `TT-04` của phòng `P202` | `E13` (`HD-202610-P202`), `E16` (`TT-04`) | Trả về `404 RESOURCE_NOT_FOUND`; giao diện báo *"Không tìm thấy dữ liệu"*; không lộ thông tin phòng `P202` | `[ ]` | Chặn xem hóa đơn & biên lai phòng khác (`TEN-03`, `TEN-05`, AC-29-04) |
| **TC-29-05** | `nguoithue_p101` (NT) | `P101` (`HDG-P101-2026`) | Quản lý đã xem trước kỳ `11/2026` nhưng chưa phát hành; người thuê mở `/me/invoices` | `E13` | Không có hóa đơn kỳ `11/2026`; `Tổng còn phải trả` giữ nguyên `1.800.000 ₫` | `[ ]` | Bản xem trước không hiện với người thuê (US-15, AC-29-01) |
| **TC-29-06** | `nguoithue_p101` (NT) | `P101` (`HDG-P101-2026`) | Gửi API `PUT/PATCH/DELETE` lên `/api/v1/me/invoices/:id` hoặc `/api/v1/invoices/:id` | `E13`, `E14` | Bị từ chối (`403`/`404`); dữ liệu `HD-202610-P101` trong `E13, E14` giữ nguyên | `[ ]` | Quyền chỉ đọc đối với người thuê (BR-07, AC-29-04) |
| **TC-29-07** | `nguoithue_p103` (NT) | `P103` (`HDG-P103-2026`) | Mở `/me/invoices` và tab `Lịch sử thanh toán` | `E13`, `E16` (rỗng) | Hiển thị *"Chưa có hóa đơn phát hành"* và `Tổng còn phải trả = 0 ₫` | `[ ]` | Phòng mới chưa có hóa đơn (BR-27, AC-29-05) |
| **TC-29-08** | `quanly01` (QL) / chưa đăng nhập | Không gắn `TENANT` | Gọi `GET /api/v1/me/invoices` hoặc mở `/me/invoices` | `E13` | Chưa đăng nhập: `401` / chuyển về `/login`. Vai trò `QL`/`KT`/`CN` không có `TENANT`: bị từ chối `403 FORBIDDEN` | `[ ]` | Phân quyền endpoint `/me/*` (`TEN-02`, AC-29-04) |
| **TC-29-09** | `nguoithue_p101` (NT) | `P101` (`HDG-P101-2026`) | Lọc danh sách hóa đơn theo `status = OVERDUE` hoặc `PAID` trên `/me/invoices` | `E13` | Lọc `OVERDUE` chỉ trả về `HD-202610-P101` (khi `today > dueDate`); lọc `PAID` chỉ trả về `HD-202609-P101` | `[ ]` | Lọc trạng thái hóa đơn (`TEN-02`, AC-29-06) |

---

## 3. Chú giải và điểm cần xác nhận

Xem mục 1 và mục 3 của [`us-29-tenant-billing.md`](../detailed/us-29-tenant-billing.md) và mục 4 của [`us-29.md`](../detailed/us-29.md).

---

## 4. Kết quả kiểm thử Unit Test ngày 10/12/2026

- **File unit test:** `next_nest/apis/test/tenant-billing.spec.ts` (gọi API qua HTTP với TenantPortalModule, pipe kiểm tra dữ liệu thật, chạy câu SQL thật trên PGlite).
- **Lệnh chạy:** `pnpm test -- test/tenant-billing.spec.ts`
- **Kết quả:** **PASS (8/8 test cases)**, theo đúng số TC của tài liệu này:
  - TC-29-01: `TEN-02` chỉ trả hóa đơn của phòng `P101`, mới nhất trước, số dư đúng.
  - TC-29-02: `TEN-03` trả chi tiết dòng hóa đơn, chỉ có điều chỉnh đã duyệt, ẩn người ghi nhận.
  - TC-29-03: `TEN-04` trả lịch sử thanh toán (kèm giao dịch đã hủy, ẩn người ghi nhận); `TEN-05` trả biên lai.
  - TC-29-04: hóa đơn, biên lai của phòng khác nhận 404.
  - TC-29-06: người thuê không gọi được thao tác sửa, xóa hóa đơn.
  - TC-29-07: phòng chưa có hóa đơn trả danh sách rỗng.
  - TC-29-08: chưa đăng nhập nhận 401, vai trò khác người thuê nhận 403.
  - TC-29-09: lọc trạng thái `PAID` chỉ trả `HD-202609-P101`.
- **File unit test thứ hai:** `next_nest/apis/test/us-29-tenant-privacy.spec.ts`. Dùng `test/support/auth-app.ts` (đăng nhập, phiên, `RoleGuard` thật) thêm `TenantPortalModule`, chạy câu SQL thật trên PGlite. Phòng `P101` có hóa đơn kỳ 10 còn nợ 1.800.000; kỳ 11 đã lên lịch, chưa phát hành; người ở cùng phòng `Lê Văn C` có CCCD, ngày sinh, SĐT, quê quán.
- **Lệnh chạy:** `pnpm test -- test/us-29-tenant-privacy.spec.ts`
- **Kết quả:** **PASS (2/2 test cases)**:
  - TC-29-05: Quản lý xem trước kỳ 11 (`P101` sẵn sàng) nhưng không phát hành; người thuê chỉ thấy `HD-202610-P101`, tổng còn nợ vẫn 1.800.000; CSDL không có hóa đơn kỳ 11.
  - Thông tin người cùng phòng (TC-29-07 của `tc-29.md`): `GET /api/v1/me/room` trả 2 người ở, mỗi người chỉ có `fullName`, `isPrimary`; phản hồi không chứa CCCD, ngày sinh, SĐT, quê quán của `Lê Văn C`.
- **Kiểm tra độ nhạy (file thứ hai):** trả đủ thông tin người ở ở `GET /api/v1/me/room` thì test báo lỗi; đã khôi phục mã nguồn.
