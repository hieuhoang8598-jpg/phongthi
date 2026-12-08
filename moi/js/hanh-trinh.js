// Thẻ hành trình học (Personal Growth): tính các chặng / mốc từ điểm thầy đánh giá, vẽ thẻ, 4 kỹ năng, bảng đánh giá.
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
  const den = n.loai === 'dau', dat = n.dat && !den, dangO = i === ht.dangO;
  const [m, nhat, dam] = mau(n.khoa);
  const chu = den ? (n.gia != null ? b1(n.gia) : 'Bắt đầu') : n.loai === 'nen' ? (n.dat ? '✓' : 'Đạt nền') : b1(n.gia);
  const tron = h('span', { class: 'ht-tron' + (den ? ' den' : dat ? ' dat' : ' ht-cho') + (n.loai === 'nen' || (den && n.gia == null) ? ' chu-nho' : ''),
    style: dat ? 'background:' + m : !den ? 'border-color:' + m + ';color:' + dam : '' }, chu);
  let duoi;
  if (den) duoi = [h('b', null, 'Đầu vào'), n.ngay ? h('span', { class: 'mo' }, ngayVN(n.ngay)) : null];
  else if (n.loai === 'nen') duoi = [h('b', null, 'Mốc nền tảng'), h('span', { class: n.dat ? 'ht-dat' : 'mo' }, n.dat ? '✓ Đạt ngày ' + ngayVN(n.ngay) : 'mỗi mảng ≥ ' + n.moc + '/10')];
  else duoi = [h('b', null, n.loai === 'muc-tieu' ? 'Mục tiêu ' + b1(n.gia) : n.nhan + ' ' + b1(n.gia)),
    n.dat ? h('span', { class: 'ht-dat' }, '✓ Đạt ngày ' + ngayVN(n.ngay))
      : n.chuaDat != null ? h('span', { class: 'ht-chua' }, 'Chưa đạt (' + b1(n.chuaDat) + ')')
        : h('span', { class: 'mo' }, n.laMucTieu ? '= mục tiêu của em' : n.ghiChu || '')];
  return [
    h('div', { class: 'ht-o-nut', style: 'grid-column:' + (i * 2 + 1) }, dangO ? h('span', { class: 'ht-day' }, 'Em đang ở đây') : null, tron),
    h('div', { class: 'ht-nhan', style: 'grid-column:' + (i * 2 + 1) }, duoi),
  ];
}
function oDoan(d, i, ht) {
  const [m, nhat, dam] = mau(d.khoa);
  const pt = Math.round((d.phan || 0) * 100);
  const trangThai = d.them ? 'luyện tiếp' : d.qua || d.phan >= 1 ? 'đã qua' : d.dang ? 'đang học' : '';
  return [
    h('div', { class: 'ht-o-doan', style: 'grid-column:' + (i * 2 + 2) },
      h('div', { class: 'ht-doan' + (pt >= 100 ? '' : ' net-dut'), style: '--m:' + m },
        pt > 0 && pt < 100 ? h('div', { class: 'ht-doan-day', style: 'width:' + pt + '%;--pt:' + pt + '%;background:' + m }) : null)),
    h('div', { class: 'ht-nhan', style: 'grid-column:' + (i * 2 + 2) },
      h('span', { class: 'ht-chip', style: 'background:' + nhat + ';color:' + dam }, 'Chặng ' + d.khoa + (trangThai ? ' · ' + trangThai : '')),
      d.nen && d.dang ? h('span', { class: 'mo' }, d.soDat + '/3 mảng đạt') : null),
  ];
}

/** Thẻ hành trình. tuyChon.goiEm: 'em' (học viên) hoặc tên (thầy xem) */
export function theHanhTrinh(ht, hs, { gon = false } = {}) {
  const n = ht.nut.length;
  const cot = Array.from({ length: n }, (_, i) => (i ? 'minmax(70px, 1fr) ' : '') + (gon ? '110px' : '150px')).join(' ');
  const tu = ht.dauVao && ht.dauVao.overall != null ? b1(ht.dauVao.overall) : ht.khoaNen && ht.batDau === ht.khoaNen.ten ? 'Nền tảng' : '?';
  const den = ht.mucTieu != null ? b1(ht.mucTieu) : ht.dich.gia != null ? b1(ht.dich.gia) : '?';
  const conLai = ht.mucTieu != null && ht.hienTai ? Math.max(0, ht.mucTieu - ht.hienTai.overall) : null;
  const dangDoan = ht.doan[ht.dangO];
  let cau;
  if (!ht.dauVao && !ht.hienTai && !(dangDoan && dangDoan.nen && dangDoan.soDat)) cau = 'Thầy sẽ nhập điểm đầu vào và các lần đánh giá, hành trình của em hiện ở đây.';
  else if (dangDoan && dangDoan.nen) cau = ['Em đang xây nền ở chặng ', h('b', null, dangDoan.khoa), '. Đạt cả 3 mảng là em lên ', h('b', null, 'Thắp lửa'), '.'];
  else if (conLai === 0) cau = ['Em đã chạm mục tiêu ', h('b', null, b1(ht.mucTieu)), '. Giữ vững phong độ nhé!'];
  else {
    const qua = ht.doan.filter((d, i) => i < ht.dangO).map((d) => d.khoa).pop();
    cau = [qua ? ['Em đã qua chặng ', h('b', null, qua), '. '] : null, conLai != null ? ['Còn ', h('b', null, b1(conLai) + ' band'), ' nữa là tới mục tiêu.'] : 'Thầy chưa đặt mục tiêu cho em.'];
  }
  let thi = null;
  if (hs.ngayThi) {
    const tuan = Math.ceil((new Date(hs.ngayThi) - Date.now()) / (7 * 864e5));
    thi = h('span', { class: 'ht-chip-vien' }, 'Thi dự kiến ' + ngayVN(hs.ngayThi) + (tuan > 0 ? ' · còn ' + tuan + ' tuần' : ''));
  }
  return h('section', { class: 'ht-the' + (gon ? ' gon' : ''), 'aria-labelledby': 'h-ht' },
    h('div', { class: 'ht-dau' },
      h('div', { style: 'flex:1 1 320px' },
        h('h2', { id: 'h-ht', class: 'ht-lon' }, tu, ' ', h('span', { class: 'ht-mui' }, '→'), ' ', den),
        h('p', { class: 'ht-cau' }, cau)),
      h('div', { class: 'ht-chip-hang' }, ht.mucTieu != null ? h('span', { class: 'ht-chip-den' }, 'Mục tiêu ' + b1(ht.mucTieu)) : null, thi)),
    h('div', { class: 'ht-cuon' }, h('ol', { class: 'ht-duong', 'aria-label': 'Các chặng', style: 'grid-template-columns:' + cot },
      ht.nut.map((x, i) => h('li', { style: 'display:contents' }, oNut(x, i, ht), i < ht.doan.length ? oDoan(ht.doan[i], i, ht) : null)))),
    gon ? null : h('p', { class: 'ht-ghi' }, 'Điểm hiện tại được lấy từ các đánh giá trực tiếp do thầy thực hiện, không tính dựa trên bài về nhà. Nếu muốn quan sát điểm bài về nhà, em mở thẻ ', h('a', { href: '#/tien-trinh/bai-ve-nha' }, 'Homework summary'), '.'));
}

/** Thanh kỹ năng: dau (đầu vào), nay (gần nhất), vạch (mục tiêu / mốc), thang [min, max] */
function theKyNang(ten, dau, nay, vach, [lo, hi], yeuNhat, donVi) {
  const pt = (x) => Math.max(0, Math.min(100, (x - lo) / (hi - lo) * 100));
  const chenh = dau != null && nay != null ? Math.round((nay - dau) * 10) / 10 : null;
  const con = vach != null && nay != null ? Math.round((vach - nay) * 10) / 10 : null;
  return h('div', { class: 'ht-kn' + (yeuNhat ? ' yeu' : '') + (con != null && con <= 0 ? ' dat' : '') },
    h('div', { class: 'ht-kn-dau' },
      h('b', null, ten, yeuNhat ? h('span', { class: 'ht-nhan-yeu' }, 'cần cải thiện nhất') : con != null && con <= 0 ? h('span', { class: 'ht-nhan-dat' }, '✓ đạt') : null),
      h('span', null, h('span', { class: 'so', style: 'font-size:36px' }, nay != null ? b1(nay) : '—'), donVi ? h('span', { class: 'mo' }, donVi) : null)),
    h('div', { class: 'ht-kn-thanh', role: 'img', 'aria-label': ten + ': ' + (nay != null ? b1(nay) : 'chưa có') + (vach != null ? ', mục tiêu ' + b1(vach) : '') },
      nay != null ? h('div', { style: 'width:' + pt(nay) + '%' }) : null,
      dau != null ? h('span', { class: 'ht-kn-dauvao', style: 'left:' + pt(dau) + '%' }) : null,
      vach != null ? h('span', { class: 'ht-kn-vach', style: 'left:' + pt(vach) + '%' }) : null),
    h('span', { class: 'ht-kn-chu' },
      chenh != null ? h('b', { class: chenh >= 0 ? 'tang' : 'giam' }, (chenh >= 0 ? '▲ +' : '▼ −') + Math.abs(chenh).toFixed(1)) : null,
      chenh != null ? ' từ đầu vào' : nay != null ? 'lần đánh giá gần nhất' : 'chưa có điểm',
      con != null && con > 0 ? ' · còn ' + b1(con) + ' tới ' + (donVi ? 'mốc' : 'mục tiêu') : ''));
}

/** 4 kỹ năng (band) hoặc 3 mảng nền tảng (Nhóm lửa) */
export function phanKyNang(ht, dg) {
  const dangDoan = ht.doan[ht.dangO];
  if (dangDoan && dangDoan.nen && ht.khoaNen) {
    const moc = ht.khoaNen.mocNenTang;
    const ds = dg.filter((d) => d.khoa === ht.khoaNen.ten && coNen(d));
    if (!ds.length) return null;
    const dau = ds[0], nay = ds[ds.length - 1], mot = ds.length > 1;
    const mang = [['Ngữ pháp', 'nguPhap'], ['Ngữ âm', 'nguAm'], ['Từ vựng', 'tuVung']];
    const yeu = mang.filter(([, k]) => nay[k] != null && nay[k] < moc).sort((a, b) => nay[a[1]] - nay[b[1]])[0];
    return h('section', { class: 'ht-phan', 'aria-labelledby': 'h-kn' },
      h('div', { class: 'ht-phan-dau' }, h('h2', { id: 'h-kn' }, '3 mảng nền tảng'), chuGiai('Mốc ' + moc + '/10')),
      h('div', { class: 'ht-kn-luoi' }, mang.map(([ten, k]) => theKyNang(ten, mot ? dau[k] : null, nay[k], moc, [0, 10], yeu && yeu[1] === k, '/10'))));
  }
  const ds = dg.filter((d) => [d.l, d.r, d.w, d.s].some((x) => x != null));
  if (!ds.length) return null;
  const nay = ds[ds.length - 1], dau = ht.dauVao && ht.dauVao !== nay && [ht.dauVao.l, ht.dauVao.r].some((x) => x != null) ? ht.dauVao : null;
  const vach = ht.mucTieu != null ? ht.mucTieu : ht.dich.gia;
  const kn = [['Listening', 'l'], ['Reading', 'r'], ['Writing', 'w'], ['Speaking', 's']];
  const yeu = vach != null ? kn.filter(([, k]) => nay[k] != null && nay[k] < vach).sort((a, b) => nay[a[1]] - nay[b[1]])[0] : null;
  return h('section', { class: 'ht-phan', 'aria-labelledby': 'h-kn' },
    h('div', { class: 'ht-phan-dau' }, h('h2', { id: 'h-kn' }, '4 kỹ năng so với mục tiêu của em'), chuGiai(vach != null ? 'Mục tiêu ' + b1(vach) : null)),
    h('div', { class: 'ht-kn-luoi' }, kn.map(([ten, k]) => theKyNang(ten, dau ? dau[k] : null, nay[k], vach, [3, 9], yeu && yeu[1] === k))),
    h('p', { class: 'mo', style: 'margin:0' }, 'Thanh tính từ 3.0 đến 9.0. Vạch đứt là mục tiêu của em.'));
}
function chuGiai(vach) {
  return h('span', { class: 'ht-chu-giai' },
    h('span', null, h('i', { class: 'cg-dau' }), 'Đầu vào'), h('span', null, h('i', { class: 'cg-nay' }), 'Lần gần nhất'),
    vach ? h('span', null, h('i', { class: 'cg-vach' }), vach) : null);
}

/** Bảng các lần đánh giá (mới nhất trên cùng). suaXoa: { sua(d), xoa(d) } cho Trang thầy */
export function bangDanhGia(dg, dsKhoa, { suaXoa, tieuDe = 'Đánh giá của thầy' } = {}) {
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
    h('h2', { id: 'h-dg' }, tieuDe),
    ds.length ? h('div', { class: 'bang-khung' }, h('table', { class: 'bang ht-bang' },
      h('thead', null, h('tr', null, cot.map((c) => h('th', { scope: 'col', class: ['L', 'R', 'W', 'S', 'Overall', 'Ngữ pháp', 'Ngữ âm', 'Từ vựng'].includes(c) ? 'giua' : null }, c)))),
      h('tbody', null, ds.map(dong)))) : h('p', { class: 'trong' }, suaXoa ? 'Chưa có lần đánh giá nào. Bấm "+ Thêm lần đánh giá".' : 'Thầy chưa nhập lần đánh giá nào.'));
}
