-- =====================================================================
-- Học liệu: Note sau buổi học (mã CN) — thầy duyệt 15/12/2026
--
--  * Tên file: <Mã buổi>-CN <Tên bài> [<Lớp>] <YYYY-MM-DD>.pdf
--    vd TL-W03-CN Reporting figures for dynamic charts [TL01] 2026-12-15.pdf
--  * Note chỉ học viên đúng lớp đó thấy (cột lop). Handout / slide để lop = '' (cả khóa) như cũ.
--  * Mỗi (buổi, loại, lớp) một file: thả lại note cùng buổi cùng lớp = thay file cũ.
--  * ngay_hoc: ngày học ghi trong tên file (chỉ note có).
-- Chạy sau 20261215000001_hoc_lieu_nhieu_file.sql. Chạy lại nhiều lần không sao.
-- =====================================================================

alter table public.hoc_lieu add column if not exists lop text not null default '';
alter table public.hoc_lieu add column if not exists ngay_hoc date;

alter table public.hoc_lieu drop constraint if exists hoc_lieu_loai_check;
alter table public.hoc_lieu add constraint hoc_lieu_loai_check check (loai ~ '^((HO|SL)[2-9]?|CN)$');

alter table public.hoc_lieu drop constraint if exists hoc_lieu_lop_check;
alter table public.hoc_lieu add constraint hoc_lieu_lop_check
  check ((loai = 'CN' and lop ~ '^[A-Z0-9]{2,12}$' and ngay_hoc is not null) or (loai <> 'CN' and lop = ''));

-- khóa duy nhất cũ (buổi, loại) → (buổi, loại, lớp)
alter table public.hoc_lieu drop constraint if exists hoc_lieu_ma_buoi_loai_key;
alter table public.hoc_lieu drop constraint if exists hoc_lieu_ma_buoi_loai_lop_key;
alter table public.hoc_lieu add constraint hoc_lieu_ma_buoi_loai_lop_key unique (ma_buoi, loai, lop);

-- Học viên được thấy học liệu này không: thêm điều kiện lớp cho note
create or replace function public.duoc_xem_hoc_lieu(x public.hoc_lieu) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.hoc_sinh h
    where h.user_id = (select auth.uid()) and h.dang_hoc and x.mo
      and (cardinality(h.khoa) = 0 or x.khoa = any (h.khoa) or x.khoa = any (h.khoa_hoc_lieu))
      and (x.lop = '' or upper(coalesce(h.lop, '')) = x.lop)
  );
$$;
revoke execute on function public.duoc_xem_hoc_lieu(public.hoc_lieu) from anon, public;
grant execute on function public.duoc_xem_hoc_lieu(public.hoc_lieu) to authenticated;
