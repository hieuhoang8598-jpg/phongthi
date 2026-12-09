-- =====================================================================
-- Lịch riêng của thầy (thầy chốt 09/12/2026)
--
-- Trang thầy · Lịch dạy gộp các lớp trên web (từ lịch lớp) với lịch khác thầy tự nhập:
-- lớp ở trung tâm, buổi họp, chấm thi… Lặp hằng tuần hoặc một lần. Chỉ thầy đọc / sửa.
-- Chạy lại nhiều lần không sao.
-- =====================================================================

create table if not exists public.lich_rieng (
  id        uuid primary key default gen_random_uuid(),
  ten       text not null check (length(btrim(ten)) between 1 and 80),
  ghi_chu   text not null default '' check (length(ghi_chu) <= 300),
  kieu      text not null check (kieu in ('Hằng tuần', 'Một lần')),
  thu       smallint[] not null default '{}',   -- Hằng tuần: 1 = Thứ Hai … 7 = Chủ nhật
  tu_ngay   date,                               -- Hằng tuần: từ ngày (trống = luôn)
  den_ngay  date,                               -- Hằng tuần: đến ngày (trống = không hết hạn)
  ngay      date,                               -- Một lần: ngày diễn ra
  gio_vao   time not null,
  gio_tan   time not null,
  tao_luc   timestamptz not null default now(),
  constraint lich_rieng_hop_le check (
    gio_tan > gio_vao
    and thu <@ array[1,2,3,4,5,6,7]::smallint[]
    and (kieu <> 'Hằng tuần' or cardinality(thu) > 0)
    and (kieu <> 'Một lần' or ngay is not null)
    and (tu_ngay is null or den_ngay is null or den_ngay >= tu_ngay))
);

alter table public.lich_rieng enable row level security;
drop policy if exists thay on public.lich_rieng;
create policy thay on public.lich_rieng for all to authenticated using (public.la_thay()) with check (public.la_thay());
grant select, insert, update, delete on public.lich_rieng to authenticated;
grant all on public.lich_rieng to service_role;
