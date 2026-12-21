# Thiết kế cơ sở dữ liệu

> **CSDL**: PostgreSQL trên Supabase, chỉ dùng làm CSDL; NestJS kết nối trực tiếp, không dùng Supabase Auth. Mọi bảng bật RLS, không có policy.
> **Sao lưu**: chạy `pg_dump` ra ngoài Supabase trước các mốc quan trọng, chưa tự động hằng ngày (gói miễn phí không tự sao lưu và tạm dừng dự án sau 7 ngày ít hoạt động).
> **Quy ước**: thời gian `TIMESTAMPTZ`, ngày nghiệp vụ theo `Asia/Ho_Chi_Minh`; tiền là số nguyên đồng. Số còn nợ, trạng thái hóa đơn do trigger tính (IR-08).
> **Mã nguồn**: `supabase/migrations/`.

---

## Phần I. Phân tích dữ liệu mức khái niệm (Data Analysis)

### 1. Danh mục Thực thể (`E01` đến `E20`)

| Mã | Thực thể | Bảng | Ý nghĩa |
|---|---|---|---|
| **E01** | Tài khoản | `users`, `user_sessions` | Tài khoản nhân viên và người thuê; khóa tay lưu ở cột, chế độ chỉ đọc của người thuê tính khi đọc; mỗi lần đăng nhập là một phiên |
| **E02** | Vai trò | `user_roles` | Một tài khoản nhân viên có nhiều vai trò; tài khoản người thuê chỉ có `TENANT` |
| **E03** | Cấu hình tòa nhà | `building_settings` | Một dòng: tên tòa, lịch thu mặc định, quy tắc làm tròn 1.000 đ |
| **E04** | Phòng | `rooms` | Mã, tầng, diện tích, giá niêm yết, cờ bảo trì; trạng thái trống, đang thuê suy ra từ hợp đồng |
| **E05** | Người ở | `occupants` | Thông tin cá nhân, CCCD, tình trạng tạm trú; người đứng tên gắn với tài khoản người thuê |
| **E06** | Hợp đồng | `contracts`, `contract_renewals` | Hợp đồng nhập từ bản giấy: thời hạn, giá thuê, tiền cọc, chỉ số bàn giao, thanh lý; các lần gia hạn |
| **E07** | Người ở theo hợp đồng | `contract_occupants` | Thời gian ở của từng người theo hợp đồng, người đứng tên |
| **E08** | Khoản thu | `charge_types` | Danh mục khoản thu và cách tính; bắt buộc hoặc đăng ký thêm |
| **E09** | Đơn giá | `charge_prices` | Đơn giá theo ngày hiệu lực; đã dùng trong hóa đơn thì không sửa, xóa |
| **E10** | Dịch vụ đăng ký | `contract_services` | Khoản thu không bắt buộc mà hợp đồng đăng ký, theo khoảng kỳ |
| **E11** | Chỉ số công tơ, thay công tơ | `meter_readings`, `meter_replacements` | Chỉ số điện, nước của phòng theo kỳ; khóa sau khi phát hành hóa đơn. Phiếu thay công tơ hoặc công tơ quay vòng về 0, Chủ nhà duyệt |
| **E12** | Kỳ hóa đơn, khoản phát sinh | `billing_periods`, `extra_charges` | Lịch thu của kỳ do Kế toán đặt; khoản phát sinh chờ phát hành |
| **E13** | Hóa đơn | `invoices` | Hóa đơn tháng (`HD-YYYYMM-<phòng>`), hóa đơn thanh lý (`TL-YYYYMMDD-<phòng>`) và hóa đơn tiền phòng thu trước theo chu kỳ (`TP-YYYYMMDD-<phòng>`); số tiền, số còn nợ, trạng thái |
| **E14** | Dòng hóa đơn | `invoice_lines` | Giá trị chụp lại lúc phát hành, không tính lại khi bảng giá đổi |
| **E15** | Phiếu điều chỉnh | `invoice_adjustments` | Tăng, giảm số phải trả của hóa đơn, phải được người khác duyệt |
| **E16** | Thanh toán, yêu cầu hủy, phiếu hoàn tiền | `payments`, `payment_cancellation_requests`, `invoice_refunds`, `refund_cancellation_requests` | Lần nộp tiền và biên lai (`BL-YYYYMM-xxxx`), cấn trừ tiền cọc, cấn trừ tiền trả thừa; hủy phải được duyệt; phiếu hoàn tiền trả thừa (`PH-YYYYMM-xxxx`), hủy phiếu hoàn cũng phải được duyệt |
| **E17** | Yêu cầu người thuê | `tenant_requests` | Yêu cầu thay đổi người ở (chờ duyệt) hoặc sửa chữa |
| **E18** | Loại chi, khoản chi | `expense_categories`, `expenses` | Chi phí vận hành để tính lợi nhuận |
| **E19** | Thông báo | `notifications`, `notification_email_captures` | Thông báo trong ứng dụng: người thuê nhận thông báo hóa đơn, kết quả yêu cầu; nhân viên nhận phiếu cần duyệt và kết quả duyệt. Thư email chỉ chép từ thông báo của người thuê |
| **E20** | Nhật ký | `audit_logs` | Thao tác về tiền, hợp đồng, tài khoản, xem và xuất CCCD; chỉ thêm |

Bảng kỹ thuật: `idempotency_keys` (chống gửi lặp), `login_attempts` (đăng nhập sai).

---

## Phần II. Sơ đồ thực thể liên kết (ERD)

```mermaid
erDiagram
    users ||--|{ user_roles : "has (E01-E02)"
    users ||--o{ user_sessions : "logs in (E01)"
    users |o--o| occupants : "linked to (E01-E05)"
    rooms ||--o{ contracts : "leased via (E04-E06)"
    occupants ||--o{ contracts : "primary tenant (E05-E06)"
    users ||--o{ contracts : "tenant account (E01-E06)"
    contracts ||--|{ contract_occupants : "includes (E06-E07)"
    contracts ||--o{ contract_renewals : "renewed by (E06)"
    occupants ||--o{ contract_occupants : "resides in (E05-E07)"
    charge_types ||--o{ charge_prices : "priced over time (E08-E09)"
    contracts ||--o{ contract_services : "subscribes (E06-E10)"
    charge_types ||--o{ contract_services : "optional service (E08-E10)"
    rooms ||--o{ meter_readings : "records (E04-E11)"
    rooms ||--o{ meter_replacements : "meter replaced (E04-E11)"
    meter_replacements |o--o| meter_readings : "applied to (E11)"
    billing_periods ||--o{ extra_charges : "has draft extra (E12)"
    rooms ||--o{ extra_charges : "incurs (E04-E12)"
    contracts ||--o{ extra_charges : "under (E06-E12)"
    billing_periods ||--o{ invoices : "generates (E12-E13)"
    rooms ||--o{ invoices : "billed to (E04-E13)"
    contracts ||--o{ invoices : "billed under (E06-E13)"
    invoices ||--|{ invoice_lines : "contains (E13-E14)"
    charge_types |o--o{ invoice_lines : "snapshot of (E08-E14)"
    invoices ||--o{ invoice_adjustments : "adjusted by (E13-E15)"
    invoices ||--o{ payments : "paid by (E13-E16)"
    occupants |o--o{ payments : "paid by occupant (E05-E16)"
    payments ||--o{ payment_cancellation_requests : "cancellation requested (E16)"
    invoices ||--o{ invoice_refunds : "overpayment refunded (E13-E16)"
    invoices |o--o{ invoice_refunds : "offset target (E13-E16)"
    payments |o--o| invoice_refunds : "credit of offset (E16)"
    invoice_refunds ||--o{ refund_cancellation_requests : "cancellation requested (E16)"
    rooms ||--o{ tenant_requests : "submitted for (E04-E17)"
    contracts ||--o{ tenant_requests : "under contract (E06-E17)"
    users ||--o{ tenant_requests : "submits / handles (E01-E17)"
    expense_categories ||--o{ expenses : "categorizes (E18)"
    users ||--o{ notifications : "receives (E01-E19)"
    notifications ||--o| notification_email_captures : "sent by email (E19)"
    users |o--o{ audit_logs : "performs (E01-E20)"

    users {
        uuid id PK
        varchar username UK
        varchar password_hash
        varchar full_name
        varchar phone
        varchar email
        varchar status "ACTIVE | LOCKED"
        boolean must_change_password
        integer session_version
        timestamptz last_login_at
        timestamptz created_at
        timestamptz updated_at
    }

    user_roles {
        uuid user_id PK, FK
        varchar role PK "SYSTEM_ADMIN | OWNER | MANAGER | ACCOUNTANT | TENANT"
        uuid assigned_by FK
        timestamptz assigned_at
    }

    building_settings {
        smallint id PK "Always 1"
        varchar building_name
        varchar address
        smallint default_billing_day "1..31"
        smallint default_payment_term_days "0..60"
        integer rounding_unit "1000"
        varchar rounding_mode "NEAREST"
        uuid updated_by FK
        timestamptz updated_at
    }

    rooms {
        uuid id PK
        varchar code UK
        smallint floor
        numeric area_m2
        bigint listed_price
        boolean is_under_maintenance
        text note
        timestamptz created_at
        timestamptz updated_at
    }

    occupants {
        uuid id PK
        varchar full_name
        date date_of_birth
        varchar gender "MALE | FEMALE | OTHER"
        varchar hometown
        varchar id_number "12 digits"
        varchar phone
        varchar email
        varchar residence_registration_status "NOT_REGISTERED | REGISTERED"
        uuid user_id UK, FK
        boolean is_anonymized
        timestamptz anonymized_at
        text note
        timestamptz created_at
        timestamptz updated_at
    }

    contracts {
        uuid id PK
        uuid room_id FK
        varchar contract_number
        date signed_on
        uuid primary_occupant_id FK
        uuid tenant_user_id FK
        date start_date
        date end_date
        bigint monthly_rent
        smallint rent_cycle_months "1..12"
        bigint deposit
        integer initial_electricity_reading
        integer initial_water_reading
        date ended_on
        text end_note
        integer final_electricity_reading
        integer final_water_reading
        bigint deposit_refund_amount
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }

    contract_renewals {
        uuid id PK
        uuid contract_id FK
        varchar addendum_number
        date signed_on
        date previous_end_date
        date new_end_date
        bigint monthly_rent
        smallint rent_cycle_months "null: giữ chu kỳ cũ"
        date effective_from
        text note
        uuid created_by FK
        timestamptz created_at
    }

    contract_occupants {
        uuid id PK
        uuid contract_id FK
        uuid occupant_id FK
        boolean is_primary
        varchar relationship_to_primary
        date move_in_date
        date move_out_date
        text note
    }

    charge_types {
        uuid id PK
        varchar name UK
        varchar calculation_method "CONTRACT_RENT | METER | PER_PERSON | PER_ROOM | PER_VEHICLE | MANUAL"
        varchar meter_type "ELECTRICITY | WATER | null"
        varchar unit
        boolean is_mandatory
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    charge_prices {
        uuid id PK
        uuid charge_type_id FK
        bigint unit_price
        date effective_from
        boolean is_used
        uuid created_by FK
        timestamptz created_at
    }

    contract_services {
        uuid id PK
        uuid contract_id FK
        uuid charge_type_id FK
        integer quantity
        char from_period "YYYY-MM"
        char to_period "YYYY-MM | null"
        timestamptz updated_at
    }

    meter_readings {
        uuid id PK
        uuid room_id FK
        varchar meter_type "ELECTRICITY | WATER"
        char period "YYYY-MM"
        integer previous_reading
        integer current_reading
        integer consumption "generated"
        boolean is_locked
        uuid recorded_by FK
        timestamptz recorded_at
        uuid replacement_id FK "null"
        integer replaced_old_final "null"
        integer replaced_new_start "null"
    }

    meter_replacements {
        uuid id PK
        uuid room_id FK
        varchar meter_type "ELECTRICITY | WATER"
        date replaced_on
        char period "YYYY-MM"
        integer old_final_reading
        integer new_start_reading
        text reason
        varchar status "PENDING | APPROVED | REJECTED | WITHDRAWN"
        uuid requested_by FK
        timestamptz requested_at
        uuid decided_by FK "null"
        timestamptz decided_at "null"
        text decision_note "null"
    }

    billing_periods {
        uuid id PK
        char period UK "YYYY-MM"
        date billing_date
        date due_date
        uuid created_by FK
        timestamptz created_at
    }

    extra_charges {
        uuid id PK
        uuid period_id FK
        uuid room_id FK
        uuid contract_id FK
        varchar description
        bigint amount
        text note
        uuid created_by FK
        timestamptz created_at
    }

    invoices {
        uuid id PK
        varchar code UK "HD-YYYYMM-Pxxx | TL-YYYYMMDD-Pxxx | TP-YYYYMMDD-Pxxx"
        varchar invoice_type "MONTHLY | SETTLEMENT | RENT_CYCLE"
        uuid period_id FK "null khi SETTLEMENT, RENT_CYCLE"
        uuid room_id FK
        uuid contract_id FK
        varchar primary_tenant_name
        date billing_date
        date due_date
        date coverage_from "chỉ khi RENT_CYCLE"
        date coverage_to "chỉ khi RENT_CYCLE"
        bigint subtotal
        integer rounding_amount
        bigint total_amount
        bigint adjustment_total
        bigint amount_due
        bigint paid_amount
        bigint refunded_amount
        bigint balance
        bigint refund_due
        varchar status "UNPAID | PARTIALLY_PAID | PAID | OVERPAID"
        uuid issued_by FK
        timestamptz issued_at
    }

    invoice_lines {
        uuid id PK
        uuid invoice_id FK
        uuid charge_type_id FK
        varchar description
        varchar calculation_method
        integer quantity
        varchar unit
        bigint unit_price
        bigint amount
        integer previous_reading
        integer current_reading
        smallint days_charged
        smallint days_in_period
        smallint sort_order
    }

    invoice_adjustments {
        uuid id PK
        uuid invoice_id FK
        bigint amount "!= 0"
        text reason
        varchar status "PENDING | APPROVED | REJECTED | WITHDRAWN"
        uuid requested_by FK
        timestamptz requested_at
        uuid decided_by FK
        timestamptz decided_at
        text decision_note
    }

    payments {
        uuid id PK
        varchar receipt_number UK "BL-YYYYMM-xxxx"
        uuid invoice_id FK
        bigint amount "> 0"
        varchar method "CASH | BANK_TRANSFER | DEPOSIT | CREDIT"
        varchar reference_code
        uuid payer_occupant_id FK
        varchar payer_name
        date paid_on
        text note
        varchar status "VALID | PENDING_CANCELLATION | CANCELLED"
        uuid recorded_by FK
        timestamptz recorded_at
        timestamptz cancelled_at
        text cancel_reason
    }

    invoice_refunds {
        uuid id PK
        varchar refund_number UK "PH-YYYYMM-xxxx"
        uuid invoice_id FK
        bigint amount "> 0"
        varchar method "CASH | BANK_TRANSFER | OFFSET"
        uuid target_invoice_id FK "chỉ khi OFFSET"
        uuid credit_payment_id FK "chỉ khi OFFSET"
        varchar recipient_name "null khi OFFSET"
        varchar reference_code
        date refunded_on
        text note
        varchar status "VALID | PENDING_CANCELLATION | CANCELLED"
        timestamptz cancelled_at "null"
        text cancel_reason "null"
        uuid recorded_by FK
        timestamptz recorded_at
    }
    refund_cancellation_requests {
        uuid id PK
        uuid refund_id FK
        text reason
        varchar status "PENDING | APPROVED | REJECTED | WITHDRAWN"
        uuid requested_by FK
        timestamptz requested_at
        uuid decided_by FK
        timestamptz decided_at
        text decision_note
    }

    payment_cancellation_requests {
        uuid id PK
        uuid payment_id FK
        text reason
        varchar status "PENDING | APPROVED | REJECTED | WITHDRAWN"
        uuid requested_by FK
        timestamptz requested_at
        uuid decided_by FK
        timestamptz decided_at
        text decision_note
    }

    tenant_requests {
        uuid id PK
        varchar type "OCCUPANT_CHANGE | MAINTENANCE"
        uuid room_id FK
        uuid contract_id FK
        varchar title
        text description
        varchar occupant_change_action "ADD | MOVE_OUT | UPDATE | null"
        uuid target_occupant_id FK
        jsonb proposed_data
        date move_out_date
        varchar status
        uuid submitted_by FK
        timestamptz submitted_at
        uuid handled_by FK
        timestamptz handled_at
        text response_note
    }

    expense_categories {
        uuid id PK
        varchar name UK
        boolean is_active
        timestamptz created_at
    }

    expenses {
        uuid id PK
        uuid category_id FK
        date spent_on
        bigint amount "> 0"
        text description
        uuid recorded_by FK
        timestamptz recorded_at
    }

    notifications {
        uuid id PK
        uuid user_id FK
        varchar type "INVOICE_ISSUED | INVOICE_DUE_SOON | INVOICE_OVERDUE | REQUEST_PROCESSED | APPROVAL_REQUESTED | APPROVAL_DECIDED"
        varchar title
        text message
        varchar related_type "INVOICE | REQUEST | ADJUSTMENT | PAYMENT_CANCELLATION | REFUND_CANCELLATION | METER_REPLACEMENT | null"
        uuid related_id
        boolean is_read
        timestamptz read_at
        timestamptz created_at
    }

    notification_email_captures {
        uuid notification_id PK, FK
        varchar recipient_email
        varchar subject
        text body
        timestamptz captured_at
        varchar delivery_status "MOCK | PENDING | SENT | FAILED"
        smallint attempts
        varchar provider_message_id
        varchar last_error
        timestamptz sent_at
    }

    audit_logs {
        uuid id PK
        timestamptz occurred_at
        uuid actor_id FK
        varchar actor_username
        varchar actor_full_name
        varchar action
        varchar entity_type
        uuid entity_id
        varchar summary
        jsonb before_data
        jsonb after_data
        varchar request_id
    }
```

---

## Phần III. Đặc tả chi tiết các Bảng (Table Specifications)

### 1. Bảng `users` (Thực thể E01: Tài khoản)
Lưu thông tin xác thực và trạng thái tài khoản của nhân viên lẫn người thuê đứng tên hợp đồng.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK**. Định danh tài khoản |
| `username` | `VARCHAR(50)` | Có | Không có | **UK** (`LOWER(username)`). Tên đăng nhập duy nhất, không phân biệt hoa thường. Tài khoản người thuê đổi thành `andanh.` + `id` bỏ dấu gạch khi hồ sơ người đứng tên bị ẩn dữ liệu |
| `password_hash` | `VARCHAR(255)` | Có | Không có | Mật khẩu đã băm một chiều (bcrypt/argon2) |
| `full_name` | `VARCHAR(100)` | Có | Không có | Họ và tên hiển thị |
| `phone` | `VARCHAR(15)` | Không | `NULL` | Số điện thoại liên hệ (`^0[0-9]{9}$`); tài khoản người thuê xóa về `NULL` khi hồ sơ người đứng tên bị ẩn dữ liệu (bảng `occupants`) |
| `email` | `VARCHAR(150)` | Không | `NULL` | Địa chỉ email (phục vụ thông báo/đặt lại mật khẩu); xóa về `NULL` như `phone` |
| `status` | `VARCHAR(20)` | Có | `'ACTIVE'` | `ACTIVE` (hoạt động), `LOCKED` (Quản trị hệ thống khóa). Với người thuê, chế độ chỉ đọc 30 ngày sau khi hợp đồng kết thúc và việc khóa sau đó được **tính khi đọc** từ `contracts.ended_on`, không lưu ở cột này (IR-05) |
| `must_change_password` | `BOOLEAN` | Có | `TRUE` | `TRUE` khi mới tạo hoặc vừa được đặt lại mật khẩu |
| `session_version` | `INTEGER` | Có | `0` | Tăng 1 khi đổi mật khẩu, đặt lại mật khẩu hoặc khóa tài khoản; phiên mang số phiên bản cũ bị từ chối, nên mọi phiên đang mở hết hiệu lực |
| `last_login_at` | `TIMESTAMPTZ` | Không | `NULL` | Thời điểm đăng nhập thành công gần nhất |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm tạo |
| `updated_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm cập nhật gần nhất |

---

### 2. Bảng `user_roles` (Thực thể E02: Vai trò của tài khoản)
Ánh xạ nhiều-nhiều giữa tài khoản và vai trò.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `user_id` | `UUID` | Có | Không có | **PK, FK** tham chiếu `users(id) ON DELETE RESTRICT` |
| `role` | `VARCHAR(20)` | Có | Không có | **PK**. Nhận giá trị: `SYSTEM_ADMIN`, `OWNER`, `MANAGER`, `ACCOUNTANT`, `TENANT` |
| `assigned_by` | `UUID` | Không | `NULL` | **FK** tham chiếu `users(id)`. Người gán vai trò |
| `assigned_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm gán vai trò |

---

### 3. Bảng `building_settings` (Thực thể E03: Cấu hình tòa nhà & lịch thu mặc định)
Bảng đơn dòng (`id = 1`) lưu thông tin chung của tòa chung cư mini và cấu hình lịch thu mặc định.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `SMALLINT` | Có | `1` | **PK**. Ràng buộc `CHECK (id = 1)` (chỉ 1 dòng duy nhất cho 1 tòa nhà) |
| `building_name` | `VARCHAR(100)` | Có | `'ASHES'` | Tên tòa nhà hiển thị trên hóa đơn, biên lai |
| `address` | `VARCHAR(255)` | Không | `NULL` | Địa chỉ tòa nhà |
| `default_billing_day` | `SMALLINT` | Có | `1` | Ngày thu gợi ý trong tháng (`1..31`) |
| `default_payment_term_days` | `SMALLINT` | Có | `10` | Số ngày từ ngày thu đến hạn thanh toán mặc định (`0..60`) |
| `rounding_unit` | `INTEGER` | Có | `1000` | Đơn vị làm tròn tổng hóa đơn (`1000` đ) |
| `rounding_mode` | `VARCHAR(20)` | Có | `'NEAREST'` | Hướng làm tròn (`NEAREST`: gần nhất) |
| `updated_by` | `UUID` | Không | `NULL` | **FK** tham chiếu `users(id)` |
| `updated_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm cập nhật |

---

### 4. Bảng `rooms` (Thực thể E04: Phòng)
Danh sách các phòng trong tòa chung cư mini.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK**. Định danh phòng |
| `code` | `VARCHAR(20)` | Có | Không có | **UK** (`UPPER(code)`). Mã phòng duy nhất (ví dụ `P101`, `P202`) |
| `floor` | `SMALLINT` | Có | Không có | Tầng (`0 <= floor <= 100`) |
| `area_m2` | `NUMERIC(6,2)` | Có | Không có | Diện tích phòng tính bằng m² (`area_m2 > 0`) |
| `listed_price` | `BIGINT` | Có | Không có | Giá thuê niêm yết mặc định đ/tháng (`listed_price >= 0`) |
| `is_under_maintenance` | `BOOLEAN` | Có | `FALSE` | `TRUE` khi Quản lý đặt trạng thái bảo trì (chỉ đặt được khi không có HĐ `ACTIVE` hoặc `UPCOMING`) |
| `note` | `TEXT` | Không | `NULL` | Ghi chú về phòng |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm tạo |
| `updated_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm cập nhật |

---

### 5. Bảng `occupants` (Thực thể E05: Người ở)
Thông tin cá nhân và tình trạng tạm trú của người ở. Tác vụ định kỳ hằng ngày ẩn dữ liệu cá nhân khi mọi lần ở đã có ngày rời đi và ngày rời đi gần nhất đã đủ 1 năm (BR-37): xóa các cột cá nhân về `NULL`, bật `is_anonymized`, ghi `anonymized_at`; cùng lúc xóa `phone`, `email` và đổi `username` của tài khoản người thuê (`users`), bỏ trường cá nhân khỏi `tenant_requests.proposed_data`. Người đứng tên của hợp đồng còn hóa đơn có `balance > 0` hoặc `refund_due > 0` thì hoãn đến khi hết công nợ. Không khôi phục được.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK**. Định danh người ở |
| `full_name` | `VARCHAR(100)` | Có | Không có | Họ và tên (luôn giữ lại kể cả sau khi ẩn dữ liệu sau 1 năm để đọc hóa đơn cũ) |
| `date_of_birth` | `DATE` | Không* | `NULL` | **Bắt buộc khi `is_anonymized = FALSE`**; xóa về `NULL` khi ẩn dữ liệu |
| `gender` | `VARCHAR(10)` | Không | `NULL` | `MALE`, `FEMALE`, `OTHER`; xóa về `NULL` khi ẩn dữ liệu |
| `hometown` | `VARCHAR(200)` | Không* | `NULL` | Quê quán; **bắt buộc khi `is_anonymized = FALSE`**; xóa về `NULL` khi ẩn dữ liệu |
| `id_number` | `VARCHAR(12)` | Không* | `NULL` | Số CCCD 12 chữ số (`^[0-9]{12}$`); **bắt buộc khi `is_anonymized = FALSE`**; không trùng với người ở khác có thời gian ở giao nhau (IR-11); xóa về `NULL` khi ẩn dữ liệu |
| `phone` | `VARCHAR(15)` | Không | `NULL` | Số điện thoại (`^0[0-9]{9}$`); xóa về `NULL` khi ẩn dữ liệu |
| `email` | `VARCHAR(150)` | Không | `NULL` | Email cá nhân; xóa về `NULL` khi ẩn dữ liệu |
| `residence_registration_status` | `VARCHAR(20)` | Có | `'NOT_REGISTERED'` | `NOT_REGISTERED` (chưa khai báo), `REGISTERED` (đã khai báo tạm trú) |
| `user_id` | `UUID` | Không | `NULL` | **UK, FK** tham chiếu `users(id)`. Tài khoản người thuê (nếu là người đứng tên hợp đồng) |
| `is_anonymized` | `BOOLEAN` | Có | `FALSE` | Cờ đã ẩn thông tin cá nhân sau 1 năm rời đi; đã ẩn thì không sửa được hồ sơ (`OCCUPANT_ANONYMIZED`) |
| `anonymized_at` | `TIMESTAMPTZ` | Không | `NULL` | Thời điểm hệ thống thực hiện ẩn dữ liệu cá nhân |
| `note` | `TEXT` | Không | `NULL` | Ghi chú; xóa về `NULL` khi ẩn dữ liệu |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm tạo |
| `updated_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm cập nhật |

---

### 6. Bảng `contracts` (Thực thể E06: Hợp đồng)
Lưu hợp đồng thuê phòng đã ký giấy được Quản lý nhập lên hệ thống.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK**. Định danh hợp đồng |
| `room_id` | `UUID` | Có | Không có | **FK** tham chiếu `rooms(id) ON DELETE RESTRICT` |
| `contract_number` | `VARCHAR(50)` | Không | `NULL` | Số hợp đồng giấy (nếu có); **UK** khi có giá trị |
| `signed_on` | `DATE` | Có | Không có | Ngày ký trên hợp đồng giấy |
| `primary_occupant_id` | `UUID` | Có | Không có | **FK** tham chiếu `occupants(id) ON DELETE RESTRICT`. Người đứng tên hợp đồng |
| `tenant_user_id` | `UUID` | Có | Không có | **FK** tham chiếu `users(id) ON DELETE RESTRICT`. Tài khoản cấp cho người đứng tên |
| `start_date` | `DATE` | Có | Không có | Ngày bắt đầu hiệu lực hợp đồng |
| `end_date` | `DATE` | Có | Không có | Ngày kết thúc theo hợp đồng (`end_date > start_date`) |
| `monthly_rent` | `BIGINT` | Có | Không có | Giá thuê phòng hằng tháng chốt theo hợp đồng (`monthly_rent > 0`) |
| `rent_cycle_months` | `SMALLINT` | Có | `1` | Chu kỳ thu tiền phòng ghi trong hợp đồng, `1` đến `12` tháng (BR-26). `1`: tiền phòng nằm trong hóa đơn tháng; từ `2`: thu trước bằng hóa đơn `RENT_CYCLE`. Chỉ đổi khi gia hạn; sửa lỗi nhập chỉ khi hợp đồng chưa có hóa đơn |
| `deposit` | `BIGINT` | Có | `0` | Tiền đặt cọc (`deposit >= 0`) |
| `initial_electricity_reading` | `INTEGER` | Không* | `NULL` | Chỉ số công tơ điện bàn giao lúc nhận phòng (`>= 0`); **bắt buộc khi có khoản thu `METER` loại điện đang dùng**, không có giá trị mặc định. Là chỉ số cũ của kỳ đầu tiên của hợp đồng |
| `initial_water_reading` | `INTEGER` | Không* | `NULL` | Chỉ số công tơ nước bàn giao lúc nhận phòng (`>= 0`); **bắt buộc khi có khoản thu `METER` loại nước đang dùng**, không có giá trị mặc định. Là chỉ số cũ của kỳ đầu tiên của hợp đồng |
| `ended_on` | `DATE` | Không | `NULL` | Ngày kết thúc thực tế. Trạng thái hợp đồng: `ENDED` nếu có giá trị; nếu không thì `UPCOMING` khi hôm nay trước `start_date`, còn lại `ACTIVE`. Sớm hơn `start_date` khi hủy hợp đồng chưa hiệu lực; khi đó hợp đồng không chiếm thời gian nào của phòng (IR-01) |
| `note` | `TEXT` | Không | `NULL` | Ghi chú khi nhập, sửa hợp đồng (tối đa 500 ký tự) |
| `end_note` | `TEXT` | Không | `NULL` | Ghi chú khi kết thúc hợp đồng và xử lý tiền cọc |
| `final_electricity_reading` | `INTEGER` | Không* | `NULL` | Chỉ số điện trả phòng, ghi khi thanh lý; bắt buộc khi kết thúc hợp đồng đang hiệu lực mà có khoản thu `METER` loại điện đang dùng; `>= 0`. Không thay công tơ thì không nhỏ hơn chỉ số bàn giao; có thay công tơ trong thời gian hợp đồng thì là chỉ số của công tơ mới (máy chủ kiểm tra theo từng công tơ, IR-15) |
| `final_water_reading` | `INTEGER` | Không* | `NULL` | Chỉ số nước trả phòng, quy tắc như chỉ số điện |
| `deposit_refund_amount` | `BIGINT` | Không | `NULL` | Số tiền cọc trả lại người thuê khi thanh lý (`0..deposit`); tiền cọc đã cấn trừ cộng số trả lại không vượt `deposit` (IR-12) |
| `created_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)` |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm nhập hợp đồng |
| `updated_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm cập nhật |

---

### 6a. Bảng `contract_renewals` (Thực thể E06: Gia hạn hợp đồng)
Lưu các lần gia hạn theo phụ lục; hợp đồng, người ở và tài khoản người thuê giữ nguyên.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `contract_id` | `UUID` | Có | Không có | **FK** tham chiếu `contracts(id) ON DELETE RESTRICT` |
| `addendum_number` | `VARCHAR(50)` | Không | `NULL` | Số phụ lục (nếu có) |
| `signed_on` | `DATE` | Có | Không có | Ngày ký phụ lục (`signed_on <= CURRENT_DATE`) |
| `previous_end_date` | `DATE` | Có | Không có | Ngày kết thúc trước khi gia hạn |
| `new_end_date` | `DATE` | Có | Không có | Ngày kết thúc mới (`new_end_date > previous_end_date`); đồng thời ghi vào `contracts.end_date` |
| `monthly_rent` | `BIGINT` | Không | `NULL` | Giá thuê mới (`> 0`) áp dụng từ `effective_from`; `NULL` là giữ giá cũ |
| `rent_cycle_months` | `SMALLINT` | Không | `NULL` | Chu kỳ thu tiền phòng mới (`1` đến `12`) áp dụng từ `effective_from`; `NULL` là giữ chu kỳ cũ. Mỗi lần gia hạn mở một đoạn mới, chu kỳ tính riêng trong từng đoạn |
| `effective_from` | `DATE` | Có | Không có | Ngày hiệu lực của giá mới, bằng `previous_end_date + 1 ngày` |
| `note` | `TEXT` | Không | `NULL` | Ghi chú |
| `created_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)`. Quản lý ghi nhận |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm ghi nhận |

Lần gia hạn đã ghi không sửa, không xóa. Khi tính hóa đơn, giá thuê của kỳ là `monthly_rent` của lần gia hạn mới nhất có `effective_from` không sau ngày chốt; nếu không có thì dùng `contracts.monthly_rent`.

---

### 7. Bảng `contract_occupants` (Thực thể E07: Người ở theo hợp đồng)
Theo dõi danh sách người ở và thời gian cư trú trong từng hợp đồng.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK**. Định danh bản ghi cư trú |
| `contract_id` | `UUID` | Có | Không có | **FK** tham chiếu `contracts(id) ON DELETE RESTRICT` |
| `occupant_id` | `UUID` | Có | Không có | **FK** tham chiếu `occupants(id) ON DELETE RESTRICT` |
| `is_primary` | `BOOLEAN` | Có | `FALSE` | `TRUE` nếu là người đứng tên hợp đồng |
| `relationship_to_primary` | `VARCHAR(50)` | Không | `NULL` | Quan hệ với người đứng tên (`Bản thân`, `Bạn cùng phòng`, `Em trai`...) |
| `move_in_date` | `DATE` | Có | Không có | Ngày bắt đầu vào ở |
| `move_out_date` | `DATE` | Không | `NULL` | Ngày rời đi (`NULL` = đang ở; `move_out_date >= move_in_date`) |
| `note` | `TEXT` | Không | `NULL` | Ghi chú |

---

### 8. Bảng `charge_types` (Thực thể E08: Danh mục khoản thu)
Các loại phí thu trong tòa nhà.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK**. Mã khoản thu tự sinh |
| `name` | `VARCHAR(50)` | Có | Không có | **UK** (`LOWER(name)`). Tên khoản thu (1 đến 50 ký tự, duy nhất) |
| `calculation_method` | `VARCHAR(20)` | Có | Không có | `CONTRACT_RENT`, `METER`, `PER_PERSON`, `PER_ROOM`, `PER_VEHICLE`, `MANUAL` |
| `meter_type` | `VARCHAR(20)` | Không | `NULL` | `ELECTRICITY` hoặc `WATER` (bắt buộc khi `calculation_method = 'METER'`, còn lại `NULL`) |
| `unit` | `VARCHAR(20)` | Có | Không có | Đơn vị tính hiển thị (`tháng`, `kWh`, `m³`, `người`, `phòng`, `xe`, `lần`) |
| `is_mandatory` | `BOOLEAN` | Có | `TRUE` | `TRUE`: áp dụng cho mọi hợp đồng; `FALSE`: chỉ áp dụng khi hợp đồng đăng ký ở `contract_services` |
| `is_active` | `BOOLEAN` | Có | `TRUE` | `FALSE`: ngừng áp dụng cho các kỳ hóa đơn mới |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm tạo |
| `updated_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm cập nhật |

---

### 9. Bảng `charge_prices` (Thực thể E09: Lịch sử đơn giá theo ngày hiệu lực)
Lưu đơn giá có ngày bắt đầu hiệu lực do Chủ nhà thiết lập.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK**. Định danh mức đơn giá |
| `charge_type_id` | `UUID` | Có | Không có | **FK** tham chiếu `charge_types(id) ON DELETE RESTRICT` |
| `unit_price` | `BIGINT` | Có | Không có | Đơn giá (`0 <= unit_price <= 1000000000`) |
| `effective_from` | `DATE` | Có | Không có | Ngày bắt đầu hiệu lực (**UK** trên cặp `(charge_type_id, effective_from)`) |
| `is_used` | `BOOLEAN` | Có | `FALSE` | `TRUE` khi đã được dùng trong ít nhất một hóa đơn đã phát hành (chặn sửa/xóa) |
| `created_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)`. Chủ nhà thiết lập |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm tạo |

---

### 10. Bảng `contract_services` (Thực thể E10: Dịch vụ tùy chọn đăng ký theo hợp đồng)
Lưu các khoản thu tùy chọn (`is_mandatory = FALSE`, ví dụ Wifi, Gửi xe máy) mà hợp đồng đăng ký.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `contract_id` | `UUID` | Có | Không có | **FK** tham chiếu `contracts(id) ON DELETE CASCADE` |
| `charge_type_id` | `UUID` | Có | Không có | **FK** tham chiếu `charge_types(id) ON DELETE RESTRICT` |
| `quantity` | `INTEGER` | Có | `1` | Số lượng đăng ký (`quantity >= 1`, ví dụ số lượng xe máy) |
| `from_period` | `CHAR(7)` | Có | Không có | Kỳ bắt đầu áp dụng (`YYYY-MM`) |
| `to_period` | `CHAR(7)` | Không | `NULL` | Kỳ kết thúc áp dụng (`YYYY-MM`; `NULL` = đến hết hợp đồng; `to_period >= from_period`) |
| `updated_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm cập nhật |

---

### 11. Bảng `meter_readings` (Thực thể E11: Chỉ số công tơ điện, nước theo kỳ)
Lưu chỉ số điện, nước hằng tháng của từng phòng. Kỳ có thay công tơ đã duyệt (bảng `meter_replacements`), dòng chỉ số lưu bản chép của phiếu: `previous_reading` là chỉ số cũ của công tơ cũ, `current_reading` là chỉ số của công tơ mới (IR-15).

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `room_id` | `UUID` | Có | Không có | **FK** tham chiếu `rooms(id) ON DELETE RESTRICT` |
| `meter_type` | `VARCHAR(20)` | Có | Không có | `ELECTRICITY` (điện) hoặc `WATER` (nước) |
| `period` | `CHAR(7)` | Có | Không có | Kỳ ghi chỉ số (`YYYY-MM`). **UK** trên bộ `(room_id, meter_type, period)` |
| `previous_reading` | `INTEGER` | Có | Không có | Chỉ số cũ (`>= 0`): kỳ đầu tiên của hợp đồng lấy chỉ số bàn giao của hợp đồng; các kỳ sau lấy `current_reading` kỳ trước của phòng |
| `current_reading` | `INTEGER` | Có | Không có | Chỉ số mới; không thay công tơ thì `>= previous_reading`, có thay thì `>= replaced_new_start` (CK-09) |
| `consumption` | `INTEGER` | Có | Tự tính | Cột sinh tự động: `current_reading - previous_reading`; kỳ có thay công tơ là `(replaced_old_final - previous_reading) + (current_reading - replaced_new_start)`; máy chủ không ghi |
| `is_locked` | `BOOLEAN` | Có | `FALSE` | `TRUE` ngay khi hóa đơn của phòng trong kỳ `period` được phát hành (chặn sửa/xóa) |
| `recorded_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)`. Quản lý ghi chỉ số |
| `recorded_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm ghi |
| `replacement_id` | `UUID` | Không | `NULL` | **UK, FK** tham chiếu `meter_replacements(id)`. Phiếu thay công tơ đã duyệt của kỳ |
| `replaced_old_final` | `INTEGER` | Không | `NULL` | Bản chép `old_final_reading` của phiếu |
| `replaced_new_start` | `INTEGER` | Không | `NULL` | Bản chép `new_start_reading` của phiếu |

---

### 11a. Bảng `meter_replacements` (Thực thể E11: Phiếu thay công tơ)
Thay công tơ hỏng hoặc công tơ quay vòng về 0 (Q-51): Quản lý lập phiếu, Chủ nhà duyệt; người lập rút lại được khi phiếu còn chờ duyệt. Phiếu không xóa; đã duyệt, từ chối hoặc rút lại thì không sửa.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `room_id` | `UUID` | Có | Không có | **FK** tham chiếu `rooms(id) ON DELETE RESTRICT` |
| `meter_type` | `VARCHAR(20)` | Có | Không có | `ELECTRICITY` hoặc `WATER` |
| `replaced_on` | `DATE` | Có | Không có | Ngày thay, không sau hôm nay |
| `period` | `CHAR(7)` | Có | Không có | Kỳ chứa `replaced_on` (`YYYY-MM`) |
| `old_final_reading` | `INTEGER` | Có | Không có | Chỉ số cuối của công tơ cũ lúc tháo (`>= 0`) |
| `new_start_reading` | `INTEGER` | Có | Không có | Chỉ số đầu của công tơ mới lúc lắp (`>= 0`) |
| `reason` | `TEXT` | Có | Không có | Lý do, 5 đến 500 ký tự |
| `status` | `VARCHAR(20)` | Có | `'PENDING'` | `PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN` (người lập rút lại) |
| `requested_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)`. Quản lý lập phiếu |
| `requested_at` | `TIMESTAMPTZ` | Có | `NOW()` | |
| `decided_by` | `UUID` | Không | `NULL` | **FK** tới `users(id)`. Chủ nhà duyệt hoặc từ chối, khác người lập khi duyệt; là người lập khi rút lại |
| `decided_at` | `TIMESTAMPTZ` | Không | `NULL` | |
| `decision_note` | `TEXT` | Không | `NULL` | Bắt buộc khi từ chối |

---

### 12. Bảng `billing_periods` (Thực thể E12a: Kỳ hóa đơn)
Lịch thu từng tháng do Kế toán thiết lập.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `period` | `CHAR(7)` | Có | Không có | **UK**. Mã kỳ thu định dạng `YYYY-MM` (`^\d{4}-(0[1-9]|1[0-2])$`) |
| `billing_date` | `DATE` | Có | Không có | Ngày thu tiền trong kỳ do Kế toán đặt |
| `due_date` | `DATE` | Có | Không có | Hạn thanh toán của kỳ (`due_date >= billing_date`) |
| `created_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)`. Kế toán lên lịch |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm tạo |

---

### 13. Bảng `extra_charges` (Thực thể E12b: Khoản phát sinh trước khi phát hành)
Lưu các khoản thu phát sinh nhập tay cho từng phòng trước khi phát hành hóa đơn của kỳ (endpoint BIL-06, BIL-07).

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `period_id` | `UUID` | Có | Không có | **FK** tham chiếu `billing_periods(id) ON DELETE RESTRICT` |
| `room_id` | `UUID` | Có | Không có | **FK** tham chiếu `rooms(id) ON DELETE RESTRICT` |
| `contract_id` | `UUID` | Có | Không có | **FK** tham chiếu `contracts(id) ON DELETE RESTRICT` |
| `description` | `VARCHAR(100)` | Có | Không có | Tên/nội dung khoản phát sinh (ví dụ `"Sửa vòi nước hỏng"`) |
| `amount` | `BIGINT` | Có | Không có | Số tiền phát sinh (`amount > 0`) |
| `note` | `TEXT` | Không | `NULL` | Ghi chú chi tiết |
| `created_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)`. Quản lý thêm |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm tạo |

---

### 14. Bảng `invoices` (Thực thể E13: Hóa đơn tháng)
Hóa đơn tháng của từng phòng theo kỳ, và hóa đơn thanh lý lập khi kết thúc hợp đồng (IR-12).

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `code` | `VARCHAR(30)` | Có | Không có | **UK**. Mã tự sinh: hóa đơn tháng `HD-YYYYMM-<mã phòng>` (ví dụ `HD-202611-P101`); hóa đơn thanh lý `TL-YYYYMMDD-<mã phòng>` theo ngày kết thúc thực tế (ví dụ `TL-20261110-P101`); hóa đơn tiền phòng theo chu kỳ `TP-YYYYMMDD-<mã phòng>` theo ngày bắt đầu chu kỳ (ví dụ `TP-20261120-P102`) |
| `invoice_type` | `VARCHAR(20)` | Có | `'MONTHLY'` | `MONTHLY` (hóa đơn tháng), `SETTLEMENT` (hóa đơn thanh lý, mỗi hợp đồng tối đa một), `RENT_CYCLE` (tiền phòng thu trước của một chu kỳ, BR-26) |
| `period_id` | `UUID` | Điều kiện | `NULL` | **FK** tham chiếu `billing_periods(id) ON DELETE RESTRICT`. Bắt buộc với `MONTHLY`, `NULL` với `SETTLEMENT` và `RENT_CYCLE`. **UK** trên `(room_id, period_id)` của hóa đơn tháng |
| `room_id` | `UUID` | Có | Không có | **FK** tham chiếu `rooms(id) ON DELETE RESTRICT` |
| `contract_id` | `UUID` | Có | Không có | **FK** tham chiếu `contracts(id) ON DELETE RESTRICT` |
| `primary_tenant_name` | `VARCHAR(100)` | Có | Không có | Họ tên người đứng tên chụp tại thời điểm phát hành |
| `billing_date` | `DATE` | Có | Không có | Ngày thu chụp từ kỳ hóa đơn; hóa đơn thanh lý: ngày kết thúc thực tế; hóa đơn chu kỳ: ngày bắt đầu chu kỳ |
| `due_date` | `DATE` | Có | Không có | Hạn thanh toán chụp từ kỳ hóa đơn; hóa đơn thanh lý: do Quản lý đặt, mặc định bằng ngày kết thúc thực tế; hóa đơn chu kỳ: ngày bắt đầu chu kỳ |
| `coverage_from` | `DATE` | Điều kiện | `NULL` | Ngày đầu của chu kỳ mà tiền phòng được trả; có khi và chỉ khi `RENT_CYCLE`. **UK** trên `(contract_id, coverage_from)` của hóa đơn chu kỳ |
| `coverage_to` | `DATE` | Điều kiện | `NULL` | Ngày cuối của chu kỳ (`>= coverage_from`); có khi và chỉ khi `RENT_CYCLE` |
| `subtotal` | `BIGINT` | Có | Không có | Tổng tiền các dòng hóa đơn trước làm tròn (`>= 0`) |
| `rounding_amount` | `INTEGER` | Có | `0` | Số tiền làm tròn (`total_amount - subtotal`, trong khoảng `-499..500`) |
| `total_amount` | `BIGINT` | Có | Không có | Tổng hóa đơn sau làm tròn đến `1.000` đ (`total_amount >= 0`, chia hết cho `1000`) |
| `adjustment_total` | `BIGINT` | Có | `0` | Tổng các phiếu điều chỉnh đã duyệt (`APPROVED`), có thể âm hoặc dương |
| `amount_due` | `BIGINT` | Có | Không có | Tổng phải trả (`amount_due = total_amount + adjustment_total >= 0`) |
| `paid_amount` | `BIGINT` | Có | `0` | Tổng tiền đã thanh toán (`VALID` + `PENDING_CANCELLATION`; `>= 0`) |
| `refunded_amount` | `BIGINT` | Có | `0` | Tổng phiếu hoàn tiền của hóa đơn (`0 <= refunded_amount <= paid_amount`) |
| `balance` | `BIGINT` | Có | Không có | Số tiền còn nợ: `amount_due - (paid_amount - refunded_amount)` nếu dương, ngược lại `0` |
| `refund_due` | `BIGINT` | Có | `0` | Tiền trả thừa chờ hoàn: `(paid_amount - refunded_amount) - amount_due` nếu dương, ngược lại `0`. `balance` và `refund_due` không cùng lớn hơn `0` |
| `status` | `VARCHAR(20)` | Có | `'UNPAID'` | `OVERPAID` (`refund_due > 0`), `PAID` (`balance = 0`, `refund_due = 0`), `PARTIALLY_PAID` (`paid_amount - refunded_amount > 0`), `UNPAID` (còn lại). *(Trạng thái `OVERDUE` được tính khi đọc nếu `balance > 0` và `CURRENT_DATE > due_date`)*. Bảy cột `adjustment_total`, `amount_due`, `paid_amount`, `refunded_amount`, `balance`, `refund_due`, `status` do trigger tự tính (IR-08) |
| `issued_by` | `UUID` | Điều kiện | `NULL` | **FK** tham chiếu `users(id)`. Quản lý phát hành; `NULL` chỉ với hóa đơn chu kỳ do tác vụ định kỳ lập |
| `issued_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm phát hành |

---

### 15. Bảng `invoice_lines` (Thực thể E14: Dòng hóa đơn đã chụp)
Lưu bất biến từng dòng chi tiết của hóa đơn tại thời điểm phát hành.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `invoice_id` | `UUID` | Có | Không có | **FK** tham chiếu `invoices(id) ON DELETE RESTRICT` |
| `charge_type_id` | `UUID` | Không | `NULL` | **FK** tham chiếu `charge_types(id) ON DELETE RESTRICT` (`NULL` đối với khoản phát sinh nhập tay) |
| `description` | `VARCHAR(150)` | Có | Không có | Tên khoản thu hoặc nội dung khoản phát sinh đã chụp |
| `calculation_method` | `VARCHAR(20)` | Có | Không có | Cách tính đã chụp (`CONTRACT_RENT`, `METER`, `PER_PERSON`, `PER_ROOM`, `PER_VEHICLE`, `MANUAL`) |
| `quantity` | `INTEGER` | Có | Không có | Số lượng đã chụp (`>= 0`: số kWh, số m³, số người, số xe, hoặc `1`) |
| `unit` | `VARCHAR(20)` | Có | Không có | Đơn vị tính đã chụp (`tháng`, `kWh`, `m³`, `người`, `phòng`, `xe`, `lần`) |
| `unit_price` | `BIGINT` | Có | Không có | Đơn giá đã chụp tại thời điểm phát hành (`>= 0`) |
| `amount` | `BIGINT` | Có | Không có | Thành tiền (`quantity * unit_price`, hoặc theo tỷ lệ ngày khi có `days_charged`; `>= 0`) |
| `previous_reading` | `INTEGER` | Không | `NULL` | Chỉ số công tơ cũ đã chụp (chỉ có khi `calculation_method = 'METER'`) |
| `current_reading` | `INTEGER` | Không | `NULL` | Chỉ số công tơ mới đã chụp (chỉ có khi `calculation_method = 'METER'`) |
| `days_charged` | `SMALLINT` | Không | `NULL` | Số ngày tính (chỉ có ở dòng tính theo ngày ở tháng đầu của hợp đồng) |
| `days_in_period` | `SMALLINT` | Không | `NULL` | Số ngày của tháng thu (đi cùng `days_charged`) |
| `sort_order` | `SMALLINT` | Có | `0` | Thứ tự hiển thị dòng trên hóa đơn |

---

### 16. Bảng `invoice_adjustments` (Thực thể E15: Phiếu điều chỉnh hóa đơn)
Lưu các phiếu điều chỉnh cộng/trừ tiền cho hóa đơn đã phát hành. Người lập rút lại được khi phiếu còn chờ duyệt.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `invoice_id` | `UUID` | Có | Không có | **FK** tham chiếu `invoices(id) ON DELETE RESTRICT` |
| `amount` | `BIGINT` | Có | Không có | Số tiền điều chỉnh (`amount <> 0`; dương: cộng thêm, âm: giảm trừ) |
| `reason` | `TEXT` | Có | Không có | Lý do điều chỉnh |
| `status` | `VARCHAR(20)` | Có | `'PENDING'` | `PENDING` (chờ duyệt), `APPROVED` (đã duyệt), `REJECTED` (từ chối), `WITHDRAWN` (người lập rút lại) |
| `requested_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)`. Kế toán lập phiếu |
| `requested_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm lập phiếu |
| `decided_by` | `UUID` | Không | `NULL` | **FK** tới `users(id)`. Quản lý hoặc Chủ nhà duyệt (khi duyệt: `decided_by <> requested_by`); là người lập khi rút lại |
| `decided_at` | `TIMESTAMPTZ` | Không | `NULL` | Thời điểm duyệt / từ chối / rút lại |
| `decision_note` | `TEXT` | Không | `NULL` | Ghi chú của người duyệt |

---

### 17. Bảng `payments` (Thực thể E16a: Giao dịch thanh toán & Biên lai)
Ghi nhận các lần thu tiền một phần hoặc toàn bộ cho hóa đơn, kể cả khoản cấn trừ tiền cọc khi thanh lý. Thanh toán không sửa nội dung, chỉ đổi trạng thái hủy.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `receipt_number` | `VARCHAR(30)` | Có | Không có | **UK**. Số biên lai tự sinh `BL-YYYYMM-<4 chữ số>` (ví dụ `BL-202611-0001`) |
| `invoice_id` | `UUID` | Có | Không có | **FK** tham chiếu `invoices(id) ON DELETE RESTRICT` |
| `amount` | `BIGINT` | Có | Không có | Số tiền nộp (`amount > 0`) |
| `method` | `VARCHAR(20)` | Có | Không có | Hình thức: `CASH` (tiền mặt), `BANK_TRANSFER` (chuyển khoản), `DEPOSIT` (cấn trừ tiền cọc khi thanh lý), `CREDIT` (cấn trừ tiền trả thừa của hóa đơn khác cùng hợp đồng, do phiếu hoàn tiền `OFFSET` tạo). `DEPOSIT`, `CREDIT` không hủy được; sửa sai bằng phiếu điều chỉnh rồi phiếu hoàn tiền |
| `reference_code` | `VARCHAR(50)` | Không | `NULL` | Mã giao dịch ngân hàng (khi `method = 'BANK_TRANSFER'`) |
| `payer_occupant_id` | `UUID` | Không | `NULL` | **FK** tham chiếu `occupants(id) ON DELETE RESTRICT` (`NULL` nếu chọn người nộp "Khác") |
| `payer_name` | `VARCHAR(100)` | Có | Không có | Họ tên người nộp chụp lại trên biên lai |
| `paid_on` | `DATE` | Có | Không có | Ngày nộp tiền (`paid_on <= CURRENT_DATE` theo giờ Việt Nam) |
| `note` | `TEXT` | Không | `NULL` | Ghi chú thanh toán |
| `status` | `VARCHAR(25)` | Có | `'VALID'` | `VALID` (hợp lệ), `PENDING_CANCELLATION` (chờ duyệt hủy), `CANCELLED` (đã hủy) |
| `recorded_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)`. Kế toán ghi nhận |
| `recorded_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm ghi nhận |
| `cancelled_at` | `TIMESTAMPTZ` | Không | `NULL` | Thời điểm chính thức chuyển sang `CANCELLED` |
| `cancel_reason` | `TEXT` | Không | `NULL` | Lý do hủy thanh toán |

---

### 18. Bảng `payment_cancellation_requests` (Thực thể E16b: Yêu cầu hủy thanh toán)
Theo dõi quy trình Kế toán gửi yêu cầu hủy thanh toán ghi sai và Quản lý/Chủ nhà duyệt. Người gửi rút lại được khi yêu cầu còn chờ duyệt; thanh toán trở về `VALID`.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `payment_id` | `UUID` | Có | Không có | **FK** tham chiếu `payments(id) ON DELETE RESTRICT` |
| `reason` | `TEXT` | Có | Không có | Lý do yêu cầu hủy |
| `status` | `VARCHAR(20)` | Có | `'PENDING'` | `PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN` (người gửi rút lại) |
| `requested_by` | `UUID` | Có | Không có | **FK** tới `users(id)`. Kế toán gửi yêu cầu |
| `requested_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm gửi yêu cầu |
| `decided_by` | `UUID` | Không | `NULL` | **FK** tới `users(id)`. Quản lý hoặc Chủ nhà duyệt (khi duyệt: `decided_by <> requested_by`); là người gửi khi rút lại |
| `decided_at` | `TIMESTAMPTZ` | Không | `NULL` | Thời điểm duyệt / từ chối |
| `decision_note` | `TEXT` | Không | `NULL` | Ghi chú của người duyệt |

---

### 18a. Bảng `invoice_refunds` (Thực thể E16c: Phiếu hoàn tiền trả thừa)
Xử lý tiền trả thừa của hóa đơn `OVERPAID` (BR-39): trả lại người thuê, hoặc cấn trừ sang hóa đơn còn nợ khác của cùng hợp đồng. Phiếu không sửa nội dung, không xóa; lập sai thì hủy qua yêu cầu hủy có duyệt (bảng 18b), chỉ đổi trạng thái.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `refund_number` | `VARCHAR(30)` | Có | Không có | **UK**. Số phiếu tự sinh `PH-YYYYMM-<4 chữ số>` theo tháng ghi nhận |
| `invoice_id` | `UUID` | Có | Không có | **FK** tham chiếu `invoices(id) ON DELETE RESTRICT`. Hóa đơn trả thừa |
| `amount` | `BIGINT` | Có | Không có | Số tiền (`> 0`, không vượt `refund_due` của hóa đơn lúc lập phiếu) |
| `method` | `VARCHAR(20)` | Có | Không có | `CASH`, `BANK_TRANSFER` (trả lại người thuê), `OFFSET` (cấn trừ sang hóa đơn khác) |
| `target_invoice_id` | `UUID` | Điều kiện | `NULL` | **FK** tham chiếu `invoices(id) ON DELETE RESTRICT`. Có khi và chỉ khi `OFFSET`; cùng hợp đồng, khác `invoice_id` |
| `credit_payment_id` | `UUID` | Điều kiện | `NULL` | **FK** tham chiếu `payments(id) ON DELETE RESTRICT`. Thanh toán `CREDIT` tạo ở hóa đơn được cấn trừ; có khi và chỉ khi `OFFSET`; **UK** khi có giá trị |
| `recipient_name` | `VARCHAR(100)` | Điều kiện | `NULL` | Người nhận tiền; bắt buộc khi `CASH`, `BANK_TRANSFER`, `NULL` khi `OFFSET` |
| `reference_code` | `VARCHAR(50)` | Không | `NULL` | Mã giao dịch chuyển khoản |
| `refunded_on` | `DATE` | Có | Không có | Ngày trả lại hoặc cấn trừ (`<= CURRENT_DATE` theo giờ Việt Nam) |
| `note` | `TEXT` | Không | `NULL` | Ghi chú |
| `status` | `VARCHAR(30)` | Có | `'VALID'` | `VALID` (hợp lệ), `PENDING_CANCELLATION` (chờ duyệt hủy, vẫn tính vào số đã hoàn), `CANCELLED` (đã hủy, không tính) |
| `cancelled_at` | `TIMESTAMPTZ` | Không | `NULL` | Thời điểm chuyển sang `CANCELLED` |
| `cancel_reason` | `TEXT` | Không | `NULL` | Lý do hủy, lấy từ yêu cầu hủy được duyệt; có khi và chỉ khi `CANCELLED` |
| `recorded_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)`. Kế toán lập phiếu |
| `recorded_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm lập phiếu |

---

### 18b. Bảng `refund_cancellation_requests` (Thực thể E16d: Yêu cầu hủy phiếu hoàn tiền)
Kế toán gửi yêu cầu hủy phiếu hoàn tiền lập sai, Quản lý hoặc Chủ nhà duyệt; người gửi rút lại được khi yêu cầu còn chờ duyệt. Duyệt thì phiếu `CANCELLED`; phiếu cấn trừ thì thanh toán `CREDIT` đi kèm cũng hủy. Yêu cầu không xóa; đã xử lý hoặc rút lại thì không sửa.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `refund_id` | `UUID` | Có | Không có | **FK** tới `invoice_refunds(id) ON DELETE RESTRICT` |
| `reason` | `TEXT` | Có | Không có | Lý do yêu cầu hủy, 5 đến 500 ký tự |
| `status` | `VARCHAR(20)` | Có | `'PENDING'` | `PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN` (người gửi rút lại) |
| `requested_by` | `UUID` | Có | Không có | **FK** tới `users(id)`. Kế toán gửi yêu cầu |
| `requested_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm gửi yêu cầu |
| `decided_by` | `UUID` | Không | `NULL` | **FK** tới `users(id)`. Quản lý hoặc Chủ nhà duyệt (khi duyệt: `decided_by <> requested_by`); là người gửi khi rút lại |
| `decided_at` | `TIMESTAMPTZ` | Không | `NULL` | Thời điểm duyệt / từ chối / rút lại |
| `decision_note` | `TEXT` | Không | `NULL` | Ghi chú của người duyệt; bắt buộc khi từ chối |

---

### 19. Bảng `tenant_requests` (Thực thể E17: Yêu cầu của người thuê)
Lưu yêu cầu thay đổi người ở và yêu cầu sửa chữa, phản ánh từ cổng người thuê.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `type` | `VARCHAR(25)` | Có | Không có | `OCCUPANT_CHANGE` (thay đổi người ở) hoặc `MAINTENANCE` (sửa chữa, phản ánh) |
| `room_id` | `UUID` | Có | Không có | **FK** tham chiếu `rooms(id) ON DELETE RESTRICT` |
| `contract_id` | `UUID` | Có | Không có | **FK** tham chiếu `contracts(id) ON DELETE RESTRICT` |
| `title` | `VARCHAR(100)` | Có | Không có | Tiêu đề yêu cầu (5 đến 100 ký tự) |
| `description` | `TEXT` | Không | `NULL` | Nội dung chi tiết yêu cầu (tối đa 1.000 ký tự) |
| `occupant_change_action` | `VARCHAR(20)` | Không | `NULL` | `ADD`, `MOVE_OUT`, `UPDATE` (chỉ có khi `type = 'OCCUPANT_CHANGE'`) |
| `target_occupant_id` | `UUID` | Không | `NULL` | **FK** tham chiếu `occupants(id)` (khi `action IN ('MOVE_OUT', 'UPDATE')`) |
| `proposed_data` | `JSONB` | Không | `NULL` | Thông tin người ở đề xuất thêm/sửa (họ tên, ngày sinh, quê quán, CCCD...); bỏ các trường cá nhân, giữ họ tên khi người được đề xuất bị ẩn dữ liệu hoặc hợp đồng đã kết thúc đủ 1 năm và hết công nợ |
| `move_out_date` | `DATE` | Không | `NULL` | Ngày rời đi đề xuất (khi `action = 'MOVE_OUT'`) |
| `status` | `VARCHAR(20)` | Có | Không có | Với `OCCUPANT_CHANGE`: `PENDING`, `APPROVED`, `REJECTED`. Với `MAINTENANCE`: `NEW`, `IN_PROGRESS`, `DONE`, `REJECTED` |
| `submitted_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)`. Tài khoản người thuê gửi |
| `submitted_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm gửi |
| `handled_by` | `UUID` | Không | `NULL` | **FK** tham chiếu `users(id)`. Quản lý xử lý |
| `handled_at` | `TIMESTAMPTZ` | Không | `NULL` | Thời điểm xử lý |
| `response_note` | `TEXT` | Không | `NULL` | Phản hồi của Quản lý |

---

### 20. Bảng `expense_categories` & `expenses` (Thực thể E18: Danh mục loại chi & Khoản chi)
Phục vụ ghi nhận chi phí vận hành tòa nhà và báo cáo thu, chi, lợi nhuận.

**Bảng `expense_categories` (Danh mục loại chi)**

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `name` | `VARCHAR(50)` | Có | Không có | **UK** (`LOWER(name)`). Tên loại chi (Sửa chữa, Điện nước chung, Lương, Khác...) |
| `is_active` | `BOOLEAN` | Có | `TRUE` | Trạng thái sử dụng |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm tạo |

**Bảng `expenses` (Khoản chi)**

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `category_id` | `UUID` | Có | Không có | **FK** tham chiếu `expense_categories(id) ON DELETE RESTRICT` |
| `spent_on` | `DATE` | Có | Không có | Ngày chi (`spent_on <= CURRENT_DATE`) |
| `amount` | `BIGINT` | Có | Không có | Số tiền chi (`amount > 0`) |
| `description` | `TEXT` | Không | `NULL` | Mô tả chi tiết khoản chi |
| `recorded_by` | `UUID` | Có | Không có | **FK** tham chiếu `users(id)`. Kế toán ghi nhận |
| `recorded_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm ghi nhận |

---

### 21. Bảng `notifications` (Thực thể E19: Thông báo trong ứng dụng)
Lưu thông báo gửi tới người thuê và nhân viên. Nhân viên nhận thông báo khi có phiếu, yêu cầu cần mình duyệt (phiếu điều chỉnh, yêu cầu hủy thanh toán, yêu cầu hủy phiếu hoàn, phiếu thay công tơ) và khi phiếu mình gửi được duyệt hoặc bị từ chối.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `user_id` | `UUID` | Có | Không có | **FK** tham chiếu `users(id) ON DELETE CASCADE`. Người nhận thông báo |
| `type` | `VARCHAR(30)` | Có | Không có | `INVOICE_ISSUED`, `INVOICE_DUE_SOON`, `INVOICE_OVERDUE`, `REQUEST_PROCESSED`, `APPROVAL_REQUESTED` (có phiếu cần duyệt), `APPROVAL_DECIDED` (phiếu đã được duyệt hoặc bị từ chối) |
| `title` | `VARCHAR(150)` | Có | Không có | Tiêu đề thông báo |
| `message` | `TEXT` | Có | Không có | Nội dung thông báo |
| `related_type` | `VARCHAR(20)` | Không | `NULL` | `INVOICE`, `REQUEST`, `ADJUSTMENT`, `PAYMENT_CANCELLATION`, `REFUND_CANCELLATION`, `METER_REPLACEMENT`; có khi và chỉ khi có `related_id` |
| `related_id` | `UUID` | Không | `NULL` | Định danh hóa đơn, yêu cầu của người thuê, phiếu điều chỉnh, yêu cầu hủy hoặc phiếu thay công tơ liên quan |
| `is_read` | `BOOLEAN` | Có | `FALSE` | Trạng thái đã đọc |
| `read_at` | `TIMESTAMPTZ` | Không | `NULL` | Thời điểm đánh dấu đã đọc |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm tạo thông báo |

---

### 21a. Bảng `notification_email_captures` (Thực thể E19: Thư email của thông báo)
Mỗi thông báo của người thuê có email và tài khoản đang hoạt động được chép thành một thư; thông báo của nhân viên không chép thành thư. Tác vụ chạy mỗi phút chép và gửi tối đa 100 thư mỗi lượt. Biến môi trường `EMAIL_NOTIFICATIONS` chọn chế độ: `off` không chép; `mock` chép với trạng thái `MOCK`, không gửi; `resend` chép với trạng thái `PENDING` (chỉ thông báo trong 24 giờ gần nhất) rồi gửi qua dịch vụ Resend.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `notification_id` | `UUID` | Có | Không có | **PK**, **FK** tới `notifications(id) ON DELETE CASCADE`. Mỗi thông báo tối đa một thư, chạy lặp không tạo thêm thư |
| `recipient_email` | `VARCHAR(150)` | Có | Không có | Email người nhận tại thời điểm chép |
| `subject` | `VARCHAR(150)` | Có | Không có | Tiêu đề, lấy từ tiêu đề thông báo |
| `body` | `TEXT` | Có | Không có | Nội dung dạng văn bản thường, lấy từ nội dung thông báo |
| `captured_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm chép |
| `delivery_status` | `VARCHAR(10)` | Có | `'MOCK'` | `MOCK` (chỉ chép, không bao giờ gửi), `PENDING` (chờ gửi), `SENT` (đã gửi), `FAILED` (thôi gửi) |
| `attempts` | `SMALLINT` | Có | `0` | `>= 0`. Số lần gửi lỗi tạm thời; đến lần thứ 5 thì chuyển `FAILED` |
| `provider_message_id` | `VARCHAR(100)` | Không | `NULL` | Mã thư do Resend trả về khi gửi được |
| `last_error` | `VARCHAR(60)` | Không | `NULL` | Mã lỗi gần nhất, không chứa nội dung thư |
| `sent_at` | `TIMESTAMPTZ` | Không | `NULL` | Thời điểm gửi được |

Chỉ mục riêng phần `delivery_status = 'PENDING'` theo `captured_at` để tác vụ lấy thư chờ gửi theo thứ tự.

---

### 22. Bảng `audit_logs` (Thực thể E20: Nhật ký hệ thống)
Lưu dấu vết bất biến cho mọi thao tác về tiền, hợp đồng, tài khoản và việc xem/xuất dữ liệu cá nhân.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK** |
| `occurred_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm xảy ra sự kiện |
| `actor_id` | `UUID` | Không | `NULL` | **FK** tham chiếu `users(id) ON DELETE RESTRICT` |
| `actor_username` | `VARCHAR(50)` | Có | Không có | Tên đăng nhập chụp lại tại thời điểm thao tác |
| `actor_full_name` | `VARCHAR(100)` | Có | Không có | Họ tên người thực hiện chụp lại |
| `action` | `VARCHAR(50)` | Có | Không có | Mã hành động chuẩn (theo Mục 4.4 API Spec: `INVOICES_ISSUED`, `PAYMENT_CREATED`, `PERSONAL_DATA_VIEWED`...) |
| `entity_type` | `VARCHAR(30)` | Có | Không có | Loại đối tượng bị tác động (`INVOICE`, `PAYMENT`, `OCCUPANT`, `CONTRACT`, `PRICE`...) |
| `entity_id` | `UUID` | Không | `NULL` | ID bản ghi bị tác động (`NULL` khi xuất danh sách hàng loạt `OCC-06`) |
| `summary` | `VARCHAR(255)` | Có | Không có | Mô tả ngắn tiếng Việt hiển thị cho Chủ nhà |
| `before_data` | `JSONB` | Không | `NULL` | Giá trị trước khi thay đổi (tuyệt đối không lưu `password_hash`) |
| `after_data` | `JSONB` | Không | `NULL` | Giá trị sau khi thay đổi |
| `request_id` | `VARCHAR(64)` | Không | `NULL` | Mã `X-Request-Id` của HTTP request |

---

### 23. Bảng kỹ thuật `idempotency_keys` (Chống gửi lặp thao tác tạo hợp đồng / phát hành HĐ / thu tiền)
Đảm bảo quy tắc chống gửi lặp trong 24 giờ theo mục 2.7 của tài liệu API.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `key` | `UUID` | Có | Không có | **PK**. Giá trị header `Idempotency-Key` |
| `user_id` | `UUID` | Có | Không có | **PK, FK** tham chiếu `users(id) ON DELETE CASCADE` |
| `endpoint` | `VARCHAR(100)` | Có | Không có | Mã/đường dẫn endpoint (`PAY-01`, `CTR-02`, `BIL-05`) |
| `request_hash` | `CHAR(64)` | Có | Không có | Băm SHA-256 của request body để phát hiện lỗi `409 IDEMPOTENCY_KEY_REUSED` |
| `response_status` | `SMALLINT` | Có | Không có | Mã HTTP đã trả về lần đầu |
| `response_body` | `JSONB` | Có | Không có | Nội dung JSON phản hồi lần đầu |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm tạo |
| `expires_at` | `TIMESTAMPTZ` | Có | `NOW() + INTERVAL '24 hours'` | Thời điểm hết hạn khóa |

---

### 24. Bảng kỹ thuật `login_attempts` (Giới hạn đăng nhập sai)
Đếm số lần đăng nhập sai theo cặp **tên đăng nhập, IP**, kể cả tên không tồn tại (không lộ tài khoản nào có thật). Chặn theo cặp để người biết tên đăng nhập không khóa được chủ tài khoản ở máy khác. Theo mục 2.6 của tài liệu API.

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `username_normalized` | `VARCHAR(50)` | Có | Không có | **PK**. Tên đăng nhập đã bỏ khoảng trắng và chuyển chữ thường |
| `client_ip` | `VARCHAR(64)` | Có | Không có | **PK**. IP người gọi; IPv6 gộp theo dải `/64` |
| `failed_count` | `SMALLINT` | Có | `0` | Số lần sai liên tiếp trong cửa sổ 15 phút (`>= 0`) |
| `first_failed_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm sai đầu tiên của cửa sổ hiện tại |
| `locked_until` | `TIMESTAMPTZ` | Không | `NULL` | Hết hạn tạm chặn (15 phút sau lần sai thứ 5) |

Đăng nhập thành công thì xóa dòng của cặp tên đăng nhập, IP đó.

---

### 25. Bảng `user_sessions` (Thực thể E01: Phiên đăng nhập)
Mỗi lần đăng nhập là một dòng; chỉ lưu mã băm của refresh token (mục 2.6, AUTH-05 của tài liệu API).

| Tên cột | Kiểu dữ liệu | Bắt buộc | Mặc định | Ràng buộc / Mô tả |
|---|---|---|---|---|
| `id` | `UUID` | Có | `gen_random_uuid()` | **PK**. Mã phiên, nằm trong access token |
| `user_id` | `UUID` | Có | Không có | **FK** tham chiếu `users(id) ON DELETE CASCADE` |
| `refresh_token_hash` | `CHAR(64)` | Có | Không có | Băm SHA-256 của refresh token hiện tại |
| `previous_token_hash` | `CHAR(64)` | Không | `NULL` | Băm của token liền trước, để nhận ra token cũ bị dùng lại |
| `rotated_at` | `TIMESTAMPTZ` | Không | `NULL` | Lần xoay vòng gần nhất |
| `last_seen_at` | `TIMESTAMPTZ` | Có | `NOW()` | Lần hoạt động gần nhất, để tính 30 phút không hoạt động |
| `expires_at` | `TIMESTAMPTZ` | Có | Không có | 12 giờ sau khi đăng nhập (`> created_at`) |
| `revoked_at` | `TIMESTAMPTZ` | Không | `NULL` | Thời điểm hủy: đăng xuất, đổi hoặc đặt lại mật khẩu, khóa tài khoản, token cũ bị dùng lại |
| `created_at` | `TIMESTAMPTZ` | Có | `NOW()` | Thời điểm đăng nhập |

Dòng đã hết hạn hoặc đã hủy quá một ngày được tác vụ định kỳ xóa.

---

## Phần IV. Đặc tả Ràng buộc Toàn vẹn (Integrity Constraints)

### 1. Ràng buộc Duy nhất (Unique Constraints)

| Mã | Bảng áp dụng | Thuộc tính / Tổ hợp thuộc tính | Điều kiện áp dụng | Mô tả ràng buộc |
|---|---|---|---|---|
| **UK-01** | `users` | `username` | Toàn bảng (không phân biệt hoa/thường) | Tên đăng nhập là duy nhất trên toàn hệ thống |
| **UK-02** | `rooms` | `code` | Toàn bảng (không phân biệt hoa/thường) | Mã phòng là duy nhất trong tòa nhà |
| **UK-03** | `charge_types` | `name` | Toàn bảng (không phân biệt hoa/thường) | Tên khoản thu là duy nhất trong danh mục bảng giá |
| **UK-04** | `charge_prices` | `(charge_type_id, effective_from)` | Toàn bảng | Mỗi khoản thu không được có 2 mức đơn giá trùng ngày bắt đầu hiệu lực |
| **UK-05** | `charge_types` | `meter_type` | Chỉ áp dụng khi `calculation_method = 'METER'` và `is_active = true` | Mỗi loại công tơ (điện, nước) chỉ có một khoản thu đang dùng |
| **UK-06** | `meter_readings` | `(room_id, meter_type, period)` | Toàn bảng | Mỗi phòng trong một kỳ chỉ có tối đa 1 bản ghi chỉ số điện và 1 bản ghi chỉ số nước |
| **UK-07** | `billing_periods` | `period` | Toàn bảng | Mỗi tháng (`YYYY-MM`) chỉ có duy nhất 1 kỳ hóa đơn |
| **UK-08** | `invoices` | `(room_id, period_id)` | Chỉ áp dụng khi `invoice_type = 'MONTHLY'` | Mỗi phòng trong một kỳ chỉ được phát hành tối đa 1 hóa đơn tháng |
| **UK-09** | `invoices` | `code` | Toàn bảng | Mã hóa đơn (`HD-YYYYMM-Pxxx`) là duy nhất |
| **UK-10** | `payments` | `receipt_number` | Toàn bảng | Số biên lai (`BL-YYYYMM-xxxx`) là duy nhất |
| **UK-11** | `contract_occupants` | `contract_id` | Chỉ áp dụng khi `is_primary = true` | Mỗi hợp đồng chỉ có đúng 1 người đứng tên chính |
| **UK-12** | `payment_cancellation_requests` | `payment_id` | Chỉ áp dụng khi `status = 'PENDING'` | Một giao dịch thanh toán tại một thời điểm chỉ có tối đa 1 yêu cầu hủy đang chờ duyệt |
| **UK-13** | `contracts` | `contract_number` | Chỉ áp dụng khi `contract_number IS NOT NULL` | Số hợp đồng giấy (nếu có) là duy nhất |
| **UK-14** | `charge_types` | `calculation_method` | Chỉ áp dụng khi `calculation_method = 'CONTRACT_RENT'` | Chỉ có một khoản "Tiền phòng" của hệ thống |
| **UK-15** | `invoices` | `contract_id` | Chỉ áp dụng khi `invoice_type = 'SETTLEMENT'` | Mỗi hợp đồng có tối đa một hóa đơn thanh lý |
| **UK-16** | `notifications` | `(related_id, type)` | Chỉ áp dụng khi `related_type = 'INVOICE'` | Mỗi hóa đơn chỉ có một thông báo cho mỗi loại, kể cả khi tác vụ định kỳ chạy lại |
| **UK-17** | `invoice_refunds` | `refund_number` | Toàn bảng | Số phiếu hoàn tiền (`PH-YYYYMM-xxxx`) là duy nhất |
| **UK-18** | `invoice_refunds` | `credit_payment_id` | Chỉ áp dụng khi `credit_payment_id IS NOT NULL` | Mỗi thanh toán `CREDIT` thuộc đúng một phiếu hoàn tiền |
| **UK-19** | `invoices` | `(contract_id, coverage_from)` | Chỉ áp dụng khi `invoice_type = 'RENT_CYCLE'` | Mỗi chu kỳ của hợp đồng có tối đa một hóa đơn, tác vụ định kỳ chạy lại không lập trùng |
| **UK-20** | `meter_replacements` | `(room_id, meter_type, period)` | Chỉ áp dụng khi `status IN ('PENDING', 'APPROVED')` | Mỗi phòng, loại công tơ, kỳ có tối đa một phiếu thay công tơ chờ duyệt hoặc đã duyệt (`METER_REPLACEMENT_EXISTS`); phiếu bị từ chối hoặc đã rút không giữ chỗ |
| **UK-21** | `meter_readings` | `replacement_id` | Chỉ áp dụng khi `replacement_id` có giá trị | Mỗi phiếu thay công tơ gắn với tối đa một dòng chỉ số |
| **UK-22** | `refund_cancellation_requests` | `refund_id` | Chỉ áp dụng khi `status = 'PENDING'` | Một phiếu hoàn tiền tại một thời điểm chỉ có tối đa 1 yêu cầu hủy đang chờ duyệt (`REFUND_CANCELLATION_ALREADY_PENDING`) |

---

### 2. Ràng buộc Miền giá trị & Công thức nội bảng (Domain & Tuple Constraints)

| Mã | Bảng áp dụng | Nội dung ràng buộc |
|---|---|---|
| **CK-01** | `building_settings` | Bảng chỉ có duy nhất 1 bản ghi cấu hình tòa nhà (`id = 1`); ngày thu mặc định từ `1` đến `31`; số ngày hạn thanh toán từ `0` đến `60`; đơn vị làm tròn cố định là `1.000` đ. |
| **CK-02** | `rooms` | Tầng (`floor`) từ `0` đến `100`; diện tích (`area_m2`) lớn hơn `0`; giá niêm yết (`listed_price`) không âm. |
| **CK-03** | `occupants` | Khi bản ghi chưa bị ẩn (`is_anonymized = false`), bắt buộc phải có đủ 4 trường: Họ tên, Ngày sinh, Quê quán và Số CCCD gồm đúng 12 chữ số. Khi đã ẩn (`is_anonymized = true`), cho phép để trống Ngày sinh, Quê quán, CCCD, SĐT nhưng vẫn phải giữ Họ tên. |
| **CK-04** | `contracts` | Ngày kết thúc (`end_date`) phải sau ngày bắt đầu (`start_date`); ngày kết thúc thực tế (`ended_on`) được phép trước `start_date` khi hủy hợp đồng chưa hiệu lực; giá thuê (`monthly_rent > 0`), chu kỳ thu tiền phòng (`rent_cycle_months` từ `1` đến `12`), tiền cọc (`deposit >= 0`) và chỉ số điện/nước bàn giao (`>= 0`); ngày ký không sau hôm nay. Chỉ số trả phòng và số tiền cọc trả lại chỉ có khi hợp đồng đã kết thúc; chỉ số trả phòng `>= 0` (thay công tơ thì có thể nhỏ hơn chỉ số bàn giao, máy chủ kiểm tra theo từng công tơ); số trả lại từ `0` đến `deposit`. |
| **CK-05** | `contract_occupants` | Ngày rời đi (`move_out_date`, nếu có) phải lớn hơn hoặc bằng ngày vào ở (`move_in_date`). |
| **CK-06** | `charge_types` | Độ dài tên khoản thu từ `1` đến `50` ký tự; trường loại công tơ (`meter_type`) bắt buộc có giá trị (`ELECTRICITY` hoặc `WATER`) khi và chỉ khi cách tính là theo chỉ số (`METER`). |
| **CK-07** | `charge_prices` | Đơn giá (`unit_price`) là số nguyên từ `0` đến `1.000.000.000`. |
| **CK-08** | `contract_services` | Số lượng đăng ký (`quantity`) phải `>= 1`; kỳ kết thúc áp dụng (`to_period`, nếu có) không được nhỏ hơn kỳ bắt đầu (`from_period`). |
| **CK-09** | `meter_readings` | Chỉ số cũ `previous_reading >= 0`. Không thay công tơ (`replacement_id` rỗng, không có bản chép): `current_reading >= previous_reading`. Có thay công tơ (đủ `replacement_id` và bản chép): `replaced_old_final >= previous_reading` và `current_reading >= replaced_new_start`. Cột `consumption` là cột sinh tự động theo hai trường hợp trên. |
| **CK-10** | `billing_periods` | Hạn thanh toán (`due_date`) phải lớn hơn hoặc bằng ngày thu (`billing_date`); mã kỳ đúng định dạng `YYYY-MM`. |
| **CK-11** | `extra_charges` | Số tiền phát sinh (`amount`) phải lớn hơn `0` và mô tả không được để trống. |
| **CK-12** | `invoices` | Đảm bảo tính nhất quán các cột tiền trên hóa đơn:<br>- `total_amount = subtotal + rounding_amount` (trong đó `total_amount` chia hết cho `1.000`)<br>- `amount_due = total_amount + adjustment_total >= 0`<br>- `paid_amount >= 0`, `0 <= refunded_amount <= paid_amount`<br>- `balance >= 0`, `refund_due >= 0`, không cùng lớn hơn `0`, và `balance - refund_due = amount_due - (paid_amount - refunded_amount)` (trả thừa sau phiếu điều chỉnh giảm thì ghi vào `refund_due`)<br>- `total_amount` là `subtotal` làm tròn gần nhất đến `1.000` (`rounding_amount` từ `-499` đến `500`)<br>- `status` khớp số tiền: `OVERPAID` khi `refund_due > 0`, `PAID` khi `balance = 0`, `PARTIALLY_PAID` khi đã trả một phần, còn lại `UNPAID`<br>- `MONTHLY` có `period_id`, `SETTLEMENT` và `RENT_CYCLE` không có; `RENT_CYCLE` có `coverage_from <= coverage_to`, loại khác không có<br>- `issued_by` chỉ được trống với `RENT_CYCLE` |
| **CK-13** | `invoice_lines` | Số lượng (`quantity >= 0`), đơn giá (`unit_price >= 0`), thành tiền `amount = quantity × unit_price`, riêng dòng tính theo ngày thì `amount` = làm tròn(`quantity × unit_price × days_charged / days_in_period`) với `1 <= days_charged <= days_in_period`; nếu dòng tính theo chỉ số (`METER`) thì bắt buộc có cả `previous_reading` và `current_reading`. |
| **CK-14** | `invoice_adjustments` | Số tiền điều chỉnh (`amount`) khác `0`; lý do không được để trống; trạng thái `PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN`; khi duyệt (`status = 'APPROVED'`), người duyệt (`decided_by`) phải khác người lập phiếu (`requested_by`); rút lại (`WITHDRAWN`) thì `decided_by = requested_by`; người lập phiếu có vai trò duyệt vẫn được tự từ chối phiếu của mình. |
| **CK-15** | `payments` | Số tiền thanh toán (`amount`) lớn hơn `0`; tên người nộp (`payer_name`) không được để trống. Hình thức là `CASH`, `BANK_TRANSFER`, `DEPOSIT` hoặc `CREDIT`. |
| **CK-16** | `payment_cancellation_requests` | Lý do yêu cầu hủy không được để trống; trạng thái `PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN`; khi duyệt, người duyệt hủy (`decided_by`) phải khác người gửi yêu cầu (`requested_by`); rút lại thì `decided_by = requested_by`; người gửi có vai trò duyệt vẫn được tự từ chối yêu cầu của mình. |
| **CK-17** | `expenses` | Số tiền chi (`amount`) phải lớn hơn `0`. |
| **CK-18** | `invoice_refunds` | Số tiền lớn hơn `0`; cách hoàn là `CASH`, `BANK_TRANSFER` hoặc `OFFSET`; `OFFSET` khi và chỉ khi có `target_invoice_id` và `credit_payment_id`, khi đó không có `recipient_name`; cách khác bắt buộc có người nhận (1 đến 100 ký tự); hóa đơn được cấn trừ khác hóa đơn trả thừa; `refunded_on` không sau hôm nay; trạng thái `VALID`, `PENDING_CANCELLATION`, `CANCELLED`; `CANCELLED` khi và chỉ khi có đủ `cancelled_at` và `cancel_reason`. |
| **CK-19** | `meter_replacements` | Loại công tơ `ELECTRICITY` hoặc `WATER`; `period` là kỳ chứa `replaced_on`; hai chỉ số `>= 0`; lý do 5 đến 500 ký tự; trạng thái `PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN`; chờ duyệt thì chưa có người duyệt, thời điểm duyệt và ngược lại; khi duyệt, người duyệt khác người lập; rút lại thì `decided_by = requested_by`; từ chối phải có ghi chú. |
| **CK-20** | `refund_cancellation_requests` | Lý do 5 đến 500 ký tự; trạng thái `PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN`; chờ duyệt thì chưa có người duyệt, thời điểm duyệt và ngược lại; khi duyệt, người duyệt khác người gửi; rút lại thì `decided_by = requested_by`; từ chối phải có ghi chú. |
| **CK-21** | `notifications` | Loại thông báo thuộc 6 giá trị ở bảng 21; `related_type` và `related_id` cùng có hoặc cùng không, `related_type` thuộc 6 giá trị ở bảng 21. |

---

### 3. Ràng buộc Toàn vẹn Liên bảng & Nghiệp vụ (Inter-table & Business Integrity Rules)

| Mã | Quy tắc toàn vẹn | Bảng liên quan | Mô tả chi tiết |
|---|---|---|---|
| **IR-01** | **Không giao thời gian hợp đồng của cùng một phòng** | `rooms`, `contracts` | Khoảng thời gian hiệu lực `[start_date, COALESCE(ended_on, end_date)]` của hai hợp đồng bất kỳ thuộc cùng một phòng không được chồng lấn nhau. Tại một thời điểm, một phòng chỉ có tối đa 1 hợp đồng ở trạng thái `ACTIVE`. Hai đầu khoảng đều tính, nên hợp đồng mới phải bắt đầu sau ngày kết thúc của hợp đồng trước. Hợp đồng hủy trước khi vào ở (`ended_on < start_date`) không chiếm thời gian nào. Bảo đảm bằng ràng buộc loại trừ `contracts_period_overlap`. |
| **IR-02** | **Đồng bộ trạng thái phòng và hợp đồng** | `rooms`, `contracts` | Không cho phép đặt cờ bảo trì (`is_under_maintenance = true`) hoặc chuyển phòng về trạng thái trống khi phòng đang có hợp đồng `ACTIVE` hoặc `UPCOMING`. Hợp đồng có `start_date` trong tương lai (`UPCOMING`) thì phòng vẫn giữ trạng thái trống cho tới ngày `start_date`. |
| **IR-03** | **Số người ở tối thiểu của hợp đồng** | `contracts`, `contract_occupants` | Mỗi hợp đồng đang hiệu lực phải luôn có ít nhất 1 người ở đang cư trú (`move_out_date IS NULL`). Không cho phép xóa hoặc ghi nhận rời đi đối với người ở cuối cùng (hoặc người đứng tên duy nhất) khi chưa kết thúc hợp đồng. |
| **IR-04** | **Tách biệt vai trò người thuê và nhân viên** | `users`, `user_roles` | Một tài khoản nhân viên có thể giữ một hoặc nhiều vai trò (`SYSTEM_ADMIN`, `OWNER`, `MANAGER`, `ACCOUNTANT`), nhưng tài khoản người thuê chỉ được giữ duy nhất vai trò `TENANT`. |
| **IR-05** | **Vòng đời tài khoản người thuê sau khi kết thúc HĐ** | `contracts`, `users` | Khi hợp đồng kết thúc (`ended_on` có giá trị), tài khoản người thuê ở chế độ chỉ đọc trong 30 ngày kể từ `ended_on` (chỉ được xem dữ liệu, không được gửi yêu cầu mới); sau đó bị từ chối đăng nhập như `LOCKED`. Trạng thái này **tính khi đọc**, không cần tác vụ định kỳ. |
| **IR-06** | **Liên tục chỉ số công tơ giữa các kỳ & khóa sau phát hành** | `contracts`, `meter_readings`, `invoices` | Chỉ số cũ (`previous_reading`) của kỳ hiện tại phải bằng chỉ số mới (`current_reading`) của kỳ liền trước (hoặc bằng chỉ số bàn giao của hợp đồng nếu là kỳ đầu tiên của hợp đồng, kể cả khi phòng đã có chỉ số của người thuê trước). Khi hóa đơn của phòng trong kỳ đã phát hành, bản ghi chỉ số bị khóa (`is_locked = true`), không cho phép sửa/xóa. |
| **IR-07** | **Bảo toàn dữ liệu lịch sử bảng giá, hợp đồng và dòng hóa đơn** | `charge_prices`, `contracts`, `invoices`, `invoice_lines` | - Đơn giá đã dùng lập hóa đơn (`is_used = true`) không được sửa hoặc xóa.<br>- Hợp đồng đã phát sinh hóa đơn không được sửa `start_date`, `room_id`, `monthly_rent`, `initial_electricity_reading`, `initial_water_reading`.<br>- Dòng hóa đơn (`invoice_lines`) lưu giá trị đã chụp cứng tại thời điểm phát hành, không tham chiếu ngược để tính lại khi đổi bảng giá hoặc biến động người ở. |
| **IR-08** | **Số còn nợ tính từ một nguồn, an toàn khi ghi đồng thời** | `invoices`, `payments`, `invoice_adjustments`, `invoice_refunds` | Trigger tính lại `adjustment_total` (tổng phiếu `APPROVED`), `amount_due`, `paid_amount` (tổng thanh toán `VALID`, `PENDING_CANCELLATION`), `refunded_amount` (tổng phiếu hoàn tiền `VALID`, `PENDING_CANCELLATION`), `balance`, `refund_due`, `status` sau mỗi lần thêm thanh toán, đổi trạng thái thanh toán, thêm hoặc duyệt phiếu điều chỉnh, thêm hoặc đổi trạng thái phiếu hoàn tiền; máy chủ không ghi các cột này. Trigger khóa dòng hóa đơn trước khi kiểm tra và cộng, nên khi hai người ghi cùng lúc thì người sau thấy số mới: hóa đơn đã trả đủ hoặc trả thừa thì báo `INVOICE_ALREADY_PAID`, nộp vượt thì `AMOUNT_EXCEEDS_BALANCE`, điều chỉnh làm số phải trả nhỏ hơn `0` thì `ADJUSTMENT_EXCEEDS_TOTAL`. Điều chỉnh làm số phải trả nhỏ hơn số đã trả thì hóa đơn thành `OVERPAID` (IR-13). |
| **IR-09** | **Ràng buộc thời gian thực tế của giao dịch tài chính** | `payments`, `expenses`, `invoice_refunds` | Ngày nộp tiền (`paid_on`), ngày chi (`spent_on`) và ngày hoàn tiền (`refunded_on`) không được lớn hơn ngày hiện tại theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`). |
| **IR-10** | **Bất biến dữ liệu tài chính & bắt buộc ghi nhật ký** | Toàn bộ bảng tài chính, `occupants`, `audit_logs` | Không xóa vật lý (`DELETE`) đối với tài khoản, hợp đồng, hóa đơn, phiếu điều chỉnh, thanh toán, phiếu hoàn tiền, yêu cầu và nhật ký. Mọi thao tác thay đổi dữ liệu tiền, hợp đồng, tài khoản và việc xem/xuất CCCD đều phải sinh bản ghi `audit_logs` trong cùng giao dịch. Không sửa: nhật ký, dòng hóa đơn, lần gia hạn; nội dung hóa đơn đã phát hành (chỉ các cột tự tính của IR-08 thay đổi); nội dung thanh toán và phiếu hoàn tiền (chỉ đổi trạng thái hủy); phiếu điều chỉnh, yêu cầu hủy thanh toán, yêu cầu hủy phiếu hoàn, phiếu thay công tơ đã xử lý hoặc đã rút. |
| **IR-11** | **CCCD không trùng trong cùng thời gian ở** | `occupants`, `contract_occupants` | Số CCCD của người ở mới không được trùng với người ở khác có khoảng `[move_in_date, move_out_date]` giao nhau. Người đã rời đi (kể cả chưa bị ẩn dữ liệu) vẫn được nhập lại cho hợp đồng mới. Ngày rời đi không tính là còn ở, nên người trả phòng này và nhận phòng khác trong cùng một ngày vẫn hợp lệ. |
| **IR-12** | **Thanh lý hợp đồng và tiền cọc** | `contracts`, `invoices`, `payments` | Khi kết thúc hợp đồng, máy chủ ghi chỉ số trả phòng và lập tối đa một hóa đơn thanh lý (`SETTLEMENT`) gồm: tiền phòng và khoản cố định cho những ngày chưa có hóa đơn tháng, tính theo số ngày; điện nước từ chỉ số gần nhất đến chỉ số trả phòng; khoản phát sinh (hư hỏng, phạt chấm dứt trước hạn). Tiền cọc được cấn trừ vào hóa đơn thanh lý trước, rồi các hóa đơn còn nợ khác của hợp đồng theo hạn sớm nhất, mỗi lần là một thanh toán `DEPOSIT`; phần còn lại ghi vào `deposit_refund_amount`. Tổng cấn trừ cộng số trả lại không vượt `deposit` (`DEPOSIT_EXCEEDED`); thanh toán `DEPOSIT` không hủy được (`PAYMENT_NOT_CANCELLABLE`). Cọc không đủ thì phần thiếu vẫn là công nợ của hợp đồng. |
| **IR-13** | **Hoàn tiền trả thừa** | `invoices`, `invoice_refunds`, `payments`, `payment_cancellation_requests` | Phiếu hoàn tiền chỉ lập khi hóa đơn có `refund_due > 0` (`NO_REFUND_DUE`), số tiền không vượt `refund_due` (`AMOUNT_EXCEEDS_REFUND_DUE`); trigger khóa dòng hóa đơn trước khi kiểm tra. `OFFSET`: hóa đơn được cấn trừ cùng hợp đồng, và thanh toán `CREDIT` ở hóa đơn đó khớp phiếu về hóa đơn, số tiền, hình thức. Thanh toán `CREDIT` không hủy riêng được, chỉ hủy cùng phiếu hoàn cấn trừ đã hủy (IR-16). Không hủy thanh toán nếu sau khi hủy `paid_amount` nhỏ hơn `refunded_amount` (`PAYMENT_HAS_REFUND`), kiểm tra cả lúc gửi yêu cầu hủy và lúc duyệt. |
| **IR-14** | **Tiền phòng thu trước theo chu kỳ** | `contracts`, `contract_renewals`, `invoices` | Đoạn của hợp đồng: đoạn gốc và mỗi lần gia hạn, mỗi đoạn có giá thuê và chu kỳ riêng. Đoạn có chu kỳ từ 2 tháng chia thành chu kỳ theo tháng dương lịch (chu kỳ đầu từ ngày bắt đầu đoạn đến hết tháng thứ N, chu kỳ cuối dừng ở ngày kết thúc đoạn); mỗi chu kỳ một hóa đơn `RENT_CYCLE`, lập khi nhập hợp đồng (chu kỳ đầu) và bởi tác vụ định kỳ 5 ngày trước ngày bắt đầu chu kỳ. Mỗi ngày ở chỉ tính tiền phòng một lần: hóa đơn tháng và hóa đơn thanh lý bỏ tiền phòng của ngày thuộc đoạn thu trước; hóa đơn chu kỳ bỏ tháng đã có tiền phòng trên hóa đơn tháng. Không sửa chu kỳ, giá thuê, ngày bắt đầu khi hợp đồng đã có hóa đơn; không sửa ngày kết thúc khi ngày cũ hoặc mới nằm trong hóa đơn chu kỳ đã lập (`CONTRACT_HAS_INVOICE`). |
| **IR-15** | **Thay công tơ** | `meter_replacements`, `meter_readings`, `invoices` | Phiếu chờ duyệt: chưa ghi được chỉ số của kỳ cho công tơ đó, phòng chưa lập được hóa đơn của kỳ. Kỳ có phiếu đã duyệt: dòng chỉ số bắt buộc kèm phiếu đó và bản chép khớp phiếu (trigger `meter_readings_replacement_match`); hóa đơn tách một dòng cho mỗi công tơ. Duyệt phiếu thì xóa dòng chỉ số của kỳ đã ghi trước đó để ghi lại theo công tơ mới. Phiếu chỉ áp cho hợp đồng đang hiệu lực vào ngày thay: lập phiếu cần phòng có hợp đồng chưa kết thúc đã bắt đầu không sau ngày thay; hợp đồng bắt đầu sau ngày thay dùng chỉ số bàn giao của công tơ mới, phiếu không áp dụng. Kỳ đã phát hành hóa đơn tháng của phòng, hoặc ngày thay thuộc hợp đồng đã thanh lý: không lập, không duyệt phiếu (`METER_READING_LOCKED`). Phiếu bị từ chối hoặc đã rút không áp dụng, không giữ chỗ (UK-20). |
| **IR-16** | **Hủy phiếu hoàn tiền** | `invoice_refunds`, `refund_cancellation_requests`, `payments`, `invoices` | Phiếu hoàn chỉ đổi trạng thái theo quy trình: `VALID` sang `PENDING_CANCELLATION` khi gửi yêu cầu hủy; `PENDING_CANCELLATION` sang `CANCELLED` khi duyệt, hoặc về `VALID` khi từ chối, rút lại (trigger `invoice_refunds_guard_update`; phiếu đã hủy không đổi nữa: `REFUND_ALREADY_CANCELLED`). Mỗi lần đổi trạng thái thì hóa đơn trả thừa được tính lại (IR-08); phiếu chờ hủy vẫn tính, phiếu đã hủy không tính. Phiếu `OFFSET` bị hủy thì thanh toán `CREDIT` đi kèm chuyển `CANCELLED` trong cùng giao dịch, hóa đơn được cấn trừ nợ lại; trigger `payments_guard_update` chỉ cho hủy thanh toán `CREDIT` khi phiếu hoàn gắn với nó đã hủy. Bỏ khoản `CREDIT` mà số đã trả còn lại của hóa đơn được cấn trừ nhỏ hơn số hóa đơn đó đã hoàn thì không cho hủy (`REFUND_TARGET_HAS_REFUND`, kiểm tra lúc gửi yêu cầu và lúc duyệt). |
| **IR-17** | **Rút lại phiếu, yêu cầu chờ duyệt** | `invoice_adjustments`, `payment_cancellation_requests`, `refund_cancellation_requests`, `meter_replacements` | Chỉ người gửi rút được phiếu, yêu cầu còn `PENDING` (máy chủ kiểm tra người gọi: `NOT_REQUESTER`; CSDL kiểm tra `decided_by = requested_by` khi `WITHDRAWN`). Rút lại không đổi số tiền nào: yêu cầu hủy thanh toán thì thanh toán về `VALID`, yêu cầu hủy phiếu hoàn thì phiếu về `VALID`. Phiếu đã rút không duyệt, từ chối hay rút lại được nữa (`REQUEST_ALREADY_PROCESSED`). |

