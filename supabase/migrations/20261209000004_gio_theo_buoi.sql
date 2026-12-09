-- =====================================================================
-- Giờ học theo từng thứ + đổi giờ riêng một buổi (thầy hỏi 09/12/2026)
--
--  * lop.gio_thu: giờ riêng cho từng thứ, VD {"2": ["19:00","21:00"], "4": ["17:30","19:30"]}
--    (2 = Thứ Ba … như thu_hoc: 1 = Thứ Hai, 7 = Chủ nhật). Thứ nào không có thì dùng gio_vao / gio_tan.
--  * lich_doi có thêm gio_tan. Đổi giờ riêng một buổi = dòng lich_doi có ngay_moi = ngay_goc
--    (học đúng ngày, khác giờ); các buổi khác giữ nguyên.
--  * Hàm buoi_lop trả thêm cột doi_gio (buổi đổi giờ nhưng không đổi ngày).
-- Cần chạy SAU file 20261209000003_lich_lop_diem_danh.sql. Chạy lại nhiều lần không sao.
-- =====================================================================

alter table public.lop add column if not exists gio_thu jsonb not null default '{}';
alter table public.lop drop constraint if exists gio_thu_hop_le;
alter table public.lop add constraint gio_thu_hop_le check (jsonb_typeof(gio_thu) = 'object');

alter table public.lich_doi add column if not exists gio_tan time;
alter table public.lich_doi drop constraint if exists gio_doi_hop_le;
alter table public.lich_doi add constraint gio_doi_hop_le check (gio_vao is null or gio_tan is null or gio_tan > gio_vao);

-- Đổi cột trả về nên phải xóa hàm cũ trước.
drop function if exists public.buoi_lop(text);
create function public.buoi_lop(p_lop text)
returns table (so integer, ngay date, ngay_goc date, gio_vao time, gio_tan time, day_bu boolean, doi_gio boolean)
language plpgsql stable set search_path = '' as $$
declare
  l public.lop;
  d date;
  dem integer := 0;
  vao time; tan time;
  ds_ngay date[] := '{}';
  ds_goc date[] := '{}';
  ds_vao time[] := '{}';
  ds_tan time[] := '{}';
  ds_bu boolean[] := '{}';
  ds_doi boolean[] := '{}';
  doi public.lich_doi;
begin
  select * into l from public.lop where ma = p_lop;
  if l.ma is null or l.bat_dau is null or l.so_buoi is null or cardinality(l.thu_hoc) = 0 then return; end if;
  d := l.bat_dau;
  while dem < l.so_buoi and d < l.bat_dau + 1500 loop
    if extract(isodow from d)::smallint = any (l.thu_hoc) then
      -- giờ thường của thứ này (giờ riêng theo thứ, nếu không có thì giờ chung của lớp)
      vao := coalesce(nullif(l.gio_thu -> (extract(isodow from d)::int)::text ->> 0, '')::time, l.gio_vao);
      tan := coalesce(nullif(l.gio_thu -> (extract(isodow from d)::int)::text ->> 1, '')::time, l.gio_tan);
      select * into doi from public.lich_doi x where x.lop = p_lop and x.ngay_goc = d;
      if doi.lop is null then
        ds_ngay := ds_ngay || d; ds_goc := ds_goc || d; ds_vao := ds_vao || vao; ds_tan := ds_tan || tan;
        ds_bu := ds_bu || false; ds_doi := ds_doi || false; dem := dem + 1;
      elsif doi.ngay_moi is not null then
        ds_ngay := ds_ngay || doi.ngay_moi; ds_goc := ds_goc || d;
        ds_vao := ds_vao || coalesce(doi.gio_vao, vao);
        ds_tan := ds_tan || coalesce(doi.gio_tan,
          case when doi.gio_vao is not null and vao is not null and tan is not null then (doi.gio_vao + (tan - vao))::time else tan end);
        ds_bu := ds_bu || (doi.ngay_moi <> d); ds_doi := ds_doi || (doi.ngay_moi = d);
        dem := dem + 1;
      end if;
    end if;
    d := d + 1;
  end loop;
  return query
    select (row_number() over (order by t.n, t.g, t.v))::integer, t.n, t.g, t.v, t.e, t.b, t.o
    from unnest(ds_ngay, ds_goc, ds_vao, ds_tan, ds_bu, ds_doi) as t (n, g, v, e, b, o)
    order by 1;
end;
$$;
revoke execute on function public.buoi_lop(text) from anon, public;
grant execute on function public.buoi_lop(text) to authenticated, service_role;
