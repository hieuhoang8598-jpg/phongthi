/* ============================ ĐỀ WRITING / SPEAKING TỪ FILE WORD (2.5) ============================
 * Mẫu file (Mau_4a_Writing / Mau_4b_Speaking):
 *   Heading 1: "<Mã bài> <Tên bộ đề> – Writing"   (hoặc – Speaking)
 *   Heading 2: "Đề 1 – Writing Task 1: <tiêu đề>"  (Task 1 / Task 2 / Full · Speaking Part 1 / Part 2 / Part 3 / Full)
 *     các dòng tùy chọn ngay dưới: "Thời gian: 20 phút", "Chủ đề: …", "Số từ tối thiểu: 150"
 *     rồi đề bài (chữ, ảnh biểu đồ, bảng). Speaking: mỗi đoạn là một câu hỏi; Part 2: cả đoạn là một cue card.
 *     Đề Full: tách phần bằng một dòng / tiêu đề nhỏ "Task 1", "Task 2" hoặc "Part 1", "Part 2", "Part 3".
 *   Heading 2 cuối: "Gợi ý chấm (giáo viên)", dưới đó "Đề 1", "Đề 2"… → chỉ thầy xem, không gửi cho học viên.
 * Chỉ đọc kiểu file này ở Sheet đã khai báo Supabase (web mới); Sheet thật giữ nguyên cách cũ.
 */
const WS_CFG = {
  BAN_DOC: 1,
  PHUT_MAC_DINH: { 'Task 1': 20, 'Task 2': 40, 'Writing Full': 60, 'Part 1': 5, 'Part 2': 4, 'Part 3': 5, 'Speaking Full': 14 },
  SO_TU_MAC_DINH: { 'Task 1': 150, 'Task 2': 250 },
  GIAY_MOI_CAU: { 'Part 1': 40, 'Part 2': 120, 'Part 3': 60 }, // Part 1 tối đa 40 giây / câu (thầy chốt 05/12)
  GIAY_CHUAN_BI_PART2: 60,
};
const WS_RE_DE = /^Đề\s*(\d+)\s*[–—-]\s*(Writing|Speaking)\b\s*(Task\s*[12]|Part\s*[123]|Full)?\s*[:.–—-]?\s*(.*)$/i;

function laFileWS_(els) {
  return els.some(function (e) {
    return (e.k === 'h1' && /[–—-]\s*(Writing|Speaking)\s*$/i.test(e.t)) || (e.k === 'h2' && WS_RE_DE.test(e.t));
  });
}

function wsHoa_(s) { s = String(s || '').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }
function wsPhan_(s) { // "task 1" → "Task 1", "part  2" → "Part 2", "full" → "Full"
  const m = String(s || '').match(/(task|part)\s*([123])/i);
  return m ? wsHoa_(m[1]) + ' ' + m[2] : /full/i.test(s || '') ? 'Full' : '';
}

/** els (từ docElsNL_) → { loai, ma, ten, de: [...], goiY: { soDe: [khối] }, soCau, loi } */
function phanTichWS_(els) {
  const kq = { loai: '', ma: '', ten: '', de: [], goiY: {}, soCau: 0, loi: [], ban: WS_CFG.BAN_DOC };
  let cur = null, trongGoiY = false, deGoiY = 0;
  const themGoiY = function (khoi) { (kq.goiY[deGoiY] = kq.goiY[deGoiY] || []).push(khoi); };

  els.forEach(function (e) {
    if (e.k === 'h1') {
      const m = e.t.match(/^(\S+)\s+(.*?)\s*[–—-]\s*(Writing|Speaking)\s*$/i);
      if (m) { kq.ma = m[1]; kq.ten = m[2]; kq.loai = wsHoa_(m[3]); } else if (!kq.ten) kq.ten = e.t;
      return;
    }
    if (e.k === 'h2') {
      if (/^Gợi ý chấm/i.test(e.t)) { trongGoiY = true; cur = null; deGoiY = 0; return; }
      if (trongGoiY) {
        const g = e.t.match(/^Đề\s*(\d+)\s*$/i);
        if (g) deGoiY = Number(g[1]); else themGoiY({ k: 'h', t: e.t });
        return;
      }
      const m = e.t.match(WS_RE_DE);
      if (m) {
        cur = { so: Number(m[1]), kyNang: wsHoa_(m[2]), phan: wsPhan_(m[3]), tieuDe: norm_(m[4]), thoiGian: 0, chuDe: '', soTu: 0, noiDung: [] };
        kq.de.push(cur);
        return;
      }
      if (cur) cur.noiDung.push({ k: 'h', t: e.t }); // tiêu đề nhỏ trong đề (VD "Part 2" của đề Full)
      return;
    }
    if (trongGoiY) {
      if (e.k === 'p' || e.k === 'hint') themGoiY({ k: 'p', r: e.r });
      else if (e.k === 'img') themGoiY({ k: 'img', src: e.src });
      else if (e.k === 'tbl') themGoiY({ k: 'tbl', rows: e.rows });
      return;
    }
    if (!cur) return;
    if (e.k === 'p' || e.k === 'hint') {
      const t = norm_(nlText_(e.r));
      if (!t) return;
      let m;
      if ((m = t.match(/^Thời gian\s*:\s*(\d+)/i))) { cur.thoiGian = Number(m[1]); return; }
      if ((m = t.match(/^Chủ đề\s*:\s*(.+)$/i))) { cur.chuDe = m[1].trim(); return; }
      if ((m = t.match(/^Số từ(?: tối thiểu)?\s*:\s*(\d+)/i))) { cur.soTu = Number(m[1]); return; }
      if (/^(Task\s*[12]|Part\s*[123])$/i.test(t)) { cur.noiDung.push({ k: 'h', t: wsPhan_(t) }); return; }
      cur.noiDung.push({ k: 'p', r: e.r });
    } else if (e.k === 'img') cur.noiDung.push({ k: 'img', src: e.src });
    else if (e.k === 'tbl') cur.noiDung.push({ k: 'tbl', rows: e.rows });
  });

  if (!kq.de.length) throw new Error('Không thấy tiêu đề đề bài dạng "Đề 1 – Writing Task 1: …" (Heading 2). Thầy xem lại file mẫu Mau_4a / Mau_4b nhé.');
  const cacKyNang = kq.de.map(function (d) { return d.kyNang; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
  if (cacKyNang.length > 1) kq.loi.push('File trộn cả Writing và Speaking — mỗi file chỉ một kỹ năng.');
  kq.loai = kq.loai || cacKyNang[0];

  kq.de.forEach(function (d, i) {
    if (d.so !== i + 1) kq.loi.push('Đề ' + d.so + ': số thứ tự đề phải lần lượt 1, 2, 3…');
    if (!d.phan) kq.loi.push('Đề ' + d.so + ': chưa ghi rõ ' + (d.kyNang === 'Writing' ? 'Task 1 / Task 2 / Full' : 'Part 1 / Part 2 / Part 3 / Full') + '.');
    const khoa = d.phan === 'Full' ? d.kyNang + ' Full' : d.phan;
    if (!d.thoiGian) d.thoiGian = WS_CFG.PHUT_MAC_DINH[khoa] || 0;
    if (d.kyNang === 'Writing') {
      if (!d.soTu) d.soTu = WS_CFG.SO_TU_MAC_DINH[d.phan] || (d.phan === 'Full' ? 0 : 150);
      if (!d.noiDung.some(function (k) { return k.k === 'p'; })) kq.loi.push('Đề ' + d.so + ': chưa có nội dung đề bài.');
      if (d.phan === 'Task 1' && !d.noiDung.some(function (k) { return k.k === 'img' || k.k === 'tbl'; })) kq.loi.push('Đề ' + d.so + ' (Task 1): chưa thấy ảnh biểu đồ / bảng số liệu (ảnh phải nhỏ hơn 2,5 MB).');
    } else {
      d.cauHoi = wsCauHoi_(d);
      if (!d.cauHoi.length) kq.loi.push('Đề ' + d.so + ': chưa có câu hỏi nào.');
    }
  });
  kq.soCau = kq.de.length;
  return kq;
}

/** Speaking: tách câu hỏi. Part 1 / 3: mỗi đoạn một câu; Part 2: cả phần là một cue card. */
function wsCauHoi_(d) {
  const out = [];
  let part = d.phan === 'Full' ? '' : d.phan, the = null;
  d.noiDung.forEach(function (k) {
    if (k.k === 'h' && /^Part [123]$/.test(k.t)) { part = k.t; the = null; return; }
    if (k.k !== 'p') return;
    const p = part || 'Part 1';
    if (p === 'Part 2') {
      if (!the) { the = { part: p, giay: WS_CFG.GIAY_MOI_CAU[p], chuanBi: WS_CFG.GIAY_CHUAN_BI_PART2, dong: [] }; out.push(the); }
      the.dong.push(k.r);
    } else out.push({ part: p, giay: WS_CFG.GIAY_MOI_CAU[p] || 60, r: k.r });
  });
  out.forEach(function (c, i) { c.n = i + 1; });
  return out;
}

function tomTatWS_(de) {
  return { ban: WS_CFG.BAN_DOC, loai: de.loai, ma: de.ma, ten: de.ten, soCau: de.soCau,
    thoiGian: de.de.reduce(function (s, d) { return s + (d.thoiGian || 0); }, 0),
    de: de.de.map(function (d) {
      return { so: d.so, phan: d.phan, tieuDe: d.tieuDe, chuDe: d.chuDe, thoiGian: d.thoiGian, soTu: d.soTu || 0, soCau: d.cauHoi ? d.cauHoi.length : 0 };
    }) };
}
function laWS_(loai) { return loai === 'Writing' || loai === 'Speaking'; }

/** Ảnh trong đề (data: URI) → R2. Trả danh sách khóa; ảnh được thay bằng { r2 }. Chưa khai báo R2 thì giữ nguyên. */
function sbDayAnhR2_(de, tienTo) {
  const c = sbR2Cfg_();
  const khoaDs = [];
  if (!c) return khoaDs;
  let i = 0;
  const xuLy = function (khoi) {
    if (khoi.k !== 'img' || !/^data:/.test(khoi.src || '')) return;
    const m = khoi.src.match(/^data:([^;]+);base64,(.*)$/);
    if (!m) return;
    const duoi = (m[1].split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/[^a-z0-9]/gi, '');
    const khoa = 'anh/' + tienTo + '-' + (i++) + '.' + duoi;
    try {
      const dau = { 'x-khoa-day': c.khoa };
      const hoi = UrlFetchApp.fetch(c.url + '/f/' + khoa, { method: 'get', headers: dau, muteHttpExceptions: true });
      const co = hoi.getResponseCode();
      if (co === 401) throw new Error('máy chủ tệp từ chối khóa: R2_KHOA_DAY trong Apps Script phải giống hệt GitHub Secrets');
      if (co === 404) {
        const r = UrlFetchApp.fetch(c.url + '/f/' + khoa, { method: 'put', headers: dau, contentType: m[1], payload: Utilities.base64Decode(m[2]), muteHttpExceptions: true });
        if (r.getResponseCode() !== 200) throw new Error('máy chủ tệp báo ' + r.getResponseCode());
      } else if (co !== 200) throw new Error('máy chủ tệp báo ' + co);
      delete khoi.src; khoi.r2 = khoa; khoaDs.push(khoa);
    } catch (e) { SB_LOI_R2.push('Ảnh ' + khoa + ': ' + e.message); }
  };
  (de.de || []).forEach(function (d) {
    d.noiDung.forEach(xuLy);
    d.noiDung.forEach(function (k) { if (k.k === 'tbl') k.rows.forEach(function (row) { row.forEach(function (cell) { cell.forEach(function (p) { if (p.img) { const kh = { k: 'img', src: p.img }; xuLy(kh); if (kh.r2) { delete p.img; p.r2 = kh.r2; } } }); }); }); });
  });
  Object.keys(de.goiY || {}).forEach(function (s) { de.goiY[s].forEach(xuLy); });
  return khoaDs;
}
