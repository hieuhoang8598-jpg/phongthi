// Mọi bảng cần sao lưu + khóa chính (để đọc theo trang không sót, không trùng). Thứ tự = thứ tự nạp lại khi khôi phục.
// Thêm bảng mới trong supabase/migrations thì thêm vào đây; supabase/kiem-tra-sao-luu.py sẽ báo nếu quên.
export const BANG = {
  khoa_hoc: 'ten', lop: 'ma', thay: 'email', hoc_sinh: 'ma_hs', de: 'id', de_dap_an: 'de_id', ky_nang_bo_tro: 'id',
  bai_nop: 'id', ban_nhap: 'ma_hs,de_id', danh_gia: 'id', hoc_lieu: 'id', hoc_lieu_goc: 'id', hoc_lieu_xem: 'ma_hs,hoc_lieu_id',
  lich_doi: 'lop,ngay_goc', diem_danh: 'lop,ngay_goc,ma_hs', lich_rieng: 'id', luyen_cau: 'id', luyen_muc: 'id',
  so_cau_sai: 'ma_hs,de_id,muc,cau', lo_trinh: 'khoa', han_rieng: 'lop,ma_de',
  goi_hoc: 'ma', dang_ky: 'ma', dot_dong: 'dang_ky,so', phieu_thu: 'ma', cai_dat: 'khoa',
  leads: 'id', lead_nhat_ky: 'id', cham_soc: 'id', chi_phi: 'id', ma_thi: 'ma',
};
// Bảng vừa thêm, thầy có thể chưa chạy SQL: chưa có thì bỏ qua, không làm hỏng cả bản sao lưu.
export const BANG_MOI = ['goi_hoc', 'dang_ky', 'dot_dong', 'phieu_thu', 'cai_dat', 'leads', 'lead_nhat_ky', 'cham_soc', 'chi_phi', 'ma_thi'];
