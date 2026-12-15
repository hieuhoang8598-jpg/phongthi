// Bài tập về nhà ngắn (file Word chia Ex 1, Ex 2…, VD TL-W01-HW): làm hết các Ex rồi nộp một lần, máy chủ chấm, xem lại từng câu.
// Khác Extra practice: không báo đúng sai khi đang làm. Đáp án chỉ ở máy chủ (nop-bai: nop_bt / xem).
import { dongHan } from './trang-chu.js';
import { h, bao, cho, hoi, luc } from './giao-dien.js';
import { taiDeBT, nopBaiBT, layBaiNop } from './sb.js';
import { tinhLua } from './lua.js';
import { nhoKetQua } from './ket-qua.js';
import { anhR2 } from './lam-ws.js';
import { oCau, hopKetQua, icon } from './extra.js';

const khoaNhap = (S, ma) => 'plb:nhap:' + S.hs.maHS + ':' + ma;
const coLam = (x) => (Array.isArray(x) ? x.some((y) => String(y ?? '').trim()) : x && typeof x === 'object' ? x.seg != null : x != null && String(x).trim() !== '');
/** Câu đã trả lời đủ chưa (Điền / Nối: mọi chỗ; Sắp xếp: đủ mảnh) */
function daXong(c, x, coRong) {
  if (c.t === 'match' || (c.t === 'fill' && !coRong)) return Array.isArray(x) && x.length > 0 && x.every((y) => String(y ?? '').trim());
  if (c.t === 'order') return Array.isArray(x) && x.length === c.chips.length;
  return coLam(x);
}
/** "He plays football" → vị trí các mảnh đã xếp (để vẽ lại câu Sắp xếp) */
function viTriManh(chips, cau) {
  const tim = (con, dung) => {
    if (!con) return dung;
    for (let i = 0; i < chips.length; i++) {
      if (dung.includes(i) || !con.startsWith(chips[i])) continue;
      const r = tim(con.slice(chips[i].length).replace(/^ /, ''), [...dung, i]);
      if (r) return r;
    }
    return null;
  };
  return tim(String(cau || ''), []) || [];
}
const tenEx = (m) => 'Ex ' + m.so;

let L = null; // bài đang làm
function luuNhap() {
  if (!L || L.daNop || !L.daGo) return;
  try { localStorage.setItem(khoaNhap(L.S, L.d.ma), JSON.stringify({ loai: 'bt', tl: L.tl, giay: L.giay, ex: L.ex })); } catch (e) { }
}
export function dungBaiBT() {
  if (!L) return;
  luuNhap(); clearInterval(L.tick); removeEventListener('pagehide', luuNhap);
  L = null;
}

/* ======================= Khung chung: thanh trên, hàng Ex, cột số câu ======================= */
function khung({ goc, ve, tieuDe, phu, nut, dsEx, ex, doiEx, dauEx }) {
  goc.replaceChildren(h('div', { class: 'ep-man' },
    h('header', { class: 'ep-dau' },
      h('div', { class: 'khung' },
        h('a', { class: 'ep-lui', href: '#/hom-nay', 'aria-label': ve }, icon('lui')),
        h('div', { style: 'flex:1 1 240px;line-height:1.25;min-width:0' }, h('p', { class: 'nhan-nho', style: 'font-size:12px' }, phu),
          h('p', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:26px;line-height:1.05' }, tieuDe)),
        nut),
      dsEx.length > 1 ? h('div', { class: 'khung bt-hang-ex' }, h('nav', { class: 'ep-muc', 'aria-label': 'Các Ex trong bài' }, dsEx.map((m) =>
        h('button', { type: 'button', id: 'bt-ex-' + m.so, 'aria-current': m.so === ex ? 'page' : null, onclick: () => doiEx(m.so) }, dauEx(m))))) : null),
    h('main', { class: 'khung ep-hai-cot', id: 'bt-than' })));
  // thanh trên cao thấp tùy số Ex: hình và cột số câu đứng yên ngay dưới thanh này
  const tab = goc.querySelector('.ep-muc [aria-current]'), hang = goc.querySelector('.bt-hang-ex');
  if (tab && hang) hang.scrollLeft = tab.offsetLeft - hang.offsetLeft - 60; // điện thoại: đưa tab Ex đang làm vào tầm nhìn
  const man = goc.querySelector('.ep-man'); man.style.setProperty('--dau', man.querySelector('.ep-dau').offsetHeight + 'px');
  return goc.querySelector('#bt-than');
}
/** Ô số câu của mọi Ex ở cột phải. trangThai(m, c) → '' | 'da' | 'dung' | 'sai' */
function oSoCau(dsEx, ex, trangThai, chon) {
  const chu = { da: 'đã làm', dung: 'đúng', sai: 'sai' };
  return dsEx.map((m) => h('div', { class: 'bt-nhom-so' }, h('span', { class: 'mo' }, tenEx(m)),
    h('div', { class: 'ep-o-so' }, m.cau.map((c) => { const k = trangThai(m, c); return h('button', { type: 'button', class: k + (m.so === ex ? ' o-ex' : ''), 'aria-label': tenEx(m) + ' câu ' + c.n + ', ' + (chu[k] || 'chưa làm'), onclick: () => chon(m.so, c.n) }, c.n); }))));
}
const toiCau = (n) => { const e = document.getElementById('bt-cau-' + n); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
/** Hình / bảng số liệu của Ex hoặc của một câu. Bấm hình để phóng to. */
export function veKhoi(deId, khoi) {
  return (khoi || []).map((k) => {
    if (k.k === 'p') return h('p', { class: 'bt-hd' }, k.t);
    if (k.k === 'tbl') return h('div', { class: 'bang-khung bt-bang' }, h('table', { class: 'bang' }, h('tbody', null, k.rows.map((r) => h('tr', null, r.map((o) => h('td', null, o)))))));
    if (k.k === 'img' && (k.r2 || k.src)) return h('button', { type: 'button', class: 'bt-hinh', 'aria-label': 'Phóng to hình trong đề', onclick: (e) => { const i = e.currentTarget.querySelector('img'); if (i && i.src) phongTo(i.src); } }, anhR2(deId, k.r2, k.src));
    return null;
  });
}
function phongTo(src) {
  const truoc = document.activeElement;
  const dong = () => { nen.remove(); document.removeEventListener('keydown', phim); if (truoc) truoc.focus({ preventScroll: true }); };
  const phim = (e) => { if (e.key === 'Escape') dong(); };
  const nut = h('button', { type: 'button', class: 'nut', 'aria-label': 'Đóng hình', onclick: dong }, '✕ Đóng');
  const nen = h('div', { class: 'hop-nen bt-phong', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Hình trong đề', onclick: (e) => { if (e.target === nen) dong(); } }, nut, h('img', { src, alt: 'Hình trong đề' }));
  document.body.append(nen); document.addEventListener('keydown', phim); nut.focus();
}
/** Đầu Ex: hướng dẫn + hình. Hình cuối cùng đứng yên khi cuộn (màn hình lớn) để vừa nhìn hình vừa làm câu. */
const hinhEx = (deId, m) => (m.khoi ? h('div', { class: 'bt-khoi-ex' }, veKhoi(deId, m.khoi.filter((k) => k.k !== 'p'))) : null);
const dauExVe = (m) => [h('p', { class: 'nhan-nho' }, tenEx(m) + ' · ' + m.cau.length + ' câu'), m.ten ? h('h1', { class: 'bt-ten-ex' }, m.ten) : null, m.hd ? h('p', { class: 'bt-hd' }, m.hd) : null];
const loiMo = (goc, chu) => goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'trong' }, chu, ' ', h('a', { href: '#/hom-nay' }, 'Về trang Today'))));

/* ======================= Làm bài ======================= */
export async function moBaiBT(S, d, goc) {
  dungBaiBT();
  cho(true, 'Đang mở bài…');
  let pub;
  try { pub = await taiDeBT(d.id); } catch (e) { return loiMo(goc, e.message); } finally { cho(false); }
  const dsEx = (pub.muc || []).filter((m) => m.cau.length);
  if (!dsEx.length) return loiMo(goc, 'Bài này chưa có câu nào. Em báo thầy nhé.');
  let nhap = null;
  try { nhap = JSON.parse(localStorage.getItem(khoaNhap(S, d.ma)) || 'null'); } catch (e) { }
  if (nhap && nhap.loai !== 'bt') nhap = null;
  L = { S, d, goc, pub, dsEx, tl: (nhap && nhap.tl) || {}, giay: (nhap && nhap.giay) || 0, ex: (nhap && dsEx.some((m) => m.so === nhap.ex) && nhap.ex) || dsEx[0].so, daGo: !!nhap };
  // giờ làm bài: chỉ tính lúc em đang mở trang này
  L.tick = setInterval(() => { if (L && !document.hidden) L.giay++; }, 1000);
  addEventListener('pagehide', luuNhap);
  veLam();
}
const tlCua = (m, c) => (L.tl[m.so] || {})[c.n];
const xongCau = (m, c) => daXong(c, tlCua(m, c), L.pub.coRong);
const soXong = (m) => m.cau.filter((c) => xongCau(m, c)).length;

function veLam(cuonToi) {
  const { dsEx, pub, d } = L, m = dsEx.find((x) => x.so === L.ex), k = dsEx.indexOf(m), tong = dsEx.reduce((s, x) => s + x.cau.length, 0);
  const chuTab = (x) => { const xong = soXong(x) === x.cau.length; return [xong ? icon('dung') : null, tenEx(x)]; };
  const doiEx = (so, n) => { L.ex = so; luuNhap(); veLam(n); if (!n) scrollTo(0, 0); };
  const than = khung({ goc: L.goc, ve: 'Về Today (bài vẫn được lưu)', tieuDe: pub.ten || d.ten, phu: 'Bài về nhà · ' + d.ma + dongHan(L.S, d), dsEx, ex: m.so, doiEx, dauEx: chuTab,
    nut: h('button', { type: 'button', class: 'nut chinh', onclick: nop }, 'Nộp bài') });
  const ben = h('aside', { class: 'ep-ben' });
  const capNhat = () => {
    const da = dsEx.reduce((s, x) => s + soXong(x), 0);
    ben.replaceChildren(h('section', { class: 'the-phu', 'aria-labelledby': 'bt-h-so' },
      h('h2', { id: 'bt-h-so', style: 'font-size:17px' }, 'Đã làm ' + da + '/' + tong + ' câu'),
      h('div', { class: 'thanh', role: 'progressbar', 'aria-label': 'Số câu đã làm', 'aria-valuenow': da, 'aria-valuemin': 0, 'aria-valuemax': tong }, h('div', { style: 'background:var(--cam);width:' + da / tong * 100 + '%' })),
      oSoCau(dsEx, m.so, (x, c) => (xongCau(x, c) ? 'da' : ''), (so, n) => (so === L.ex ? toiCau(n) : doiEx(so, n))),
      h('p', { class: 'mo', style: 'margin:12px 0 0' }, 'Bài tự lưu trên máy này. Em sửa thoải mái trước khi nộp; nộp xong mới biết đúng sai.')));
    const tab = document.getElementById('bt-ex-' + m.so); if (tab) tab.replaceChildren(...chuTab(m).filter(Boolean));
  };
  than.append(h('section', { class: 'ep-than', 'aria-label': tenEx(m) }, h('div', null, dauExVe(m)), hinhEx(d.id, m),
    m.cau.map((c) => {
      let o;
      const doi = () => { (L.tl[m.so] = L.tl[m.so] || {})[c.n] = c.t === 'order' ? o.layTraLoi.viTri() : o.layTraLoi(); L.daGo = true; luuNhap(); capNhat(); };
      o = oCau({ ...c, batBuoc: !pub.coRong }, tlCua(m, c), null, doi, () => toiCau(c.n + 1));
      return h('article', { class: 'ep-cau bt-cau', id: 'bt-cau-' + c.n, 'aria-label': 'Câu ' + c.n }, h('span', { class: 'bt-so', 'aria-hidden': 'true' }, c.n), h('div', { class: 'bt-noi' }, veKhoi(d.id, c.khoi), o.el));
    }),
    h('div', { class: 'bt-chan' }, k > 0 ? h('button', { type: 'button', class: 'nut to', onclick: () => doiEx(dsEx[k - 1].so) }, '← ' + tenEx(dsEx[k - 1])) : h('span'),
      k + 1 < dsEx.length ? h('button', { type: 'button', class: 'nut chinh to', onclick: () => doiEx(dsEx[k + 1].so) }, 'Sang ' + tenEx(dsEx[k + 1]) + ' →') : h('button', { type: 'button', class: 'nut chinh to', onclick: nop }, 'Nộp bài'))), ben);
  capNhat();
  if (cuonToi) toiCau(cuonToi);
}

async function nop() {
  if (!L || L.dangNop) return;
  luuNhap();
  const thieu = L.dsEx.map((m) => ({ m, n: m.cau.length - soXong(m) })).filter((x) => x.n);
  if (!L.dsEx.some((m) => m.cau.some((c) => coLam(tlCua(m, c))))) return bao('Em chưa làm câu nào. Làm xong rồi mới nộp nhé.');
  const ok = await hoi({ tieuDe: 'Nộp bài nhé?', noiDung: (thieu.length ? 'Còn câu chưa làm: ' + thieu.map((x) => tenEx(x.m) + ' thiếu ' + x.n + ' câu').join(', ') + '. ' : 'Em làm đủ các câu rồi. ') + 'Nộp rồi thì không sửa được nữa.', co: 'Nộp bài', khong: 'Làm tiếp' });
  if (!ok || !L) return;
  const l = L; l.dangNop = true; cho(true, 'Đang nộp bài…');
  try {
    const gui = {};
    l.dsEx.forEach((m) => m.cau.forEach((c) => {
      const x = (l.tl[m.so] || {})[c.n];
      if (x == null) return;
      (gui[m.so] = gui[m.so] || {})[c.n] = c.t === 'order' ? x.map((i) => c.chips[i]).join(' ') : x;
    }));
    const r = await nopBaiBT(l.d.id, gui, l.giay);
    l.daNop = true;
    try { localStorage.removeItem(khoaNhap(l.S, l.d.ma)); } catch (e) { }
    const cuiCu = l.S.lua ? l.S.lua.cui : 0;
    try { l.S.baiNop = await layBaiNop(); l.S.lua = tinhLua(l.S.baiNop, l.S.luyen); } catch (e) { }
    nhoKetQua(r.ma_bai, r, l.S.lua ? Math.max(0, l.S.lua.cui - cuiCu) : 0);
    if (L === l) location.hash = '#/ket-qua/' + encodeURIComponent(r.ma_bai);
  } catch (e) { bao(e.message, 8); }
  finally { l.dangNop = false; cho(false); }
}

/* ======================= Xem kết quả ======================= */
export function veKetQuaBT(S, dl, goc, cuiMoi) {
  const { de, kq } = dl, dsEx = (de.muc || []).filter((m) => m.cau.length);
  const kqMuc = (m) => kq.muc.find((x) => x.so === m.so) || { cau: {}, dung: 0, tong: 0 };
  const laSai = (m, c) => (kqMuc(m).cau[c.n] || {}).trangThai !== 'dung';
  const conMo = S.de.find((d) => d.id === dl.de_id || d.id === de.id);
  const thang10 = /\/10$/.test(dl.diem || '') && kq.tong !== 10;
  let chiSai = false, ex = (dsEx.find((m) => m.cau.some((c) => laSai(m, c))) || dsEx[0]).so;
  const ve = (toi) => {
    const m = dsEx.find((x) => x.so === ex), km = kqMuc(m), k = dsEx.indexOf(m);
    const doiEx = (so, n) => { ex = so; if (n) chiSai = false; ve(n); if (!n) document.getElementById('bt-cau-ds').scrollIntoView({ block: 'start' }); };
    const than = khung({ goc, ve: 'Về Today', tieuDe: de.ten || de.tenKho, phu: 'Kết quả · ' + de.maKho + (dl.nop_luc ? ' · nộp ' + luc(new Date(dl.nop_luc)) : ''), dsEx, ex, doiEx,
      dauEx: (x) => [tenEx(x), h('span', { class: 'bt-diem-ex' + (kqMuc(x).dung === kqMuc(x).tong ? ' du' : '') }, kqMuc(x).dung + '/' + kqMuc(x).tong)],
      nut: conMo ? h('a', { class: 'nut', href: '#/lam/' + encodeURIComponent(conMo.ma) }, 'Làm lại') : null });
    const hien = m.cau.filter((c) => !chiSai || laSai(m, c)), soSai = kq.tong - kq.dung;
    than.append(h('section', { class: 'ep-than', 'aria-label': 'Kết quả ' + tenEx(m) },
      h('div', { class: 'ep-xong' },
        h('div', { class: 'ep-vong', role: 'img', 'aria-label': 'Đúng ' + kq.dung + ' trên ' + kq.tong + ' câu', style: '--p:' + Math.round(kq.diem / kq.tong * 100) + '%;--m:' + (kq.diem / kq.tong >= .8 ? '#3FBF7F' : '#FFA066') }, h('span', { style: !thang10 && kq.tong > 9 ? 'font-size:26px' : null }, thang10 ? dl.diem.replace('/10', '') : kq.dung + '/' + kq.tong)),
        h('div', { style: 'flex:1 1 260px' }, h('p', { class: 'nhan-nho', style: 'color:#FFA066' }, thang10 ? 'Điểm thang 10' : 'Đã nộp'),
          h('h1', null, soSai ? 'Đúng ' + kq.dung + '/' + kq.tong + ' câu' : 'Đúng hết, giỏi lắm!'),
          h('p', { style: 'margin:6px 0 0;color:#D8CCC2' }, [soSai ? 'Em xem lại ' + soSai + ' câu chưa đúng, mỗi câu có giải thích ngay bên dưới.' : 'Em xem lại giải thích để nhớ lâu hơn nhé.', kq.diem !== kq.dung ? ' Tính cả câu đúng một phần: ' + kq.diem + ' điểm.' : '', ' Làm trong ' + Math.max(1, Math.round((dl.giay_lam || 0) / 60)) + ' phút.'])),
        cuiMoi ? h('span', { class: 'ep-cui' }, '+' + cuiMoi + ' củi') : null),
      h('div', { id: 'bt-cau-ds', class: 'bt-dau-xem' }, h('div', { style: 'flex:1 1 300px' }, dauExVe(m)),
        km.dung < km.tong ? h('label', { class: 'o-chon' }, h('input', { type: 'checkbox', checked: chiSai, onchange: (e) => { chiSai = e.target.checked; ve(); } }), 'Chỉ xem câu chưa đúng') : h('span', { class: 'chip xong' }, 'Đúng hết Ex này')),
      hinhEx(de.id, m),
      hien.map((c) => {
        const r = km.cau[c.n], x = (dl.tra_loi[m.so] || {})[c.n];
        if (!r) return null;
        const o = oCau(c, c.t === 'order' ? viTriManh(c.chips, x) : x, r, () => { }, null);
        return h('article', { class: 'ep-cau bt-cau', id: 'bt-cau-' + c.n, 'aria-label': 'Câu ' + c.n }, h('span', { class: 'bt-so ' + (r.trangThai === 'dung' ? 'dung' : 'sai'), 'aria-hidden': 'true' }, c.n),
          h('div', { class: 'bt-noi' }, veKhoi(de.id, c.khoi), o.el, r.boTrong ? h('p', { class: 'mo', style: 'margin:0' }, 'Em chưa trả lời câu này.') : null, hopKetQua(r, null, c.t)));
      }),
      h('div', { class: 'bt-chan' }, k > 0 ? h('button', { type: 'button', class: 'nut to', onclick: () => doiEx(dsEx[k - 1].so) }, '← ' + tenEx(dsEx[k - 1])) : h('span'),
        k + 1 < dsEx.length ? h('button', { type: 'button', class: 'nut chinh to', onclick: () => doiEx(dsEx[k + 1].so) }, 'Xem ' + tenEx(dsEx[k + 1]) + ' →') : h('a', { class: 'nut chinh to', href: '#/hom-nay' }, 'Về Today'))),
    h('aside', { class: 'ep-ben' }, h('section', { class: 'the-phu', 'aria-labelledby': 'bt-h-kq' }, h('h2', { id: 'bt-h-kq', style: 'font-size:17px' }, 'Từng câu'),
      oSoCau(dsEx, ex, (x, c) => (laSai(x, c) ? 'sai' : 'dung'), (so, n) => { if (so === ex && !chiSai) toiCau(n); else doiEx(so, n); }))));
    if (toi) toiCau(toi);
  };
  ve();
}
