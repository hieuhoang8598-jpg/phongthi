/* ============================ CHẤM BÀI & TIẾN TRÌNH ============================
 * Thầy đăng nhập trên web bằng mã THAY + mật khẩu riêng (menu Phòng thi → Đặt mật khẩu trang chấm bài).
 * Điểm ghi vào BaiNop: Diem (band tổng), ChiTietDiem (từng tiêu chí), NhanXet, NgayCham.
 * Học viên đăng nhập sẽ thấy thông báo bài mới chấm (DaXem trống) và bảng tiến trình Nói / Viết.
 */
CONFIG.MA_THAY = 'THAY';
CONFIG.NGAY_THONG_BAO_CU = 30; // bài thầy chấm thẳng trên sheet (không qua web): chỉ báo nếu nộp trong 30 ngày gần đây

function tieuChi_(loai, phan) {
  if (loai === 'Speaking') return ['FC', 'LR', 'GRA', 'P'];
  return [/task 1/i.test(phan) ? 'TA' : 'TR', 'CC', 'LR', 'GRA'];
}

/** "T1: TA 6 · CC 6 · LR 6 · GRA 6 = 6 | T2: TR 6.5 · …" → [{nhan, tc:[[k,v]], band}] */
function docChiTiet_(s) {
  s = norm_(s);
  if (!s) return [];
  return s.split('|').map(function (phan) {
    let nhan = '';
    phan = phan.trim().replace(/^(T\d|Task \d)\s*:\s*/i, function (_, n) { nhan = n.replace(/^T(\d)$/i, 'Task $1'); return ''; });
    let band = null;
    phan = phan.replace(/=\s*([\d.,]+)\s*$/, function (_, b) { band = soDiem_(b); return ''; });
    const tc = [];
    phan.split(/[·;]/).forEach(function (x) {
      const m = x.trim().match(/^([A-Za-z]+)\s*[:]?\s*([\d.,]+)$/);
      if (m) tc.push([m[1].toUpperCase(), soDiem_(m[2])]);
    });
    return { nhan: nhan, tc: tc, band: band };
  }).filter(function (x) { return x.tc.length || x.band != null; });
}
function vietChiTiet_(ds) {
  return ds.map(function (p) {
    return (p.nhan ? p.nhan.replace(/^Task\s*/i, 'T') + ': ' : '') +
      p.tc.map(function (t) { return t[0] + ' ' + t[1]; }).join(' · ') + (p.band != null && ds.length > 1 ? ' = ' + p.band : '');
  }).join(' | ');
}

/** Đọc BaiNop kèm link thật của cột LinkBai và tự cấp MaBai cho dòng cũ. */
function docBaiNop_() {
  const ss = SpreadsheetApp.getActive();
  const sh = ensureSheet_(ss, CONFIG.SHEET_BAI, HEADERS.BaiNop);
  ensureHeaders_(sh, HEADERS.BaiNop);
  const n = sh.getLastRow() - 1;
  const hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  if (n < 1) return { sh: sh, hdr: hdr, rows: [] };
  const vals = sh.getRange(2, 1, n, hdr.length).getValues();
  const cLink = hdr.indexOf('LinkBai'), cMa = hdr.indexOf('MaBai');
  const rich = sh.getRange(2, cLink + 1, n, 1).getRichTextValues();
  const forms = sh.getRange(2, cLink + 1, n, 1).getFormulas();
  let thieu = false;
  const rows = vals.map(function (v, i) {
    const o = { _dong: i + 2 };
    hdr.forEach(function (h, k) { o[h] = v[k]; });
    let url = rich[i][0] && rich[i][0].getLinkUrl();
    if (!url && rich[i][0]) { const runs = rich[i][0].getRuns(); for (let r = 0; r < runs.length && !url; r++) url = runs[r].getLinkUrl(); }
    if (!url && forms[i][0]) { const m = forms[i][0].match(/"(https?:[^"]+)"/); if (m) url = m[1]; }
    o._link = url || '';
    if (!norm_(o.MaBai) && norm_(o.MaHS)) { o.MaBai = Utilities.getUuid().slice(0, 8); v[cMa] = o.MaBai; thieu = true; }
    return o;
  });
  if (thieu) sh.getRange(2, cMa + 1, n, 1).setNumberFormat('@').setValues(vals.map(function (v) { return [v[cMa]]; }));
  return { sh: sh, hdr: hdr, rows: rows };
}

function laNoiViet_(loai) { return loai === 'Writing' || loai === 'Speaking'; }

function chuDeMap_() {
  const m = {};
  try { readTable_(CONFIG.SHEET_DE).forEach(function (d) { if (norm_(d.MaDe)) m[norm_(d.MaDe)] = norm_(d.ChuDe); }); } catch (e) { }
  return m;
}

function baiRa_(r, chuDe) {
  const t = thoiGian_(r.ThoiGianNop);
  const o = {
    maBai: norm_(r.MaBai), t: t, maHS: norm_(r.MaHS), hoTen: norm_(r.HoTen), lop: norm_(r.Lop), khoa: norm_(r.Khoa),
    maDe: norm_(r.MaDe), chuDe: chuDe[norm_(r.MaDe)] || '', loai: norm_(r.Loai), phan: norm_(r.Phan), ketQua: norm_(r.SoTu_ThoiLuong),
    band: soDiem_(r.Diem), diem: norm_(r.Diem), chiTiet: docChiTiet_(r.ChiTietDiem), nhanXet: norm_(r.NhanXet),
    trangThai: norm_(r.TrangThai), ngayCham: r.NgayCham ? thoiGian_(r.NgayCham) : null, daXem: !!norm_(r.DaXem),
  };
  if (laNL_(o.loai)) {
    try { o.dangCau = JSON.parse(norm_(r.DangCau) || '{}'); } catch (e) { o.dangCau = {}; }
    if (!/^full/i.test(o.phan)) o.band = null;
    const m = o.ketQua.match(/(\d+)\s*\/\s*(\d+)/); o.dung = m ? +m[1] : 0; o.tong = m ? +m[2] : 0;
  }
  if (o.loai === KN_LOAI) {
    try { o.dangCau = JSON.parse(norm_(r.DangCau) || '{}'); } catch (e) { o.dangCau = {}; }
    o.band = null;
    const m = o.ketQua.match(/([\d.,]+)\s*\/\s*([\d.,]+)/); o.dung = m ? soDiem_(m[1]) : 0; o.tong = m ? soDiem_(m[2]) : 0;
  }
  return o;
}

/** Bài Nói / Viết của 1 học sinh, cũ → mới. */
function tienTrinh_(maHS, data) {
  data = data || docBaiNop_();
  const ma = norm_(maHS).toUpperCase(), cd = chuDeMap_();
  return data.rows.filter(function (r) { return norm_(r.MaHS).toUpperCase() === ma && (laNoiViet_(norm_(r.Loai)) || laNL_(norm_(r.Loai)) || norm_(r.Loai) === KN_LOAI); })
    .map(function (r) { return baiRa_(r, cd); })
    .sort(function (a, b) { return a.t - b.t; });
}

function thongBao_(ds) {
  const moc = Date.now() - CONFIG.NGAY_THONG_BAO_CU * 864e5;
  return ds.filter(function (b) { return laNoiViet_(b.loai) && b.band != null && !b.daXem && (b.ngayCham || b.t >= moc); }).reverse();
}

/** Học viên bấm "Đã xem" thông báo điểm. */
function daXem(maHS, pin, dsMa) {
  const hs = auth_(maHS, pin);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const d = docBaiNop_(), c = d.hdr.indexOf('DaXem') + 1, now = fmt_(new Date(), 'dd/MM/yyyy HH:mm');
    d.rows.forEach(function (r) {
      if (norm_(r.MaHS).toUpperCase() === hs.maHS.toUpperCase() && (dsMa || []).indexOf(norm_(r.MaBai)) > -1) d.sh.getRange(r._dong, c).setNumberFormat('@').setValue(now);
    });
  } finally { lock.releaseLock(); }
  return { ok: true };
}

/* ---------- phía thầy ---------- */
function laThay_(ma) { return norm_(ma).toUpperCase() === CONFIG.MA_THAY; }
function authThay_(ma, pin) {
  if (!laThay_(ma)) throw new Error('Chỉ thầy mới dùng được chức năng này.');
  const mk = PropertiesService.getScriptProperties().getProperty('MAT_KHAU_THAY');
  if (!mk) throw new Error('Thầy chưa đặt mật khẩu trang chấm bài (Sheet → menu 🔥 Phòng thi → Đặt mật khẩu trang chấm bài).');
  if (norm_(pin) !== mk) throw new Error('Sai mã PIN.');
}
function loginThay_(ma, pin) {
  authThay_(ma, pin);
  return { thay: true, bai: dsBaiThay_() };
}
function dsBaiThay_() {
  const d = docBaiNop_(), cd = chuDeMap_();
  return d.rows.filter(function (r) { return laNoiViet_(norm_(r.Loai)) && norm_(r.MaHS); })
    .map(function (r) { const b = baiRa_(r, cd); b.coLink = !!r._link; return b; })
    .sort(function (a, b) { return b.t - a.t; });
}
function thayDs(ma, pin) { authThay_(ma, pin); return { bai: dsBaiThay_() }; }

/** Nội dung bài làm để thầy chấm ngay trên web. */
function thayBaiLam(ma, pin, maBai) {
  authThay_(ma, pin);
  const r = timBai_(maBai);
  return docBaiLam_(r);
}
function timBai_(maBai, maHS) {
  const r = docBaiNop_().rows.find(function (x) {
    return norm_(x.MaBai) === norm_(maBai) && (!maHS || norm_(x.MaHS).toUpperCase() === norm_(maHS).toUpperCase());
  });
  if (!r) throw new Error('Không tìm thấy bài này (có thể đã bị xoá khỏi BaiNop).');
  return r;
}

/** Đọc bài làm: đoạn văn kèm định dạng thầy chữa (gạch, màu, tô nền), file ghi âm, bình luận trong Docs. */
function docBaiLam_(r) {
  const out = { maBai: norm_(r.MaBai), link: r._link, doan: [], ghiAm: [], binhLuan: [] };
  const id = idDrive_(r._link);
  if (!id) return out;
  let file;
  try { file = DriveApp.getFileById(id); } catch (e) { out.loi = 'Không mở được file bài làm.'; return out; }
  if (file.getMimeType() !== MimeType.GOOGLE_DOCS) { out.ghiAm.push({ ten: 'Bài nói', id: id }); return out; }
  const body = DocumentApp.openById(id).getBody();
  const n = Math.min(body.getNumChildren(), 800);
  for (let i = 0; i < n; i++) {
    const c = body.getChild(i), ty = c.getType();
    if (ty !== DocumentApp.ElementType.PARAGRAPH && ty !== DocumentApp.ElementType.LIST_ITEM) continue;
    const p = ty === DocumentApp.ElementType.PARAGRAPH ? c.asParagraph() : c.asListItem();
    const h = String(p.getHeading()).replace('HEADING', '');
    const runs = runs_(p);
    const doan = { h: /^\d$/.test(h) ? Number(h) : 0, nghieng: !!p.getAttributes()[DocumentApp.Attribute.ITALIC], runs: runs, ds: ty === DocumentApp.ElementType.LIST_ITEM };
    const gl = runs.map(function (x) { return idDrive_(x.l); }).filter(Boolean)[0];
    if (gl) { doan.ghiAm = gl; out.ghiAm.push({ ten: p.getText(), id: gl }); }
    out.doan.push(doan);
  }
  out.binhLuan = binhLuan_(id);
  return out;
}
function runs_(p) {
  const t = p.editAsText(), s = t.getText();
  if (!s) return [];
  const idx = t.getTextAttributeIndices(), out = [];
  for (let k = 0; k < idx.length; k++) {
    const a = idx[k], b = k + 1 < idx.length ? idx[k + 1] : s.length;
    if (b <= a) continue;
    const r = { t: s.slice(a, b), s: !!t.isStrikethrough(a), b: !!t.isBold(a), u: !!t.isUnderline(a),
      c: mau_(t.getForegroundColor(a)), hl: mau_(t.getBackgroundColor(a)), l: t.getLinkUrl(a) || '' };
    const tr = out[out.length - 1];
    if (tr && tr.s === r.s && tr.b === r.b && tr.u === r.u && tr.c === r.c && tr.hl === r.hl && tr.l === r.l) tr.t += r.t; else out.push(r);
  }
  return out;
}
function mau_(c) { c = String(c || '').toLowerCase(); return /^#(000000|111111|141414|222222|ffffff)?$/.test(c) ? '' : c; }
/** Bình luận thầy để lại trong Google Docs (cần dịch vụ Drive API đã bật). */
function binhLuan_(id) {
  try {
    let ds = [];
    try {
      const r3 = Drive.Comments.list(id, { fields: 'comments(content,quotedFileContent,author(displayName),resolved,deleted,replies(content,deleted))', pageSize: 100 });
      ds = (r3.comments || []).map(function (c) { return { nd: c.content, trich: c.quotedFileContent && c.quotedFileContent.value, xoa: c.deleted, tl: (c.replies || []).filter(function (x) { return !x.deleted; }).map(function (x) { return x.content; }) }; });
    } catch (e3) {
      const r2 = Drive.Comments.list(id, { maxResults: 100 });
      ds = (r2.items || []).map(function (c) { return { nd: c.content, trich: c.context && c.context.value, xoa: c.deleted, tl: (c.replies || []).filter(function (x) { return !x.deleted; }).map(function (x) { return x.content; }) }; });
    }
    return ds.filter(function (c) { return !c.xoa && norm_(c.nd); }).map(function (c) { return { noiDung: c.nd, trich: c.trich || '', traLoi: c.tl }; });
  } catch (e) { console.error(e); return []; }
}

/* ---------- học viên xem lại bài ---------- */
function xemBai(maHS, pin, maBai) {
  const hs = auth_(maHS, pin);
  const r = timBai_(maBai, hs.maHS);
  return docBaiLam_(r);
}
function ngheBai(maHS, pin, maBai, id) {
  const hs = auth_(maHS, pin);
  const r = timBai_(maBai, hs.maHS);
  const ok = docBaiLam_(r).ghiAm.some(function (g) { return g.id === String(id); });
  if (!ok) throw new Error('File ghi âm này không thuộc bài của em.');
  return guiGhiAm_(id);
}
function guiGhiAm_(id) {
  const f = DriveApp.getFileById(String(id));
  if (f.getSize() > 35 * 1024 * 1024) throw new Error('File ghi âm quá lớn để nghe trên web.');
  const b = f.getBlob();
  return { ten: f.getName(), mime: b.getContentType() || 'audio/webm', b64: Utilities.base64Encode(b.getBytes()) };
}
function idDrive_(url) {
  const m = String(url || '').match(/\/d\/([\w-]{20,})|[?&]id=([\w-]{20,})/);
  return m ? (m[1] || m[2]) : '';
}

/** Lưu điểm: diem = band tổng, chiTiet = [{nhan, tc:[[k,v]], band}], nhanXet. */
function thayCham(ma, pin, maBai, o) {
  authThay_(ma, pin);
  o = o || {};
  const band = soDiem_(o.diem);
  if (band == null || band < 0 || band > 9) throw new Error('Điểm tổng phải từ 0 đến 9.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const d = docBaiNop_();
    const r = d.rows.find(function (x) { return norm_(x.MaBai) === norm_(maBai); });
    if (!r) throw new Error('Không tìm thấy bài này.');
    const ghi = function (h, v) { const c = d.hdr.indexOf(h) + 1; if (c) d.sh.getRange(r._dong, c).setNumberFormat('@').setValue(v); };
    ghi('Diem', String(band));
    ghi('ChiTietDiem', vietChiTiet_(o.chiTiet || []));
    ghi('NhanXet', String(o.nhanXet || '').trim());
    ghi('TrangThai', 'Đã chấm');
    ghi('NgayCham', fmt_(new Date(), 'dd/MM/yyyy HH:mm'));
    ghi('DaXem', '');
  } finally { lock.releaseLock(); }
  return { bai: dsBaiThay_() };
}

function thayTienTrinh(ma, pin, maHS) {
  authThay_(ma, pin);
  const d = docBaiNop_();
  const hs = readTable_(CONFIG.SHEET_HS).find(function (x) { return norm_(x.MaHS).toUpperCase() === norm_(maHS).toUpperCase(); });
  let lua = null;
  try { if (hs) lua = lua_({ maHS: norm_(hs.MaHS), lop: norm_(hs.Lop) }); } catch (e) { console.error(e); }
  return { diemThi: docDiemThi_(maHS), dsKhoa: hs ? dsKhoa_(hs.Khoa) : [], hoTen: hs ? norm_(hs.HoTen) : maHS, maHS: maHS, lop: hs ? norm_(hs.Lop) : '', khoa: hs ? dsKhoa_(hs.Khoa).join(', ') : '', tienTrinh: tienTrinh_(maHS, d), lua: lua };
}

function datMatKhauThay() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Mật khẩu trang chấm bài', 'Trên web, thầy đăng nhập bằng mã học sinh "' + CONFIG.MA_THAY + '" và mật khẩu này.\nNhập mật khẩu mới (ít nhất 6 ký tự):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const mk = r.getResponseText().trim();
  if (mk.length < 6) { ui.alert('Mật khẩu cần ít nhất 6 ký tự.'); return; }
  PropertiesService.getScriptProperties().setProperty('MAT_KHAU_THAY', mk);
  ui.alert('Đã lưu. Thầy vào web, gõ mã ' + CONFIG.MA_THAY + ' và mật khẩu vừa đặt để mở trang chấm bài.');
}

/** Sau khi nộp: web gọi riêng để lấy củi + tiến trình mới (lượt nộp bài được trả về nhanh hơn). */
function capNhat(maHS, pin) {
  const hs = auth_(maHS, pin);
  return { lua: lua_(hs), tienTrinh: tienTrinh_(hs.maHS) };
}

/** Lượt nộp bị lỗi đường truyền: kiểm tra xem bài đã vào BaiNop chưa (tránh học sinh nộp trùng). */
function kiemTraNop(maHS, pin, maDe, tuMs) {
  const hs = auth_(maHS, pin);
  const sh = SpreadsheetApp.getActive().getSheetByName(CONFIG.SHEET_BAI);
  if (!sh || sh.getLastRow() < 2) return { daNop: false };
  const n = Math.min(60, sh.getLastRow() - 1);
  const hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const vals = sh.getRange(sh.getLastRow() - n + 1, 1, n, hdr.length).getValues();
  const c = function (h) { return hdr.indexOf(h); };
  const moc = (Number(tuMs) || 0) - 10 * 60 * 1000; // lệch giờ máy học sinh tối đa 10 phút
  for (let i = vals.length - 1; i >= 0; i--) {
    const r = vals[i];
    if (norm_(r[c('MaHS')]).toUpperCase() === hs.maHS.toUpperCase() && norm_(r[c('MaDe')]) === norm_(maDe) && thoiGian_(r[c('ThoiGianNop')]) >= moc) {
      return { daNop: true, ketQua: norm_(r[c('SoTu_ThoiLuong')]) || 'Đã nộp', diem: norm_(r[c('Diem')]) };
    }
  }
  return { daNop: false };
}

/** Gửi file ghi âm về trang chấm để nghe ngay trên web (khung Drive nhúng bị trình duyệt chặn cookie). */
function thayGhiAm(ma, pin, id) {
  authThay_(ma, pin);
  return guiGhiAm_(id);
}

