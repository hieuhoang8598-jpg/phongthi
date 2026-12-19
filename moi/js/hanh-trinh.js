// Thẻ hành trình học (Personal Growth): tính các chặng / mốc từ điểm thầy đánh giá, vẽ dải hành trình, bảng đánh giá.
// Dùng chung cho trang học viên (Learning progress) và Trang thầy (hồ sơ học viên).
// Quy tắc (thầy chốt 08/12/2026): điểm trên thẻ chỉ lấy từ các lần thầy đánh giá; mốc Thắp lửa 5.5, Bùng cháy 7.0;
// Nhóm lửa chấm Ngữ pháp · Ngữ âm · Từ vựng thang 10, đạt nền tảng khi mỗi mảng ≥ mốc; chưa đạt vẫn lên khóa được.
import { h } from './giao-dien.js';

const MAU = { 'Nhóm lửa': ['#FF9A3D', '#FFF0D6', '#8A5A00'], 'Thắp lửa': ['#FF7A1A', '#FFE3CF', '#8A3A00'], 'Bùng cháy': ['#E2531B', '#FBE3E1', '#8E2A22'] };
const mau = (k) => MAU[k] || MAU['Thắp lửa'];
export const MOC_MAC_DINH = { 'Nhóm lửa': { mocNenTang: 7 }, 'Thắp lửa': { mocBand: 5.5 }, 'Bùng cháy': { mocBand: 7 } };
const b1 = (x) => (x == null ? '—' : Number(x).toFixed(1));
const ngayVN = (s) => { if (!s) return ''; const [y, m, d] = String(s).slice(0, 10).split('-'); return d + '/' + m + '/' + y; };
const ngayNgan = (s) => ngayVN(s).slice(0, 5);
export const laNenTang = (k) => k && k.mocBand == null && k.mocNenTang != null;
const coBand = (d) => d.overall != null;
const coNen = (d) => d.nguPhap != null || d.nguAm != null || d.tuVung != null;
const datNen = (d, moc) => [d.nguPhap, d.nguAm, d.tuVung].every((x) => x != null && x >= moc);
const soMangDat = (d, moc) => [d.nguPhap, d.nguAm, d.tuVung].filter((x) => x != null && x >= moc).length;

/** Overall kiểu IELTS (giống máy chủ): trung bình 4 kỹ năng, .25 lên .5, .75 lên 1.0 */
export const overallIELTS = (l, r, w, s) => ([l, r, w, s].some((x) => x == null || isNaN(x)) ? null : Math.floor((l + r + w + s) / 4 * 2 + 0.5) / 2);

/**
 * hs: { khoaGoc: [], khoa: [], mucTieu, ngayThi }, dg: các lần đánh giá (cũ → mới), dsKhoa: [{ ten, thuTu, mocBand, mocNenTang }]
 * → { nut: [...], doan: [...], dauVao, hienTai, mucTieu, ... }
 */
export function tinhHanhTrinh(hs, dg, dsKhoa) {
  const khoa = dsKhoa.map((k) => ({ ...MOC_MAC_DINH[k.ten], ...Object.fromEntries(Object.entries(k).filter(([, v]) => v != null)) }))
    .sort((a, b) => (a.thuTu || 0) - (b.thuTu || 0));
  const theoTen = Object.fromEntries(khoa.map((k) => [k.ten, k]));
  const cuaEm = (hs.khoaGoc && hs.khoaGoc.length ? hs.khoaGoc : dg.map((d) => d.khoa)).filter((t) => theoTen[t]);
  const batDau = cuaEm.length ? cuaEm.reduce((a, b) => (theoTen[a].thuTu <= theoTen[b].thuTu ? a : b)) : 'Thắp lửa';
  const tu = khoa.findIndex((k) => k.ten === batDau);
  const mucTieu = hs.mucTieu != null ? Number(hs.mucTieu) : null;
  const dauVao = dg.find((d) => d.lan === 'Đầu vào') || null;
  const dsBand = dg.filter(coBand);
  const hienTai = dsBand.length ? dsBand[dsBand.length - 1] : null;

  const nut = [{ loai: 'dau', nhan: 'Đầu vào', gia: dauVao && coBand(dauVao) ? dauVao.overall : null, ngay: dauVao ? dauVao.ngay : null, dat: true }];
  const doan = [];
  for (let i = Math.max(0, tu); i < khoa.length; i++) {
    const k = khoa[i];
    if (laNenTang(k)) {
      const dsNen = dg.filter((d) => d.khoa === k.ten && coNen(d));
      const dat = dsNen.find((d) => datNen(d, k.mocNenTang));
      const cuoi = dsNen[dsNen.length - 1];
      doan.push({ khoa: k.ten, phan: dat ? 1 : cuoi ? soMangDat(cuoi, k.mocNenTang) / 3 : 0, nen: true, soDat: cuoi ? soMangDat(cuoi, k.mocNenTang) : 0 });
      nut.push({ loai: 'nen', nhan: 'Mốc nền tảng', moc: k.mocNenTang, khoa: k.ten, dat: !!dat, ngay: dat ? dat.ngay : null });
      continue;
    }
    const m = k.mocBand;
    if (mucTieu != null && mucTieu < m) {
      doan.push({ khoa: k.ten });
      nut.push({ loai: 'muc-tieu', nhan: 'Mục tiêu', gia: mucTieu, khoa: k.ten, ghiChu: 'trước mốc ' + k.ten + ' ' + b1(m) });
      break;
    }
    doan.push({ khoa: k.ten });
    nut.push({ loai: 'moc', nhan: 'Mốc ' + k.ten, gia: m, khoa: k.ten, laMucTieu: mucTieu === m });
    if (mucTieu === m) break;
    if (i === khoa.length - 1 && mucTieu != null && mucTieu > m) {
      doan.push({ khoa: k.ten, them: true });
      nut.push({ loai: 'muc-tieu', nhan: 'Mục tiêu', gia: mucTieu, khoa: k.ten, ghiChu: 'sau mốc ' + k.ten });
    }
  }
  // đạt mốc band: lần đánh giá đầu tiên có Overall ≥ mốc
  nut.forEach((n, i) => {
    if (n.loai !== 'moc' && n.loai !== 'muc-tieu') return;
    const dat = dsBand.find((d) => d.overall >= n.gia);
    n.dat = !!dat; n.ngay = dat ? dat.ngay : null;
    if (!dat) { // cuối chặng đã đánh giá mà chưa đạt
      const cuoi = dg.filter((d) => d.khoa === n.khoa && d.lan === 'Cuối chặng' && coBand(d)).pop();
      if (cuoi) n.chuaDat = cuoi.overall;
    }
    // độ đầy đoạn dẫn tới mốc: từ band của nút trước tới mốc
    const truoc = nut[i - 1], d = doan[i - 1];
    if (d && !d.nen) {
      const tuBand = truoc.gia != null ? truoc.gia : dauVao && dauVao.overall != null ? dauVao.overall : null;
      d.phan = n.dat ? 1 : (hienTai && tuBand != null && n.gia > tuBand) ? Math.max(0, Math.min(1, (hienTai.overall - tuBand) / (n.gia - tuBand))) : 0;
    }
  });
  // "em đang ở đây": nút cuối cùng đã đạt (đoạn sau nó đang học)
  let dangO = 0; nut.forEach((n, i) => { if (n.dat) dangO = i; });
  doan.forEach((d, i) => { d.dang = i === dangO; d.qua = i < dangO; });
  const dich = nut[nut.length - 1];
  return { nut, doan, dangO, dauVao, hienTai, mucTieu, dich, batDau, khoaNen: khoa.find(laNenTang), theoTen };
}

/* ---------- Vẽ ---------- */
function oNut(n, i, ht) {
  const [m, , dam] = mau(n.khoa), den = n.loai === 'dau';
  const chu = den ? (n.gia != null ? b1(n.gia) : '•') : n.loai === 'nen' ? (n.dat ? '✓' : n.moc) : b1(n.gia);
  const phu = den ? (n.ngay ? ngayNgan(n.ngay) : '') : n.dat ? '✓ đã đạt' : n.chuaDat != null ? 'chưa đạt (' + b1(n.chuaDat) + ')' : n.loai === 'nen' ? 'mỗi mảng ≥ ' + n.moc + '/10' : n.laMucTieu ? '= mục tiêu' : n.ghiChu || '';
  return h('li', { class: 'hd-nut', 'aria-current': i === ht.dangO ? 'step' : null },
    h('span', { class: 'hd-tron', style: den ? 'background:var(--den);color:#fff' : n.dat ? 'background:' + m : 'border:2px dashed ' + m + ';color:' + dam }, chu),
    h('span', null, h('b', null, den ? 'Đầu vào' : n.loai === 'muc-tieu' ? 'Mục tiêu' : n.khoa), phu ? h('small', null, phu) : null));
}
function oDoan(d) {
  const [m] = mau(d.khoa), pt = Math.round((d.phan || 0) * 100);
  return h('li', { class: 'hd-doan', style: '--m:' + m, 'aria-label': 'Chặng ' + d.khoa + (pt >= 100 ? ', đã qua' : d.dang ? ', đang học' : '') }, pt > 0 ? h('span', { style: 'width:' + pt + '%' }) : null);
}
/** Dải hành trình + mục tiêu (một hàng). nut: nút Sửa mục tiêu của thầy */
export function daiHanhTrinh(ht, hs, nut) {
  const dang = ht.doan[ht.dangO], con = ht.mucTieu != null && ht.hienTai ? Math.max(0, ht.mucTieu - ht.hienTai.overall) : null;
  const cau = dang && dang.nen ? [h('b', null, dang.soDat + '/3 mảng'), ' nền tảng đã đạt'] : con === 0 ? 'Đã chạm mục tiêu' : con != null ? ['Còn ', h('b', null, b1(con) + ' band')] : ht.mucTieu == null ? 'Chưa đặt mục tiêu' : '';
  const tuan = hs.ngayThi ? Math.ceil((new Date(hs.ngayThi) - Date.now()) / (7 * 864e5)) : 0;
  return h('section', { class: 'bh-the hd', 'aria-label': 'Hành trình và mục tiêu' },
    h('ol', null, ht.nut.map((n, i) => [oNut(n, i, ht), i < ht.doan.length ? oDoan(ht.doan[i]) : null])),
    h('span', { class: 'phu', style: 'font-size:14px' }, cau, hs.ngayThi ? (cau ? ' · ' : '') + 'thi dự kiến ' + ngayVN(hs.ngayThi) + (tuan > 0 ? ', còn ' + tuan + ' tuần' : '') : ''), nut);
}

/** Bảng các lần đánh giá (mới nhất trên cùng). suaXoa: { sua(d), xoa(d) } cho Trang thầy */
export function bangDanhGia(dg, dsKhoa, { suaXoa, nut, tieuDe = 'Đánh giá của thầy' } = {}) {
  const nen = (t) => { const k = dsKhoa.find((x) => x.ten === t); return k ? laNenTang({ ...MOC_MAC_DINH[t], ...k }) : t === 'Nhóm lửa'; };
  const coNenTang = dg.some((d) => nen(d.khoa) || coNen(d)), coBandIELTS = dg.some((d) => [d.l, d.r, d.w, d.s].some((x) => x != null));
  const mocCua = (t) => { const k = { ...MOC_MAC_DINH[t], ...(dsKhoa.find((x) => x.ten === t) || {}) }; return k; };
  const ds = dg.slice().reverse();
  const cot = ['Lần đánh giá', 'Ngày'].concat(coBandIELTS ? ['L', 'R', 'W', 'S', 'Overall'] : [], coNenTang ? ['Ngữ pháp', 'Ngữ âm', 'Từ vựng'] : [], ['Mốc chặng'], suaXoa ? [''] : []);
  const dong = (d) => {
    const k = mocCua(d.khoa), [m] = mau(d.khoa);
    let moc = h('span', { class: 'mo' }, '—');
    if (d.lan !== 'Đầu vào') {
      if (coNen(d) && k.mocNenTang != null) { const n = soMangDat(d, k.mocNenTang); moc = h('span', { class: n === 3 ? 'chip xong' : 'chip do' }, n === 3 ? '✓ Đạt nền tảng' : n + '/3 mảng đạt'); }
      else if (d.overall != null && k.mocBand != null) moc = h('span', { class: d.overall >= k.mocBand ? 'chip xong' : 'chip do' }, d.overall >= k.mocBand ? '✓ Đạt ' + b1(k.mocBand) : 'Chưa đạt (−' + b1(k.mocBand - d.overall) + ')');
    }
    const td = (x, dam) => h('td', { class: 'giua' + (dam ? ' dam' : '') }, x == null ? '—' : b1(x));
    return [
      h('tr', null,
        h('th', { scope: 'row' }, h('i', { class: 'cham-mau', style: 'background:' + (d.lan === 'Đầu vào' ? '#141414' : m) }), d.lan + (d.lan === 'Đầu vào' ? '' : ' ' + d.khoa)),
        h('td', null, ngayVN(d.ngay)),
        coBandIELTS ? [td(d.l), td(d.r), td(d.w), td(d.s), td(d.overall, true)] : null,
        coNenTang ? [td(d.nguPhap), td(d.nguAm), td(d.tuVung)] : null,
        h('td', null, moc),
        suaXoa ? h('td', { style: 'text-align:right;white-space:nowrap' },
          h('button', { class: 'nut nho', type: 'button', onclick: () => suaXoa.sua(d) }, 'Sửa'), ' ',
          h('button', { class: 'nut nho', type: 'button', style: 'color:var(--sai)', onclick: () => suaXoa.xoa(d) }, 'Xóa')) : null),
      d.nhanXet ? h('tr', { class: 'ht-nx' }, h('td', { colspan: String(cot.length) }, h('div', null, h('b', null, 'Thầy nhận xét: '), d.nhanXet))) : null,
    ];
  };
  return h('section', { class: 'ht-phan', 'aria-labelledby': 'h-dg' },
    h('div', { class: 'ht-phan-dau' }, h('h2', { id: 'h-dg' }, tieuDe), nut),
    ds.length ? h('div', { class: 'bang-khung' }, h('table', { class: 'bang ht-bang' },
      h('thead', null, h('tr', null, cot.map((c) => h('th', { scope: 'col', class: ['L', 'R', 'W', 'S', 'Overall', 'Ngữ pháp', 'Ngữ âm', 'Từ vựng'].includes(c) ? 'giua' : null }, c)))),
      h('tbody', null, ds.map(dong)))) : h('p', { class: 'trong' }, suaXoa ? 'Chưa có lần đánh giá nào. Bấm "+ Thêm lần đánh giá".' : 'Thầy chưa nhập lần đánh giá nào.'));
}
