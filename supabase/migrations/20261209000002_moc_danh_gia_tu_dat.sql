-- Thầy tự đặt tên lần đánh giá (VD "Thi thử tháng 1", "Mock test 2") ngoài 4 mốc có sẵn.
-- Chạy lại được. Chỉ đổi điều kiện cột lan của bảng danh_gia, không đụng dữ liệu.
alter table public.danh_gia drop constraint if exists danh_gia_lan_check;
alter table public.danh_gia drop constraint if exists lan_hop_le;
alter table public.danh_gia add constraint lan_hop_le check (length(btrim(lan)) between 1 and 40 and lan = btrim(lan));
