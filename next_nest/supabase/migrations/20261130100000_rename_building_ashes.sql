-- Đổi tên tòa nhà thành ASHES (tên in trên hóa đơn, biên lai)
alter table public.building_settings alter column building_name set default 'ASHES';

-- Bảng chỉ có một dòng và tên tòa không sửa qua API
update public.building_settings
   set building_name = 'ASHES';
