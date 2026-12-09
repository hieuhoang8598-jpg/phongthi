-- =====================================================================
-- Lịch lớp + Điểm danh (thầy chốt 09/12/2026)
--
--  * Thầy nhập cho mỗi lớp: ngày bắt đầu (cột bat_dau có sẵn), các thứ học, giờ vào / tan, số buổi.
--    Máy tự xếp ngày từng buổi (hàm buoi_lop).
--  * Nghỉ một buổi: các buổi sau tự lùi theo lịch. Dạy bù: chỉ buổi đó đổi ngày (bảng lich_doi).
--  * Điểm danh: thầy tick, 4 trạng thái Có mặt · Muộn · Có phép · Không phép (bảng diem_danh).
--    Mỗi dòng gắn với "ngày gốc" của buổi trong lịch, nên thêm / bỏ một buổi nghỉ ở chỗ khác
--    không làm điểm danh nhảy sang buổi khác.
--  * Học viên chỉ đọc điểm danh của mình; chỉ thầy sửa.
-- Chạy lại nhiều lần không sao.
-- =====================================================================

-- ---------- Lịch học của lớp ----------
alter table public.lop add column if not exists thu_hoc smallint[] not null default '{}';  -- 1 = Thứ Hai … 7 = Chủ nhật
alter table public.lop add column if not exists gio_vao time;
alter table public.lop add column if not exists gio_tan time;
alter table public.lop add column if not exists so_buoi smallint;
alter table public.lop drop constraint if exists lich_hop_le;
alter table public.lop add constraint lich_hop_le check (
  thu_hoc <@ array[1,2,3,4,5,6,7]::smallint[]
  and (so_buoi is null or so_buoi between 1 and 200)
  and (gio_vao is null or gio_tan is null or gio_tan > gio_vao));

-- ---------- Buổi nghỉ / dạy bù ----------
-- ngay_goc = ngày của buổi theo lịch. ngay_moi trống = nghỉ (các buổi sau lùi theo);
-- ngay_moi có ngày = dạy bù vào ngày đó (các buổi khác giữ nguyên).
create table if not exists public.lich_doi (
  lop       text not null references public.lop (ma) on update cascade on delete cascade,
  ngay_goc  date not null,
  ngay_moi  date,
  gio_vao   time,                                  -- giờ dạy bù; trống = giờ thường của lớp
  ly_do     text not null default '' check (length(ly_do) <= 200),
  tao_luc   timestamptz not null default now(),
  primary key (lop, ngay_goc)
);

-- ---------- Các buổi của một lớp ----------
-- Trả về đúng so_buoi buổi, đã trừ buổi nghỉ và đổi ngày buổi dạy bù, xếp theo ngày học.
create or replace function public.buoi_lop(p_lop text)
returns table (so integer, ngay date, ngay_goc date, gio_vao time, gio_tan time, day_bu boolean)
language plpgsql stable set search_path = '' as $$
declare
  l public.lop;
  d date;
  dem integer := 0;
  ds_ngay date[] := '{}';
  ds_goc date[] := '{}';
  ds_gio time[] := '{}';
  ds_bu boolean[] := '{}';
  doi public.lich_doi;
begin
  select * into l from public.lop where ma = p_lop;
  if l.ma is null or l.bat_dau is null or l.so_buoi is null or cardinality(l.thu_hoc) = 0 then return; end if;
  d := l.bat_dau;
  while dem < l.so_buoi and d < l.bat_dau + 1500 loop
    if extract(isodow from d)::smallint = any (l.thu_hoc) then
      select * into doi from public.lich_doi x where x.lop = p_lop and x.ngay_goc = d;
      if doi.lop is null then
        ds_ngay := ds_ngay || d; ds_goc := ds_goc || d; ds_gio := ds_gio || l.gio_vao; ds_bu := ds_bu || false; dem := dem + 1;
      elsif doi.ngay_moi is not null then
        ds_ngay := ds_ngay || doi.ngay_moi; ds_goc := ds_goc || d; ds_gio := ds_gio || coalesce(doi.gio_vao, l.gio_vao); ds_bu := ds_bu || true; dem := dem + 1;
      end if;
    end if;
    d := d + 1;
  end loop;
  return query
    select (row_number() over (order by t.n, t.g, t.v))::integer, t.n, t.g, t.v,
           case when t.v is not null and l.gio_vao is not null and l.gio_tan is not null then (t.v + (l.gio_tan - l.gio_vao))::time end,
           t.b
    from unnest(ds_ngay, ds_goc, ds_gio, ds_bu) as t (n, g, v, b)
    order by 1;
end;
$$;

-- ---------- Điểm danh ----------
create table if not exists public.diem_danh (
  lop        text not null references public.lop (ma) on update cascade on delete cascade,
  ngay_goc   date not null,
  ma_hs      text not null references public.hoc_sinh (ma_hs) on update cascade on delete cascade,
  trang_thai text not null check (trang_thai in ('Có mặt', 'Muộn', 'Có phép', 'Không phép')),
  ghi_chu    text not null default '' check (length(ghi_chu) <= 200),
  cap_nhat   timestamptz not null default now(),
  primary key (lop, ngay_goc, ma_hs)
);
create index if not exists diem_danh_hs on public.diem_danh (ma_hs, ngay_goc);

-- ---------- Quyền ----------
alter table public.lich_doi  enable row level security;
alter table public.diem_danh enable row level security;
drop policy if exists doc on public.lich_doi;
drop policy if exists thay_sua on public.lich_doi;
drop policy if exists doc on public.diem_danh;
drop policy if exists thay_sua on public.diem_danh;
-- Lịch nghỉ / dạy bù: ai đăng nhập cũng đọc được (như bảng lop); chỉ thầy sửa.
create policy doc on public.lich_doi for select to authenticated using (true);
create policy thay_sua on public.lich_doi for all to authenticated using (public.la_thay()) with check (public.la_thay());
-- Điểm danh: học viên xem dòng của mình; thầy xem và sửa tất cả.
create policy doc on public.diem_danh for select to authenticated
  using (ma_hs = (select (public.hs_cua_toi()).ma_hs) or public.la_thay());
create policy thay_sua on public.diem_danh for all to authenticated
  using (public.la_thay()) with check (public.la_thay());

grant select, insert, update, delete on public.lich_doi, public.diem_danh to authenticated;
grant all on public.lich_doi, public.diem_danh to service_role;
revoke execute on function public.buoi_lop(text) from anon, public;
grant execute on function public.buoi_lop(text) to authenticated, service_role;
