-- BR-39 Hoàn tiền trả thừa (đặc tả API 0.12: REF-01 đến REF-03, mục 4.3).
-- Phiếu điều chỉnh giảm được làm số phải trả nhỏ hơn số đã trả; phần trả thừa (refund_due)
-- được trả lại người thuê hoặc cấn trừ sang hóa đơn còn nợ khác của cùng hợp đồng
-- bằng thanh toán CREDIT. Trước đây trigger chặn mọi trường hợp này (ADJUSTMENT_BELOW_PAID)
-- nên hóa đơn đã trả đủ có sai sót không sửa được.

-- ---------------------------------------------------------------------
-- 1. Hóa đơn: số đã hoàn, số trả thừa, trạng thái OVERPAID
-- ---------------------------------------------------------------------
alter table public.invoices
  add column refunded_amount bigint not null default 0,
  add column refund_due      bigint not null default 0;

alter table public.invoices
  drop constraint invoices_paid_amount,
  drop constraint invoices_balance,
  drop constraint invoices_status_check,
  drop constraint invoices_status_match;

alter table public.invoices
  add constraint invoices_paid_amount check (paid_amount >= 0 and refunded_amount between 0 and paid_amount),
  -- Còn nợ và trả thừa không cùng lớn hơn 0; hiệu của hai số bằng số phải trả trừ số đã trả thực
  add constraint invoices_balance check (
    balance >= 0 and refund_due >= 0 and (balance = 0 or refund_due = 0)
    and balance - refund_due = amount_due - (paid_amount - refunded_amount)),
  add constraint invoices_status_check check (status in ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERPAID')),
  -- Trạng thái lưu phải khớp số tiền; OVERDUE tính khi đọc
  add constraint invoices_status_match check (status = case when refund_due > 0 then 'OVERPAID'
                                                            when balance = 0 then 'PAID'
                                                            when paid_amount - refunded_amount > 0 then 'PARTIALLY_PAID'
                                                            else 'UNPAID' end);

-- ---------------------------------------------------------------------
-- 2. Thanh toán CREDIT: cấn trừ tiền trả thừa của hóa đơn khác, chỉ do REF-01 tạo
-- ---------------------------------------------------------------------
alter table public.payments drop constraint payments_method;
alter table public.payments
  add constraint payments_method check (method in ('CASH', 'BANK_TRANSFER', 'DEPOSIT', 'CREDIT'));

-- ---------------------------------------------------------------------
-- 3. Phiếu hoàn tiền
-- ---------------------------------------------------------------------
create table public.invoice_refunds (
  id                 uuid         primary key default gen_random_uuid(),
  refund_number      varchar(30)  not null,
  invoice_id         uuid         not null references public.invoices (id) on delete restrict,
  amount             bigint       not null,
  method             varchar(20)  not null,
  target_invoice_id  uuid         references public.invoices (id) on delete restrict,
  credit_payment_id  uuid         references public.payments (id) on delete restrict,
  recipient_name     varchar(100),
  reference_code     varchar(50),
  refunded_on        date         not null,
  note               text,
  recorded_by        uuid         not null references public.users (id),
  recorded_at        timestamptz  not null default now(),
  constraint invoice_refunds_amount      check (amount > 0),
  constraint invoice_refunds_method      check (method in ('CASH', 'BANK_TRANSFER', 'OFFSET')),
  -- OFFSET: có hóa đơn được cấn trừ và thanh toán CREDIT, không có người nhận; cách khác ngược lại
  constraint invoice_refunds_offset      check (
    (method = 'OFFSET') = (target_invoice_id is not null)
    and (method = 'OFFSET') = (credit_payment_id is not null)
    and (method = 'OFFSET') = (recipient_name is null)),
  constraint invoice_refunds_recipient   check (recipient_name is null or char_length(btrim(recipient_name)) between 1 and 100),
  constraint invoice_refunds_not_self    check (target_invoice_id is null or target_invoice_id <> invoice_id),
  constraint invoice_refunds_refunded_on check (refunded_on <= public.vn_today())
);
create unique index invoice_refunds_number_uk on public.invoice_refunds (refund_number);
create unique index invoice_refunds_credit_payment_uk on public.invoice_refunds (credit_payment_id) where credit_payment_id is not null;
create index invoice_refunds_invoice_idx on public.invoice_refunds (invoice_id);
create index invoice_refunds_refunded_on_idx on public.invoice_refunds (refunded_on);

create trigger invoice_refunds_no_delete before delete on public.invoice_refunds for each row execute function public.prevent_delete();
create trigger invoice_refunds_no_update before update on public.invoice_refunds for each row execute function public.prevent_update();

-- ---------------------------------------------------------------------
-- 4. Tính lại hóa đơn (thay bản cũ): cho phép trả thừa, tính số đã hoàn
-- ---------------------------------------------------------------------
create or replace function public.invoices_init_amounts()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.adjustment_total := 0;
  new.amount_due := new.total_amount;
  new.paid_amount := 0;
  new.refunded_amount := 0;
  new.balance := new.total_amount;
  new.refund_due := 0;
  new.status := case when new.total_amount = 0 then 'PAID' else 'UNPAID' end;
  return new;
end $$;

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
    from public.invoice_refunds f where f.invoice_id = p_invoice_id;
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

-- Các cột tổng hợp mới cũng chỉ đổi qua recalc_invoice
create or replace function public.invoices_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.code, new.invoice_type, new.period_id, new.room_id, new.contract_id, new.primary_tenant_name,
      new.billing_date, new.due_date, new.subtotal, new.rounding_amount, new.total_amount,
      new.issued_by, new.issued_at)
     is distinct from
     (old.code, old.invoice_type, old.period_id, old.room_id, old.contract_id, old.primary_tenant_name,
      old.billing_date, old.due_date, old.subtotal, old.rounding_amount, old.total_amount,
      old.issued_by, old.issued_at) then
    perform public.raise_business_error('IMMUTABLE_RECORD', 'Hóa đơn đã phát hành chỉ thay đổi qua điều chỉnh, thanh toán hoặc hoàn tiền');
  end if;
  if (new.adjustment_total, new.amount_due, new.paid_amount, new.refunded_amount, new.balance, new.refund_due, new.status)
     is distinct from (old.adjustment_total, old.amount_due, old.paid_amount, old.refunded_amount, old.balance, old.refund_due, old.status)
     and coalesce(current_setting('app.invoice_recalc', true), '') <> 'on' then
    perform public.raise_business_error('IMMUTABLE_RECORD', 'Số đã trả, đã hoàn, còn nợ, trạng thái hóa đơn do CSDL tự tính');
  end if;
  return new;
end $$;

-- Phiếu điều chỉnh: chỉ chặn khi số phải trả nhỏ hơn 0 (ADJ-01, ADJ-03 kiểm tra lại qua recalc_invoice)
create or replace function public.invoice_adjustments_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_total bigint;
  v_adj   bigint;
begin
  select i.total_amount, i.adjustment_total into v_total, v_adj
    from public.invoices i where i.id = new.invoice_id for update;
  if v_total + v_adj + new.amount < 0 then
    perform public.raise_business_error('ADJUSTMENT_EXCEEDS_TOTAL');
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 5. Hủy thanh toán: không hủy khoản cấn trừ (DEPOSIT, CREDIT); không hủy khi đã hoàn vượt phần còn lại
-- ---------------------------------------------------------------------
create or replace function public.payment_cancellation_requests_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_method   text;
  v_status   text;
  v_amount   bigint;
  v_paid     bigint;
  v_refunded bigint;
begin
  select p.method, p.status, p.amount, i.paid_amount, i.refunded_amount
    into v_method, v_status, v_amount, v_paid, v_refunded
    from public.payments p join public.invoices i on i.id = p.invoice_id
   where p.id = new.payment_id;
  if v_status = 'CANCELLED' then
    perform public.raise_business_error('PAYMENT_ALREADY_CANCELLED');
  end if;
  if v_method in ('DEPOSIT', 'CREDIT') then
    perform public.raise_business_error('PAYMENT_NOT_CANCELLABLE');
  end if;
  if v_paid - v_amount < v_refunded then
    perform public.raise_business_error('PAYMENT_HAS_REFUND');
  end if;
  return new;
end $$;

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
  if new.status <> old.status and old.method in ('DEPOSIT', 'CREDIT') then
    perform public.raise_business_error('PAYMENT_NOT_CANCELLABLE');
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 6. Phiếu hoàn tiền mới: không vượt số trả thừa; OFFSET đúng hợp đồng, khớp thanh toán CREDIT
-- ---------------------------------------------------------------------
create or replace function public.invoice_refunds_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_refund_due      bigint;
  v_contract        uuid;
  v_target_contract uuid;
  v_credit_invoice  uuid;
  v_credit_amount   bigint;
  v_credit_method   text;
begin
  select i.refund_due, i.contract_id into v_refund_due, v_contract
    from public.invoices i where i.id = new.invoice_id for update;
  if v_refund_due = 0 then
    perform public.raise_business_error('NO_REFUND_DUE');
  end if;
  if new.amount > v_refund_due then
    perform public.raise_business_error('AMOUNT_EXCEEDS_REFUND_DUE', 'Số trả thừa hiện tại: ' || v_refund_due);
  end if;
  if new.method = 'OFFSET' then
    select i.contract_id into v_target_contract from public.invoices i where i.id = new.target_invoice_id;
    if v_target_contract is distinct from v_contract then
      perform public.raise_business_error('VALIDATION_ERROR', 'Hóa đơn được cấn trừ phải cùng hợp đồng');
    end if;
    select p.invoice_id, p.amount, p.method into v_credit_invoice, v_credit_amount, v_credit_method
      from public.payments p where p.id = new.credit_payment_id;
    if v_credit_invoice is distinct from new.target_invoice_id or v_credit_amount is distinct from new.amount
       or v_credit_method is distinct from 'CREDIT' then
      -- Máy chủ ghi sai: lỗi lập trình
      perform public.raise_business_error('REFUND_CREDIT_MISMATCH', 'Thanh toán CREDIT không khớp phiếu hoàn tiền');
    end if;
  end if;
  return new;
end $$;

create trigger invoice_refunds_before_insert before insert on public.invoice_refunds
  for each row execute function public.invoice_refunds_before_insert();

create or replace function public.invoice_refunds_after_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.recalc_invoice(new.invoice_id, 'REFUND');
  return null;
end $$;

create trigger invoice_refunds_after_insert after insert on public.invoice_refunds
  for each row execute function public.invoice_refunds_after_insert();

-- ---------------------------------------------------------------------
-- 7. Bảo mật: API tự động của Supabase không đọc, ghi được
-- ---------------------------------------------------------------------
alter table public.invoice_refunds enable row level security;

do $$
declare
  r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on public.invoice_refunds from %I', r);
    end if;
  end loop;
end $$;
