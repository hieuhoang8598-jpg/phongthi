-- =====================================================================
-- Bài viết trên lớp (thầy chốt 17/12/2026)
--
--  * Thầy nhập hộ bài viết các em làm trên lớp (My classes → In-class writing), chấm bằng màn chấm Writing như homework.
--  * Bài lưu ở bai_nop như bài Writing thường, de_id trống, đề nằm ở tra_loi.trenLop (không cần cột mới).
--  * Bài trên lớp tính band Writing và lỗi, KHÔNG tính củi / chuỗi tuần / lửa trại lớp / hạn nộp.
--    File này chỉ sửa lửa trại lớp (đếm bài tuần này) để bỏ bài trên lớp. Củi và chuỗi tuần do web tự bỏ.
--  * Chưa chạy file này thì web vẫn chạy; chỉ lửa trại lớp đếm cả bài trên lớp.
-- Chạy lại nhiều lần không sao.
-- =====================================================================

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
    and not coalesce(b.tra_loi ? 'trenLop', false)
  where toi.lop is not null
  group by h.ma_hs, h.ho_ten, h.anh, toi.ma_hs
  order by 2 desc, 1;
$$;
revoke execute on function public.lua_trai_lop() from anon, public;
grant execute on function public.lua_trai_lop() to authenticated;
