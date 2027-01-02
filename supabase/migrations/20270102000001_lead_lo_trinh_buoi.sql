-- Test report form: lộ trình tư vấn nay chứa cả nội dung từng buổi của mỗi chặng
-- (lo_trinh.chang[i].buoi_ds = bản chụp lộ trình khóa đó, thầy đã sửa cho riêng khách này),
-- nên nới giới hạn dung lượng của cột. Chạy lại nhiều lần không sao. Quyền không đổi.
alter table public.leads drop constraint if exists leads_lo_trinh_dang;
alter table public.leads add constraint leads_lo_trinh_dang
  check (jsonb_typeof(lo_trinh) = 'object' and length(lo_trinh::text) <= 200000);
notify pgrst, 'reload schema';
