-- US-34: hộp thư thử nghiệm. Một thông báo tạo tối đa một bản thư.
create table public.notification_email_captures (
  notification_id uuid primary key references public.notifications (id) on delete cascade,
  recipient_email varchar(150) not null,
  subject varchar(150) not null,
  body text not null,
  captured_at timestamptz not null default now()
);

alter table public.notification_email_captures enable row level security;
revoke all on public.notification_email_captures from anon, authenticated;
