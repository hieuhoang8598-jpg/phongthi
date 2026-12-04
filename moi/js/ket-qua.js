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
        c.dung ? null : h('span', null, 'Đáp án: ', h('b', null, c.dapAn || '—'))),
      bc ? h('p', { class: 'bang-chung' }, h('span', { class: 'nhan-bc' }, 'Bằng chứng'), veBangChung(bc)) : null);
  }));
}

function veTranscript(dl) {
  const ds = (dl.transcript || []).filter((p) => (p.transcript || []).length);
  if (!ds.length) return null;
  return h('section', { class: 'nhom-the' }, h('h2', null, 'Transcript'), ds.map((p) =>
    h('details', { class: 'transcript' }, h('summary', null, 'Section ' + p.so),
      h('div', { class: 'thi-chu' }, p.transcript.filter((b) => b.k === 'p' || b.r).map((b) => h('p', null, chuRuns(b.r)))))));
}

export async function veKetQua(S, maBai, noi) {
  const khung = h('div', { class: 'khung', style: 'padding-top:32px;padding-bottom:56px;display:flex;flex-direction:column;gap:24px;max-width:960px' });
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
    veTranscript(dl),
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
      ma ? h('a', { class: 'nut chinh', href: '#/lam/' + encodeURIComponent(ma) }, 'Làm lại đề này') : null,
      h('a', { class: 'nut', href: '#/kho-de' }, 'Chọn đề khác'))].filter(Boolean));
}
