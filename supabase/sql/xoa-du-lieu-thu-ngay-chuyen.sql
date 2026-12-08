-- ⚠ CHỈ CHẠY ĐÚNG NGÀY CHUYỂN (2.11), SAU KHI THẦY ĐỒNG Ý — KHÔNG HOÀN TÁC ĐƯỢC.
-- Xóa toàn bộ dữ liệu thử (học viên mẫu, bài nộp thử, đề thử) để Supabase thành bản thật,
-- rồi Sheet thật đẩy đề thật + chuyển dữ liệu cũ (menu "Web mới: chuyển dữ liệu cũ sang Supabase").
-- Giữ lại: bảng, quyền, khóa học, tài khoản thầy (bảng thay + Gmail thầy).
begin;
delete from public.ban_nhap;
delete from public.bai_nop;
delete from public.de_dap_an;
delete from public.de;
delete from public.hoc_sinh;
delete from public.lop;
-- tài khoản đăng nhập của học viên thử (không đụng tài khoản thầy)
delete from auth.users u where not exists (select 1 from public.thay t where t.user_id = u.id);
commit;
-- Kiểm tra: mọi bảng về 0, chỉ còn tài khoản thầy
select (select count(*) from public.hoc_sinh) hoc_sinh, (select count(*) from public.bai_nop) bai_nop,
       (select count(*) from public.de) de, (select count(*) from auth.users) tai_khoan;
