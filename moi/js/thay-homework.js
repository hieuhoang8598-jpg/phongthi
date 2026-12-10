// Trang thầy · Homework của lớp (#/thay/lop/<lớp>/homework): em nào đã nộp, nộp đúng hạn hay muộn, còn thiếu bài nào; sửa hạn riêng cho lớp.
import { h, bao, tenGoi } from './giao-dien.js';
import { layHomework, luuHanRieng, xoaHanRieng } from './sb.js';
import { xetHan, lanDau, gioHan, ngayHan } from './han.js';

const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
let O = { ca: false }; // hiện cả bài của buổi chưa học
const linkBai = (b, lop) => (b.loai === 'Writing' || b.loai === 'Speaking' ? '#/thay/cham/' : '#/thay/xem/') + encodeURIComponent(b.maBai) + (b.loai === 'Writing' || b.loai === 'Speaking' ? '' : '/' + encodeURIComponent(lop));
const diem = (b) => ((b.loai === 'Writing' || b.loai === 'Speaking') && b.trangThai !== 'Đã chấm' ? 'Chờ chấm' : b.diem || b.ketQua || 'Đã nộp');
const gonMa = (ma) => ma.replace(/^(NL|TL|BC)-/i, '').replace(/-HW$/i, '').replace(/-HW(\d+)$/i, ' (bài $1)');

/** Trạng thái một em với một bài: { x: xetHan, b: lần nộp mới nhất, thieu } */
function oCua(d, bai, maHS) {
  const ds = bai.filter((b) => b.deId === d.id && b.maHS === maHS);
  const x = xetHan(d, lanDau(ds));
  return { x, b: ds[0] || null, thieu: !ds.length && !!x && x.k === 'qua' };
}

export async function veHomework(noi, lop, dau) {
  dat(noi, dau, h('p', { class: 'phu' }, 'Đang tải bài về nhà…'));
  let H;
  try { H = await layHomework(lop.ma); } catch (e) { dat(noi, dau, h('p', { class: 'loi' }, e.message)); return; }
  const bayGio = new Date();
  const daToi = H.de.filter((d) => !(d.moLuc && d.moLuc > bayGio) || H.bai.some((b) => b.deId === d.id));
  const veLai = async () => { const y = window.scrollY; await veHomework(noi, lop, dau); window.scrollTo(0, y); };
  const ve = () => {
    const cot = O.ca ? H.de : daToi;
    const hang = H.hs.map((hs) => {
      const o = cot.map((d) => oCua(d, H.bai, hs.maHS));
      return { hs, o, thieu: cot.filter((d, i) => o[i].thieu), dung: o.filter((x) => x.x && x.x.k === 'dung').length, tinh: o.filter((x) => x.x && ['dung', 'muon', 'qua'].includes(x.x.k)).length };
    }).sort((a, b) => b.thieu.length - a.thieu.length || a.hs.hoTen.localeCompare(b.hs.hoTen, 'vi'));
    const thieu = hang.filter((r) => r.thieu.length);
    const o = (x) => {
      if (!x.b) return x.thieu ? h('span', { class: 'chip sai' }, 'Thiếu') : h('span', { class: 'mo' }, 'Chưa nộp');
      return h('a', { class: 'hw-nop', href: linkBai(x.b, lop.ma), title: 'Nộp ' + gioHan(x.b.nopLuc) }, h('b', null, diem(x.b)), x.x ? h('span', { class: 'chip ' + x.x.chip }, x.x.chu) : null);
    };
    const khongHan = cot.filter((d) => !d.han).length;
    dat(noi, dau,
      !H.de.length ? h('p', { class: 'trong' }, 'Lớp này chưa có bài về nhà nào trong Test bank.')
        : !cot.length ? [h('p', { class: 'trong' }, 'Chưa tới buổi nào có bài về nhà.')]
          : !H.hs.length ? h('p', { class: 'trong' }, 'Lớp này chưa có học viên đang học.')
            : h('div', { class: 'hw-khung' },
              h('p', { class: 'dai-den', style: 'margin:0' }, thieu.length ? [h('b', null, thieu.length + ' em còn thiếu bài quá hạn.'), ' Em thiếu nhiều xếp trên cùng.'] : [h('b', null, 'Không em nào thiếu bài quá hạn.')], ' Bấm vào điểm để mở bài, bấm vào ngày hạn để sửa hạn.'),
              h('div', { class: 'bang-khung' }, h('table', { class: 'bang hw-bang' },
                h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Học viên'), h('th', { scope: 'col' }, 'Đúng hạn'), cot.map((d) => h('th', { scope: 'col', title: d.ma + (d.ten ? ' · ' + d.ten : '') },
                  h('span', { class: 'hw-ma' }, gonMa(d.ma)),
                  h('button', { type: 'button', class: 'hw-han', 'aria-label': 'Sửa hạn ' + d.ma, onclick: () => moSuaHan(lop, d, veLai) }, d.han ? 'hạn ' + ngayHan(d.han) + (d.suaTay ? ' *' : '') : 'chưa có hạn'))))),
                h('tbody', null, hang.map((r) => h('tr', null,
                  h('th', { scope: 'row' }, h('a', { href: '#/thay/hoc-vien/' + encodeURIComponent(r.hs.maHS) }, r.hs.hoTen)),
                  h('td', null, r.tinh ? h('b', { class: r.dung === r.tinh ? 'tang' : '' }, r.dung + '/' + r.tinh) : h('span', { class: 'mo' }, '—')),
                  r.o.map((x) => h('td', null, o(x)))))))),
              cot.some((d) => d.suaTay) ? h('p', { class: 'mo', style: 'margin:0' }, '* Hạn thầy sửa riêng cho lớp này.') : null,
              khongHan ? h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, khongHan + ' bài chưa có hạn: bài chưa gắn với buổi nào ở Roadmap, hoặc được đưa lên web sau khi hạn đã qua. Bấm "chưa có hạn" để đặt hạn.') : null,
              h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' },
                thieu.length ? h('button', { class: 'nut', type: 'button', onclick: () => chep('Bài về nhà quá hạn chưa nộp, lớp ' + lop.ma + ' (tính tới ' + gioHan(bayGio) + '):\n'
                  + thieu.map((r) => '- ' + tenGoi(r.hs.hoTen) + ': ' + r.thieu.map((d) => d.ma).join(', ')).join('\n')) }, 'Chép danh sách bài thiếu') : null)),
      H.de.length > daToi.length ? h('label', { class: 'o-chon' }, h('input', { type: 'checkbox', checked: O.ca, onchange: (e) => { O.ca = e.target.checked; ve(); } }), 'Hiện cả ' + (H.de.length - daToi.length) + ' bài của buổi chưa học') : null);
  };
  ve();
}

async function chep(chu) {
  try { await navigator.clipboard.writeText(chu); bao('Đã chép. Thầy dán vào Zalo là gửi được.', 4); }
  catch (e) {
    const o = h('textarea', { readonly: true, rows: 8, style: 'width:100%;box-sizing:border-box', 'aria-label': 'Danh sách bài thiếu' }, chu);
    const nen = h('div', { class: 'hop-nen', onclick: (ev) => { if (ev.target === nen) nen.remove(); } }, h('div', { class: 'hop', role: 'dialog', 'aria-label': 'Danh sách bài thiếu' }, h('h2', null, 'Chép đoạn này'), o,
      h('div', { class: 'hop-nut', style: 'margin-top:12px' }, h('button', { class: 'nut chinh', type: 'button', onclick: () => nen.remove() }, 'Xong'))));
    document.body.append(nen); o.select();
  }
}

/** Hộp sửa hạn một bài cho riêng lớp này */
function moSuaHan(lop, d, xong) {
  const oGio = (t) => new Date(t.getTime() + 7 * 3600e3).toISOString().slice(0, 16); // giờ Việt Nam cho ô datetime-local
  let kieu = d.suaTay ? (d.han ? 'tay' : 'khong') : 'lich';
  const gio = h('input', { type: 'datetime-local', id: 'sh-gio', value: d.han ? oGio(d.han) : oGio(new Date(Date.now() + 2 * 864e5)).slice(0, 10) + 'T23:59' });
  const khungGio = h('div', { class: 'o' }, h('label', { for: 'sh-gio' }, 'Hạn mới (giờ Việt Nam)'), gio);
  const loiE = h('p', { class: 'loi', role: 'alert', hidden: true });
  const radio = [['lich', 'Theo lịch lớp', d.buoi ? 'Hết hạn khi vào lớp buổi kế tiếp (buổi ' + (d.buoi + 1) + ').' : 'Bài này chưa gắn với buổi nào ở Roadmap nên chưa có hạn theo lịch.'],
    ['tay', 'Thầy đặt hạn', 'Chỉ áp dụng cho lớp ' + lop.ma + '.'], ['khong', 'Không có hạn', 'Nộp lúc nào cũng được, không tính đúng hạn hay muộn.']].map(([k, chu, phu]) =>
    h('label', { class: 'chon-doi', 'data-kieu': k }, h('input', { type: 'radio', name: 'sh-kieu', value: k, checked: k === kieu, onchange: () => { kieu = k; capNhat(); } }), h('span', null, h('b', null, chu), h('br'), h('span', { class: 'phu' }, phu))));
  const capNhat = () => { khungGio.hidden = kieu !== 'tay'; radio.forEach((r) => r.classList.toggle('chon', r.dataset.kieu === kieu)); loiE.hidden = true; };
  const dong = () => { nen.remove(); document.removeEventListener('keydown', phim); };
  const phim = (e) => { if (e.key === 'Escape') dong(); };
  const nutLuu = h('button', { class: 'nut chinh', type: 'submit' }, 'Lưu');
  const nen = h('div', { class: 'hop-nen', onclick: (e) => { if (e.target === nen) dong(); } },
    h('form', { class: 'hop hop-nghi hop-nd', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sh-tieu', onsubmit: async (e) => {
      e.preventDefault();
      if (kieu === 'tay' && !gio.value) { loiE.textContent = 'Thầy chọn ngày giờ hết hạn nhé.'; loiE.hidden = false; return; }
      nutLuu.disabled = true;
      try {
        if (kieu === 'lich') await xoaHanRieng(lop.ma, d.ma); else await luuHanRieng(lop.ma, d.ma, kieu === 'tay' ? new Date(gio.value.slice(0, 16) + ':00+07:00').toISOString() : null);
        dong(); bao('Đã lưu hạn ' + d.ma + '.', 3); await xong();
      } catch (er) { loiE.textContent = er.message; loiE.hidden = false; nutLuu.disabled = false; }
    } },
      h('h2', { id: 'sh-tieu' }, 'Hạn ' + d.ma),
      h('p', { class: 'phu' }, (d.ten ? d.ten + ' · ' : '') + (d.han ? 'đang là ' + gioHan(d.han) : 'chưa có hạn')),
      h('fieldset', { class: 'nhom-doi' }, h('legend', { class: 'an' }, 'Cách tính hạn'), radio), khungGio, loiE,
      h('div', { class: 'hop-nut' }, h('button', { class: 'nut', type: 'button', onclick: dong }, 'Thôi'), nutLuu)));
  document.body.append(nen); document.addEventListener('keydown', phim); capNhat(); nen.querySelector('input:checked').focus();
}

/** Hồ sơ học viên: bài về nhà của một em (bài đã tới buổi học) */
export async function theBaiVeNha(lop, maHS) {
  if (!lop) return null;
  let H; try { H = await layHomework(lop, maHS); } catch (e) { return null; }
  const bayGio = new Date();
  const ds = H.de.map((d) => ({ d, ...oCua(d, H.bai, maHS) })).filter((r) => r.b || !(r.d.moLuc && r.d.moLuc > bayGio));
  if (!ds.length) return null;
  const tinh = ds.filter((r) => r.x && ['dung', 'muon', 'qua'].includes(r.x.k)), thieu = ds.filter((r) => r.thieu).length;
  return h('section', { class: 'the-phu', 'aria-labelledby': 'h-hw' },
    h('div', { class: 'tieu' }, h('h2', { id: 'h-hw', class: 'tieu-the' }, 'Bài về nhà'),
      h('span', { class: 'phu' }, 'đã nộp ' + ds.filter((r) => r.b).length + '/' + ds.length + (tinh.length ? ' · đúng hạn ' + tinh.filter((r) => r.x.k === 'dung').length + '/' + tinh.length : '') + (thieu ? ' · thiếu ' + thieu : ''))),
    h('div', { style: 'overflow-x:auto' }, h('table', { class: 'bang', style: 'margin-top:8px' },
      h('thead', null, h('tr', null, ['Bài', 'Hạn', 'Nộp', 'Kết quả'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', null, ds.slice().reverse().map((r) => h('tr', null,
        h('td', null, h('b', null, r.d.ma), r.d.ten ? h('span', { class: 'mo', style: 'display:block' }, r.d.ten) : null),
        h('td', null, r.d.han ? gioHan(r.d.han) : h('span', { class: 'mo' }, '—')),
        h('td', null, r.b ? ngayHan(r.b.nopLuc) : '', ' ', r.x && r.x.k !== 'con' && r.x.k !== 'sap' ? h('span', { class: 'chip ' + r.x.chip }, r.thieu ? 'Thiếu' : r.x.chu) : r.b ? null : h('span', { class: 'mo' }, 'Chưa nộp')),
        h('td', null, r.b ? h('a', { href: linkBai(r.b, lop) }, diem(r.b)) : '')))))));
}
