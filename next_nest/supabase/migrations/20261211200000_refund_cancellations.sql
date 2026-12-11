-- =====================================================================
-- Hủy phiếu hoàn tiền: Kế toán gửi yêu cầu kèm lý do, Quản lý hoặc Chủ nhà duyệt (như hủy thanh toán).
-- Phiếu hoàn: VALID -> PENDING_CANCELLATION -> CANCELLED, hoặc về VALID khi từ chối, rút lại.
-- Phiếu chờ hủy vẫn tính vào số đã hoàn; phiếu đã hủy thì không. Phiếu cấn trừ bị hủy thì thanh toán
-- CREDIT đi kèm ở hóa đơn được cấn trừ cũng hủy, hóa đơn đó nợ lại.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Trạng thái phiếu hoàn tiền
-- ---------------------------------------------------------------------
alter table public.invoice_refunds
  add column status        varchar(30) not null default 'VALID',
  add column cancelled_at  timestamptz,
  add column cancel_reason text,
  add constraint invoice_refunds_status    check (status in ('VALID', 'PENDING_CANCELLATION', 'CANCELLED')),
  add constraint invoice_refunds_cancelled check ((status = 'CANCELLED') = (cancelled_at is not null and cancel_reason is not null));

-- Trước đây phiếu không được sửa gì; nay chỉ được đổi trạng thái theo quy trình hủy
drop trigger invoice_refunds_no_update on public.invoice_refunds;

create or replace function public.invoice_refunds_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.refund_number, new.invoice_id, new.amount, new.method, new.target_invoice_id, new.credit_payment_id,
      new.recipient_name, new.reference_code, new.refunded_on, new.note, new.recorded_by, new.recorded_at)
     is distinct from
     (old.refund_number, old.invoice_id, old.amount, old.method, old.target_invoice_id, old.credit_payment_id,
      old.recipient_name, old.reference_code, old.refunded_on, old.note, old.recorded_by, old.recorded_at) then
    perform public.raise_business_error('IMMUTABLE_RECORD', 'Phiếu hoàn tiền không được sửa, chỉ được yêu cầu hủy');
  end if;
  if old.status = 'CANCELLED' then
    perform public.raise_business_error('REFUND_ALREADY_CANCELLED');
  end if;
  if new.status <> old.status and not (
       (old.status = 'VALID' and new.status = 'PENDING_CANCELLATION')
       or (old.status = 'PENDING_CANCELLATION' and new.status in ('VALID', 'CANCELLED'))) then
    perform public.raise_business_error('IMMUTABLE_RECORD', 'Đổi trạng thái phiếu hoàn tiền sai quy trình');
  end if;
  return new;
end $$;

create trigger invoice_refunds_guard_update before update on public.invoice_refunds
  for each row execute function public.invoice_refunds_guard_update();

create or replace function public.invoice_refunds_after_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.recalc_invoice(new.invoice_id, 'REFUND');
  return null;
end $$;

create trigger invoice_refunds_after_status after update of status on public.invoice_refunds
  for each row when (old.status is distinct from new.status)
  execute function public.invoice_refunds_after_status();

-- ---------------------------------------------------------------------
-- 2. Số đã hoàn không tính phiếu đã hủy (thay bản trong 20261201100000_invoice_refunds.sql)
-- ---------------------------------------------------------------------
create or replace function public.recalc_invoice(p_invoice_id uuid, p_source text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_total    bigint;
  v_adj      bigint;
  v_paid     bigint;
  v_refunded bigint;
  v_due      bigint;
  v_net      bigint;
begin
  select i.total_amount into v_total from public.invoices i where i.id = p_invoice_id for update;
  select coalesce(sum(a.amount), 0) into v_adj
    from public.invoice_adjustments a where a.invoice_id = p_invoice_id and a.status = 'APPROVED';
  select coalesce(sum(p.amount), 0) into v_paid
    from public.payments p where p.invoice_id = p_invoice_id and p.status in ('VALID', 'PENDING_CANCELLATION');
  select coalesce(sum(f.amount), 0) into v_refunded
    from public.invoice_refunds f where f.invoice_id = p_invoice_id and f.status in ('VALID', 'PENDING_CANCELLATION');
  v_due := v_total + v_adj;
  v_net := v_paid - v_refunded;
  if v_due < 0 then
    perform public.raise_business_error('ADJUSTMENT_EXCEEDS_TOTAL');
  end if;
  -- Hủy thanh toán làm số đã trả nhỏ hơn số đã hoàn
  if v_net < 0 then
    perform public.raise_business_error('PAYMENT_HAS_REFUND');
  end if;
  perform set_config('app.invoice_recalc', 'on', true);
  update public.invoices
     set adjustment_total = v_adj,
         amount_due       = v_due,
         paid_amount      = v_paid,
         refunded_amount  = v_refunded,
         balance          = greatest(v_due - v_net, 0),
         refund_due       = greatest(v_net - v_due, 0),
         status           = case when v_net > v_due then 'OVERPAID'
                                 when v_net = v_due then 'PAID'
                                 when v_net > 0 then 'PARTIALLY_PAID'
                                 else 'UNPAID' end
   where id = p_invoice_id;
  perform set_config('app.invoice_recalc', 'off', true);
end $$;

-- ---------------------------------------------------------------------
-- 3. Thanh toán CREDIT chỉ hủy cùng phiếu hoàn cấn trừ đã hủy (thay bản trong 20261201100000_invoice_refunds.sql)
-- ---------------------------------------------------------------------
create or replace function public.payments_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.receipt_number, new.invoice_id, new.amount, new.method, new.reference_code,
      new.payer_occupant_id, new.payer_name, new.paid_on, new.recorded_by, new.recorded_at)
     is distinct from
     (old.receipt_number, old.invoice_id, old.amount, old.method, old.reference_code,
      old.payer_occupant_id, old.payer_name, old.paid_on, old.recorded_by, old.recorded_at) then
    perform public.raise_business_error('IMMUTABLE_RECORD', 'Thanh toán không được sửa, chỉ được yêu cầu hủy');
  end if;
  if old.status = 'CANCELLED' then
    perform public.raise_business_error('PAYMENT_ALREADY_CANCELLED');
  end if;
  if new.status <> old.status and old.method = 'DEPOSIT' then
    perform public.raise_business_error('PAYMENT_NOT_CANCELLABLE');
  end if;
  if new.status <> old.status and old.method = 'CREDIT' and not (
       new.status = 'CANCELLED'
       and exists (select 1 from public.invoice_refunds f where f.credit_payment_id = old.id and f.status = 'CANCELLED')) then
    perform public.raise_business_error('PAYMENT_NOT_CANCELLABLE');
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 4. Yêu cầu hủy phiếu hoàn tiền
-- ---------------------------------------------------------------------
create table public.refund_cancellation_requests (
  id             uuid        primary key default gen_random_uuid(),
  refund_id      uuid        not null references public.invoice_refunds (id) on delete restrict,
  reason         text        not null,
  status         varchar(20) not null default 'PENDING',
  requested_by   uuid        not null references public.users (id),
  requested_at   timestamptz not null default now(),
  decided_by     uuid        references public.users (id),
  decided_at     timestamptz,
  decision_note  text,
  constraint rcr_reason    check (char_length(btrim(reason)) between 5 and 500),
  constraint rcr_status    check (status in ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN')),
  constraint rcr_decided   check ((status = 'PENDING') = (decided_by is null and decided_at is null)),
  constraint rcr_no_self   check (status <> 'APPROVED' or decided_by <> requested_by),
  constraint rcr_note      check (status <> 'REJECTED' or char_length(btrim(coalesce(decision_note, ''))) > 0),
  constraint rcr_withdrawn check (status <> 'WITHDRAWN' or decided_by = requested_by)
);
-- -> REFUND_CANCELLATION_ALREADY_PENDING
create unique index refund_cancellation_requests_pending_uk on public.refund_cancellation_requests (refund_id)
  where status = 'PENDING';
create index refund_cancellation_requests_pending_idx on public.refund_cancellation_requests (requested_at)
  where status = 'PENDING';

create trigger refund_cancellation_requests_no_delete before delete on public.refund_cancellation_requests
  for each row execute function public.prevent_delete();
create trigger refund_cancellation_requests_guard_update before update on public.refund_cancellation_requests
  for each row execute function public.approval_guard_update();

create or replace function public.refund_cancellation_requests_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
begin
  select f.status into v_status from public.invoice_refunds f where f.id = new.refund_id;
  if v_status = 'CANCELLED' then
    perform public.raise_business_error('REFUND_ALREADY_CANCELLED');
  end if;
  return new;
end $$;

create trigger refund_cancellation_requests_before_insert before insert on public.refund_cancellation_requests
  for each row execute function public.refund_cancellation_requests_before_insert();

-- ---------------------------------------------------------------------
-- 5. Bảo mật: API tự động của Supabase không đọc, ghi được
-- ---------------------------------------------------------------------
alter table public.refund_cancellation_requests enable row level security;

do $$
declare
  r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on public.refund_cancellation_requests from %I', r);
    end if;
  end loop;
end $$;
