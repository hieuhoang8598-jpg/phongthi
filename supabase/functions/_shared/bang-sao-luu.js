// Mọi bảng cần sao lưu + khóa chính (để đọc theo trang không sót, không trùng). Thứ tự = thứ tự nạp lại khi khôi phục.
// Thêm bảng mới trong supabase/migrations thì thêm vào đây; supabase/kiem-tra-sao-luu.py sẽ báo nếu quên.
export const BANG = {
  khoa_hoc: 'ten', lop: 'ma', thay: 'email', hoc_sinh: 'ma_hs', de: 'id', de_dap_an: 'de_id', ky_nang_bo_tro: 'id',
  bai_nop: 'id', ban_nhap: 'ma_hs,de_id', danh_gia: 'id', hoc_lieu: 'id', hoc_lieu_goc: 'id', hoc_lieu_xem: 'ma_hs,hoc_lieu_id',
  lich_doi: 'lop,ngay_goc', diem_danh: 'lop,ngay_goc,ma_hs', lich_rieng: 'id', luyen_cau: 'id', luyen_muc: 'id',
  so_cau_sai: 'ma_hs,de_id,muc,cau', lo_trinh: 'khoa', han_rieng: 'lop,ma_de',
};
