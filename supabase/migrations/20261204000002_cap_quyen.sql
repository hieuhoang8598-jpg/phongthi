-- Dự án Supabase mới không tự cấp quyền bảng cho web.
-- Cấp rõ ràng: khách chưa đăng nhập (anon) không có quyền gì;
-- người đã đăng nhập (authenticated) có quyền ở mức bảng, còn được thấy / sửa dòng nào do bảo mật theo dòng quyết định.

revoke all on all tables in schema public from anon;

grant select on public.khoa_hoc, public.lop, public.thay, public.hoc_sinh, public.de,
                public.ky_nang_bo_tro, public.bai_nop to authenticated;
grant insert, update, delete on public.lop, public.ky_nang_bo_tro to authenticated;   -- chỉ thầy (theo RLS)
grant update on public.hoc_sinh, public.de, public.bai_nop to authenticated;          -- chỉ thầy (theo RLS)
grant select, insert, update, delete on public.ban_nhap to authenticated;            -- bản nháp của chính mình
-- de_dap_an: không cấp cho web.

-- Máy chủ (Edge Function, Apps Script) dùng khóa bí mật = vai service_role.
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
