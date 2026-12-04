/* ============================ VĂN BẢN TRÊN WEB ============================
 * Trang "VanBan": mỗi dòng là 1 chỗ chữ trên web. Thầy gõ vào cột NoiDung để thay chữ gốc,
 * để trống = dùng chữ gốc. Web cập nhật sau tối đa 1 phút.
 * Ký hiệu: *chữ* = chữ cam nghiêng (khẩu hiệu), **chữ** = in đậm, {ten} / {ketQua} = giữ nguyên.
 */
CONFIG.SHEET_VB = 'VanBan';
HEADERS.VanBan = ['Ma', 'ViTri', 'NoiDungGoc', 'NoiDung'];

function vanBan() {
  const cache = CacheService.getScriptCache();
  const c = cache.get('vanban');
  if (c) return JSON.parse(c);
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(CONFIG.SHEET_VB);
  const out = { nd: {}, co: [], choThem: true };
  if (sh && sh.getLastRow() > 1) {
    const vals = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues();
    vals.forEach(function (r) {
      const k = norm_(r[0]); if (!k) return;
      out.co.push(k);
      if (norm_(r[3])) out.nd[k] = String(r[3]).replace(/\r/g, '');
    });
    out.choThem = vals.length < 400;
  }
  cache.put('vanban', JSON.stringify(out), 60);
  return out;
}

/** Web gửi các chỗ chữ còn thiếu để tự thêm vào trang VanBan (không bao giờ ghi đè cột NoiDung của thầy). */
function moVanBan() {
  const ss = SpreadsheetApp.getActive();
  const sh = ensureSheet_(ss, CONFIG.SHEET_VB, HEADERS.VanBan);
  ensureHeaders_(sh, HEADERS.VanBan);
  if (sh.isSheetHidden()) sh.showSheet();
  CacheService.getScriptCache().remove('vanban');
  ss.setActiveSheet(sh);
  if (sh.getLastRow() < 2) SpreadsheetApp.getUi().alert('Trang VanBan đang trống. Thầy mở trang web (chỉ cần trang đăng nhập) rồi tải lại Sheet sau khoảng 1 phút — web sẽ tự điền danh sách các chỗ chữ vào đây.');
}
function vanBanThem(ds) {
  if (!Array.isArray(ds) || ds.length > 200) throw new Error('Dữ liệu không hợp lệ.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const sh = ensureSheet_(ss, CONFIG.SHEET_VB, HEADERS.VanBan);
    ensureHeaders_(sh, HEADERS.VanBan);
    if (sh.getLastRow() > 400) return { them: 0 };
    const co = {};
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().forEach(function (r) { co[norm_(r[0])] = 1; });
    const moi = ds.filter(function (x) {
      return Array.isArray(x) && /^[a-z]+\.[A-Za-z0-9]{1,30}$/.test(String(x[0])) && !co[x[0]];
    }).map(function (x) { return [String(x[0]), String(x[1] || '').slice(0, 200), String(x[2] || '').slice(0, 600), '']; });
    if (moi.length) {
      sh.getRange(sh.getLastRow() + 1, 1, moi.length, 4).setNumberFormat('@').setValues(moi);
      sh.setColumnWidth(2, 280); sh.setColumnWidth(3, 380); sh.setColumnWidth(4, 380);
      sh.getRange('B:D').setWrap(true);
      sh.getRange(2, 1, sh.getLastRow() - 1, 3).setFontColor('#7A6D62');
    }
    CacheService.getScriptCache().remove('vanban');
    return { them: moi.length };
  } finally { lock.releaseLock(); }
}

/** Trang chấm hỏi mỗi phút: có bài Nói / Viết nào nộp sau mốc tuMs không (đọc nhẹ, không đọc link). */
function thayMoi(ma, pin, tuMs) {
  authThay_(ma, pin);
  const sh = SpreadsheetApp.getActive().getSheetByName(CONFIG.SHEET_BAI);
  if (!sh || sh.getLastRow() < 2) return { moi: [], cho: 0 };
  const vals = sh.getDataRange().getValues();
  const hdr = vals.shift().map(String);
  const c = function (h) { return hdr.indexOf(h); };
  const moc = Number(tuMs) || 0;
  let cho = 0;
  const moi = [];
  vals.forEach(function (r) {
    const loai = norm_(r[c('Loai')]);
    if (!laNoiViet_(loai) || !norm_(r[c('MaHS')])) return;
    if (soDiem_(r[c('Diem')]) == null) cho++;
    const t = thoiGian_(r[c('ThoiGianNop')]);
    if (t > moc) moi.push({ t: t, hoTen: norm_(r[c('HoTen')]), loai: loai, phan: norm_(r[c('Phan')]), maDe: norm_(r[c('MaDe')]) });
  });
  moi.sort(function (a, b) { return b.t - a.t; });
  return { moi: moi.slice(0, 20), soMoi: moi.length, cho: cho };
}


