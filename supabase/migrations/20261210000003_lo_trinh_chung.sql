-- =====================================================================
-- Các lớp cùng khóa dùng CHUNG một lộ trình (thầy chốt 10/12/2026, thay cho cách mỗi lớp chép một bản)
--
--  * lop.noi_dung trống  = lớp dùng lộ trình chung của khóa (bảng lo_trinh): sửa lộ trình là mọi lớp đổi theo.
--  * lop.noi_dung có dữ liệu = lớp dùng lộ trình riêng (VD lớp 1-1, lớp rút gọn).
--  * Lớp nào đang giữ bản chép y nguyên thì chuyển sang dùng chung; lớp thầy đã sửa riêng thì giữ nguyên bản riêng.
-- Cần chạy SAU file 20261210000002_lo_trinh.sql. Chạy lại nhiều lần không sao.
-- =====================================================================
drop trigger if exists chep_lo_trinh on public.lop;
drop function if exists public.chep_lo_trinh();
update public.lop p set noi_dung = null from public.lo_trinh l where l.khoa = p.khoa and p.noi_dung = l.ds;
