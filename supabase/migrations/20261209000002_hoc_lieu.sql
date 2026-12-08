-- =====================================================================
-- Học liệu (Materials) — thầy duyệt 09/12/2026
--
--  * Thầy tải PDF handout / slide lên ngay trên web; file nằm ở R2 riêng tư (khóa hl/<uuid>.pdf).
--  * Tên file: <Khóa>-<Kỹ năng><số buổi>-<HO|SL> <Tên bài>.pdf  (vd BC-W06-HO Opinion essay.pdf)
--  * Học viên thấy học liệu khóa mình + các khóa thầy mở thêm (hoc_sinh.khoa_hoc_lieu).
--    Học liệu có ngày mở trong tương lai: em thấy tên ("Sắp mở"), chưa mở được file (máy chủ tệp kiểm).
--  * Link file gốc trên Drive (Docs, Slides, giáo án, đáp án): bảng riêng, chỉ thầy đọc được.
-- Chạy sau 20261209000001_hanh_trinh_avatar.sql. Chạy lại nhiều lần không sao.
-- =====================================================================

alter table public.hoc_sinh add column if not exists khoa_hoc_lieu text[] not null default '{}';

create table if not exists public.hoc_lieu (
  id         uuid primary key default gen_random_uuid(),
  ma_buoi    text not null check (ma_buoi ~ '^(NL|TL|BC)-[LRWSGPV][0-9]{2}$'),  -- vd 'BC-W06'
  loai       text not null check (loai in ('HO', 'SL')),                         -- handout | slide
  khoa       text not null references public.khoa_hoc (ten),
  ky_nang    text not null check (ky_nang in ('L', 'R', 'W', 'S', 'G', 'P', 'V')),
  so_buoi    smallint not null,
  ten        text not null default '' check (length(ten) <= 200),
  khoa_r2    text not null check (khoa_r2 ~ '^hl/[a-z0-9-]{8,60}\.pdf$'),
  so_trang   integer not null default 0,
  kich_thuoc integer not null default 0,
  mo         boolean not null default true,     -- tắt = ẩn hẳn với học viên
  mo_tu      date,                              -- null = mở ngay; ngày tương lai = "Sắp mở"
  dong_dau   boolean not null default false,    -- web đã thêm watermark + chân trang
  cap_nhat   timestamptz not null default now(),
  unique (ma_buoi, loai)
);
create index if not exists hoc_lieu_khoa on public.hoc_lieu (khoa, so_buoi);

create table if not exists public.hoc_lieu_goc (
  id       uuid primary key default gen_random_uuid(),
  ma_buoi  text not null check (ma_buoi ~ '^(NL|TL|BC)-[LRWSGPV][0-9]{2}$'),
  ten      text not null check (length(ten) between 1 and 60),
  url      text not null check (url ~ '^https://(docs|drive)\.google\.com/' and length(url) <= 600),
  tao_luc  timestamptz not null default now()
);
create index if not exists hoc_lieu_goc_buoi on public.hoc_lieu_goc (ma_buoi);

create table if not exists public.hoc_lieu_xem (
  ma_hs       text not null references public.hoc_sinh (ma_hs) on update cascade on delete cascade,
  hoc_lieu_id uuid not null references public.hoc_lieu (id) on delete cascade,
  luc         timestamptz not null default now(),
  primary key (ma_hs, hoc_lieu_id)
);

-- Học viên được thấy học liệu này không (đang học, đúng khóa hoặc khóa thầy mở thêm, thầy chưa tắt)
create or replace function public.duoc_xem_hoc_lieu(x public.hoc_lieu) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.hoc_sinh h
    where h.user_id = (select auth.uid()) and h.dang_hoc and x.mo
      and (cardinality(h.khoa) = 0 or x.khoa = any (h.khoa) or x.khoa = any (h.khoa_hoc_lieu))
  );
$$;

alter table public.hoc_lieu     enable row level security;
alter table public.hoc_lieu_goc enable row level security;
alter table public.hoc_lieu_xem enable row level security;
drop policy if exists doc on public.hoc_lieu;
drop policy if exists thay_sua on public.hoc_lieu;
drop policy if exists thay on public.hoc_lieu_goc;
drop policy if exists doc on public.hoc_lieu_xem;
create policy doc on public.hoc_lieu for select to authenticated using (public.duoc_xem_hoc_lieu(hoc_lieu) or public.la_thay());
create policy thay_sua on public.hoc_lieu for all to authenticated using (public.la_thay()) with check (public.la_thay());
create policy thay on public.hoc_lieu_goc for all to authenticated using (public.la_thay()) with check (public.la_thay());
create policy doc on public.hoc_lieu_xem for select to authenticated
  using (ma_hs = (select (public.hs_cua_toi()).ma_hs) or public.la_thay());
grant select, insert, update, delete on public.hoc_lieu, public.hoc_lieu_goc to authenticated;
grant select on public.hoc_lieu_xem to authenticated;
grant all on public.hoc_lieu, public.hoc_lieu_goc, public.hoc_lieu_xem to service_role;

-- Học viên đánh dấu đã xem (chỉ của mình, chỉ học liệu em được xem)
create or replace function public.da_xem_hoc_lieu(id_hl uuid) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.hoc_lieu_xem (ma_hs, hoc_lieu_id)
  select (public.hs_cua_toi()).ma_hs, x.id from public.hoc_lieu x
  where x.id = id_hl and (public.hs_cua_toi()).ma_hs is not null and public.duoc_xem_hoc_lieu(x)
  on conflict do nothing;
$$;
revoke execute on function public.duoc_xem_hoc_lieu(public.hoc_lieu), public.da_xem_hoc_lieu(uuid) from anon, public;
grant execute on function public.duoc_xem_hoc_lieu(public.hoc_lieu), public.da_xem_hoc_lieu(uuid) to authenticated;
