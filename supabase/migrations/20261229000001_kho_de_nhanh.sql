-- Sửa lỗi "canceling statement due to statement timeout" ở trang Kho đề (Test bank).
--
-- Vì sao chậm: cột `noi_dung` của bảng `de` chứa toàn bộ nội dung đề (rất nặng).
-- Hai chỗ bắt máy chủ phải mở cột nặng đó ra cho TỪNG đề, dù chỉ cần vài dòng tóm tắt:
--   1. Web đọc `noi_dung->tomTat`.
--   2. Chính sách đọc đề gọi hàm `duoc_xem_de(de)` — nhận CẢ dòng, nên kéo luôn `noi_dung`.
-- Kho đề càng nhiều bài thì càng lâu, tới lúc vượt quá thời gian cho phép (8 giây) thì báo lỗi.
--
-- Cách sửa: tách phần tóm tắt ra một cột nhỏ riêng, và cho chính sách chỉ nhận đúng 3 ô cần dùng.

-- ---------------------------------------------------------------------
-- 1. Cột tóm tắt riêng (máy tự tính lại mỗi khi `noi_dung` thay đổi)
-- ---------------------------------------------------------------------
alter table public.de
  add column if not exists tom_tat jsonb generated always as (noi_dung -> 'tomTat') stored;

-- ---------------------------------------------------------------------
-- 2. Chính sách đọc đề không chạm vào cột nặng nữa
-- ---------------------------------------------------------------------
drop policy if exists doc on public.de;
drop function if exists public.duoc_xem_de(public.de);

-- Đề học viên được xem: đang mở, đúng khóa, đúng lớp (nếu đề giới hạn lớp).
create or replace function public.duoc_xem_de(p_mo boolean, p_khoa text, p_lop text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select p_mo and exists (
    select 1 from public.hoc_sinh h
    where h.user_id = (select auth.uid()) and h.dang_hoc
      and (cardinality(h.khoa) = 0 or p_khoa = any (h.khoa))
      and (cardinality(p_lop) = 0 or lower(coalesce(h.lop, '')) = any (select lower(x) from unnest(p_lop) x))
  );
$$;
-- Báo cho máy chủ biết hàm này tốn kém hơn `la_thay()`, để với thầy thì xét `la_thay()` trước.
alter function public.duoc_xem_de(boolean, text, text[]) cost 500;

revoke execute on function public.duoc_xem_de(boolean, text, text[]) from anon, public;
grant  execute on function public.duoc_xem_de(boolean, text, text[]) to authenticated;

create policy doc on public.de for select to authenticated
  using (public.la_thay() or public.duoc_xem_de(de.mo, de.khoa, de.lop));

-- ---------------------------------------------------------------------
-- 3. Nhắc máy chủ đọc lại danh sách cột
-- ---------------------------------------------------------------------
notify pgrst, 'reload schema';
