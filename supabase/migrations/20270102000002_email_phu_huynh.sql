-- Mail xác nhận sau khi chốt: lưu thêm email phụ huynh của học viên (để trống cũng được).
-- Chạy lại nhiều lần không sao. Quyền không đổi: cột nằm trong bảng hoc_sinh đã có sẵn bảo mật theo dòng.
alter table public.hoc_sinh add column if not exists email_ph text;
notify pgrst, 'reload schema';
