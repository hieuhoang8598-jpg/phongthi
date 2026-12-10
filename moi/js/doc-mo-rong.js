// Extra practice · Reading (đọc mở rộng, 10/12/2026): đọc vì thích, không phải luyện dạng câu IELTS.
//  #/extra/reading        gợi ý 3 bài theo khóa + chủ đề em thích, rồi tất cả bài đọc
//  #/extra/reading/<mã>   đọc một bài (chạm vào từ để tra) → 3 câu hỏi → kết quả
// Câu hỏi do máy chủ chấm (nop-bai: kiem_cau / xong_muc, muc = 1). Đáp án và nguồn không có trong phần web tải về.
import { h, bao, so } from './giao-dien.js';
import { kiemCau, xongMuc, taiDeBT } from './sb.js';
import { deEP, thanhHangMuc, oCau, hopKetQua, icon, uuid, lamMoi } from './extra.js';
import { nutLoa } from './tu-vung.js';
import { reTuKho } from './doc-de/bai-doc.js';
import { cuiLuyen } from './ngu-phap.js';
import { maTuan } from './lua.js';
import { LUA } from './cau-hinh.js';

export const deDoc = (S) => deEP(S, 'Reading');
/** Mức chính của từng khóa; bài thử sức = mức kế tiếp */
const MUC_KHOA = { 'Nhóm lửa': 1, 'Thắp lửa': 2, 'Bùng cháy': 3 };
const TEN_MUC = { 1: 'Dễ', 2: 'Trung bình', 3: 'Nâng cao' };
const MO_TA_MUC = { 1: '200–300 từ, câu ngắn', 2: '350–450 từ', 3: '500–700 từ, câu dài hơn' };
const TU_MOI_PHUT = { 1: 80, 2: 110, 3: 140 };
const phutDoc = (tt) => Math.max(1, Math.round(tt.soTu / (TU_MOI_PHUT[tt.mucDo] || 110)));
const linkDoc = (d) => '#/extra/reading/' + encodeURIComponent(d.ma);

/* ---------- đã đọc, chủ đề thích ---------- */
/** Mã bài → { dung, tong, luc } của lần đầu trả lời xong (cùng bài ở khóa khác vẫn tính là đã đọc) */
function daDoc(S) {
  const maCua = new Map(S.ep.filter((d) => d.tt.mon === 'Reading').map((d) => [d.id, d]));
  const ra = new Map();
  S.luyen.filter((l) => /^R:/.test(l.chuDe)).forEach((l) => { const d = maCua.get(l.deId); if (d && !ra.has(d.ma)) ra.set(d.ma, { ...l, soTu: d.tt.soTu || 0 }); });
  return ra;
}
const khoaThich = (S) => 'plb:doc-thich:' + S.hs.maHS;
function docThich(S) { try { const x = JSON.parse(localStorage.getItem(khoaThich(S)) || '[]'); return Array.isArray(x) ? x : []; } catch (e) { return []; } }
function ghiThich(S, v) { try { localStorage.setItem(khoaThich(S), JSON.stringify(v)); } catch (e) { } }

/** 3 bài chưa đọc: 2 bài mức chính + 1 bài thử sức (Bùng cháy: 3 bài mức 3). Ưu tiên chủ đề em thích, mỗi bài một chủ đề; thiếu thì lấy mức gần nhất. */
export function goiYDoc(S, ds = deDoc(S)) {
  const chinh = MUC_KHOA[S.khoa] || 2, da = daDoc(S), thich = docThich(S);
  const con = ds.filter((d) => !da.has(d.ma));
  const chon = [];
  const lay = (hop) => {
    const ung = con.filter((d) => !chon.includes(d) && hop(d)).map((d) => ({ d, diem: (chon.some((x) => x.tt.chuDe === d.tt.chuDe) ? 10 : 0) + (thich.includes(d.tt.chuDe) ? 0 : 5) + Math.abs(d.tt.mucDo - chinh) * 2 }));
    ung.sort((a, b) => a.diem - b.diem || a.d.ma.slice(-2).localeCompare(b.d.ma.slice(-2)) || a.d.ma.localeCompare(b.d.ma));
    if (ung.length) chon.push(ung[0].d);
    return ung.length > 0;
  };
  lay((d) => d.tt.mucDo === chinh); lay((d) => d.tt.mucDo === chinh);
  lay((d) => d.tt.mucDo === Math.min(3, chinh + 1));
  while (chon.length < 3 && lay(() => true));
  return chon.sort((a, b) => a.tt.mucDo - b.tt.mucDo);
}

/* ======================= Danh sách bài đọc ======================= */
export function veDocMoRong(S, noi) {
  const ds = deDoc(S), da = daDoc(S), chinh = MUC_KHOA[S.khoa] || 2;
  const chuDe = [...new Map(ds.map((d) => [d.tt.chuDe, d.tt.tenChuDe || d.tt.chuDe])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  let thich = docThich(S).filter((x) => chuDe.some(([k]) => k === x)), loc = 0;
  const goiY = h('div'), luoi = h('div', { class: 'ep-luoi' });

  const the = (d, noiBat) => {
    const x = da.get(d.ma), thuSuc = d.tt.mucDo > chinh;
    return h('a', { class: 'ep-cd rd-the' + (noiBat ? ' goi-y' : ''), href: linkDoc(d) },
      h('span', { class: 'ep-cd-dau' }, h('span', { class: 'nhan-nho', style: 'font-size:12px' }, d.tt.tenChuDe),
        x ? h('span', { class: 'chip xong' }, 'Đã đọc · ' + x.dung + '/' + x.tong) : h('span', { class: 'chip ' + (thuSuc ? 'do' : 'ep-chua') }, 'Mức ' + d.tt.mucDo + (thuSuc ? ' · Thử sức' : ''))),
      h('b', { class: 'rd-ten', lang: 'en' }, d.ten),
      d.tt.gioiThieu ? h('span', { class: 'phu', lang: 'en', style: 'font-size:14px' }, d.tt.gioiThieu) : null,
      h('span', { class: 'mo', style: 'margin-top:auto' }, d.tt.soTu + ' từ · khoảng ' + phutDoc(d.tt) + ' phút'));
  };
  const veGoiY = () => {
    const g = goiYDoc(S, ds);
    goiY.replaceChildren(g.length ? h('div', { class: 'ep-luoi' }, g.map((d) => the(d, true)))
      : h('p', { class: 'trong' }, 'Em đã đọc hết các bài hiện có rồi, giỏi quá! Thầy sẽ thêm bài mới, trong lúc chờ em đọc lại bài mình thích nhé.'));
  };
  const veLuoi = () => {
    const cua = ds.filter((d) => !loc || d.tt.mucDo === loc)
      .sort((a, b) => da.has(a.ma) - da.has(b.ma) || thich.includes(b.tt.chuDe) - thich.includes(a.tt.chuDe) || a.tt.mucDo - b.tt.mucDo || a.ma.localeCompare(b.ma));
    luoi.replaceChildren(...(cua.length ? cua.map((d) => the(d)) : [h('p', { class: 'trong' }, 'Chưa có bài ở mức này.')]));
  };
  const nhomThich = h('div', { class: 'loc', role: 'group', 'aria-label': 'Chủ đề em thích' }, chuDe.map(([k, ten]) =>
    h('button', { type: 'button', 'aria-pressed': String(thich.includes(k)), onclick: (e) => {
      thich = thich.includes(k) ? thich.filter((x) => x !== k) : [...thich, k];
      e.currentTarget.setAttribute('aria-pressed', String(thich.includes(k))); ghiThich(S, thich); veGoiY(); veLuoi();
    } }, ten)));
  const nhomMuc = h('div', { class: 'loc', role: 'group', 'aria-label': 'Lọc theo mức' }, [0, 1, 2, 3].map((m) =>
    h('button', { type: 'button', 'aria-pressed': String(m === loc), onclick: () => { loc = m; nhomMuc.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === m))); veLuoi(); } }, m ? 'Mức ' + m : 'Tất cả')));

  const ds2 = [...da.values()], tuanNay = maTuan(new Date());
  const tong = ds2.reduce((s, x) => s + x.soTu, 0), tuan = ds2.filter((x) => maTuan(x.luc) === tuanNay);
  veGoiY(); veLuoi();
  noi.replaceChildren(h('div', { class: 'khung hai-cot' },
    h('section', { class: 'cot-chinh', 'aria-labelledby': 'h-rd' },
      h('div', null, h('p', { class: 'nhan-nho' }, 'Extra practice'), thanhHangMuc(S, 'reading'), h('h1', { id: 'h-rd' }, 'Đọc mở rộng')),
      chuDe.length > 1 ? h('div', null, h('h2', { class: 'rd-h2' }, 'Em thích chủ đề nào?'), h('p', { class: 'mo', style: 'margin:0 0 10px' }, 'Chọn bao nhiêu cũng được, web gợi ý bài theo chủ đề em chọn.'), nhomThich) : null,
      h('div', null, h('h2', { class: 'rd-h2' }, 'Gợi ý cho em'), goiY),
      h('div', null, h('div', { class: 'rd-dau-ds' }, h('h2', { class: 'rd-h2', style: 'margin:0' }, 'Tất cả bài đọc'), nhomMuc), luoi)),
    h('aside', { class: 'cot-phu', 'aria-label': 'Em đã đọc' },
      h('section', { class: 'the-phu' }, h('h2', { style: 'font-size:17px' }, 'Em đã đọc'),
        h('div', { style: 'display:flex;align-items:baseline;gap:8px;margin-top:8px' }, h('span', { class: 'so', style: 'font-size:40px;color:var(--R)' }, so(tong)), h('span', { class: 'phu', style: 'font-size:14px' }, 'từ · ' + ds2.length + ' bài')),
        h('p', { class: 'phu', style: 'margin:8px 0 0;font-size:14px' }, tuan.length ? 'Tuần này: ' + so(tuan.reduce((s, x) => s + x.soTu, 0)) + ' từ, ' + tuan.length + ' bài.' : 'Tuần này em chưa đọc bài nào.'),
        h('p', { class: 'mo', style: 'margin:8px 0 0' }, 'Mỗi bài đọc xong lần đầu +' + LUA.CUI_LUYEN + ' củi, tối đa +' + LUA.CUI_LUYEN_NGAY + ' mỗi ngày (chung với Ngữ pháp, Từ vựng).')),
      h('section', { class: 'the-phu', style: 'font-size:14px' }, h('h2', { style: 'font-size:17px' }, 'Ba mức'),
        [1, 2, 3].map((m) => h('p', { class: 'phu', style: 'margin:8px 0 0' }, h('b', null, 'Mức ' + m + ' · ' + TEN_MUC[m] + ': '), MO_TA_MUC[m], m === chinh ? h('b', { style: 'color:var(--cam-dam)' }, ' (mức của em)') : null)),
        h('p', { class: 'mo', style: 'margin:8px 0 0' }, 'Đọc để thích đọc. Gặp từ lạ thì đoán trước, cần lắm mới chạm vào từ để xem nghĩa.')))));
}

/* ======================= Tra từ ======================= */
const boNho = new Map();
/** Từ điển miễn phí dictionaryapi.dev (dữ liệu Wiktionary) → { ipa, nghia: [{ loai, nghia }] } | null khi không có từ này */
async function traTu(tu) {
  const k = tu.toLowerCase().replace(/’/g, "'").replace(/'s$/, '');
  if (boNho.has(k)) return boNho.get(k);
  const dung = new AbortController(), hen = setTimeout(() => dung.abort(), 8000);
  try {
    const r = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(k), { signal: dung.signal });
    if (r.status === 404) { boNho.set(k, null); return null; }
    if (!r.ok) throw new Error('loi');
    const j = await r.json();
    const ds = (Array.isArray(j) ? j : []).flatMap((e) => e.meanings || []);
    const nghia = [];
    ds.forEach((m) => { const d = (m.definitions || [])[0]; if (d && d.definition && nghia.length < 3 && !nghia.some((x) => x.loai === m.partOfSpeech)) nghia.push({ loai: String(m.partOfSpeech || ''), nghia: String(d.definition) }); });
    const ipa = (j[0] && (j[0].phonetic || ((j[0].phonetics || []).find((p) => p.text) || {}).text)) || '';
    const kq = nghia.length ? { ipa, nghia } : null;
    boNho.set(k, kq); return kq;
  } finally { clearTimeout(hen); }
}

/** Một đoạn văn: từ khó gạch chân (nút bấm), các từ khác chạm vào được để tra */
function veDoan(doan, tuKho) {
  const vung = [];
  tuKho.forEach((w) => { const re = reTuKho(w.tu); if (!re) return; for (const m of doan.matchAll(re)) vung.push({ tu: m.index, den: m.index + m[0].length, w }); });
  vung.sort((a, b) => a.tu - b.tu || b.den - a.den);
  const p = h('p', null);
  const thuong = (s) => s.split(/([\p{L}][\p{L}'’]*)/u).forEach((x, i) => { if (x) p.append(i % 2 ? h('span', { class: 'rd-tu' }, x) : x); });
  let i = 0;
  vung.forEach((v) => {
    if (v.tu < i) return;
    thuong(doan.slice(i, v.tu));
    const b = h('button', { type: 'button', class: 'rd-kho', 'aria-haspopup': 'dialog' }, doan.slice(v.tu, v.den)); b.tuKho = v.w;
    p.append(b); i = v.den;
  });
  thuong(doan.slice(i));
  return p;
}

/** Khung nghĩa hiện ngay dưới từ vừa chạm */
function ganTraTu(bai) {
  let hop = null, dang = null;
  const dong = (traFocus) => { if (hop) hop.remove(); if (dang) dang.classList.remove('dang'); if (traFocus && dang && dang.tuKho) dang.focus({ preventScroll: true }); hop = dang = null; };
  const dat = () => {
    if (!hop) return;
    const k = bai.getBoundingClientRect(), r = dang.getClientRects()[0] || dang.getBoundingClientRect();
    const rong = hop.offsetWidth;
    hop.style.left = Math.max(0, Math.min(k.width - rong, r.left - k.left + r.width / 2 - rong / 2)) + 'px';
    const cao = hop.offsetHeight, len = r.bottom + 8 + cao > window.innerHeight && r.top - 8 - cao > 70; // sát đáy màn hình thì hiện phía trên từ (70: thanh đầu trang)
    hop.style.top = (len ? r.top - k.top - cao - 8 : r.bottom - k.top + 8) + 'px';
  };
  async function mo(el) {
    if (dang === el) return dong(true);
    dong(); dang = el; el.classList.add('dang');
    const chu = el.textContent, w = el.tuKho, than = h('div', { 'aria-live': 'polite' });
    hop = h('div', { class: 'rd-hop', role: 'dialog', 'aria-label': 'Nghĩa của ' + chu },
      h('div', { style: 'display:flex;align-items:center;gap:10px' }, nutLoa(w ? w.tu : chu), h('b', { lang: 'en', style: 'font-size:18px;flex:1' }, w ? w.tu : chu),
        h('button', { type: 'button', class: 'rd-dong', 'aria-label': 'Đóng', onclick: () => dong(true) }, icon('sai'))), than);
    bai.append(hop);
    const cua = hop;
    if (w) {
      than.append(h('p', { lang: 'en' }, w.loai ? h('i', { class: 'mo' }, w.loai + ' ') : null, w.nghia), w.nghiaVi ? h('p', { class: 'phu' }, w.nghiaVi) : '');
      dat(); return;
    }
    than.append(h('p', { class: 'phu' }, 'Đang tra…')); dat();
    let kq;
    try { kq = await traTu(chu); } catch (e) { kq = undefined; }
    if (hop !== cua) return; // em đã chạm từ khác
    than.replaceChildren(...(kq ? [kq.ipa ? h('p', { class: 'mo' }, kq.ipa) : '', ...kq.nghia.map((x) => h('p', { lang: 'en' }, h('i', { class: 'mo' }, x.loai + ' '), x.nghia)),
      h('p', { class: 'mo', style: 'font-size:12px' }, 'Nghĩa chung, có thể khác nghĩa trong bài. Nguồn: Wiktionary (CC BY-SA).')]
      : [h('p', { class: 'phu' }, kq === null ? 'Từ điển chưa có từ này. Em thử đoán theo câu nhé.' : 'Chưa tra được. Em kiểm tra mạng rồi chạm lại nhé.')]));
    dat();
  }
  bai.addEventListener('click', (e) => {
    if (hop && hop.contains(e.target)) return;
    const el = e.target.closest('.rd-tu, .rd-kho');
    if (String(window.getSelection() || '').trim()) return; // đang bôi đen, không phải chạm
    if (el) mo(el); else dong();
  });
  const ngoai = (e) => { if (!bai.isConnected) { go(); return; } if (!bai.contains(e.target)) dong(); };
  const phim = (e) => { if (!bai.isConnected) { go(); return; } if (e.key === 'Escape' && hop) dong(true); };
  const go = () => { document.removeEventListener('click', ngoai); document.removeEventListener('keydown', phim); window.removeEventListener('resize', dat); };
  document.addEventListener('click', ngoai); document.addEventListener('keydown', phim); window.addEventListener('resize', dat);
}

/* ======================= Đọc một bài ======================= */
export async function moBaiDoc(S, goc, ma) {
  const d = deDoc(S).find((x) => x.ma === ma);
  const diaChi = location.hash;
  const veLoi = (chu) => goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'trong' }, chu, ' ', h('a', { href: '#/extra/reading' }, 'Về Đọc mở rộng'))));
  if (!d) return veLoi('Không tìm thấy bài này, hoặc bài đã đóng.');
  goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'phu' }, 'Đang mở bài…')));
  let p;
  try { p = await taiDeBT(d.id); } catch (e) { if (location.hash === diaChi) veLoi(e.message); return; }
  if (location.hash !== diaChi) return; // em đã sang trang khác trong lúc chờ
  const cau = ((p.muc || [])[0] || {}).cau || [];
  if (!(p.doan || []).length || !cau.length) return veLoi('Bài này chưa sẵn sàng. Em báo thầy nhé.');
  const tuKho = p.tuKho || [], khoaNhap = 'plb:doc:' + S.hs.maHS + ':' + d.id;

  const bai = h('article', { class: 'rd-bai', lang: 'en' }, h('h1', null, p.ten), p.doan.map((x) => veDoan(x, tuKho)));
  ganTraTu(bai);
  const duoi = h('section', { class: 'rd-duoi', 'aria-label': 'Câu hỏi' });
  goc.replaceChildren(h('div', { class: 'ep-man' },
    h('header', { class: 'ep-dau' }, h('div', { class: 'khung' }, h('a', { class: 'ep-lui', href: '#/extra/reading', 'aria-label': 'Về Đọc mở rộng' }, icon('lui')),
      h('div', { style: 'flex:1 1 220px;line-height:1.25' }, h('p', { class: 'nhan-nho', style: 'font-size:12px' }, 'Reading · ' + p.tenChuDe),
        h('p', { class: 'phu', style: 'margin:2px 0 0;font-size:14px' }, 'Mức ' + p.mucDo + ' · ' + p.soTu + ' từ · khoảng ' + phutDoc(p) + ' phút')))),
    h('main', { class: 'khung ep-hai-cot' }, h('div', { class: 'ep-than' }, bai, duoi),
      h('aside', { class: 'ep-ben' },
        tuKho.length ? h('section', { class: 'the-phu', 'aria-labelledby': 'h-kho' }, h('h2', { id: 'h-kho', style: 'font-size:17px' }, 'Từ khó trong bài'),
          h('dl', { class: 'rd-ds-kho' }, tuKho.map((w) => h('div', null, h('dt', null, nutLoa(w.tu), h('b', { lang: 'en' }, w.tu), w.loai ? h('i', { class: 'mo' }, w.loai) : null),
            h('dd', null, h('span', { lang: 'en' }, w.nghia), w.nghiaVi ? h('span', { class: 'mo' }, ' (' + w.nghiaVi + ')') : null))))) : null,
        h('section', { class: 'the-phu', style: 'font-size:14px' }, h('h2', { style: 'font-size:17px' }, 'Tra từ'),
          h('p', { class: 'phu', style: 'margin:8px 0 0' }, 'Chạm vào một từ bất kỳ trong bài để xem nghĩa tiếng Anh và nghe phát âm. Từ gạch chân là từ khó thầy đã giải thích.'))))));

  /* ----- câu hỏi: trả lời cả 3 rồi kiểm tra một lần ----- */
  let B = null;
  try { B = JSON.parse(localStorage.getItem(khoaNhap) || 'null'); } catch (e) { }
  if (!B || !B.luot || !B.tl || !B.kq) B = null;
  const luu = () => { try { localStorage.setItem(khoaNhap, JSON.stringify(B)); } catch (e) { } };
  const moi = () => { B = { luot: uuid(), tl: {}, kq: {} }; };
  const daLam = daDoc(S).get(d.ma);
  function veNut() {
    duoi.replaceChildren(h('div', { class: 'rd-xong-doc' },
      h('p', { style: 'margin:0;flex:1 1 260px' }, daLam ? ['Em đã đọc bài này, lần đầu đúng ', h('b', null, daLam.dung + '/' + daLam.tong), ' câu.'] : ['Đọc xong rồi? Trả lời ' + cau.length + ' câu ngắn xem em hiểu tới đâu nhé.']),
      h('button', { type: 'button', class: 'nut chinh to', onclick: () => { moi(); luu(); veCau(); const t = duoi.querySelector('h2'); t.focus({ preventScroll: true }); t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, daLam ? 'Làm lại câu hỏi' : 'Trả lời câu hỏi')));
  }
  let dangGui = false;
  function veCau(xong) {
    const nut = h('button', { type: 'button', class: 'nut chinh to', onclick: () => kiem() }, 'Kiểm tra');
    const capNhat = () => { nut.disabled = dangGui || !cau.every((c) => B.tl[c.n] != null); };
    const oCua = cau.map((c, i) => {
      const r = B.kq[c.n];
      const o = oCau(c, B.tl[c.n], r || null, () => {
        B.tl[c.n] = o.layTraLoi();
        if (B.cham) { B.cham = null; B.luot = uuid(); } // đổi câu trả lời sau lần gửi dở dang (rớt mạng): gửi lại cả lượt
        luu(); capNhat();
      });
      return h('article', { class: 'ep-cau', 'aria-label': 'Câu ' + (i + 1) }, h('p', { class: 'nhan-nho' }, 'Câu ' + (i + 1) + ' / ' + cau.length), o.el, r ? hopKetQua(r, null, c.t) : null);
    });
    capNhat();
    duoi.replaceChildren(...[xong || null, h('h2', { class: 'rd-h2', tabindex: '-1', style: 'margin:8px 0 0' }, xong ? 'Xem lại câu trả lời' : 'Em hiểu bài tới đâu?'), ...oCua,
      xong ? null : h('div', { style: 'display:flex;justify-content:flex-end;gap:12px;align-items:center;flex-wrap:wrap' }, h('span', { class: 'mo' }, 'Em kéo lên xem lại bài thoải mái trước khi bấm Kiểm tra.'), nut)].filter(Boolean));
    async function kiem(lanHai) {
      if (dangGui && !lanHai) return;
      dangGui = true; capNhat(); nut.textContent = 'Đang kiểm tra…';
      try {
        const kq = {};
        for (const c of cau) { // câu nào đã chấm (mạng rớt giữa chừng) thì không gửi lại
          if (!(B.cham || {})[c.n]) { B.cham = { ...B.cham, [c.n]: (await kiemCau(d.id, 1, c.n, B.tl[c.n], B.luot)).kq }; luu(); }
          kq[c.n] = B.cham[c.n];
        }
        const x = await xongMuc(d.id, 1, B.luot);
        B.kq = kq; dangGui = false;
        await ketThuc(x);
      } catch (e) {
        // máy chủ đã ghi câu này nhưng web chưa nhận được trả lời: gửi lại cả lượt bằng mã lượt mới
        if (/đã kiểm tra rồi/.test(e.message) && !lanHai) { B.luot = uuid(); B.cham = {}; luu(); return kiem(true); }
        dangGui = false; bao(e.message, 6); nut.textContent = 'Kiểm tra'; capNhat();
      }
    }
  }
  async function ketThuc(x) {
    const cui = () => cuiLuyen(S.luyen, LUA.CUI_LUYEN, LUA.CUI_LUYEN_NGAY), truoc = cui(), lanDau = !daDoc(S).has(d.ma);
    try { localStorage.removeItem(khoaNhap); } catch (e) { }
    await lamMoi(S).catch(() => { });
    if (!bai.isConnected) return;
    const them = cui() - truoc, da = daDoc(S), tong = [...da.values()].reduce((s, y) => s + y.soTu, 0), tiep = goiYDoc(S)[0];
    const khung = h('div', { style: 'display:flex;flex-direction:column;gap:14px' },
      h('div', { class: 'ep-xong' },
        h('div', { class: 'ep-vong', role: 'img', 'aria-label': 'Đúng ' + x.dung + ' trên ' + x.tong + ' câu', style: '--p:' + Math.round(x.dung / x.tong * 100) + '%;--m:' + (x.dung === x.tong ? '#3FBF7F' : '#FFA066') }, h('span', null, x.dung + '/' + x.tong)),
        h('div', { style: 'flex:1 1 260px' }, h('p', { class: 'nhan-nho', style: 'color:#FFA066' }, lanDau ? 'Đọc xong' : 'Làm lại xong'),
          h('h1', { tabindex: '-1' }, x.dung === x.tong ? 'Em hiểu bài rất tốt!' : x.dung ? 'Em nắm được bài rồi!' : 'Bài này hơi khó nhỉ!'),
          h('p', { style: 'margin:6px 0 0;color:#D8CCC2' }, lanDau ? 'Em vừa đọc thêm ' + p.soTu + ' từ, tổng cộng ' + so(tong) + ' từ.' : 'Đọc lại giúp em nhớ từ lâu hơn.', x.dung < x.tong ? ' Xem phần giải thích bên dưới rồi đọc lại đoạn đó nhé.' : '')),
        them > 0 ? h('span', { class: 'ep-cui' }, '+' + them + ' củi') : lanDau ? h('span', { class: 'ep-cui', style: 'color:#D8CCC2' }, 'Hôm nay đủ ' + LUA.CUI_LUYEN_NGAY + ' củi rồi') : null),
      h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap' }, tiep ? h('a', { class: 'nut chinh to', href: linkDoc(tiep) }, 'Đọc tiếp: ' + tiep.ten) : null, h('a', { class: 'nut to', href: '#/extra/reading' }, 'Về Đọc mở rộng')));
    veCau(khung);
    const t = khung.querySelector('h1'); t.focus({ preventScroll: true }); khung.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  if (B) veCau(); else veNut();
}
