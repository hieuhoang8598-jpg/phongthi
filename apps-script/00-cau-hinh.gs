/**
 * PHÒNG LUYỆN THI — LỚP THẦY HIẾU  (bản 3: 3 khóa + kho đề bài tập tự chấm)
 *
 * Nguồn đề:
 *  1. Trang tính "DeBai"  → đề Writing / Speaking trọn vẹn (chủ yếu khóa Bùng cháy)
 *  2. Folder Drive "Kho đề — Lớp thầy Hiếu" → file Excel / Google Sheets bài tập
 *     (ngữ pháp, từ vựng, bài nhỏ nhiều phần). Thả file vào đúng folder khóa là web tự lấy.
 *
 * Bài nộp:
 *  - Writing / bài tập → mỗi bài 1 Google Docs riêng
 *  - Speaking / phần ghi âm → file ghi âm trong Drive
 *  - Mọi bài ghi vào trang tính "BaiNop"
 *
 * CẦN BẬT 1 LẦN: Apps Script → Dịch vụ (+) → Drive API → Thêm  (để đọc được file Excel)
 */

const PHIEN_BAN = '4.33 Đề Full test: nhận tiêu đề nhỏ gõ chữ thường (Chủ đề, Câu hỏi, Transcript, ĐÁP ÁN) (08/12)';

const CONFIG = {
  TEN_FOLDER_GOC: 'Phòng thi IELTS — Bài nộp',
  TEN_FOLDER_KHO: 'Kho đề — Lớp thầy Hiếu',
  SHEET_HS: 'HocSinh',
  SHEET_DE: 'DeBai',
  SHEET_KHO: 'KhoDe',
  SHEET_BAI: 'BaiNop',
  MUI_GIO: 'Asia/Ho_Chi_Minh',
  GHI_AM_TOI_DA_MB: 25,
  KHOA: ['Nhóm lửa', 'Thắp lửa', 'Bùng cháy'],
  KHO_CHUNG: 'Chung', // thư mục trong Kho đề: file trong đó dùng cho mọi khóa (bên trong có Bài về nhà / Practice)
  NHOM: ['Bài về nhà', 'Practice'],
  DONG_BO_GIAY: 120, // tự quét kho đề tối đa 2 phút/lần khi học sinh đăng nhập
};

const HEADERS = {
  HocSinh: ['MaHS', 'HoTen', 'Lop', 'PIN', 'Khoa'],
  DeBai: ['MaDe', 'Loai', 'Phan', 'Nhom', 'Lop', 'Mo', 'ThoiGian', 'NoiDung', 'HinhAnh', 'Khoa', 'ChuDe'],
  KhoDe: ['MaDe', 'Ten', 'Khoa', 'Nhom', 'SoCau', 'Mo', 'CapNhat', 'Loi', 'LinkFile', 'FileId', 'Modified', 'Data', 'Loai', 'Cache', 'MaCu'],
  BaiNop: ['ThoiGianNop', 'MaHS', 'HoTen', 'Lop', 'MaDe', 'Loai', 'Phan', 'SoTu_ThoiLuong',
           'ThoiGianLam', 'LinkBai', 'TrangThai', 'Diem', 'NhanXet', 'Khoa', 'MaBai', 'ChiTietDiem', 'NgayCham', 'DaXem', 'DangCau', 'TraLoi'],
};

