-- =====================================================================
-- Hạn bài về nhà + Đúng hạn / Muộn (thầy chốt 09–11/12/2026)
--
--  * Bài về nhà gắn với buổi học qua mã trong lộ trình (TL-W01-HW → buổi có mã W01), hoặc thầy gắn tay.
--  * Hạn = giờ vào lớp của buổi kế tiếp. Buổi cuối khóa: 7 ngày sau. Nghỉ / dời buổi thì hạn tự đổi theo.
--  * Bài được đưa lên web sau khi hạn đã qua thì không có hạn (không ai bị tính trễ oan).
--    Các bài có sẵn lúc chạy file này được tính là "đưa lên" bây giờ, nên hạn cũ không bị tính trễ.
--  * Thầy sửa hạn riêng cho từng lớp: bảng han_rieng (han trống = bài này không có hạn).
--  * Lúc nộp, máy chủ ghi lại hạn đang áp dụng vào bai_nop.han. Sau này đổi lịch, bài đã đúng hạn vẫn là đúng hạn.
-- Cần chạy SAU file 20261210000003_lo_trinh_chung.sql. Chạy lại nhiều lần không sao.
-- =====================================================================

alter table public.de add column if not exists tao_luc timestamptz not null default now();
alter table public.bai_nop add column if not exists han timestamptz;

create table if not exists public.han_rieng (
  lop       text not null references public.lop (ma) on update cascade on delete cascade,
  ma_de     text not null,
  han       timestamptz,
  cap_nhat  timestamptz not null default now(),
  primary key (lop, ma_de)
);
alter table public.han_rieng enable row level security;
drop policy if exists doc on public.han_rieng;
drop policy if exists thay_sua on public.han_rieng;
create policy doc on public.han_rieng for select to authenticated using (true);
create policy thay_sua on public.han_rieng for all to authenticated using (public.la_thay()) with check (public.la_thay());
revoke all on public.han_rieng from anon;
grant select, insert, update, delete on public.han_rieng to authenticated;
grant all on public.han_rieng to service_role;

-- Bài về nhà của một lớp: gắn với buổi nào, bắt đầu từ lúc nào (tan buổi đó), hạn lúc nào.
-- p_lop trống = lớp của học viên đang đăng nhập. Chạy với quyền người gọi: học viên chỉ thấy bài mình được xem.
create or replace function public.han_bai(p_lop text default null)
returns table (de_id uuid, ma_de text, buoi integer, mo_luc timestamptz, han timestamptz, sua_tay boolean)
language plpgsql stable set search_path = '' as $$
declare
  l public.lop;
  nd jsonb;
begin
  select * into l from public.lop x where x.ma = coalesce(p_lop, (public.hs_cua_toi()).lop);
  if l.ma is null or l.khoa is null then return; end if;
  nd := coalesce(l.noi_dung, (select t.ds from public.lo_trinh t where t.khoa = l.khoa), '[]'::jsonb);
  return query
  with b as materialized (select * from public.buoi_lop(l.ma)),
  muc as (select e.x, e.n::integer as so from jsonb_array_elements(nd) with ordinality as e (x, n)),
  bai as (
    select d.id, d.ma_de as ma, d.tao_luc,
           regexp_match(upper(d.ma_de), '^(NL|TL|BC)-([LRWSGPV])(\d{1,2})-HW\d*$') as m
    from public.de d
    where d.khoa = l.khoa and d.nhom = 'Bài về nhà' and d.mo
      and (cardinality(d.lop) = 0 or lower(l.ma) = any (select lower(y) from unnest(d.lop) y))
  ),
  -- một bài dạy hai buổi (mã có ở hai buổi) thì bài về nhà đi với buổi sau
  gan as (
    select a.id, a.ma, a.tao_luc, coalesce(
      (select max(c.so) from muc c where c.x -> 'hw' ? upper(a.ma)),
      case when a.m[1] = case l.khoa when 'Nhóm lửa' then 'NL' when 'Thắp lửa' then 'TL' when 'Bùng cháy' then 'BC' end
        then (select max(c.so) from muc c where c.x -> 'ma' ? (a.m[2] || lpad(a.m[3], 2, '0'))) end) as so
    from bai a
  ),
  tinh as (
    select g.*, b1.so as co_buoi,
      (b1.ngay + coalesce(b1.gio_tan, time '23:59')) at time zone 'Asia/Ho_Chi_Minh' as mo,
      case when b1.so is null then null
        when b2.so is not null then (b2.ngay + coalesce(b2.gio_vao, time '00:00')) at time zone 'Asia/Ho_Chi_Minh'
        else (b1.ngay + 7 + coalesce(b1.gio_vao, time '00:00')) at time zone 'Asia/Ho_Chi_Minh' end as h
    from gan g left join b b1 on b1.so = g.so left join b b2 on b2.so = g.so + 1
  )
  select t.id, t.ma, t.co_buoi, t.mo,
    case when r.ma_de is not null then r.han when t.h > t.tao_luc then t.h end,
    r.ma_de is not null
  from tinh t left join public.han_rieng r on r.lop = l.ma and r.ma_de = upper(t.ma)
  order by t.co_buoi nulls last, t.ma;
end;
$$;
revoke execute on function public.han_bai(text) from anon, public;
grant execute on function public.han_bai(text) to authenticated, service_role;

-- Ghi lại hạn đang áp dụng lúc nộp. Có lỗi gì cũng không chặn việc nộp bài.
create or replace function public.ghi_han_nop() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    if new.de_id is not null and new.lop is not null then
      select x.han into new.han from public.han_bai(new.lop) x where x.de_id = new.de_id;
    end if;
  exception when others then new.han := null;
  end;
  return new;
end;
$$;
revoke execute on function public.ghi_han_nop() from anon, authenticated, public;
drop trigger if exists ghi_han_nop on public.bai_nop;
create trigger ghi_han_nop before insert on public.bai_nop for each row execute function public.ghi_han_nop();
