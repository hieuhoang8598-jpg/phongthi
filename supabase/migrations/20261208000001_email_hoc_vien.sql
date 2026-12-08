-- Học viên đăng nhập bằng Google, đúng email thầy nhập khi đăng ký (bỏ PIN).
-- Email lưu ở đây để thầy xem / tìm; tài khoản đăng nhập (auth.users) do máy chủ "quan-ly" tạo / đổi theo email này.
alter table public.hoc_sinh add column if not exists email text;
alter table public.hoc_sinh drop constraint if exists hoc_sinh_email_hop_le;
alter table public.hoc_sinh add constraint hoc_sinh_email_hop_le
  check (email is null or (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'));
create unique index if not exists hoc_sinh_email_duy_nhat on public.hoc_sinh (email) where email is not null;

-- Lần đăng nhập gần nhất (để thầy biết em nào đã vào web mới)
create or replace function public.lan_dang_nhap_cuoi() returns table (ma_hs text, luc timestamptz)
language sql stable security definer set search_path = '' as $$
  select h.ma_hs, u.last_sign_in_at from public.hoc_sinh h join auth.users u on u.id = h.user_id
  where public.la_thay();
$$;
revoke execute on function public.lan_dang_nhap_cuoi() from anon, public;
grant execute on function public.lan_dang_nhap_cuoi() to authenticated;
