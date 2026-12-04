-- =====================================================================
-- Phòng làm bài · Lớp thầy Hiếu — bảng dữ liệu bản cơ bản (Giai đoạn 2A)
--
-- Nguyên tắc:
--   * Học viên chỉ đọc được dữ liệu của mình (bảo mật theo dòng — RLS).
--   * Đáp án nằm ở bảng de_dap_an: không ai đọc được qua web, chỉ máy chủ
--     (Edge Function chấm bài, Apps Script đẩy đề) dùng khóa bí mật mới đọc / ghi.
--   * Bài nộp chỉ được tạo qua máy chủ (Edge Function nop-bai), web không tự ghi.
--   * Audio, ghi âm, ảnh ở Cloudflare R2; ở đây chỉ lưu tên file (khóa R2).
-- =====================================================================

-- ---------- Danh mục ----------
create table public.khoa_hoc (
  ten       text primary key,              -- 'Nhóm lửa' | 'Thắp lửa' | 'Bùng cháy'
  thu_tu    smallint not null default 0
);
insert into public.khoa_hoc (ten, thu_tu) values ('Nhóm lửa', 1), ('Thắp lửa', 2), ('Bùng cháy', 3);

create table public.lop (
  ma          text primary key,             -- = cột Lop
  khoa        text references public.khoa_hoc (ten),
  bat_dau     date,
  ket_thuc    date,
  dang_hoc    boolean not null default true,
  ghi_chu     text not null default ''
);

-- ---------- Người dùng ----------
-- Thầy (và trợ giảng nếu có): đăng nhập bằng Gmail, user_id gắn sau lần đăng nhập đầu.
create table public.thay (
  email     text primary key,
  user_id   uuid unique references auth.users (id) on delete set null,
  ten       text not null default ''
);

-- Học viên: đăng nhập bằng mã + PIN; tài khoản Supabase Auth do máy chủ tạo.
-- PIN KHÔNG lưu ở đây — Supabase Auth giữ dạng băm.
create table public.hoc_sinh (
  ma_hs      text primary key,              -- VD 'HS001' (viết hoa)
  user_id    uuid unique references auth.users (id) on delete set null,
  ho_ten     text not null,
  lop        text references public.lop (ma) on update cascade,
  khoa       text[] not null default '{}',  -- các khóa được học; rỗng = tất cả
  dang_hoc   boolean not null default true,
  tao_luc    timestamptz not null default now(),
  constraint ma_hs_viet_hoa check (ma_hs = upper(ma_hs))
);

-- ---------- Đề ----------
create table public.de (
  id          uuid primary key default gen_random_uuid(),
  ma_de       text not null,                 -- chữ đầu tên file, VD 'TL-R01-HW'
  ma_cu       text[] not null default '{}',  -- mã cũ khi đổi tên file
  loai        text not null check (loai in ('Reading', 'Listening', 'Kỹ năng', 'Bài tập', 'Writing', 'Speaking')),
  khoa        text not null references public.khoa_hoc (ten),
  nhom        text not null default 'Bài về nhà' check (nhom in ('Bài về nhà', 'Practice')),
  ten         text not null default '',
  so_cau      integer not null default 0,
  thoi_gian   integer not null default 0,    -- phút; 0 = không giới hạn
  lop         text[] not null default '{}',  -- rỗng = mọi lớp của khóa
  mo          boolean not null default true, -- bỏ tick = ẩn với học viên
  noi_dung    jsonb not null default '{}',   -- phần học viên được xem (không có đáp án)
  file_id     text,                          -- file Drive trong Kho đề
  file_sua_luc timestamptz,
  loi         text not null default '',      -- lỗi đọc file, hiện cho thầy
  cap_nhat    timestamptz not null default now(),
  unique (ma_de, khoa)
);
create index de_khoa_mo on public.de (khoa) where mo;

-- Đáp án + phần chỉ hiện sau khi nộp (transcript, giải thích, gợi ý chấm W/S).
create table public.de_dap_an (
  de_id    uuid primary key references public.de (id) on delete cascade,
  dap_an   jsonb not null default '{}'
);

-- Bảng nhãn kỹ năng bổ trợ (tab KyNangBoTro) — dùng để lọc đề Nghe / Đọc.
create table public.ky_nang_bo_tro (
  id         bigint generated always as identity primary key,
  ky_nang    text not null,
  ten_ky_nang text not null default '',
  dang_bai   text not null default '',
  phan       text not null default '',
  khoa       text references public.khoa_hoc (ten),
  mo_ta      text not null default '',
  thu_tu     integer not null default 0
);

-- ---------- Bài nộp ----------
create table public.bai_nop (
  id            uuid primary key default gen_random_uuid(),
  ma_bai        text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8),
  ma_hs         text not null references public.hoc_sinh (ma_hs) on update cascade,
  lop           text,                         -- lớp lúc nộp
  khoa          text,
  de_id         uuid references public.de (id) on delete set null,
  ma_de         text not null,                -- mã đề lúc nộp, Nghe / Đọc kèm phạm vi: 'C18-T1-L/P2'
  loai          text not null,
  phan          text not null default '',
  nop_luc       timestamptz not null default now(),
  giay_lam      integer,
  ket_qua       text not null default '',     -- '32/40 câu', '265 từ', '3:20'
  trang_thai    text not null default 'Chưa chấm' check (trang_thai in ('Chưa chấm', 'Đang chấm', 'Đã chấm')),
  diem          text not null default '',     -- band hoặc '32/40' hoặc '85%'
  nhan_xet      text not null default '',
  chi_tiet_diem jsonb,                        -- W/S: điểm từng tiêu chí, từng đề
  cham_luc      timestamptz,
  da_xem        boolean not null default false,
  dang_cau      jsonb,                        -- thống kê đúng / sai theo dạng câu
  tra_loi       jsonb,                        -- câu trả lời; W: bài viết từng đề
  ghi_am        text[] not null default '{}', -- Speaking: khóa file trên R2
  link_bai      text not null default ''      -- bài cũ chuyển từ Sheet: link Google Docs / Drive
);
create index bai_nop_hs on public.bai_nop (ma_hs, nop_luc desc);
create index bai_nop_cho_cham on public.bai_nop (nop_luc) where trang_thai <> 'Đã chấm';
create index bai_nop_de on public.bai_nop (de_id);

-- Bản nháp lưu trên máy chủ (bài kỹ năng làm nhiều buổi).
create table public.ban_nhap (
  ma_hs     text not null references public.hoc_sinh (ma_hs) on update cascade on delete cascade,
  de_id     uuid not null references public.de (id) on delete cascade,
  du_lieu   jsonb not null,
  cap_nhat  timestamptz not null default now(),
  primary key (ma_hs, de_id),
  constraint ban_nhap_vua_phai check (pg_column_size(du_lieu) < 100000)
);

-- =====================================================================
-- Hàm kiểm tra quyền (chạy với quyền chủ, không lộ dữ liệu)
-- =====================================================================
create or replace function public.la_thay() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.thay t where t.user_id = (select auth.uid()));
$$;

create or replace function public.hs_cua_toi() returns public.hoc_sinh
language sql stable security definer set search_path = '' as $$
  select h from public.hoc_sinh h where h.user_id = (select auth.uid()) and h.dang_hoc limit 1;
$$;

-- Đề học viên được xem: đang mở, đúng khóa, đúng lớp (nếu đề giới hạn lớp).
create or replace function public.duoc_xem_de(d public.de) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.hoc_sinh h
    where h.user_id = (select auth.uid()) and h.dang_hoc and d.mo
      and (cardinality(h.khoa) = 0 or d.khoa = any (h.khoa))
      and (cardinality(d.lop) = 0 or lower(coalesce(h.lop, '')) = any (select lower(x) from unnest(d.lop) x))
  );
$$;

-- Thầy đăng nhập Gmail lần đầu: gắn user_id vào dòng email của thầy.
create or replace function public.gan_tai_khoan_thay() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.thay set user_id = new.id where lower(email) = lower(new.email) and user_id is null;
  return new;
end $$;
create trigger gan_tai_khoan_thay after insert on auth.users
  for each row execute function public.gan_tai_khoan_thay();

-- =====================================================================
-- Bảo mật theo dòng
-- =====================================================================
alter table public.khoa_hoc       enable row level security;
alter table public.lop            enable row level security;
alter table public.thay           enable row level security;
alter table public.hoc_sinh       enable row level security;
alter table public.de             enable row level security;
alter table public.de_dap_an      enable row level security;  -- không có chính sách nào: web không đọc được
alter table public.ky_nang_bo_tro enable row level security;
alter table public.bai_nop        enable row level security;
alter table public.ban_nhap       enable row level security;

-- Danh mục: ai đăng nhập cũng đọc được; chỉ thầy sửa.
create policy doc on public.khoa_hoc       for select to authenticated using (true);
create policy doc on public.ky_nang_bo_tro for select to authenticated using (true);
create policy doc on public.lop            for select to authenticated using (true);
create policy thay_sua on public.lop            for all to authenticated using (public.la_thay()) with check (public.la_thay());
create policy thay_sua on public.ky_nang_bo_tro for all to authenticated using (public.la_thay()) with check (public.la_thay());

create policy thay_doc on public.thay for select to authenticated using (public.la_thay());

-- Học viên: xem dòng của mình; thầy xem và sửa tất cả (thêm học viên đi qua máy chủ để tạo tài khoản).
create policy doc on public.hoc_sinh for select to authenticated
  using (user_id = (select auth.uid()) or public.la_thay());
create policy thay_sua on public.hoc_sinh for update to authenticated
  using (public.la_thay()) with check (public.la_thay());

-- Đề: học viên xem đề được giao; thầy xem tất cả và bật / tắt "mo".
create policy doc on public.de for select to authenticated
  using (public.duoc_xem_de(de) or public.la_thay());
create policy thay_sua on public.de for update to authenticated
  using (public.la_thay()) with check (public.la_thay());

-- Bài nộp: học viên xem bài của mình; thầy xem và chấm tất cả. Tạo bài chỉ qua máy chủ.
create policy doc on public.bai_nop for select to authenticated
  using (ma_hs = (select (public.hs_cua_toi()).ma_hs) or public.la_thay());
create policy thay_cham on public.bai_nop for update to authenticated
  using (public.la_thay()) with check (public.la_thay());

-- Học viên đánh dấu đã xem bài được chấm (chỉ đổi được cột da_xem).
create or replace function public.da_xem_bai(ds_ma_bai text[]) returns integer
language sql volatile security definer set search_path = '' as $$
  with u as (
    update public.bai_nop b set da_xem = true
    where b.ma_bai = any (ds_ma_bai) and b.ma_hs = (public.hs_cua_toi()).ma_hs and not b.da_xem
    returning 1)
  select count(*)::integer from u;
$$;

-- Bản nháp: học viên tự đọc / ghi / xóa bản nháp của mình.
create policy cua_toi on public.ban_nhap for all to authenticated
  using (ma_hs = (select (public.hs_cua_toi()).ma_hs))
  with check (ma_hs = (select (public.hs_cua_toi()).ma_hs));

-- Không cho khách chưa đăng nhập gọi các hàm.
revoke execute on function public.la_thay(), public.hs_cua_toi(), public.duoc_xem_de(public.de), public.da_xem_bai(text[]) from anon, public;
grant execute on function public.la_thay(), public.hs_cua_toi(), public.duoc_xem_de(public.de), public.da_xem_bai(text[]) to authenticated;
