// Đọc file Word Từ vựng (Extra practice) theo khuôn Mau_7_Vocabulary.docx (thầy duyệt 10/12/2026).
//
//  # V-EDU-01 Education – Vocabulary           (Heading 1: mã + chủ đề + "– Vocabulary")
//  Chủ đề: Education                           (tên hiện cho học viên; không có thì lấy từ Heading 1)
//  Khóa gợi ý: Thắp lửa                        (tùy chọn)
//  ## Danh sách từ
//  bảng 10 cột: # | Từ | Loại từ | Phiên âm | Nghĩa (EN) | Nghĩa (VI) | Collocation | Ví dụ | Câu điền từ | Đáp án điền
//    - Ví dụ: in đậm đúng chữ cần học (web che chữ đó khi hỏi kiểu "Ví dụ")
//    - Câu điền từ: câu mới có một chỗ ___; Đáp án điền trống = chính là Từ
//
// Kết quả: { ma, ten, loai: 'Bài tập', mon: 'Vocabulary', chuDe: 'EDU', tenChuDe, khoaGoiY, tu: [mục], soCau, loi }
// Mục: { n, tu, loai, ipa, nghia, nghiaVi, col, viDu, viDuTu, viDuChe, dien, dienDA: [cách viết đúng] }

const chu = (r) => (r || []).map((x) => x.t || '').join('');
const sach = (s) => String(s == null ? '' : s).replace(/[​-‍﻿⁠­]/g, '').replace(/ /g, ' ').replace(/[ \t]+/g, ' ').trim();
const khoa = (s) => sach(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export function laFileTu(els) {
  const h1 = els.find((e) => e.k === 'h1');
  return !!h1 && /[–—-]\s*(Vocabulary|Từ vựng)\s*$/i.test(h1.t);
}

/** Cột của bảng theo tên ở dòng đầu */
const COT = [
  ['so', /^(#|so|stt|no)$/], ['tu', /^(tu|word|tu vung)$/], ['loai', /^(loai|loai tu|pos|word class)/], ['ipa', /^(phien am|ipa|pronunciation)/],
  ['nghia', /^(nghia( \(?en\)?| tieng anh)?|meaning|definition)$/], ['nghiaVi', /^nghia( \(?vi\)?| tieng viet)$/], ['col', /^collocation/],
  ['viDu', /^(vi du|example)/], ['dien', /^(cau dien|gap)/], ['dienDA', /^(dap an dien|dap an)/],
];

export function docBaiTu(els) {
  const loi = [];
  const h1 = els.find((e) => e.k === 'h1');
  const tieuDe = sach(h1 ? h1.t : '').replace(/\s*[–—-]\s*(Vocabulary|Từ vựng)\s*$/i, '');
  const ma = (tieuDe.match(/^([A-Za-z0-9][A-Za-z0-9._-]*)/) || [])[1] || '';
  const ten = sach(tieuDe.slice(ma.length)) || ma;
  const kq = { ma, ten, loai: 'Bài tập', mon: 'Vocabulary', chuDe: '', tenChuDe: '', khoaGoiY: '', tu: [], soCau: 0, loi };
  const m = ma.toUpperCase().match(/^V-([A-Z]{3})-/);
  kq.chuDe = m ? m[1] : '';

  els.forEach((e) => {
    if (e.k !== 'p') return;
    const t = sach(chu(e.r));
    let x;
    if ((x = t.match(/^Chủ đề\s*:\s*(.+)$/i))) kq.tenChuDe = sach(x[1]);
    else if ((x = t.match(/^Khóa gợi ý\s*:\s*(.+)$/i))) kq.khoaGoiY = sach(x[1]);
  });
  if (!kq.tenChuDe) kq.tenChuDe = ten;

  // bảng từ: bảng đầu tiên có cột Từ và Nghĩa
  const bang = els.filter((e) => e.k === 'tbl').map((e) => {
    const dau = (e.rows[0] || []).map((ps) => khoa(ps.map((p) => chu(p.r)).join(' ')));
    const cot = {};
    dau.forEach((x, i) => { const c = COT.find(([, re]) => re.test(x)); if (c && cot[c[0]] === undefined) cot[c[0]] = i; });
    return { e, cot };
  }).find((b) => b.cot.tu !== undefined && b.cot.nghia !== undefined);
  if (!bang) { loi.push('Không thấy bảng từ (cần dòng đầu có cột "Từ" và "Nghĩa (EN)").'); return kq; }

  const { e, cot } = bang;
  const o = (row, k) => (cot[k] === undefined || !row[cot[k]] ? [] : row[cot[k]]);
  const chuO = (ps) => sach(ps.map((p) => chu(p.r)).join(' '));
  e.rows.slice(1).forEach((row, i) => {
    const tu = chuO(o(row, 'tu'));
    if (!tu) return;
    const n = kq.tu.length + 1, ten2 = 'Dòng ' + (i + 2) + ' (' + tu + '): ';
    const nghia = chuO(o(row, 'nghia'));
    if (!nghia) { loi.push(ten2 + 'thiếu Nghĩa (EN), web bỏ từ này.'); return; }
    // ví dụ: chữ in đậm là chữ cần học
    const psVD = o(row, 'viDu'), runs = [].concat(...psVD.map((p, k) => (k ? [{ t: ' ' }] : []).concat(p.r)));
    const viDu = sach(chu(runs));
    let viDuTu = sach(runs.filter((x) => x.b).map((x) => x.t).join(''));
    if (viDu && (!viDuTu || !viDu.includes(viDuTu))) { // không in đậm: tự tìm từ trong câu
      const i0 = viDu.toLowerCase().indexOf(tu.toLowerCase());
      viDuTu = i0 > -1 ? viDu.substr(i0, tu.length) : '';
      if (!viDuTu) loi.push(ten2 + 'câu Ví dụ chưa in đậm chữ cần học, web không hỏi kiểu "Ví dụ" cho từ này.');
    }
    const dien = chuO(o(row, 'dien'));
    let dienDA = chuO(o(row, 'dienDA'));
    if (dien && !/_{2,}/.test(dien)) loi.push(ten2 + 'Câu điền từ cần một chỗ trống ___.');
    const coDien = dien && /_{2,}/.test(dien);
    kq.tu.push({
      n, tu, loai: chuO(o(row, 'loai')), ipa: chuO(o(row, 'ipa')), nghia, nghiaVi: chuO(o(row, 'nghiaVi')), col: chuO(o(row, 'col')),
      viDu, viDuTu, viDuChe: viDuTu ? viDu.replace(viDuTu, '___') : '',
      dien: coDien ? dien.replace(/_{2,}/, '___') : '', dienDA: coDien ? (dienDA || tu).split(/\s*\/\s*/).map(sach).filter(Boolean) : [],
    });
  });
  if (kq.tu.length && kq.tu.length < 4) loi.push('Mỗi file cần ít nhất 4 từ để web tạo được câu trắc nghiệm.');
  kq.soCau = kq.tu.length;
  return kq;
}

/** Phần học viên xem: cả danh sách từ (để học), trừ đáp án câu điền */
export function congKhaiTu(bt) {
  return { ma: bt.ma, ten: bt.ten, loai: bt.loai, mon: bt.mon, chuDe: bt.chuDe, tenChuDe: bt.tenChuDe,
    tu: bt.tu.map(({ dienDA, ...x }) => x) };
}
export const tomTatTu = (bt) => ({ mon: bt.mon, chuDe: bt.chuDe, tenChuDe: bt.tenChuDe, khoaGoiY: bt.khoaGoiY, soTu: bt.tu.length });
