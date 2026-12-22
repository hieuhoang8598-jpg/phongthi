-- =====================================================================
-- Vận hành · Đợt 1: đăng ký khóa, học phí, phiếu thu (thầy chốt 22/12/2026)
--
--  * goi_hoc:   gói học + đơn giá mỗi buổi. Đơn giá thầy nhập trên web (Học phí → Gói học), không ghi trong mã nguồn.
--  * dang_ky:   mỗi lần một em đăng ký một khóa = một dòng. Phải đóng = số buổi × đơn giá − ưu đãi (máy tự tính).
--               Số buổi, đơn giá chép vào đây lúc đăng ký: sửa Roadmap hay sửa gói sau này không đổi khoản của em cũ.
--  * dot_dong:  các đợt đóng của một đăng ký.
--  * phieu_thu: mỗi lần nhận tiền = một phiếu. Ghi nhầm thì HỦY phiếu (vẫn giữ dòng), không xóa.
--  * cai_dat:   thông tin chuyển khoản để in lên phiếu.
--  * CHỈ THẦY đọc và sửa được. Học viên không thấy gì ở đây.
-- Chạy lại nhiều lần không sao.
-- =====================================================================

create table if not exists public.goi_hoc (
  ma         text primary key check (ma ~ '^[A-Z0-9]{1,10}$'),
  khoa       text not null references public.khoa_hoc (ten) on update cascade,
  hinh_thuc  text not null check (length(btrim(hinh_thuc)) between 1 and 40),
  phut       smallint check (phut is null or phut between 15 and 600),
  don_gia    integer not null default 0 check (don_gia between 0 and 100000000),
  mo         boolean not null default true,
  thu_tu     smallint not null default 0
);

create table if not exists public.dang_ky (
  ma         text primary key check (ma ~ '^ĐK[0-9]{3,6}$'),
  ma_hs      text not null references public.hoc_sinh (ma_hs) on update cascade on delete restrict,
  lop        text references public.lop (ma) on update cascade on delete set null,
  khoa       text not null references public.khoa_hoc (ten) on update cascade,
  hinh_thuc  text not null default '',
  so_buoi    smallint not null check (so_buoi between 1 and 500),
  don_gia    integer not null check (don_gia between 0 and 100000000),
  uu_dai     integer not null default 0 check (uu_dai >= 0),
  phai_dong  integer generated always as (so_buoi::integer * don_gia - uu_dai) stored,
  bat_dau    date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,  -- điểm danh từ ngày này mới tính vào khóa
  buoi_truoc smallint not null default 0 check (buoi_truoc between 0 and 500),       -- số buổi đã học mà web không có điểm danh
  phu_huynh  text not null default '' check (length(phu_huynh) <= 100),
  sdt        text not null default '' check (length(sdt) <= 40),
  trang_thai text not null default 'Đang học' check (trang_thai in ('Đang học', 'Đã xong', 'Đã hủy')),
  ghi_chu    text not null default '' check (length(ghi_chu) <= 1000),
  tao_luc    timestamptz not null default now(),
  constraint uu_dai_hop_le check (uu_dai <= so_buoi::bigint * don_gia)
);
create index if not exists dang_ky_hs on public.dang_ky (ma_hs, bat_dau);

create table if not exists public.dot_dong (
  dang_ky  text not null references public.dang_ky (ma) on update cascade on delete cascade,
  so       smallint not null check (so between 1 and 24),
  so_tien  integer not null check (so_tien > 0),
  han      date not null,
  primary key (dang_ky, so)
);

create table if not exists public.phieu_thu (
  ma        text primary key check (ma ~ '^PT[0-9]{3,6}$'),
  dang_ky   text not null references public.dang_ky (ma) on update cascade on delete restrict,
  ngay      date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  so_tien   integer not null check (so_tien > 0),
  hinh_thuc text not null default 'Chuyển khoản' check (hinh_thuc in ('Chuyển khoản', 'Tiền mặt')),
  noi_dung  text not null default '' check (length(noi_dung) <= 200),
  huy       boolean not null default false,
  ly_do_huy text not null default '' check (length(ly_do_huy) <= 200),
  tao_luc   timestamptz not null default now()
);
create index if not exists phieu_thu_dk on public.phieu_thu (dang_ky);

create table if not exists public.cai_dat (
  khoa     text primary key,
  gia_tri  jsonb not null default '{}',
  cap_nhat timestamptz not null default now()
);

-- ---------- Quyền: chỉ thầy ----------
do $$
declare b text;
begin
  foreach b in array array['goi_hoc', 'dang_ky', 'dot_dong', 'phieu_thu', 'cai_dat'] loop
    execute format('alter table public.%I enable row level security', b);
    execute format('drop policy if exists chi_thay on public.%I', b);
    execute format('create policy chi_thay on public.%I for all to authenticated using (public.la_thay()) with check (public.la_thay())', b);
    execute format('revoke all on public.%I from anon, authenticated', b);
    execute format('grant select, insert, update, delete on public.%I to authenticated', b);
    execute format('grant all on public.%I to service_role', b);
  end loop;
end $$;
-- Phiếu thu: không xóa, chỉ hủy; số tiền đã ghi không sửa lại được
revoke delete, update on public.phieu_thu from authenticated;
grant update (huy, ly_do_huy) on public.phieu_thu to authenticated;

-- ---------- Lưu đăng ký + các đợt trong một lần (hỏng giữa chừng thì không lưu gì) ----------
-- p: { ma?, moi, ma_hs, lop, khoa, hinh_thuc, so_buoi, don_gia, uu_dai, bat_dau, buoi_truoc, phu_huynh, sdt, trang_thai, ghi_chu, dot: [{ so_tien, han }] }
create or replace function public.luu_dang_ky(p jsonb) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  m text := nullif(btrim(p ->> 'ma'), '');
  moi boolean := coalesce((p ->> 'moi')::boolean, true);
  phai bigint; tong bigint;
begin
  if not public.la_thay() then raise exception 'Chỉ thầy làm được việc này.'; end if;
  phai := (p ->> 'so_buoi')::bigint * (p ->> 'don_gia')::bigint - coalesce((p ->> 'uu_dai')::bigint, 0);
  select coalesce(sum((d ->> 'so_tien')::bigint), 0) into tong from jsonb_array_elements(coalesce(p -> 'dot', '[]')) d;
  if tong <> phai then raise exception 'Tổng các đợt chưa bằng học phí phải đóng.'; end if;
  if not moi and phai < (select coalesce(sum(t.so_tien), 0) from public.phieu_thu t where t.dang_ky = m and not t.huy) then
    raise exception 'Học phí mới thấp hơn số em đã đóng. Thầy kiểm tra lại số buổi, đơn giá, ưu đãi.'; end if;
  if moi then
    perform pg_advisory_xact_lock(hashtext('dang_ky'));
    if m is null then select 'ĐK' || lpad((coalesce(max(substr(ma, 3)::int), 0) + 1)::text, 3, '0') into m from public.dang_ky; end if;
    if exists (select 1 from public.dang_ky where ma = m) then raise exception 'Mã % đã có rồi.', m; end if;
    insert into public.dang_ky (ma, ma_hs, khoa, so_buoi, don_gia) values (m, p ->> 'ma_hs', p ->> 'khoa', (p ->> 'so_buoi')::smallint, (p ->> 'don_gia')::integer);
  end if;
  update public.dang_ky set
    lop = nullif(p ->> 'lop', ''), khoa = p ->> 'khoa', hinh_thuc = coalesce(p ->> 'hinh_thuc', ''),
    so_buoi = (p ->> 'so_buoi')::smallint, don_gia = (p ->> 'don_gia')::integer, uu_dai = coalesce((p ->> 'uu_dai')::integer, 0),
    bat_dau = coalesce((p ->> 'bat_dau')::date, bat_dau), buoi_truoc = coalesce((p ->> 'buoi_truoc')::smallint, 0),
    phu_huynh = coalesce(p ->> 'phu_huynh', ''), sdt = coalesce(p ->> 'sdt', ''),
    trang_thai = coalesce(p ->> 'trang_thai', 'Đang học'), ghi_chu = coalesce(p ->> 'ghi_chu', '')
  where ma = m;
  if not found then raise exception 'Không tìm thấy đăng ký %.', m; end if;
  delete from public.dot_dong where dang_ky = m;
  insert into public.dot_dong (dang_ky, so, so_tien, han)
    select m, row_number() over (order by (d.v ->> 'han')::date, d.i), (d.v ->> 'so_tien')::integer, (d.v ->> 'han')::date
    from jsonb_array_elements(coalesce(p -> 'dot', '[]')) with ordinality d(v, i);
  return m;
end $$;

-- ---------- Ghi một lần nhận tiền ----------
create or replace function public.ghi_phieu_thu(p jsonb) returns text
language plpgsql security invoker set search_path = '' as $$
declare m text := nullif(btrim(p ->> 'ma'), ''); no_ bigint;
begin
  if not public.la_thay() then raise exception 'Chỉ thầy làm được việc này.'; end if;
  perform pg_advisory_xact_lock(hashtext('phieu_thu'));
  select d.phai_dong - coalesce((select sum(t.so_tien) from public.phieu_thu t where t.dang_ky = d.ma and not t.huy), 0) into no_
    from public.dang_ky d where d.ma = p ->> 'dang_ky';
  if no_ is null then raise exception 'Không tìm thấy đăng ký này.'; end if;
  if (p ->> 'so_tien')::bigint > no_ then raise exception 'Số tiền nhiều hơn số còn nợ (% đ).', no_; end if;
  if m is null then select 'PT' || lpad((coalesce(max(substr(ma, 3)::int), 0) + 1)::text, 3, '0') into m from public.phieu_thu; end if;
  insert into public.phieu_thu (ma, dang_ky, ngay, so_tien, hinh_thuc, noi_dung)
    values (m, p ->> 'dang_ky', (p ->> 'ngay')::date, (p ->> 'so_tien')::integer, p ->> 'hinh_thuc', coalesce(p ->> 'noi_dung', ''));
  return m;
end $$;
revoke execute on function public.luu_dang_ky(jsonb), public.ghi_phieu_thu(jsonb) from anon, public;
grant execute on function public.luu_dang_ky(jsonb), public.ghi_phieu_thu(jsonb) to authenticated;

-- ---------- Gói học (chưa có đơn giá: thầy nhập một lần trên web) ----------
insert into public.goi_hoc (ma, khoa, hinh_thuc, phut, thu_tu) values
  ('V01', 'Nhóm lửa', 'Tiêu chuẩn (5-10)', 90, 1), ('V04', 'Nhóm lửa', 'Nhóm nhỏ (3-5)', 90, 2), ('V07', 'Nhóm lửa', '1-1', 90, 3),
  ('V02', 'Thắp lửa', 'Tiêu chuẩn (5-10)', 120, 4), ('V05', 'Thắp lửa', 'Nhóm nhỏ (3-5)', 120, 5), ('V08', 'Thắp lửa', '1-1', 120, 6),
  ('V03', 'Bùng cháy', 'Tiêu chuẩn (5-10)', 120, 7), ('V06', 'Bùng cháy', 'Nhóm nhỏ (3-5)', 120, 8), ('V09', 'Bùng cháy', '1-1', 120, 9)
on conflict (ma) do nothing;
