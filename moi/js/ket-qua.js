// Xem lại bài Nghe / Đọc đã nộp: tải kết quả máy chủ chấm rồi vẽ lại nguyên đề, đáp án hiện ngay trong từng ô.
import { h } from './giao-dien.js';
import { xemBaiNL } from './sb.js';
import { moXemLai } from './lam-nl.js';
import { veKetQuaWS } from './ket-qua-ws.js';

const vuaNop = new Map(); // ma_bai → kết quả máy chủ vừa trả khi nộp (khỏi tải lại)
const cuiVuaNop = new Map();
export function nhoKetQua(maBai, dl, cui) { if (dl) vuaNop.set(maBai, dl); if (cui) cuiVuaNop.set(maBai, cui); }

export async function veKetQua(S, maBai, goc) {
  let dl = vuaNop.get(maBai);
  if (!dl) {
    goc.replaceChildren(h('p', { style: 'padding:48px' }, 'Đang mở bài…'));
    try { dl = await xemBaiNL(maBai); }
    catch (e) {
      goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px;display:flex;flex-direction:column;gap:12px' },
        h('p', { class: 'loi' }, e.message), h('a', { href: '#/hom-nay' }, '← Về trang Hôm nay')));
      return;
    }
    if (dl.loai !== 'Writing' && dl.loai !== 'Speaking') vuaNop.set(maBai, dl);
  }
  if (dl.loai === 'Writing' || dl.loai === 'Speaking') return veKetQuaWS(S, dl, goc, cuiVuaNop.get(maBai));
  if (!dl.de) {
    goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'loi' }, 'Chưa mở lại được đề của bài này. Em báo thầy nhé.'), h('a', { href: '#/hom-nay' }, '← Về trang Hôm nay')));
    return;
  }
  moXemLai(S, dl, goc);
}
