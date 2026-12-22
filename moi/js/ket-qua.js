// Xem lại bài Nghe / Đọc đã nộp: tải kết quả máy chủ chấm rồi vẽ lại nguyên đề, đáp án hiện ngay trong từng ô.
import { h } from './giao-dien.js';
import { xemBaiNL, daXemBai } from './sb.js';
import { dangXemNhu } from './xem-nhu.js';
import { moXemLai } from './lam-nl.js';
import { veKetQuaBT } from './lam-bt.js';
import { veKetQuaWS, htmlAnToan } from './ket-qua-ws.js';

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
  const b = S.baiNop.find((x) => x.maBai === maBai); // Trang thầy mở bài thì danh sách này trống
  if (b && !b.daXem && dl.trang_thai === 'Đã chấm' && !dangXemNhu()) { b.daXem = true; daXemBai(maBai); }
  if (dl.cu) return veBaiCu(dl, goc);
  if (dl.loai === 'Writing' || dl.loai === 'Speaking') return veKetQuaWS(S, dl, goc, cuiVuaNop.get(maBai));
  if (dl.loai === 'Bài tập' && dl.de) return veKetQuaBT(S, dl, goc, cuiVuaNop.get(maBai));
  if (!dl.de) {
    goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'loi' }, 'Chưa mở lại được đề của bài này. Em báo thầy nhé.'), h('a', { href: '#/hom-nay' }, '← Về trang Hôm nay')));
    return;
  }
  moXemLai(S, dl, goc);
}

/** Bài chuyển từ web cũ: điểm, nhận xét, link Google Docs / Drive */
function veBaiCu(dl, goc) {
  const ngay = new Date(dl.nop_luc);
  goc.replaceChildren(h('main', { id: 'noi-dung', class: 'khung', style: 'padding:32px 32px 56px;display:flex;flex-direction:column;gap:20px;max-width:760px' },
    h('a', { href: '#/hom-nay', style: 'font-weight:600;width:max-content' }, '← Hôm nay'),
    h('section', { class: 'kq-ws-dau' + (dl.diem ? ' den' : '') },
      h('div', { style: 'flex:1;min-width:220px' },
        h('p', { class: 'nhan-nho', style: 'margin:0' }, dl.loai + (dl.phan ? ' · ' + dl.phan : '') + ' · nộp ở web cũ' + (ngay.getFullYear() > 1971 ? ' ngày ' + ngay.toLocaleDateString('vi-VN') : '')),
        h('h1', null, dl.ma_de),
        dl.ket_qua ? h('p', { style: 'margin:6px 0 0;opacity:.8' }, dl.ket_qua) : null),
      dl.diem ? h('div', { style: 'text-align:right' }, h('div', { style: 'font-size:13px;opacity:.8' }, 'Điểm'), h('div', { class: 'so', style: 'font-size:64px;line-height:.9' }, dl.diem))
        : h('div', { class: 'cho-cham' }, h('b', null, dl.trang_thai || 'Chưa chấm'))),
    dl.nhan_xet ? h('div', { class: 'the-diem' }, h('b', null, 'Nhận xét của thầy'), /<[a-z][^>]*>/i.test(dl.nhan_xet) ? h('div', null, htmlAnToan(dl.nhan_xet)) : h('p', { style: 'margin:0;white-space:pre-wrap' }, dl.nhan_xet)) : null,
    dl.link_bai ? h('a', { class: 'nut chinh', href: dl.link_bai, target: '_blank', rel: 'noopener', style: 'width:max-content' }, dl.loai === 'Speaking' ? 'Nghe bài nói (Google Drive)' : 'Mở bài đã chữa (Google Docs)') : null,
    h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, 'Bài này làm trên web cũ nên chỉ xem được điểm và nhận xét. Các bài làm từ nay sẽ xem lại được đầy đủ.')));
}
