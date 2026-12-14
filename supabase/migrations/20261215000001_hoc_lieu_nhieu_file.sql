-- =====================================================================
-- Học liệu: một buổi có nhiều handout / slide (thầy duyệt 15/12/2026)
--
--  * Tên file: <Khóa>-<Kỹ năng><số buổi>-<HO|SL>[2-9] <Tên bài>.pdf
--    vd TL-W03-HO Trend vocabulary.pdf, TL-W03-HO2 Vocabulary and structures for dynamic charts.pdf
--  * Cột loai nhận 'HO', 'HO2'…'HO9', 'SL', 'SL2'…'SL9'. Mỗi (buổi, loại) vẫn chỉ một file:
--    thả lại đúng tên mã = thay file cũ; HO và HO2 là hai file khác nhau.
-- Chạy sau 20261209000002_hoc_lieu.sql. Chạy lại nhiều lần không sao.
-- =====================================================================

alter table public.hoc_lieu drop constraint if exists hoc_lieu_loai_check;
alter table public.hoc_lieu add constraint hoc_lieu_loai_check check (loai ~ '^(HO|SL)[2-9]?$');
