/* ============================ ĐIỂM THI TRONG KHÓA (Mid term / Final test) ============================ */
HEADERS.DiemThi = ['MaHS', 'Khoa', 'KyThi', 'Ngay', 'L', 'R', 'W', 'S', 'Overall', 'CapNhat'];
function docDiemThi_(maHS) {
  const sh = SpreadsheetApp.getActive().getSheetByName('DiemThi');
  if (!sh || sh.getLastRow() < 2) return [];
  const ma = norm_(maHS).toUpperCase();
  return readTable_('DiemThi').filter(function (r) { return norm_(r.MaHS).toUpperCase() === ma; }).map(function (r) {
    const so = function (v) { const x = soDiem_(v); return x == null ? null : x; };
    return { khoa: norm_(r.Khoa), ky: norm_(r.KyThi), ngay: r.Ngay instanceof Date ? r.Ngay.getTime() : thoiGian_(r.Ngay) || null,
      L: so(r.L), R: so(r.R), W: so(r.W), S: so(r.S), overall: so(r.Overall) };
  });
}
/** ds: [{khoa, ky, ngay (ms), L, R, W, S}] — ghi đè theo (MaHS, Khoa, KyThi) */
function thayLuuDiemThi(ma, pin, maHS, ds) {
  authThay_(ma, pin);
  if (!Array.isArray(ds) || ds.length > 20) throw new Error('Dữ liệu không hợp lệ.');
  luuDiemThi_(ds.map(function (d) { return Object.assign({}, d, { maHS: maHS }); }));
  return { diemThi: docDiemThi_(maHS) };
}
/** Nhập điểm thi cho cả lớp: danh sách học viên (lọc theo lớp / khóa) kèm điểm kỳ thi đó */
function thayLopThi(ma, pin) {
  authThay_(ma, pin);
  const hs = readTable_(CONFIG.SHEET_HS).filter(function (h) { return norm_(h.MaHS); }).map(function (h) {
    return { maHS: norm_(h.MaHS), hoTen: norm_(h.HoTen), lop: norm_(h.Lop), khoa: dsKhoa_(h.Khoa) };
  });
  let diem = [];
  if (SpreadsheetApp.getActive().getSheetByName('DiemThi')) diem = readTable_('DiemThi').map(function (r) {
    const so = function (v) { return soDiem_(v); };
    return { maHS: norm_(r.MaHS), khoa: norm_(r.Khoa), ky: norm_(r.KyThi), ngay: r.Ngay instanceof Date ? r.Ngay.getTime() : thoiGian_(r.Ngay) || null, L: so(r.L), R: so(r.R), W: so(r.W), S: so(r.S) };
  });
  return { hs: hs, diem: diem };
}
function thayLuuDiemThiLop(ma, pin, ds) {
  authThay_(ma, pin);
  if (!Array.isArray(ds) || ds.length > 300) throw new Error('Dữ liệu không hợp lệ.');
  luuDiemThi_(ds);
  return thayLopThi(ma, pin);
}
/** ds: [{maHS, khoa, ky, ngay, L, R, W, S}] — ghi đè theo (MaHS, Khoa, KyThi); để trống hết thì xoá dòng */
function luuDiemThi_(ds) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const sh = ensureSheet_(ss, 'DiemThi', HEADERS.DiemThi);
    ensureHeaders_(sh, HEADERS.DiemThi);
    const hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    const n = sh.getLastRow() - 1;
    const vals = n > 0 ? sh.getRange(2, 1, n, hdr.length).getValues() : [];
    const c = function (h) { return hdr.indexOf(h); };
    const band = function (v) { const x = soDiem_(v); return x == null || x < 0 || x > 9 ? '' : Math.round(x * 2) / 2; };
    ds.forEach(function (d) {
      const kh = norm_(d.khoa), ky = norm_(d.ky);
      if (!ky) return;
      const row = hdr.map(function () { return ''; });
      const maU = norm_(d.maHS).toUpperCase(); if (!maU) return;
      row[c('MaHS')] = norm_(d.maHS); row[c('Khoa')] = kh; row[c('KyThi')] = ky;
      row[c('Ngay')] = d.ngay ? new Date(Number(d.ngay)) : '';
      ['L', 'R', 'W', 'S'].forEach(function (k) { row[c(k)] = band(d[k]); });
      const du = ['L', 'R', 'W', 'S'].every(function (k) { return row[c(k)] !== ''; });
      row[c('Overall')] = du ? Math.floor((row[c('L')] + row[c('R')] + row[c('W')] + row[c('S')]) / 4 * 2 + 0.5) / 2 : '';
      row[c('CapNhat')] = new Date();
      const i = vals.findIndex(function (v) { return norm_(v[c('MaHS')]).toUpperCase() === maU && norm_(v[c('Khoa')]) === kh && norm_(v[c('KyThi')]) === ky; });
      const trong = ['L', 'R', 'W', 'S'].every(function (k) { return row[c(k)] === ''; }) && !d.ngay;
      if (i > -1) { if (trong) vals[i] = null; else vals[i] = row; }
      else if (!trong) vals.push(row);
    });
    const giu = vals.filter(Boolean);
    if (n > 0) sh.getRange(2, 1, n, hdr.length).clearContent();
    if (giu.length) {
      sh.getRange(2, 1, giu.length, hdr.length).setValues(giu);
      sh.getRange(2, c('Ngay') + 1, giu.length, 1).setNumberFormat('dd/MM/yyyy');
      sh.getRange(2, c('CapNhat') + 1, giu.length, 1).setNumberFormat('dd/MM/yyyy HH:mm');
    }
  } finally { lock.releaseLock(); }
}

