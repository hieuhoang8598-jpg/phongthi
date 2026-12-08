-- =====================================================================
-- Thẻ hành trình học + avatar (thầy duyệt thiết kế 08/12/2026)
--
--  * Mốc của từng khóa: Thắp lửa 5.5, Bùng cháy 7.0 (band IELTS).
--    Nhóm lửa không tính band: chấm Ngữ pháp · Ngữ âm · Từ vựng thang 10, đạt nền tảng khi mỗi mảng ≥ 7.
--  * Điểm trên thẻ chỉ lấy từ các lần thầy đánh giá (bảng danh_gia). Bài về nhà không làm đổi thẻ.
--  * Overall máy tự tính: trung bình 4 kỹ năng, làm tròn kiểu IELTS (.25 lên .5, .75 lên 1.0).
--  * Avatar: ảnh Google, ảnh tự tải (lưu ở R2 riêng tư) hoặc chữ cái trên nền màu.
-- Chạy lại nhiều lần không sao.
-- =====================================================================

-- ---------- Mốc của từng khóa ----------
alter table public.khoa_hoc add column if not exists moc_band numeric(2,1)
  check (moc_band is null or (moc_band between 1 and 9 and moc_band * 2 = round(moc_band * 2)));
alter table public.khoa_hoc add column if not exists moc_nen_tang numeric(3,1)
  check (moc_nen_tang is null or moc_nen_tang between 0 and 10);
update public.khoa_hoc set moc_nen_tang = 7   where ten = 'Nhóm lửa'  and moc_nen_tang is null;
update public.khoa_hoc set moc_band     = 5.5 where ten = 'Thắp lửa'  and moc_band is null;
update public.khoa_hoc set moc_band     = 7.0 where ten = 'Bùng cháy' and moc_band is null;

drop policy if exists thay_sua on public.khoa_hoc;
create policy thay_sua on public.khoa_hoc for update to authenticated
  using (public.la_thay()) with check (public.la_thay());
grant update (moc_band, moc_nen_tang) on public.khoa_hoc to authenticated;

-- ---------- Mục tiêu, ngày thi, avatar của học viên ----------
alter table public.hoc_sinh add column if not exists muc_tieu numeric(2,1)
  check (muc_tieu is null or (muc_tieu between 1 and 9 and muc_tieu * 2 = round(muc_tieu * 2)));
alter table public.hoc_sinh add column if not exists ngay_thi date;
-- anh: 'url:https://…' (ảnh Google) | 'r2:anh/<mã HS>/<…>' (ảnh tự tải) | 'chu:<số màu 0–5>' | null = chữ cái mặc định
alter table public.hoc_sinh add column if not exists anh text
  check (anh is null or (length(anh) <= 620 and anh ~ '^(url:https://\S+|r2:anh/[A-Z0-9]+/[a-z0-9-]{8,60}\.(webp|jpg|png)|chu:[0-5])$'));

-- ---------- Các lần thầy đánh giá ----------
create table if not exists public.danh_gia (
  id        uuid primary key default gen_random_uuid(),
  ma_hs     text not null references public.hoc_sinh (ma_hs) on update cascade on delete cascade,
  khoa      text not null references public.khoa_hoc (ten),
  lan       text not null check (lan in ('Đầu vào', 'Giữa chặng', 'Cuối chặng', 'Thi thật')),
  ngay      date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  -- band IELTS (Thắp lửa, Bùng cháy, đầu vào của mọi khóa trừ Nhóm lửa)
  l numeric(2,1), r numeric(2,1), w numeric(2,1), s numeric(2,1),
  -- thang 10 (Nhóm lửa)
  ngu_phap numeric(3,1), ngu_am numeric(3,1), tu_vung numeric(3,1),
  overall   numeric(2,1) generated always as (
    case when l is not null and r is not null and w is not null and s is not null
      then floor((l + r + w + s) / 4 * 2 + 0.5) / 2 end) stored,
  nhan_xet  text not null default '' check (length(nhan_xet) <= 3000),
  tao_luc   timestamptz not null default now(),
  constraint band_hop_le check (
    (l is null or (l between 0 and 9 and l * 2 = round(l * 2))) and (r is null or (r between 0 and 9 and r * 2 = round(r * 2))) and
    (w is null or (w between 0 and 9 and w * 2 = round(w * 2))) and (s is null or (s between 0 and 9 and s * 2 = round(s * 2)))),
  constraint thang_10_hop_le check (
    (ngu_phap is null or ngu_phap between 0 and 10) and (ngu_am is null or ngu_am between 0 and 10) and (tu_vung is null or tu_vung between 0 and 10)),
  constraint co_diem check (num_nonnulls(l, r, w, s, ngu_phap, ngu_am, tu_vung) > 0)
);
create index if not exists danh_gia_hs on public.danh_gia (ma_hs, ngay desc);

alter table public.danh_gia enable row level security;
drop policy if exists doc on public.danh_gia;
drop policy if exists thay_sua on public.danh_gia;
-- Học viên xem các lần đánh giá của mình; thầy xem và sửa tất cả.
create policy doc on public.danh_gia for select to authenticated
  using (ma_hs = (select (public.hs_cua_toi()).ma_hs) or public.la_thay());
create policy thay_sua on public.danh_gia for all to authenticated
  using (public.la_thay()) with check (public.la_thay());
grant select, insert, update, delete on public.danh_gia to authenticated;
grant all on public.danh_gia to service_role;

-- ---------- Học viên tự đổi avatar (chỉ cột anh của chính mình) ----------
-- kieu: 'google' (lấy ảnh từ tài khoản Google đang đăng nhập) | 'r2:anh/<mã HS>/…' | 'chu:0'…'chu:5' | '' (bỏ ảnh)
create or replace function public.doi_anh(kieu text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  toi public.hoc_sinh := public.hs_cua_toi();
  gia_tri text;
begin
  if toi.ma_hs is null then raise exception 'Tài khoản này chưa gắn với học viên nào.'; end if;
  kieu := coalesce(kieu, '');
  if kieu = 'google' then
    select coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture') into gia_tri
      from auth.users u where u.id = (select auth.uid());
    if gia_tri is null or gia_tri !~ '^https://\S+$' or length(gia_tri) > 600 then raise exception 'Tài khoản Google của em chưa có ảnh.'; end if;
    gia_tri := 'url:' || gia_tri;
  elsif kieu like 'r2:anh/%' then
    if kieu not like 'r2:anh/' || toi.ma_hs || '/%' then raise exception 'Ảnh không hợp lệ.'; end if;
    gia_tri := kieu;
  elsif kieu ~ '^chu:[0-5]$' then gia_tri := kieu;
  elsif kieu = '' then gia_tri := null;
  else raise exception 'Kiểu ảnh không hợp lệ.';
  end if;
  update public.hoc_sinh set anh = gia_tri where ma_hs = toi.ma_hs;
  return gia_tri;
end $$;
revoke execute on function public.doi_anh(text) from anon, public;
grant execute on function public.doi_anh(text) to authenticated;

-- Lần đầu đăng nhập Google mà em chưa chọn ảnh → dùng luôn ảnh Google
create or replace function public.anh_google_mac_dinh() returns trigger
language plpgsql security definer set search_path = '' as $$
declare url text := coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture');
begin
  -- lỗi gì cũng bỏ qua: không bao giờ được làm hỏng việc đăng nhập
  begin
    if url ~ '^https://\S+$' and length(url) <= 600 then
      update public.hoc_sinh set anh = 'url:' || url where user_id = new.id and anh is null;
    end if;
  exception when others then null;
  end;
  return new;
end $$;
drop trigger if exists anh_google_mac_dinh on auth.users;
create trigger anh_google_mac_dinh after update of raw_user_meta_data on auth.users
  for each row execute function public.anh_google_mac_dinh();

-- Học viên đã đăng nhập Google từ trước: lấy luôn ảnh Google (em nào đã chọn ảnh khác thì giữ nguyên)
update public.hoc_sinh h set anh = 'url:' || coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture')
from auth.users u
where u.id = h.user_id and h.anh is null
  and coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture') ~ '^https://\S+$'
  and length(coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture')) <= 600;

-- ---------- Lửa trại lớp: trả thêm avatar để vẽ ảnh ----------
drop function if exists public.lua_trai_lop();
create or replace function public.lua_trai_lop()
returns table (ten text, so_bai integer, la_toi boolean, anh text)
language sql stable security definer set search_path = '' as $$
  with toi as (
    select h.ma_hs, h.lop from public.hoc_sinh h where h.user_id = (select auth.uid()) and h.dang_hoc limit 1
  ), dau_tuan as (
    select (date_trunc('week', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh') as moc
  )
  select h.ho_ten, count(b.id)::integer, h.ma_hs = toi.ma_hs, h.anh
  from toi
  join public.hoc_sinh h on h.lop = toi.lop and h.dang_hoc
  left join public.bai_nop b on b.ma_hs = h.ma_hs and b.nop_luc >= (select moc from dau_tuan)
  where toi.lop is not null
  group by h.ma_hs, h.ho_ten, h.anh, toi.ma_hs
  order by 2 desc, 1;
$$;
revoke execute on function public.lua_trai_lop() from anon, public;
grant execute on function public.lua_trai_lop() to authenticated;
