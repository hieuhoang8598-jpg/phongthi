/* ============================ SỔ TỪ VỰNG: MÁY CHỦ ============================ */
const SO_TU = { SHEET: 'SoTu', LOAI: 'Từ vựng', CUI_TRA: 5, CUI_ON: 5 };
HEADERS.SoTu = ['MaHS', 'Id', 'Tu', 'NguCanh', 'NghiaDoan', 'NghiaTra', 'DanhGia', 'MaDe', 'Hop', 'Han', 'Them', 'CapNhat'];

function sheetSoTu_() {
  const sh = ensureSheet_(SpreadsheetApp.getActive(), SO_TU.SHEET, HEADERS.SoTu);
  ensureHeaders_(sh, HEADERS.SoTu);
  return sh;
}
function soTuRa_(hdr, v) {
  const g = function (h) { return v[hdr.indexOf(h)]; };
  const so = function (x) { return x instanceof Date ? x.getTime() : Number(x) || 0; };
  return { id: norm_(g('Id')), tu: norm_(g('Tu')), cau: norm_(g('NguCanh')), doan: norm_(g('NghiaDoan')), nghia: norm_(g('NghiaTra')),
    dg: norm_(g('DanhGia')), maDe: norm_(g('MaDe')), hop: Number(g('Hop')) || 1, han: so(g('Han')), them: so(g('Them')) };
}
/** Sổ từ của 1 học viên + các phần thưởng đã nhận (để web không gọi thưởng lại) */
function getSoTu(maHS, pin) {
  const hs = auth_(maHS, pin);
  const sh = sheetSoTu_(), ma = hs.maHS.toUpperCase();
  const ds = [];
  if (sh.getLastRow() > 1) {
    const vals = sh.getDataRange().getValues(), hdr = vals.shift().map(String), cMa = hdr.indexOf('MaHS');
    vals.forEach(function (v) { if (norm_(v[cMa]).toUpperCase() === ma) ds.push(soTuRa_(hdr, v)); });
  }
  const thuong = docNopLua_().filter(function (r) { return r.ma === ma && r.loai === SO_TU.LOAI; }).map(function (r) { return r.maDe; });
  return { ds: ds, thuong: thuong };
}
function dongSoTu_(sh, hdr, id) {
  if (sh.getLastRow() < 2) return 0;
  const c = hdr.indexOf('Id') + 1;
  const f = sh.getRange(2, c, sh.getLastRow() - 1, 1).createTextFinder(String(id)).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}
/** Lưu (thêm hoặc sửa) một hoặc nhiều từ */
function luuSoTu(maHS, pin, ds) {
  const hs = auth_(maHS, pin);
  ds = [].concat(ds || []).filter(function (w) { return w && w.id && norm_(w.tu); });
  if (ds.length > 60) throw new Error('Lưu quá nhiều từ một lúc.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheetSoTu_(), hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    const cMa = hdr.indexOf('MaHS');
    ds.forEach(function (w) {
      const o = { MaHS: hs.maHS, Id: String(w.id).slice(0, 40), Tu: String(w.tu).slice(0, 80), NguCanh: String(w.cau || '').slice(0, 600), NghiaDoan: String(w.doan || '').slice(0, 300),
        NghiaTra: String(w.nghia || '').slice(0, 300), DanhGia: String(w.dg || '').slice(0, 10), MaDe: String(w.maDe || '').slice(0, 80),
        Hop: Math.max(1, Math.min(5, Number(w.hop) || 1)), Han: Number(w.han) || Date.now(), Them: Number(w.them) || Date.now(), CapNhat: new Date() };
      const row = hdr.map(function (h) { return o[h] === undefined ? '' : o[h]; });
      const dong = dongSoTu_(sh, hdr, o.Id);
      if (dong) {
        if (norm_(sh.getRange(dong, cMa + 1).getValue()).toUpperCase() !== hs.maHS.toUpperCase()) return; // không sửa từ của bạn khác
        sh.getRange(dong, 1, 1, row.length).setValues([row]);
      } else sh.appendRow(row);
    });
  } finally { lock.releaseLock(); }
  return { ok: true, t: Date.now() };
}
function xoaSoTu(maHS, pin, id) {
  const hs = auth_(maHS, pin);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheetSoTu_(), hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    const dong = dongSoTu_(sh, hdr, id);
    if (dong && norm_(sh.getRange(dong, hdr.indexOf('MaHS') + 1).getValue()).toUpperCase() === hs.maHS.toUpperCase()) sh.deleteRow(dong);
  } finally { lock.releaseLock(); }
  return { ok: true };
}
/** Nhận củi sổ từ. kieu 'tra': tra đủ nghĩa các từ ghi trong 1 bài (1 lần / bài). kieu 'on': ôn xong 1 lượt (1 lần / ngày). */
function thuongSoTu(maHS, pin, kieu, maDe) {
  const hs = auth_(maHS, pin), ma = hs.maHS.toUpperCase();
  let khoa;
  if (kieu === 'tra') {
    maDe = norm_(maDe); if (!maDe) throw new Error('Thiếu mã bài.');
    const ds = getSoTu(maHS, pin).ds.filter(function (w) { return w.maDe === maDe; });
    if (!ds.length || ds.some(function (w) { return !w.nghia || !w.dg; })) return { ok: false, lyDo: 'Em cần tra nghĩa và tự chấm đủ các từ của bài này.' };
    khoa = 'TU:TRA:' + maDe;
  } else if (kieu === 'on') {
    khoa = 'TU:ON:' + fmt_(new Date(), 'yyyy-MM-dd');
  } else throw new Error('Yêu cầu không hợp lệ.');
  if (docNopLua_().some(function (r) { return r.ma === ma && r.maDe === khoa; })) return { ok: false, lyDo: 'Em đã nhận củi phần này rồi.' };
  ghiBaiNop_({ ThoiGianNop: new Date(), MaHS: hs.maHS, HoTen: hs.hoTen, Lop: hs.lop, Khoa: hs.khoa[0] || '', MaDe: khoa, Loai: SO_TU.LOAI,
    Phan: kieu === 'tra' ? 'Tra nghĩa' : 'Ôn tập', SoTu_ThoiLuong: kieu === 'tra' ? 'Tra đủ nghĩa' : 'Ôn xong 1 lượt', TrangThai: 'Đã chấm', MaBai: Utilities.getUuid().slice(0, 8) });
  return { ok: true, khoa: khoa };
}