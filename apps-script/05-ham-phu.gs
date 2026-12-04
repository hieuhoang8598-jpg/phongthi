/* ============================ HÀM PHỤ ============================ */

function auth_(maHS, pin) {
  const ma = norm_(maHS).toUpperCase();
  if (!ma) throw new Error('Chưa nhập mã học sinh.');
  const row = readTable_(CONFIG.SHEET_HS).find(function (r) { return norm_(r.MaHS).toUpperCase() === ma; });
  if (!row) throw new Error('Không tìm thấy mã học sinh này.');
  const dsPin = norm_(row.PIN).split(',').map(function (p) { return p.trim(); });
  if (dsPin.indexOf(norm_(pin)) === -1) throw new Error('Sai mã PIN.');
  let khoa = dsKhoa_(row.Khoa);
  if (!khoa.length) khoa = CONFIG.KHOA.slice();
  return { maHS: norm_(row.MaHS), hoTen: norm_(row.HoTen), lop: norm_(row.Lop), khoa: khoa };
}

function dsKhoa_(s) {
  const out = [];
  norm_(s).split(',').forEach(function (x) {
    const k = khoa_(x);
    const c = CONFIG.KHOA.find(function (t) { return khoa_(t) === k; });
    if (c && out.indexOf(c) === -1) out.push(c);
  });
  return out;
}

function khoaCuaDe_(khoaDe, hs) {
  const ds = dsKhoa_(khoaDe).filter(function (k) { return hs.khoa.indexOf(k) > -1; });
  return ds[0] || hs.khoa[0];
}

function listDe_(hs) {
  const lopHS = norm_(hs.lop).toLowerCase();
  const out = [];
  readTable_(CONFIG.SHEET_DE)
    .filter(function (d) { return norm_(d.MaDe) && laTrue_(d.Mo); })
    .forEach(function (d) {
      const l = norm_(d.Lop);
      if (l && l.split(',').map(function (s) { return s.trim().toLowerCase(); }).indexOf(lopHS) === -1) return;
      const khoa = dsKhoa_(d.Khoa);
      if (khoa.length && !khoa.some(function (k) { return hs.khoa.indexOf(k) > -1; })) return;
      const full = laFull_(d.Phan);
      const loai = norm_(d.Loai);
      out.push({
        maDe: norm_(d.MaDe), khoa: khoa, loai: loai, phan: full ? 'Full' : norm_(d.Phan),
        ten: loai + (full ? ' Full test' : ' ' + norm_(d.Phan)), nhom: norm_(d.Nhom),
        thoiGian: Number(d.ThoiGian) || (full && loai === 'Writing' ? 60 : 0),
        noiDung: norm_(d.NoiDung), phanDe: full ? tachPhan_(d.NoiDung) : null, hinhAnh: anhHienThi_(norm_(d.HinhAnh)),
        chuDe: norm_(d.ChuDe),
      });
    });
  const sh = SpreadsheetApp.getActive().getSheetByName(CONFIG.SHEET_KHO);
  let bangKN = null;
  const daCoMa = {};
  if (sh) {
    readTable_(CONFIG.SHEET_KHO)
      .filter(function (r) {
        if (!(laTrue_(r.Mo) && Number(r.SoCau) > 0 && hs.khoa.indexOf(r.Khoa) > -1)) return false;
        if (String(r.Loi).indexOf('Trùng mã đề') === -1) return true;
        // trùng mã (VD cùng 1 đề để cả ở Bài về nhà và Practice): chỉ hiện bản đầu tiên, bản đó cũng là bản web dùng để chấm
        const k = norm_(r.MaDe) + '|' + r.Khoa; if (daCoMa[k]) return false; daCoMa[k] = 1; return true;
      })
      .forEach(function (r) {
        if (norm_(r.Loai) === KN_LOAI) {
          let tt = null; try { tt = JSON.parse(r.Data); } catch (e) { return; }
          out.push({ maDe: norm_(r.MaDe), khoa: [r.Khoa], loai: KN_LOAI, phan: '', ten: norm_(r.Ten), nhom: r.Nhom,
            thoiGian: 0, soCau: Number(r.SoCau), noiDung: (tt.baiDoc || []).length + ' bài đọc', kn: tt, kyNang: tt.kyNang || kyNangKN_(norm_(r.MaDe) + ' ' + norm_(r.Ten) + ' ' + (tt.ten || '')) });
          return;
        }
        if (laNL_(norm_(r.Loai))) {
          let tt = null;
          try { tt = ganKyNang_(JSON.parse(r.Data), bangKN || (bangKN = bangKyNang_()), r.Khoa); } catch (e) { return; }
          out.push({ maDe: norm_(r.MaDe), khoa: [r.Khoa], loai: norm_(r.Loai), phan: 'Full', ten: norm_(r.Ten), nhom: r.Nhom,
            thoiGian: 0, soCau: Number(r.SoCau), noiDung: Number(r.SoCau) + ' câu', rl: tt });
          return;
        }
        out.push({ maDe: norm_(r.MaDe), khoa: [r.Khoa], loai: 'Bài tập', phan: '', ten: norm_(r.Ten), nhom: r.Nhom,
          thoiGian: 0, soCau: Number(r.SoCau), noiDung: Number(r.SoCau) + ' câu' });
      });
  }
  return out;
}

function daNop_(maHS) {
  const sh = SpreadsheetApp.getActive().getSheetByName(CONFIG.SHEET_BAI);
  if (!sh || sh.getLastRow() < 2) return {};
  const vals = sh.getDataRange().getValues();
  const hdr = vals.shift().map(String);
  const iMa = hdr.indexOf('MaHS'), iDe = hdr.indexOf('MaDe'), iKq = hdr.indexOf('SoTu_ThoiLuong');
  const ma = maHS.toUpperCase(), out = {};
  let doi = {}; try { doi = bangMaCu_(); } catch (e) { }
  vals.forEach(function (r) { if (norm_(r[iMa]).toUpperCase() === ma) { const d = norm_(r[iDe]); out[d] = norm_(r[iKq]) || 'Đã nộp'; if (doi[d]) out[doi[d]] = out[d]; } });
  return out;
}

function findDe_(maDe, hs) {
  const d = readTable_(CONFIG.SHEET_DE).find(function (r) { return norm_(r.MaDe) === norm_(maDe); });
  if (!d) throw new Error('Không tìm thấy đề ' + maDe + '.');
  if (!laTrue_(d.Mo)) throw new Error('Đề ' + maDe + ' đã đóng.');
  return d;
}

function ghiBaiNop_(obj) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    // tự tạo lại trang BaiNop nếu bị xoá / đổi tên
    const sh = ensureSheet_(SpreadsheetApp.getActive(), CONFIG.SHEET_BAI, HEADERS.BaiNop);
    ensureHeaders_(sh, HEADERS.BaiNop);
    const hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    if (!obj.MaBai) obj.MaBai = Utilities.getUuid().slice(0, 8);
    sh.appendRow(hdr.map(function (h) { const v = obj[h]; return v === undefined || laLink_(v) ? '' : v; }));
    const dong = sh.getLastRow();
    hdr.forEach(function (h, i) { if (laLink_(obj[h])) ganLink_(sh.getRange(dong, i + 1), obj[h]); });
  } finally {
    lock.releaseLock();
  }
}

function taoDoc_(tenFile, tieuDe, thongTin) {
  const doc = DocumentApp.create(tenFile);
  const body = doc.getBody();
  const dau = body.getParagraphs()[0];
  dau.setText(tieuDe);
  dau.setHeading(DocumentApp.ParagraphHeading.HEADING1);
  const bang = body.appendTable(thongTin);
  for (let i = 0; i < bang.getNumRows(); i++) {
    bang.getCell(i, 0).setBackgroundColor('#FFF6EE').editAsText().setBold(true);
  }
  return doc;
}

function h2_(body, text) { const p = body.appendParagraph(text); p.setHeading(DocumentApp.ParagraphHeading.HEADING2); return p; }
function nghieng_(p, on) { p.setAttributes({ [DocumentApp.Attribute.ITALIC]: on, [DocumentApp.Attribute.BOLD]: false }); return p; }

function chenAnh_(body, url) {
  const anh = layAnh_(url);
  if (!anh) return;
  try {
    const img = body.appendImage(anh);
    const w = img.getWidth(), h = img.getHeight();
    if (w > 450) img.setWidth(450).setHeight(Math.round(h * 450 / w));
  } catch (e) { /* ảnh lỗi thì bỏ qua */ }
}

function luuGhiAm_(base64, mimeType, folder, ten) {
  if (!base64) throw new Error('Chưa có file ghi âm.');
  const bytes = Utilities.base64Decode(base64);
  if (bytes.length > CONFIG.GHI_AM_TOI_DA_MB * 1024 * 1024) throw new Error('File ghi âm quá lớn (tối đa ' + CONFIG.GHI_AM_TOI_DA_MB + 'MB).');
  const mime = norm_(mimeType).split(';')[0] || 'audio/webm';
  return folder.createFile(Utilities.newBlob(bytes, mime, ten + '.' + duoiFile_(mime)));
}

function tenFile_(maDe, hs, now) {
  return safeName_('[' + maDe + '] ' + hs.hoTen + ' - ' + hs.maHS + ' - ' + fmt_(now, 'yyyy-MM-dd HHmm'));
}

function folderNop_(khoa, lop, loai) {
  let f = getSubFolder_(getRootFolder_(), khoa || 'Chưa xếp khóa');
  if (lop) f = getSubFolder_(f, lop);
  return getSubFolder_(f, loai);
}

function readTable_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('Chưa có trang tính "' + name + '". Thầy cần chạy menu Phòng thi → Khởi tạo.');
  const values = sh.getDataRange().getValues();
  const headers = values.shift().map(String);
  return values
    .filter(function (r) { return r.some(function (c) { return c !== ''; }); })
    .map(function (r) {
      const o = {};
      headers.forEach(function (h, i) { o[h] = r[i]; });
      return o;
    });
}

function ensureSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function ensureHeaders_(sh, headers) {
  const n = Math.max(sh.getLastColumn(), 1);
  const cur = sh.getRange(1, 1, 1, n).getValues()[0].map(String);
  let next = cur.filter(String).length ? n + 1 : 1;
  headers.forEach(function (h) {
    if (cur.indexOf(h) === -1) { sh.getRange(1, next).setValue(h); next++; }
  });
  sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setBackground('#141414').setFontColor('#FF7A1A');
  sh.setFrozenRows(1);
}

function datKiemTra_(sh, header, list) {
  const hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const c = hdr.indexOf(header);
  if (c === -1) return;
  sh.getRange(2, c + 1, sh.getMaxRows() - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(true).build());
}

function getRootFolder_() { return folderTheoId_('ROOT_FOLDER_ID', CONFIG.TEN_FOLDER_GOC); }

function getKhoFolder_() {
  const kho = folderTheoId_('KHO_FOLDER_ID', CONFIG.TEN_FOLDER_KHO);
  CONFIG.KHOA.forEach(function (k) {
    const fk = getSubFolder_(kho, k);
    CONFIG.NHOM.forEach(function (n) { getSubFolder_(fk, n); });
  });
  return kho;
}

function folderTheoId_(key, ten) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(key);
  if (id) {
    try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* tạo lại */ }
  }
  const f = DriveApp.createFolder(ten);
  props.setProperty(key, f.getId());
  return f;
}

function getSubFolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function driveId_(url) {
  if (url.indexOf('drive.google.com') === -1 && url.indexOf('docs.google.com') === -1) return '';
  const m = url.match(/[-\w]{25,}/);
  return m ? m[0] : '';
}

function anhHienThi_(url) {
  url = norm_(url);
  if (!url) return '';
  const id = driveId_(url);
  return id ? 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1600' : url;
}

function layAnh_(url) {
  url = norm_(url);
  if (!url) return null;
  try {
    const id = driveId_(url);
    return id ? DriveApp.getFileById(id).getBlob() : UrlFetchApp.fetch(url).getBlob();
  } catch (e) { return null; }
}

function khoa_(s) {
  return norm_(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[^a-z0-9]/g, '');
}

function laFull_(phan) { return /^full/i.test(norm_(phan)); }
function tachPhan_(s) {
  const text = norm_(s).replace(/\r/g, '');
  // Cách 1: các phần cách nhau bằng một dòng ---
  if (/\n[ \t]*-{3,}[ \t]*(?:\n|$)/.test(text)) {
    return text.split(/\n[ \t]*-{3,}[ \t]*(?:\n|$)/).map(function (x) { return x.trim(); }).filter(Boolean);
  }
  // Cách 2: tự nhận dòng tiêu đề "Part 1", "Part 2:", "Task 1 –", "Phần 3." ...
  const out = [];
  let truoc = [], cur = null;
  text.split('\n').forEach(function (dong) {
    const m = dong.match(/^\s*(?:part|task|phần|phan)\s*([1-3])\s*(?:[:.\-–—)]\s*|\s+|$)(.*)$/i);
    if (m) {
      if (cur) out.push(cur.join('\n').trim());
      cur = m[2].trim() ? [m[2].trim()] : [];
    } else if (cur) cur.push(dong);
    else truoc.push(dong);
  });
  if (cur) out.push(cur.join('\n').trim());
  if (out.length < 2) return text ? [text] : [];
  const mo = truoc.join('\n').trim();
  if (mo) out[0] = mo + '\n' + out[0];
  return out.filter(Boolean);
}

function link_(url, text) { return { url: url, text: text }; }
function laLink_(v) { return v && typeof v === 'object' && v.url; }
function ganLink_(range, v) {
  range.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(v.text).setLinkUrl(v.url).build());
}
function norm_(s) { return String(s == null ? '' : s).trim(); }
function laTrue_(v) { return v === true || norm_(v).toUpperCase() === 'TRUE'; }
function fmt_(d, p) { return Utilities.formatDate(d, CONFIG.MUI_GIO, p); }
function safeName_(s) { return s.replace(/[\\\/:*?"<>|#%]/g, '-'); }
function countWords_(t) { const s = String(t || '').trim(); return s ? s.split(/\s+/).length : 0; }

function phutGiay_(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (!s) return '—';
  const p = Math.floor(s / 60), g = s % 60;
  return ((p ? p + ' phút' : '') + (g ? ' ' + g + ' giây' : '')).trim();
}

function duoiFile_(mime) {
  if (/mp4|m4a|aac/.test(mime)) return 'm4a';
  if (/mpeg|mp3/.test(mime)) return 'mp3';
  if (/ogg/.test(mime)) return 'ogg';
  if (/wav/.test(mime)) return 'wav';
  return 'webm';
}

