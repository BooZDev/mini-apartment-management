-- Đổi tên tòa nhà thành ASHES (tên in trên hóa đơn, biên lai)
alter table public.building_settings alter column building_name set default 'ASHES';

update public.building_settings
   set building_name = 'ASHES'
 where building_name = 'BlueMoon';
