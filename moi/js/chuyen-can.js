// Chuyên cần (dùng chung): cạnh tên học viên ở Personal Growth và hồ sơ từng em; cột tóm tắt ở My students.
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

/** Chuyên cần gọn (cạnh tên học viên): số buổi, muộn / phép / vắng, dải từng buổi, mở ra xem các buổi muộn / vắng */
export function gonChuyenCan(cc, { lop, laThay = false } = {}) {
  const khung = (...con) => h('div', { class: 'bh-cc' }, con);
  const tieu = h('h2', null, 'Chuyên cần');
  const link = laThay && lop ? h('a', { href: '#/thay/lop/' + encodeURIComponent(lop) }, 'Điểm danh lớp ' + lop) : null;
  if (!lop || !cc || !cc.tong || !cc.daDD) return khung(h('div', { class: 'bh-hang' }, tieu, h('span', { class: 'phu', style: 'font-size:14px' },
    !lop ? 'Chưa xếp lớp.' : !cc ? 'Chưa tải được.' : !cc.tong ? 'Lớp ' + lop + ' chưa có lịch học trên web.' : 'Chưa buổi nào được điểm danh.'), link));
  const pt = Math.round((cc.co / cc.daDD) * 100), mau = cc.vang >= 2 ? 'var(--sai)' : pt >= 90 ? 'var(--ok)' : 'var(--do-dang)';
  const vang = cc.ds.filter((b) => b.tt && b.tt !== 'Có mặt');
  const chu = (b) => 'Buổi ' + b.so + ' · ' + tenNgay(b.ngay) + ' · ' + (b.tt || (b.daQua ? 'chưa điểm danh' : 'chưa học'));
  return khung(
    h('div', { class: 'bh-hang' }, tieu, h('b', { class: 'bh-cc-so', style: 'color:' + mau }, cc.co + '/' + cc.daDD), h('span', { class: 'phu', style: 'font-size:14px' }, 'buổi · ' + pt + '%'),
      h('span', { class: 'chip-tt muon' }, cc.muon + ' muộn'), h('span', { class: 'chip-tt phep' }, cc.phep + ' có phép'), h('span', { class: 'chip-tt' + (cc.vang ? ' vang' : ''), style: cc.vang ? null : 'background:var(--nen-phu)' }, cc.vang + ' không phép')),
    h('div', { class: 'cc-dai', role: 'img', 'aria-label': 'Chuyên cần từng buổi: ' + cc.ds.map(chu).join(', ') },
      cc.ds.map((b) => h('span', { class: 'cham ' + (b.tt ? LOP_TT[b.tt] : b.daQua ? 'chua' : 'sap'), title: chu(b) }, b.tt ? CHU_TT[b.tt] : ''))),
    vang.length || link ? h('div', { class: 'bh-hang', style: 'align-items:flex-start' },
      vang.length ? h('details', { class: 'bh-mo' }, h('summary', null, 'Các buổi muộn / vắng (' + vang.length + ')'), h('ul', null, vang.map((b) => h('li', null, chu(b) + (laThay && b.ghiChu ? ' · ' + b.ghiChu : ''))))) : null, link) : null);
}
