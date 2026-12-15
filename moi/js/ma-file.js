// Sơ đồ đọc tên file học liệu: tách BC-W06-HO thành từng phần, mỗi phần ghi nghĩa ngay bên dưới.
// Dùng chung cho trang In-class materials (học viên) và Trang thầy · Materials. Quy tắc gốc: docTenFile trong dong-dau-pdf.js.
import { h } from './giao-dien.js';

/** 'HO' → 'Handout', 'HO2' → 'Handout 2', 'SL3' → 'Slide 3' */
export const tenLoai = (l) => String(l) === 'CN' ? 'Note buổi học' : (String(l).startsWith('SL') ? 'Slide' : 'Handout') + (String(l).length > 2 ? ' ' + String(l).slice(2) : '');
/** Tên ngắn của một file học liệu: 'Handout 2', 'Note TL01 · 15/12' */
export const tenFile = (x) => x.loai === 'CN' ? 'Note ' + (x.lop || '') + (x.ngay_hoc ? ' · ' + String(x.ngay_hoc).slice(5).split('-').reverse().join('/') : '') : tenLoai(x.loai);
/** Thứ tự trong một buổi: handout, slide, rồi note (note mới trước) */
export const thuTuFile = (a, b) => (a.loai === 'CN') - (b.loai === 'CN') || (a.loai === 'CN' ? String(b.ngay_hoc || '').localeCompare(String(a.ngay_hoc || '')) : a.loai.localeCompare(b.loai));

const PHAN = [
  ['BC', 'Khóa', [['NL', 'Nhóm lửa'], ['TL', 'Thắp lửa'], ['BC', 'Bùng cháy']]],
  ['W', 'Kỹ năng', [['L', 'Listening'], ['R', 'Reading'], ['W', 'Writing'], ['S', 'Speaking'], ['G', 'Ngữ pháp'], ['P', 'Ngữ âm'], ['V', 'Từ vựng']]],
  ['06', 'Buổi số', [['06', 'Buổi 6']]],
  ['HO', 'Loại file', [['HO', 'Handout'], ['SL', 'Slide'], ['HO2', 'Handout thứ 2 của buổi'], ['CN', 'Note sau buổi học']]],
];

/** thay = true: thêm phần tên bài + đuôi file (thầy cần để đặt tên) */
export function soDoMa(thay) {
  const phan = thay ? [...PHAN, ['Opinion essay', 'Tên bài', [['', 'Cách mã một dấu cách']]]] : PHAN;
  return h('div', { class: 'mf' },
    h('p', { class: 'mf-vd' }, h('span', { class: 'mo' }, 'Ví dụ'), ' ', h('b', null, 'BC-W06-HO' + (thay ? ' Opinion essay.pdf' : '')), ' ',
      h('span', null, '= ' + (thay ? 'handout buổi 6 môn Writing, khóa Bùng cháy, bài Opinion essay' : 'handout buổi 6 môn Writing, khóa Bùng cháy'))),
    h('div', { class: 'mf-cot' }, phan.map(([ma, ten, ds]) => h('div', { class: 'mf-phan' },
      h('span', { class: 'mf-ma' }, ma),
      h('span', { class: 'mf-ten' }, ten),
      h('ul', null, ds.map(([k, nghia]) => h('li', { class: k === ma ? 'dang' : '' }, k ? h('b', null, k) : null, nghia)))))),
    thay ? h('p', { class: 'mo', style: 'margin:0' }, 'Nhận file .pdf và .docx. Buổi 1 đến 9 viết 01 đến 09. Buổi có 2 handout: file thứ hai đặt HO2 (BC-W06-HO2 …), slide thứ hai SL2.') : null,
    thay ? h('p', { class: 'mf-vd', style: 'margin:8px 0 0' }, h('span', { class: 'mo' }, 'Note sau buổi học'), ' ', h('b', null, 'TL-W03-CN Reporting figures for dynamic charts [TL01] 2026-12-15.pdf'), ' ',
      h('span', null, '= note buổi 3 Writing của lớp TL01, học ngày 15/12/2026. Chỉ học viên lớp TL01 thấy. Thả lại note cùng buổi cùng lớp thì thay file cũ.')) : null);
}
