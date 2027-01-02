-- Thi đầu vào trên web: khách chưa phải học viên vẫn làm được bài test 4 kỹ năng.
-- Cách vào: thầy tạo một MÃ DỰ THI, gửi cho khách; khách nhập mã là vào thẳng, không cần tài khoản riêng.
-- Mọi khách dùng chung một tài khoản test, nên phải chặn khách này đọc bài của khách kia (mục 5).
-- Chạy lại nhiều lần vẫn an toàn.

-- ---------------------------------------------------------------------
-- 1. Nhóm đề mới: "Thi đầu vào". Học viên thường không thấy nhóm này.
-- ---------------------------------------------------------------------
alter table public.de drop constraint if exists de_nhom_check;
alter table public.de add constraint de_nhom_check
  check (nhom in ('Bài về nhà', 'Practice', 'Extra practice', 'Thi đầu vào'));

-- Bộ đề test: 'NT-1', 'NT-2' (Nền tảng) · 'IELTS-1', 'IELTS-2'. Trống = không phải đề thi đầu vào.
alter table public.de add column if not exists bo_test text;

-- ---------------------------------------------------------------------
-- 2. Đánh dấu tài khoản test (dùng chung cho mọi khách)
-- ---------------------------------------------------------------------
alter table public.hoc_sinh add column if not exists la_test boolean not null default false;

-- ---------------------------------------------------------------------
-- 3. Đề được xem: thêm luật cho nhóm "Thi đầu vào"
--    Tài khoản test chỉ thấy đề thi đầu vào; học viên thường không bao giờ thấy đề thi đầu vào.
-- ---------------------------------------------------------------------
drop policy if exists doc on public.de;
drop function if exists public.duoc_xem_de(boolean, text, text[]);

create or replace function public.duoc_xem_de(p_mo boolean, p_khoa text, p_lop text[], p_nhom text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_mo and exists (
    select 1 from public.hoc_sinh h
    where h.user_id = (select auth.uid()) and h.dang_hoc
      and (case when h.la_test then p_nhom = 'Thi đầu vào' else p_nhom <> 'Thi đầu vào' end)
      and (cardinality(h.khoa) = 0 or p_khoa = any (h.khoa))
      and (cardinality(p_lop) = 0 or lower(coalesce(h.lop, '')) = any (select lower(x) from unnest(p_lop) x))
  );
$$;
alter function public.duoc_xem_de(boolean, text, text[], text) cost 500;
revoke execute on function public.duoc_xem_de(boolean, text, text[], text) from anon, public;
grant  execute on function public.duoc_xem_de(boolean, text, text[], text) to authenticated;

create policy doc on public.de for select to authenticated
  using (public.la_thay() or public.duoc_xem_de(de.mo, de.khoa, de.lop, de.nhom));

-- ---------------------------------------------------------------------
-- 4. Hàm tiện: tài khoản đang đăng nhập có phải tài khoản test không
-- ---------------------------------------------------------------------
create or replace function public.la_tai_khoan_test() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select h.la_test from public.hoc_sinh h where h.user_id = (select auth.uid())), false);
$$;
revoke execute on function public.la_tai_khoan_test() from anon, public;
grant  execute on function public.la_tai_khoan_test() to authenticated;

-- ---------------------------------------------------------------------
-- 5. QUAN TRỌNG: tài khoản test không đọc được bảng bài nộp.
--    Mọi khách dùng chung tài khoản này, nếu không chặn thì khách sau đọc được
--    bài viết và điểm của khách trước. Khách vẫn xem được kết quả Nghe / Đọc của
--    chính mình ngay sau khi nộp, vì máy chủ trả thẳng kết quả về màn hình.
--    Bài vẫn được lưu đầy đủ và thầy vẫn xem được (la_thay).
-- ---------------------------------------------------------------------
drop policy if exists doc on public.bai_nop;
create policy doc on public.bai_nop for select to authenticated
  using (public.la_thay()
         or (ma_hs = (select (public.hs_cua_toi()).ma_hs) and not public.la_tai_khoan_test()));

-- ---------------------------------------------------------------------
-- 6. Mã dự thi. Dùng được tới khi hết hạn (khách nghỉ giữa chừng quay lại vẫn vào được),
--    mỗi mã dành cho một khách.
-- ---------------------------------------------------------------------
create table if not exists public.ma_thi (
  ma        text primary key,
  bo_test   text not null,
  khoa      text not null references public.khoa_hoc (ten),
  ten_khach text,
  tao_luc   timestamptz not null default now(),
  het_han   timestamptz not null,
  dung_luc  timestamptz,
  ghi_chu   text
);
alter table public.ma_thi enable row level security;
drop policy if exists thay on public.ma_thi;
create policy thay on public.ma_thi for all to authenticated
  using (public.la_thay()) with check (public.la_thay());
grant select, insert, update, delete on public.ma_thi to authenticated;

notify pgrst, 'reload schema';
