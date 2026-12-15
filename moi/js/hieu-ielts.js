// Extra practice · IELTS understanding (thầy chốt 15/12/2026): hiểu từng dạng đề / kỹ năng IELTS.
// Mỗi bài = một file Word "– Understanding": phần Lý thuyết ngắn (em đọc trước) + 3 mức câu tự chấm như Grammar.
// Mã bài U-<nhóm>-<chủ điểm 3 chữ>-<số>, VD U-W1-DYN-01. Chủ điểm của bài = "<nhóm>-<chủ điểm>", VD W1-DYN.
// Lượt luyện lưu chu_de 'U:W1-DYN' (để không lẫn với tiến độ Ngữ pháp).
import { tienDoChuDe } from './ngu-phap.js';

/** Các nhóm trong thẻ IELTS understanding, theo thứ tự hiện. Màu theo kỹ năng (Brand guide). */
export const NHOM_U = [
  { ma: 'W1', ten: 'Writing Task 1', mau: 'var(--w, #9D174D)' },
  { ma: 'W2', ten: 'Writing Task 2', mau: 'var(--w, #9D174D)' },
  { ma: 'R', ten: 'Reading', mau: 'var(--r, #6B3A1E)' },
  { ma: 'L', ten: 'Listening', mau: 'var(--l, #C2410C)' },
  { ma: 'S', ten: 'Speaking', mau: 'var(--s, #A16207)' },
];

/** Chủ điểm đặt sẵn (chưa có bài thì hiện "Sắp có"). Mã chủ điểm khác vẫn nhận, tên lấy từ dòng "Chủ điểm:" trong file. */
export const CHU_DE_U = [
  { ma: 'W1-DYN', ten: 'Key features · Dynamic', en: 'Line graph, bar chart có mốc thời gian' },
  { ma: 'W1-STA', ten: 'Key features · Static', en: 'Pie chart, table, bar chart một thời điểm' },
  { ma: 'W1-MAP', ten: 'Key features · Map', en: 'Bản đồ thay đổi qua thời gian' },
  { ma: 'W1-PRO', ten: 'Key features · Process', en: 'Quy trình tự nhiên và nhân tạo' },
  { ma: 'W1-CMP', ten: 'Comparison sentences', en: 'Câu so sánh số liệu' },
];

export const RE_MA_U = /^U-(W1|W2|R|L|S)-([A-Z]{3})-(\d{1,3})$/i;
/** "U-W1-DYN-01" → 'W1-DYN' ('' nếu sai dạng) */
export function maChuDeU(maBai) {
  const m = String(maBai || '').trim().match(RE_MA_U);
  return m ? m[1].toUpperCase() + '-' + m[2].toUpperCase() : '';
}
export const nhomCua = (maCD) => NHOM_U.find((n) => String(maCD).split('-')[0] === n.ma) || null;
export const chuDeUCo = (ma) => CHU_DE_U.find((c) => c.ma === ma) || null;

/** Danh sách chủ điểm hiện cho em: đặt sẵn + chủ điểm mới có trong các bài đã tải lên (tên lấy từ file) */
export function dsChuDeU(dsDe) {
  const out = CHU_DE_U.map((c) => ({ ...c }));
  dsDe.forEach((d) => {
    const ma = d.tt && d.tt.chuDe;
    if (!ma || out.some((c) => c.ma === ma)) return;
    out.push({ ma, ten: d.tt.tenChuDe || ma, en: '' });
  });
  // bài đã tải lên: tên trong file thắng tên đặt sẵn (thầy đổi tên chủ điểm không cần sửa code)
  out.forEach((c) => { const d = dsDe.find((x) => x.tt && x.tt.chuDe === c.ma && x.tt.tenChuDe); if (d) c.ten = d.tt.tenChuDe; });
  return out;
}

/** Tiến độ từng chủ điểm IELTS understanding: cùng cách tính với Ngữ pháp (xong mức ≥ 80%, Vững…) */
export function tienDoU(dsDe, luot) {
  const ds = dsChuDeU(dsDe);
  return tienDoChuDe(dsDe, luot.filter((l) => /^U:/.test(l.chuDe)).map((l) => ({ ...l, chuDe: l.chuDe.slice(2) })), ds);
}
