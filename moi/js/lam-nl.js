// Màn làm bài Nghe / Đọc: chọn phạm vi → làm bài (bài đọc trái, câu hỏi phải, thanh câu dưới).
// Bôi đen chữ trong bài đọc → Highlight / Note, như thi IELTS trên máy.
import { h, bao, hoi, cho } from './giao-dien.js';
import { linkNghe, nopBaiNL, layBaiNop } from './sb.js';
import { xongBaiThi } from './thi.js';
import { tinhLua } from './lua.js';
import { nhoKetQua } from './ket-qua.js';
import { taiDe, deTheoPhamVi, TF_CHON, khoaNhieu, tatCaO, daTraLoi, soTuQua } from './de-nl.js';
import { baiCuaDe, dongHan } from './trang-chu.js';

let R = null; // bài đang làm

const khoaNhap = (S, ma) => 'plb:nhap:' + S.hs.maHS + ':' + ma;
const mmss = (s) => { s = Math.max(0, Math.round(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function docNhap(S, ma) { try { return JSON.parse(localStorage.getItem(khoaNhap(S, ma)) || 'null'); } catch (e) { return null; } }

/* ================= Chọn phạm vi ================= */
export async function veChonPhamVi(S, d, noi) {
  const nhap = docNhap(S, d.ma);
  const tt = d.tt || { phan: [] };
  const daLam = baiCuaDe(d, S.baiNop);
  const nut = (pv, chu, phu, chinh) => h('a', { class: 'the-de' + (chinh ? ' noi' : ''), href: '#/lam/' + encodeURIComponent(d.ma) + '/' + pv },
    h('span', { class: 'giua' }, h('span', { class: 'ten', style: 'margin:0' }, chu), phu ? h('span', { class: 'mo' }, phu) : null),
    h('span', { class: 'nut' + (chinh ? ' chinh' : ''), 'aria-hidden': 'true' }, nhap && nhap.pv === pv ? 'Làm tiếp' : 'Bắt đầu'));
  const ten = d.loai === 'Listening' ? 'Section' : 'Passage';
  noi.replaceChildren(h('div', { class: 'khung', style: 'padding-top:32px;padding-bottom:48px;display:flex;flex-direction:column;gap:20px;max-width:900px' },
    h('a', { href: '#/kho-de', style: 'font-weight:600' }, '← Kho đề'),
    h('div', null, h('p', { class: 'nhan-nho' }, d.loai + ' · ' + d.khoa), h('h1', { class: 'so', style: 'font-size:48px;margin:4px 0 0' }, d.ma + ' · ' + d.ten),
      h('p', { class: 'phu', style: 'margin:8px 0 0' }, d.soCau + ' câu · ' + (daLam.length ? 'em đã luyện ' + daLam.length + ' lần' : 'em chưa làm đề này') + dongHan(S, d))),
    nhap ? h('p', { class: 'trong', style: 'border-style:solid;background:var(--do-dang-nhat);color:var(--do-dang)' }, 'Em đang làm dở ' + (nhap.tenPv || nhap.pv) + '. Bấm "Làm tiếp" để quay lại đúng chỗ.') : null,
    h('div', { class: 'nhom-the' }, h('h2', null, 'Làm cả đề'),
      nut('FULL', 'Full test', (d.loai === 'Reading' ? '60 phút' : 'nghe 1 lần, băng chạy liền') + ' · tính band', true)),
    tt.phan.length ? h('div', { class: 'nhom-the' }, h('h2', null, 'Luyện từng phần'),
      tt.phan.map((p) => h('div', { style: 'display:flex;flex-direction:column;gap:8px' },
        nut('P' + p.so, p.ten || ten + ' ' + p.so, (p.tu ? 'Câu ' + p.tu + '–' + p.den : '') + (p.chuDe ? ' · ' + p.chuDe : '')),
        (p.nhom || []).length > 1 ? h('div', { class: 'loc', style: 'padding-left:16px' }, p.nhom.map((g) =>
          h('a', { class: 'nut', style: 'min-height:40px;font-weight:500', href: '#/lam/' + encodeURIComponent(d.ma) + '/' + g.id },
            'Câu ' + g.tu + (g.den > g.tu ? '–' + g.den : '') + ' · ' + g.dang))) : null))) : null));
}

/* ================= Làm bài ================= */
export async function moBaiNL(S, d, pv, goc) {
  dungBai();
  goc.replaceChildren(h('p', { style: 'padding:48px' }, 'Đang mở đề…'));
  let de;
  try { de = deTheoPhamVi(await taiDe(d.id), pv); }
  catch (e) { goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'loi' }, e.message), h('a', { href: '#/kho-de' }, '← Kho đề'))); return; }
  const nhap = docNhap(S, d.ma);
  const conNhap = nhap && nhap.pv === de.pv && !(de.kieu === 'full' && Date.now() - nhap.t0 > 3 * 3600e3);
  let co = 1; try { co = Number(localStorage.getItem('plb:co')) || 1; } catch (e) { }
  R = { S, d, de, tl: conNhap ? nhap.tl || {} : {}, t0: conNhap ? nhap.t0 : Date.now(), to: conNhap ? nhap.to || {} : {}, toCau: conNhap ? nhap.toCau || {} : {}, xemLai: new Set(conNhap ? nhap.xemLai || [] : []), p: 0, cur: null, co, goc };
  veKhung();
}

export function dungBai() {
  if (!R) return;
  try { luuTo(); } catch (e) { }
  clearInterval(R.tick);
  if (R.au) { try { R.au.el.pause(); R.au.el.src = ''; } catch (e) { } }
  document.removeEventListener('selectionchange', R.theoChon);
  document.removeEventListener('mousedown', R.bamNgoai);
  window.removeEventListener('pagehide', luuTo);
  dongMenu();
  R = null;
}

function luuNhap() {
  if (!R || R.daNop || R.xem) return;
  try {
    localStorage.setItem(khoaNhap(R.S, R.d.ma), JSON.stringify({ pv: R.de.pv, tenPv: R.de.tenPv, tl: R.tl, t0: R.t0, to: R.to, toCau: R.toCau, xemLai: [...R.xemLai] }));
    const s = document.getElementById('thi-luu'); if (s) s.textContent = 'Đã lưu nháp trên máy lúc ' + new Date().toTimeString().slice(0, 5);
  } catch (e) { }
}
function datTL(n, v) {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) delete R.tl[n]; else R.tl[n] = v;
  luuNhap(); // lưu ngay: đóng trang lúc nào cũng không mất câu vừa làm
  veNav();
}

function veKhung() {
  const de = R.de;
  const dongHo = h('span', { class: 'so', id: 'thi-gio', style: 'font-size:26px' }, '00:00');
  const nutNop = h('button', { class: 'nut chinh', type: 'button', onclick: nop }, 'Nộp bài');
  const tabs = de.phan.length > 1 ? h('div', { class: 'loc', role: 'tablist', 'aria-label': 'Các phần' }, de.phan.map((p, i) =>
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(i === R.p), 'aria-pressed': String(i === R.p), onclick: () => chonPhan(i) }, p.ten))) : h('b', null, de.phan[0].ten);
  R.goc.replaceChildren(h('div', { class: 'thi', style: '--co:' + R.co },
    h('header', { class: 'thi-tren' },
      h('a', { href: '#/lam/' + encodeURIComponent(R.d.ma), class: 'thi-lui', 'aria-label': 'Thoát, bài vẫn được lưu nháp' }, '←'),
      h('div', { style: 'flex:1;min-width:200px;line-height:1.25' },
        h('div', { class: 'so', style: 'font-size:20px;font-weight:800' }, de.ma + ' · ' + de.loai + ' ' + de.tenPv),
        h('div', { id: 'thi-luu', style: 'font-size:13px;color:#D8CCC2' }, R.S.hs.hoTen + ' · bài tự lưu nháp trên máy' + dongHan(R.S, R.d))),
      h('div', { class: 'thi-dong-ho' }, h('span', { id: 'thi-gio-nhan', style: 'font-size:12px;color:#D8CCC2' }, ''), dongHo),
      nutNop),
    h('div', { class: 'thi-cong' }, tabs, h('span', { style: 'flex:1' }),
      h('span', { class: 'mo' }, de.loai === 'Reading' ? 'Bôi đen chữ trong bài hoặc câu hỏi: chọn Highlight / Note' : 'Bôi đen chữ trong câu hỏi: chọn Highlight / Note'),
      h('button', { class: 'nut', type: 'button', style: 'min-height:36px', title: 'Đánh dấu câu đang làm để xem lại', onclick: () => { if (R.cur == null) return bao('Em bấm vào một câu trước nhé.'); R.xemLai.has(R.cur) ? R.xemLai.delete(R.cur) : R.xemLai.add(R.cur); luuNhap(); veNav(); } }, '⚑ Xem lại'),
      h('button', { class: 'nut', type: 'button', style: 'min-height:36px', 'aria-label': 'Chữ nhỏ hơn', onclick: () => doiCo(-0.1) }, 'A−'),
      h('button', { class: 'nut', type: 'button', style: 'min-height:36px', 'aria-label': 'Chữ to hơn', onclick: () => doiCo(0.1) }, 'A+')),
    de.loai === 'Listening' ? h('div', { class: 'thi-nghe', id: 'thi-nghe' }) : null,
    h('div', { class: 'thi-than' },
      h('article', { class: 'thi-doc', id: 'thi-doc', 'aria-label': de.loai === 'Reading' ? 'Bài đọc' : 'Transcript' }),
      h('section', { class: 'thi-cau', id: 'thi-cau', 'aria-label': 'Câu hỏi' })),
    h('nav', { class: 'thi-duoi', 'aria-label': 'Chuyển câu' }, h('div', { id: 'thi-so', class: 'thi-so' }), h('span', { style: 'flex:1' }), h('span', { id: 'thi-dem', class: 'phu', style: 'font-size:13px' }))));
  const cauHop = document.getElementById('thi-cau');
  cauHop.addEventListener('mouseup', () => setTimeout(moMenuChon, 0));
  cauHop.addEventListener('keyup', (e) => { if (e.shiftKey) setTimeout(moMenuChon, 0); });
  cauHop.addEventListener('click', (e) => { const m = e.target.closest('mark.hl'); if (m && window.getSelection().isCollapsed) { e.stopPropagation(); moMenuDanhDau(m); } }, true);
  veDoc(); veCau(); veNav(); chayGio();
  if (de.loai === 'Listening') moNghe();
  // hộp Highlight / Note theo vùng chọn: bỏ chọn thì tắt. Hộp của chỗ đã tô / ô ghi note: bấm ra ngoài mới tắt.
  R.theoChon = () => { if (!window.getSelection().toString()) setTimeout(() => { if (!window.getSelection().toString()) document.querySelectorAll('.chon-menu.theo-chon').forEach((m) => m.remove()); }, 150); };
  R.bamNgoai = (e) => { if (!e.target.closest('.chon-menu') && !e.target.closest('mark.hl')) dongMenu(); };
  document.addEventListener('selectionchange', R.theoChon);
  document.addEventListener('mousedown', R.bamNgoai);
  window.addEventListener('pagehide', luuTo);
}

function doiCo(d) {
  R.co = Math.round(Math.min(1.5, Math.max(0.85, R.co + d)) * 100) / 100;
  try { localStorage.setItem('plb:co', String(R.co)); } catch (e) { }
  document.querySelector('.thi').style.setProperty('--co', R.co);
}

function chonPhan(i) {
  luuTo(); R.p = i;
  document.querySelectorAll('.thi-cong [role=tab]').forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.setAttribute('aria-pressed', String(k === i)); });
  veDoc(); veCau(); veNav();
  document.getElementById('thi-doc').scrollTop = 0; document.getElementById('thi-cau').scrollTop = 0;
}

/* ---------- Bài đọc ---------- */
function veRuns(cha, runs, oTrong) {
  (runs || []).forEach((x) => {
    if (x.o != null) { if (oTrong) cha.append(oTrong(x.o)); return; }
    let n = document.createTextNode(x.t || '');
    if (x.u) n = h('u', null, n);
    if (x.i) n = h('i', null, n);
    if (x.b) n = h('b', null, n);
    cha.append(n);
  });
  return cha;
}
const chuRuns = (r) => (r || []).map((x) => x.t || '').join('');
function veBang(b, oTrong) {
  return h('table', null, h('tbody', null, (b.rows || []).map((row) => h('tr', null, row.map((cell) => {
    const td = h('td');
    (cell || []).forEach((p, k) => { if (p.img) td.append(h('img', { src: p.img, alt: '' })); if (k && (p.r || []).length) td.append(h('br')); veRuns(td, p.r, oTrong); });
    return td;
  })))));
}
function veDoan(hop, blocks, boDau) {
  (blocks || []).forEach((b, i) => {
    if (b.k === 'img') { hop.append(h('img', { src: b.src, alt: 'Hình minh họa' })); return; }
    if (b.k === 'tbl') { hop.append(veBang(b)); return; }
    if (b.k !== 'p') return;
    const t = chuRuns(b.r).trim();
    if (!t || (boDau && i === 0 && t === boDau)) return;
    const p = h('p');
    if (b.chu) p.append(h('b', { class: 'chu-doan' }, b.chu), ' ');
    hop.append(veRuns(p, b.r));
  });
}
function veDoc() {
  const de = R.de, p = de.phan[R.p], hop = document.getElementById('thi-doc');
  const chu = h('div', { class: 'thi-chu', id: 'thi-chu' });
  if (de.loai === 'Reading') {
    if (R.to[p.so] && !R.xem) chu.innerHTML = R.to[p.so]; // bản đã tô / ghi chú (do chính web này tạo, lưu trên máy em)
    else veDoan(chu, p.baiDoc, p.chuDe);
  } else if (R.xem) {
    const t = (R.bai || []).find((x) => x.so === p.so);
    if (t && t.doan.length) t.doan.forEach((x) => chu.append(h('p', null, x)));
    else chu.append(h('p', { class: 'phu' }, 'Đề này chưa có transcript.'));
  } else chu.append(h('p', { class: 'phu' }, p.coTranscript ? 'Transcript của ' + p.ten + ' sẽ hiện ở đây sau khi em nộp bài.' : 'Đề này chưa có transcript.'));
  hop.replaceChildren(h('p', { class: 'nhan-nho', style: 'color:var(--' + (de.loai === 'Reading' ? 'R' : 'L') + ')' }, p.ten),
    p.chuDe ? h('h1', { class: 'thi-tieu-de' }, p.chuDe) : null, chu);
  if (de.loai === 'Reading' && !R.xem) {
    chu.addEventListener('mouseup', () => setTimeout(moMenuChon, 0));
    chu.addEventListener('keyup', (e) => { if (e.shiftKey) setTimeout(moMenuChon, 0); });
    chu.addEventListener('click', (e) => { const m = e.target.closest('mark.hl'); if (m && window.getSelection().isCollapsed) moMenuDanhDau(m); });
  }
}
function luuTo() {
  const chu = document.getElementById('thi-chu');
  if (R && R.de.loai === 'Reading' && chu && chu.querySelector('mark.hl')) { R.to[R.de.phan[R.p].so] = chu.innerHTML; luuNhap(); }
}

/* ---------- Highlight / Note ---------- */
function dongMenu() { document.querySelectorAll('.chon-menu').forEach((m) => m.remove()); }
function viTriMenu(rect, menu) {
  document.body.append(menu);
  const w = menu.offsetWidth;
  menu.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, rect.left + rect.width / 2 - w / 2)) + 'px';
  menu.style.top = (rect.top > 70 ? rect.top - menu.offsetHeight - 8 : rect.bottom + 8) + 'px';
}
// Bài đọc: lưu cả đoạn HTML đã tô. Câu hỏi: lưu vị trí chữ (đầu, cuối) vì câu hỏi luôn được vẽ lại từ đề.
const BO_QUA = 'button, select, option, input, textarea, label.pa, .nhom-nut, .so-cau, .nhan-ghi';
function nodeChu(goc, loc) {
  const ds = [], w = document.createTreeWalker(goc, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode; if (n.data.trim() && !(loc && n.parentElement.closest(BO_QUA))) ds.push(n); }
  return ds;
}
function bocNode(ds, khoang, id, ghiChu) {
  ds.forEach((n, i) => {
    const [a, b] = khoang(n);
    if (a >= b) return;
    const giua = n.splitText(a); giua.splitText(b - a);
    const m = h('mark', { class: 'hl' + (ghiChu ? ' ghi' : ''), 'data-id': id, title: ghiChu || null });
    if (ghiChu) m.dataset.note = ghiChu;
    giua.replaceWith(m); m.append(giua);
    if (ghiChu && i === ds.length - 1) m.after(h('sup', { class: 'nhan-ghi', 'data-id': id }, 'Note'));
  });
}
const idMoi = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
function boc(range, goc, ghiChu) { // bài đọc
  const ds = nodeChu(goc, false).filter((n) => range.intersectsNode(n));
  bocNode(ds, (n) => [n === range.startContainer ? range.startOffset : 0, n === range.endContainer ? range.endOffset : n.data.length], idMoi(), ghiChu);
}
/** Vị trí (đầu, cuối) của vùng chọn trong chữ của câu hỏi, bỏ qua chữ trong nút / ô nhập */
function viTriCau(range) {
  let pos = 0, dau = null, cuoi = null;
  nodeChu(document.getElementById('thi-cau'), true).forEach((n) => {
    if (range.intersectsNode(n)) {
      const a = n === range.startContainer ? range.startOffset : 0, b = n === range.endContainer ? range.endOffset : n.data.length;
      if (a < b) { if (dau == null) dau = pos + a; cuoi = pos + b; }
    }
    pos += n.data.length;
  });
  return dau == null ? null : [dau, cuoi];
}
function apToCau() {
  const ds = (R.toCau[R.de.phan[R.p].so] || []).slice().sort((x, y) => y.a - x.a);
  ds.forEach((t) => {
    let pos = 0;
    const can = [];
    nodeChu(document.getElementById('thi-cau'), true).forEach((n) => {
      const a = Math.max(t.a, pos), b = Math.min(t.b, pos + n.data.length);
      if (a < b) can.push([n, a - pos, b - pos]);
      pos += n.data.length;
    });
    const kh = new Map(can.map(([n, a, b]) => [n, [a, b]]));
    bocNode(can.map((x) => x[0]), (n) => kh.get(n), t.id, t.note || '');
  });
}
function themToCau(range, ghiChu) {
  const vt = viTriCau(range); if (!vt) return;
  const so = R.de.phan[R.p].so;
  (R.toCau[so] = R.toCau[so] || []).push({ a: vt[0], b: vt[1], note: ghiChu || '', id: idMoi() });
  luuNhap(); veCau();
}
function vungChon(sel) {
  for (const id of ['thi-chu', 'thi-cau']) {
    const g = document.getElementById(id);
    if (g && g.contains(sel.anchorNode) && g.contains(sel.focusNode)) return id;
  }
  return null;
}
function moMenuChon() {
  document.querySelectorAll('.chon-menu.theo-chon').forEach((m) => m.remove());
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.toString().trim()) return; // chỉ bấm, không bôi: giữ nguyên hộp của chỗ đã tô
  dongMenu();
  const vung = vungChon(sel);
  if (!vung || (vung === 'thi-chu' && R.de.loai !== 'Reading')) return;
  if (sel.anchorNode.parentElement && sel.anchorNode.parentElement.closest('input, textarea, select')) return;
  const range = sel.getRangeAt(0), rect = range.getBoundingClientRect();
  if (vung === 'thi-cau' && !viTriCau(range)) return;
  const to = (ghiChu) => { if (vung === 'thi-chu') { boc(range, document.getElementById('thi-chu'), ghiChu); luuTo(); } else themToCau(range, ghiChu); };
  const menu = h('div', { class: 'chon-menu theo-chon', role: 'menu', 'aria-label': 'Với phần chữ đang chọn' },
    h('button', { type: 'button', role: 'menuitem', class: 'vang', onclick: () => { to(''); sel.removeAllRanges(); dongMenu(); } }, 'Highlight'),
    h('button', { type: 'button', role: 'menuitem', onclick: () => moGhiChu(rect, null, (t) => to(t)) }, 'Note'));
  viTriMenu(rect, menu);
}
function moGhiChu(rect, m, luu) {
  dongMenu();
  const o = h('textarea', { rows: 3, 'aria-label': 'Ghi chú', placeholder: 'Ghi chú của em…' }, m ? m.dataset.note : '');
  const menu = h('div', { class: 'chon-menu ghi-o', role: 'dialog', 'aria-label': 'Ghi chú' }, o,
    h('div', { style: 'display:flex;gap:6px;justify-content:flex-end' },
      h('button', { type: 'button', onclick: dongMenu }, 'Hủy'),
      h('button', { type: 'button', class: 'vang', onclick: () => {
        const t = o.value.trim(); if (!t) return dongMenu();
        luu(t); window.getSelection().removeAllRanges(); dongMenu();
      } }, 'Lưu')));
  viTriMenu(rect, menu); o.focus();
}
function moMenuDanhDau(m) {
  dongMenu();
  const id = m.dataset.id, rect = m.getBoundingClientRect(), trongCau = !!m.closest('#thi-cau');
  const so = R.de.phan[R.p].so;
  const suaCau = (fn) => { R.toCau[so] = fn(R.toCau[so] || []); luuNhap(); veCau(); dongMenu(); };
  const boHet = () => {
    if (trongCau) return suaCau((ds) => ds.filter((t) => t.id !== id));
    document.querySelectorAll('#thi-chu [data-id="' + id + '"]').forEach((x) => x.tagName === 'SUP' ? x.remove() : x.replaceWith(...x.childNodes));
    document.getElementById('thi-chu').normalize(); dongMenu();
    R.to[so] = document.getElementById('thi-chu').innerHTML; luuNhap();
  };
  const suaNote = (t) => {
    if (trongCau) return suaCau((ds) => ds.map((x) => x.id === id ? { ...x, note: t } : x));
    document.querySelectorAll('#thi-chu mark[data-id="' + id + '"]').forEach((x) => { x.dataset.note = t; x.title = t; });
    luuTo();
  };
  const menu = h('div', { class: 'chon-menu', role: 'menu' },
    m.dataset.note ? h('span', { class: 'ghi-noi-dung' }, m.dataset.note) : null,
    m.dataset.note ? h('button', { type: 'button', onclick: () => moGhiChu(rect, m, suaNote) }, 'Sửa note') : null,
    h('button', { type: 'button', onclick: boHet }, 'Bỏ ' + (m.dataset.note ? 'note' : 'highlight')));
  viTriMenu(rect, menu);
}

/* ---------- Câu hỏi ---------- */
function oTrongDong(o) {
  if (R.xem) return h('span', { class: 'o-dong', id: 'o-' + o.n }, h('span', { class: 'so-cau' }, o.n), oXem(o.n));
  const w = h('span', { class: 'o-dong', id: 'o-' + o.n }, h('span', { class: 'so-cau' }, o.n));
  let ctl;
  if (o.kieu === 'chu') {
    ctl = h('input', { value: R.tl[o.n] || '', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Câu ' + o.n });
    const kt = () => ctl.classList.toggle('qua', soTuQua(ctl.value, o));
    ctl.addEventListener('input', () => { datTL(o.n, ctl.value.trim()); kt(); }); kt();
  } else {
    ctl = h('select', { 'aria-label': 'Câu ' + o.n }, h('option', { value: '' }, '–'), (TF_CHON[o.kieu] || o.chon || []).map((c) => h('option', { value: c }, c)));
    ctl.value = R.tl[o.n] || ''; ctl.addEventListener('change', () => datTL(o.n, ctl.value));
  }
  ctl.addEventListener('focus', () => chonCau(o.n));
  w.append(ctl);
  return w;
}
function phuongAnNhieu(o, chu, runs) {
  if (R.xem) {
    const key = khoaNhieu(o), chon = (R.tl[key] || []).includes(chu), dung = dapAnNhieu(key).includes(chu);
    return h('div', { class: 'pa chk xem ' + (chon ? (dung ? 'dung' : 'sai') : dung ? 'dap-an' : ''), 'data-n': key },
      h('span', { class: 'dau-xem', 'aria-hidden': 'true' }, chon ? (dung ? '✓' : '✗') : dung ? '✓' : ''), chon && !dung ? h('s', null, h('b', null, chu), ' ', veRuns(h('span'), runs)) : [h('b', null, chu), veRuns(h('span'), runs)],
      chon && !dung ? h('span', { class: 'nhan-xem' }, 'em chọn') : !chon && dung ? h('span', { class: 'nhan-xem' }, 'đáp án') : null);
  }
  const key = khoaNhieu(o), on = (R.tl[key] || []).includes(chu);
  const d = h('label', { class: 'pa chk', 'data-n': key }, h('input', { type: 'checkbox', checked: on }), h('b', null, chu), veRuns(h('span'), runs));
  d.querySelector('input').addEventListener('change', (e) => {
    const ds = (R.tl[key] || []).slice(), i = ds.indexOf(chu), toiDa = o.so || (o.nhom || []).length || 2;
    if (i > -1) ds.splice(i, 1);
    else { if (ds.length >= toiDa) { e.target.checked = false; return bao('Chỉ chọn ' + toiDa + ' đáp án. Bỏ chọn một đáp án trước nhé.'); } ds.push(chu); }
    datTL(key, ds.sort()); chonCau(key);
  });
  return d;
}
function nhomNut(n, ds, hienThi) {
  if (R.xem) {
    const c = R.kq.kq[n] || {}, da = String(c.dapAn || '').toUpperCase(), tl = R.tl[n];
    return h('div', { class: 'nhom-nut xem', 'aria-label': 'Câu ' + n }, ds.map((v) => {
      const laDa = v.toUpperCase() === da, laTl = v === tl;
      return h('span', { class: 'nut-xem ' + (laTl ? (laDa ? 'dung' : 'sai') : laDa ? 'dap-an' : '') },
        laTl || laDa ? h('span', { class: 'dau-xem', 'aria-hidden': 'true' }, laTl && !laDa ? '✗' : '✓') : null, laTl && !laDa ? h('s', null, hienThi ? hienThi(v) : v) : hienThi ? hienThi(v) : v,
        laTl && !laDa ? h('span', { class: 'nhan-xem' }, 'em chọn') : !laTl && laDa ? h('span', { class: 'nhan-xem' }, 'đáp án') : null);
    }), tl ? null : h('span', { class: 'nhan-xem bo-trong' }, 'em bỏ trống'), nutKinh(n));
  }
  const g = h('div', { class: 'nhom-nut', role: 'radiogroup', 'aria-label': 'Câu ' + n });
  ds.forEach((v) => {
    const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(R.tl[n] === v), onclick: () => {
      const moi = R.tl[n] === v ? '' : v; datTL(n, moi); chonCau(n);
      g.querySelectorAll('button').forEach((x, k) => x.setAttribute('aria-checked', String(ds[k] === moi)));
    } }, hienThi ? hienThi(v) : v);
    g.append(b);
  });
  return g;
}
function mucCau(b, O) {
  const n = b.so[0], o = O[n];
  const c = h('div', { class: 'cau', id: 'o-' + n },
    h('div', { class: 'cau-dau' }, h('span', { class: 'so-cau to' }, b.so.length > 1 ? b.so[0] + '–' + b.so.at(-1) : n), veRuns(h('div', { class: 'cau-chu' }), b.r)));
  if (!o) return c;
  if (o.kieu === 'tf' || o.kieu === 'yn') c.append(nhomNut(n, TF_CHON[o.kieu]));
  else if (o.kieu === 'nhieu') c.append(h('div', { class: 'ds-pa' }, b.ds.map((m) => phuongAnNhieu(o, m.chu, m.r)), R.xem ? nutKinh(khoaNhieu(o)) : null));
  else if (o.kieu === 'chon' && b.ds && b.ds.length) {
    const theo = {}; b.ds.forEach((m) => { theo[m.chu] = m; });
    c.append(nhomNut(n, b.ds.map((m) => m.chu), (chu) => [h('b', null, chu), ' ', veRuns(h('span'), theo[chu].r)]));
    c.lastChild.classList.add('doc');
  } else if (R.xem) {
    c.append(h('div', { style: 'margin-top:6px' }, oXem(n)));
  } else if (o.kieu === 'chu') {
    const ip = h('input', { class: 'go', value: R.tl[n] || '', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Câu ' + n });
    const kt = () => ip.classList.toggle('qua', soTuQua(ip.value, o));
    ip.addEventListener('input', () => { datTL(n, ip.value.trim()); kt(); }); ip.addEventListener('focus', () => chonCau(n)); kt();
    c.append(ip);
  } else {
    const s = h('select', { 'aria-label': 'Câu ' + n }, h('option', { value: '' }, 'Chọn…'), (o.chon || []).map((x) => h('option', { value: x }, x)));
    s.value = R.tl[n] || ''; s.addEventListener('change', () => { datTL(n, s.value); chonCau(n); });
    c.append(s);
  }
  if (!R.xem) c.addEventListener('click', () => chonCau(o.kieu === 'nhieu' ? khoaNhieu(o) : n));
  return c;
}
function veNhom(g) {
  const O = {}; g.o.forEach((o) => { O[o.n] = o; });
  const giay = h('div', { class: 'giay', id: 'g-' + g.id });
  const trongCau = new Set(); g.blocks.forEach((b) => { if (b.k === 'cau' && b.ds && b.ds.length) b.so.forEach((n) => trongCau.add(n)); });
  const nhieuChung = g.o.filter((o) => o.kieu === 'nhieu').find((o) => !trongCau.has(o.n));
  g.blocks.forEach((b, bi) => {
    if (b.k === 'img') { giay.append(h('img', { src: b.src, alt: 'Hình của câu hỏi' })); return; }
    if (b.k === 'tbl') { giay.append(veBang(b, (n) => O[n] ? oTrongDong(O[n]) : '(' + n + ')')); return; }
    if (b.k === 'pa') {
      if (nhieuChung) { giay.append(phuongAnNhieu(nhieuChung, b.chu, b.r)); return; }
      giay.append(h('div', { class: 'pa' }, h('b', null, b.chu), veRuns(h('span'), b.r))); return;
    }
    if (b.k === 'cau') { giay.append(mucCau(b, O)); return; }
    if (b.k !== 'p') return;
    const t = chuRuns(b.r).trim();
    const p = h('p', { class: bi === 0 && /^Questions?\s+\d/i.test(t) ? 'tieu-nhom' : '' });
    let coO = false;
    veRuns(p, b.r, (n) => { coO = true; return O[n] ? oTrongDong(O[n]) : '(' + n + ')'; });
    if (p.textContent.trim() || coO) giay.append(p);
  });
  return giay;
}
function veCau() {
  const p = R.de.phan[R.p], hop = document.getElementById('thi-cau');
  hop.replaceChildren(...p.nhom.map(veNhom),
    R.p < R.de.phan.length - 1 ? h('button', { class: 'nut', type: 'button', style: 'align-self:flex-end', onclick: () => chonPhan(R.p + 1) }, 'Sang ' + R.de.phan[R.p + 1].ten + ' →') : null);
  apToCau();
}
function chonCau(n) { R.cur = n; veNav(); }

/* ---------- Thanh câu ---------- */
function veNav() {
  const hop = document.getElementById('thi-so'); if (!hop) return;
  const all = tatCaO(R.de);
  let da = 0, pTruoc = -1;
  const ds = [];
  all.forEach((x) => {
    if (x.pi !== pTruoc && R.de.phan.length > 1) { pTruoc = x.pi; ds.push(h('span', { class: 'nhan-phan' }, (R.de.loai === 'Listening' ? 'S' : 'P') + R.de.phan[x.pi].so)); }
    if (R.xem) {
      const c = R.kq.kq[x.o.n], dung = !!(c && c.dung); if (dung) da++;
      ds.push(h('button', { type: 'button', class: (dung ? 'dung' : 'sai') + (R.cur === x.o.n ? ' dang' : ''), 'aria-label': 'Câu ' + x.o.n + (dung ? ', đúng' : ', sai'), onclick: () => { R.cur = x.o.n; denCau(x); } }, x.o.n));
      return;
    }
    const ok = daTraLoi(x.o, R.tl); if (ok) da++;
    const key = x.o.kieu === 'nhieu' ? khoaNhieu(x.o) : x.o.n;
    const lop = [ok ? 'da' : '', R.cur === key || R.cur === x.o.n ? 'dang' : '', R.xemLai.has(x.o.n) || R.xemLai.has(key) ? 'xem' : ''].join(' ');
    ds.push(h('button', { type: 'button', class: lop, 'aria-label': 'Câu ' + x.o.n + (ok ? ', đã làm' : ', chưa làm'), onclick: () => denCau(x) }, x.o.n));
  });
  hop.replaceChildren(...ds);
  document.getElementById('thi-dem').textContent = da + '/' + all.length + (R.xem ? ' câu đúng' : ' câu đã làm');
}
function denCau(x) {
  if (x.pi !== R.p) chonPhan(x.pi);
  const key = x.o.kieu === 'nhieu' ? khoaNhieu(x.o) : x.o.n;
  const t = document.getElementById('o-' + x.o.n) || document.querySelector('#thi-cau .pa.chk[data-n="' + key + '"]') || document.getElementById('g-' + x.g.id);
  if (!t) return;
  t.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const f = t.matches('input,select,button') ? t : t.querySelector('input,select,button');
  if (f && !R.xem) setTimeout(() => f.focus({ preventScroll: true }), 300);
  if (R.xem) { t.classList.remove('nhay'); void t.offsetWidth; t.classList.add('nhay'); veNav(); } else chonCau(key);
}

/* ---------- Đồng hồ ---------- */
function chayGio() {
  const de = R.de, tong = de.loai === 'Reading' ? (de.kieu === 'full' ? 3600 : de.kieu === 'phan' ? 1200 : 0) : 0;
  const nhan = document.getElementById('thi-gio-nhan');
  nhan.textContent = tong ? 'còn lại' : 'đã làm';
  const ve = () => {
    const e = document.getElementById('thi-gio'); if (!e || !R) return;
    const da = (Date.now() - R.t0) / 1000;
    if (!tong) { e.textContent = mmss(da); return; }
    const con = tong - da;
    e.textContent = (con < 0 ? '+' : '') + mmss(Math.abs(con));
    e.style.color = con < 300 ? '#FF8A80' : '';
    if (con <= 0 && !R.baoHet) { R.baoHet = true; nhan.textContent = 'quá giờ'; bao('Hết giờ rồi. Em kiểm tra lại rồi nộp bài nhé.', 6); }
  };
  ve(); R.tick = setInterval(ve, 1000);
}

/* ---------- Audio (Listening) ---------- */
function dsBang() {
  const a = R.de.audio || [];
  if (!a.length || !a.some((x) => x.id)) return [];
  if (a.every((x) => x.id === a[0].id)) return [{ id: a[0].id, r2: a[0].r2, tu: a[0].batDau || 0, den: R.de.kieu === 'full' ? null : a[0].ketThuc }];
  return a.filter((x) => x.id).map((x) => ({ id: x.id, r2: x.r2, tu: 0, den: null, so: x.so }));
}
function moNghe() {
  const hop = document.getElementById('thi-nghe'), ds = dsBang();
  const trangThai = h('span', { class: 'phu', style: 'font-size:13px' }, 'Đang tải audio…');
  if (!ds.length) { hop.replaceChildren(h('span', { class: 'phu' }, 'Đề này chưa có file nghe. Em báo thầy nhé.')); return; }
  if (ds.some((x) => !x.r2)) { hop.replaceChildren(h('span', { class: 'loi' }, 'File nghe của đề này chưa được chép lên máy chủ mới. Em báo thầy bấm Đồng bộ kho đề nhé.')); return; }
  const full = R.de.kieu === 'full', gioiHan = R.de.soLanNghe || (full ? 1 : 0);
  const A = R.au = { ds, i: 0, el: new Audio(), lan: 0, xong: false };
  A.el.preload = 'auto';
  const nut = h('button', { class: 'nut chinh', type: 'button', disabled: true, 'aria-label': 'Phát', style: 'min-width:56px' }, '▶');
  const lui = full ? null : h('button', { class: 'nut', type: 'button', 'aria-label': 'Lùi 5 giây' }, '−5s');
  const thanh = h('div', { class: 'thanh', style: 'flex:1;max-width:none;height:10px;background:var(--ke-2);cursor:' + (full ? 'default' : 'pointer') }, h('div', { style: 'width:0' }));
  const gio = h('span', { class: 'so', style: 'font-size:20px;min-width:110px;text-align:right' }, '00:00 / --:--');
  hop.replaceChildren(...[nut, lui, thanh, gio, trangThai, gioiHan ? h('span', { class: 'chip do' }, gioiHan === 1 ? 'Chỉ nghe 1 lần' : 'Nghe tối đa ' + gioiHan + ' lần') : null].filter(Boolean));
  A.link = {};
  const nap = (i) => new Promise(async (res) => {
    A.i = i; const tr = ds[i];
    try { A.link[tr.r2] = A.link[tr.r2] || await linkNghe(R.de.deId, tr.r2); }
    catch (e) { trangThai.textContent = e.message; return res(false); }
    if (!R || R.au !== A) return res(false);
    A.el.src = A.link[tr.r2];
    const xong = (ok) => { clearTimeout(t); res(ok); };
    const t = setTimeout(() => xong(false), 20000);
    A.el.onloadedmetadata = () => { try { A.el.currentTime = tr.tu || 0; } catch (e) { } xong(true); };
    A.el.onerror = () => xong(false);
  });
  const doDai = () => { const tr = ds[A.i]; return ((tr.den != null ? tr.den : A.el.duration) || 0) - (tr.tu || 0); };
  A.el.ontimeupdate = () => {
    if (!R || R.au !== A) return;
    const tr = ds[A.i], vt = A.el.currentTime - (tr.tu || 0), dd = doDai();
    gio.textContent = mmss(vt) + ' / ' + (dd > 0 ? mmss(dd) : '--:--');
    thanh.firstChild.style.width = dd > 0 ? Math.min(100, vt / dd * 100) + '%' : '0';
    if (tr.den != null && A.el.currentTime >= tr.den) { A.el.pause(); het(); }
    if (R.de.kieu === 'full' && R.de.audio.length > 1 && ds.length === 1) { // 1 file cho cả đề: tự chuyển section theo mốc
      let s = 0; R.de.audio.forEach((x, k) => { if (x.batDau != null && A.el.currentTime >= x.batDau) s = k; });
      if (s !== A.sec) { A.sec = s; if (s !== R.p) chonPhan(s); }
    }
  };
  const het = async () => {
    if (A.dangHet) return; A.dangHet = true;
    if (A.i < ds.length - 1) { const ok = await nap(A.i + 1); A.dangHet = false; if (ok) { if (R.de.kieu === 'full') chonPhan(A.i); A.el.play(); } return; }
    A.dangHet = false; A.xong = true; nut.textContent = '↺'; trangThai.textContent = full ? 'Hết băng. Em kiểm tra lại đáp án rồi nộp bài.' : 'Hết bài nghe';
    if (gioiHan && A.lan >= gioiHan) nut.disabled = true;
  };
  A.el.onended = het;
  A.el.onplay = () => { nut.textContent = '❚❚'; nut.setAttribute('aria-label', 'Tạm dừng'); trangThai.textContent = ''; };
  A.el.onpause = () => { if (!A.xong) { nut.textContent = '▶'; nut.setAttribute('aria-label', 'Phát'); } };
  nut.onclick = async () => {
    if (A.xong) { if (gioiHan && A.lan >= gioiHan) return; A.xong = false; await nap(0); }
    if (A.el.paused) {
      if (A.i === 0 && A.el.currentTime <= (ds[0].tu || 0) + 0.5) { if (gioiHan && A.lan >= gioiHan) return; A.lan++; }
      A.el.play().catch(() => { trangThai.textContent = 'Không phát được audio. Em tải lại trang thử nhé.'; });
    } else if (!full) A.el.pause();
    else bao('Full test chạy liền như thi thật, không dừng được em nhé.');
  };
  if (lui) lui.onclick = () => { A.el.currentTime = Math.max(ds[A.i].tu || 0, A.el.currentTime - 5); };
  if (!full) thanh.onclick = (e) => { const r = thanh.getBoundingClientRect(); A.el.currentTime = (ds[A.i].tu || 0) + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * doDai(); };
  nap(0).then((ok) => {
    if (!R || R.au !== A) return;
    if (!ok) { if (!trangThai.textContent || trangThai.textContent === 'Đang tải audio…') trangThai.textContent = 'Chưa tải được audio. Em kiểm tra mạng rồi tải lại trang nhé.'; return; }
    nut.disabled = false; trangThai.textContent = full ? 'Bấm ▶ khi em sẵn sàng. Băng chạy liền các section.' : 'Sẵn sàng';
  });
}

/* ---------- Nộp bài (phần 3) ---------- */
async function nop() {
  if (R.dangNop) return;
  luuTo(); luuNhap();
  const all = tatCaO(R.de), thieu = all.filter((x) => !daTraLoi(x.o, R.tl)).length;
  const ok = await hoi({ tieuDe: 'Nộp bài nhé?', co: 'Nộp bài', khong: 'Làm tiếp',
    noiDung: thieu ? 'Em còn ' + thieu + ' câu chưa làm. Nộp rồi thì không sửa được nữa.' : 'Em đã làm hết ' + all.length + ' câu. Nộp rồi thì không sửa được nữa.' });
  if (!ok || !R) return;
  const r = R; r.dangNop = true; cho(true, 'Đang nộp và chấm bài…');
  try {
    const giay = Math.round((Date.now() - r.t0) / 1000);
    const dl = await nopBaiNL(r.d.id, r.de.pv, r.tl, giay);
    r.daNop = true;
    try { localStorage.removeItem(khoaNhap(r.S, r.d.ma)); } catch (e) { }
    const cuiCu = r.S.lua ? r.S.lua.cui : 0;
    try { r.S.baiNop = await layBaiNop(); r.S.lua = tinhLua(r.S.baiNop, r.S.luyen); } catch (e) { }
    dl.cui = r.S.lua ? Math.max(0, r.S.lua.cui - cuiCu) : 0;
    dl.de_id = r.d.id; dl.pv = r.de.pv; dl.tra_loi = r.tl;
    nhoKetQua(dl.ma_bai, dl);
    if (r.S.hs && r.S.hs.laTest) await xongBaiThi(r.d.ma, dl.ma_bai); // khách thi đầu vào: gắn tên vào bài
    if (R === r) { location.hash = '#/ket-qua/' + encodeURIComponent(dl.ma_bai); }
  } catch (e) {
    bao(e.message, 8);
  } finally { r.dangNop = false; cho(false); }
}

/* ================= Xem lại bài đã nộp ================= */
const dapAnNhieu = (key) => String((R.kq.kq[key] || {}).dapAn || '').toUpperCase().split(/[\s,]+/).filter(Boolean);

/** Ô trả lời khi xem lại: đúng → xanh + ✓; sai → gạch đỏ + đáp án đúng bên cạnh */
function oXem(n) {
  const c = R.kq.kq[n], tl = R.tl[n];
  if (!c) return h('span', { class: 'xem-o' }, tl || '—');
  if (c.dung) return h('span', { class: 'xem-o dung' }, h('span', null, tl), h('span', { class: 'dau-xem', 'aria-label': 'đúng' }, '✓'), nutKinh(n));
  return h('span', { class: 'xem-o sai' },
    tl ? h('s', { 'aria-label': 'em điền ' + tl + ', sai' }, tl) : h('i', { class: 'bo-trong' }, 'bỏ trống'),
    h('b', { class: 'xem-da', 'aria-label': 'đáp án ' + c.dapAn }, c.dapAn || '—'), nutKinh(n));
}

const KINH = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>';
function nutKinh(n) {
  if (!R.kq.bangChung || !R.kq.bangChung[n]) return null;
  const b = h('button', { class: 'nut-kinh', type: 'button', title: 'Tô chỗ có thông tin trong bài', 'aria-label': 'Tô chỗ có thông tin của câu ' + n,
    onclick: (e) => { e.stopPropagation(); toBangChung(n); } });
  b.innerHTML = KINH;
  return b;
}

const tuCua = (t) => String(t || '').match(/[\p{L}\p{N}]+/gu) || [];
const thoat = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Tô vùng chứa thông tin trong bài đọc / transcript đang hiện */
function toBangChung(n) {
  const x = tatCaO(R.de).find((y) => y.o.n === n || (y.o.kieu === 'nhieu' && khoaNhieu(y.o) === n));
  if (x && x.pi !== R.p) chonPhan(x.pi);
  const goc = document.getElementById('thi-chu'); if (!goc) return;
  goc.querySelectorAll('mark.vung-bc').forEach((m) => m.replaceWith(...m.childNodes)); goc.normalize();
  const bc = R.kq.bangChung[n], tu = tuCua(typeof bc === 'string' ? bc : bc.cau);
  const nodes = []; let full = '';
  const w = document.createTreeWalker(goc, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { nodes.push({ n: w.currentNode, s: full.length }); full += w.currentNode.data; }
  let tim = null;
  for (const ds of [tu, tu.slice(0, 8), tu.slice(-8)]) {
    if (!ds.length) continue;
    const m = new RegExp(ds.map(thoat).join('[^\\p{L}\\p{N}]+'), 'iu').exec(full);
    if (m) { tim = [m.index, m.index + m[0].length]; break; }
  }
  if (!tim) return bao('Chưa định vị được câu ' + n + ' trong bài. Em đọc lại bài để tìm nhé.', 5);
  let dau = null;
  nodes.forEach(({ n: nd, s: ns }) => {
    const ne = ns + nd.data.length; if (ne <= tim[0] || ns >= tim[1]) return;
    let t = nd; const a = Math.max(tim[0], ns) - ns, b = Math.min(tim[1], ne) - ns;
    if (a > 0) t = t.splitText(a);
    if (b - a < t.data.length) t.splitText(b - a);
    const mk = h('mark', { class: 'vung-bc' }); t.replaceWith(mk); mk.append(t); dau = dau || mk;
  });
  if (dau) dau.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/** Mở màn xem lại: nguyên đề, đáp án hiện ngay trong từng ô */
export function moXemLai(S, dl, goc) {
  dungBai();
  const deGoc = dl.de;
  let de;
  try { de = deTheoPhamVi(deGoc, dl.pv); } catch (e) { goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'loi' }, e.message), h('a', { href: '#/hom-nay' }, '← Hôm nay'))); return; }
  let co = 1; try { co = Number(localStorage.getItem('plb:co')) || 1; } catch (e) { }
  R = { S, d: { ma: de.ma, id: deGoc.id }, de, tl: dl.tra_loi || {}, kq: dl.kq, bai: dl.bai, xem: true, t0: Date.now(), to: {}, toCau: {}, xemLai: new Set(), p: 0, cur: null, co, goc };
  const kq = dl.kq;
  const soLon = (nhan, so) => h('div', { class: 'xem-diem' }, h('span', null, nhan), h('b', { class: 'so' }, so));
  const dang = Object.entries(kq.theoDang || {});
  const tabs = de.phan.length > 1 ? h('div', { class: 'loc', role: 'tablist', 'aria-label': 'Các phần' }, de.phan.map((p, i) =>
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(i === 0), 'aria-pressed': String(i === 0), onclick: () => chonPhan(i) }, p.ten))) : h('b', null, de.phan[0].ten);
  goc.replaceChildren(h('div', { class: 'thi xem-lai', style: '--co:' + co },
    h('header', { class: 'thi-tren' },
      h('a', { href: '#/hom-nay', class: 'thi-lui', 'aria-label': 'Về trang Hôm nay' }, '←'),
      h('div', { style: 'flex:1;min-width:200px;line-height:1.25' },
        h('div', { class: 'so', style: 'font-size:20px;font-weight:800' }, de.ma + ' · ' + de.loai + ' ' + de.tenPv),
        h('div', { style: 'font-size:13px;color:#D8CCC2' }, 'Xem lại bài · ' + Math.floor((dl.giay_lam || 0) / 60) + ' phút ' + ((dl.giay_lam || 0) % 60) + ' giây', dl.cui ? h('b', { style: 'color:var(--cam);margin-left:8px' }, '+' + dl.cui + ' củi') : null)),
      kq.band != null ? soLon('Band', String(kq.band)) : null,
      soLon('Đúng', kq.dung + '/' + kq.tong),
      h('a', { class: 'nut chinh', href: '#/lam/' + encodeURIComponent(de.ma) }, 'Làm lại')),
    h('div', { class: 'thi-cong' }, tabs,
      dang.length ? h('div', { class: 'xem-dang' }, dang.map(([t, [d, n]]) => h('span', { class: 'chip-dang' + (d / n >= 0.7 ? ' tot' : d / n < 0.4 ? ' yeu' : '') }, t + ' ', h('b', null, d + '/' + n)))) : null,
      h('span', { style: 'flex:1' }),
      h('span', { class: 'mo' }, 'Bấm 🔍 để tô chỗ có thông tin trong bài'),
      h('button', { class: 'nut', type: 'button', style: 'min-height:36px', 'aria-label': 'Chữ nhỏ hơn', onclick: () => doiCo(-0.1) }, 'A−'),
      h('button', { class: 'nut', type: 'button', style: 'min-height:36px', 'aria-label': 'Chữ to hơn', onclick: () => doiCo(0.1) }, 'A+')),
    h('div', { class: 'thi-than' },
      h('article', { class: 'thi-doc', id: 'thi-doc', 'aria-label': de.loai === 'Reading' ? 'Bài đọc' : 'Transcript' }),
      h('section', { class: 'thi-cau', id: 'thi-cau', 'aria-label': 'Câu hỏi và đáp án' })),
    h('nav', { class: 'thi-duoi', 'aria-label': 'Chuyển câu' }, h('div', { id: 'thi-so', class: 'thi-so' }), h('span', { style: 'flex:1' }), h('span', { id: 'thi-dem', class: 'phu', style: 'font-size:13px' }))));
  veDoc(); veCau(); veNav();
}
