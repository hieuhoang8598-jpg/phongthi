-- Lửa trại lớp: số bài nộp trong tuần này (thứ Hai → Chủ nhật, giờ Việt Nam) của từng bạn cùng lớp.
-- Học viên không đọc được bài nộp của bạn khác; hàm này chỉ trả về họ tên + số bài, đúng lớp của người hỏi.
create or replace function public.lua_trai_lop()
returns table (ten text, so_bai integer, la_toi boolean)
language sql stable security definer set search_path = '' as $$
  with toi as (
    select h.ma_hs, h.lop from public.hoc_sinh h where h.user_id = (select auth.uid()) and h.dang_hoc limit 1
  ), dau_tuan as (
    select (date_trunc('week', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh') as moc
  )
  select h.ho_ten, count(b.id)::integer, h.ma_hs = toi.ma_hs
  from toi
  join public.hoc_sinh h on h.lop = toi.lop and h.dang_hoc
  left join public.bai_nop b on b.ma_hs = h.ma_hs and b.nop_luc >= (select moc from dau_tuan)
  where toi.lop is not null
  group by h.ma_hs, h.ho_ten, toi.ma_hs
  order by 2 desc, 1;
$$;
revoke execute on function public.lua_trai_lop() from anon, public;
grant execute on function public.lua_trai_lop() to authenticated;
