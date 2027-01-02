// Màn làm bài Writing / Speaking (đề từ file Word). Làm hết các đề trong bài rồi nộp một lần.
// Writing: gõ bài, đếm từ, tự lưu nháp. Speaking: máy đọc câu hỏi → tự ghi âm → dừng (Part 1 tối đa 40 giây)
// → tải bản ghi lên máy chủ tệp ngay → sang câu tiếp.
import { h, bao, cho, hoi } from './giao-dien.js';
import { taiDeWS, linkNghe, taiGhiAm, linkGhiAm, nopBaiWS, layBaiNop } from './sb.js';
import { xongBaiThi } from './thi.js';
import { tinhLua } from './lua.js';
import { nhoKetQua } from './ket-qua.js';
import { dongHan } from './trang-chu.js';

let W = null; // trạng thái bài đang làm

const khoaNhap = (S, ma) => 'plb:nhap:' + S.hs.maHS + ':' + ma;
export const demTu = (s) => (String(s || '').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
/** Bài viết ngắn: ghép câu trả lời từng ô thành một bài "Câu 1. …" (thầy chữa trên một bài liền như bài viết dài) */
const ghepCau = (x, tl) => (x.cau.some((c) => demTu((tl || {})[c.n])) ? x.cau.map((c) => 'Câu ' + c.n + '. ' + (String((tl || {})[c.n] || '').trim() || '(chưa trả lời)')).join('\n') : '');
const thieuCau = (x) => x.cau.filter((c) => !demTu((W.ngan[x.so] || {})[c.n]));
/** Số từ em đã viết cho một đề (bài viết ngắn: cộng các ô) */
const tuCua = (x) => (x.cau ? x.cau.reduce((s, c) => s + demTu((W.ngan[x.so] || {})[c.n]), 0) : demTu(W.viet[x.so]));
const hai = (n) => String(n).padStart(2, '0');
const mmss = (s) => (s < 0 ? '-' : '') + Math.floor(Math.abs(s) / 60) + ':' + hai(Math.abs(s) % 60);

function luuNhap() {
  if (!W || W.daNop) return;
  const noi = {}; // chỉ lưu bản ghi đã lên máy chủ
  Object.entries(W.noi).forEach(([so, m]) => Object.entries(m).forEach(([n, g]) => { if (g && g.khoa) (noi[so] = noi[so] || {})[n] = { khoa: g.khoa, giay: g.giay }; }));
  // chưa viết và chưa ghi âm gì thì không để lại nháp: mở đề ra xem rồi thoát không được tính là đang làm dở
  const coBai = Object.values(W.viet || {}).some((s) => demTu(s))
    || Object.values(W.ngan || {}).some((m) => Object.values(m || {}).some((s) => demTu(s))) || Object.keys(noi).length > 0;
  if (!coBai) { try { localStorage.removeItem(khoaNhap(W.S, W.d.ma)); } catch (e) { } return; }
  try { localStorage.setItem(khoaNhap(W.S, W.d.ma), JSON.stringify({ loai: 'ws', t0: W.t0, viet: W.viet, ngan: W.ngan, noi, cur: W.cur })); } catch (e) { }
  const e = document.getElementById('ws-luu');
  if (e) e.textContent = 'Đã lưu nháp trên máy lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export function dungBaiWS() {
  if (!W) return;
  luuNhap();
  clearInterval(W.tick);
  dungGhi(true);
  try { speechSynthesis.cancel(); } catch (e) { }
  if (W.luong) W.luong.getTracks().forEach((t) => t.stop());
  removeEventListener('pagehide', luuNhap);
  W = null;
}

/* ---------- vẽ nội dung đề (chữ, ảnh từ R2, bảng) ---------- */
function veRuns(cha, runs) {
  (runs || []).forEach((x) => {
    let n = document.createTextNode(x.t || '');
    if (x.u) n = h('u', null, n);
    if (x.i) n = h('i', null, n);
    if (x.b) n = h('b', null, n);
    cha.append(n);
  });
  return cha;
}
export function anhR2(deId, khoa, src) {
  const img = h('img', { alt: 'Hình trong đề', style: 'max-width:100%;height:auto;display:block;margin:8px 0 16px;border:1px solid var(--ke);border-radius:12px' });
  if (src) img.src = src;
  else if (khoa) linkNghe(deId, khoa).then((u) => { img.src = u; }).catch((e) => img.replaceWith(h('p', { class: 'loi' }, 'Chưa tải được hình: ' + e.message)));
  return img;
}
export function veNoiDung(de, khoi) {
  const out = [];
  khoi.forEach((k) => {
    if (k.k === 'p') out.push(veRuns(h('p'), k.r));
    else if (k.k === 'h') out.push(h('h3', { style: 'font-family:var(--f-than);font-size:16px;margin:16px 0 6px' }, k.t));
    else if (k.k === 'img') out.push(anhR2(de.id, k.r2, k.src));
    else if (k.k === 'tbl') out.push(h('table', null, h('tbody', null, (k.rows || []).map((row) => h('tr', null, row.map((cell) => {
      const td = h('td');
      (cell || []).forEach((p, i) => { if (p.r2 || p.img) td.append(anhR2(de.id, p.r2, p.img)); if (i && (p.r || []).length) td.append(h('br')); veRuns(td, p.r); });
      return td;
    }))))));
  });
  return out;
}

/* ---------- khung chung ---------- */
export async function moBaiWS(S, d, goc) {
  dungBaiWS();
  cho(true, 'Đang mở đề…');
  let de;
  try { de = await taiDeWS(d.id); } catch (e) { cho(false); bao(e.message, 6); location.hash = '#/kho-de'; return; }
  cho(false);
  let nhap = null;
  try { nhap = JSON.parse(localStorage.getItem(khoaNhap(S, d.ma)) || 'null'); } catch (e) { }
  if (nhap && nhap.loai !== 'ws') nhap = null;
  let hienChu = true; try { hienChu = localStorage.getItem('plb:hien-chu') !== '0'; } catch (e) { }
  W = { S, d, de, goc, t0: nhap ? nhap.t0 : Date.now(), viet: (nhap && nhap.viet) || {}, ngan: (nhap && nhap.ngan) || {}, noi: (nhap && nhap.noi) || {}, cur: (nhap && nhap.cur) || 0, hienChu, choTai: [] };
  addEventListener('pagehide', luuNhap);
  if (de.loai === 'Writing') veWriting(); else veSpeaking();
  W.tick = setInterval(veGio, 1000); veGio();
}

function tongPhut() { return (W.de.de || []).reduce((s, x) => s + (x.thoiGian || 0), 0); }
function veGio() {
  if (!W) return;
  const e = document.getElementById('ws-gio'); if (!e) return;
  const da = Math.round((Date.now() - W.t0) / 1000), con = tongPhut() * 60 - da;
  if (W.de.loai === 'Writing' && tongPhut()) {
    e.textContent = mmss(con);
    document.getElementById('ws-gio-nhan').textContent = con >= 0 ? 'còn lại · cả bài ' + tongPhut() + ' phút' : 'quá giờ';
    e.style.color = con < 0 ? '#FF8A80' : con < 300 ? 'var(--cam)' : '';
  } else if (W.de.loai === 'Writing') e.textContent = mmss(da);
}

function dau(phu, nutNop) {
  return h('header', { class: 'thi-tren' },
    h('a', { href: '#/hom-nay', class: 'thi-lui', 'aria-label': 'Về trang Hôm nay (bài vẫn được lưu)' }, '←'),
    h('div', { style: 'flex:1;min-width:200px;line-height:1.25' },
      h('div', { class: 'so', style: 'font-size:20px;font-weight:800' }, W.d.ma + ' · ' + (W.de.ten || W.d.ten)),
      h('div', { style: 'font-size:13px;color:#D8CCC2' }, phu, dongHan(W.S, W.d))),
    W.de.loai === 'Writing'
      ? h('div', { class: 'thi-dong-ho' }, h('span', { id: 'ws-gio-nhan', style: 'font-size:12px;color:#D8CCC2' }, ''), h('span', { class: 'so', id: 'ws-gio', style: 'font-size:26px' }, '0:00'))
      : h('div', { class: 'thi-dong-ho' }, h('span', { class: 'so', style: 'font-size:26px' }, demGhi()), h('span', { style: 'font-size:12px;color:#D8CCC2' }, 'câu đã ghi')),
    nutNop);
}

/* ================= WRITING ================= */
function veWriting() {
  const dsDe = W.de.de || [];
  if (W.cur >= dsDe.length) W.cur = 0;
  const nutNop = h('button', { class: 'nut chinh', type: 'button', onclick: nop }, 'Nộp bài');
  const tabs = dsDe.length > 1 ? h('div', { class: 'loc', role: 'tablist', 'aria-label': 'Các đề trong bài' }, dsDe.map((x, i) =>
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(i === W.cur), 'aria-pressed': String(i === W.cur), onclick: () => { W.cur = i; luuNhap(); veWriting(); } },
      'Đề ' + x.so + ' · ' + x.phan, h('span', { class: 'chip-tu', id: 'ws-tab-' + i }, '')))) : null;
  const x = dsDe[W.cur], laNgan = !!x.cau;
  const vung = h('textarea', { id: 'ws-viet', class: 'ws-viet', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-describedby': 'ws-dem' });
  vung.value = W.viet[x.so] || '';
  const dem = h('div', { id: 'ws-dem', class: 'ws-dem' });
  const capNhat = () => {
    const n = tuCua(x), toi = x.soTu || 0;
    dem.replaceChildren(
      h('div', { style: 'display:flex;justify-content:space-between;gap:8px' },
        h('span', null, h('b', { class: 'so', style: 'font-size:22px' }, String(n)), ' từ'),
        toi ? h('span', { style: 'color:' + (n >= toi ? 'var(--ok)' : 'var(--cam-dam)') }, n >= toi ? 'Đủ ' + toi + ' từ tối thiểu' : 'còn ' + (toi - n) + ' từ nữa là đủ ' + toi) : null),
      toi ? h('div', { class: 'thanh', role: 'progressbar', 'aria-label': 'Số từ so với tối thiểu', 'aria-valuenow': String(n), 'aria-valuemin': '0', 'aria-valuemax': String(toi) },
        h('div', { style: 'width:' + Math.min(100, n / toi * 100) + '%;background:' + (n >= toi ? 'var(--ok)' : 'var(--cam)') })) : null);
    dsDe.forEach((y, i) => { const e = document.getElementById('ws-tab-' + i); if (e) { const m = tuCua(y); e.textContent = m && y.cau ? (y.cau.length - thieuCau(y).length) + '/' + y.cau.length + ' câu' : m ? m + (y.soTu ? '/' + y.soTu : '') + ' từ' : 'chưa viết'; } });
  };
  let hen = 0;
  vung.addEventListener('input', () => { W.viet[x.so] = vung.value; capNhat(); clearTimeout(hen); hen = setTimeout(luuNhap, 400); });

  // bài viết ngắn: mỗi câu một ô, câu hỏi nằm ngay trên ô viết
  const oNgan = laNgan ? x.cau.map((c) => {
    const tl = W.ngan[x.so] = W.ngan[x.so] || {}, id = 'ws-cau-' + c.n;
    const o = h('textarea', { id, class: 'ws-viet ngan', rows: '3', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-describedby': id + '-hoi' });
    o.value = tl[c.n] || '';
    o.addEventListener('input', () => { tl[c.n] = o.value; capNhat(); clearTimeout(hen); hen = setTimeout(luuNhap, 400); });
    return h('div', { class: 'ws-o-cau' }, h('label', { for: id, class: 'nhan-nho', style: 'color:var(--w)' }, 'Câu ' + c.n), h('div', { class: 'ws-hoi', id: id + '-hoi' }, veNoiDung(W.de, c.khoi)), o);
  }) : null;
  W.goc.replaceChildren(h('div', { class: 'thi ws' },
    dau((dsDe.every((y) => y.cau) ? 'Writing · bài viết ngắn · ' : 'Writing · ') + dsDe.length + ' đề' + (dsDe.length > 1 ? ' · làm xong các đề rồi nộp một lần' : '') + ' · bài tự lưu trên máy', nutNop),
    tabs ? h('div', { class: 'thi-cong' }, tabs, h('span', { style: 'flex:1' }),
      dsDe.length > 1 ? h('span', { class: 'phu' }, dsDe.map((y) => y.phan + ' khoảng ' + y.thoiGian + ' phút').join(' · ')) : null) : null,
    h('div', { class: 'thi-than' },
      h('article', { class: 'thi-doc', 'aria-label': 'Đề bài' },
        h('p', { class: 'nhan-nho', style: 'color:var(--w)' }, 'Writing ' + x.phan + (x.chuDe ? ' · ' + x.chuDe : '')),
        h('h1', { class: 'thi-tieu-de', style: 'font-family:var(--f-tieu-de);font-weight:900' }, x.tieuDe || W.de.ten),
        h('div', { class: 'thi-chu' }, veNoiDung(W.de, x.noiDung || []))),
      h('section', { class: 'thi-cau ws-ben-phai', 'aria-label': 'Bài viết của em' },
        laNgan ? oNgan : [h('label', { for: 'ws-viet', style: 'font-weight:700' }, 'Bài viết của em'), vung], dem,
        h('p', { class: 'phu', id: 'ws-luu', style: 'margin:0;font-size:13px' }, 'Bài tự lưu trên máy khi em gõ.'),
        h('p', { class: 'phu', style: 'margin:0;font-size:13px' }, 'Như thi trên máy: không có sửa chính tả tự động.' + (dsDe.length > 1 ? ' Chuyển đề bất cứ lúc nào, bài đã viết vẫn được giữ.' : ''))))));
  capNhat(); veGio();
  (laNgan ? document.getElementById('ws-cau-' + (thieuCau(x)[0] || x.cau[0]).n) : vung).focus({ preventScroll: true });
}

/* ================= SPEAKING ================= */
function dsCau() { // [{x (đề), c (câu)}] theo thứ tự
  const out = [];
  (W.de.de || []).forEach((x) => (x.cauHoi || []).forEach((c) => out.push({ x, c })));
  return out;
}
const banGhi = (x, c) => (W.noi[x.so] || {})[c.n];
const demGhi = () => { const ds = dsCau(); return ds.filter((y) => banGhi(y.x, y.c)).length + '/' + ds.length; };
const chuCau = (c) => c.dong ? c.dong.map((r) => r.map((y) => y.t).join('')).join('\n') : (c.r || []).map((y) => y.t).join('');

function veSpeaking() {
  const ds = dsCau();
  if (W.cur >= ds.length) W.cur = Math.max(0, ds.findIndex((y) => !banGhi(y.x, y.c)));
  const daGhi = ds.filter((y) => banGhi(y.x, y.c)).length;
  const nutNop = h('button', { class: 'nut chinh', type: 'button', id: 'ws-nop', disabled: daGhi < ds.length, onclick: nop }, daGhi < ds.length ? 'Nộp bài (còn ' + (ds.length - daGhi) + ' câu)' : 'Nộp bài');
  const tenPhan = [...new Set((W.de.de || []).map((x) => x.phan))].join(' + ');
  W.goc.replaceChildren(h('div', { class: 'thi ws' },
    dau('Speaking ' + tenPhan + ' · ' + ds.length + ' câu · ghi âm từng câu, xong hết rồi nộp một lần', nutNop),
    h('div', { class: 'thi-than' },
      h('nav', { class: 'ws-ds-cau', 'aria-label': 'Danh sách câu hỏi' },
        h('p', { class: 'nhan-nho', style: 'color:var(--s);margin:4px 12px 8px' }, tenPhan + (W.de.de[0] && W.de.de[0].chuDe ? ' · ' + W.de.de[0].chuDe : '')),
        ds.map((y, i) => {
          const g = banGhi(y.x, y.c);
          return h('button', { type: 'button', class: 'ws-muc' + (i === W.cur ? ' dang' : '') + (g ? ' xong' : ''), 'aria-current': i === W.cur ? 'step' : null,
            onclick: () => { if (W.ghi) return bao('Em dừng ghi âm câu này trước nhé.'); W.cur = i; luuNhap(); veSpeaking(); } },
            h('span', { class: 'ws-dau', 'aria-hidden': 'true' }, g ? '✓' : ''),
            h('span', { style: 'flex:1;text-align:left' }, (i + 1) + ' · ' + (W.hienChu ? chuCau(y.c).split('\n')[0] : y.c.part)),
            g ? h('span', { class: 'phu', style: 'font-size:12px' }, mmss(g.giay || 0)) : null);
        })),
      h('section', { class: 'ws-giua', id: 'ws-giua', 'aria-live': 'polite' }))));
  veCauHienTai(); veGio();
}

function veCauHienTai(trangThai) {
  const ds = dsCau(), y = ds[W.cur], noi = document.getElementById('ws-giua');
  if (!y || !noi) return;
  const g = banGhi(y.x, y.c), laThe = !!y.c.dong;
  const chuCauHoi = laThe
    ? h('div', { class: 'ws-the' }, y.c.dong.map((r, i) => veRuns(h(i ? 'p' : 'h1', i ? null : { class: 'ws-cau-to', style: 'font-size:26px' }), r)))
    : veRuns(h('h1', { class: 'ws-cau-to' }), y.c.r);
  const anChu = h('p', { class: 'ws-an-chu' }, 'Chữ câu hỏi đang ẩn, em nghe máy đọc như thi thật.');
  const congTac = h('label', { class: 'ws-cong-tac' }, h('input', { type: 'checkbox', checked: W.hienChu, onchange: (e) => {
    W.hienChu = e.target.checked; try { localStorage.setItem('plb:hien-chu', W.hienChu ? '1' : '0'); } catch (er) { }
    chuCauHoi.hidden = !W.hienChu; anChu.hidden = W.hienChu;
  } }), 'Hiện chữ câu hỏi');
  chuCauHoi.hidden = !W.hienChu; anChu.hidden = W.hienChu;
  const hop = h('div', { class: 'ws-hop', id: 'ws-hop' });
  noi.replaceChildren(
    h('p', { class: 'nhan-nho', style: 'color:var(--s);margin:0' }, 'Câu ' + (W.cur + 1) + ' / ' + ds.length + ' · ' + y.c.part),
    h('div', { class: 'ws-cong' },
      h('button', { class: 'nut', type: 'button', onclick: () => { if (W.ghi) { dungGhi(true); } docCau(y.c, () => batDauGhi(y)); } }, '🔊 Nghe lại câu hỏi'),
      congTac),
    chuCauHoi, anChu, hop,
    h('ol', { class: 'ws-huong-dan' },
      h('li', null, 'Máy đọc câu hỏi → tự bắt đầu ghi âm → em trả lời → bấm ', h('b', null, 'Dừng'), '.' + (y.c.part === 'Part 1' ? ' Quá 40 giây máy tự dừng và chuyển câu.' : '')),
      h('li', null, 'Bấm câu đã ghi ở cột trái để nghe lại hoặc ghi lại. Bản ghi cuối cùng là bản được nộp.'),
      laThe ? h('li', null, 'Part 2: 1 phút chuẩn bị (ghi chú vào ô bên dưới), rồi nói tối đa 2 phút.') : null));
  if (trangThai === 'ghi') return veDangGhi(y);
  if (g) return veDaGhi(y, g);
  hop.append(h('p', { class: 'phu', style: 'margin:0' }, W.daBatDau ? 'Sẵn sàng.' : 'Đeo tai nghe, ngồi chỗ yên tĩnh. Bấm nút bên dưới, máy sẽ đọc câu hỏi rồi tự ghi âm.'),
    h('button', { class: 'nut chinh to', type: 'button', onclick: () => batDauCau(y) }, W.daBatDau ? 'Bắt đầu câu này' : '🎙 Bắt đầu'));
}

function veDaGhi(y, g) {
  const hop = document.getElementById('ws-hop');
  const am = h('audio', { controls: true, preload: 'none', style: 'width:100%' });
  if (g.blobUrl) am.src = g.blobUrl;
  else linkGhiAm([g.khoa]).then((l) => { am.src = l[g.khoa]; }).catch((e) => bao(e.message));
  const ds = dsCau(), tiep = ds.findIndex((z, i) => i > W.cur && !banGhi(z.x, z.c));
  hop.replaceChildren(
    h('p', { style: 'margin:0;color:var(--ok);font-weight:700' }, '✓ Đã ghi ' + mmss(g.giay || 0)),
    am,
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;justify-content:center' },
      h('button', { class: 'nut', type: 'button', onclick: () => batDauCau(y) }, 'Ghi lại câu này'),
      tiep > -1 ? h('button', { class: 'nut chinh', type: 'button', onclick: () => { W.cur = tiep; luuNhap(); veSpeaking(); batDauCau(dsCau()[tiep]); } }, 'Sang câu ' + (tiep + 1)) : null),
    tiep < 0 && ds.every((z) => banGhi(z.x, z.c)) ? h('p', { style: 'margin:0;font-weight:600' }, 'Em đã ghi đủ ' + ds.length + ' câu. Bấm Nộp bài ở góc trên nhé.') : null);
}

/* ---------- đọc câu hỏi bằng giọng có sẵn của trình duyệt ---------- */
function giongAnh() {
  const ds = speechSynthesis.getVoices();
  return ds.find((v) => /en-GB/i.test(v.lang) && /Google|Natural|Online/i.test(v.name)) || ds.find((v) => /en-GB/i.test(v.lang)) || ds.find((v) => /^en/i.test(v.lang)) || null;
}
function docCau(c, xong) {
  if (!('speechSynthesis' in window)) { xong(); return; }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(chuCau(c).replace(/\n/g, '. '));
    const v = giongAnh(); if (v) u.voice = v;
    u.lang = (v && v.lang) || 'en-GB'; u.rate = 0.95;
    let da = false; const ket = () => { if (!da) { da = true; xong(); } };
    u.onend = ket; u.onerror = ket;
    setTimeout(ket, 25000); // phòng khi trình duyệt không báo đọc xong
    const hop = document.getElementById('ws-hop');
    if (hop) hop.replaceChildren(h('p', { class: 'ws-doc' }, '🔊 Máy đang đọc câu hỏi…'));
    speechSynthesis.speak(u);
  } catch (e) { xong(); }
}

/* ---------- ghi âm ---------- */
async function moMic() {
  if (W.luong && W.luong.active) return W.luong;
  if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error('Trình duyệt này chưa ghi âm được. Em dùng Chrome hoặc Edge bản mới nhé.');
  try { W.luong = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { throw new Error(e && e.name === 'NotAllowedError' ? 'Em chưa cho phép dùng micro. Bấm biểu tượng ổ khóa cạnh địa chỉ web → Micro → Cho phép, rồi thử lại.' : 'Không mở được micro. Em kiểm tra micro / tai nghe nhé.'); }
  return W.luong;
}
async function batDauCau(y) {
  try { await moMic(); } catch (e) { bao(e.message, 8); return; }
  W.daBatDau = true;
  if (y.c.dong) return chuanBiPart2(y);
  docCau(y.c, () => batDauGhi(y));
}
function chuanBiPart2(y) {
  const hop = document.getElementById('ws-hop'); if (!hop) return;
  let con = y.c.chuanBi || 60;
  const so = h('b', { class: 'so', style: 'font-size:40px' }, mmss(con));
  const ghiChu = h('textarea', { rows: '4', placeholder: 'Ghi chú nhanh (không nộp)…', style: 'width:100%;border:1px solid var(--ke);border-radius:12px;padding:10px 12px;font:inherit' });
  const thoi = () => { clearInterval(W.demCB); batDauGhi(y); };
  hop.replaceChildren(h('p', { style: 'margin:0;font-weight:600' }, 'Thời gian chuẩn bị'), so, ghiChu,
    h('button', { class: 'nut chinh', type: 'button', onclick: thoi }, 'Nói luôn'));
  docCau(y.c, () => { });
  W.demCB = setInterval(() => { con--; so.textContent = mmss(con); if (con <= 0) thoi(); }, 1000);
}
function chonDinhDang() {
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
}
async function batDauGhi(y) {
  if (!W) return;
  let luong; try { luong = await moMic(); } catch (e) { bao(e.message, 8); return; }
  const kieu = chonDinhDang();
  const rec = new MediaRecorder(luong, kieu ? { mimeType: kieu, audioBitsPerSecond: 32000 } : undefined);
  const manh = [];
  W.ghi = { rec, y, t0: Date.now(), huy: false };
  rec.ondataavailable = (e) => { if (e.data.size) manh.push(e.data); };
  rec.onstop = () => xongGhi(W && W.ghi && W.ghi.rec === rec ? W.ghi : { y, t0: Date.now(), huy: true }, new Blob(manh, { type: (rec.mimeType || kieu || 'audio/webm').split(';')[0] }));
  rec.start(1000);
  const toiDa = (y.c.giay || 60) * 1000;
  W.ghi.hen = setTimeout(() => dungGhi(false), toiDa); // quá thời gian: tự dừng, không hiện đồng hồ
  veCauHienTai('ghi');
}
function veDangGhi(y) {
  const hop = document.getElementById('ws-hop'); if (!hop) return;
  const vach = h('div', { class: 'ws-song', 'aria-hidden': 'true' }, Array.from({ length: 24 }, () => h('span')));
  hop.replaceChildren(vach,
    h('p', { style: 'margin:0;font-weight:700;color:var(--sai);display:flex;gap:8px;align-items:center' }, h('span', { class: 'ws-cham-do' }), 'Đang ghi âm câu trả lời'),
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;justify-content:center' },
      h('button', { class: 'nut to', type: 'button', style: 'background:var(--den);color:var(--trang)', onclick: () => dungGhi(false) }, '■ Dừng' + (W.cur + 1 < dsCau().length ? ' · sang câu ' + (W.cur + 2) : '')),
      h('button', { class: 'nut', type: 'button', onclick: () => { dungGhi(true); batDauCau(y); } }, 'Ghi lại từ đầu')));
  veSong(vach);
}
function veSong(vach) { // vạch âm lượng cho em biết micro đang nhận tiếng
  try {
    const ac = W.ac || (W.ac = new (window.AudioContext || window.webkitAudioContext)());
    const an = ac.createAnalyser(); an.fftSize = 64;
    ac.createMediaStreamSource(W.luong).connect(an);
    const buf = new Uint8Array(an.frequencyBinCount), cot = [...vach.children];
    const ve = () => {
      if (!W || !W.ghi || !vach.isConnected) return;
      an.getByteFrequencyData(buf);
      cot.forEach((c, i) => { c.style.height = (6 + (buf[i + 2] || 0) / 255 * 50) + 'px'; });
      requestAnimationFrame(ve);
    };
    ve();
  } catch (e) { }
}
function dungGhi(huy) {
  if (!W || !W.ghi) return;
  clearTimeout(W.ghi.hen);
  W.ghi.huy = !!huy;
  try { if (W.ghi.rec.state !== 'inactive') W.ghi.rec.stop(); } catch (e) { }
}
async function xongGhi(g, blob) {
  if (!W) return;
  if (W.ghi === g) W.ghi = null;
  if (g.huy) return;
  const giay = Math.round((Date.now() - g.t0) / 1000);
  if (giay < 1 || blob.size < 500) { bao('Bản ghi quá ngắn, em ghi lại nhé.'); veCauHienTai(); return; }
  const { x, c } = g.y;
  const tam = { khoa: '', giay, blobUrl: URL.createObjectURL(blob), dangTai: true };
  (W.noi[x.so] = W.noi[x.so] || {})[c.n] = tam;
  const ds = dsCau(), i = ds.findIndex((z) => z.x === x && z.c === c);
  const tiep = ds.findIndex((z, k) => k > i && !banGhi(z.x, z.c));
  // tải lên ngay (không chờ), rồi sang câu tiếp
  taiLen(x, c, tam, blob);
  if (tiep > -1) { W.cur = tiep; luuNhap(); veSpeaking(); batDauCau(ds[tiep]); }
  else { W.cur = i; luuNhap(); veSpeaking(); }
}
async function taiLen(x, c, tam, blob, lan = 0) {
  try {
    const khoa = await taiGhiAm(blob);
    if (!W || (W.noi[x.so] || {})[c.n] !== tam) return; // đã ghi lại câu khác đè lên
    tam.khoa = khoa; delete tam.dangTai;
    luuNhap();
  } catch (e) {
    if (lan < 2) return setTimeout(() => taiLen(x, c, tam, blob, lan + 1), 2000 * (lan + 1));
    tam.loi = e.message;
    bao('Câu ' + c.n + ': ' + e.message + ' Em bấm vào câu đó để ghi lại nhé.', 8);
    if (W && (W.noi[x.so] || {})[c.n] === tam) delete W.noi[x.so][c.n];
    if (W) { luuNhap(); veSpeaking(); }
  }
}

/* ================= NỘP ================= */
async function nop() {
  if (!W || W.dangNop) return;
  luuNhap();
  let noiDung;
  if (W.de.loai === 'Writing') {
    const dsDe = W.de.de || [];
    const thieu = dsDe.filter((x) => (x.soTu && tuCua(x) < x.soTu) || (x.cau && thieuCau(x).length));
    if (dsDe.every((x) => !tuCua(x))) return bao('Bài viết còn trống, em viết rồi mới nộp nhé.');
    noiDung = thieu.length ? thieu.map((x) => 'Đề ' + x.so + ' (' + x.phan + ')' + [x.cau && thieuCau(x).length ? ' chưa trả lời câu ' + thieuCau(x).map((c) => c.n).join(', ') : '', x.soTu && tuCua(x) < x.soTu ? ' mới có ' + tuCua(x) + '/' + x.soTu + ' từ' : ''].filter(Boolean).join(',') + '.').join(' ') + ' Nộp rồi thì không sửa được nữa.' : 'Nộp rồi thì không sửa được nữa.';
  } else {
    if (W.ghi) return bao('Em dừng ghi âm trước khi nộp nhé.');
    const ds = dsCau();
    if (ds.some((y) => { const g = banGhi(y.x, y.c); return g && g.dangTai; })) return bao('Bản ghi đang được tải lên, em chờ vài giây rồi bấm Nộp lại nhé.');
    const thieu = ds.filter((y) => !(banGhi(y.x, y.c) || {}).khoa).length;
    if (thieu) return bao('Còn ' + thieu + ' câu chưa ghi âm.');
    noiDung = 'Em đã ghi đủ ' + ds.length + ' câu. Nộp rồi thì không ghi lại được nữa.';
  }
  const ok = await hoi({ tieuDe: 'Nộp bài nhé?', noiDung, co: 'Nộp bài', khong: 'Làm tiếp' });
  if (!ok || !W) return;
  const w = W; w.dangNop = true; cho(true, 'Đang nộp bài…');
  try {
    const bai = w.de.loai === 'Writing' ? { viet: Object.fromEntries((w.de.de || []).map((x) => [x.so, x.cau ? ghepCau(x, w.ngan[x.so]) : w.viet[x.so]])) } : { noi: Object.fromEntries(Object.entries(w.noi).map(([so, m]) => [so, Object.fromEntries(Object.entries(m).map(([n, g]) => [n, { khoa: g.khoa, giay: g.giay }]))])) };
    const r = await nopBaiWS(w.de.id, bai, Math.round((Date.now() - w.t0) / 1000));
    w.daNop = true;
    try { localStorage.removeItem(khoaNhap(w.S, w.d.ma)); } catch (e) { }
    const cuiCu = w.S.lua ? w.S.lua.cui : 0;
    try { w.S.baiNop = await layBaiNop(); w.S.lua = tinhLua(w.S.baiNop, w.S.luyen); } catch (e) { }
    nhoKetQua(r.ma_bai, null, w.S.lua ? Math.max(0, w.S.lua.cui - cuiCu) : 0);
    if (w.S.hs && w.S.hs.laTest) await xongBaiThi(w.d.ma, r.ma_bai); // khách thi đầu vào: gắn tên vào bài
    if (W === w) location.hash = '#/ket-qua/' + encodeURIComponent(r.ma_bai);
  } catch (e) { bao(e.message, 8); }
  finally { w.dangNop = false; cho(false); }
}
