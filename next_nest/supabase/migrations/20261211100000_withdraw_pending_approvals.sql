-- =====================================================================
-- Rút lại phiếu, yêu cầu còn chờ duyệt: phiếu điều chỉnh, yêu cầu hủy thanh toán, phiếu thay công tơ.
-- Trạng thái WITHDRAWN; người đóng (decided_by) là chính người gửi. Phiếu thay công tơ đã rút
-- không còn giữ chỗ và không áp vào chỉ số như phiếu bị từ chối.
-- =====================================================================

-- 1. Phiếu điều chỉnh
alter table public.invoice_adjustments
  drop constraint invoice_adjustments_status,
  add constraint invoice_adjustments_status check (status in ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN')),
  add constraint invoice_adjustments_withdrawn check (status <> 'WITHDRAWN' or decided_by = requested_by);

-- 2. Yêu cầu hủy thanh toán
alter table public.payment_cancellation_requests
  drop constraint pcr_status,
  add constraint pcr_status check (status in ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN')),
  add constraint pcr_withdrawn check (status <> 'WITHDRAWN' or decided_by = requested_by);

-- 3. Phiếu thay công tơ
alter table public.meter_replacements
  drop constraint meter_replacements_status,
  add constraint meter_replacements_status check (status in ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN')),
  add constraint meter_replacements_withdrawn check (status <> 'WITHDRAWN' or decided_by = requested_by);

-- Vi phạm thì báo METER_REPLACEMENT_EXISTS: chỉ phiếu chờ duyệt hoặc đã duyệt mới giữ chỗ
drop index public.meter_replacements_active_uk;
create unique index meter_replacements_active_uk on public.meter_replacements (room_id, meter_type, period)
  where status in ('PENDING', 'APPROVED');

-- Chỉ số chỉ đối chiếu với phiếu chờ duyệt hoặc đã duyệt (trước đây: khác REJECTED)
create or replace function public.meter_readings_replacement_match()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_replacement public.meter_replacements%rowtype;
  v_start       date;
begin
  -- Hợp đồng của dòng chỉ số như khi xem trước hóa đơn: chưa kết thúc, bắt đầu muộn nhất, không sau ngày cuối kỳ
  select max(c.start_date) into v_start
    from public.contracts c
   where c.room_id = new.room_id and c.ended_on is null
     and c.start_date < (to_date(new.period, 'YYYY-MM') + interval '1 month')::date;

  select * into v_replacement
    from public.meter_replacements m
   where m.room_id = new.room_id and m.meter_type = new.meter_type and m.period = new.period
     and m.status in ('PENDING', 'APPROVED') and m.replaced_on >= v_start;

  if not found then
    if new.replacement_id is not null then
      perform public.raise_business_error('METER_REPLACEMENT_MISMATCH');
    end if;
    return new;
  end if;

  if v_replacement.status = 'PENDING' then
    perform public.raise_business_error('METER_REPLACEMENT_MISMATCH', 'Phiếu thay công tơ đang chờ duyệt');
  end if;
  if new.replacement_id is distinct from v_replacement.id
     or new.replaced_old_final is distinct from v_replacement.old_final_reading
     or new.replaced_new_start is distinct from v_replacement.new_start_reading then
    perform public.raise_business_error('METER_REPLACEMENT_MISMATCH');
  end if;
  return new;
end $$;
