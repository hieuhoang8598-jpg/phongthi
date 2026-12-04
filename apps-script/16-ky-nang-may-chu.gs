/* ============================ BÀI KỸ NĂNG: MÁY CHỦ ============================ */
const KN_LOAI = 'Kỹ năng';
HEADERS.BanNhapKN = ['MaHS', 'MaDe', 'CapNhat', 'Data'];

function tomTatKN_(de) {
  return { ban: NL_BAN_DOC, loai: KN_LOAI, ten: de.ten, soCau: de.soCau, kyNang: kyNangKN_(de.ten),
    phan: knExDs(de).map(function (x) { return [x.nhan, x.ds.length]; }).concat([['Pillar 1', de.p1.ds.length], ['Pillar 2A', de.a2.ds.length], ['Pillar 2B', de.b2.ds.length], ['Pillar 3', knTongP3(de)]])
      .filter(function (x) { return x[1]; }).map(function (x) { return { ten: x[0], soCau: x[1] }; }),
    baiDoc: de.p3.bai.map(function (b) { return b.ten; }) };
}
/** Bài kỹ năng thuộc kỹ năng nào (để xếp vào Nghe / Nói / Đọc / Viết trên web) */
function kyNangKN_(s) {
  s = String(s || '');
  if (/dam\s*nghe|nghe|listen/i.test(s)) return 'Listening';
  if (/dam\s*noi|speak/i.test(s)) return 'Speaking';
  if (/dam\s*viet|writ/i.test(s)) return 'Writing';
  return 'Reading';
}
function timDeKN_(ma, hs) {
  const r = dongKho_(function (x) { return norm_(x.Loai) === KN_LOAI && khopMa_(x, ma); }, hs, ma);
  if (!r) throw new Error('Không tìm thấy bài ' + ma + '.');
  if (hs && !laTrue_(r.Mo)) throw new Error('Bài ' + ma + ' đã đóng.');
  if (hs && hs.khoa.indexOf(r.Khoa) === -1) throw new Error('Bài này không thuộc khóa của em.');
  if (!norm_(r.Cache)) throw new Error('Bài ' + ma + ' đang lỗi, em báo thầy nhé.');
  const de = docCacheNL_(norm_(r.Cache));
  de.khoa = r.Khoa; de.maKho = norm_(r.MaDe); de.tenKho = norm_(r.Ten); de.maCu = dsMaCu_(r.MaCu);
  return de;
}
function sheetNhapKN_() {
  const sh = ensureSheet_(SpreadsheetApp.getActive(), 'BanNhapKN', HEADERS.BanNhapKN);
  ensureHeaders_(sh, HEADERS.BanNhapKN);
  return sh;
}
function docNhapKN_(maHS, ma) {
  const sh = SpreadsheetApp.getActive().getSheetByName('BanNhapKN');
  if (!sh || sh.getLastRow() < 2) return null;
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues();
  for (let i = 0; i < v.length; i++) {
    if (norm_(v[i][0]).toUpperCase() === maHS.toUpperCase() && norm_(v[i][1]) === norm_(ma)) {
      try { return { st: JSON.parse(v[i][3]), t: v[i][2] instanceof Date ? v[i][2].getTime() : null, dong: i + 2 }; } catch (e) { return null; }
    }
  }
  return null;
}
/** Học viên mở bài: đề + bản nháp đang làm dở + lần nộp gần nhất */
function getKN(maHS, pin, ma) {
  const hs = auth_(maHS, pin);
  const de = timDeKN_(ma, hs);
  const cacMa = [de.maKho].concat(de.maCu || []);
  let nhap = null; cacMa.some(function (m) { nhap = docNhapKN_(hs.maHS, m); return nhap; });
  const nop = docBaiNop_().rows.filter(function (r) { return norm_(r.MaHS).toUpperCase() === hs.maHS.toUpperCase() && cacMa.indexOf(norm_(r.MaDe)) > -1 && norm_(r.Loai) === KN_LOAI; });
  const cuoi = nop.length ? nop[nop.length - 1] : null;
  return { de: deKN_(de), nhap: nhap ? nhap.st : null, nhapLuc: nhap ? nhap.t : null,
    daNop: cuoi ? { maBai: norm_(cuoi.MaBai), t: thoiGian_(cuoi.ThoiGianNop), kq: norm_(cuoi.SoTu_ThoiLuong), diem: norm_(cuoi.Diem) } : null, soLanNop: nop.length };
}
function deKN_(de) {
  return { ma: de.maKho, ten: de.tenKho || de.ten, khoa: de.khoa, gioiThieu: de.gioiThieu, pl: de.pl || null, ex: de.ex || null, p1: de.p1, a2: de.a2, b2: de.b2, p3: { bai: de.p3.bai } };
}
function luuNhapKN(maHS, pin, ma, st) {
  const hs = auth_(maHS, pin);
  const json = JSON.stringify(st || {});
  if (json.length > 48000) throw new Error('Bản nháp quá dài.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheetNhapKN_(), cu = docNhapKN_(hs.maHS, ma);
    const row = [hs.maHS, norm_(ma), new Date(), json];
    if (cu) sh.getRange(cu.dong, 1, 1, 4).setValues([row]); else sh.appendRow(row);
  } finally { lock.releaseLock(); }
  return { ok: true, t: Date.now() };
}
function xoaNhapKN_(maHS, ma) {
  const cu = docNhapKN_(maHS, ma);
  if (cu) SpreadsheetApp.getActive().getSheetByName('BanNhapKN').deleteRow(cu.dong);
}
function submitKN(maHS, pin, ma, st, giayLam) {
  const hs = auth_(maHS, pin);
  const de = timDeKN_(ma, hs);
  const d = knDiem(de, st || {}, true);
  if (!d.hoanThanh) throw new Error('Em cần làm đủ các phần mới nộp được.');
  const now = new Date(), maBai = Utilities.getUuid().slice(0, 8);
  ghiBaiNop_({
    ThoiGianNop: now, MaHS: hs.maHS, HoTen: hs.hoTen, Lop: hs.lop, Khoa: de.khoa, MaDe: de.maKho,
    Loai: KN_LOAI, Phan: 'Bài kỹ năng', SoTu_ThoiLuong: d.dat + '/' + d.toiDa + ' điểm', ThoiGianLam: phutGiay_(giayLam),
    TrangThai: 'Đã chấm', Diem: Math.round(d.pct * 100) + '%', MaBai: maBai,
    DangCau: JSON.stringify(Object.assign((function (o) { knExDs(de).forEach(function (x) { o[x.nhan] = [d.ex[x.k].dat, x.ds.length]; }); return o; })({}), { 'Pillar 1': [d.p1, de.p1.ds.length * 2], 'Pillar 2A': [d.a2, de.a2.ds.length * 2], 'Pillar 3': [d.p3, d.tong3] })),
    TraLoi: JSON.stringify(st || {}).slice(0, 49000),
  });
  try { [de.maKho].concat(de.maCu || []).forEach(function (m) { xoaNhapKN_(hs.maHS, m); }); } catch (e) { console.error(e); }
  return { maBai: maBai, diem: d };
}
function xemKNNoiBo_(r) {
  const de = timDeKN_(norm_(r.MaDe), null);
  let st = {}; try { st = JSON.parse(norm_(r.TraLoi) || '{}'); } catch (e) { }
  return { de: deKN_(de), st: st, diem: knDiem(de, st, true), t: thoiGian_(r.ThoiGianNop), hoTen: norm_(r.HoTen), thoiGianLam: norm_(r.ThoiGianLam) };
}
function xemKN(maHS, pin, maBai) { const hs = auth_(maHS, pin); return xemKNNoiBo_(timBai_(maBai, hs.maHS)); }
function thayXemKN(ma, pin, maBai) { authThay_(ma, pin); return xemKNNoiBo_(timBai_(maBai)); }

/** Củi bài kỹ năng: hoàn thành + thưởng theo % đúng. diem = % đúng (để so khi làm lại) */
function cuiKN_(r) {
  const m = String(r.kq).match(/([\d.,]+)\s*\/\s*([\d.,]+)\s*điểm/);
  if (!m) return { cui: 0, diem: null, lyDo: '' };
  const tl = soDiem_(m[1]) / (soDiem_(m[2]) || 1);
  const muc = KN_CFG.CUI_DUNG.filter(function (x) { return tl >= x[0] - 1e-9; })[0];
  return { cui: KN_CFG.CUI_HOAN_THANH + (muc ? muc[1] : 0), diem: tl, lyDo: '' };
}
/** "ThapLua_DamDoc_LocatingInfo_Homework" → "Dám đọc · Locating information" (khi tên file không có mã đề riêng) */
const KN_TU_DIEN = { thaplua: '', nhomlua: '', bungchay: '', damdoc: 'Dám đọc', damnghe: 'Dám nghe', damnoi: 'Dám nói', damviet: 'Dám viết',
  locatinginfo: 'Locating information', keywording: 'Keywording', homework: '', btvn: '', lessonplan: '', handout: '' };
function tenDepKN_(s) {
  const ds = String(s).split(/[_\-]+/).filter(Boolean).map(function (x) {
    const k = x.toLowerCase();
    if (k in KN_TU_DIEN) return KN_TU_DIEN[k];
    return x.replace(/([a-zà-ỹ])([A-Z])/g, '$1 $2');
  }).filter(Boolean);
  return ds.join(' · ') || s;
}

