# CSDL trên Supabase

Lược đồ theo `report/db/db.md`: 31 bảng (29 bảng nghiệp vụ, 2 bảng kỹ thuật), PostgreSQL 17. Mọi bảng bật RLS, không có policy; NestJS kết nối bằng vai trò `postgres`, không dùng Supabase Auth.

| File | Nội dung |
|---|---|
| `migrations/20261118100000_init_schema.sql` | Bảng, khóa, ràng buộc UK, CK, chỉ mục; không giao thời gian hợp đồng (IR-01) |
| `migrations/20261118100100_integrity_triggers.sql` | Trigger quy tắc liên bảng; tự tính số còn nợ của hóa đơn |
| `migrations/20261118100200_security_rls.sql` | Bật RLS, thu hồi quyền của `anon`, `authenticated` |
| `migrations/20261118100300_system_data.sql` | Một dòng `building_settings`, khoản thu "Tiền phòng" |
| `migrations/20261123100000_sessions_note_login_ip.sql` | Bảng `user_sessions` (refresh token), `contracts.note`, `login_attempts` theo tên đăng nhập và IP |
| `migrations/20261130100000_rename_building_ashes.sql` | Đổi tên tòa nhà thành ASHES |
| `migrations/20261201100000_invoice_refunds.sql` | Hoàn tiền trả thừa (BR-39): bảng `invoice_refunds`, cột `refunded_amount`, `refund_due`, trạng thái `OVERPAID`, thanh toán `CREDIT`; trigger tính tiền mới (IR-08, IR-13) |
| `migrations/20261202100000_rent_cycle.sql` | Đóng tiền phòng theo chu kỳ (BR-26): cột `rent_cycle_months` của hợp đồng và lần gia hạn, loại hóa đơn `RENT_CYCLE` có `coverage_from`, `coverage_to`, hóa đơn do tác vụ định kỳ lập không có người lập (IR-14) |
| `migrations/20261202200000_meter_replacements.sql` | Thay công tơ, công tơ quay vòng về 0 (Q-51): bảng `meter_replacements` (Quản lý lập, Chủ nhà duyệt), dòng chỉ số lưu bản chép phiếu đã duyệt, CK-09 và cột `consumption` tính theo hai công tơ (IR-15) |
| `migrations/20261204100000_notification_email_captures.sql` | Email thông báo (US-34): bảng `notification_email_captures`, mỗi thông báo tối đa một thư, không cấp quyền đọc cho `anon`, `authenticated` |
| `migrations/20261209100000_notification_email_delivery.sql` | Gửi thư qua Resend (US-34): cột `delivery_status` (`MOCK`, `PENDING`, `SENT`, `FAILED`), `attempts`, `provider_message_id`, `last_error`, `sent_at` của `notification_email_captures` |
| `migrations/20261211100000_withdraw_pending_approvals.sql` | Rút lại phiếu còn chờ duyệt: trạng thái `WITHDRAWN` cho phiếu điều chỉnh, yêu cầu hủy thanh toán, phiếu thay công tơ, người đóng phiếu là chính người gửi; phiếu thay công tơ đã rút không còn giữ chỗ |
| `migrations/20261211200000_refund_cancellations.sql` | Hủy phiếu hoàn tiền qua yêu cầu và duyệt: trạng thái phiếu hoàn (`VALID`, `PENDING_CANCELLATION`, `CANCELLED`), bảng `refund_cancellation_requests`; phiếu cấn trừ bị hủy thì thanh toán `CREDIT` đi kèm hủy theo |
| `migrations/20261211300000_approval_notifications.sql` | Thông báo duyệt phiếu trong ứng dụng: loại `APPROVAL_REQUESTED` gửi người có quyền duyệt (trừ người gửi), `APPROVAL_DECIDED` gửi người gửi khi có kết quả; thư vẫn chỉ gửi người thuê |
| `seed.sql` | Tài khoản mẫu cho môi trường phát triển (mật khẩu `ashes1234`); chỉ `db reset` chạy, `db push` không chạy. CSDL thật tạo quản trị viên đầu tiên bằng `pnpm admin:create` (xem `apis/README.md`) |

Đẩy lên Supabase:

```bash
cd next_nest
npx supabase login
npx supabase link --project-ref <mã dự án>
npx supabase db push
```

Chuỗi kết nối lấy ở Project Settings > Database, đặt trong biến môi trường của `apis`, không đưa vào mã nguồn.

## Lỗi CSDL sang mã lỗi API

Trigger báo SQLSTATE `P0001`, `message` là mã lỗi API dùng nguyên; riêng `DELETE_NOT_ALLOWED`, `IMMUTABLE_RECORD`, `DEPOSIT_EXCEEDED`, `METER_REPLACEMENT_MISMATCH` là lỗi lập trình, trả `INTERNAL_ERROR`.

| Ràng buộc | Mã lỗi API |
|---|---|
| `contracts_period_overlap` | `CONTRACT_PERIOD_OVERLAP` |
| `users_username_uk` | `USERNAME_TAKEN` |
| `rooms_code_uk` | `ROOM_CODE_TAKEN` |
| `contracts_contract_number_uk` | `CONTRACT_NUMBER_TAKEN` |
| `charge_types_name_uk` | `CHARGE_NAME_TAKEN` |
| `charge_types_active_meter_uk` | `METER_TYPE_IN_USE` |
| `charge_prices_type_effective_uk` | `PRICE_EFFECTIVE_DATE_TAKEN` |
| `billing_periods_period_uk` | `PERIOD_ALREADY_EXISTS` |
| `invoices_room_period_uk` | Phòng vào `skipped` với `ALREADY_ISSUED` (BIL-05) |
| `invoices_settlement_uk` | `CONTRACT_ALREADY_ENDED` |
| `payment_cancellation_requests_pending_uk` | `CANCELLATION_ALREADY_PENDING` |
| `expense_categories_name_uk` | `CATEGORY_NAME_TAKEN` |
| `meter_replacements_active_uk` | `METER_REPLACEMENT_EXISTS` |
| `refund_cancellation_requests_pending_uk` | `REFUND_CANCELLATION_ALREADY_PENDING` |
| CHECK khác | `VALIDATION_ERROR` |

Các quy tắc CSDL không tự kiểm tra (người đứng tên không rời đi khi hợp đồng còn hiệu lực, người thuê chỉ đọc 30 ngày, chỉ số cũ của kỳ, tính dòng hóa đơn và thanh lý) do `apis` làm trong cùng giao dịch.
