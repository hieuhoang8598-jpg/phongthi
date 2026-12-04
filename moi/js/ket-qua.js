// Màn kết quả + xem lại bài Nghe / Đọc. Máy chủ chấm, web chỉ hiển thị.
import { h } from './giao-dien.js';
import { xemBaiNL } from './sb.js';

const vuaNop = new Map(); // ma_bai → kết quả máy chủ vừa trả khi nộp (khỏi tải lại)
export function nhoKetQua(maBai, dl) { vuaNop.set(maBai, dl); }

const chuRuns = (r) => (r || []).map((x) => x.t || '').join('');
const thoiGian = (s) => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ' phút ' + String(s % 60).padStart(2, '0') + ' giây'; };
const tlChu = (v) => Array.isArray(v) ? v.join(', ') : (v == null ? '' : String(v));

function theDang(theoDang) {
  const ds = Object.entries(theoDang || {}).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]);
  if (!ds.length) return null;
  return h('section', { class: 'nhom-the' }, h('h2', null, 'Theo dạng câu'),
    h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px' }, ds.map(([dang, [d, t]]) => {
      const pt = t ? Math.round(d / t * 100) : 0;
      return h('div', { class: 'cau-kq' },
        h('div', { style: 'display:flex;justify-content:space-between;gap:8px' }, h('b', null, dang), h('span', { class: 'so', style: 'font-size:20px' }, d + '/' + t)),
        h('div', { class: 'thanh-dang', role: 'img', 'aria-label': pt + '% đúng' },
          h('div', { style: 'width:' + pt + '%;background:' + (pt >= 70 ? 'var(--ok)' : pt >= 40 ? 'var(--cam)' : 'var(--sai)') })));
    })));
}

/** Câu bằng chứng, tô đậm chữ đáp án nếu máy tìm thấy */
function veBangChung(bc) {
  if (typeof bc === 'string') return bc;
  if (!bc.tu) return bc.cau;
  const i = bc.cau.indexOf(bc.tu);
  return i < 0 ? bc.cau : [bc.cau.slice(0, i), h('mark', null, bc.tu), bc.cau.slice(i + bc.tu.length)];
}

function svgKinh() { const t = document.createElement('template'); t.innerHTML = KINH; return t.content.firstChild; }
const KINH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>';

/* ---------- Khung bài đọc / transcript bên phải: tô vùng chứa thông tin ---------- */
const tuCua = (t) => t.match(/[\p{L}\p{N}]+/gu) || [];
const thoat = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function timVung(doan, bc) {
  const tu = tuCua(typeof bc === 'string' ? bc : bc.cau);
  if (!tu.length) return null;
  const thu = [tu, tu.slice(0, 8), tu.slice(-8)].filter((x, i) => i === 0 || tu.length > 8);
  for (const ds of thu) {
    const re = new RegExp(ds.map(thoat).join('[^\\p{L}\\p{N}]+'), 'iu');
    for (let i = 0; i < doan.length; i++) { const m = re.exec(doan[i]); if (m) return { i, tu: m.index, den: m.index + m[0].length }; }
  }
  return null;
}
export function dongBai() { document.querySelector('.khung-bai')?.remove(); document.body.classList.remove('co-khung-bai'); }
/** n: câu cần tô (null = chỉ mở bài); soPhan: mở phần này */
function moBai(dl, n, soPhan) {
  dongBai();
  const so = soPhan ?? (n != null ? dl.phanCua[n] : dl.bai[0]?.so);
  const p = dl.bai.find((x) => x.so === so) || dl.bai[0];
  if (!p) return;
  const vung = n != null ? timVung(p.doan, dl.kq.bangChung[n]) : null;
  const doan = p.doan.map((t, i) => h('p', null, vung && vung.i === i ? [t.slice(0, vung.tu), h('mark', { class: 'vung-bc', id: 'vung-bc' }, t.slice(vung.tu, vung.den)), t.slice(vung.den)] : t));
  const khung = h('aside', { class: 'khung-bai', 'aria-label': p.ten },
    h('div', { class: 'khung-bai-dau' },
      h('div', { style: 'flex:1' }, h('p', { class: 'nhan-nho', style: 'margin:0' }, p.ten + (n != null ? ' · câu ' + n : '')), p.chuDe ? h('b', null, p.chuDe) : null),
      dl.bai.length > 1 ? h('div', { class: 'loc' }, dl.bai.map((x) => h('button', { type: 'button', 'aria-pressed': String(x.so === p.so),
        onclick: () => moBai(dl, null, x.so) }, String(x.so)))) : null,
      h('button', { class: 'nut', type: 'button', 'aria-label': 'Đóng', onclick: dongBai }, '✕')),
    vung || n == null ? null : h('p', { class: 'phu', style: 'margin:0 0 12px' }, 'Chưa định vị được câu này trong bài, em xem bằng chứng bên trái nhé.'),
    h('div', { class: 'thi-chu' }, doan));
  document.body.append(khung); document.body.classList.add('co-khung-bai');
  const m = document.getElementById('vung-bc');
  if (m) m.scrollIntoView({ block: 'center' });
}

function dsCau(dl, chiSai) {
  const so = Object.keys(dl.kq.kq).map(Number).sort((a, b) => a - b).filter((n) => !chiSai || !dl.kq.kq[n].dung);
  if (!so.length) return h('p', { class: 'trong' }, 'Em đúng hết rồi, giỏi quá!');
  return h('div', { style: 'display:flex;flex-direction:column;gap:10px' }, so.map((n) => {
    const c = dl.kq.kq[n], tl = tlChu(dl.tra_loi[n]), bc = dl.kq.bangChung && dl.kq.bangChung[n];
    return h('div', { class: 'cau-kq', style: 'border-left:5px solid ' + (c.dung ? 'var(--ok)' : 'var(--sai)') },
      h('div', { class: 'dong-dau', style: 'display:flex;gap:10px;align-items:baseline' },
        h('b', { class: 'so' }, String(n)), h('span', { style: 'font-weight:600;color:' + (c.dung ? 'var(--ok)' : 'var(--sai)') }, c.dung ? 'Đúng' : 'Sai')),
      h('div', { class: 'tl' },
        h('span', null, 'Em chọn: ', h('b', null, tl || '(bỏ trống)')),
        c.dung ? null : h('span', null, 'Đáp án: ', h('b', null, c.dapAn || '—')),
        bc && dl.bai ? h('button', { class: 'nut-kinh', type: 'button', title: 'Xem chỗ có thông tin trong bài', 'aria-label': 'Xem chỗ có thông tin của câu ' + n + ' trong bài',
          onclick: () => moBai(dl, n) }, svgKinh()) : null),
      bc ? h('p', { class: 'bang-chung' }, h('span', { class: 'nhan-bc' }, 'Bằng chứng'), veBangChung(bc)) : null);
  }));
}

export async function veKetQua(S, maBai, noi) {
  const khung = h('div', { class: 'khung', style: 'padding-top:32px;padding-bottom:56px;display:flex;flex-direction:column;gap:24px;max-width:960px' });
  dongBai();
  noi.replaceChildren(khung);
  let dl = vuaNop.get(maBai);
  if (!dl) {
    khung.append(h('p', { class: 'phu' }, 'Đang tải bài…'));
    try { dl = await xemBaiNL(maBai); }
    catch (e) { khung.replaceChildren(h('p', { class: 'loi' }, e.message), h('a', { href: '#/hom-nay' }, '← Về trang Hôm nay')); return; }
  }
  const b = S.baiNop.find((x) => x.maBai === maBai) || {};
  const d = S.de.find((x) => x.id === dl.de_id) || {};
  const ma = d.ma || (b.maDe || '').split('/')[0];
  const kq = dl.kq, sai = kq.tong - kq.dung;
  const soLon = (nhan, so) => h('div', null, h('div', { class: 'nhan' }, nhan), h('div', { class: 'so' }, so));
  const chiSai = { v: sai > 0 };
  const hopCau = h('div', null, dsCau(dl, chiSai.v));
  const nutLoc = sai > 0 && sai < kq.tong ? h('div', { class: 'loc', role: 'group', 'aria-label': 'Lọc câu' }, [['Câu sai', true], ['Tất cả', false]].map(([chu, v]) =>
    h('button', { type: 'button', 'aria-pressed': String(chiSai.v === v), onclick: (e) => {
      chiSai.v = v; hopCau.replaceChildren(dsCau(dl, v));
      e.currentTarget.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === e.currentTarget)));
    } }, chu))) : null;

  khung.replaceChildren(...[
    h('a', { href: '#/hom-nay', style: 'font-weight:600' }, '← Hôm nay'),
    h('section', { class: 'kq-dau' },
      h('div', { style: 'flex:1;min-width:240px' },
        h('p', { class: 'nhan-nho', style: 'color:#D8CCC2;margin:0' }, (d.loai || b.loai || '') + ' · ' + (b.phan || dl.pv)),
        h('h1', null, ma + (d.ten ? ' · ' + d.ten : '')),
        h('p', { style: 'margin:8px 0 0;color:#D8CCC2' }, 'Làm trong ' + thoiGian(dl.giay_lam) + (dl.cui ? ' · ' : ''), dl.cui ? h('b', { style: 'color:var(--cam)' }, '+' + dl.cui + ' củi') : null)),
      h('div', { class: 'kq-so' },
        kq.band != null ? soLon('Band', String(kq.band)) : null,
        soLon('Số câu đúng', kq.dung + '/' + kq.tong))),
    theDang(kq.theoDang),
    h('section', { class: 'nhom-the' },
      h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap' }, h('h2', { style: 'margin:0' }, 'Từng câu'), nutLoc),
      hopCau),
    dl.bai && dl.bai.some((x) => x.doan.length) ? h('div', null, h('button', { class: 'nut', type: 'button', onclick: () => moBai(dl, null) }, (d.loai || b.loai) === 'Listening' ? 'Mở transcript' : 'Mở bài đọc')) : null,
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
      ma ? h('a', { class: 'nut chinh', href: '#/lam/' + encodeURIComponent(ma) }, 'Làm lại đề này') : null,
      h('a', { class: 'nut', href: '#/kho-de' }, 'Chọn đề khác'))].filter(Boolean));
}
