// Cấu hình web mới. Hai giá trị Supabase dưới đây là khóa CÔNG KHAI (được phép nằm trong web).
// Khóa bí mật không bao giờ đặt ở đây.
export const SB_URL = 'https://rpcdsvxtylijbsfdizxr.supabase.co';
export const SB_KHOA = 'sb_publishable_5_FahRY_kBo2IcKVZwLNOA_rouw5FaP';

// Máy chủ tệp (Cloudflare Worker): audio, ảnh, ghi âm. Điền sau khi Worker được đẩy lên lần đầu.
export const R2_URL = 'https://phong-lam-bai-tep.hieuhoang8598.workers.dev';
/** Apps Script bản thử (đọc đề từ Drive): nút Đồng bộ kho đề trên Trang thầy gọi vào đây */
export const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxzjgjx9tZjgx9U62A23EHYLcbyPSeQ_l4UIQ_OyHBIzyhKeabpXOMKWKRKa4k0r_vp/exec';

// Phải khớp với SB trong apps-script/18-supabase.gs
export const MIEN_EMAIL = 'hv.lopthayhieu.invalid';
export const TIEN_TO_MK = 'lth-';

export const KHOA = ['Nhóm lửa', 'Thắp lửa', 'Bùng cháy'];
export const MAU_KHOA = { 'Nhóm lửa': '#FF9A3D', 'Thắp lửa': '#FF7A1A', 'Bùng cháy': '#E2531B' };

// Giữ lửa (bản cơ bản). Tên cấp và mốc củi giữ như hệ thống cũ.
export const LUA = {
  MOC: [0, 100, 300, 700, 1500, 3000],
  TEN: ['Đốm lửa', 'Ngọn nến', 'Ngọn đuốc', 'Đống lửa', 'Lửa trại', 'Ngọn hải đăng'],
  BAI_MOI_TUAN: 3,      // nộp 3 bài / tuần là giữ chuỗi (thầy chốt 04/12/2026)
  CUI_FULL: 30,         // Full test Nghe / Đọc
  CUI_PHAN: 15,         // luyện 1 phần / nhóm câu Nghe / Đọc
  CUI_KHAC: 10,         // bài kỹ năng, bài tập, Writing / Speaking
  CUI_GIU_CHUOI: 20,    // mỗi tuần đủ bài
  CUI_LUYEN: 3,         // Extra practice: mỗi lần xong một mức
  CUI_LUYEN_NGAY: 15,   // Extra practice: tối đa mỗi ngày
};
