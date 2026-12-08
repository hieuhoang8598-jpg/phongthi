/* ============================ KHO ĐỀ (Drive) ============================ */

const MAP_DANG = (function () {
  const m = {};
  const add = function (t, keys) { keys.forEach(function (k) { m[k] = t; }); };
  add('mcq', ['trắcnghiệm', 'tracnghiem', 'mcq', 'multiplechoice', 'abcd']);
  add('tf', ['đúngsai', 'dungsai', 'tf', 'truefalse']);
  add('fill', ['điềntừ', 'dientu', 'điền', 'chiađộngtừ', 'chiadongtu', 'fill', 'gapfill', 'điềnvàochỗtrống']);
  add('rewrite', ['viếtlạicâu', 'vietlaicau', 'viếtlại', 'rewrite', 'transformation']);
  add('error', ['tìmlỗisai', 'timloisai', 'tìmlỗi', 'sửalỗi', 'sualoi', 'error', 'errorcorrection']);
  add('order', ['sắpxếp', 'sapxep', 'sắpxếpcâu', 'sapxepcau', 'order', 'reorder']);
  add('match', ['nối', 'ghépnối', 'ghepnoi', 'nốicột', 'match', 'matching']);
  add('speak', ['ghiâm', 'ghiam', 'nói', 'đọcto', 'docto', 'shadowing', 'speak', 'speaking', 'record']);
  add('write', ['viết', 'viet', 'viếtngắn', 'vietngan', 'tựluận', 'tuluan', 'write', 'writing']);
  add('note', ['hướngdẫn', 'huongdan', 'ghichú', 'ghichu', 'tiêuđề', 'tieude', 'note', 'đoạnvăn', 'doanvan', 'bàiđọc', 'baidoc']);
  return m;
})();

function dongBoNeuCan_() {
  const cache = CacheService.getScriptCache();
  if (cache.get('dongbo')) return;
  cache.put('dongbo', '1', CONFIG.DONG_BO_GIAY);
  dongBo_(10000); // học viên đang đăng nhập: chỉ đọc tối đa ~15 giây, phần còn lại để lần sau
}

/** gioiHan: số mili-giây tối đa dành cho việc đọc file mới / file đã sửa. Hết giờ thì giữ bản cũ, lần đồng bộ sau đọc tiếp. */
function dongBo_(gioiHan, docLaiHet) {
  gioiHan = gioiHan || 270000;
  docLaiHet = docLaiHet || PropertiesService.getScriptProperties().getProperty('DOC_LAI_HET') === '1';
  const batDau = Date.now();
  let conLai = 0;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { conLai: -1 };
  try {
    const ss = SpreadsheetApp.getActive();
    const sh = ensureSheet_(ss, CONFIG.SHEET_KHO, HEADERS.KhoDe);
    ensureHeaders_(sh, HEADERS.KhoDe);
    const cu = {};
    readTable_(CONFIG.SHEET_KHO).forEach(function (r) { if (r.FileId) cu[r.FileId + '|' + r.Khoa] = r; });

    const kho = getKhoFolder_();
    // Thư mục "Chung" (nếu thầy tạo): mỗi file trong đó tự có mặt ở MỌI khóa, như thể có lối tắt ở từng khóa
    // tìm theo tên, không phân biệt hoa thường (Chung / CHUNG / chung; Practice / PRACTICE)
    const timCon = function (cha, ten) {
      const it = cha.getFolders(), k = String(ten).trim().toLowerCase();
      while (it.hasNext()) { const f = it.next(); if (String(f.getName()).trim().toLowerCase() === k) return f; }
      return null;
    };
    const fChung = timCon(kho, CONFIG.KHO_CHUNG);
    const conChung = function (nhom) { return fChung ? timCon(fChung, nhom) : null; };
    const daDoc = {}; // file chung đã đọc ở khóa trước trong lượt này → dùng lại, không đọc lại
    const rows = [];
    CONFIG.KHOA.forEach(function (khoa) {
      const fK = getSubFolder_(kho, khoa);
      CONFIG.NHOM.forEach(function (nhom) {
        [getSubFolder_(fK, nhom), conChung(nhom)].forEach(function (thuMuc, laChung) {
        if (!thuMuc) return;
        const it = thuMuc.getFiles();
        while (it.hasNext()) {
          const loiTat = it.next();
          let f = loiTat;
          // lối tắt (Thêm lối tắt vào Drive): đọc file gốc, 1 file dùng cho nhiều khóa
          if (loiTat.getMimeType() === 'application/vnd.google-apps.shortcut') {
            try { f = DriveApp.getFileById(loiTat.getTargetId()); } catch (e) { continue; }
          }
          const laNLf = laFileNL_(f.getMimeType());
          if (f.isTrashed() || !(laFileDe_(f.getMimeType()) || laNLf)) continue;
          const id = loiTat.getId(), mod = f.getLastUpdated().getTime(), old = cu[id + '|' + khoa];
          const ten = loiTat.getName().replace(/\.(xlsx|xls|docx)$/i, '').trim();
          const m = ten.match(/^(\S+)\s+(.+)$/);
          const row = {
            MaDe: m ? m[1] : ten, Ten: m ? m[2].replace(/^[|\-–—:·_\s]+/, '').trim() || m[2] : ten, Khoa: khoa, Nhom: nhom,
            Mo: old ? laTrue_(old.Mo) : true, LinkFile: link_(f.getUrl(), 'Mở file'), FileId: id, Modified: mod,
          };
          if (old && Number(old.Modified) === mod && old.Khoa === khoa && old.Nhom === nhom && !(laNLf && !banNLMoi_(old.Data) && (docLaiHet || norm_(old.Loi) || !Number(old.SoCau)))) {
            row.SoCau = old.SoCau; row.CapNhat = old.CapNhat; row.Loi = old.Loi; row.Data = old.Data;
            row.Loai = old.Loai; row.Cache = old.Cache; if (laNLf && norm_(old.MaDe)) { row.MaDe = old.MaDe; row.Ten = old.Ten; }
          } else if (laChung && daDoc[id] && daDoc[id].Modified === mod) { // file chung vừa đọc cho khóa trước
            ['MaDe', 'Ten', 'SoCau', 'CapNhat', 'Loi', 'Data', 'Loai', 'Cache'].forEach(function (h) { row[h] = daDoc[id][h]; });
          } else if (Date.now() - batDau > gioiHan) { // hết giờ: giữ bản cũ (nếu có), lần sau đọc tiếp
            conLai++;
            if (old) {
              ['MaDe', 'Ten', 'SoCau', 'CapNhat', 'Loi', 'Data', 'Loai', 'Cache', 'Modified'].forEach(function (h) { row[h] = old[h]; });
              row.Khoa = khoa; row.Nhom = nhom;
            } else { row.SoCau = 0; row.Modified = 0; row.Loi = 'Chưa đọc xong — thầy bấm "Đồng bộ kho đề ngay" thêm lần nữa.'; }
          } else if (laNLf) {
            try {
              const de = docFileNL_(f);
              const laKN = de.loai === KN_LOAI, laWS = laWS_(de.loai);
              if (de.ma && !laKN) row.MaDe = de.ma;
              if (de.ten && !laKN) row.Ten = de.ten;
              if (laKN && row.Ten === row.MaDe) row.Ten = tenDepKN_(row.Ten);
              row.Loai = de.loai; row.SoCau = de.soCau; row.Loi = de.loi.join('\n');
              row.Cache = ghiCacheNL_(id, de, old && old.Cache);
              row.Data = JSON.stringify(laKN ? tomTatKN_(de) : laWS ? tomTatWS_(de) : tomTatNL_(de));
            } catch (e) {
              row.Loai = ''; row.SoCau = 0; row.Loi = String((e && e.message) || e); row.Data = ''; row.Cache = old ? old.Cache : '';
            }
            row.CapNhat = new Date();
          } else {
            let kq;
            try { kq = docFileDe_(f); } catch (e) { kq = { items: [], loi: [String((e && e.message) || e)] }; }
            let data = JSON.stringify(kq.items);
            if (data.length > 48000) { kq.loi.push('Đề quá dài — hãy tách thành 2 file.'); data = '[]'; kq.items = []; }
            if (!kq.items.length && !kq.loi.length) kq.loi.push('Không có câu hỏi nào.');
            row.SoCau = kq.items.filter(function (x) { return x.t !== 'note'; }).length;
            row.CapNhat = new Date(); row.Loi = kq.loi.join('\n'); row.Data = data;
          }
          // đổi tên file (đổi mã đề): giữ mã cũ ở cột MaCu để bài đang làm / đã nộp theo mã cũ vẫn tìm được
          const maCu = dsMaCu_(old && old.MaCu);
          if (old && norm_(old.MaDe) && norm_(old.MaDe) !== row.MaDe && maCu.indexOf(norm_(old.MaDe)) === -1) maCu.push(norm_(old.MaDe));
          row.MaCu = maCu.filter(function (x) { return x !== row.MaDe; }).join(', ');
          if (laChung) daDoc[id] = row;
          rows.push(row);
        }
        });
      });
    });

    const dem = {}, kTrung = function (r) { return r.MaDe + '|' + r.Khoa; }; // cùng mã ở 2 khóa khác nhau thì không tính là trùng
    rows.forEach(function (r) { dem[kTrung(r)] = (dem[kTrung(r)] || 0) + 1; });
    rows.forEach(function (r) {
      if (dem[kTrung(r)] > 1 && String(r.Loi).indexOf('Trùng mã đề') === -1) {
        r.Loi = (r.Loi ? r.Loi + '\n' : '') + 'Trùng mã đề với file khác — web chỉ dùng bản ở dòng trên cùng. Muốn dùng cả hai thì đổi mã đề.';
      }
    });
    rows.sort(function (a, b) {
      return CONFIG.KHOA.indexOf(a.Khoa) - CONFIG.KHOA.indexOf(b.Khoa) ||
        CONFIG.NHOM.indexOf(a.Nhom) - CONFIG.NHOM.indexOf(b.Nhom) || String(a.MaDe).localeCompare(String(b.MaDe));
    });

    const hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, hdr.length).clearContent();
    if (rows.length) {
      const vals = rows.map(function (r) { return hdr.map(function (h) { const v = r[h]; return v === undefined || laLink_(v) ? '' : v; }); });
      sh.getRange(2, 1, vals.length, hdr.length).setValues(vals);
      const cLink = hdr.indexOf('LinkFile');
      if (cLink > -1) {
        sh.getRange(2, cLink + 1, rows.length, 1).setRichTextValues(rows.map(function (r) {
          return [SpreadsheetApp.newRichTextValue().setText(r.LinkFile.text).setLinkUrl(r.LinkFile.url).build()];
        }));
      }
      sh.getRange(2, hdr.indexOf('Mo') + 1, vals.length, 1).insertCheckboxes();
      sh.getRange(2, hdr.indexOf('CapNhat') + 1, vals.length, 1).setNumberFormat('dd/MM/yyyy HH:mm');
    }
    ['FileId', 'Modified', 'Data', 'Cache'].forEach(function (h) { if (hdr.indexOf(h) > -1) sh.hideColumns(hdr.indexOf(h) + 1); });
  } finally {
    lock.releaseLock();
  }
  if (docLaiHet && !conLai) PropertiesService.getScriptProperties().deleteProperty('DOC_LAI_HET');
  return { conLai: conLai };
}
/** Còn file chưa đọc: hẹn 1 phút sau tự đọc tiếp trong nền (thầy không cần chờ). */
function henDongBoTiep_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dongBoTiep') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('dongBoTiep').timeBased().after(60 * 1000).create();
}
function dongBoTiep() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dongBoTiep') ScriptApp.deleteTrigger(t); });
  const kq = dongBo_(280000) || {};
  if (kq.conLai) henDongBoTiep_();
  else sbDayDeNeuCo_(60000);
}
/** Menu: đọc lại toàn bộ đề Nghe / Đọc (dùng khi web vừa nâng cách đọc đề) */
function docLaiToanBo() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Đọc lại toàn bộ đề Nghe / Đọc?', 'Web sẽ đọc lại mọi file đề, mất vài phút và tự chạy tiếp trong nền. Thầy vẫn dùng Sheet bình thường được.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  PropertiesService.getScriptProperties().setProperty('DOC_LAI_HET', '1');
  dongBoNgay();
}

function laFileDe_(mime) {
  return mime === MimeType.GOOGLE_SHEETS || mime === MimeType.MICROSOFT_EXCEL || mime === MimeType.MICROSOFT_EXCEL_LEGACY;
}

function docFileDe_(f) {
  let ssId = f.getId(), tam = null;
  if (f.getMimeType() !== MimeType.GOOGLE_SHEETS) {
    if (typeof Drive === 'undefined') {
      throw new Error('Chưa bật dịch vụ Drive API trong Apps Script (Dịch vụ → Drive API → Thêm), hoặc mở file bằng Google Trang tính rồi lưu thành Google Sheets.');
    }
    const ban = Drive.Files.copy({ mimeType: MimeType.GOOGLE_SHEETS }, f.getId());
    ssId = tam = ban.id;
  }
  try {
    const values = SpreadsheetApp.openById(ssId).getSheets()[0].getDataRange().getDisplayValues();
    return docBang_(values);
  } finally {
    if (tam) { try { DriveApp.getFileById(tam).setTrashed(true); } catch (e) { /* bỏ qua */ } }
  }
}

function docBang_(values) {
  const loi = [], items = [];
  let hRow = -1;
  for (let i = 0; i < Math.min(values.length, 15); i++) {
    if (values[i].some(function (c) { return khoa_(c) === 'dang'; })) { hRow = i; break; }
  }
  if (hRow < 0) throw new Error('Không tìm thấy dòng tiêu đề (cần có cột "Dạng"). Hãy dùng file mẫu.');
  const col = {};
  const ALIAS = { dang: 'dang', cauhoi: 'q', noidung: 'q', de: 'q', debai: 'q', luachon: 'opts', phuongan: 'opts',
    dapan: 'ans', giaithich: 'exp', diem: 'pts', gioihan: 'lim', hinhanh: 'img', anh: 'img' };
  values[hRow].forEach(function (c, i) { const k = ALIAS[khoa_(c)]; if (k && col[k] === undefined) col[k] = i; });
  if (col.q === undefined) throw new Error('Thiếu cột "Câu hỏi".');
  const get = function (r, k) { return col[k] === undefined ? '' : String(r[col[k]] == null ? '' : r[col[k]]).replace(/\r/g, '').trim(); };

  for (let i = hRow + 1; i < values.length; i++) {
    const r = values[i], dong = 'Dòng ' + (i + 1) + ': ';
    const dangGoc = get(r, 'dang'), q = get(r, 'q');
    if (!dangGoc && !q) continue;
    const t = MAP_DANG[String(dangGoc).normalize('NFC').toLowerCase().replace(/[\s\/\-_]+/g, '')];
    if (!t) { loi.push(dong + 'không hiểu dạng "' + dangGoc + '".'); continue; }
    const it = { t: t, q: q, exp: get(r, 'exp'), img: get(r, 'img'), pts: Number(String(get(r, 'pts')).replace(',', '.')) || 1 };
    const opts = get(r, 'opts'), ans = get(r, 'ans'), lim = Number(get(r, 'lim')) || 0;
    try {
      parseItem_(it, opts, ans, lim);
      items.push(it);
    } catch (e) {
      loi.push(dong + e.message);
    }
  }
  return { items: items, loi: loi };
}

function parseItem_(it, opts, ans, lim) {
  const bar = function (s) { return String(s).split(/\s*\|\s*|\n/).map(function (x) { return x.trim(); }).filter(Boolean); };
  const alts = function (s) { return String(s).split('/').map(function (x) { return x.trim(); }).filter(Boolean); };
  const boNhan = function (s) { return s.replace(/^\s*[A-Ha-h][\.\)]\s+/, ''); };
  switch (it.t) {
    case 'note':
      if (!it.q) throw new Error('hướng dẫn đang trống.');
      break;
    case 'mcq': case 'tf': {
      it.opts = opts ? bar(opts).map(boNhan) : (it.t === 'tf' ? ['Đúng', 'Sai'] : []);
      if (it.opts.length < 2) throw new Error('trắc nghiệm cần ít nhất 2 lựa chọn, cách nhau bằng dấu |');
      if (!ans) throw new Error('thiếu đáp án.');
      // ưu tiên khớp nội dung (VD đáp án "a" khi lựa chọn là a | an | the), sau đó mới hiểu là chữ cái A/B/C
      let idx = it.opts.findIndex(function (o) { return chuanDA_(o) === chuanDA_(ans); });
      if (idx < 0) idx = it.opts.findIndex(function (o) { return chuanDA_(o) === chuanDA_(boNhan(ans)); });
      if (idx < 0) {
        const chu = ans.match(/^([A-Ha-h])(?:[\.\)]|$)/);
        if (chu) idx = chu[1].toUpperCase().charCodeAt(0) - 65;
      }
      if (idx < 0 && it.t === 'tf') {
        const k = khoa_(ans);
        if (['dung', 'd', 'true', 't'].indexOf(k) > -1) idx = 0;
        if (['sai', 's', 'false', 'f'].indexOf(k) > -1) idx = 1;
      }
      if (idx < 0 || idx >= it.opts.length) throw new Error('đáp án "' + ans + '" không khớp lựa chọn nào.');
      it.ans = idx;
      break;
    }
    case 'fill': {
      if (!it.q) throw new Error('thiếu câu hỏi.');
      const soCho = (it.q.match(/_{2,}/g) || []).length || 1;
      it.ans = bar(ans).map(alts);
      if (!it.ans.length) throw new Error('thiếu đáp án.');
      if (it.ans.length !== soCho) throw new Error('có ' + soCho + ' chỗ trống nhưng ' + it.ans.length + ' đáp án (đáp án các chỗ trống cách nhau bằng |).');
      break;
    }
    case 'rewrite': {
      if (!it.q) throw new Error('thiếu câu hỏi.');
      it.ans = alts(ans);
      if (!it.ans.length) throw new Error('thiếu đáp án.');
      break;
    }
    case 'error': {
      it.segs = [];
      it.q.replace(/\[([^\]]+)\]/g, function (_, s) { it.segs.push(s.trim()); return _; });
      if (it.segs.length < 2) throw new Error('đặt các phần cần xét trong ngoặc vuông, VD: She [go] to school [every] day.');
      if (!ans) throw new Error('thiếu đáp án.');
      const p = ans.split(/\s*(?:=>|->|→)\s*/);
      let idx = it.segs.findIndex(function (s) { return chuanDA_(s) === chuanDA_(p[0]); });
      if (idx < 0 && /^[A-Ha-h]$/.test(p[0])) idx = p[0].toUpperCase().charCodeAt(0) - 65;
      if (idx < 0 || idx >= it.segs.length) throw new Error('phần sai "' + p[0] + '" không có trong ngoặc vuông.');
      it.ansSeg = idx;
      it.ansFix = p[1] ? alts(p[1]) : null;
      break;
    }
    case 'order': {
      it.ans = alts(ans);
      if (!it.ans.length) throw new Error('thiếu đáp án (câu đúng).');
      it.chips = opts ? bar(opts) : it.ans[0].split(/\s+/);
      if (it.chips.length < 2) throw new Error('cần ít nhất 2 mảnh để sắp xếp.');
      break;
    }
    case 'match': {
      it.left = bar(it.q); it.right = bar(opts);
      if (it.left.length < 2) throw new Error('cột trái (Câu hỏi) cần ít nhất 2 mục, cách nhau bằng |');
      if (it.left.length !== it.right.length) throw new Error('cột trái có ' + it.left.length + ' mục nhưng cột phải (Lựa chọn) có ' + it.right.length + ' mục.');
      it.q = '';
      break;
    }
    case 'speak':
      if (!it.q) throw new Error('thiếu nội dung.');
      it.lim = lim || 60;
      break;
    case 'write':
      if (!it.q) throw new Error('thiếu đề.');
      it.lim = lim;
      break;
  }
}

/** Một mã đề có thể nằm ở nhiều khóa (copy / lối tắt sang folder khóa khác): ưu tiên dòng thuộc khóa của học viên */
function dsMaCu_(v) { return String(v || '').split(/[,;\n]/).map(function (x) { return norm_(x); }).filter(Boolean); }
/** Dòng KhoDe có mã này (hoặc có mã này trong cột MaCu) */
function khopMa_(x, ma) { ma = norm_(ma); return norm_(x.MaDe) === ma || dsMaCu_(x.MaCu).indexOf(ma) > -1; }
/** mã cũ → mã mới (cho thống kê) */
function bangMaCu_() {
  const m = {};
  readTable_(CONFIG.SHEET_KHO).forEach(function (r) { dsMaCu_(r.MaCu).forEach(function (c) { if (!m[c]) m[c] = norm_(r.MaDe); }); });
  return m;
}
function dongKho_(loc, hs, ma) {
  let ds = readTable_(CONFIG.SHEET_KHO).filter(loc);
  if (ma) ds = ds.filter(function (x) { return norm_(x.MaDe) === norm_(ma); }).concat(ds.filter(function (x) { return norm_(x.MaDe) !== norm_(ma); }));
  if (!hs) return ds[0];
  return ds.find(function (x) { return hs.khoa.indexOf(x.Khoa) > -1 && laTrue_(x.Mo); }) || ds.find(function (x) { return hs.khoa.indexOf(x.Khoa) > -1; }) || ds[0];
}
function findBaiTap_(maDe, hs) {
  const r = dongKho_(function (x) { return khopMa_(x, maDe); }, hs, maDe);
  if (!r) throw new Error('Không tìm thấy bài ' + maDe + '.');
  if (!laTrue_(r.Mo)) throw new Error('Bài ' + maDe + ' đã đóng.');
  if (hs.khoa.indexOf(r.Khoa) === -1) throw new Error('Bài này không thuộc khóa của em.');
  const items = JSON.parse(r.Data || '[]');
  if (!items.length) throw new Error('Bài ' + maDe + ' đang lỗi, em báo thầy nhé.');
  return { maDe: norm_(r.MaDe), ten: norm_(r.Ten), khoa: r.Khoa, items: items };
}

