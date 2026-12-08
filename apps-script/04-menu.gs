/* ============================ MENU TRONG SHEET ============================ */

function onOpen() {
  const menu = SpreadsheetApp.getUi().createMenu('🔥 Phòng thi')
    .addItem('Khởi tạo / cập nhật cấu trúc', 'setup')
    .addItem('Đồng bộ kho đề ngay', 'dongBoNgay')
    .addItem('Đọc lại toàn bộ đề Nghe / Đọc', 'docLaiToanBo')
    .addItem('Cập nhật bảng Giữ lửa', 'capNhatBangLua')
    .addItem('Đặt mật khẩu trang chấm bài', 'datMatKhauThay')
    .addItem('Mở trang Văn bản (chỉnh chữ trên web)', 'moVanBan')
    .addSeparator()
    .addItem('Mở folder kho đề', 'moKhoDe')
    .addItem('Mở folder bài nộp', 'moFolder');
  menu.addSeparator().addItem('Web mới: kiểm tra trước khi chuyển dữ liệu cũ', 'sbKiemTraChuyenDuLieu');
  if (sbCoCauHinh_()) menu.addItem('Web mới: chuyển dữ liệu cũ sang Supabase', 'sbChuyenDuLieuCu')
    .addItem('Supabase: đồng bộ học viên', 'sbDongBoHocSinh').addItem('Supabase: đẩy đề', 'sbDayDe');
  menu.addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActive();

  const hs = ensureSheet_(ss, CONFIG.SHEET_HS, HEADERS.HocSinh);
  ensureHeaders_(hs, HEADERS.HocSinh);
  if (hs.getLastRow() === 1) {
    hs.getRange('A:A').setNumberFormat('@');
    hs.getRange('D:D').setNumberFormat('@');
    hs.getRange(2, 1, 3, 5).setValues([
      ['HS001', 'Nguyễn Văn An', 'K01', '4821', 'Bùng cháy'],
      ['HS002', 'Trần Thị Bình', 'K02', '7350', 'Thắp lửa'],
      ['HS003', 'Lê Minh Châu', 'K03', '1964', 'Nhóm lửa'],
    ]);
  }
  datKiemTra_(hs, 'Khoa', CONFIG.KHOA);

  const de = ensureSheet_(ss, CONFIG.SHEET_DE, HEADERS.DeBai);
  ensureHeaders_(de, HEADERS.DeBai);
  if (de.getLastRow() === 1) {
    de.getRange(2, 1, 2, 10).setValues([
      ['W-B01', 'Writing', 'Task 2', 'Bài về nhà', '', true, 40,
        'Some people think schools should teach practical skills such as cooking and managing money, while others believe academic subjects are more important.\n\nDiscuss both views and give your own opinion.\n\nWrite at least 250 words.', '', 'Bùng cháy'],
      ['S-P01', 'Speaking', 'Part 2', 'Practice', '', true, 3,
        'Describe a skill that took you a long time to learn.\nYou should say:\n– what the skill is\n– when you started learning it\n– how you learned it\nand explain why it took you a long time to learn.', '', 'Bùng cháy'],
    ]);
    de.getRange(2, 6, de.getMaxRows() - 1, 1).insertCheckboxes();
    de.setColumnWidth(8, 460);
    de.getRange('H:H').setWrap(true);
  }
  datKiemTra_(de, 'Loai', ['Writing', 'Speaking']);
  datKiemTra_(de, 'Phan', ['Task 1', 'Task 2', 'Part 1', 'Part 2', 'Part 3', 'Full']);
  datKiemTra_(de, 'Nhom', CONFIG.NHOM);
  datKiemTra_(de, 'Khoa', CONFIG.KHOA);

  const bn = ensureSheet_(ss, CONFIG.SHEET_BAI, HEADERS.BaiNop);
  ensureHeaders_(bn, HEADERS.BaiNop);
  bn.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm');
  datKiemTra_(bn, 'TrangThai', ['Chưa chấm', 'Đang chấm', 'Đã chấm']);

  setupLua_(ss);
  setupKyNang_(ss);
  ensureHeaders_(ensureSheet_(ss, CONFIG.SHEET_VB, HEADERS.VanBan), HEADERS.VanBan);
  ensureHeaders_(ensureSheet_(ss, 'DiemThi', HEADERS.DiemThi), HEADERS.DiemThi);
  setupLopHoc_(ss);

  const kho = getKhoFolder_();
  CacheService.getScriptCache().remove('dongbo');
  dongBo_(200000);
  getRootFolder_();

  SpreadsheetApp.getUi().alert(
    'Xong rồi thầy!\n\n' +
    '• HocSinh: cột Khoa ghi Nhóm lửa / Thắp lửa / Bùng cháy (nhiều khóa thì cách nhau dấu phẩy)\n' +
    '• DeBai: đề Writing/Speaking trọn vẹn, nhớ chọn Khoa\n' +
    '• Bài tập: thả file Excel vào folder "' + kho.getName() + '" → đúng khóa → Bài về nhà / Practice\n' +
    '• KhoDe: danh sách bài tập web đã đọc được, kèm lỗi nếu có. Bỏ tick "Mo" để ẩn bài.\n' +
    '• LuaTrai: mục tiêu số bài mỗi tuần và phần thưởng của từng lớp (Giữ lửa).\n' +
    '• Đề Nghe / Đọc: thả file Google Docs (theo khung FULL TEST) vào cùng folder khóa như bài tập.\n' +
    '• KyNangBoTro: kỹ năng bổ trợ → các dạng bài, để học viên lọc đề.\n\n' +
    'Nhớ bật Drive API: Apps Script → Dịch vụ (+) → Drive API.');
}

function dongBoNgay() {
  CacheService.getScriptCache().remove('dongbo');
  const kq = dongBo_(270000) || {};
  if (kq.conLai === -1) { SpreadsheetApp.getUi().alert('Đang có một lần đồng bộ khác chạy (có thể do học viên vừa đăng nhập). Thầy đợi khoảng 1 phút rồi bấm lại nhé.'); return; }
  if (kq.conLai > 0) {
    let hen = false;
    try { henDongBoTiep_(); hen = true; } catch (e) { console.error(e); }
    SpreadsheetApp.getActive().getSheetByName(CONFIG.SHEET_KHO).activate();
    SpreadsheetApp.getUi().alert(hen
      ? 'Đã đọc được một phần, còn ' + kq.conLai + ' file. Web sẽ TỰ ĐỌC TIẾP trong nền (mỗi lượt ~5 phút) — thầy không cần chờ, cứ đóng hộp này và làm việc khác. Tải lại trang KhoDe sau ít phút để xem.'
      : 'Đã đọc được một phần. Còn ' + kq.conLai + ' file chưa đọc xong — thầy bấm "Đồng bộ kho đề ngay" thêm lần nữa để đọc tiếp.');
    return;
  }
  const loi = readTable_(CONFIG.SHEET_KHO).filter(function (r) { return norm_(r.Loi); });
  const sb = sbDayDeNeuCo_(120000);
  SpreadsheetApp.getUi().alert((loi.length
    ? 'Đã đồng bộ. Có ' + loi.length + ' file cần sửa — xem cột "Loi" trong trang KhoDe.'
    : 'Đã đồng bộ, tất cả file đều đọc tốt!') + sb);
  SpreadsheetApp.getActive().getSheetByName(CONFIG.SHEET_KHO).activate();
}

function moKhoDe() { hopThoaiFolder_(getKhoFolder_(), 'Kho đề'); }
function moFolder() { hopThoaiFolder_(getRootFolder_(), 'Bài nộp'); }

function hopThoaiFolder_(f, tieuDe) {
  const html = HtmlService.createHtmlOutput('<p style="font-family:sans-serif;font-size:14px"><a href="' + f.getUrl() +
    '" target="_blank">Mở folder ' + f.getName() + '</a></p>').setWidth(420).setHeight(90);
  SpreadsheetApp.getUi().showModalDialog(html, tieuDe);
}

