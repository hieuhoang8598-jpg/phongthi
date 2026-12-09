// Mục Chuyên cần (dùng chung): học viên xem ở Learning progress → Personal Growth,
// thầy xem ở My students (cột tóm tắt) và hồ sơ từng em.
// Dữ liệu: các buổi của lớp (hàm buoi_lop) + điểm danh của em (bảng diem_danh). Đi muộn vẫn tính là có mặt.
import { h, THU } from './giao-dien.js';

export const TRANG_THAI = [['Có mặt', 'co'], ['Muộn', 'muon'], ['Có phép', 'phep'], ['Không phép', 'vang']];
const LOP_TT = Object.fromEntries(TRANG_THAI);
const CHU_TT = { 'Có mặt': '', Muộn: 'M', 'Có phép': 'P', 'Không phép': 'K' };
export const coMat = (t) => t === 'Có mặt' || t === 'Muộn';
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const hai = (n) => String(n).padStart(2, '0');
const tenNgay = (s) => { const d = new Date(s + 'T12:00:00'); return THU[d.getDay()] + ' ' + hai(d.getDate()) + '/' + hai(d.getMonth() + 1); };

/** Gộp buổi của lớp với điểm danh của một em */
export function tinhChuyenCan(buoi, dd) {
  const nay = homNay();
  const theoNgay = Object.fromEntries((dd || []).map((x) => [x.ngay_goc, x]));
  const ds = (buoi || []).map((b) => {
    const x = theoNgay[b.ngay_goc];
    return { so: b.so, ngay: b.ngay, ngayGoc: b.ngay_goc, tt: x ? x.trang_thai : null, ghiChu: x ? x.ghi_chu || '' : '', daQua: b.ngay <= nay };
  });
  const coDD = ds.filter((b) => b.tt);
  const dem = (t) => coDD.filter((b) => b.tt === t).length;
  return { ds, daDD: coDD.length, co: coDD.filter((b) => coMat(b.tt)).length, muon: dem('Muộn'), phep: dem('Có phép'), vang: dem('Không phép'),
    tong: ds.length, conLai: ds.filter((b) => !b.daQua).length };
}

/** Tóm tắt 1 dòng cho bảng My students: { chu, canh } từ mọi dòng điểm danh của em ở lớp hiện tại */
export function tomTatChuyenCan(dd) {
  if (!dd || !dd.length) return null;
  const co = dd.filter((x) => coMat(x.trang_thai)).length, vang = dd.filter((x) => x.trang_thai === 'Không phép').length;
  return { co, tong: dd.length, pt: Math.round((co / dd.length) * 100), vang, canh: vang >= 2 };
}

/** Mục Chuyên cần. laThay: hiện ghi chú của thầy và chữ xưng "em" theo góc nhìn thầy */
export function theChuyenCan(cc, { lop, laThay = false } = {}) {
  const tieu = h('div', { class: 'ht-phan-dau' }, h('h2', { id: 'h-cc' }, 'Chuyên cần'),
    lop ? h('span', { class: 'ht-chu-giai' }, 'Lớp ' + lop + (cc && cc.tong ? ' · ' + cc.tong + ' buổi' : '')) : null);
  const khung = (...con) => h('section', { class: 'ht-phan', 'aria-labelledby': 'h-cc' }, tieu, ...con);
  if (!lop) return khung(h('p', { class: 'trong' }, laThay ? 'Em chưa được xếp lớp.' : 'Em chưa được xếp lớp nên chưa có chuyên cần.'));
  if (!cc || !cc.tong) return khung(h('p', { class: 'trong' }, laThay ? 'Lớp ' + lop + ' chưa có lịch học. Thầy nhập lịch ở My classes.' : 'Lớp em chưa có lịch học trên web.'));
  if (!cc.daDD) return khung(h('p', { class: 'trong' }, laThay ? 'Chưa có buổi nào được điểm danh.' : 'Chưa có buổi nào được điểm danh. Sau mỗi buổi học, thầy điểm danh là chuyên cần của em hiện ở đây.'));

  const pt = Math.round((cc.co / cc.daDD) * 100);
  const mau = cc.vang >= 2 ? 'var(--sai)' : pt >= 90 ? 'var(--ok)' : 'var(--do-dang)';
  const vang = cc.ds.filter((b) => b.tt && b.tt !== 'Có mặt');
  const cau = cc.vang >= 2 ? (laThay ? 'Em đã vắng không phép ' + cc.vang + ' buổi.' : 'Em đã vắng không phép ' + cc.vang + ' buổi. Có việc bận em nhắn thầy trước nhé.')
    : pt === 100 && !cc.muon ? (laThay ? 'Đi học đầy đủ, đúng giờ.' : 'Em đi học đầy đủ, đúng giờ. Giữ vững nhé!')
      : pt >= 90 ? (laThay ? 'Đi học đều.' : 'Em đi học đều. Cố gắng giữ nhé!') : (laThay ? 'Cần nhắc em đi học đều hơn.' : 'Em cố gắng đi học đều hơn nhé, mỗi buổi đều có phần quan trọng.');
  return khung(
    h('div', { class: 'cc-dau' },
      h('div', { class: 'cc-so' }, h('b', { style: 'color:' + mau }, cc.co + '/' + cc.daDD), h('span', null, 'buổi có mặt', h('br'), '(' + pt + '%, tính cả đi muộn)')),
      h('div', { class: 'cc-chip' },
        h('span', { class: 'chip-tt muon' }, cc.muon + ' lần đi muộn'),
        h('span', { class: 'chip-tt phep' }, cc.phep + ' buổi có phép'),
        h('span', { class: 'chip-tt vang' }, cc.vang + ' buổi không phép')),
      h('p', { class: 'cc-cau' }, cau)),
    h('div', { class: 'cc-dai', role: 'img', 'aria-label': 'Chuyên cần từng buổi: ' + cc.ds.map((b) => 'buổi ' + b.so + ' ' + (b.tt || (b.daQua ? 'chưa điểm danh' : 'chưa học'))).join(', ') },
      cc.ds.map((b) => h('span', { class: 'cham ' + (b.tt ? LOP_TT[b.tt] : b.daQua ? 'chua' : 'sap'), title: 'Buổi ' + b.so + ' · ' + tenNgay(b.ngay) + ' · ' + (b.tt || (b.daQua ? 'chưa điểm danh' : 'chưa học')) }, b.tt ? CHU_TT[b.tt] : ''))),
    h('div', { class: 'chu-giai' }, TRANG_THAI.map(([t, c]) => h('span', null, h('span', { class: 'cham ' + c, 'aria-hidden': 'true' }, CHU_TT[t]), t)),
      h('span', null, h('span', { class: 'cham sap', 'aria-hidden': 'true' }), 'Chưa học' + (cc.conLai ? ' (' + cc.conLai + ' buổi)' : ''))),
    vang.length ? h('div', { class: 'cc-vang' }, h('b', null, laThay ? 'Các buổi muộn / vắng' : 'Các buổi em đi muộn / vắng'),
      h('ul', null, vang.map((b) => h('li', null, h('span', { class: 'cham ' + LOP_TT[b.tt], 'aria-hidden': 'true' }, CHU_TT[b.tt]),
        'Buổi ' + b.so + ' · ' + tenNgay(b.ngay) + ' · ' + b.tt + (laThay && b.ghiChu ? ' · ' + b.ghiChu : ''))))) : null);
}
