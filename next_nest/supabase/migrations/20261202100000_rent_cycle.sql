-- BR-26 Đóng tiền phòng theo chu kỳ nhiều tháng (đặc tả API 0.12, mục 5.8; CTR-02, CTR-06, CTR-07).
-- Hợp đồng ghi chu kỳ 1 đến 12 tháng; chu kỳ chỉ đổi khi gia hạn. Đoạn có chu kỳ từ 2 tháng thì tiền
-- phòng thu trước bằng hóa đơn RENT_CYCLE (không thuộc kỳ tháng); tác vụ định kỳ lập hóa đơn thì
-- không có người lập (hệ thống).

-- ---------------------------------------------------------------------
-- 1. Chu kỳ của hợp đồng và của lần gia hạn
-- ---------------------------------------------------------------------
alter table public.contracts
  add column rent_cycle_months smallint not null default 1,
  add constraint contracts_rent_cycle_months check (rent_cycle_months between 1 and 12);

-- null: giữ chu kỳ của đoạn trước
alter table public.contract_renewals
  add column rent_cycle_months smallint,
  add constraint contract_renewals_rent_cycle_months check (rent_cycle_months is null or rent_cycle_months between 1 and 12);

-- ---------------------------------------------------------------------
-- 2. Hóa đơn tiền phòng theo chu kỳ
-- ---------------------------------------------------------------------
alter table public.invoices
  add column coverage_from date,
  add column coverage_to   date,
  alter column issued_by drop not null;

alter table public.invoices drop constraint invoices_type;
alter table public.invoices
  add constraint invoices_type check (invoice_type in ('MONTHLY', 'SETTLEMENT', 'RENT_CYCLE')),
  -- Khoảng ngày trả tiền phòng: có khi và chỉ khi RENT_CYCLE
  add constraint invoices_coverage check (
    (invoice_type = 'RENT_CYCLE') = (coverage_from is not null)
    and (coverage_from is null) = (coverage_to is null)
    and (coverage_to is null or coverage_to >= coverage_from)),
  -- Chỉ hóa đơn chu kỳ do tác vụ định kỳ lập mới không có người lập
  add constraint invoices_issued_by check (issued_by is not null or invoice_type = 'RENT_CYCLE');

-- Mỗi (hợp đồng, ngày bắt đầu chu kỳ) một hóa đơn: tác vụ định kỳ chạy lại không lập trùng
create unique index invoices_rent_cycle_uk on public.invoices (contract_id, coverage_from) where invoice_type = 'RENT_CYCLE';

-- Khoảng ngày của hóa đơn chu kỳ cũng không sửa (thay bản trong 20261201100000_invoice_refunds.sql)
create or replace function public.invoices_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.code, new.invoice_type, new.period_id, new.room_id, new.contract_id, new.primary_tenant_name,
      new.billing_date, new.due_date, new.subtotal, new.rounding_amount, new.total_amount,
      new.coverage_from, new.coverage_to, new.issued_by, new.issued_at)
     is distinct from
     (old.code, old.invoice_type, old.period_id, old.room_id, old.contract_id, old.primary_tenant_name,
      old.billing_date, old.due_date, old.subtotal, old.rounding_amount, old.total_amount,
      old.coverage_from, old.coverage_to, old.issued_by, old.issued_at) then
    perform public.raise_business_error('IMMUTABLE_RECORD', 'Hóa đơn đã phát hành chỉ thay đổi qua điều chỉnh, thanh toán hoặc hoàn tiền');
  end if;
  if (new.adjustment_total, new.amount_due, new.paid_amount, new.refunded_amount, new.balance, new.refund_due, new.status)
     is distinct from (old.adjustment_total, old.amount_due, old.paid_amount, old.refunded_amount, old.balance, old.refund_due, old.status)
     and coalesce(current_setting('app.invoice_recalc', true), '') <> 'on' then
    perform public.raise_business_error('IMMUTABLE_RECORD', 'Số đã trả, đã hoàn, còn nợ, trạng thái hóa đơn do CSDL tự tính');
  end if;
  return new;
end $$;
