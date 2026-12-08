/* ============================ ĐỀ NGHE / ĐỌC: MÁY CHỦ ============================ */

const NL_CFG = {
  SHEET_KN: 'KyNangBoTro',
  TEN_FOLDER_CACHE: '_du-lieu-web (đừng xoá)',
  AUDIO_TOI_DA_MB: 35,
  // củi: [tỷ lệ đúng tối thiểu, củi] — luyện phần; nhóm câu nhỏ được một nửa
  CUI_PHAN: [[0.9, 20], [0.7, 15], [0.5, 10]],
  // củi Full test theo band: [band tối thiểu, củi]
  CUI_FULL: [[8, 60], [7, 50], [6, 40], [5, 30], [0, 20]],
  FULL_TOI_THIEU: 0.25, // Full test phải đúng từ 25% (10/40 câu) mới có củi — chặn nộp bừa / nộp trắng
};
HEADERS.KyNangBoTro = ['KyNang', 'TenKyNang', 'DangBai', 'Phan', 'Khoa', 'MoTa', 'ThuTu'];

function laNL_(loai) { return loai === 'Reading' || loai === 'Listening'; }
function laFileNL_(mime) {
  return mime === MimeType.GOOGLE_DOCS || mime === MimeType.MICROSOFT_WORD;
}

/**
 * Mở Google Docs, thử lại khi Google chưa sẵn sàng.
 * Bản Docs vừa chuyển từ Word đôi khi chưa mở được ngay → "Unexpected error ... openById".
 */
function moDocCoThuLai_(id, tuWord, imLang) {
  const cho = [0, 2000, 4000, 8000, 12000];
  let loi;
  for (let i = 0; i < cho.length; i++) {
    if (cho[i]) Utilities.sleep(cho[i]);
    try { return DocumentApp.openById(id); } catch (e) { loi = e; }
  }
  console.error('Không mở được Docs ' + id + ': ' + ((loi && loi.message) || loi));
  if (imLang) return null; // để nơi gọi thử chuyển lại một lần nữa
  throw new Error(tuWord
    ? 'Google không chuyển được file Word này sang Docs (file nặng, nhiều ảnh lớn hoặc bị hỏng). Thầy mở file trên Drive → Mở bằng → Google Tài liệu → Tệp → Lưu dưới dạng Google Tài liệu, bỏ bản Docs đó vào Kho đề thay file Word, rồi Đồng bộ lại.'
    : 'Google tạm thời không mở được file này. Thầy bấm Đồng bộ lại sau 1–2 phút; vẫn lỗi thì gửi Claude tên file.');
}

/* ---------- Google Docs → danh sách phần tử ---------- */
function docElsNL_(f) {
  let id = f.getId(), tam = null;
  if (f.getMimeType() !== MimeType.GOOGLE_DOCS) {
    if (typeof Drive === 'undefined') throw new Error('Chưa bật dịch vụ Drive API trong Apps Script (Dịch vụ → Drive API → Thêm).');
    tam = id = Drive.Files.copy({ mimeType: MimeType.GOOGLE_DOCS }, f.getId()).id;
  }
  try {
    let doc = moDocCoThuLai_(id, !!tam, !!tam);
    if (!doc) { // bản chuyển lần đầu không mở được → bỏ, chuyển lại từ file Word, chờ thêm rồi mở
      try { DriveApp.getFileById(tam).setTrashed(true); } catch (e) { /* bỏ qua */ }
      Utilities.sleep(3000);
      tam = id = Drive.Files.copy({ mimeType: MimeType.GOOGLE_DOCS }, f.getId()).id;
      doc = moDocCoThuLai_(id, true);
    }
    const body = doc.getBody();
    const els = [];
    const n = body.getNumChildren();
    const ET = DocumentApp.ElementType;
    for (let i = 0; i < n; i++) {
      const c = body.getChild(i), ty = c.getType();
      if (ty === ET.PARAGRAPH || ty === ET.LIST_ITEM) {
        const p = ty === ET.PARAGRAPH ? c.asParagraph() : c.asListItem();
        anhTrongDoan_(p).forEach(function (src) { els.push({ k: 'img', src: src }); });
        const h = String(p.getHeading());
        const t = p.getText();
        if (h === 'HEADING1' || h === 'TITLE') { if (t.trim()) els.push({ k: 'h1', t: t.trim() }); continue; }
        if (h === 'HEADING2' || h === 'HEADING3') { if (t.trim()) els.push({ k: 'h2', t: t.trim() }); continue; }
        let r = runsNL_(p);
        if (ty === ET.LIST_ITEM) {
          const g = String(p.asListItem().getGlyphType());
          const so = viTriTrongDs_(body, i, p.asListItem());
          const nhan = /LATIN_UPPER/.test(g) ? String.fromCharCode(64 + so) : /ROMAN_LOWER/.test(g) ? NL_LAMA[so - 1] : /LATIN_LOWER/.test(g) ? String.fromCharCode(96 + so) : '';
          if (nhan) r = [{ t: nhan + ' ' }].concat(r);
          // danh sách đánh số tự động (1. 2. 3.): số không nằm trong chữ → đánh dấu để bộ đọc tự đánh số lại
          if (/NUMBER/.test(g)) { const ps = tachDongMem_(r); ps.forEach(function (rr, k) { els.push(k ? { k: 'p', r: rr } : { k: 'p', r: rr, dso: p.asListItem().getNestingLevel() + 1 }); }); continue; }
        }
        tachDongMem_(r).forEach(function (rr) { els.push({ k: 'p', r: rr }); });
      } else if (ty === ET.TABLE) {
        const tb = c.asTable();
        const rows = [];
        for (let a = 0; a < tb.getNumRows(); a++) {
          const row = tb.getRow(a), cells = [];
          for (let b = 0; b < row.getNumCells(); b++) {
            const cell = row.getCell(b), ps = [];
            for (let k = 0; k < cell.getNumChildren(); k++) {
              const ch = cell.getChild(k);
              if (ch.getType() === ET.PARAGRAPH || ch.getType() === ET.LIST_ITEM) {
                const pp = ch.getType() === ET.PARAGRAPH ? ch.asParagraph() : ch.asListItem();
                anhTrongDoan_(pp).forEach(function (src) { ps.push({ r: [], img: src }); });
                tachDongMem_(runsNL_(pp)).forEach(function (rr) { ps.push({ r: rr }); });
              }
            }
            cells.push({ ps: ps, bg: String(cell.getBackgroundColor() || '').toLowerCase() });
          }
          rows.push(cells);
        }
        const chu = function (cell) { return cell.ps.map(function (p) { return nlText_(p.r); }).join('\n').trim(); };
        if (rows.length === 1 && rows[0].length === 1 && /^#fff6ee$/.test(rows[0][0].bg)) {
          els.push({ k: 'hint', t: chu(rows[0][0]), r: [].concat.apply([], rows[0][0].ps.map(function (p, i) { return (i ? [{ t: ' ' }] : []).concat(p.r); })) });
          continue;
        }
        // bảng 1 ô (khung xám khi dán từ web / PDF): bóc ra thành các đoạn bình thường
        if (rows.length === 1 && rows[0].length === 1) {
          rows[0][0].ps.forEach(function (p) { if (p.img) els.push({ k: 'img', src: p.img }); else els.push({ k: 'p', r: p.r }); });
          continue;
        }
        const laInfo = rows.length && rows[0].length <= 3 && (/^THÔNG TIN$/i.test(chu(rows[0][0])) || rows.some(function (row) { return /^Mã bộ đề/i.test(chu(row[0] || { ps: [] })); }));
        if (laInfo) { els.push({ k: 'info', rows: rows.map(function (row) { return [chu(row[0] || { ps: [] }), row[1] ? chu(row[1]) : '']; }) }); continue; }
        els.push({ k: 'tbl', rows: rows.map(function (row) { return row.map(function (cell) { return cell.ps; }); }) });
      }
    }
    return els;
  } finally {
    if (tam) { try { DriveApp.getFileById(tam).setTrashed(true); } catch (e) { /* bỏ qua */ } }
  }
}
function viTriTrongDs_(body, i, li) {
  const id = li.getListId(), cap = li.getNestingLevel();
  let so = 1;
  for (let k = i - 1; k >= 0; k--) {
    const c = body.getChild(k);
    if (c.getType() !== DocumentApp.ElementType.LIST_ITEM) break;
    const x = c.asListItem();
    if (x.getListId() !== id) break;
    if (x.getNestingLevel() === cap) so++;
  }
  return so;
}
function runsNL_(p) {
  const t = p.editAsText(), s = t.getText();
  if (!s) return [];
  const idx = t.getTextAttributeIndices(), out = [];
  for (let k = 0; k < idx.length; k++) {
    const a = idx[k], b = k + 1 < idx.length ? idx[k + 1] : s.length;
    if (b <= a) continue;
    const r = { t: s.slice(a, b) };
    if (t.isBold(a)) r.b = 1; if (t.isItalic(a)) r.i = 1; if (t.isUnderline(a)) r.u = 1;
    const tr = out[out.length - 1];
    if (tr && !!tr.b === !!r.b && !!tr.i === !!r.i && !!tr.u === !!r.u) tr.t += r.t; else out.push(r);
  }
  return out;
}
/** Shift+Enter (xuống dòng mềm) → tách thành nhiều đoạn */
function tachDongMem_(runs) {
  const out = [[]];
  runs.forEach(function (x) {
    const ps = x.t.split(/[\r\n\u000b]/);
    ps.forEach(function (s, i) { if (i) out.push([]); if (s) out[out.length - 1].push(Object.assign({}, x, { t: s })); });
  });
  return out;
}
function anhTrongDoan_(p) {
  const out = [];
  try {
    for (let k = 0; k < p.getNumChildren(); k++) {
      const ch = p.getChild(k);
      if (ch.getType() === DocumentApp.ElementType.INLINE_IMAGE) {
        const b = ch.asInlineImage().getBlob();
        const bytes = b.getBytes();
        if (bytes.length > 2.5 * 1024 * 1024) continue;
        out.push('data:' + (b.getContentType() || 'image/png') + ';base64,' + Utilities.base64Encode(bytes));
      }
    }
  } catch (e) { /* bỏ qua */ }
  return out;
}

/* ---------- lưu đề đã phân tích ---------- */
function folderCacheNL_() {
  const kho = getKhoFolder_();
  return getSubFolder_(kho, NL_CFG.TEN_FOLDER_CACHE);
}
function ghiCacheNL_(fileId, de, cacheCu) {
  const json = JSON.stringify(de);
  const ten = 'de_' + fileId + '.json';
  let f = null;
  if (cacheCu) { try { f = DriveApp.getFileById(cacheCu); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (f) f.setContent(json);
  else f = folderCacheNL_().createFile(ten, json, MimeType.PLAIN_TEXT);
  try { CacheService.getScriptCache().remove('nl_' + f.getId()); } catch (e) { }
  return f.getId();
}
function docCacheNL_(cacheId) {
  const c = CacheService.getScriptCache();
  const k = 'nl_' + cacheId;
  try { const v = c.get(k); if (v) return JSON.parse(v); } catch (e) { }
  const s = DriveApp.getFileById(cacheId).getBlob().getDataAsString('UTF-8');
  try { if (s.length < 95000) c.put(k, s, 21600); } catch (e) { }
  return JSON.parse(s);
}

/** Đọc 1 file Docs đề nghe / đọc → { de, tomTat, loi } */
function docFileNL_(f) {
  let els = docElsNL_(f);
  if (sbCoCauHinh_() && laFileWS_(els)) return phanTichWS_(els); // đề Writing / Speaking (chỉ web mới)
  if (laFileKN_(els)) { const kn = phanTichKN_(els); ganAudioKN_(kn, f); return kn; } // bài kỹ năng (Pillar 1–3, Ex)
  const ocr = ocrDapAn_(els);
  els = ocr.els;
  const de = phanTichDeNL_(els);
  if (ocr.so) {
    const co = Object.keys(de.dapAn).map(Number), max = Math.max.apply(null, [de.soCau || 0].concat(co));
    const thieu = []; for (let n = 1; n <= max; n++) if (!de.dapAn[n]) thieu.push(n);
    de.loi.push('Đáp án đọc từ ' + ocr.so + ' ảnh: được ' + co.length + ' câu' + (thieu.length ? ', còn thiếu câu ' + thieu.join(', ') + ' (gõ bổ sung dưới ảnh)' : '') + '. Thầy xem lại cho chắc nhé.');
  }
  if (!de.phan.length) throw new Error('Không thấy PASSAGE 1… hoặc SECTION 1… — hãy dùng file khung.');
  // audio: kiểm tra quyền chia sẻ
  if (de.loai === 'Listening') {
    de.audioId = (de.audio || []).map(function (u) { return idDrive_(u); });
    de.congKhai = de.audioId.map(function (id) {
      if (!id) return false;
      try {
        const a = DriveApp.getFileById(id).getSharingAccess();
        return a === DriveApp.Access.ANYONE || a === DriveApp.Access.ANYONE_WITH_LINK;
      } catch (e) { de.loi.push('Không mở được file audio (' + id + ').'); return false; }
    });
    if (de.audio.some(Boolean) && !de.audioId.some(Boolean)) de.loi.push('Link audio không đúng dạng link Google Drive.');
  }
  return de;
}
/** Tóm tắt để ghi vào cột Data (danh sách đơn vị luyện tập) */
const NL_BAN_DOC = 11; // tăng số này khi sửa cách đọc đề → web tự đọc lại mọi file
function banNLMoi_(data) { try { return JSON.parse(data).ban === NL_BAN_DOC; } catch (e) { return false; } }
function tomTatNL_(de) {
  return { ban: NL_BAN_DOC,
    loai: de.loai, ma: de.ma, ten: de.ten, sach: de.sach || '', soCau: de.soCau, loaiBand: de.loaiBand,
    phan: de.phan.map(function (p) {
      return { so: p.so, ten: p.ten, chuDe: p.chuDe, soCau: p.soCau, tu: p.tu, den: p.den,
        nhom: p.nhom.filter(function (g) { return g.o.length; }).map(function (g) { return { id: g.id, tu: g.tu, den: g.den, dang: g.dang, kyNang: g.kyNang || null, soCau: g.o.length }; }) };
    }),
  };
}

/* ---------- kỹ năng bổ trợ ---------- */
// Theo "Lộ trình đào tạo": Thắp lửa (Dám nghe buổi 1–10, Dám đọc buổi 11–17) và Bùng cháy (Xử lý đề).
// Cột Phan: chỉ áp cho Section / Passage đó (VD "3" hoặc "3,4"); để trống = mọi phần. DangBai trống = mọi dạng.
// Cột Khoa: chỉ hiện cho đề trong folder khóa đó; để trống = mọi khóa.
function kyNangMau_() {
  const D = NL.DANG;
  const dienTu = [D.FORM, D.NOTE, D.TAB, D.SENT, D.SUM, D.FLOW, D.SHORT].join(', ');
  return [
    // KyNang, TenKyNang, DangBai, Phan, Khoa, MoTa, ThuTu
    ['Listening', '01 Decoding & Dictation', dienTu, '', 'Thắp lửa', 'Nghe được từng từ, hết thấy “nghe bức vách”', 1],
    ['Listening', '02 Predicting & Selective Listening', [dienTu, D.MC, D.MCN].join(', '), '', 'Thắp lửa', 'Đoán trước nội dung, chọn lọc thông tin nghe', 2],
    ['Listening', '03 Following the speech', [D.MAP, D.DIAG, D.FLOW, D.NOTE, D.FEAT].join(', '), '', 'Thắp lửa', 'Di chuyển theo mạch bài nói, không “lạc lối” khi nghe', 3],
    ['Listening', '04 Information retention', [D.MCN, D.FEAT, D.MC].join(', '), '', 'Thắp lửa', 'Nhớ những gì được nghe', 4],
    ['Listening', '05 Summarizing', [D.SUM, D.NOTE, D.FLOW].join(', '), '', 'Thắp lửa', 'Tóm tắt lại thông tin chính được nghe', 5],
    ['Listening', '06 Inferring', [D.MC, D.MCN, D.FEAT].join(', '), '', 'Thắp lửa', 'Nhận diện thông tin ẩn trong bài', 6],
    ['Listening', '07 Gap filling', dienTu, '', 'Thắp lửa', 'Dạng điền từ: form, note, table', 7],
    ['Listening', '08 Multiple choice', [D.MC, D.MCN].join(', '), '', 'Thắp lửa', 'Dạng trắc nghiệm, né đáp án bẫy', 8],
    ['Listening', '09 Matching', [D.FEAT, D.MAP, D.DIAG].join(', '), '', 'Thắp lửa', 'Dạng nối thông tin', 9],
    ['Listening', '10 Common mistakes', dienTu, '', 'Thắp lửa', 'Các lỗi khiến các em dễ mất điểm oan (chính tả, số ít / số nhiều, quá số từ)', 10],
    ['Listening', 'Sorting options · sàng lọc thông tin sai', [D.MC, D.MCN, D.FEAT].join(', '), '', 'Bùng cháy', 'Buổi 03 · loại phương án sai', 11],
    ['Listening', 'Part 3: Discussion listening', '', '3', 'Bùng cháy', 'Buổi 07 · nghe thảo luận nhiều người', 12],
    ['Listening', 'Part 4: Lecture listening', '', '4', 'Bùng cháy', 'Buổi 11 · nghe bài giảng một người', 13],
    ['Reading', '11 Keywording', [D.TFNG, D.YNNG, D.SENT, D.SUM, D.NOTE, D.TAB, D.FLOW, D.SHORT, D.MC].join(', '), '', 'Thắp lửa', 'Nhận diện tín hiệu đọc, xác định nhanh và phân loại từ khóa', 11],
    ['Reading', '12 Locating information', [D.INFO, D.SUM, D.NOTE, D.TAB, D.FLOW, D.SENT, D.SHORT, D.DIAG].join(', '), '', 'Thắp lửa', 'Tìm vị trí thông tin, nhận diện paraphrase, câu hỏi Linear / Nonlinear', 12],
    ['Reading', '13 Meaning guessing / inference', [D.YNNG, D.MC, D.SUM].join(', '), '', 'Thắp lửa', 'Phán đoán nghĩa từ mới', 13],
    ['Reading', '14 Sentence simplifying', [D.TFNG, D.YNNG, D.END, D.SENT].join(', '), '', 'Thắp lửa', 'Tinh gọn câu văn, tách chính phụ trong câu / đoạn', 14],
    ['Reading', '15 Transition words', [D.HEAD, D.INFO, D.END].join(', '), '', 'Thắp lửa', 'Nhận diện liên kết giữa các câu qua từ chuyển nghĩa', 15],
    ['Reading', '16 Question - text matching', [D.TFNG, D.YNNG, D.MC, D.MCN, D.FEAT].join(', '), '', 'Thắp lửa', 'So sánh câu hỏi và nội dung đọc', 16],
    ['Reading', '17 Trap spotting', [D.TFNG, D.YNNG, D.MC, D.MCN].join(', '), '', 'Thắp lửa', 'Nhận diện bẫy hay gặp và chọn đáp án tốt hơn', 17],
    ['Reading', 'Linear questions', [D.TFNG, D.YNNG, D.MC, D.SENT, D.SHORT, D.NOTE, D.TAB, D.FLOW, D.DIAG].join(', '), '', 'Bùng cháy', 'Buổi 04 · câu hỏi theo thứ tự bài đọc', 18],
    ['Reading', 'Nonlinear questions (matching types)', [D.HEAD, D.INFO, D.FEAT, D.END, D.SUM, D.MCN].join(', '), '', 'Bùng cháy', 'Buổi 08, 12 · câu hỏi không theo thứ tự', 19],
  ];
}
function setupKyNang_(ss) {
  const sh = ensureSheet_(ss, NL_CFG.SHEET_KN, HEADERS.KyNangBoTro);
  ensureHeaders_(sh, HEADERS.KyNangBoTro);
  const hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  // trang trống hoặc vẫn là 6 dòng ví dụ của bản 4.0 → nạp bộ kỹ năng theo lộ trình
  const cu = sh.getLastRow() > 1 ? readTable_(NL_CFG.SHEET_KN) : [];
  const laViDu = cu.length && cu.every(function (r) { return /^Ví dụ/.test(norm_(r.MoTa)); });
  if (!cu.length || laViDu) {
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, hdr.length).clearContent();
    const mau = kyNangMau_();
    const ten = ['KyNang', 'TenKyNang', 'DangBai', 'Phan', 'Khoa', 'MoTa', 'ThuTu'];
    sh.getRange(2, 1, mau.length, hdr.length).setValues(mau.map(function (r) { return hdr.map(function (h) { const i = ten.indexOf(h); return i > -1 ? r[i] : ''; }); }));
    sh.setColumnWidth(hdr.indexOf('TenKyNang') + 1, 280); sh.setColumnWidth(hdr.indexOf('DangBai') + 1, 420); sh.setColumnWidth(hdr.indexOf('MoTa') + 1, 360);
  }
  datKiemTra_(sh, 'KyNang', ['Listening', 'Reading']);
  const c = hdr.indexOf('DangBai') + 1;
  if (c) sh.getRange(1, c).setNote('Các dạng bài thuộc kỹ năng này, cách nhau dấu phẩy. Để trống = mọi dạng. Tên dạng:\n' + Object.keys(NL.DANG).map(function (k) { return NL.DANG[k]; }).join('\n'));
  const cp = hdr.indexOf('Phan') + 1;
  if (cp) sh.getRange(1, cp).setNote('Chỉ áp cho Section / Passage số mấy, VD: 3  hoặc  3,4. Để trống = mọi phần.');
  const ck = hdr.indexOf('Khoa') + 1;
  if (ck) sh.getRange(1, ck).setNote('Chỉ hiện với đề trong folder khóa này (Nhóm lửa / Thắp lửa / Bùng cháy, nhiều khóa cách dấu phẩy). Để trống = mọi khóa.');
}
function bangKyNang_() {
  const out = { Listening: [], Reading: [] };
  try {
    readTable_(NL_CFG.SHEET_KN).forEach(function (r) {
      const loai = /listen/i.test(r.KyNang) ? 'Listening' : /read/i.test(r.KyNang) ? 'Reading' : '';
      const ten = norm_(r.TenKyNang);
      if (!loai || !ten) return;
      const dang = norm_(r.DangBai).split(/[,;\n]/).map(function (x) {
        x = x.trim(); const k = Object.keys(NL.DANG).find(function (c) { return c.toLowerCase() === x.toLowerCase() || NL.DANG[c].toLowerCase() === x.toLowerCase(); });
        return k ? NL.DANG[k] : x;
      }).filter(Boolean);
      const phan = String(r.Phan == null ? '' : r.Phan).split(/[,;\s]+/).map(Number).filter(Boolean);
      out[loai].push({ ten: ten, dang: dang, phan: phan, khoa: dsKhoa_(r.Khoa), moTa: norm_(r.MoTa), thuTu: Number(r.ThuTu) || 99 });
    });
  } catch (e) { }
  out.Listening.sort(function (a, b) { return a.thuTu - b.thuTu; });
  out.Reading.sort(function (a, b) { return a.thuTu - b.thuTu; });
  return out;
}
/** gắn kỹ năng cho từng nhóm câu: kỹ năng ghi trong file được ưu tiên, nếu không thì theo bảng KyNangBoTro */
function ganKyNang_(tt, bang, khoa) {
  const ds = (bang[tt.loai] || []).filter(function (k) { return !k.khoa.length || !khoa || k.khoa.indexOf(khoa) > -1; });
  tt.thuTuKN = {}; tt.moTaKN = {};
  ds.forEach(function (k, i) { tt.thuTuKN[k.ten] = i; if (k.moTa) tt.moTaKN[k.ten] = k.moTa; });
  tt.phan.forEach(function (p) {
    p.nhom.forEach(function (g) {
      if (g.kyNang && g.kyNang.length) return;
      g.kyNang = ds.filter(function (k) { return (!k.dang.length || k.dang.indexOf(g.dang) > -1) && (!k.phan.length || k.phan.indexOf(p.so) > -1); }).map(function (k) { return k.ten; });
    });
  });
  return tt;
}

/* ---------- học viên: lấy đề ---------- */
function timDeNL_(ma, hs) {
  const r = dongKho_(function (x) { return laNL_(norm_(x.Loai)) && khopMa_(x, ma); }, hs, ma);
  if (!r) throw new Error('Không tìm thấy đề ' + ma + '.');
  if (!laTrue_(r.Mo)) throw new Error('Đề ' + ma + ' đã đóng.');
  if (hs && hs.khoa.indexOf(r.Khoa) === -1) throw new Error('Đề này không thuộc khóa của em.');
  if (!norm_(r.Cache)) throw new Error('Đề ' + ma + ' đang lỗi, em báo thầy nhé.');
  const de = docCacheNL_(norm_(r.Cache));
  de.khoa = r.Khoa; de.maKho = norm_(r.MaDe);
  return de;
}
/** phạm vi: 'FULL' | 'P2' | 'P2G1' */
function phamViNL_(de, pv) {
  pv = String(pv || 'FULL').toUpperCase();
  const m = pv.match(/^P(\d)(?:G(\d+))?$/);
  if (pv !== 'FULL' && !m) throw new Error('Phạm vi không hợp lệ.');
  const phan = de.phan.filter(function (p) { return pv === 'FULL' || p.so === +m[1]; });
  if (!phan.length) throw new Error('Không có phần này trong đề.');
  const nhom = [];
  phan.forEach(function (p) { p.nhom.forEach(function (g) { if (!m || !m[2] || g.id === pv) nhom.push(g); }); });
  if (!nhom.length) throw new Error('Không có nhóm câu này trong đề.');
  const kieu = pv === 'FULL' ? 'full' : m[2] ? 'nhom' : 'phan';
  return { pv: pv, kieu: kieu, phan: phan, nhom: nhom };
}
function tenPhamVi_(de, v) {
  if (v.kieu === 'full') return 'Full test';
  const p = v.phan[0];
  if (v.kieu === 'phan') return p.ten;
  const g = v.nhom[0];
  return p.ten + ' · Câu ' + g.tu + (g.den > g.tu ? '–' + g.den : '') + ' · ' + g.dang;
}
function getRL(maHS, pin, ma, pv) {
  const hs = auth_(maHS, pin);
  const de = timDeNL_(ma, hs);
  return getRLNoiBo_(de, phamViNL_(de, pv));
}
/** Nghe audio của đề (khi file không chia sẻ công khai) */
function ngheDe(maHS, pin, ma, id) {
  const hs = auth_(maHS, pin);
  const de = timDeNL_(ma, hs);
  if ((de.audioId || []).indexOf(String(id)) === -1) throw new Error('File nghe này không thuộc đề.');
  const f = DriveApp.getFileById(String(id));
  if (f.getSize() > NL_CFG.AUDIO_TOI_DA_MB * 1024 * 1024) throw new Error('File nghe quá lớn để tải qua máy chủ — thầy chia sẻ file ở chế độ "Bất kỳ ai có đường liên kết" nhé.');
  const b = f.getBlob();
  return { ten: f.getName(), mime: b.getContentType() || 'audio/mpeg', b64: Utilities.base64Encode(b.getBytes()) };
}

/* ---------- học viên: nộp & chấm ---------- */
function ketQuaNL_(de, v, traLoi) {
  const r = nlCham_(de, v.nhom, traLoi || {});
  const band = v.kieu === 'full' ? nlBand_(de.loaiBand, r.dung, r.tong) : null;
  // bằng chứng: thầy ghi trong đáp án, nếu không có thì tự tìm đáp án chữ trong bài đọc / transcript
  const bangChung = {};
  v.phan.forEach(function (p) {
    const nguon = de.loai === 'Reading' ? p.baiDoc : p.transcript;
    const ds = [];
    p.nhom.forEach(function (g) { g.o.forEach(function (o) { const muc = de.dapAn[o.n]; if (muc) ds.push({ n: o.n, bc: muc.bc, kieu: nlKieu_(muc).kieu, dung: nlKieu_(muc).dung }); }); });
    const t = nlTimBangChung_(nguon || [], ds);
    Object.keys(t).forEach(function (n) { bangChung[n] = t[n]; });
  });
  return {
    kq: r.kq, dung: r.dung, tong: r.tong, band: band, theoDang: r.theoDang, bangChung: bangChung,
    phan: v.phan.map(function (p) { return { so: p.so, transcript: p.transcript || [], baiDoc: de.loai === 'Listening' ? [] : null }; }),
  };
}
function submitRL(maHS, pin, maPv, traLoi, giayLam) {
  const hs = auth_(maHS, pin);
  const cat = String(maPv).lastIndexOf('/');
  const de = timDeNL_(String(maPv).slice(0, cat), hs);
  const v = phamViNL_(de, String(maPv).slice(cat + 1));
  const kq = ketQuaNL_(de, v, traLoi);
  const now = new Date();
  const maBai = Utilities.getUuid().slice(0, 8);
  ghiBaiNop_({
    ThoiGianNop: now, MaHS: hs.maHS, HoTen: hs.hoTen, Lop: hs.lop, Khoa: de.khoa, MaDe: de.maKho + '/' + v.pv,
    Loai: de.loai, Phan: tenPhamVi_(de, v), SoTu_ThoiLuong: kq.dung + '/' + kq.tong + ' câu', ThoiGianLam: phutGiay_(giayLam),
    TrangThai: 'Đã chấm', Diem: kq.band != null ? String(kq.band) : kq.dung + '/' + kq.tong, MaBai: maBai,
    DangCau: JSON.stringify(kq.theoDang), TraLoi: JSON.stringify(traLoi || {}).slice(0, 45000),
  });
  kq.maBai = maBai;
  return kq;
}
/** Xem lại bài nghe / đọc đã nộp */
function xemRL(maHS, pin, maBai) {
  const hs = auth_(maHS, pin);
  return xemRLNoiBo_(timBai_(maBai, hs.maHS));
}
function thayXemRL(ma, pin, maBai) {
  authThay_(ma, pin);
  return xemRLNoiBo_(timBai_(maBai));
}
function xemRLNoiBo_(r) {
  const ma = norm_(r.MaDe), cat = ma.lastIndexOf('/');
  const de = timDeNL_(ma.slice(0, cat), null);
  const v = phamViNL_(de, ma.slice(cat + 1));
  let traLoi = {};
  try { traLoi = JSON.parse(norm_(r.TraLoi) || '{}'); } catch (e) { }
  const bai = getRLNoiBo_(de, v);
  const kq = ketQuaNL_(de, v, traLoi);
  return { de: bai, kq: kq, traLoi: traLoi, t: thoiGian_(r.ThoiGianNop), thoiGianLam: norm_(r.ThoiGianLam) };
}
function getRLNoiBo_(de, v) {
  const nhomId = v.nhom.map(function (g) { return g.id; });
  const audio = [];
  if (de.loai === 'Listening') {
    const ids = de.audioId || [], cong = de.congKhai || [];
    const motFile = ids.filter(Boolean).length === 1 && ids[0];
    v.phan.forEach(function (p) {
      const i = p.so - 1;
      if (motFile) {
        const bd = (de.moc || [])[i], kt = (de.moc || [])[i + 1];
        audio.push({ so: p.so, id: ids[0], cong: !!cong[0], batDau: bd == null ? null : bd, ketThuc: kt == null ? null : kt });
      } else audio.push({ so: p.so, id: ids[i] || '', cong: !!cong[i], batDau: null, ketThuc: null });
    });
  }
  return {
    ma: de.maKho, ten: de.ten || de.maKho, loai: de.loai, loaiBand: de.loaiBand, pv: v.pv, kieu: v.kieu, tenPv: tenPhamVi_(de, v),
    soLanNghe: de.soLanNghe || 0, audio: audio,
    phan: v.phan.map(function (p) {
      return { so: p.so, ten: p.ten, chuDe: p.chuDe, baiDoc: de.loai === 'Reading' ? p.baiDoc : [], coTranscript: !!(p.transcript && p.transcript.length),
        nhom: p.nhom.filter(function (g) { return nhomId.indexOf(g.id) > -1; }).map(function (g) {
          return { id: g.id, tu: g.tu, den: g.den, dang: g.dang, blocks: g.blocks, o: g.o };
        }) };
    }),
  };
}

/** Củi bài nghe / đọc: theo tỷ lệ đúng (luyện phần) hoặc band (Full test). */
function cuiNL_(r) {
  const m = r.kq.match(/(\d+)\s*\/\s*(\d+)/);
  if (!m) return { cui: 0, diem: null, lyDo: '' };
  const dung = +m[1], tong = +m[2] || 1, tl = dung / tong;
  if (/^full/i.test(r.phan)) {
    const band = soDiem_(r.diem);
    if (tl < NL_CFG.FULL_TOI_THIEU) return { cui: 0, diem: band, lyDo: 'Full test cần đúng từ ' + Math.round(NL_CFG.FULL_TOI_THIEU * 40) + '/40 câu mới được tính củi. Làm lại nghiêm túc nhé!' };
    const muc = NL_CFG.CUI_FULL.find(function (x) { return band != null && band >= x[0]; });
    return { cui: muc ? muc[1] : 0, diem: band, lyDo: '' };
  }
  const nhom = /·\s*Câu/.test(r.phan) || /G\d+$/i.test(r.maDe);
  const muc = NL_CFG.CUI_PHAN.find(function (x) { return tl >= x[0] - 1e-9; });
  if (!muc) return { cui: 0, diem: tl, lyDo: 'Bài nghe / đọc cần đúng từ 50% mới được tính củi. Làm lại nhé!' };
  return { cui: nhom ? Math.round(muc[1] / 2) : muc[1], diem: tl, lyDo: '' };
}
function thayNgheDe(ma, pin, maDe, id) {
  authThay_(ma, pin);
  const de = timDeNL_(maDe, null);
  if ((de.audioId || []).indexOf(String(id)) === -1) throw new Error('File nghe này không thuộc đề.');
  const f = DriveApp.getFileById(String(id));
  if (f.getSize() > NL_CFG.AUDIO_TOI_DA_MB * 1024 * 1024) throw new Error('File nghe quá lớn.');
  const b = f.getBlob();
  return { ten: f.getName(), mime: b.getContentType() || 'audio/mpeg', b64: Utilities.base64Encode(b.getBytes()) };
}

/* ---------- đáp án dạng ảnh: nhận chữ bằng OCR của Google Drive ---------- */
function ocrDapAn_(els) {
  let trongDapAn = false, so = 0;
  const out = [];
  els.forEach(function (e) {
    if (e.k === 'h1') trongDapAn = /^ĐÁP ÁN/i.test(String(e.t || '').trim());
    if (trongDapAn && e.k === 'img' && e.src) {
      let t = '';
      try { t = ocrAnh_(e.src); } catch (err) { console.error(err); }
      if (t) {
        so++;
        t.split(/\r?\n/).forEach(function (dong) { dong = dong.trim(); if (dong) out.push({ k: 'p', r: [{ t: dong }] }); });
        return;
      }
    }
    out.push(e);
  });
  return { els: out, so: so };
}
function ocrAnh_(dataUri) {
  if (typeof Drive === 'undefined') return '';
  const m = String(dataUri).match(/^data:([^;]+);base64,(.*)$/);
  if (!m) return '';
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'dap-an.png');
  let f;
  if (typeof Drive.Files.create === 'function') f = Drive.Files.create({ name: 'ocr-dap-an', mimeType: MimeType.GOOGLE_DOCS }, blob, { ocrLanguage: 'vi' });
  else f = Drive.Files.insert({ title: 'ocr-dap-an', mimeType: MimeType.GOOGLE_DOCS }, blob, { ocr: true, ocrLanguage: 'vi' });
  try { return moDocCoThuLai_(f.id, false).getBody().getText(); }
  finally { try { DriveApp.getFileById(f.id).setTrashed(true); } catch (e) { } }
}

