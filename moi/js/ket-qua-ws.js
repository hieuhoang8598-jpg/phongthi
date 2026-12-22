// Bài Writing / Speaking đã nộp: chờ chấm → hiện bài đã nộp; đã chấm → điểm từng tiêu chí, phần chữa, nhận xét.
// Phần chữa / nhận xét là HTML thầy soạn: chỉ giữ thẻ an toàn trước khi hiện.
import { h, luc } from './giao-dien.js';
import { linkGhiAm, linkAnhLop } from './sb.js';
import { veNoiDung } from './lam-ws.js';
import { ganNhan, laMaLoi, congLoi, xepLoi } from './loi-viet.js';

const THE_DUOC = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'DEL', 'INS', 'UL', 'OL', 'LI', 'SPAN', 'MARK', 'H3', 'H4', 'BLOCKQUOTE']);
/** HTML thầy soạn → các nút DOM an toàn (bỏ script, style, link, thuộc tính lạ) */
export function htmlAnToan(html) {
  const goc = new DOMParser().parseFromString('<body>' + String(html || '') + '</body>', 'text/html').body;
  const sao = (n) => {
    if (n.nodeType === 3) return document.createTextNode(n.nodeValue);
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|SVG|MATH|NOSCRIPT)$/.test(n.tagName.toUpperCase())) return null;
    const con = [...n.childNodes].map(sao).filter(Boolean);
    if (!THE_DUOC.has(n.tagName)) { const f = document.createDocumentFragment(); f.append(...con); return f; }
    const e = document.createElement(n.tagName === 'STRONG' ? 'b' : n.tagName === 'EM' ? 'i' : n.tagName.toLowerCase());
    if (n.tagName === 'SPAN' && /^\d{1,4}$/.test(n.getAttribute('data-nx') || '')) { e.setAttribute('data-nx', n.getAttribute('data-nx')); e.className = 'nx-vung'; }
    if ((n.tagName === 'INS' || n.tagName === 'DEL') && (laMaLoi(n.getAttribute('data-loi')) || n.getAttribute('data-loi') === '-')) { e.setAttribute('data-loi', n.getAttribute('data-loi')); if (n.getAttribute('data-doan') === '1') e.setAttribute('data-doan', '1'); }
    e.append(...con);
    return e;
  };
  const f = document.createDocumentFragment();
  [...goc.childNodes].map(sao).filter(Boolean).forEach((x) => f.append(x));
  return f;
}
const doanVan = (chu) => String(chu || '').split(/\n+/).filter((x) => x.trim()).map((x) => h('p', null, x));
const thoiGian = (s) => Math.floor((s || 0) / 60) + ' phút';
const lamTronXuong = (x) => Math.floor(x * 2 + 1e-9) / 2;

function theDiem(ten, band, tieuChi) {
  return h('div', { class: 'the-diem' },
    h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px' }, h('b', null, ten), h('b', { class: 'so', style: 'font-size:30px' }, band || '—')),
    (tieuChi || []).length ? h('div', { class: 'tieu-chi' }, tieuChi.map((t) => [h('span', null, t.ten), h('b', null, t.diem)])) : null);
}

/** Đề của bài viết trên lớp (ảnh thầy dán + chữ), mở / gập được */
function deTrenLop(maBai, x) {
  const khoi = x.noiDung || [];
  if (!khoi.length) return null;
  const anh = {};
  const than = khoi.map((k) => {
    if (k.k === 'p') return h('p', { style: 'margin:0 0 8px' }, (k.r || []).map((y) => y.t).join(''));
    if (k.k === 'img' && k.r2) { const img = h('img', { alt: 'Ảnh đề bài', style: 'max-width:100%;border-radius:8px;display:block;margin:0 0 8px' }); anh[k.r2] = img; return img; }
    return null;
  });
  const d = h('details', { class: 'de-goc' }, h('summary', null, 'Xem đề bài'), h('div', { style: 'padding-top:8px' }, than));
  let da = false;
  d.addEventListener('toggle', () => {
    if (!d.open || da || !Object.keys(anh).length) return;
    da = true;
    linkAnhLop(maBai, Object.keys(anh)).then((l) => Object.entries(l).forEach(([k, u]) => { if (anh[k]) anh[k].src = u; }))
      .catch((e) => { da = false; d.append(h('p', { class: 'loi' }, e.message)); });
  });
  return d;
}

/** Đề của bài Writing làm ở nhà, mở / gập được. Mở ra mới vẽ, để ảnh đề chỉ tải khi em cần xem. */
function deVeNha(de, x) {
  if (!(x.noiDung || []).length && !(x.cau || []).length) return null;
  const than = h('div', { class: 'thi-chu', style: 'padding-top:8px;max-width:none' });
  const d = h('details', { class: 'de-goc' }, h('summary', null, 'Xem đề bài'), than);
  d.addEventListener('toggle', () => {
    if (!d.open || than.childNodes.length) return;
    than.append(...veNoiDung(de, x.noiDung || []));
    (x.cau || []).forEach((c) => than.append(h('div', null, h('b', { style: 'color:var(--w);font-size:14px' }, 'Câu ' + c.n), veNoiDung(de, c.khoi || []))));
  });
  return d;
}

export function veKetQuaWS(S, dl, goc, cuiMoi) {
  const daCham = dl.trang_thai === 'Đã chấm', ct = dl.chi_tiet_diem || {};
  const laW = dl.loai === 'Writing', de = dl.de || {}, dsDe = de.de || [];
  const mau = laW ? 'var(--w)' : 'var(--s)';
  const khung = h('div', { class: 'khung ket-qua-ws' });
  goc.replaceChildren(h('main', { id: 'noi-dung' }, khung));

  const dau = h('section', { class: 'kq-ws-dau' + (daCham ? ' den' : '') },
    h('div', { style: 'flex:1;min-width:220px' },
      h('p', { class: 'nhan-nho', style: 'margin:0;color:' + (daCham ? '#FFB3CF' : mau) }, dl.loai + ' · ' + (dl.phan || '') + ' · ' + (daCham ? 'đã chấm' + (dl.cham_luc ? ' ' + luc(new Date(dl.cham_luc)) : '') : 'đã nộp ' + luc(new Date(dl.nop_luc)))),
      h('h1', null, (de.maKho || '') + ' · ' + (de.ten || de.tenKho || '')),
      h('p', { class: 'phu', style: 'margin:6px 0 0;color:inherit;opacity:.8' }, dl.ket_qua + (dl.tren_lop ? ' · bài viết trên lớp, thầy nhập' + (de.trenLop && de.trenLop.ngay ? ' · ' + de.trenLop.ngay.split('-').reverse().join('/') : '') : ' · làm trong ' + thoiGian(dl.giay_lam)), cuiMoi ? h('b', { style: 'color:var(--cam);margin-left:8px' }, '+' + cuiMoi + ' củi') : null)),
    daCham
      ? h('div', { style: 'text-align:right' }, h('div', { style: 'font-size:13px;opacity:.8' }, String(dl.diem).includes('/') ? 'Điểm' : 'Band ' + dl.loai), h('div', { class: 'so', style: 'font-size:72px;line-height:.9' }, dl.diem || ct.band || '—'))
      : h('div', { class: 'cho-cham' }, h('b', null, 'Thầy đang chấm'), h('span', null, 'Chấm xong, điểm và phần chữa hiện ở đây.')));

  const trai = h('div', { class: 'kq-ws-cot' }), phai = h('div', { class: 'kq-ws-cot hep' });
  khung.append(h('a', { href: '#/hom-nay', style: 'font-weight:600;width:max-content' }, '← Hôm nay'), dau, h('div', { class: 'kq-ws-than' }, trai, phai));

  if (laW) {
    const viet = (dl.bai && dl.bai.viet) || [];
    // điểm
    if (daCham) {
      const ds = ct.de || [];
      if (ds.length === 2 && ds.every((x) => /Task [12]/.test(x.phan || '')) && ds.every((x) => !isNaN(parseFloat(x.band)))) {
        const t1 = parseFloat(ds.find((x) => x.phan === 'Task 1').band), t2 = parseFloat(ds.find((x) => x.phan === 'Task 2').band), tb = t1 / 3 + t2 * 2 / 3;
        phai.append(h('div', { class: 'the-diem cong-thuc' },
          'Task 1 ', h('b', null, t1.toFixed(1)), ' × ⅓ + Task 2 ', h('b', null, t2.toFixed(1)), ' × ⅔ = ', h('b', null, tb.toFixed(2)),
          h('span', { class: 'phu' }, ' → làm tròn xuống 0.5 → '), h('b', { style: 'color:var(--w);font-size:22px' }, lamTronXuong(tb).toFixed(1))));
      }
      const CHU_CAU = { 1: ['Đúng', 'xong'], 0.5: ['Một phần', 'do'], 0: ['Chưa đúng', 'sai'] };
      ds.forEach((x) => phai.append(x.cau ? h('div', { class: 'the-diem' },
        h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px' }, h('b', null, 'Đề ' + x.so), h('b', { class: 'so', style: 'font-size:30px' }, x.cau.reduce((s, c) => s + (c.diem || 0), 0) + '/' + x.cau.length)),
        x.cau.map((c) => h('div', { class: 'cham-cau' }, h('span', null, 'Câu ' + c.n), h('span', { class: 'chip ' + (CHU_CAU[c.diem] || ['', ''])[1] }, (CHU_CAU[c.diem] || ['—'])[0])))) : theDiem(x.phan || ('Đề ' + x.so), x.band, x.tieuChi)));
    }
    { // lỗi thầy chữa, theo nhãn (bài chấm từ 14/12/2026)
      const l = daCham ? xepLoi(congLoi([ct.loi])) : [];
      if (l.length) phai.append(h('div', { class: 'the-diem' }, h('b', null, 'Lỗi thầy chữa trong bài'),
        h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' }, l.map((x) => h('span', { class: 'chip sai' }, x.ten + ' × ' + x.so))),
        h('p', { class: 'phu', style: 'margin:0;font-size:13px' }, 'Chủ điểm nào sai nhiều, em luyện thêm ở ', h('a', { href: '#/extra' }, 'Extra practice → Ngữ pháp'), ' nhé.')));
    }
    viet.forEach((v) => {
      const x = dsDe.find((y) => y.so === v.so) || {};
      const bai = h('div', { class: 'thi-chu ws-bai-chua' });
      if (daCham && v.chua) { bai.append(htmlAnToan(v.chua)); ganNhan(bai, false); } else bai.append(...doanVan(v.chu));
      const nx = daCham && Array.isArray(v.nx) && v.nx.length ? h('ol', { class: 'ds-nx' }, v.nx.map((n) => h('li', { id: 'nx-' + v.so + '-' + n.id }, htmlAnToan(n.html)))) : null;
      trai.append(h('section', { class: 'the-diem' },
        h('div', { style: 'display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap' }, h('b', null, 'Đề ' + v.so + ' · ' + (v.phan || x.phan || '') + (x.tieuDe ? ': ' + x.tieuDe : '')), h('span', { class: 'phu' }, v.tu + ' từ')),
        de.maBaiLop ? deTrenLop(de.maBaiLop, x) : deVeNha(de, x),
        daCham && v.chua ? h('p', { class: 'phu', style: 'margin:0;font-size:13px' }, h('del', null, 'gạch đỏ'), ' = phần của em thầy bỏ · ', h('ins', null, 'chữ xanh'), ' = thầy sửa', bai.querySelector('[data-nhan]') ? ' · nhãn nhỏ cạnh chỗ sửa = loại lỗi' : '') : null,
        bai, nx));
    });
  } else {
    const noi = (dl.bai && dl.bai.noi) || [];
    if (daCham) phai.append(h('div', { class: 'the-diem' }, h('p', { class: 'phu', style: 'margin:0 0 8px' }, 'Một bộ điểm cho cả bài'),
      h('div', { class: 'luoi-tc' }, (ct.tieuChi || []).map((t) => h('div', null, h('span', null, t.ten), h('b', { class: 'so', style: 'font-size:28px' }, t.diem))))));
    const ds = []; noi.forEach((x) => (x.cau || []).forEach((c) => { if (c.khoa) ds.push({ x, c }); }));
    const ap = h('div', { class: 'the-diem' }, h('b', null, 'Bản ghi của em'));
    trai.append(ap);
    const gopY = (daCham && ct.gopY) || {};
    const amThanh = {};
    ds.forEach(({ x, c }) => {
      const dsCau = (dsDe.find((y) => y.so === x.so) || {}).cauHoi || [];
      const cau = dsCau.find((y) => y.n === c.n) || {};
      const chu = cau.dong ? cau.dong.map((r) => r.map((y) => y.t).join('')).join(' ') : (cau.r || []).map((y) => y.t).join('');
      const a = h('audio', { controls: true, preload: 'none', style: 'width:100%;height:36px' });
      amThanh[c.khoa] = a;
      const g = gopY[x.so + '-' + c.n];
      ap.append(h('div', { class: 'ban-ghi' + (g ? ' co-gop-y' : '') }, h('span', null, c.n + ' · ' + chu), a, g ? h('div', { class: 'gop-y' }, 'Thầy: ', htmlAnToan(g)) : null));
    });
    if (!ds.length) ap.append(h('p', { class: 'phu' }, 'Không có bản ghi.'));
    linkGhiAm(Object.keys(amThanh)).then((l) => Object.entries(l).forEach(([k, u]) => { if (amThanh[k]) amThanh[k].src = u; })).catch((e) => ap.append(h('p', { class: 'loi' }, e.message)));
  }
  if (daCham && dl.nhan_xet) phai.append(h('div', { class: 'the-diem' }, h('b', null, 'Nhận xét của thầy'), h('div', { class: 'nx-chung' }, htmlAnToan(dl.nhan_xet))));
  phai.append(h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, h('a', { class: 'nut', href: '#/kho-de' }, 'Chọn đề khác'), h('a', { class: 'nut chinh', href: '#/hom-nay' }, 'Về Hôm nay')));
}
