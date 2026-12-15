// Đọc file Word bài tập ngắn theo khuôn Mau_6_Grammar.docx (thầy chốt 09/12/2026). Hai loại, phân biệt bằng mã bài:
//  · mã G-<chủ điểm>-<số>: Ngữ pháp của Extra practice (chấm ngay từng câu, 3 mức)
//  · mã khác (VD TL-W01-HW): bài tập về nhà, chia Ex 1, Ex 2…, làm hết rồi nộp một lần (10/12/2026)
//
//  # G-ART-01 Mạo từ cơ bản – Grammar          (Heading 1: mã + tên + "– Grammar")
//  Chủ điểm: Mạo từ                             (Extra practice bắt buộc; mã G-ART-… cũng đủ)
//  Khóa gợi ý: Thắp lửa                         (tùy chọn)
//  ## Mức 1 – Understand / Mức 2 – Use / Mức 3 – Apply   (bài về nhà: "Ex 1 – …" cũng được)
//  Dòng chữ ngay dưới tiêu đề Ex, trước câu 1 = hướng dẫn của Ex (học viên thấy ở đầu Ex)
//  Hình / bảng số liệu đặt trước câu 1 = dùng chung cho cả Ex; đặt dưới một câu = của riêng câu đó (bài về nhà)
//  1. (Trắc nghiệm) She is ___ honest girl. A. a · B. an · C. the
//  1. (Nối) Câu hướng dẫn  + ngay dưới: bảng 2 cột xếp đúng cặp (dòng đầu in đậm = tiêu đề)
//  ## Đáp án (giáo viên)
//  ### Mức 1   + bảng: # | Đáp án | Chấp nhận thêm | Giải thích
//
// Kết quả: { ma, ten, loai: 'Bài tập', mon: 'Grammar', chuDe, tenChuDe, khoaGoiY, muc: [{ so, ten, hd, cau: [mục] }], soCau, loi: [], veNha }
// Mỗi mục câu giống hệt cách Apps Script cũ lưu bài tập Excel (03-kho-de.gs parseItem_), để dùng chung cách chấm.
import { maChuDe, chuDeTheoMa, MUC } from '../ngu-phap.js';
import { maChuDeU, chuDeUCo } from '../hieu-ielts.js';

const chu = (r) => (r || []).map((x) => x.t || '').join('');
const sach = (s) => String(s == null ? '' : s).replace(/[​-‍﻿⁠­]/g, '').replace(/ /g, ' ').replace(/[ \t]+/g, ' ').trim();
const khoa = (s) => sach(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export const chuanDA = (s) => String(s == null ? '' : s).normalize('NFC').toLowerCase()
  .replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim().replace(/[.!?]+$/, '').trim();

/** "(Trắc nghiệm)" → mã dạng. Gõ có dấu / không dấu / tiếng Anh đều được. */
const DANG = {
  tracnghiem: 'mcq', mcq: 'mcq', multiplechoice: 'mcq', chon: 'mcq',
  dungsai: 'tf', truefalse: 'tf', tf: 'tf',
  dien: 'fill', dientu: 'fill', gapfill: 'fill', fill: 'fill', chiadongtu: 'fill',
  sapxep: 'order', order: 'order', reorder: 'order',
  noi: 'match', match: 'match', matching: 'match',
  timloi: 'error', timloisai: 'error', error: 'error', errorcorrection: 'error',
  vietlai: 'rewrite', vietlaicau: 'rewrite', rewrite: 'rewrite',
  viet: 'write', write: 'write', ghiam: 'speak', speak: 'speak', doc: 'speak', docto: 'speak',
};
export const TEN_DANG = { mcq: 'Trắc nghiệm', tf: 'Đúng / Sai', fill: 'Điền từ', order: 'Sắp xếp', match: 'Nối', error: 'Tìm lỗi', rewrite: 'Viết lại câu', write: 'Viết', speak: 'Ghi âm' };
const RONG = /^(ø|Ø|∅|\(bỏ\)|\(bo\)|bỏ|-|–|—)$/i; // "không dùng từ nào" / "xóa phần này"

const RE_DUOI = /\s*[–—-]\s*(Grammar|Ngữ pháp|Homework|Bài tập|Understanding)\s*$/i;
const RE_LT = /^(Lý thuyết|Ly thuyet|Theory|Bài học|Lesson)\b/i; // phần Lý thuyết của bài IELTS understanding
/** File này có phải bài tập ngắn không (Heading 1 kết thúc bằng "– Grammar" hoặc "– Homework") */
export function laFileBT(els) {
  const h1 = els.find((e) => e.k === 'h1');
  return !!h1 && RE_DUOI.test(h1.t);
}

/** Bảng Word → bảng chữ để hiện cho học viên */
const bangChu = (rows) => ({ k: 'tbl', rows: rows.map((row) => row.map((ps) => ps.map((p) => chu(p.r)).join('\n').trim())) });

/** Tách "A. a · B. an · C. the" ra khỏi câu hỏi → [câu, [lựa chọn]] */
function tachLuaChon(s) {
  const re = /(?:^|\s|·)\(?([A-H])[.)]\s+/g;
  const vt = []; let m, can = 0;
  while ((m = re.exec(s))) { if (m[1].charCodeAt(0) - 65 === can) { vt.push({ i: m.index + (m[0].match(/^[\s·]/) ? 1 : 0), dau: m.index + m[0].length }); can++; } }
  if (vt.length < 2) return [s, []];
  const opts = vt.map((v, k) => sach(s.slice(v.dau, k + 1 < vt.length ? vt[k + 1].i : undefined).replace(/\s*·\s*$/, '')));
  return [sach(s.slice(0, vt[0].i).replace(/\s*·\s*$/, '')), opts];
}

const thanhPhan = (s) => String(s).split(/\s*\|\s*|\n/).map(sach).filter(Boolean);
const cacCach = (s) => String(s).split(/\s*\/\s*|\n/).map(sach).filter(Boolean);
const cacCau = (s) => String(s).split(/\n|\s+\/\s+/).map(sach).filter(Boolean); // câu trọn vẹn: chỉ tách theo dòng hoặc " / "

export function docBaiTap(els) {
  const loi = [];
  const h1 = els.find((e) => e.k === 'h1');
  const hieu = /Understanding\s*$/i.test(sach(h1 ? h1.t : '')); // IELTS understanding: có Lý thuyết + hình trong câu hỏi
  const tieuDe = sach(h1 ? h1.t : '').replace(RE_DUOI, '');
  const ma = (tieuDe.match(/^([A-Za-z0-9][A-Za-z0-9._-]*)/) || [])[1] || '';
  const ten = sach(tieuDe.slice(ma.length)) || ma;
  const kq = { ma, ten, loai: 'Bài tập', mon: hieu ? 'Understanding' : 'Grammar', chuDe: '', tenChuDe: '', khoaGoiY: '', muc: [], soCau: 0, loi, veNha: !hieu && !/^G-/i.test(ma) };
  if (hieu) kq.lyThuyet = [];
  const coHinh0 = kq.veNha || hieu; // bài nhận hình / bảng trong câu hỏi
  const M = kq.veNha ? 'Ex ' : 'Mức ';

  // 1) chia phần: trước mức đầu tiên (thông tin) · các mức · đáp án
  let vung = 'dau', muc = null, mucDA = null, cauCuoi = null;
  const dapAn = {}; // so mức → [{ n, da, them, gt }]
  const moMuc = (t) => {
    const m = t.match(/^(?:Mức|Muc|Level|Ex|Bài|Phần)\s*(\d+)\s*[–—:.-]?\s*(.*)$/i);
    if (!m) return null;
    const so = Number(m[1]);
    return { so, ten: sach(m[2]) || (kq.veNha ? '' : MUC[so - 1] || ('Mức ' + so)) };
  };
  for (const e of els) {
    if (e.k === 'h1') continue;
    if (vung === 'lt' && e.k === 'h2' && e.cap === 3) { kq.lyThuyet.push({ k: 'h', t: sach(e.t) }); continue; } // tiêu đề nhỏ trong Lý thuyết
    if (e.k === 'h2' && hieu && vung !== 'da' && RE_LT.test(sach(e.t))) { vung = 'lt'; continue; }
    if (vung === 'lt' && e.k !== 'h2') { khoiLT(kq.lyThuyet, e); continue; }
    if (e.k === 'h2') {
      if (/^Đáp án|^Dap an|^Answer/i.test(e.t)) { vung = 'da'; mucDA = null; cauCuoi = null; continue; }
      const mm = moMuc(e.t);
      if (vung === 'da') { mucDA = mm ? mm.so : null; if (!mm) loi.push('Tiêu đề "' + e.t + '" trong phần Đáp án phải là "' + M + '1", "' + M + '2"…'); continue; }
      if (mm) { if (kq.muc.some((x) => x.so === mm.so)) loi.push('Có hai phần cùng số ' + M + mm.so + ', thầy đánh số lại nhé.');
        muc = { so: mm.so, ten: mm.ten, hd: '', khoi: [], cau: [] }; kq.muc.push(muc); vung = 'muc'; cauCuoi = null; continue;
      }
      loi.push('Tiêu đề "' + e.t + '" không phải "' + M + '<số> – …", web bỏ qua phần này.');
      vung = 'bo'; continue;
    }
    if (vung === 'dau') {
      if (e.k !== 'p') continue;
      const t = sach(chu(e.r));
      let m;
      if ((m = t.match(/^Chủ điểm\s*:\s*(.+)$/i))) kq.tenChuDe = sach(m[1]);
      else if ((m = t.match(/^Khóa gợi ý\s*:\s*(.+)$/i))) kq.khoaGoiY = sach(m[1]);
      continue;
    }
    if (vung === 'muc') {
      if (e.k === 'p') {
        const t = sach(chu(e.r));
        if (!t) continue;
        const coSo = e.dso || /^\d+[.)]\s+/.test(t);
        if (coSo) {
          const t2 = t.replace(/^\d+[.)]\s+/, '');
          const mD = t2.match(/^\(([^)]+)\)\s*(.*)$/);
          const dang = mD ? DANG[khoa(mD[1]).replace(/[^a-z]/g, '')] : null;
          cauCuoi = { n: muc.cau.length + 1, t: dang || '', q: mD ? sach(mD[2]) : t2, bang: null, khoi: [], dangGoc: mD ? mD[1] : '' };
          muc.cau.push(cauCuoi);
        } else if (cauCuoi && !cauCuoi.bang) cauCuoi.q = sach(cauCuoi.q + '\n' + t); // dòng xuống thêm của câu (VD các lựa chọn ở dòng riêng)
        else if (!cauCuoi) { muc.hd = muc.hd ? muc.hd + '\n' + t : t; muc.khoi.push({ k: 'p', t }); } // hướng dẫn của Ex, trước câu 1
        continue;
      }
      if (e.k === 'hint' && coHinh0 && !cauCuoi) { const t = sach(e.t); if (t) { muc.hd = muc.hd ? muc.hd + '\n' + t : t; muc.khoi.push({ k: 'p', t }); } continue; } // khung hướng dẫn 1 ô
      if (e.k === 'tbl' && cauCuoi && cauCuoi.t === 'match' && !cauCuoi.bang) { cauCuoi.bang = e.rows; continue; }
      if (e.k === 'tbl') { (cauCuoi || muc).khoi.push(bangChu(e.rows)); continue; }
      if (e.k === 'img') { (cauCuoi || muc).khoi.push({ k: 'img', src: e.src }); continue; }
      continue;
    }
    if (vung === 'da' && e.k === 'tbl') {
      const rows = e.rows.map((row) => row.map((ps) => ps.map((p) => chu(p.r)).join('\n').trim()));
      if (!rows.length) continue;
      const dau = rows[0].map((x) => khoa(x));
      const cot = (re) => dau.findIndex((x) => re.test(x));
      const cSo = Math.max(0, cot(/^(#|so|cau|stt|no)/)), cDA = cot(/^dap an|^answer/), cThem = cot(/^chap nhan|^accept/), cGT = cot(/^giai thich|^explain/);
      if (cDA < 0) { loi.push('Bảng đáp án ' + (mucDA ? M + mucDA : '') + ' thiếu cột "Đáp án".'); continue; }
      const so = mucDA || (kq.muc.length === 1 ? kq.muc[0].so : null);
      if (!so) { loi.push('Bảng đáp án chưa có tiêu đề "' + M + '…" ở trên.'); continue; }
      dapAn[so] = dapAn[so] || [];
      rows.slice(1).forEach((r) => {
        const n = parseInt(r[cSo], 10);
        if (!n) return;
        dapAn[so].push({ n, da: r[cDA] || '', them: cThem > -1 ? r[cThem] || '' : '', gt: cGT > -1 ? sach(r[cGT] || '') : '' });
      });
    }
  }

  // 2) ghép đáp án vào từng câu
  kq.muc.forEach((m) => {
    const ds = dapAn[m.so] || [];
    const coHinh = m.khoi.some((k) => k.k !== 'p'); // chỉ có chữ thì dùng hd là đủ
    if (coHinh && !coHinh0) loi.push(M + m.so + ': có ảnh / bảng ở đầu mức, web chưa hiện trong bài Extra practice nên bỏ qua.');
    if (!coHinh || !coHinh0) delete m.khoi;
    if (!ds.length && m.cau.length) loi.push(M + m.so + ': chưa có bảng đáp án.');
    m.cau = m.cau.map((c) => {
      const tenCau = M + m.so + ' câu ' + c.n + ': ';
      const it = { n: c.n, t: c.t, q: c.q, pts: 1 };
      if (c.khoi.length) { if (coHinh0) it.khoi = c.khoi; else loi.push(tenCau + 'có ảnh / bảng, web chưa hiện trong bài Extra practice nên bỏ qua.'); }
      if (!c.t) { loi.push(tenCau + 'đầu câu thiếu dạng trong ngoặc, VD (Trắc nghiệm), (Điền), (Tìm lỗi).' + (c.dangGoc ? ' Web không hiểu "(' + c.dangGoc + ')".' : '')); return null; }
      if (kq.veNha && (c.t === 'write' || c.t === 'speak')) { loi.push(tenCau + 'dạng (' + c.dangGoc + ') cần thầy chấm, bài tập tự chấm chưa nhận. Thầy chuyển câu này sang file bài viết ngắn (– Writing) nhé.'); return null; }
      const da = ds.find((x) => x.n === c.n);
      if (da && da.gt) it.exp = da.gt;
      try {
        docMot(it, c, da);
      } catch (e) { loi.push(tenCau + e.message); return null; }
      return it;
    }).filter(Boolean);
    ds.filter((x) => !m.cau.some((c) => c.n === x.n)).forEach((x) => { if (x.n > m.cau.length) loi.push(M + m.so + ': bảng đáp án có câu ' + x.n + ' nhưng phần câu hỏi không có.'); });
  });
  kq.muc = kq.muc.filter((m) => m.cau.length);
  kq.soCau = kq.muc.reduce((s, m) => s + m.cau.length, 0);
  if (hieu) {
    kq.chuDe = maChuDeU(kq.ma);
    if (kq.chuDe && !kq.tenChuDe) kq.tenChuDe = (chuDeUCo(kq.chuDe) || {}).ten || '';
    while (kq.lyThuyet.length && kq.lyThuyet.at(-1).k === 'h') kq.lyThuyet.pop();
    if (!kq.lyThuyet.length) loi.push('Chưa có phần Lý thuyết (Heading 2 "Lý thuyết"). Em vẫn luyện được, nhưng không có bài đọc trước.');
    return kq;
  }
  kq.chuDe = maChuDe(kq.ma, kq.tenChuDe);
  if (kq.chuDe && !kq.tenChuDe) kq.tenChuDe = chuDeTheoMa(kq.chuDe).ten;
  return kq;
}

/** Một phần tử trong phần Lý thuyết → khối hiện cho em (giữ chữ đậm / nghiêng, gạch đầu dòng, bảng, hình, khung ghi chú) */
function khoiLT(ds, e) {
  if (e.k === 'p') {
    const r = (e.r || []).filter((x) => x.t);
    if (!sach(chu(r))) return;
    const k = { k: 'p', r: r.map((x) => ({ t: x.t, ...(x.b ? { b: 1 } : {}), ...(x.i ? { i: 1 } : {}), ...(x.u ? { u: 1 } : {}) })) };
    if (e.gach) k.gach = e.gach; else if (e.dso) k.dso = e.dso;
    ds.push(k);
  } else if (e.k === 'hint' && sach(e.t)) ds.push({ k: 'hint', r: (e.r || []).map((x) => ({ t: x.t, ...(x.b ? { b: 1 } : {}), ...(x.i ? { i: 1 } : {}) })) });
  else if (e.k === 'img') ds.push({ k: 'img', src: e.src });
  else if (e.k === 'tbl') ds.push({ k: 'tbl', rows: e.rows.map((row) => row.map((ps) => (ps || []).map((p) => ({ r: (p.r || []).map((x) => ({ t: x.t, ...(x.b ? { b: 1 } : {}), ...(x.i ? { i: 1 } : {}) })), ...(p.img ? { img: p.img } : {}) })))) });
  else if (e.k === 'info') ds.push({ k: 'tbl', rows: e.rows.map((row) => row.map((t) => [{ r: [{ t }] }])) });
}

function docMot(it, c, da) {
  const can = (x) => { if (!x || !sach(x.da)) throw new Error('chưa có đáp án.'); };
  switch (it.t) {
    case 'mcq': case 'tf': {
      let q = it.q, opts = [];
      if (it.t === 'mcq') [q, opts] = tachLuaChon(it.q.replace(/\n/g, ' '));
      else opts = ['Đúng', 'Sai'];
      if (opts.length < 2) throw new Error('trắc nghiệm cần các lựa chọn dạng "A. … · B. … · C. …".');
      it.q = q; it.opts = opts; can(da);
      const a = sach(da.da);
      let idx = opts.findIndex((o) => chuanDA(o) === chuanDA(a));
      if (idx < 0) { const m = a.match(/^([A-Ha-h])(?:[.)]|$)/); if (m) idx = m[1].toUpperCase().charCodeAt(0) - 65; }
      if (idx < 0 && it.t === 'tf') { const k = khoa(a); if (['dung', 'd', 'true', 't'].includes(k)) idx = 0; if (['sai', 's', 'false', 'f'].includes(k)) idx = 1; }
      if (idx < 0 || idx >= opts.length) throw new Error('đáp án "' + a + '" không khớp lựa chọn nào.');
      it.ans = idx;
      break;
    }
    case 'fill': {
      const soCho = (it.q.match(/_{2,}/g) || []).length;
      if (!soCho) throw new Error('câu điền từ cần chỗ trống "___".');
      can(da);
      const chinh = thanhPhan(da.da), them = da.them ? String(da.them).split(/\s*\|\s*/) : [];
      if (chinh.length !== soCho) throw new Error('có ' + soCho + ' chỗ trống nhưng ' + chinh.length + ' đáp án (các chỗ trống cách nhau bằng |).');
      it.ans = chinh.map((x, k) => [...cacCach(x), ...cacCach(them[k] || '')].map((y) => (RONG.test(y) ? '' : y)));
      break;
    }
    case 'rewrite': {
      can(da);
      it.ans = [...cacCau(da.da), ...cacCau(da.them)];
      break;
    }
    case 'order': {
      can(da);
      it.chips = it.q.split(/\s+\/\s+|\s*\|\s*/).map(sach).filter(Boolean);
      if (it.chips.length < 2) throw new Error('các mảnh cần sắp xếp cách nhau bằng " / ".');
      it.q = '';
      it.ans = [...cacCau(da.da), ...cacCau(da.them)];
      break;
    }
    case 'error': {
      it.segs = [];
      it.q.replace(/\[([^\]]+)\]/g, (_, s) => { it.segs.push(sach(s)); return _; });
      if (it.segs.length < 2) throw new Error('đặt các phần cần xét trong ngoặc vuông, VD: She [go] to school [every] day.');
      can(da);
      const p = sach(da.da).split(/\s*(?:=>|->|→)\s*/);
      let idx = it.segs.findIndex((s) => chuanDA(s) === chuanDA(p[0]));
      if (idx < 0 && /^[A-Ha-h]$/.test(p[0])) idx = p[0].toUpperCase().charCodeAt(0) - 65;
      if (idx < 0 && /^\d+$/.test(p[0])) idx = Number(p[0]) - 1;
      if (idx < 0 || idx >= it.segs.length) throw new Error('phần sai "' + p[0] + '" không có trong ngoặc vuông.');
      it.ansSeg = idx;
      it.ansFix = p[1] != null ? [...cacCach(p[1]), ...cacCach(da.them)].map((y) => (RONG.test(y) ? '' : y)) : null;
      break;
    }
    case 'match': {
      const rows = (c.bang || []).filter((r) => r.length >= 2);
      if (!rows.length) throw new Error('câu Nối cần bảng 2 cột ngay dưới câu hỏi.');
      const chuO = (ps) => sach(ps.map((p) => chu(p.r)).join(' '));
      const inDam = (ps) => ps.length && ps.every((p) => !p.r.length || p.r.every((x) => x.b || !sach(x.t)));
      const than = rows.length > 2 && inDam(rows[0][0]) && inDam(rows[0][1]) ? rows.slice(1) : rows;
      it.left = than.map((r) => chuO(r[0])); it.right = than.map((r) => chuO(r[1]));
      if (it.left.length < 2 || it.left.some((x) => !x) || it.right.some((x) => !x)) throw new Error('bảng Nối cần ít nhất 2 dòng, ô không để trống.');
      break;
    }
    case 'write': it.lim = parseInt(da && da.da, 10) || 0; break;
    case 'speak': it.lim = parseInt(da && da.da, 10) || 60; break;
  }
}

/** Phần học viên được xem (không có đáp án). Xáo mảnh Sắp xếp và cột phải câu Nối một lần lúc tải lên. */
export function congKhaiBT(bt) {
  const tron = (a) => { const b = a.slice(); for (let lan = 0; lan < 4; lan++) { for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } if (b.join('\u0001') !== a.join('\u0001')) break; } return b; };
  return {
    ma: bt.ma, ten: bt.ten, loai: bt.loai, mon: bt.mon, chuDe: bt.chuDe, tenChuDe: bt.tenChuDe, ...(bt.veNha ? { veNha: true } : {}), ...(bt.anhR2 ? { anhR2: bt.anhR2 } : {}),
    ...(bt.lyThuyet ? { lyThuyet: bt.lyThuyet } : {}),
    // cả bài có câu đáp án "không dùng từ nào" → web nhắc chung, không chỉ đích danh câu nào
    coRong: bt.muc.some((m) => m.cau.some((it) => it.t === 'fill' && it.ans.some((a) => a.includes('')))),
    muc: bt.muc.map((m) => ({ so: m.so, ten: m.ten, ...(m.hd ? { hd: m.hd } : {}), ...(m.khoi ? { khoi: m.khoi } : {}), cau: m.cau.map((it) => {
      const p = { n: it.n, t: it.t, q: it.q, ...(it.khoi ? { khoi: it.khoi } : {}) };
      if (it.t === 'mcq' || it.t === 'tf') p.opts = it.opts;
      if (it.t === 'fill') p.soCho = it.ans.length;
      if (it.t === 'error') p.segs = it.segs;
      if (it.t === 'order') p.chips = tron(it.chips);
      if (it.t === 'match') { p.left = it.left; p.right = tron(it.right); }
      if (it.t === 'write' || it.t === 'speak') p.lim = it.lim;
      return p;
    }) })),
  };
}

/** Tóm tắt (danh sách đề đọc phần này, không tải cả đề) */
export const tomTatBT = (bt) => ({ mon: bt.mon, chuDe: bt.chuDe, tenChuDe: bt.tenChuDe, khoaGoiY: bt.khoaGoiY, ...(bt.veNha ? { veNha: true } : {}), ...(bt.lyThuyet && bt.lyThuyet.length ? { coLT: true } : {}),
  muc: bt.muc.map((m) => ({ so: m.so, ten: m.ten, soCau: m.cau.length, dang: [...new Set(m.cau.map((c) => c.t))] })) });
