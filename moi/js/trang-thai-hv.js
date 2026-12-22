// Trạng thái kết quả của học viên (chỉ Trang thầy): máy tự suy ra từ các lần thầy đánh giá, mục tiêu, ngày thi. Không lưu riêng.
//  dat       Đã đạt band   : có lần đánh giá Overall ≥ đích. Đã có điểm "Thi thật" thì chỉ xét điểm thi thật.
//  cho       Chờ kết quả thi: ngày thi đã qua mà chưa nhập điểm "Thi thật"
//  chua      Chưa đạt band : thi thật hoặc cuối chặng dưới mốc và chưa lên khóa cao hơn; hoặc đã nghỉ khi chưa tới đích
//  dang      Đang học      : còn lại
//  nghi      Đã nghỉ       : đã nghỉ mà chưa có điểm nào để xét
// Đích = band mục tiêu của em; chưa đặt thì lấy mốc của khóa cao nhất em học; em chỉ học Nhóm lửa: 3 mảng đều đạt nền tảng.
import { h } from './giao-dien.js';
import { MOC_MAC_DINH, laNenTang } from './hanh-trinh.js';

export const TRANG_THAI = [['dang', 'Đang học', 'ep-chua'], ['cho', 'Chờ kết quả thi', 'do'], ['dat', 'Đã đạt band', 'xong'], ['chua', 'Chưa đạt band', 'sai'], ['nghi', 'Đã nghỉ', 'ep-sap']];
const b1 = (x) => Number(x).toFixed(1);
const ngayVN = (s) => String(s || '').slice(0, 10).split('-').reverse().join('/');
const mangNen = (d) => [d.nguPhap, d.nguAm, d.tuVung];

/** hs: dòng hoc_sinh; dg: các lần đánh giá của em (cũ → mới); dsKhoa: layKhoaHoc(); homNay: 'YYYY-MM-DD' */
export function trangThaiHV(hs, dg, dsKhoa, homNay) {
  const t = xetTrangThai(hs, dg, dsKhoa, homNay);
  // Rê chuột vào Đã đạt / Chưa đạt: điểm thi thật của em (mới nhất trước); chưa thi thì nói rõ đang xét theo điểm nào (thầy chốt 22/12/2026)
  if (t.ma !== 'dat' && t.ma !== 'chua') return t;
  const so = (x) => (x == null ? '—' : b1(x));
  const thi = dg.filter((d) => d.lan === 'Thi thật').reverse();
  return { ...t, vi: thi.length
    ? thi.map((d) => 'Thi thật ' + ngayVN(d.ngay) + ': Overall ' + so(d.overall) + '\nL ' + so(d.l) + ' · R ' + so(d.r) + ' · W ' + so(d.w) + ' · S ' + so(d.s)).join('\n\n')
    : 'Chưa có điểm thi thật\nĐang xét theo: ' + t.vi };
}
function xetTrangThai(hs, dg, dsKhoa, homNay) {
  const khoa = dsKhoa.map((k) => ({ ...MOC_MAC_DINH[k.ten], ...Object.fromEntries(Object.entries(k).filter(([, v]) => v != null)) }))
    .sort((a, b) => (a.thuTu || 0) - (b.thuTu || 0));
  const bac = (t) => khoa.findIndex((k) => k.ten === t);
  const caoNhat = Math.max(-1, ...(hs.khoa || []).map(bac));
  const kCao = khoa[caoNhat] || null;
  const mucTieu = hs.muc_tieu != null ? Number(hs.muc_tieu) : null;
  const ra = (ma, phu, vi) => { const [, nhan, lop] = TRANG_THAI.find((t) => t[0] === ma); return { ma, nhan, lop, phu, vi }; };

  // Chỉ học Nhóm lửa, chưa đặt band mục tiêu → xét nền tảng thang 10
  if (mucTieu == null && kCao && laNenTang(kCao)) {
    const ds = dg.filter((d) => d.lan !== 'Đầu vào' && mangNen(d).some((x) => x != null)), cuoi = ds[ds.length - 1];
    const so = (d) => mangNen(d).filter((x) => x != null && x >= kCao.mocNenTang).length;
    const phu = cuoi ? so(cuoi) + '/3 mảng nền tảng' : 'chưa có điểm';
    if (ds.some((d) => so(d) === 3)) return { ...ra('dat', '3/3 mảng nền tảng', 'Cả 3 mảng đều từ ' + kCao.mocNenTang + '/10'), nhan: 'Đã đạt nền tảng' };
    if (cuoi && (cuoi.lan === 'Cuối chặng' || !hs.dang_hoc)) return { ...ra('chua', phu, 'Cần cả 3 mảng từ ' + kCao.mocNenTang + '/10'), nhan: 'Chưa đạt nền tảng' };
    return hs.dang_hoc ? ra('dang', phu, 'Đích: 3 mảng nền tảng từ ' + kCao.mocNenTang + '/10') : ra('nghi', phu, '');
  }

  const dich = mucTieu != null ? mucTieu : kCao && kCao.mocBand != null ? kCao.mocBand : null;
  const coBand = dg.filter((d) => d.overall != null), cuoi = coBand[coBand.length - 1] || null;
  const thi = coBand.filter((d) => d.lan === 'Thi thật');
  const nguon = mucTieu != null ? 'mục tiêu ' + b1(dich) : dich != null ? 'mốc ' + kCao.ten + ' ' + b1(dich) + ' (chưa đặt mục tiêu)' : '';
  // Dòng dưới nhãn (thầy chốt 22/12/2026): điểm đầu vào → mục tiêu. Điểm dùng để xét nằm ở lời giải thích khi rê chuột.
  const dauVao = dg.find((d) => d.lan === 'Đầu vào' && d.overall != null);
  const phu = 'Đầu vào ' + (dauVao ? b1(dauVao.overall) : '—') + ' → Mục tiêu ' + (mucTieu != null ? b1(mucTieu) : '—');
  if (dich == null) return hs.dang_hoc ? ra('dang', phu, 'Đặt mục tiêu để web xét đạt / chưa đạt') : ra('nghi', phu, '');

  const xet = thi.length ? thi : coBand;
  const tot = xet.length ? xet.reduce((a, b) => (b.overall >= a.overall ? b : a)) : null;
  if (tot && tot.overall >= dich) return ra('dat', phu, tot.lan + ' ' + b1(tot.overall) + ', ' + nguon);
  if (hs.ngay_thi && hs.ngay_thi < homNay && !dg.some((d) => d.lan === 'Thi thật' && d.ngay >= hs.ngay_thi))
    return ra('cho', phu, 'Đã qua ngày thi, chưa nhập điểm Thi thật');
  if (!cuoi) return hs.dang_hoc ? ra('dang', phu, 'Chưa có điểm đánh giá, đích: ' + nguon) : ra('nghi', phu, '');
  if (!hs.dang_hoc) return ra('chua', phu, 'Gần nhất ' + b1(cuoi.overall) + ', đã nghỉ khi chưa tới ' + nguon);
  // Cuối chặng: khóa cuối cùng xét theo đích, các khóa trước xét theo mốc của khóa (đạt mốc thì vẫn đang đi tiếp)
  const iCuoi = bac(cuoi.khoa), mocChang = khoa[iCuoi] && khoa[iCuoi].mocBand;
  const can = cuoi.lan === 'Thi thật' || mocChang == null || iCuoi === khoa.length - 1 ? dich : Math.min(dich, mocChang);
  if ((cuoi.lan === 'Thi thật' || cuoi.lan === 'Cuối chặng') && cuoi.overall < can && caoNhat <= iCuoi)
    return ra('chua', phu, cuoi.lan + ' ' + b1(cuoi.overall) + ', cần ' + b1(can));
  return ra('dang', phu, 'Gần nhất ' + b1(cuoi.overall) + ', còn ' + b1(dich - cuoi.overall) + ' band tới ' + nguon);
}

/* ---------- Nhãn trạng thái + ô thông tin ---------- */
// Ô thông tin tự vẽ (không dùng title của trình duyệt vì phải chờ ~1 giây và điện thoại không có). Gắn vào body để bảng cuộn không cắt mất.
let oTin = null, nutTin = null;
const dongTin = () => { if (oTin) oTin.remove(); oTin = nutTin = null; removeEventListener('scroll', datTin, true); };
/** Đặt ô ngay dưới nhãn (sát đáy màn hình thì đặt lên trên); cuộn trang thì ô đi theo nhãn */
function datTin() {
  if (!oTin || !nutTin.isConnected) return dongTin();
  const n = nutTin.getBoundingClientRect(), o = oTin.getBoundingClientRect();
  oTin.style.left = Math.max(8, Math.min(n.left, innerWidth - o.width - 8)) + 'px';
  oTin.style.top = (n.bottom + 8 + o.height > innerHeight ? n.top - o.height - 8 : n.bottom + 8) + 'px';
}
function moTin(nut, chu) {
  dongTin();
  oTin = h('div', { class: 'tt-tin', role: 'tooltip', id: 'tt-tin' }, chu);
  nutTin = nut;
  document.body.append(oTin);
  datTin();
  addEventListener('scroll', datTin, true);
}
/** Nhãn trạng thái: rê chuột, bấm hoặc chạm vào là hiện ngay điểm thi thật / lý do */
export function nhanTrangThai(tt, lop = '') {
  if (!tt.vi) return h('span', { class: 'chip ' + tt.lop + lop }, tt.nhan);
  const mo = () => moTin(nut, tt.vi);
  const nut = h('span', { tabindex: '0', class: 'chip nhan-tt ' + tt.lop + lop, 'aria-describedby': 'tt-tin', onmouseenter: mo, onfocus: mo, onclick: mo, onmouseleave: dongTin, onblur: dongTin,
    onkeydown: (e) => { if (e.key === 'Escape') dongTin(); } }, tt.nhan);
  return nut;
}
addEventListener('hashchange', dongTin);
