// Hộp "Hồ sơ của em" (bấm avatar ở góc trên) và hộp đổi ảnh đại diện.
// Ảnh: tài khoản Google (mặc định) · tải ảnh từ máy (thu nhỏ 512px rồi lưu R2 riêng tư) · chữ cái trên nền màu.
import { h, bao, so, hoi } from './giao-dien.js';
import { avatarLua, oAnh, thuNhoAnh, MAU_CHU } from './avatar.js';
import { doiAnh, taiAnh, anhGoogle, dangXuat } from './sb.js';

function hop(noiDung, nhan) {
  const truoc = document.activeElement;
  const dong = () => { nen.remove(); document.removeEventListener('keydown', phim); if (truoc && truoc.focus) truoc.focus(); };
  const phim = (e) => { if (e.key === 'Escape') dong(); };
  const nen = h('div', { class: 'hop-nen', onclick: (e) => { if (e.target === nen) dong(); } },
    h('div', { class: 'hop hop-ho-so', role: 'dialog', 'aria-modal': 'true', 'aria-label': nhan }, noiDung(dong)));
  document.body.append(nen); document.addEventListener('keydown', phim);
  const dau = nen.querySelector('button, a, input'); if (dau) dau.focus();
  return dong;
}

/** S: trạng thái app, veLai(): vẽ lại trang sau khi đổi ảnh */
export function moHoSo(S, veLai) {
  const L = S.lua;
  hop((dong) => [
    h('button', { class: 'nut hop-dong', type: 'button', 'aria-label': 'Đóng', onclick: dong }, '✕'),
    avatarLua({ hoTen: S.hs.hoTen, anh: S.hs.anh, cap: L.cap, phanTram: L.phanTram, kichThuoc: 190 }),
    h('b', { style: 'font-size:20px' }, S.hs.hoTen),
    h('span', { class: 'ht-chip', style: 'background:var(--cam-nhat);color:var(--cam-dam)' }, L.ten + ' · cấp ' + L.cap + '/6'),
    h('span', { class: 'phu', style: 'font-size:14px' }, h('b', { style: 'color:var(--den)' }, so(L.cui) + ' củi'), L.capSau ? ' · còn ' + so(L.con) + ' củi nữa thành ' + L.capSau : ' · cấp cao nhất rồi!'),
    h('div', { style: 'display:flex;gap:8px;width:100%;margin-top:6px' },
      h('button', { class: 'nut chinh', type: 'button', style: 'flex:1', onclick: () => { dong(); moDoiAnh(S, veLai); } }, 'Đổi ảnh'),
      h('button', { class: 'nut', type: 'button', style: 'flex:1', onclick: async () => {
        dong();
        if (!(await hoi({ tieuDe: 'Em muốn đăng xuất?', co: 'Đăng xuất' }))) return;
        await dangXuat(); location.hash = ''; location.reload();
      } }, 'Đăng xuất')),
  ], 'Hồ sơ của em');
}

export async function moDoiAnh(S, veLai) {
  const google = await anhGoogle().catch(() => null);
  let chon = /^r2:/.test(S.hs.anh || '') ? 'tai' : /^chu:/.test(S.hs.anh || '') || !google ? 'chu' : 'google';
  let mauChu = (/^chu:([0-5])$/.exec(S.hs.anh || '') || [])[1] || '0';
  let file = null, xemTruocUrl = null, cat = { x: 0.5, y: 0.5, zoom: 1 };
  const xemTruoc = h('div', { class: 'doi-anh-xem' });
  const loiE = h('p', { class: 'loi', role: 'alert', hidden: true });
  const chonFile = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/heic', hidden: true, onchange: (e) => {
    file = e.target.files[0] || null; if (!file) return;
    if (xemTruocUrl) URL.revokeObjectURL(xemTruocUrl);
    xemTruocUrl = URL.createObjectURL(file); cat = { x: 0.5, y: 0.5, zoom: 1 }; chon = 'tai'; ve();
  } });
  const oChon = (k, nhan, mo) => h('label', { class: 'doi-anh-chon' + (chon === k ? ' chon' : '') },
    h('input', { type: 'radio', name: 'kieu-anh', checked: chon === k, disabled: k === 'google' && !google, onchange: () => { chon = k; if (k === 'tai' && !file) chonFile.click(); ve(); } }),
    h('span', null, h('b', null, nhan), h('br'), h('span', { class: 'phu', style: 'font-size:14px' }, mo)));
  const luoi = h('div', { class: 'doi-anh-luoi' });
  const hangChu = h('div', { class: 'doi-anh-mau', role: 'radiogroup', 'aria-label': 'Màu nền chữ cái' });
  const truot = h('div', { class: 'doi-anh-truot' });
  function ve() {
    loiE.hidden = true;
    luoi.replaceChildren(
      oChon('google', 'Dùng ảnh tài khoản Google', google ? 'Ảnh em đang dùng ở Gmail.' : 'Tài khoản Google của em chưa có ảnh.'),
      oChon('tai', 'Tải ảnh từ máy', 'Ảnh JPG / PNG. Web tự cắt vuông và thu nhỏ.'),
      oChon('chu', 'Chọn hình có sẵn', 'Chữ cái tên em trên nền màu.'));
    hangChu.hidden = chon !== 'chu';
    hangChu.replaceChildren(...MAU_CHU.map(([nen, mau], i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(mauChu === String(i)), 'aria-label': 'Màu ' + (i + 1),
      class: 'doi-anh-mau-o', style: 'background:' + nen + ';color:' + mau, onclick: () => { mauChu = String(i); ve(); } }, 'Aa')));
    truot.hidden = !(chon === 'tai' && file);
    let anhXem = chon === 'google' ? 'url:' + google : chon === 'chu' ? 'chu:' + mauChu : S.hs.anh;
    const o = chon === 'tai' && xemTruocUrl
      ? h('span', { class: 'o-anh' }, h('img', { src: xemTruocUrl, alt: '', style: `object-position:${cat.x * 100}% ${cat.y * 100}%;transform-origin:${cat.x * 100}% ${cat.y * 100}%;transform:scale(${cat.zoom})` }))
      : oAnh(S.hs.hoTen, chon === 'tai' && !/^r2:/.test(S.hs.anh || '') ? null : anhXem);
    xemTruoc.replaceChildren(o, chon === 'tai' ? h('button', { class: 'nut nho', type: 'button', onclick: () => chonFile.click() }, file ? 'Chọn ảnh khác' : 'Chọn ảnh…') : null);
  }
  const thanhTruot = (nhan, k, min, max, buoc) => h('label', null, nhan, h('input', { type: 'range', min, max, step: buoc, value: cat[k], oninput: (e) => { cat[k] = Number(e.target.value); ve(); } }));
  truot.append(thanhTruot('Phóng to', 'zoom', 1, 3, 0.05), thanhTruot('Trái – phải', 'x', 0, 1, 0.01), thanhTruot('Trên – dưới', 'y', 0, 1, 0.01));
  ve();
  const nutLuu = h('button', { class: 'nut chinh', type: 'button' }, 'Lưu ảnh');
  hop((dong) => {
    nutLuu.onclick = async () => {
      nutLuu.disabled = true; nutLuu.textContent = 'Đang lưu…'; loiE.hidden = true;
      try {
        let kieu;
        if (chon === 'google') kieu = 'google';
        else if (chon === 'chu') kieu = 'chu:' + mauChu;
        else {
          if (!file) { if (/^r2:/.test(S.hs.anh || '')) { dong(); return; } throw new Error('Em chọn ảnh trước nhé.'); }
          kieu = 'r2:' + await taiAnh(await thuNhoAnh(file, cat));
        }
        S.hs.anh = await doiAnh(kieu);
        if (xemTruocUrl) URL.revokeObjectURL(xemTruocUrl);
        dong(); bao('Đã đổi ảnh.', 3); veLai();
      } catch (e) { loiE.textContent = e.message; loiE.hidden = false; nutLuu.disabled = false; nutLuu.textContent = 'Lưu ảnh'; }
    };
    return [
      h('button', { class: 'nut hop-dong', type: 'button', 'aria-label': 'Đóng', onclick: dong }, '✕'),
      h('h2', { style: 'margin:0;align-self:flex-start' }, 'Đổi ảnh đại diện'),
      xemTruoc, truot, luoi, hangChu, chonFile, loiE,
      h('div', { style: 'display:flex;gap:12px;align-items:center;flex-wrap:wrap;width:100%' }, nutLuu,
        h('span', { class: 'mo', style: 'flex:1;min-width:200px' }, 'Chỉ thầy và các bạn cùng lớp thấy ảnh của em. Thầy gỡ được ảnh không phù hợp.')),
    ];
  }, 'Đổi ảnh đại diện');
}
