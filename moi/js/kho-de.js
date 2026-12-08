// Trang "Kho đề": mọi đề đang mở của khóa, lọc theo loại và nhóm.
import { h } from './giao-dien.js';
import { theDe } from './trang-chu.js';

const LOAI = [['', 'Tất cả'], ['Listening', 'Listening'], ['Reading', 'Reading'], ['Writing', 'Writing'], ['Speaking', 'Speaking'], ['Kỹ năng', 'Bài kỹ năng'], ['Bài tập', 'Bài tập']];
const NHOM = [['', 'Mọi nhóm'], ['Bài về nhà', 'Bài về nhà'], ['Practice', 'Practice']];
const loc = { loai: '', nhom: '' };

export function veKhoDe(S, noi) {
  const ve = () => {
    const cuaKhoa = S.de.filter((d) => d.khoa === S.khoa);
    // chỉ hiện nút loại nào khóa này đang có đề
    const coLoai = LOAI.filter(([gt]) => !gt || cuaKhoa.some((d) => d.loai === gt));
    if (loc.loai && !coLoai.some(([gt]) => gt === loc.loai)) loc.loai = '';
    const ds = cuaKhoa.filter((d) => (!loc.loai || d.loai === loc.loai) && (!loc.nhom || d.nhom === loc.nhom));
    const nutLoc = (bo, khoa) => h('div', { class: 'loc', role: 'group' }, bo.map(([gt, chu]) =>
      h('button', { type: 'button', 'aria-pressed': String(loc[khoa] === gt), onclick: () => { loc[khoa] = gt; ve(); } }, chu)));
    noi.replaceChildren(h('div', { class: 'khung', style: 'padding-top:32px;padding-bottom:48px;display:flex;flex-direction:column;gap:16px' },
      h('div', null, h('p', { class: 'nhan-nho' }, S.khoa), h('h1', { class: 'so', style: 'font-size:48px;margin:4px 0 0' }, 'Kho đề')),
      nutLoc(coLoai, 'loai'), nutLoc(NHOM, 'nhom'),
      h('p', { class: 'mo', style: 'margin:0' }, ds.length + ' đề'),
      ds.length ? h('div', { class: 'nhom-the' }, ds.map((d) => theDe(S, d, false)))
        : h('p', { class: 'trong' }, 'Chưa có đề nào ở mục này.')));
  };
  ve();
}
