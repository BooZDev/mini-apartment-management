-- US-34: gửi thư thật qua Resend. Bảng hộp thư thử giữ thêm trạng thái gửi của từng thư.
-- MOCK: chép ở chế độ mock, không bao giờ gửi. PENDING: chờ gửi. SENT: Resend đã nhận. FAILED: thôi gửi.
alter table public.notification_email_captures
  add column delivery_status varchar(10) not null default 'MOCK'
    constraint notification_email_captures_delivery_status_check
    check (delivery_status in ('MOCK', 'PENDING', 'SENT', 'FAILED')),
  add column attempts smallint not null default 0 check (attempts >= 0),
  add column provider_message_id varchar(100),
  add column last_error varchar(60),
  add column sent_at timestamptz;

create index notification_email_captures_pending_idx
  on public.notification_email_captures (captured_at)
  where delivery_status = 'PENDING';
