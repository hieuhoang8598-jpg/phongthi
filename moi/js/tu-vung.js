// Extra practice · Từ vựng (màn mẫu 24–26, thầy duyệt 10/12/2026).
//  #/extra/tu-vung                         các chủ đề (màn 24)
//  #/extra/tu-vung/<CHỦ ĐỀ>                các bài + bảng từ của một chủ đề
//  #/extra/tu-vung/<CHỦ ĐỀ>/<mã>/hoc       học từ: thẻ 3 bước (từ + phát âm → ví dụ → nghĩa) (màn 25)
//  #/extra/tu-vung/<CHỦ ĐỀ>/<mã>/kt        kiểm tra: Nghĩa · Ví dụ · Điền từ (màn 26)
// Câu kiểm tra web tự tạo từ danh sách từ; máy chủ chấm (nop-bai: kiem_tu / xong_kt) và ghi Sổ câu sai.
import { h, bao } from './giao-dien.js';
import { kiemTu, xongKT, taiDeBT, layLuyenCau } from './sb.js';
import { deEP, thanhHangMuc, oCau, hopKetQua, icon, uuid, pt, homNayVN, lamMoi } from './extra.js';
import { maTuan } from './lua.js';
import { LUA } from './cau-hinh.js';

export const TEN_KIEU = { 1: 'Nghĩa', 2: 'Ví dụ', 3: 'Điền từ' };
const SO_CAU_KT = 12;
export const deTu = (S) => deEP(S, 'Vocabulary');

/* ---------- phát âm: giọng có sẵn của trình duyệt ---------- */
function giongAnh() {
  const ds = ('speechSynthesis' in window) ? speechSynthesis.getVoices() : [];
  return ds.find((v) => /en-GB/i.test(v.lang) && /Google|Natural|Online/i.test(v.name)) || ds.find((v) => /en-GB/i.test(v.lang)) || ds.find((v) => /^en/i.test(v.lang)) || null;
}
export function doc(chu) {
  if (!('speechSynthesis' in window) || !chu) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(chu);
    const v = giongAnh(); if (v) u.voice = v;
    u.lang = (v && v.lang) || 'en-GB'; u.rate = 0.9;
    speechSynthesis.speak(u);
  } catch (e) { }
}
const LOA = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
const svgLoa = () => { const t = document.createElement('template'); t.innerHTML = LOA; return t.content.firstElementChild; };
export const nutLoa = (chu, to) => h('button', { type: 'button', class: 'tv-loa' + (to ? ' to' : ''), 'aria-label': 'Nghe ' + chu, onclick: () => doc(chu) }, svgLoa());

/** "câu có chữ cần học" → câu có chữ đó in đậm */
const camDam = (cau, tu) => {
  if (!tu || !cau.includes(tu)) return cau;
  const i = cau.indexOf(tu);
  return [cau.slice(0, i), h('b', { class: 'tv-dam' }, tu), cau.slice(i + tu.length)];
};
const nghiaDu = (w) => w.nghia + (w.nghiaVi ? ' (' + w.nghiaVi + ')' : '');

/* ---------- trạng thái từng từ ---------- */
const khoaThe = (S, deId) => 'plb:the:' + S.hs.maHS + ':' + deId;
function docThe(S, deId) { try { return JSON.parse(localStorage.getItem(khoaThe(S, deId)) || '{}'); } catch (e) { return {}; } }
function ghiThe(S, deId, v) { try { localStorage.setItem(khoaThe(S, deId), JSON.stringify(v)); } catch (e) { } }
const kieuCo = (w) => [1, ...(w.viDuTu ? [2] : []), ...(w.dien ? [3] : [])];

/** 'thuoc' | 'dang' | 'chua' cho một từ: thuộc = kiểu nào cũng làm đúng lần gần nhất và không còn trong Sổ câu sai */
function trangThaiTu(S, deId, w, the) {
  const lc = (S.tuCau || []).filter((x) => x.deId === deId && x.cau === w.n);
  const sai = S.soSai.some((x) => x.deId === deId && x.cau === w.n && x.muc >= 1 && x.muc <= 3);
  const moi = (k) => lc.filter((x) => x.muc === k).at(-1);
  if (!sai && kieuCo(w).every((k) => moi(k) && moi(k).dung)) return 'thuoc';
  return sai || lc.length || (the.nho && the.nho[w.n] != null) ? 'dang' : 'chua';
}
const TT = { thuoc: ['xong', 'Đã thuộc'], dang: ['do', 'Đang ôn'], chua: ['ep-chua', 'Chưa học'] };

async function taiTu(S, ds) {
  S.pubTu = S.pubTu || {};
  const can = ds.filter((d) => !S.pubTu[d.id]);
  const [pubs, cau] = await Promise.all([Promise.all(can.map((d) => taiDeBT(d.id).catch(() => null))), layLuyenCau(deTu(S).map((d) => d.id))]);
  can.forEach((d, i) => { if (pubs[i]) S.pubTu[d.id] = pubs[i]; });
  S.tuCau = cau;
}

/* ======================= Các chủ đề (màn 24) ======================= */
export async function veTuVung(S, noi, chuDe) {
  const ds = deTu(S);
  const theoCD = {};
  ds.forEach((d) => { (theoCD[d.tt.chuDe] = theoCD[d.tt.chuDe] || []).push(d); });
  const dsCD = Object.keys(theoCD);
  if (chuDe && theoCD[chuDe]) return veMotChuDe(S, noi, chuDe, theoCD[chuDe]);
  const luoi = h('div', { class: 'ep-luoi' });
  const goiY = h('div');
  const tuan = h('div');
  noi.replaceChildren(h('div', { class: 'khung hai-cot' },
    h('section', { class: 'cot-chinh', 'aria-labelledby': 'h-tv' },
      h('div', null, h('p', { class: 'nhan-nho' }, 'Extra practice'), thanhHangMuc(S, 'tu-vung'), h('h1', { id: 'h-tv' }, 'Luyện từ vựng theo chủ đề')),
      goiY,
      !ds.length ? h('p', { class: 'trong' }, 'Thầy đang soạn từ cho phần này. Em quay lại sau nhé.') : luoi),
    h('aside', { class: 'cot-phu', 'aria-label': 'Sổ từ và tuần này' },
      h('section', { class: 'the-phu ep-sap-co', style: 'padding:18px 20px' },
        h('div', { class: 'tieu' }, h('h2', { style: 'font-size:17px' }, 'Sổ từ của em'), h('span', { class: 'chip ep-sap' }, 'Sắp có')),
        h('p', { class: 'phu', style: 'margin:8px 0 0;font-size:14px' }, 'Khi xem lại bài Reading / Listening, em bôi đen một từ rồi bấm Thêm vào Sổ từ. Web lưu từ, câu chứa từ, phiên âm và nghĩa tiếng Anh.')),
      tuan,
      h('section', { class: 'the-phu', style: 'font-size:14px' }, h('h2', { style: 'font-size:17px' }, 'Học và kiểm tra'),
        h('p', { class: 'phu', style: 'margin:8px 0 0' }, h('b', null, 'Học từ: '), 'nghe từ → xem ví dụ, đoán nghĩa → xem nghĩa.'),
        h('p', { class: 'phu', style: 'margin:6px 0 0' }, h('b', null, 'Kiểm tra: '), 'chọn nghĩa · chọn từ cho câu ví dụ · tự điền từ vào câu mới.'),
        h('p', { class: 'mo', style: 'margin:6px 0 0' }, 'Một từ đúng ở cả 3 kiểu và không còn trong Sổ câu sai là Đã thuộc.')))));
  if (!ds.length) return;
  luoi.append(h('p', { class: 'phu' }, 'Đang tải…'));
  await taiTu(S, ds).catch(() => { });
  const denHan = S.soSai.filter((x) => x.han <= homNayVN() && ds.some((d) => d.id === x.deId)).length;
  let tiep = null;
  luoi.replaceChildren(...dsCD.map((cd, i) => {
    const cua = theoCD[cd];
    let tong = 0, thuoc = 0, coLam = false;
    cua.forEach((d) => { const p = S.pubTu[d.id], the = docThe(S, d.id); (p ? p.tu : []).forEach((w) => { tong++; const t = trangThaiTu(S, d.id, w, the); if (t === 'thuoc') thuoc++; if (t !== 'chua') coLam = true; }); });
    if (!tiep && thuoc < tong) tiep = { cd, ten: cua[0].tt.tenChuDe, coLam };
    const link = (cheDo) => cua.length === 1 ? '#/extra/tu-vung/' + cd + '/' + encodeURIComponent(cua[0].ma) + '/' + cheDo : '#/extra/tu-vung/' + cd;
    const noiBat = tiep && tiep.cd === cd;
    return h('div', { class: 'ep-cd' + (noiBat ? ' yeu' : '') },
      h('span', { class: 'ep-cd-dau' }, h('span', { class: 'ep-cd-so' }, String(i + 1).padStart(2, '0')),
        h('span', { class: 'chip ' + (thuoc && thuoc === tong ? 'xong' : coLam ? 'do' : 'ep-chua') }, thuoc && thuoc === tong ? 'Đã thuộc hết' : coLam ? 'Đang ôn' : 'Chưa học')),
      h('a', { href: '#/extra/tu-vung/' + cd, style: 'text-decoration:none;color:inherit' }, h('b', { class: 'ep-cd-ten' }, cua[0].tt.tenChuDe || cd), h('span', { class: 'mo' }, cua.length + ' bài · ' + tong + ' từ')),
      h('span', { class: 'ep-ba', 'aria-hidden': 'true' }, h('span', { style: '--p:' + (tong ? Math.round(thuoc / tong * 100) : 0) + '%;background:linear-gradient(90deg,var(--ok) var(--p),var(--ke) var(--p))' })),
      h('span', { class: 'phu', style: 'font-size:13px' }, 'Đã thuộc ' + thuoc + '/' + tong),
      h('span', { style: 'display:flex;gap:8px' },
        h('a', { class: 'nut' + (noiBat ? ' chinh' : ''), style: 'flex:1;min-height:40px', href: link('hoc') }, 'Học từ'),
        h('a', { class: 'nut', style: 'flex:1;min-height:40px', href: link('kt') }, 'Kiểm tra')));
  }));
  if (denHan) goiY.replaceWith(khungGoiY([h('b', null, denHan + ' từ'), ' đến hạn ôn hôm nay.'], 'Ôn đúng 3 lần là từ đó thành "Đã thuộc".', '#/extra/on', 'Ôn ' + denHan + ' từ'));
  else if (tiep) goiY.replaceWith(khungGoiY([tiep.coLam ? 'Học tiếp ' : 'Bắt đầu với ', h('b', null, tiep.ten), '.'], 'Học từ rồi làm Kiểm tra để nhớ lâu hơn.', '#/extra/tu-vung/' + tiep.cd, 'Vào ' + tiep.ten));
  const tuanNay = maTuan(new Date());
  const lt = S.luyen.filter((l) => /^V:/.test(l.chuDe) && maTuan(l.luc) === tuanNay);
  const cauT = lt.reduce((s, l) => s + l.tong, 0), dungT = lt.reduce((s, l) => s + l.dung, 0);
  tuan.replaceWith(h('section', { class: 'the-phu' }, h('h2', { style: 'font-size:17px' }, 'Tuần này'),
    h('div', { style: 'display:flex;align-items:baseline;gap:8px;margin-top:8px' }, h('span', { class: 'so', style: 'font-size:40px' }, cauT),
      h('span', { class: 'phu', style: 'font-size:14px' }, 'câu kiểm tra' + (cauT ? ' · đúng ' + pt(dungT / cauT) : ''))),
    h('p', { class: 'mo', style: 'margin:8px 0 0' }, 'Mỗi bài kiểm tra xong +' + LUA.CUI_LUYEN + ' củi, tối đa +' + LUA.CUI_LUYEN_NGAY + ' mỗi ngày (chung với Ngữ pháp).')));
}
function khungGoiY(chu, phu, href, nut) {
  return h('div', { class: 'ep-goi-y' }, h('div', { style: 'flex:1 1 320px' }, h('p', { class: 'ep-goi-y-nhan' }, 'Nên luyện gì nhỉ?'),
    h('p', { class: 'ep-goi-y-chu' }, chu), h('p', { class: 'ep-goi-y-phu' }, phu)), h('a', { class: 'nut chinh', href }, nut));
}

/* ======================= Một chủ đề: các bài + bảng từ ======================= */
async function veMotChuDe(S, noi, cd, cua) {
  const than = h('div', { style: 'display:flex;flex-direction:column;gap:16px' }, h('p', { class: 'phu' }, 'Đang tải danh sách từ…'));
  noi.replaceChildren(h('div', { class: 'khung', style: 'padding-top:32px;padding-bottom:48px;display:flex;flex-direction:column;gap:20px' },
    h('a', { href: '#/extra/tu-vung', style: 'font-weight:600;align-self:flex-start' }, '← Từ vựng'),
    h('div', null, h('p', { class: 'nhan-nho' }, 'Từ vựng'), h('h1', { class: 'ep-h1' }, cua[0].tt.tenChuDe || cd)), than));
  await taiTu(S, cua).catch(() => { });
  than.replaceChildren(...cua.map((d) => {
    const p = S.pubTu[d.id];
    if (!p) return h('p', { class: 'trong' }, d.ma + ': chưa mở được bài này.');
    const the = docThe(S, d.id);
    const tt = p.tu.map((w) => trangThaiTu(S, d.id, w, the));
    const link = (cheDo) => '#/extra/tu-vung/' + cd + '/' + encodeURIComponent(d.ma) + '/' + cheDo;
    return h('section', { class: 'the-phu', 'aria-label': d.ma },
      h('div', { class: 'tieu', style: 'flex-wrap:wrap' }, h('h2', { style: 'font-size:20px' }, d.ma + ' · ' + p.tu.length + ' từ'),
        h('span', { style: 'display:flex;gap:8px' }, h('a', { class: 'nut chinh', href: link('hoc') }, 'Học từ'), h('a', { class: 'nut', href: link('kt') }, 'Kiểm tra'))),
      h('p', { class: 'phu', style: 'margin:4px 0 12px;font-size:14px' }, 'Đã thuộc ' + tt.filter((x) => x === 'thuoc').length + '/' + p.tu.length),
      h('div', { class: 'tv-bang-khung' }, h('table', { class: 'tv-bang' },
        h('thead', null, h('tr', null, ['Từ', 'Loại', 'Phiên âm', 'Nghĩa', 'Collocation', 'Trạng thái'].map((x) => h('th', null, x)))),
        h('tbody', null, p.tu.map((w, i) => h('tr', null,
          h('td', null, h('span', { style: 'display:flex;align-items:center;gap:8px' }, nutLoa(w.tu), h('b', null, w.tu))),
          h('td', { class: 'mo' }, w.loai), h('td', { class: 'phu' }, w.ipa), h('td', null, nghiaDu(w)), h('td', { class: 'phu', style: 'font-size:14px' }, w.col),
          h('td', null, h('span', { class: 'chip ' + TT[tt[i]][0] }, TT[tt[i]][1]))))))));
  }));
}

/* ======================= Học từ (màn 25) và Kiểm tra (màn 26) ======================= */
export async function moTuVung(S, goc, cd, maDe, cheDo) {
  const d = deTu(S).find((x) => x.ma === maDe);
  const veLoi = (chu) => goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'trong' }, chu, ' ', h('a', { href: '#/extra/tu-vung' }, 'Về Từ vựng'))));
  if (!d) return veLoi('Không tìm thấy bài này, hoặc bài đã đóng.');
  goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'phu' }, 'Đang mở bài…')));
  try { await taiTu(S, [d]); } catch (e) { return veLoi(e.message); }
  const p = S.pubTu[d.id];
  if (!p || !p.tu.length) return veLoi('Bài này chưa có từ nào.');
  const kt = cheDo === 'kt';
  const thanh = h('div', { class: 'ep-tien' }, h('div'));
  const than = h('section', { class: 'ep-than' }), ben = h('aside', { class: 'ep-ben' });
  goc.replaceChildren(h('div', { class: 'ep-man' },
    h('header', { class: 'ep-dau' }, h('div', { class: 'khung' },
      h('a', { class: 'ep-lui', href: '#/extra/tu-vung/' + cd, 'aria-label': 'Về chủ đề ' + (p.tenChuDe || cd) }, icon('lui')),
      h('div', { style: 'flex:1 1 220px;line-height:1.25' }, h('p', { class: 'nhan-nho', style: 'font-size:12px' }, 'Từ vựng · ' + d.ma),
        h('p', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:26px' }, p.tenChuDe || cd)),
      h('nav', { class: 'ep-muc', 'aria-label': 'Chế độ' },
        h('a', { href: '#/extra/tu-vung/' + cd + '/' + encodeURIComponent(d.ma) + '/hoc', 'aria-current': kt ? null : 'page' }, 'Học từ'),
        h('a', { href: '#/extra/tu-vung/' + cd + '/' + encodeURIComponent(d.ma) + '/kt', 'aria-current': kt ? 'page' : null }, 'Kiểm tra'))), thanh),
    h('main', { class: 'khung ep-hai-cot' }, than, ben)));
  return kt ? kiemTra(S, d, p, cd, { thanh, than, ben, goc }) : hocTu(S, d, p, cd, { thanh, than, ben });
}

/* ---------- Học từ: thẻ 3 bước ---------- */
function hocTu(S, d, p, cd, { thanh, than, ben }) {
  const the = docThe(S, d.id);
  the.nho = the.nho || {};
  let i = Math.min(Number(the.vt) || 0, p.tu.length - 1), buoc = 1;
  const luu = () => { the.vt = i; ghiThe(S, d.id, the); };
  function veBen() {
    ben.replaceChildren(h('section', { class: 'the-phu', 'aria-labelledby': 'h-ds' },
      h('h2', { id: 'h-ds', style: 'font-size:17px' }, p.tu.length + ' từ ' + (p.tenChuDe || '')),
      h('ol', { class: 'tv-ds' }, p.tu.map((w, k) => {
        const tt = trangThaiTu(S, d.id, w, the);
        return h('li', null, h('button', { type: 'button', class: 'tv-ds-muc ' + (k === i ? 'dang' : tt), 'aria-current': k === i ? 'true' : null, onclick: () => { i = k; buoc = 1; luu(); ve(); } },
          h('span', null, w.tu), h('span', { class: 'mo' }, k === i ? 'Đang học' : tt === 'thuoc' ? 'Đã thuộc' : the.nho[w.n] === 0 ? 'Chưa nhớ' : the.nho[w.n] === 1 ? 'Đã nhớ' : '')));
      }))),
    h('section', { class: 'the-phu', style: 'font-size:14px' }, h('h2', { style: 'font-size:17px' }, 'Học xong ' + p.tu.length + ' từ'),
      h('p', { class: 'phu', style: 'margin:6px 0 0' }, 'Làm ', h('a', { href: '#/extra/tu-vung/' + cd + '/' + encodeURIComponent(d.ma) + '/kt' }, 'Kiểm tra'), ' ngay. Từ em bấm "Chưa nhớ" được hỏi nhiều hơn.')));
  }
  function ve() {
    const w = p.tu[i];
    thanh.firstChild.style.width = ((i + (buoc === 3 ? 1 : 0)) / p.tu.length * 100) + '%';
    const buocLi = (so, ten) => h('li', { class: so < buoc ? 'xong' : so === buoc ? 'dang' : '' }, h('span', null, so < buoc ? icon('dung') : so), ten);
    const nut = [];
    if (buoc === 1) nut.push(h('button', { type: 'button', class: 'nut to', onclick: () => { buoc = 3; ve(); } }, 'Xem nghĩa luôn'), h('button', { type: 'button', class: 'nut chinh to', onclick: () => { buoc = 2; ve(); } }, w.viDu ? 'Xem ví dụ' : 'Xem nghĩa'));
    else if (buoc === 2) nut.push(h('button', { type: 'button', class: 'nut chinh to', onclick: () => { buoc = 3; ve(); } }, 'Hiện nghĩa'));
    else nut.push(
      h('button', { type: 'button', class: 'nut to', onclick: () => danhDau(0) }, 'Chưa nhớ, ôn lại sau'),
      h('button', { type: 'button', class: 'nut chinh to', onclick: () => danhDau(1) }, i + 1 < p.tu.length ? 'Đã nhớ · từ tiếp' : 'Đã nhớ · xong'));
    function danhDau(v) {
      the.nho[w.n] = v;
      if (i + 1 < p.tu.length) { i++; buoc = 1; luu(); ve(); doc(p.tu[i].tu); return; }
      luu(); xong();
    }
    than.replaceChildren(
      h('ol', { class: 'tv-buoc', 'aria-label': 'Ba bước' }, buocLi(1, 'Từ + phát âm'), buocLi(2, 'Ví dụ: đoán nghĩa'), buocLi(3, 'Nghĩa')),
      h('article', { class: 'ep-cau dang', 'aria-live': 'polite' },
        h('p', { class: 'nhan-nho' }, 'Từ ' + (i + 1) + ' / ' + p.tu.length),
        h('div', { style: 'display:flex;align-items:center;gap:16px;flex-wrap:wrap' },
          h('h1', { class: 'tv-tu' }, w.tu), nutLoa(w.tu, true), h('span', { class: 'phu', style: 'font-size:18px' }, [w.ipa, w.loai ? h('i', null, w.loai) : null].filter(Boolean).flatMap((x, k) => (k ? [' · ', x] : [x])))),
        buoc >= 2 && w.viDu ? h('div', { class: 'tv-vd' }, nutLoa(w.viDu), h('p', null, camDam(w.viDu, w.viDuTu))) : null,
        buoc === 2 ? h('p', { class: 'mo', style: 'margin:0' }, 'Em đoán nghĩa của "' + w.tu + '" trong câu này là gì?') : null,
        buoc === 3 ? h('div', { class: 'tv-nghia' },
          h('div', null, h('p', { class: 'mo', style: 'margin:0' }, 'Nghĩa'), h('p', { class: 'tv-nghia-chu' }, w.nghia), w.nghiaVi ? h('p', { class: 'phu', style: 'margin:2px 0 0' }, '(' + w.nghiaVi + ')') : null),
          w.col ? h('div', null, h('p', { class: 'mo', style: 'margin:0' }, 'Collocation'), h('p', { style: 'margin:2px 0 0;font-size:17px' }, w.col)) : null) : null,
        h('div', { style: 'display:flex;gap:12px;justify-content:flex-end;flex-wrap:wrap' }, nut)));
    veBen();
    const f = than.querySelector('.nut.chinh'); if (f) f.focus({ preventScroll: true });
  }
  function xong() {
    thanh.firstChild.style.width = '100%';
    const chuaNho = p.tu.filter((w) => the.nho[w.n] === 0).length;
    than.replaceChildren(h('div', { class: 'ep-xong' },
      h('div', { style: 'flex:1 1 260px' }, h('p', { class: 'nhan-nho', style: 'color:#FFA066' }, 'Học xong'),
        h('h1', null, 'Xong ' + p.tu.length + ' từ ' + (p.tenChuDe || '')),
        h('p', { style: 'margin:6px 0 0;color:#D8CCC2' }, chuaNho ? chuaNho + ' từ em đánh dấu "Chưa nhớ" sẽ được hỏi nhiều hơn khi kiểm tra.' : 'Giờ kiểm tra xem em nhớ được bao nhiêu nhé.'))),
      h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap' },
        h('a', { class: 'nut chinh to', href: '#/extra/tu-vung/' + cd + '/' + encodeURIComponent(d.ma) + '/kt' }, 'Làm Kiểm tra'),
        h('button', { type: 'button', class: 'nut to', onclick: () => { i = 0; buoc = 1; luu(); ve(); } }, 'Học lại từ đầu')));
    the.vt = 0; ghiThe(S, d.id, the);
  }
  ve();
}

/* ---------- Kiểm tra: tạo câu ---------- */
const tron = (a) => { const b = a.slice(); for (let k = b.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [b[k], b[j]] = [b[j], b[k]]; } return b; };
/** Một câu hỏi: { n, kieu, opts?: [n…] } — lựa chọn là số thứ tự từ (để máy chủ chấm) */
function taoCau(p, n, kieu) {
  if (kieu === 3) return { n, kieu };
  const khac = tron(p.tu.filter((x) => x.n !== n && (kieu === 1 ? x.nghia : true))).slice(0, 3).map((x) => x.n);
  return { n, kieu, opts: tron([n, ...khac]) };
}
function taoBai(S, d, p, the) {
  const lc = (S.tuCau || []).filter((x) => x.deId === d.id);
  const ung = [];
  p.tu.forEach((w) => kieuCo(w).forEach((k) => {
    const moi = lc.filter((x) => x.cau === w.n && x.muc === k).at(-1);
    let diem = Math.random();
    if (the.nho && the.nho[w.n] === 0) diem += 3;
    if (S.soSai.some((x) => x.deId === d.id && x.cau === w.n && x.muc === k)) diem += 3;
    if (!moi || !moi.dung) diem += 2;
    ung.push({ n: w.n, kieu: k, diem });
  }));
  ung.sort((a, b) => b.diem - a.diem);
  // không lặp cùng một từ quá 2 lần; ưu tiên trộn đều 3 kiểu
  const chon = [], dem = {};
  for (const u of ung) { if (chon.length >= SO_CAU_KT) break; if ((dem[u.n] || 0) >= 2) continue; dem[u.n] = (dem[u.n] || 0) + 1; chon.push(u); }
  return tron(chon).map((u) => taoCau(p, u.n, u.kieu));
}

/** Câu Từ vựng → dạng câu của oCau (dùng chung giao diện với Ngữ pháp) */
function chuyenCau(p, q) {
  const w = p.tu.find((x) => x.n === q.n);
  if (!w) return null;
  const tuCua = (n) => p.tu.find((x) => x.n === n);
  if (q.kieu === 1) return { c: { t: 'mcq', q: '', opts: q.opts.map((n) => nghiaDu(tuCua(n))) }, dau: () => h('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap' },
    h('span', { class: 'tv-tu nho' }, w.tu), nutLoa(w.tu, true), h('span', { class: 'phu' }, [w.ipa, w.loai].filter(Boolean).join(' · '))), w };
  if (q.kieu === 2) return { c: { t: 'mcq', q: w.viDuChe, opts: q.opts.map((n) => tuCua(n).tu) }, w };
  return { c: { t: 'fill', q: w.dien, soCho: 1, batBuoc: true }, w, goiY: w.nghia };
}
const guiTL = (q, tl) => (q.kieu === 3 ? (Array.isArray(tl) ? tl[0] : tl) : (tl == null ? null : q.opts[tl]));
const sauKQ = (q, kq) => { if (q.opts) kq.dungIdx = q.opts.indexOf(kq.dungN); return kq; };

/** Câu ôn trong Sổ câu sai (extra.js · moOnTap) */
export function cauTuOn(p, n, kieu) {
  const w = p.tu.find((x) => x.n === n);
  if (!w || !kieuCo(w).includes(kieu)) return null;
  const q = taoCau(p, n, kieu), cc = chuyenCau(p, q);
  return { c: cc.c, dau: cc.dau || (cc.goiY ? () => h('p', { class: 'mo', style: 'margin:0' }, 'Gợi ý: ' + cc.goiY) : null), guiTL: (tl) => guiTL(q, tl), sauKQ: (kq) => sauKQ(q, kq) };
}

/* ---------- Kiểm tra: làm bài ---------- */
function kiemTra(S, d, p, cd, { thanh, than, ben, goc }) {
  const khoa = 'plb:kt:' + S.hs.maHS + ':' + d.id;
  const the = docThe(S, d.id);
  let B = null;
  try { B = JSON.parse(localStorage.getItem(khoa) || 'null'); } catch (e) { }
  if (!B || !B.luot || !Array.isArray(B.ds) || !B.ds.length) B = { luot: uuid(), ds: taoBai(S, d, p, the), kq: {} };
  const luu = () => { try { localStorage.setItem(khoa, JSON.stringify(B)); } catch (e) { } };
  luu();
  let i = B.ds.findIndex((_, k) => !B.kq[k]); if (i < 0) i = B.ds.length - 1;
  let dangGui = false;
  function veBen() {
    const soDung = Object.values(B.kq).filter((r) => r.kq.trangThai === 'dung').length, soLam = Object.keys(B.kq).length;
    thanh.firstChild.style.width = (soLam / B.ds.length * 100) + '%';
    const dem = [1, 2, 3].map((k) => B.ds.filter((q) => q.kieu === k).length);
    ben.replaceChildren(h('section', { class: 'the-phu' },
      h('h2', { style: 'font-size:17px' }, 'Kiểm tra · ' + B.ds.length + ' câu'),
      h('div', { class: 'ep-o-so', style: 'grid-template-columns:repeat(6,1fr)' }, B.ds.map((q, k) => {
        const r = B.kq[k], c = r ? (r.kq.trangThai === 'dung' ? 'dung' : 'sai') : '';
        return h('button', { type: 'button', class: c + (k === i ? ' dang' : ''), disabled: !r && k !== i || null, 'aria-label': 'Câu ' + (k + 1) + (r ? (c === 'dung' ? ', đúng' : ', sai') : ''), onclick: () => { i = k; ve(); } }, k + 1);
      })),
      h('p', { class: 'phu', style: 'margin:12px 0 0;font-size:14px' }, [1, 2, 3].filter((k) => dem[k - 1]).map((k) => dem[k - 1] + ' ' + TEN_KIEU[k]).join(' · ')),
      h('p', { class: 'mo', style: 'margin:6px 0 0' }, 'Đúng ' + soDung + ' / ' + soLam + ' câu đã làm. Web ưu tiên từ em bấm "Chưa nhớ" và từ từng làm sai.')));
  }
  function ve() {
    const q = B.ds[i], r = B.kq[i], cc = chuyenCau(p, q);
    if (!cc) { B = null; try { localStorage.removeItem(khoa); } catch (e) { } return kiemTra(S, d, p, cd, { thanh, than, ben, goc }); }
    const nutKiem = h('button', { type: 'button', class: 'nut chinh to', disabled: true, onclick: () => kiem() }, 'Kiểm tra');
    let o;
    o = oCau(cc.c, r ? r.tl : null, r ? r.kq : null, () => { nutKiem.disabled = !o.daTraLoi(); }, () => { if (!nutKiem.disabled) kiem(); });
    const tiep = B.ds.findIndex((_, k) => !B.kq[k]);
    than.replaceChildren(h('article', { class: 'ep-cau' + (r ? '' : ' dang') },
      h('p', { class: 'nhan-nho' }, 'Câu ' + (i + 1) + ' / ' + B.ds.length + ' · ' + TEN_KIEU[q.kieu]),
      cc.dau ? cc.dau() : null, o.el,
      q.kieu === 3 && !r ? h('p', { class: 'mo', style: 'margin:0' }, 'Gợi ý: ' + cc.w.nghia) : null,
      r ? hopKetQua(r.kq, r.so, 'tu') : null,
      h('div', { style: 'display:flex;gap:12px;justify-content:flex-end;flex-wrap:wrap' },
        r ? h('button', { type: 'button', class: 'nut chinh to', onclick: () => { if (tiep > -1) { i = tiep; ve(); } else ketThuc(); } }, tiep > -1 ? 'Câu tiếp' : 'Xem kết quả') : nutKiem)));
    if (!r) nutKiem.disabled = !o.daTraLoi();
    veBen();
    const f = than.querySelector('input:not([readonly])') || (r ? than.querySelector('.nut.chinh') : null); if (f) f.focus({ preventScroll: true });
    async function kiem() {
      if (dangGui || !o.daTraLoi()) return;
      dangGui = true; nutKiem.disabled = true; nutKiem.textContent = 'Đang kiểm tra…';
      const tl = o.layTraLoi();
      try {
        const k = await kiemTu(d.id, q.n, q.kieu, guiTL(q, tl), B.luot);
        B.kq[i] = { kq: sauKQ(q, k.kq), so: k.so, tl }; luu(); ve();
      } catch (e) { bao(e.message, 6); nutKiem.disabled = false; nutKiem.textContent = 'Kiểm tra'; }
      finally { dangGui = false; }
    }
  }
  async function ketThuc() {
    than.replaceChildren(h('p', { class: 'phu' }, 'Đang lưu kết quả…'));
    let kq;
    try { kq = await xongKT(d.id, B.luot); } catch (e) { bao(e.message, 6); ve(); return; }
    const sai = B.ds.map((q, k) => ({ q, r: B.kq[k] })).filter((x) => x.r && x.r.kq.trangThai !== 'dung');
    try { localStorage.removeItem(khoa); } catch (e) { }
    await lamMoi(S).catch(() => { });
    S.tuCau = await layLuyenCau(deTu(S).map((x) => x.id)).catch(() => S.tuCau);
    const dat = kq.dung / kq.tong >= 0.8;
    const cuiHom = S.luyen.filter((l) => homNayVN() === new Date(l.luc.getTime() + 7 * 3600e3).toISOString().slice(0, 10)).length * LUA.CUI_LUYEN;
    thanh.firstChild.style.width = '100%';
    const thuoc = p.tu.filter((w) => trangThaiTu(S, d.id, w, the) === 'thuoc').length;
    goc.querySelector('.ep-hai-cot').replaceChildren(
      h('section', { class: 'ep-than', 'aria-labelledby': 'h-xong' },
        h('div', { class: 'ep-xong' },
          h('div', { class: 'ep-vong', role: 'img', 'aria-label': 'Đúng ' + kq.dung + ' trên ' + kq.tong + ' câu', style: '--p:' + Math.round(kq.dung / kq.tong * 100) + '%;--m:' + (dat ? '#3FBF7F' : '#FFA066') }, h('span', null, kq.dung + '/' + kq.tong)),
          h('div', { style: 'flex:1 1 260px' }, h('p', { class: 'nhan-nho', style: 'color:#FFA066' }, 'Kiểm tra xong'),
            h('h1', { id: 'h-xong', tabindex: '-1' }, dat ? 'Nhớ từ tốt lắm!' : 'Ôn thêm chút nữa nhé!'),
            h('p', { style: 'margin:6px 0 0;color:#D8CCC2' }, 'Đúng ' + pt(kq.dung / kq.tong) + '. Đã thuộc ' + thuoc + '/' + p.tu.length + ' từ ' + (p.tenChuDe || '') + '.')),
          h('span', { class: 'ep-cui', style: cuiHom <= LUA.CUI_LUYEN_NGAY ? null : 'color:#D8CCC2' }, cuiHom <= LUA.CUI_LUYEN_NGAY ? '+' + LUA.CUI_LUYEN + ' củi' : 'Hôm nay đủ ' + LUA.CUI_LUYEN_NGAY + ' củi rồi')),
        h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap' },
          h('button', { type: 'button', class: 'nut chinh to', onclick: () => moTuVung(S, goc, cd, d.ma, 'kt') }, 'Làm bài kiểm tra mới'),
          h('a', { class: 'nut to', href: '#/extra/tu-vung/' + cd + '/' + encodeURIComponent(d.ma) + '/hoc' }, 'Học lại từ'),
          h('a', { class: 'nut to', href: '#/extra/tu-vung' }, 'Về Từ vựng')),
        sai.length ? h('div', { style: 'display:flex;flex-direction:column;gap:10px' },
          h('h2', { style: 'margin:0;font-size:20px' }, sai.length + ' câu em làm sai'),
          sai.map(({ q, r }) => {
            const w = p.tu.find((x) => x.n === q.n);
            return h('article', { class: 'the-phu', style: 'padding:16px 20px;display:flex;flex-direction:column;gap:6px' },
              h('p', { class: 'mo', style: 'margin:0;font-weight:700' }, TEN_KIEU[q.kieu] + ' · ' + w.tu),
              h('p', { style: 'margin:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap' }, nutLoa(w.tu), h('b', null, w.tu), ' — ' + nghiaDu(w)),
              w.viDu ? h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, camDam(w.viDu, w.viDuTu)) : null);
          }),
          h('p', { class: 'phu', style: 'margin:0;display:flex;gap:8px;align-items:center;font-size:14px' }, icon('so'), 'Những câu này đã vào Sổ câu sai, quay lại ngày mai.')) : null),
      h('aside', { class: 'ep-ben' }));
    goc.querySelector('#h-xong').focus({ preventScroll: true });
  }
  ve();
}
