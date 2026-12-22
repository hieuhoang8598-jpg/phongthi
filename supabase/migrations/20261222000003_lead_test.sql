-- Leads: nhận xét bài test đầu vào + lộ trình tư vấn (in ra PDF cho phụ huynh). Khi chốt, điểm và nhận xét chép sang hồ sơ học viên.
-- Cần chạy 20261222000002_van_hanh.sql trước. Chạy lại nhiều lần không sao. Quyền: vẫn chỉ thầy (theo bảng leads).
--  lo_trinh = { chang: [{ khoa, buoi, dau_ra, noi_dung }], buoi_tuan, ghi_chu }
alter table public.leads add column if not exists nhan_xet text not null default '';
alter table public.leads add column if not exists lo_trinh jsonb not null default '{}';
do $$ begin
  alter table public.leads add constraint leads_nhan_xet_dai check (length(nhan_xet) <= 3000);
  exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.leads add constraint leads_lo_trinh_dang check (jsonb_typeof(lo_trinh) = 'object' and length(lo_trinh::text) <= 20000);
  exception when duplicate_object then null; end $$;
notify pgrst, 'reload schema';
