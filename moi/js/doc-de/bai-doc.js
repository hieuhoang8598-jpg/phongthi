// Đọc file Word bài đọc mở rộng (Extra practice · Reading) theo khuôn Mau_8_Reading.docx (10/12/2026).
//
//  # RD-FOO-2-01 The coffee with an egg in it – Extensive reading   (RD-<chủ đề>-<mức 1–3>-<số>)
//  Chủ đề: Food            (tên hiện cho học viên)
//  Giới thiệu: …           (một câu ở thẻ bài)
//  ## Bài đọc              các đoạn chữ thường
//  ## Từ khó               bảng # | Từ | Loại từ | Nghĩa (EN) | Nghĩa (VI)
//  ## Câu hỏi              3 câu đánh số, (Trắc nghiệm) hoặc (Đúng/Sai)
//  ## Đáp án (giáo viên)   bảng # | Đáp án | Giải thích
//  ## Nguồn (giáo viên)    không bao giờ gửi cho học viên
//
// Kết quả: { ma, ten, loai: 'Bài tập', mon: 'Reading', chuDe: 'FOO', tenChuDe, mucDo, gioiThieu, doan: [chữ], soTu, tuKho: [{tu, loai, nghia, nghiaVi}],
//            muc: [{ so: 1, ten: 'Câu hỏi', cau }], nguon: [chữ], soCau, loi }
// Câu hỏi cùng dạng với bài Ngữ pháp (một "mức" duy nhất) nên máy chủ chấm bằng đúng kiem_cau / xong_muc.
import { docBaiTap, congKhaiBT } from './bai-tap.js';

const chu = (r) => (r || []).map((x) => x.t || '').join('');
const sach = (s) => String(s == null ? '' : s).replace(/[\u200b-\u200f\ufeff\u2060\u00ad]/g, '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
const khoa = (s) => sach(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

const RE_DUOI = /\s*[–—-]\s*(Extensive reading|Free reading|Đọc mở rộng)\s*$/i;
export const RE_MA_DOC = /^RD-([A-Z]{3})-([1-3])-(\d{1,3})$/i;
/** Khoảng số từ của bài đọc và của bảng Từ khó theo mức (HUONG-DAN-SOAN-BAI-DOC) */
export const MUC_DOC = { 1: { tu: [200, 300], kho: [3, 4] }, 2: { tu: [350, 450], kho: [4, 6] }, 3: { tu: [500, 700], kho: [5, 8] } };

/** Bài đọc mở rộng: Heading 1 kết thúc bằng "– Extensive reading", hoặc mã bắt đầu bằng RD- */
export function laFileDoc(els) {
  const h1 = els.find((e) => e.k === 'h1');
  return !!h1 && (RE_DUOI.test(h1.t) || /^RD-/i.test(sach(h1.t)));
}

export const demTu = (s) => (String(s).match(/[\p{L}\p{N}][\p{L}\p{N}'’.,-]*/gu) || []).length;

const thoat = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Các dạng chia có quy tắc của một từ: whip → whip, whips, whipped, whipping… */
function dangChia(tu) {
  const t = tu.toLowerCase(), ra = [t, t + 's', t + 'es', t + 'd', t + 'ed', t + 'ing', t + "'s", t + '’s'];
  if (/e$/.test(t)) ra.push(t.slice(0, -1) + 'ing');
  if (/[^aeiou]y$/.test(t)) ra.push(t.slice(0, -1) + 'ies', t.slice(0, -1) + 'ied');
  if (/[aeiou][bdgklmnprtvz]$/.test(t)) ra.push(t + t.at(-1) + 'ed', t + t.at(-1) + 'ing');
  return ra;
}
/** Biểu thức tìm một từ khó (cả cụm nhiều chữ) trong bài, kể cả dạng chia */
export function reTuKho(tu) {
  const ds = sach(tu).split(' ').filter(Boolean);
  if (!ds.length) return null;
  const dau = ds[0], cuoi = ds.at(-1);
  const nhom = (w) => '(?:' + dangChia(w).sort((a, b) => b.length - a.length).map(thoat).join('|') + ')';
  const than = ds.length === 1 ? nhom(dau) : [nhom(dau), ...ds.slice(1, -1).map((x) => thoat(x.toLowerCase())), nhom(cuoi)].join('\\s+');
  return new RegExp('(?<![\\p{L}\\p{N}])' + than + '(?![\\p{L}\\p{N}])', 'giu');
}

export function docBaiDoc(els) {
  const loi = [];
  const h1 = els.find((e) => e.k === 'h1');
  const tieuDe = sach(h1 ? h1.t : '').replace(RE_DUOI, '');
  const ma = (tieuDe.match(/^([A-Za-z0-9][A-Za-z0-9._-]*)/) || [])[1] || '';
  const m = ma.match(RE_MA_DOC);
  const kq = { ma, ten: sach(tieuDe.slice(ma.length)) || ma, loai: 'Bài tập', mon: 'Reading', chuDe: m ? m[1].toUpperCase() : '', tenChuDe: '', mucDo: m ? Number(m[2]) : 0,
    gioiThieu: '', doan: [], soTu: 0, tuKho: [], muc: [], nguon: [], soCau: 0, loi };

  // 1) chia phần theo Heading 2
  let vung = 'dau';
  const cauHoi = [], dapAn = [];
  let bangTu = null, coAnh = false;
  for (const e of els) {
    if (e.k === 'h1') continue;
    if (e.k === 'h2') {
      const t = khoa(e.t);
      vung = /^bai doc/.test(t) ? 'bai' : /^tu kho/.test(t) ? 'tu' : /^cau hoi/.test(t) ? 'cau' : /^dap an/.test(t) ? 'da' : /^nguon/.test(t) ? 'nguon' : 'bo';
      if (vung === 'bo') loi.push('Tiêu đề "' + e.t + '" không có trong khuôn, web bỏ qua phần này.');
      continue;
    }
    if (vung === 'cau') { cauHoi.push(e); continue; }
    if (vung === 'da') { dapAn.push(e); continue; }
    if (vung === 'tu') { if (e.k === 'tbl' && !bangTu) bangTu = e.rows; continue; }
    if (vung === 'bai' && e.k === 'img') coAnh = true;
    if (vung === 'bai' && e.k === 'tbl') loi.push('Bảng trong phần Bài đọc bị bỏ qua, bài đọc chỉ nhận chữ thường.');
    if (e.k !== 'p') continue;
    const t = sach(chu(e.r));
    if (!t) continue;
    let x;
    if (vung === 'dau') {
      if ((x = t.match(/^Chủ đề\s*:\s*(.+)$/i))) kq.tenChuDe = sach(x[1]);
      else if ((x = t.match(/^Giới thiệu\s*:\s*(.+)$/i))) kq.gioiThieu = sach(x[1]);
    } else if (vung === 'bai') kq.doan.push(t);
    else if (vung === 'nguon') kq.nguon.push(t);
  }
  if (coAnh) loi.push('Web chưa hiện ảnh trong bài đọc nên bỏ qua ảnh.');
  if (!kq.tenChuDe) { kq.tenChuDe = kq.chuDe; loi.push('Thiếu dòng "Chủ đề: …", web tạm hiện mã ' + kq.chuDe + '.'); }
  if (!kq.gioiThieu) loi.push('Thiếu dòng "Giới thiệu: …" (câu hiện ở thẻ bài).');

  // 2) bài đọc + từ khó
  const bai = kq.doan.join('\n');
  kq.soTu = demTu(bai);
  const muc = MUC_DOC[kq.mucDo];
  if (muc && kq.soTu && (kq.soTu < muc.tu[0] || kq.soTu > muc.tu[1])) loi.push('Bài dài ' + kq.soTu + ' từ, mức ' + kq.mucDo + ' nên từ ' + muc.tu[0] + ' đến ' + muc.tu[1] + ' từ.');
  if (bangTu) {
    const o = (ps) => sach((ps || []).map((p) => chu(p.r)).join(' '));
    const dau = (bangTu[0] || []).map((ps) => khoa(o(ps)));
    const cot = (re) => dau.findIndex((x) => re.test(x));
    const c = { tu: cot(/^(tu|word)$/), loai: cot(/^loai/), en: cot(/^(nghia( \(?en\)?| tieng anh)?|meaning|definition)$/), vi: cot(/^nghia( \(?vi\)?| tieng viet)$/) };
    if (c.tu < 0 || c.en < 0) loi.push('Bảng Từ khó cần cột "Từ" và "Nghĩa (EN)".');
    else bangTu.slice(1).forEach((row) => {
      const tu = o(row[c.tu]), nghia = o(row[c.en]);
      if (!tu) return;
      if (!nghia) { loi.push('Từ khó "' + tu + '" thiếu Nghĩa (EN), web bỏ từ này.'); return; }
      if (!reTuKho(tu).test(bai)) loi.push('Không thấy từ khó "' + tu + '" trong bài. Nếu trong bài là dạng bất quy tắc (VD go → went) thì ghi đúng dạng trong bài.');
      kq.tuKho.push({ tu, loai: c.loai < 0 ? '' : o(row[c.loai]), nghia, nghiaVi: c.vi < 0 ? '' : o(row[c.vi]) });
    });
  }
  if (!kq.tuKho.length) loi.push('Chưa đọc được bảng Từ khó.');
  else if (muc && (kq.tuKho.length < muc.kho[0] || kq.tuKho.length > muc.kho[1])) loi.push('Có ' + kq.tuKho.length + ' từ khó, mức ' + kq.mucDo + ' nên có ' + muc.kho[0] + '–' + muc.kho[1] + ' từ.');

  // 3) câu hỏi + đáp án: đọc bằng bộ đọc bài tập ngắn, coi cả phần Câu hỏi là một mức
  const bt = docBaiTap([{ k: 'h1', t: 'G-ART-00 x – Grammar' }, { k: 'h2', t: 'Mức 1' }, ...cauHoi, { k: 'h2', t: 'Đáp án' }, ...dapAn]);
  bt.loi.forEach((x) => loi.push(x.replace(/^Mức 1 câu (\d+)/, 'Câu hỏi $1').replace(/^Mức 1: /, 'Câu hỏi: ').replace(/Mức 1/g, '').trim()));
  const cau = ((bt.muc[0] || {}).cau || []).filter((x) => {
    if (x.t === 'mcq' || x.t === 'tf') return true;
    loi.push('Câu hỏi ' + x.n + ': bài đọc chỉ nhận (Trắc nghiệm) và (Đúng/Sai).'); return false;
  });
  if (cau.length) kq.muc = [{ so: 1, ten: 'Câu hỏi', cau }];
  kq.soCau = cau.length;
  if (cau.length && cau.length !== 3) loi.push('Đọc được ' + cau.length + ' câu hỏi, khuôn cần đúng 3 câu.');
  if (!kq.nguon.length) loi.push('Chưa có mục Nguồn (truyện hư cấu thì ghi "Truyện hư cấu").');
  return kq;
}

/** Phần học viên xem: không có đáp án, giải thích, nguồn, danh sách lỗi */
export function congKhaiDoc(bd) {
  return { ma: bd.ma, ten: bd.ten, loai: bd.loai, mon: bd.mon, chuDe: bd.chuDe, tenChuDe: bd.tenChuDe, mucDo: bd.mucDo, gioiThieu: bd.gioiThieu,
    soTu: bd.soTu, doan: bd.doan, tuKho: bd.tuKho, muc: congKhaiBT(bd).muc };
}
export const tomTatDoc = (bd) => ({ mon: bd.mon, chuDe: bd.chuDe, tenChuDe: bd.tenChuDe, mucDo: bd.mucDo, soTu: bd.soTu, gioiThieu: bd.gioiThieu });
