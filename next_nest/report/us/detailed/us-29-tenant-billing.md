# Đặc tả Bổ sung User Story & Acceptance Criteria: US-29 Người thuê xem hóa đơn và lịch sử thanh toán của phòng mình

> [!NOTE]
> **Tài liệu bổ sung độc lập** đối chiếu với [`us-29.md`](./us-29.md), Mockup **M17 đến M19**, [`API-Specification.md`](../../api/API-Specification.md) và mã nguồn Backend thực tế trong `next_nest/apis/src/tenant-portal/` (`TEN-02` đến `TEN-05`). Không sửa đè lên `us-29.md` gốc.

**Vai trò** [QĐ Q-01]: **QT** Quản trị hệ thống · **CN** Chủ nhà · **QL** Quản lý · **KT** Kế toán · **NT** Người thuê. Một người có thể giữ nhiều vai trò (BR-02).

---

## 1. Giả định & Đối chiếu Nghiệp vụ theo Backend thực tế (`next_nest/apis/src/`)

Mọi điểm nghiệp vụ chưa chốt chi tiết trong mô tả gốc được bám sát 100% logic đã cài đặt trong `TenantPortalController`, `TenantPortalService`, `InvoicesService`, `invoice-view.ts` và `payment-view.ts`:

1. **Phạm vi dữ liệu gắn với phiên đăng nhập (`user.tenant.contractId`)**:
   - Các endpoint `GET /api/v1/me/invoices` (`TEN-02`), `GET /api/v1/me/invoices/:invoiceId` (`TEN-03`), `GET /api/v1/me/payments` (`TEN-04`), `GET /api/v1/me/payments/:paymentId/receipt` (`TEN-05`) đều bảo vệ bằng `@Roles(Role.TENANT)` và tự động lấy `contractId` từ `user.tenant.contractId`. Không nhận `contractId` hay `roomId` từ query/body.
   - Nếu tài khoản không có thông tin `user.tenant`, hệ thống trả `404 RESOURCE_NOT_FOUND`.
   - Hóa đơn trả về bao gồm cả `MONTHLY`, `SETTLEMENT` (hóa đơn thanh lý) và `RENT_CYCLE`.
2. **Công nợ (`balance`) & Trạng thái hóa đơn (`E13`)**:
   - Backend theo dõi `balance` trên **từng hóa đơn**: `balance = max(amountDue - (paidAmount - refundedAmount), 0)` (đặc tả mục 4.3), trong đó `amountDue = totalAmount + adjustmentTotal` (chỉ tính phiếu điều chỉnh `APPROVED`), `paidAmount` chỉ cộng các giao dịch `VALID` / `PENDING_CANCELLATION`, **không** cộng giao dịch `CANCELLED`, còn `refundedAmount` là tiền trả thừa đã hoàn (REF-01).
   - Trên màn hình **M17 / M19**, chỉ số **"Tổng còn phải trả"** được tổng hợp bằng tổng `balance` của các hóa đơn thuộc hợp đồng người thuê.
   - Trạng thái `OVERDUE` được tính động khi đọc: `i.balance > 0 AND today > i.due_date`.
   - Bản xem trước hóa đơn (chưa phát hành) không lưu trong `public.invoices`, nên `TEN-02` chỉ trả về các hóa đơn đã phát hành.
3. **Ẩn thông tin nội bộ & Bảo mật theo phòng (`BR-07`)**:
   - Truy cập `TEN-03` hoặc `TEN-05` với `invoiceId`/`paymentId` thuộc hợp đồng/phòng khác trả về `404 RESOURCE_NOT_FOUND` (không trả `403` để tránh lộ sự tồn tại dữ liệu phòng khác).
   - `TEN-03` chỉ trả về `adjustments` có `status = 'APPROVED'` (ẩn phiếu chờ duyệt hoặc bị từ chối).
   - `TEN-03` và `TEN-04` gọi `toPayment(..., { hideRecordedBy: true })` và `toRefund(..., { hideRecordedBy: true })` để ẩn trường `recordedBy` (người thu/người lập phiếu).
   - Người thuê chỉ có quyền đọc (`GET`); mọi thao tác tạo/sửa/xóa hóa đơn hoặc thanh toán đều bị từ chối ở tầng API (`403 FORBIDDEN` hoặc không tồn tại endpoint cho `TENANT`).

---

## 2. Đối chiếu Giao diện Mockup M17 đến M19 & Endpoint API

| Màn hình | Route Next.js (Mới) | Endpoint API sử dụng | Nội dung hiển thị chính |
|---|---|---|---|
| **M17 · Hóa đơn của tôi** | `/me/invoices` (Tab `Hóa đơn`) | `GET /api/v1/me/invoices` (`TEN-02`) | Thẻ tổng quan `Tổng còn phải trả`, hạn thanh toán gần nhất, bộ lọc trạng thái (`UNPAID`, `PARTIALLY_PAID`, `OVERDUE`, `PAID`, `OVERPAID`), bảng hóa đơn sắp xếp kỳ mới nhất lên đầu (`-billingDate`), nút `Xem chi tiết`, trạng thái rỗng *"Chưa có hóa đơn phát hành"*. |
| **M18 · Chi tiết hóa đơn** | `/me/invoices/[invoiceId]` | `GET /api/v1/me/invoices/:invoiceId` (`TEN-03`) | 4 thẻ tóm tắt (`Còn phải trả`, `Hạn thanh toán`, `Tổng tiền hóa đơn`, `Đã thanh toán`), bảng kê dòng hóa đơn `invoice_lines` (chỉ số điện/nước cũ đến mới, đơn giá chốt, thành tiền), phiếu điều chỉnh đã duyệt (`APPROVED`), lịch sử thanh toán của hóa đơn, phiếu hoàn tiền trả thừa (`refunds`, hiện khi có phiếu hoặc `refundDue > 0`; cách hoàn, ngày, người nhận, mã giao dịch, hóa đơn được cấn trừ khi `OFFSET`), nút `In phiếu báo tiền` (`window.print()`). |
| **M19 · Lịch sử thanh toán** | `/me/invoices?tab=payments` (Tab `Lịch sử thanh toán`) | `GET /api/v1/me/payments` (`TEN-04`) + `GET /api/v1/me/payments/:paymentId/receipt` (`TEN-05`) | Danh sách giao dịch (`receiptNumber`, `paidOn`, `amount`, `method`, `invoiceCode`, `status`), giao dịch `CANCELLED` gạch ngang/gắn nhãn `Đã hủy` và không tính vào `paidAmount`, nút `Xem biên lai` mở dialog biên lai (`TEN-05`). |

---

## 3. Ma trận Acceptance Criteria Bổ sung (Đối chiếu `us-29.md`)

| AC ID | Loại | Given | When | Then | API / Quy tắc |
|---|---|---|---|---|---|
| **AC-29-01** | Happy Path (Danh sách hóa đơn & tổng công nợ) | Người thuê `nguoithue_p101` (`HDG-P101-2026`) có `HD-202609-P101` (`balance = 0`, `PAID`) và `HD-202610-P101` (`balance = 1.800.000`, `PARTIALLY_PAID`); kỳ `11/2026` chưa phát hành; phòng `P202` có `HD-202610-P202` | Mở `/me/invoices` (M17) | Chỉ hiển thị 2 hóa đơn của `P101`, `HD-202610-P101` đứng trước `HD-202609-P101`; không có kỳ `11/2026` và không có `HD-202610-P202`; hiển thị `Tổng còn phải trả = 1.800.000 ₫` | `TEN-02`; BR-07, BR-27, US-15 |
| **AC-29-02** | Happy Path (Chi tiết hóa đơn đã chụp & điều chỉnh duyệt) | `nguoithue_p101` đang ở danh sách hóa đơn | Chọn `Xem chi tiết` `HD-202610-P101` (`/me/invoices/:id`, M18) | Hiển thị đủ các dòng `lines` đã chụp (Tiền phòng, Điện `1080` đến `1200`, Nước, Dịch vụ), chỉ hiển thị `adjustments` có `status = 'APPROVED'`, `totalAmount`, `paidAmount`, `balance`, `dueDate`, `status`; không có nút Sửa/Xóa | `TEN-03`; I-09, BR-07 |
| **AC-29-03** | Happy Path (Lịch sử thanh toán & Biên lai) | `P101` có `TT-01` (`VALID`), `TT-02` (`VALID`), `TT-03` (`CANCELLED`) | Mở tab `Lịch sử thanh toán` (M19) và bấm `Xem biên lai` ở `TT-02` | Hiển thị đủ 3 giao dịch (không lộ `recordedBy`); `TT-03` gắn nhãn `Đã hủy` (`CANCELLED`) và không cộng vào `paidAmount`; bấm `Xem biên lai` `TT-02` mở đúng biên lai `TEN-05` | `TEN-04`, `TEN-05`; BR-29, BR-31 |
| **AC-29-04** | Bảo mật & Phân quyền theo phòng | `nguoithue_p101` đang đăng nhập, hoặc tài khoản vai trò khác (`MANAGER`/`ACCOUNTANT`/`OWNER`) gọi `/api/v1/me/invoices` | Truy cập `/me/invoices/:id_P202` hoặc gọi `PUT/DELETE` lên hóa đơn; hoặc vai trò không phải `TENANT` gọi `/me/invoices` | Hóa đơn/biên lai phòng khác trả `404` (*"Không tìm thấy dữ liệu"*); vai trò khác `TENANT` bị từ chối `403`; yêu cầu sửa/xóa bị từ chối (`403`/`404`), dữ liệu không đổi | `TEN-02..05`; BR-07 |
| **AC-29-05** | Alternative (Chưa có hóa đơn phát hành) | Hợp đồng mới của phòng chưa có hóa đơn nào trong `public.invoices` | Mở `/me/invoices` và tab `Lịch sử thanh toán` | Hiển thị thông báo *"Chưa có hóa đơn phát hành"* và `Tổng còn phải trả = 0 ₫` | `TEN-02`, `TEN-04`; BR-27 |
| **AC-29-06** | Trạng thái quá hạn tính động (`OVERDUE`) | Hóa đơn có `balance > 0` và `dueDate < today` (VD: `2026-10-05` khi hôm nay là `2026-11-20`) | Người thuê mở danh sách hoặc chi tiết hóa đơn | Trạng thái hiển thị là `Quá hạn` (`OVERDUE`) | `TEN-02`, `TEN-03`; `invoice-view.ts` |
