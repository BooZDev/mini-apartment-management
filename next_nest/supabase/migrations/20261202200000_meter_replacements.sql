-- Q-51 chốt lại 02/12/2026: thay công tơ, công tơ quay vòng về 0 (đặc tả API 0.15: MTR-03 đến MTR-06).
-- Trước đây chỉ số mới nhỏ hơn chỉ số cũ bị chặn và không có cách khai báo công tơ mới, nên phòng
-- thay công tơ bị bỏ qua mãi khi phát hành hóa đơn. Quản lý lập phiếu thay công tơ, Chủ nhà duyệt;
-- kỳ có thay công tơ thì dòng chỉ số lưu bản chép của phiếu đã duyệt, tiêu thụ là tổng hai đoạn
-- (công tơ cũ, công tơ mới) và hóa đơn tách một dòng cho mỗi công tơ.

-- ---------------------------------------------------------------------
-- 1. Phiếu thay công tơ
-- ---------------------------------------------------------------------
create table public.meter_replacements (
  id                 uuid        primary key default gen_random_uuid(),
  room_id            uuid        not null references public.rooms (id) on delete restrict,
  meter_type         varchar(20) not null,
  replaced_on        date        not null,
  -- Kỳ chứa ngày thay
  period             char(7)     not null,
  old_final_reading  integer     not null,
  new_start_reading  integer     not null,
  reason             text        not null,
  status             varchar(20) not null default 'PENDING',
  requested_by       uuid        not null references public.users (id),
  requested_at       timestamptz not null default now(),
  decided_by         uuid        references public.users (id),
  decided_at         timestamptz,
  decision_note      text,
  -- CK-19
  constraint meter_replacements_type     check (meter_type in ('ELECTRICITY', 'WATER')),
  constraint meter_replacements_period   check (
    period = lpad(extract(year from replaced_on)::int::text, 4, '0') || '-' || lpad(extract(month from replaced_on)::int::text, 2, '0')),
  constraint meter_replacements_readings check (old_final_reading >= 0 and new_start_reading >= 0),
  constraint meter_replacements_reason   check (char_length(btrim(reason)) between 5 and 500),
  constraint meter_replacements_status   check (status in ('PENDING', 'APPROVED', 'REJECTED')),
  constraint meter_replacements_decided  check ((status = 'PENDING') = (decided_by is null and decided_at is null)),
  constraint meter_replacements_no_self  check (status <> 'APPROVED' or decided_by <> requested_by),
  constraint meter_replacements_note     check (status <> 'REJECTED' or char_length(btrim(coalesce(decision_note, ''))) > 0)
);
-- UK-20 -> METER_REPLACEMENT_EXISTS: mỗi phòng, loại công tơ, kỳ tối đa một phiếu chờ duyệt hoặc đã duyệt
create unique index meter_replacements_active_uk on public.meter_replacements (room_id, meter_type, period)
  where status <> 'REJECTED';
create index meter_replacements_pending_idx on public.meter_replacements (requested_at) where status = 'PENDING';

create trigger meter_replacements_no_delete before delete on public.meter_replacements
  for each row execute function public.prevent_delete();
-- Phiếu đã duyệt hoặc từ chối không sửa được
create trigger meter_replacements_guard_update before update on public.meter_replacements
  for each row execute function public.approval_guard_update();

-- ---------------------------------------------------------------------
-- 2. Dòng chỉ số của kỳ có thay công tơ: bản chép phiếu đã duyệt
-- ---------------------------------------------------------------------
-- previous_reading là chỉ số cũ của công tơ cũ, current_reading là chỉ số mới của công tơ mới
alter table public.meter_readings
  add column replacement_id     uuid references public.meter_replacements (id),
  add column replaced_old_final integer,
  add column replaced_new_start integer;
-- UK-21
create unique index meter_readings_replacement_uk on public.meter_readings (replacement_id)
  where replacement_id is not null;

-- CK-09: không thay công tơ thì chỉ số mới không nhỏ hơn chỉ số cũ; có thay thì mỗi đoạn không giảm
alter table public.meter_readings drop constraint meter_readings_current;
alter table public.meter_readings add constraint meter_readings_current check (
  (replacement_id is null and replaced_old_final is null and replaced_new_start is null
     and current_reading >= previous_reading)
  or (replacement_id is not null and replaced_old_final is not null and replaced_new_start is not null
     and replaced_old_final >= previous_reading and current_reading >= replaced_new_start)
);
alter table public.meter_readings alter column consumption set expression as (
  case when replacement_id is null then current_reading - previous_reading
       else (replaced_old_final - previous_reading) + (current_reading - replaced_new_start) end
);

-- IR-15: dòng chỉ số phải khớp phiếu thay công tơ đã duyệt của cùng phòng, công tơ, kỳ; kỳ có phiếu
-- đã duyệt thì dòng chỉ số bắt buộc kèm phiếu đó; phiếu đang chờ duyệt thì chưa ghi được chỉ số.
-- Phiếu chỉ áp cho hợp đồng của dòng chỉ số khi ngày thay không trước ngày bắt đầu hợp đồng
create or replace function public.meter_readings_replacement_match()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_replacement public.meter_replacements%rowtype;
  v_start       date;
begin
  -- Hợp đồng của dòng chỉ số như BIL-04 bước 1: chưa kết thúc, bắt đầu muộn nhất, không sau ngày cuối kỳ
  select max(c.start_date) into v_start
    from public.contracts c
   where c.room_id = new.room_id and c.ended_on is null
     and c.start_date < (to_date(new.period, 'YYYY-MM') + interval '1 month')::date;

  select * into v_replacement
    from public.meter_replacements m
   where m.room_id = new.room_id and m.meter_type = new.meter_type and m.period = new.period
     and m.status <> 'REJECTED' and m.replaced_on >= v_start;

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

create trigger meter_readings_replacement_match
  before insert or update of room_id, meter_type, period, previous_reading, current_reading,
                             replacement_id, replaced_old_final, replaced_new_start
  on public.meter_readings
  for each row execute function public.meter_readings_replacement_match();

-- ---------------------------------------------------------------------
-- 3. Chỉ số trả phòng (CK-04): thay công tơ trong thời gian hợp đồng thì chỉ số trả phòng là của
-- công tơ mới, có thể nhỏ hơn chỉ số bàn giao; CTR-04 kiểm tra theo từng công tơ
-- ---------------------------------------------------------------------
alter table public.contracts
  drop constraint contracts_final_elec,
  drop constraint contracts_final_water;
alter table public.contracts
  add constraint contracts_final_elec  check (final_electricity_reading is null or final_electricity_reading >= 0),
  add constraint contracts_final_water check (final_water_reading is null or final_water_reading >= 0);

-- ---------------------------------------------------------------------
-- 4. Bảo mật: API tự động của Supabase không đọc, ghi được
-- ---------------------------------------------------------------------
alter table public.meter_replacements enable row level security;

do $$
declare
  r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on public.meter_replacements from %I', r);
    end if;
  end loop;
end $$;
