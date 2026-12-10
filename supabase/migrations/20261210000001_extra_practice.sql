-- =====================================================================
-- Extra practice · Ngữ pháp (thầy chốt 09/12/2026)
--
--  * Đề Grammar tải lên bằng file Word (Mau_6_Grammar.docx) nằm trong bảng de với loai 'Bài tập', nhom 'Extra practice'.
--    Tóm tắt (noi_dung.tomTat) có chuDe (POS, STR, TEN, SVA, ART, CON, CPD, CPX, REL) và các mức.
--  * Học viên làm từng câu → máy chủ nop-bai chấm ngay (hanh_dong 'kiem_cau'), ghi vào luyen_cau.
--    Xong một mức (hanh_dong 'xong_muc') → một dòng luyen_muc (dùng để tính tiến độ, điểm yếu, củi).
--  * Câu làm sai vào so_cau_sai, quay lại sau 1 ngày; ôn đúng thì lùi 3 ngày, rồi 7 ngày; đúng lần thứ 3 thì rời sổ.
--  * Chỉ máy chủ ghi các bảng này; học viên đọc dòng của mình, thầy đọc tất cả.
-- Chạy lại nhiều lần không sao.
-- =====================================================================

-- ---------- Nhóm đề mới ----------
alter table public.de drop constraint if exists de_nhom_check;
alter table public.de add constraint de_nhom_check check (nhom in ('Bài về nhà', 'Practice', 'Extra practice'));

-- ---------- Từng câu đã kiểm tra ----------
create table if not exists public.luyen_cau (
  id       bigint generated always as identity primary key,
  ma_hs    text not null references public.hoc_sinh (ma_hs) on update cascade on delete cascade,
  de_id    uuid not null references public.de (id) on delete cascade,
  muc      smallint not null,
  cau      smallint not null,
  luot     uuid not null,                        -- một lần làm một mức (web tạo); ôn sổ câu sai cũng có luot riêng
  on_lai   boolean not null default false,       -- true = câu ôn trong Sổ câu sai
  dung     boolean not null,
  diem     numeric(5,2) not null default 0,
  tra_loi  jsonb not null default 'null',
  luc      timestamptz not null default now()
);
create unique index if not exists luyen_cau_mot_lan on public.luyen_cau (luot, de_id, muc, cau);
create index if not exists luyen_cau_hs on public.luyen_cau (ma_hs, luc);

-- ---------- Mỗi lần xong một mức ----------
create table if not exists public.luyen_muc (
  id       bigint generated always as identity primary key,
  ma_hs    text not null references public.hoc_sinh (ma_hs) on update cascade on delete cascade,
  de_id    uuid not null references public.de (id) on delete cascade,
  chu_de   text not null default '',
  muc      smallint not null,
  luot     uuid not null unique,
  dung     smallint not null,
  tong     smallint not null check (tong > 0),
  luc      timestamptz not null default now()
);
create index if not exists luyen_muc_hs on public.luyen_muc (ma_hs, luc);

-- ---------- Sổ câu sai ----------
create table if not exists public.so_cau_sai (
  ma_hs    text not null references public.hoc_sinh (ma_hs) on update cascade on delete cascade,
  de_id    uuid not null references public.de (id) on delete cascade,
  muc      smallint not null,
  cau      smallint not null,
  lan      smallint not null default 0,          -- số lần ôn đúng liên tiếp (0, 1, 2; đủ 3 thì xóa dòng)
  han      date not null,                        -- ngày (giờ Việt Nam) câu này quay lại
  sai_luc  timestamptz not null default now(),
  primary key (ma_hs, de_id, muc, cau)
);
create index if not exists so_cau_sai_han on public.so_cau_sai (ma_hs, han);

-- ---------- Quyền ----------
alter table public.luyen_cau  enable row level security;
alter table public.luyen_muc  enable row level security;
alter table public.so_cau_sai enable row level security;
drop policy if exists doc on public.luyen_cau;
drop policy if exists doc on public.luyen_muc;
drop policy if exists doc on public.so_cau_sai;
create policy doc on public.luyen_cau for select to authenticated
  using (ma_hs = (select (public.hs_cua_toi()).ma_hs) or public.la_thay());
create policy doc on public.luyen_muc for select to authenticated
  using (ma_hs = (select (public.hs_cua_toi()).ma_hs) or public.la_thay());
create policy doc on public.so_cau_sai for select to authenticated
  using (ma_hs = (select (public.hs_cua_toi()).ma_hs) or public.la_thay());
-- Ghi: chỉ máy chủ (service_role). Học viên không tự sửa điểm hay xóa câu sai được.
revoke insert, update, delete on public.luyen_cau, public.luyen_muc, public.so_cau_sai from authenticated, anon;
grant select on public.luyen_cau, public.luyen_muc, public.so_cau_sai to authenticated;
grant all on public.luyen_cau, public.luyen_muc, public.so_cau_sai to service_role;
