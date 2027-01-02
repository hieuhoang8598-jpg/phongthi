// Trang thầy: danh sách bài Writing / Speaking chờ chấm, chấm + chữa (kiểu "Đề xuất" của Docs), trả bài.
// Quyền chấm do máy chủ kiểm (bảo mật theo dòng: chỉ tài khoản trong bảng "thay" mới sửa được bài nộp).
import { h, bao, cho, hoi, luc } from './giao-dien.js';
import { dangXuat, layBaiCham, layHan, xemBaiThay, layGoiY, traBai, xoaBaiTrung, goiSaoLuu, linkGhiAm, linkNghe, linkAnhLop, demChoCham, layLeads, layHocPhi, layChamSoc } from './sb.js';
import { taoBoSua } from './sua-de-xuat.js';
import { NHAN_LOI, ganNhan, cumSua, nhanCua, datNhan, demLoi, congLoi } from './loi-viet.js';
import { htmlAnToan } from './ket-qua-ws.js';
import { veHocVien } from './thay-hoc-vien.js';
import { veKhoDeThay } from './thay-kho-de.js';
import { veHoSo } from './thay-ho-so.js';
import { veDanhGiaLop } from './thay-danh-gia.js';
import { veHocLieuThay } from './thay-hoc-lieu.js';
import { veLopThay } from './thay-lop.js';
import { veLichDay } from './thay-lich.js';
import { veLoTrinh } from './thay-lo-trinh.js';
import { veHocPhi } from './thay-hoc-phi.js';
import { vePhieu } from './thay-phieu.js';
import { veLeads, canFollow } from './thay-leads.js';
import { veToday } from './thay-today.js';
import { veService, viecService } from './thay-service.js';
import { veChiPhi, veDashboard } from './thay-chi-phi.js';
import { tinhTatCa } from './hoc-phi.js';
import { veSaoLuu, canNhac } from './thay-sao-luu.js';
import { veKetQua } from './ket-qua.js';
import { xetHan } from './han.js';

let T = null; // { goc, thay, ds }
let C = null; // bài đang chấm

const TIEU_CHI = {
  'Task 1': ['Task Achievement', 'Coherence & Cohesion', 'Lexical Resource', 'Grammar'],
  'Task 2': ['Task Response', 'Coherence & Cohesion', 'Lexical Resource', 'Grammar'],
  Speaking: ['Fluency & Coherence', 'Lexical Resource', 'Grammar', 'Pronunciation'],
};
const lamTronXuong = (x) => Math.floor(x * 2 + 1e-9) / 2;
/** Bài viết ngắn chấm theo câu: Đúng 1 · Một phần 0,5 · Chưa đúng 0 */
const MUC_CAU = [[1, 'Đúng'], [0.5, 'Một phần'], [0, 'Chưa đúng']];
const laNgan = (x) => Array.isArray(x.cau) && x.cau.length > 0;
const soBand = (v) => { const x = parseFloat(String(v || '').replace(',', '.')); return isNaN(x) || x < 0 || x > 9 ? null : x; };
const khoaNhap = (ma) => 'plb:cham:' + ma;
/** Nháp chấm có nội dung thật không. Mở bài ra xem rồi quay lại (nháp rỗng) không tính là đang chấm dở. */
function nhapChamCoGi(n) {
  if (!n || typeof n !== 'object') return false;
  const chu = (s) => String(s == null ? '' : s).replace(/<[^>]*>/g, '').replace(/[\s\u200b]/g, '');
  if (Object.values(n.htmlBai || {}).some((x) => /<(ins|del)[\s>]/i.test(String(x || '')))) return true; // đã gạch chữa trong bài
  if (Object.values(n.nx || {}).some((ds) => (ds || []).some((x) => x && chu(x.html)))) return true; // nhận xét tại chỗ
  if (chu(n.nhanXet)) return true; // nhận xét chung
  if (Object.values(n.gopY || {}).some(chu)) return true; // góp ý Speaking
  return Object.values(n.diem || {}).some((x) => x && (chu(x.band) || Object.values(x.cau || {}).some((v) => v != null) || (x.tc || []).some(chu))); // band / điểm từng câu / tiêu chí
}
const docNhapCham = (ma) => { try { return JSON.parse(localStorage.getItem(khoaNhap(ma)) || 'null'); } catch (e) { return null; } };
/** replaceChildren nhận cả mảng / null như h() */
const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));

export async function moTrangThay(goc, thay) {
  T = { goc, thay, ds: [] };
  if (!/^#\/thay\//.test(location.hash)) location.hash = '#/thay/today';
  goiSaoLuu('ds').then(ghiSaoLuu).catch(() => { }); // chạy nền, không làm chậm trang
  window.addEventListener('plb:dem', () => { if (T) { T.demLuc = 0; clearTimeout(T.hen); T.hen = setTimeout(taiDem, 800); } });
  await veThay();
}
/** Dấu ⚠ ở chữ Sao lưu trên thanh đầu trang khi sao lưu có trục trặc */
function ghiSaoLuu(d) {
  T.nhacSL = canNhac(d);
  const a = T.goc.querySelector('.tt-sao-luu'); if (a) a.textContent = (T.nhacSL ? '⚠ ' : '') + 'Sao lưu';
}
export function dungThay() { luuNhapCham(); C = null; }

export async function veThay() {
  if (!T) return;
  dungThay(); anHopNhan();
  const [, , trang, ma, phu, tab] = location.hash.split('/').map(decodeURIComponent);
  T.goc.classList.toggle('thay-xem', trang === 'xem');
  if (trang === 'xem' && ma) return xemBaiTuCham(ma, phu, tab);
  if (trang === 'cham' && ma) return moCham(ma);
  const noi = h('main', { id: 'noi-dung', class: 'khung', style: 'padding-top:28px;padding-bottom:56px' });
  T.goc.replaceChildren(thanhThay(trang === 'danh-gia' ? 'hoc-vien' : trang || 'today'), noi);
  taiDem();
  if (trang === 'hoc-vien' && ma) { noi.classList.add('rong'); return veHoSo(noi, ma); }
  if (trang === 'hoc-vien') { noi.classList.add('rong'); return veHocVien(noi); }
  if (trang === 'danh-gia') { noi.classList.add('rong'); return veDanhGiaLop(noi); }
  if (trang === 'hoc-lieu') { noi.classList.add('rong'); return veHocLieuThay(noi); }
  if (trang === 'kho-de') { noi.classList.add('rong'); return veKhoDeThay(noi); }
  if (trang === 'lich') { noi.classList.add('rong'); return veLichDay(noi, ma); }
  if (trang === 'lo-trinh') { noi.classList.add('rong'); return veLoTrinh(noi, ma); }
  if (!trang || trang === 'today') { noi.classList.add('rong'); return veToday(noi); }
  if (trang === 'leads') { noi.classList.add('rong'); return veLeads(noi, ma, phu); }
  if (trang === 'service') { noi.classList.add('rong'); return veService(noi); }
  if (trang === 'chi-phi') { noi.classList.add('rong'); return veChiPhi(noi); }
  if (trang === 'dashboard') { noi.classList.add('rong'); return veDashboard(noi); }
  if (trang === 'hoc-phi' && ['phieu-bao', 'phieu-thu'].includes(ma) && phu) return vePhieu(noi, ma, phu);
  if (trang === 'hoc-phi') { noi.classList.add('rong'); return veHocPhi(noi, ma, phu); }
  if (trang === 'sao-luu') return veSaoLuu(noi, ghiSaoLuu);
  if (trang === 'lop') { noi.classList.add('rong'); return veLopThay(noi, ma, phu); }
  noi.append(h('p', { class: 'phu' }, 'Đang tải bài…'));
  try {
    T.ds = await layBaiCham();
    // hạn hiện tại của các lớp có bài chờ chấm, để gắn nhãn Muộn
    const lop = [...new Set(T.ds.filter((b) => b.trang_thai !== 'Đã chấm' && b.lop).map((b) => b.lop))];
    T.han = Object.fromEntries(await Promise.all(lop.map(async (l) => [l, await layHan(l)])));
  } catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  veDanhSach(noi);
}

/** Thầy mở bài Nghe / Đọc / bài tập tự chấm của học viên: dùng lại màn xem kết quả của học viên, nút quay về trỏ tới tab Homework / Practice test của lớp */
async function xemBaiTuCham(ma, lop, tab) {
  const ve = lop && lop !== '-' ? '#/thay/lop/' + encodeURIComponent(lop) + '/' + (['practice', 'extra'].includes(tab) ? tab : 'homework') : '#/thay/hoc-vien';
  if (!T.nghe) { T.nghe = true; T.goc.addEventListener('click', (e) => {
    const a = T.goc.classList.contains('thay-xem') && e.target.closest('a[href="#/hom-nay"]');
    if (a) { e.preventDefault(); location.hash = T.veLai; }
  }, true); }
  T.veLai = ve;
  await veKetQua({ hs: { hoTen: '', maHS: '', mucTieu: null }, de: [], baiNop: [], luyen: [], han: {}, lua: null }, ma, T.goc);
}
/** Nhãn Muộn cho bài chờ chấm */
function nhanMuon(b) {
  const x = xetHan(((T.han || {})[b.lop] || {})[b.de_id], { nopLuc: new Date(b.nop_luc), han: b.han ? new Date(b.han) : null });
  return x && x.k === 'muon' ? h('span', { class: 'chip muon', style: 'margin-left:8px' }, x.chu) : null;
}

/** Menu 5 nhóm: hàng trên là nhóm, hàng dưới là các trang trong nhóm (thầy duyệt màn 28–31, 22/12/2026) */
const NHOM = [['Today', [['today', 'Today']]],
  ['Teaching', [['cho-cham', 'Marking'], ['lich', 'My schedule'], ['lop', 'My classes'], ['hoc-vien', 'My students']]],
  ['Sales', [['leads', 'Leads'], ['service', 'Service']]],
  ['Finance', [['hoc-phi', 'Học phí'], ['chi-phi', 'Chi phí'], ['dashboard', 'Dashboard']]],
  ['Content', [['lo-trinh', 'Roadmap'], ['kho-de', 'Test bank'], ['hoc-lieu', 'Materials']]]];
function thanhThay(hien) {
  const dem = { ...T.dem }; if (T.ds.length) dem['cho-cham'] = T.ds.filter((b) => b.trang_thai !== 'Đã chấm').length;
  const so = (n) => (n ? h('span', { class: 'dem' }, String(n)) : null), nhom = NHOM.find(([, ds]) => ds.some(([k]) => k === hien));
  return h('header', { class: 'thanh-thay', 'data-hien': hien }, h('div', { class: 'tt-tren' },
    h('span', { class: 'so', style: 'font-size:22px;font-weight:900' }, 'My workplace'),
    h('nav', { 'aria-label': 'Nhóm chính', class: 'menu-thay' }, NHOM.map((n) => h('a', { href: '#/thay/' + n[1][0][0], 'aria-current': n === nhom ? 'page' : null }, n[0], so(n[1].reduce((s, [k]) => s + (dem[k] || 0), 0))))),
    h('span', { style: 'flex:1' }),
    h('a', { href: '#/thay/sao-luu', class: 'tt-sao-luu', 'aria-current': hien === 'sao-luu' ? 'page' : null }, (T.nhacSL ? '⚠ ' : '') + 'Sao lưu'),
    h('span', { class: 'tt-email', style: 'font-size:13px;color:#D8CCC2' }, T.thay.email),
    h('button', { class: 'nut', type: 'button', style: 'min-height:36px', onclick: async () => { if (await hoi({ tieuDe: 'Đăng xuất?', co: 'Đăng xuất' })) { await dangXuat(); location.hash = ''; location.reload(); } } }, 'Đăng xuất')),
  nhom && nhom[1].length > 1 ? h('nav', { 'aria-label': nhom[0], class: 'menu-con' }, nhom[1].map(([k, chu]) => h('a', { href: '#/thay/' + k, 'aria-current': k === hien ? 'page' : null }, chu, so(dem[k])))) : null);
}
/** Con số trên menu: bài chờ chấm, khách cần follow, việc Service, đợt học phí quá hạn. Chạy nền, tối đa 1 lần mỗi phút; lỗi thì thôi. */
async function taiDem() {
  if (T.demLuc && Date.now() - T.demLuc < 60e3) return;
  T.demLuc = Date.now();
  const nay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const [cham, leads, hp, cs] = await Promise.all([demChoCham().catch(() => 0), layLeads().catch(() => []), layHocPhi().catch(() => null), layChamSoc().catch(() => null)]);
  const ds = hp ? tinhTatCa(hp, nay) : [];
  const moi = { 'cho-cham': cham || 0, leads: leads.filter((l) => canFollow(l, nay)).length, service: cs ? viecService(ds, cs, nay).length : 0, 'hoc-phi': ds.filter((d) => d.tt[0] === 'qua').length };
  if (!T || JSON.stringify(moi) === JSON.stringify(T.dem)) return;
  T.dem = moi;
  const cu = T.goc.querySelector('.thanh-thay'); if (cu && !cu.contains(document.activeElement)) cu.replaceWith(thanhThay(cu.dataset.hien));
}

/* ---------- Bài nộp trùng: cùng một em, cùng một đề, nộp nhiều lần ---------- */
const khoaTrung = (b) => (b.de_id ? b.ma_hs + '|' + b.de_id : ''); // bài viết trên lớp (không có de_id) không xét
/** { khóa: [các lần nộp, cũ trước mới sau] }, chỉ giữ khóa có từ 2 lần nộp */
function dsTrung(ds) {
  const g = {};
  ds.forEach((b) => { const k = khoaTrung(b); if (k) (g[k] = g[k] || []).push(b); });
  Object.keys(g).forEach((k) => { if (g[k].length < 2) delete g[k]; else g[k].sort((a, b) => new Date(a.nop_luc) - new Date(b.nop_luc)); });
  return g;
}
const moTaBan = (ds) => ds.map((x) => 'nộp ' + luc(new Date(x.nop_luc)) + (x.trang_thai === 'Đã chấm' ? ', đã chấm' + (x.diem ? ' ' + x.diem : '') : ', chưa chấm')).join(' · ');
/** Xóa một bản nộp trùng. nhom = tất cả các lần nộp của em đó cho đề đó (kể cả bản này). Trả về true nếu đã xóa. */
async function xoaBanTrung(b, nhom) {
  const khac = nhom.filter((x) => x.ma_bai !== b.ma_bai);
  if (!khac.length) { bao('Đây là bài nộp duy nhất của em cho đề này.', 5); return false; }
  const ok = await hoi({ tieuDe: 'Xóa bài nộp này của ' + (b.ho_ten || 'học viên') + '?',
    noiDung: (b.ma_de || '') + ' · nộp ' + luc(new Date(b.nop_luc)) + ' · ' + (b.ket_qua || '') + '. Em còn ' + khac.length + ' lần nộp khác cho đúng đề này (' + moTaBan(khac) + '), lần đó giữ nguyên. '
      + 'Xóa thì bài em viết lần này mất hẳn, không khôi phục được, và củi của lần nộp này bị trừ lại.', co: 'Xóa bài' });
  if (!ok) return false;
  cho(true, 'Đang xóa…');
  try {
    await xoaBaiTrung(b.ma_bai);
    try { localStorage.removeItem(khoaNhap(b.ma_bai)); } catch (e) { }
    bao('Đã xóa bài nộp trùng của ' + (b.ho_ten || 'học viên') + '.', 4);
    T.ds = await layBaiCham().catch(() => T.ds.filter((x) => x.ma_bai !== b.ma_bai));
    return true;
  } catch (e) { bao(e.message, 8); return false; }
  finally { cho(false); }
}

function veDanhSach(noi) {
  const cho = T.ds.filter((b) => b.trang_thai !== 'Đã chấm'), xong = T.ds.filter((b) => b.trang_thai === 'Đã chấm').slice(0, 30);
  T.goc.querySelector('.thanh-thay').replaceWith(thanhThay('cho-cham'));
  const nhomTrung = dsTrung(T.ds);
  const veLai = () => veDanhSach(noi);
  const dong = (b) => {
    const nhom = nhomTrung[khoaTrung(b)] || [];
    const the = theCham(b, nhom);
    if (nhom.length < 2) return the;
    // bài nộp trùng: cho xóa ngay ở danh sách, trừ bài đã chấm (máy chủ cũng chặn)
    return h('div', { class: 'o-cham' }, the, b.trang_thai === 'Đã chấm' ? null
      : h('button', { class: 'nut nut-xoa-trung', type: 'button', 'aria-label': 'Xóa bài nộp trùng này của ' + b.ho_ten,
          onclick: async () => { if (await xoaBanTrung(b, nhom)) veLai(); } }, 'Xóa bài này'));
  };
  const theCham = (b, nhom) => h('a', { class: 'dong-cham' + (nhom.length > 1 ? ' trung' : ''), href: '#/thay/cham/' + encodeURIComponent(b.ma_bai) },
    h('span', { class: 'ky-nang ' + (b.loai === 'Writing' ? 'W' : 'S'), 'aria-hidden': 'true' }, b.loai === 'Writing' ? 'W' : 'S'),
    h('span', { style: 'flex:1;min-width:0' },
      h('b', null, b.ho_ten),
      b.kh ? h('span', { class: 'chip', style: 'margin-left:8px' }, 'Test đầu vào' + (b.kh.sdt ? ' · ' + b.kh.sdt : '')) : null,
      h('span', { class: 'phu' }, b.kh ? '' : ' · ' + b.ma_hs + (b.lop ? ' · ' + b.lop : '')), h('br'),
      h('span', { style: 'font-size:14px' }, b.ma_de + ' · ' + b.phan + ' · ' + b.ket_qua), b.tl ? h('span', { class: 'chip', style: 'margin-left:8px' }, 'Trên lớp · buổi ' + b.tl) : null, b.trang_thai !== 'Đã chấm' ? nhanMuon(b) : null,
        nhom.length > 1 ? h('span', { class: 'chip sai', style: 'margin-left:8px' }, 'Nộp trùng · lần ' + (nhom.indexOf(b) + 1) + '/' + nhom.length) : null),
    h('span', { class: 'phu', style: 'font-size:13px;text-align:right' }, (b.trang_thai === 'Đã chấm' ? 'chấm ' + luc(new Date(b.cham_luc)) : 'nộp ' + luc(new Date(b.nop_luc))),
      nhapChamCoGi(docNhapCham(b.ma_bai)) && b.trang_thai !== 'Đã chấm' ? h('span', { class: 'chip do', style: 'display:block;margin-top:4px' }, 'Đang chấm dở') : null),
    b.trang_thai === 'Đã chấm' ? h('b', { class: 'so', style: 'font-size:26px;min-width:48px;text-align:right' }, b.diem || '—') : h('span', { class: 'nut chinh' }, 'Chấm'));
  dat(noi, 
    h('h1', { class: 'tieu-de-trang' }, 'Marking ', h('span', { class: 'phu', style: 'font-size:20px' }, '(' + cho.length + ')')),
    cho.length ? h('div', { class: 'ds-cham' }, cho.slice().reverse().map(dong)) : h('p', { class: 'trong' }, 'Hết bài chờ chấm rồi, thầy nghỉ tay nhé!'),
    xong.length ? h('h2', { style: 'margin-top:32px' }, 'Đã chấm gần đây') : null,
    xong.length ? h('div', { class: 'ds-cham' }, xong.map(dong)) : null);
}

/* ================= Màn chấm ================= */
/** Nút ← của màn chấm: bài trên lớp về tab In-class writing của lớp, bài khác về Marking */
function veLaiCham(b = C && C.b) {
  const trenLop = C && C.dl && C.dl.tren_lop;
  return trenLop && b && b.lop ? '#/thay/lop/' + encodeURIComponent(b.lop) + '/tren-lop' : '#/thay/cho-cham';
}
function luuNhapCham() {
  if (!C || C.daTra || C.cu) return; // bài web cũ tự lưu nháp riêng
  const d = layDuLieu();
  // chưa chấm gì thì không để lại nháp: mở bài ra xem rồi quay lại không được tính là "Đang chấm dở"
  if (!nhapChamCoGi(d)) { try { localStorage.removeItem(khoaNhap(C.maBai)); } catch (e) { } return; }
  try { localStorage.setItem(khoaNhap(C.maBai), JSON.stringify(d)); } catch (e) { }
}

async function moCham(maBai) {
  cho(true, 'Đang mở bài…');
  let dl, goiY = {};
  try {
    dl = await xemBaiThay(maBai);
    goiY = dl.de_id ? (await layGoiY(dl.de_id).catch(() => ({ goi_y: {} }))).goi_y || {} : {};
  } catch (e) { cho(false); bao(e.message, 6); location.hash = '#/thay/cho-cham'; return; }
  cho(false);
  if (!T.ds.some((x) => x.ma_bai === maBai)) try { T.ds = await layBaiCham(); } catch (e) { } // bài vừa nhập trên lớp chưa có trong danh sách
  const b = T.ds.find((x) => x.ma_bai === maBai) || {};
  if (dl.cu || !dl.de) return veChamCu(maBai, dl, b); // bài nộp từ web cũ: bài nằm trên Drive
  let nhap = null; try { nhap = JSON.parse(localStorage.getItem(khoaNhap(maBai)) || 'null'); } catch (e) { }
  const cu = dl.chi_tiet_diem || {};
  C = { maBai, dl, b, goiY, laW: dl.loai === 'Writing', cur: 0, bo: {}, nx: {}, diem: {}, nhanXet: '', gopY: {} };
  // dữ liệu ban đầu: nháp của thầy > bài đã chấm > trống
  const viet = (dl.bai && dl.bai.viet) || [];
  viet.forEach((v) => { C.nx[v.so] = (nhap && nhap.nx && nhap.nx[v.so]) || v.nx || []; });
  C.htmlBai = Object.fromEntries(viet.map((v) => [v.so, (nhap && nhap.htmlBai && nhap.htmlBai[v.so]) || v.chua || null]));
  C.diem = (nhap && nhap.diem) || (cu.de ? Object.fromEntries(cu.de.map((x) => [x.so, { band: x.band, cau: Object.fromEntries((x.cau || []).map((c) => [c.n, c.diem])), tc: (x.tieuChi || []).map((t) => t.diem) }])) : cu.tieuChi ? { S: { band: cu.band, tc: cu.tieuChi.map((t) => t.diem) } } : {});
  C.nhanXet = nhap ? nhap.nhanXet : dl.nhan_xet || '';
  C.gopY = (nhap && nhap.gopY) || cu.gopY || {};
  C.lichSu = {}; // các bước hoàn tác của từng đề, chỉ giữ trong lần mở này
  veCham();
}

function layDuLieu() {
  if (C.laW) Object.entries(C.bo).forEach(([so, bo]) => { C.htmlBai[so] = bo.html(); });
  const nx = document.getElementById('nx-chung');
  if (nx) C.nhanXet = nx.innerHTML;
  return { htmlBai: C.htmlBai, nx: C.nx, diem: C.diem, nhanXet: C.nhanXet, gopY: C.gopY };
}

function veCham() {
  const { dl, b } = C, dsDe = (dl.de && dl.de.de) || [];
  const tabs = C.laW && dsDe.length > 1 ? h('div', { class: 'loc', role: 'tablist' }, dsDe.map((x, i) => {
    const v = (dl.bai.viet || []).find((y) => y.so === x.so) || {};
    return h('button', { type: 'button', role: 'tab', 'aria-pressed': String(i === C.cur), 'aria-selected': String(i === C.cur), onclick: () => { layDuLieu(); C.cur = i; veCham(); } }, 'Đề ' + x.so + ' · ' + x.phan + ' · ' + (v.tu || 0) + ' từ');
  })) : null;
  T.goc.replaceChildren(h('div', { class: 'thi man-cham' },
    h('header', { class: 'thi-tren' },
      h('a', { href: veLaiCham(), class: 'thi-lui', 'aria-label': dl.tren_lop ? 'Về bài viết trên lớp (bài chấm dở được lưu)' : 'Về danh sách chờ chấm (bài chấm dở được lưu)' }, '←'),
      h('div', { style: 'flex:1;min-width:200px;line-height:1.25' },
        h('div', { class: 'so', style: 'font-size:20px;font-weight:800' }, (b.ho_ten || '') + ' · ' + (dl.de.maKho || '') + ' · ' + (dl.de.ten || dl.de.tenKho || '')),
        h('div', { style: 'font-size:13px;color:#D8CCC2' }, dl.loai + ' · ' + dl.phan + ' · ' + dl.ket_qua + (dl.tren_lop ? ' · thầy nhập ' : ' · nộp ') + luc(new Date(dl.nop_luc)) + (dl.trang_thai === 'Đã chấm' ? ' · đã trả bài, sửa lại được' : ''))),
      h('span', { id: 'cham-luu', style: 'font-size:12px;color:#D8CCC2' }, '')),
    h('div', { class: 'thi-cong' }, tabs,
      C.laW ? h('span', { class: 'chip-de-xuat' }, '✎ Chế độ đề xuất') : null,
      h('span', { class: 'phu' }, C.laW ? 'Gõ / xóa thẳng trong bài như Google Docs · bôi đen rồi bấm Nhận xét để ghi chú' : 'Nghe từng câu hoặc bấm Nghe liền cả bài · góp ý riêng từng câu nếu cần')),
    h('div', { class: 'thi-than' },
      h('article', { class: 'thi-doc', id: 'cham-trai' }),
      h('aside', { class: 'thi-cau cham-phai', id: 'cham-phai' }))));
  if (C.laW) veBaiWriting(); else veBaiSpeaking();
  vePhai();
}

/* ---------- Writing: bài + chữa ---------- */
function doanVanHtml(chu) {
  const d = document.createElement('div');
  String(chu || '').split(/\n+/).filter((x) => x.trim()).forEach((x) => { const p = document.createElement('p'); p.textContent = x; d.append(p); });
  return d;
}
function veBaiWriting() {
  const { dl } = C, dsDe = dl.de.de || [], x = dsDe[C.cur] || {};
  const v = (dl.bai.viet || []).find((y) => y.so === x.so) || { so: x.so, chu: '' };
  const trai = document.getElementById('cham-trai');
  const bai = h('div', { class: 'thi-chu ws-bai-chua', id: 'bai-chua', 'aria-label': 'Bài viết của học viên (sửa trực tiếp ở chế độ đề xuất)' });
  if (C.htmlBai[v.so]) bai.append(htmlAnToan(C.htmlBai[v.so])); else bai.append(...doanVanHtml(v.chu).childNodes);
  let hen = 0;
  const bo = taoBoSua(bai, {
    lichSu: C.lichSu[v.so] || (C.lichSu[v.so] = { lui: [], toi: [] }),
    khiDoi: (ngay) => {
      const luu = () => { ganNhan(bai); luuNhapCham(); daLuu(); };
      clearTimeout(hen);
      if (ngay) { anHopNhan(); luu(); } else hen = setTimeout(luu, 800);
    },
  });
  ganNhan(bai);
  bai.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('ins, del'); if (el && bai.contains(el)) moHopNhan(bai, el, bo); else anHopNhan(); });
  C.bo = { [v.so]: bo };
  const nutNx = h('button', { class: 'nut nut-nx', type: 'button', hidden: true, onmousedown: (e) => e.preventDefault(), onclick: () => themNhanXet(v.so) }, '💬 Nhận xét');
  T.nutNx = nutNx; T.bai = bai;
  if (!T.ngheChon) { T.ngheChon = true; document.addEventListener('selectionchange', hienNutNx); }
  dat(trai, 
    h('details', { class: 'de-goc' }, h('summary', null, 'Đề bài: ' + (x.phan || '') + (x.tieuDe ? ' · ' + x.tieuDe : '')), h('div', { class: 'thi-chu', style: 'font-size:15px' }, veNoiDungDe(dl.de, x.noiDung || []), laNgan(x) ? x.cau.map((c) => [h('b', null, 'Câu ' + c.n), veNoiDungDe(dl.de, c.khoi || [])]) : null)),
    h('p', { class: 'phu', style: 'margin:0 0 6px;font-size:13px' }, 'Bấm vào chỗ đã sửa để gắn / đổi nhãn lỗi (hoặc Alt + số 1–9). Nhãn mờ có dấu ? là máy đoán: đúng thì để nguyên, sai thì bấm đổi. Lỡ tay thì nhấn Ctrl + Z (Mac: Cmd + Z), hoặc bấm vào chỗ gạch rồi chọn ↺ Bỏ gạch.'),
    bai, nutNx, h('div', { id: 'ds-nx' }));
  veDsNx(v.so);
}
/* ---------- Nhãn lỗi cho chỗ sửa ---------- */
function anHopNhan() { const o = document.getElementById('hop-nhan'); if (o) o.remove(); }
function moHopNhan(bai, el, bo) {
  anHopNhan();
  const cum = cumSua(bai).find((c) => c.includes(el)); if (!cum) return;
  const n = nhanCua(cum);
  const chon = (ma) => { bo.ghi(); datNhan(cum, ma, false); ganNhan(bai); anHopNhan(); luuNhapCham(); daLuu(); };
  const nut = (ma, chu, i) => h('button', { type: 'button', class: 'nut-nhan' + (n && n.ma === ma ? ' chon' : '') + (n && n.ma === ma && n.doan ? ' doan' : ''), onmousedown: (e) => e.preventDefault(), onclick: () => chon(ma) },
    i != null ? h('span', { class: 'mo' }, String(i)) : null, chu);
  const coGach = cum.some((x) => x.tagName === 'DEL'), coThem = cum.some((x) => x.tagName === 'INS');
  const hop = h('div', { id: 'hop-nhan', class: 'hop-nhan', role: 'group', 'aria-label': 'Nhãn lỗi' },
    NHAN_LOI.map((x, i) => nut(x.ma, x.ten, i < 9 ? i + 1 : null)), nut('-', 'Bỏ nhãn'),
    h('button', { type: 'button', class: 'nut-nhan bo-cho', onmousedown: (e) => e.preventDefault(), onclick: () => bo.boCho(cum) }, coGach && coThem ? '↺ Trả lại chữ gốc' : coGach ? '↺ Bỏ gạch' : '↺ Xóa chữ đã thêm'));
  document.body.append(hop);
  const r = cum.at(-1).getBoundingClientRect();
  hop.style.top = Math.min(window.innerHeight - hop.offsetHeight - 8, r.bottom + 6) + 'px';
  hop.style.left = Math.max(8, Math.min(window.innerWidth - hop.offsetWidth - 8, r.left)) + 'px';
  const phim = (e) => {
    if (!document.getElementById('hop-nhan')) { document.removeEventListener('keydown', phim, true); return; }
    if (e.key === 'Escape') { anHopNhan(); return; }
    if (e.altKey && /^[1-9]$/.test(e.key)) { e.preventDefault(); chon(NHAN_LOI[Number(e.key) - 1].ma); }
  };
  document.addEventListener('keydown', phim, true);
  const cuon = () => { anHopNhan(); window.removeEventListener('scroll', cuon, true); };
  window.addEventListener('scroll', cuon, true);
}
function hienNutNx() {
  const nutNx = T && T.nutNx, bai = T && T.bai;
  if (!C || !nutNx || !bai || !bai.isConnected) return;
  {
    const s = getSelection();
    const co = s.rangeCount && !s.isCollapsed && bai.contains(s.getRangeAt(0).commonAncestorContainer);
    nutNx.hidden = !co;
    if (co) { const r = s.getRangeAt(0).getBoundingClientRect(); nutNx.style.top = (r.top - 48) + 'px'; nutNx.style.left = Math.max(8, r.left) + 'px'; }
  }
}
function veNoiDungDe(de, khoi) {
  return khoi.map((k) => {
    if (k.k === 'p') return h('p', null, (k.r || []).map((y) => y.t).join(''));
    if (k.k === 'img' && k.r2) {
      const img = h('img', { alt: 'Hình trong đề', style: 'max-width:100%' });
      (de.maBaiLop ? linkAnhLop(de.maBaiLop, [k.r2]).then((l) => l[k.r2]) : linkNghe(de.id, k.r2)).then((u) => { if (u) img.src = u; }).catch(() => { });
      return img;
    }
    return null;
  });
}
function themNhanXet(so) {
  const ds = C.nx[so] || (C.nx[so] = []);
  const id = ds.reduce((m, n) => Math.max(m, n.id), 0) + 1;
  if (!C.bo[so].gopY(id)) return;
  ds.push({ id, html: '' });
  veDsNx(so, id);
}
function veDsNx(so, moiId) {
  const noi = document.getElementById('ds-nx'); if (!noi) return;
  const ds = C.nx[so] || [];
  dat(noi, ds.length ? h('p', { class: 'phu', style: 'margin:16px 0 6px;font-weight:700' }, 'Nhận xét trong bài') : null,
    ds.map((n) => {
      const o = oSoan(n.html, (html) => { n.html = html; luuNhapCham(); daLuu(); }, 'Nhận xét cho chỗ số ' + n.id);
      if (n.id === moiId) o.dataset.moi = '1';
      return h('div', { class: 'the-nx', id: 'the-nx-' + n.id },
        h('span', { class: 'so-nx' }, String(n.id)), o,
        h('button', { class: 'nut', type: 'button', style: 'min-height:32px;padding:0 10px', 'aria-label': 'Xóa nhận xét ' + n.id, onclick: () => { C.bo[so].boGopY(n.id); C.nx[so] = ds.filter((y) => y !== n); veDsNx(so); luuNhapCham(); } }, '✕'));
    }));
  const moi = noi.querySelector('[data-moi]');
  if (moi) { delete moi.dataset.moi; moi.focus(); moi.scrollIntoView({ block: 'nearest' }); }
}

/** Ô soạn có định dạng: dán từ Docs / Word giữ in đậm, nghiêng, gạch chân, gạch đầu dòng */
function oSoan(html, khiDoi, nhan) {
  const o = h('div', { class: 'o-soan', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': nhan });
  if (html) o.append(htmlAnToan(html));
  o.addEventListener('paste', (e) => {
    e.preventDefault();
    const dt = e.clipboardData, html2 = dt.getData('text/html');
    const f = html2 ? htmlAnToan(html2.replace(/<!--[\s\S]*?-->/g, '')) : document.createTextNode(dt.getData('text/plain'));
    const s = getSelection(); if (!s.rangeCount) return;
    const r = s.getRangeAt(0); r.deleteContents();
    const cuoi = f.lastChild; r.insertNode(f);
    if (cuoi) { r.setStartAfter(cuoi); r.collapse(true); s.removeAllRanges(); s.addRange(r); }
    khiDoi(o.innerHTML);
  });
  o.addEventListener('input', () => khiDoi(o.innerHTML));
  o.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && /^[biu]$/i.test(e.key)) { e.preventDefault(); document.execCommand({ b: 'bold', i: 'italic', u: 'underline' }[e.key.toLowerCase()]); khiDoi(o.innerHTML); }
  });
  return o;
}

/* ---------- Speaking: bản ghi + góp ý từng câu ---------- */
function veBaiSpeaking() {
  const { dl } = C, trai = document.getElementById('cham-trai');
  const ds = [];
  (dl.bai.noi || []).forEach((x) => (x.cau || []).forEach((c) => { if (c.khoa) ds.push({ x, c }); }));
  const am = {};
  const nutLien = h('button', { class: 'nut chinh', type: 'button', onclick: () => ngheLien(0) }, '▶ Nghe liền cả bài');
  const ngheLien = (i) => {
    const a = ds[i] && am[ds[i].c.khoa]; if (!a) return;
    Object.values(am).forEach((y) => y.pause());
    a.currentTime = 0; a.play().catch(() => { });
    a.onended = () => { a.onended = null; ngheLien(i + 1); };
    a.closest('.ban-ghi').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  dat(trai, 
    h('div', { style: 'display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:8px' }, h('h2', { style: 'margin:0;flex:1' }, 'Bản ghi (' + ds.length + ' câu)'), nutLien),
    ds.map(({ x, c }, i) => {
      const cau = ((dl.de.de.find((y) => y.so === x.so) || {}).cauHoi || []).find((y) => y.n === c.n) || {};
      const chu = cau.dong ? cau.dong.map((r) => r.map((y) => y.t).join('')).join(' · ') : (cau.r || []).map((y) => y.t).join('');
      const a = h('audio', { controls: true, preload: 'none', style: 'width:100%;height:36px' });
      am[c.khoa] = a;
      a.addEventListener('play', () => Object.values(am).forEach((y) => { if (y !== a) y.pause(); }));
      const k = x.so + '-' + c.n;
      const gy = h('input', { class: 'o-gop-y', placeholder: 'Góp ý riêng cho câu này (không bắt buộc)', value: C.gopY[k] || '', 'aria-label': 'Góp ý câu ' + (i + 1),
        oninput: (e) => { if (e.target.value.trim()) C.gopY[k] = e.target.value; else delete C.gopY[k]; luuNhapCham(); } });
      return h('div', { class: 'ban-ghi' }, h('span', null, h('b', null, (i + 1) + ' · '), chu, h('span', { class: 'phu' }, ' · ' + (c.giay || 0) + ' giây')), a, gy);
    }));
  linkGhiAm(Object.keys(am)).then((l) => Object.entries(l).forEach(([k, u]) => { if (am[k]) am[k].src = u; })).catch((e) => bao(e.message, 6));
}

/* ---------- cột phải: gợi ý chấm, điểm, nhận xét, trả bài ---------- */
function vePhai() {
  const { dl, b } = C, phai = document.getElementById('cham-phai'), dsDe = dl.de.de || [];
  const goiY = Object.keys(C.goiY || {}).length ? h('details', { class: 'the-diem' }, h('summary', { style: 'cursor:pointer;font-weight:700' }, 'Gợi ý chấm (từ file đề)'),
    Object.entries(C.goiY).map(([so, khoi]) => h('div', { style: 'font-size:14px' }, Object.keys(C.goiY).length > 1 && so !== '0' ? h('b', null, 'Đề ' + so) : null,
      (khoi || []).map((k) => k.k === 'p' ? h('p', { style: 'margin:6px 0' }, (k.r || []).map((y) => y.t).join('')) : k.k === 'h' ? h('b', null, k.t) : null)))) : null;
  const tongEl = h('div', { class: 'the-diem tong-band' });
  const tinhTong = () => {
    let band = null, cong = null;
    if (C.laW) {
      const essay = dsDe.filter((x) => !laNgan(x)), cauDs = dsDe.filter(laNgan).flatMap((x) => x.cau.map((c) => ((C.diem[x.so] || {}).cau || {})[c.n]));
      const ds = essay.map((x) => ({ x, b: soBand((C.diem[x.so] || {}).band) })).filter((y) => y.b != null);
      C.diemCau = cauDs.length ? { co: cauDs.filter((v) => v != null).length, tong: cauDs.length, dung: cauDs.reduce((s, v) => s + (v || 0), 0) } : null;
      if (!essay.length) { // cả bài là bài viết ngắn: điểm = số câu đúng, không tính band
        const c = C.diemCau, nl = dl.de.khoa === 'Nhóm lửa';
        C.tong = null; C.diemNgan = c.co === c.tong ? (nl ? Math.round(c.dung / c.tong * 100) / 10 + '/10' : c.dung + '/' + c.tong) : null;
        tongEl.replaceChildren(h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap' },
          h('span', { style: 'font-size:14px' }, c.co === c.tong ? 'Điểm cả bài' + (nl ? ' (thang 10)' : '') : 'Đã chấm ' + c.co + '/' + c.tong + ' câu'), h('b', { class: 'so', style: 'font-size:32px;color:var(--w)' }, C.diemNgan || '—')));
        return;
      }
      if (ds.length === essay.length) {
        const tg = (y) => (y.x.phan === 'Task 2' ? 2 : 1);
        const tb = ds.reduce((s, y) => s + y.b * tg(y), 0) / ds.reduce((s, y) => s + tg(y), 0);
        band = lamTronXuong(tb);
        if (ds.length > 1) cong = ds.map((y) => y.x.phan + ' ' + y.b.toFixed(1) + (y.x.phan === 'Task 2' ? ' × ⅔' : ' × ⅓')).join(' + ') + ' = ' + tb.toFixed(2) + ' → ';
      }
    } else band = soBand((C.diem.S || {}).band);
    C.tong = band;
    tongEl.replaceChildren(h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap' },
      h('span', { style: 'font-size:14px' }, cong || ('Band ' + dl.loai)), h('b', { class: 'so', style: 'font-size:32px;color:' + (C.laW ? 'var(--w)' : 'var(--s)') }, band != null ? band.toFixed(1) : '—')));
  };
  const oDiem = (khoa, ten, tieuChi) => {
    const d = C.diem[khoa] || (C.diem[khoa] = { band: '', tc: [] });
    const o = (gt, nhan, ghi, to) => h('input', { value: gt || '', inputmode: 'decimal', 'aria-label': nhan, class: 'o-diem' + (to ? ' to' : ''),
      oninput: (e) => { ghi(e.target.value.trim()); e.target.classList.toggle('sai', !!e.target.value.trim() && soBand(e.target.value) == null); tinhTong(); luuNhapCham(); } });
    return h('fieldset', { class: 'the-diem' }, h('legend', null, ten),
      h('div', { class: 'luoi-diem' }, tieuChi.map((t, i) => [h('span', null, t), o(d.tc[i], ten + ' · ' + t, (v) => { d.tc[i] = v; })]),
        h('b', null, 'Band ' + ten), o(d.band, 'Band ' + ten, (v) => { d.band = v; }, true)));
  };
  /** Bài viết ngắn: mỗi câu ba nút, không nhập band */
  const oCauNgan = (x) => {
    const d = C.diem[x.so] || (C.diem[x.so] = { band: '', tc: [] }); d.cau = d.cau || {};
    return h('fieldset', { class: 'the-diem' }, h('legend', null, 'Đề ' + x.so + (x.tieuDe ? ' · ' + x.tieuDe : '')),
      x.cau.map((c) => {
        const nut = MUC_CAU.map(([gt, chu]) => h('button', { type: 'button', 'aria-pressed': String(d.cau[c.n] === gt), onclick: () => {
          d.cau[c.n] = gt; nut.forEach((b, i) => b.setAttribute('aria-pressed', String(MUC_CAU[i][0] === gt))); tinhTong(); luuNhapCham(); daLuu();
        } }, chu));
        return h('div', { class: 'cham-cau' }, h('b', null, 'Câu ' + c.n), h('div', { class: 'loc', role: 'group', 'aria-label': 'Đề ' + x.so + ' câu ' + c.n }, nut));
      }));
  };
  const nx = oSoan(C.nhanXet, (html) => { C.nhanXet = html; luuNhapCham(); daLuu(); }, 'Nhận xét chung');
  nx.id = 'nx-chung';
  const nutTra = h('button', { class: 'nut chinh', type: 'button', style: 'flex:1;min-height:48px', onclick: tra }, dl.trang_thai === 'Đã chấm' ? 'Lưu & trả lại bài' : 'Lưu & trả bài');
  // em nộp đề này nhiều lần: cho thầy xóa bản trùng, chỉ khi bài đang mở chưa chấm
  const banKhac = T.ds.filter((x) => x.ma_hs === b.ma_hs && x.de_id && x.de_id === dl.de_id && x.ma_bai !== C.maBai);
  const nutXoa = banKhac.length && dl.trang_thai !== 'Đã chấm'
    ? h('button', { class: 'nut nut-xoa-trung', type: 'button', style: 'min-height:48px', onclick: async () => {
        const banNay = T.ds.find((x) => x.ma_bai === C.maBai);
        if (banNay && await xoaBanTrung(banNay, [...banKhac, banNay])) { C.daTra = true; location.hash = veLaiCham(b); }
      } }, 'Xóa bài trùng này') : null;
  dat(phai, goiY,
    C.laW ? dsDe.map((x) => laNgan(x) ? oCauNgan(x) : oDiem(x.so, dsDe.length > 1 ? x.phan : (x.phan || 'Writing'), TIEU_CHI[x.phan] || TIEU_CHI['Task 2'])) : oDiem('S', 'Speaking', TIEU_CHI.Speaking),
    tongEl,
    h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('b', null, 'Nhận xét chung'), nx, h('span', { class: 'phu', style: 'font-size:12px' }, 'Dán được từ Google Docs / Word: giữ in đậm, nghiêng, gạch đầu dòng. Ctrl+B / I / U để định dạng.')),
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, nutTra, nutXoa),
    banKhac.length ? h('p', { class: 'phu', style: 'margin:0;font-size:13px' }, 'Em đã nộp đề này ' + (banKhac.length + 1) + ' lần. Lần khác: ' + moTaBan(banKhac) + '.') : null,
    h('p', { class: 'phu', style: 'margin:0;font-size:13px' }, 'Bài chấm dở tự lưu trên máy này. Trả bài xong học viên mới thấy điểm và phần chữa; bài tiếp theo tự mở.'));
  tinhTong();
}
function daLuu() { const e = document.getElementById('cham-luu'); if (e) e.textContent = 'Đã lưu nháp trên máy ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); }

async function tra() {
  const { dl } = C, dsDe = dl.de.de || [];
  layDuLieu();
  // kiểm điểm
  const thieu = [];
  if (C.laW) dsDe.forEach((x) => { if (laNgan(x)) { const ch = x.cau.filter((c) => ((C.diem[x.so] || {}).cau || {})[c.n] == null); if (ch.length) thieu.push('Đề ' + x.so + ' câu ' + ch.map((c) => c.n).join(', ')); } else if (soBand((C.diem[x.so] || {}).band) == null) thieu.push('band ' + (x.phan || 'Đề ' + x.so)); });
  else if (soBand((C.diem.S || {}).band) == null) thieu.push('band Speaking');
  if (thieu.length) return bao('Thầy chưa chấm ' + thieu.join(', ') + (thieu.some((x) => /^band/.test(x)) ? ' (band từ 0 đến 9).' : '.'), 6);
  const diemHS = C.laW && dsDe.every(laNgan) ? C.diemNgan : C.tong.toFixed(1);
  const ok = await hoi({ tieuDe: 'Trả bài cho ' + (C.b.ho_ten || 'học viên') + '?', noiDung: (diemHS.includes('/') ? 'Điểm: ' : 'Band ' + dl.loai + ': ') + diemHS + '. Học viên sẽ thấy điểm, phần chữa và nhận xét.', co: 'Trả bài' });
  if (!ok) return;
  const tc = (d, ten) => ten.map((t, i) => ({ ten: t, diem: (d.tc || [])[i] || '' })).filter((y) => y.diem);
  let traLoi = dl.bai, ct;
  if (C.laW) {
    layDuLieu();
    traLoi = { ...dl.bai, viet: (dl.bai.viet || []).map((v) => ({ ...v, chua: C.htmlBai[v.so] || undefined, nx: (C.nx[v.so] || []).filter((n) => n.html && n.html.replace(/<[^>]*>/g, '').trim()) })) };
    ct = { band: diemHS, de: dsDe.map((x) => laNgan(x) ? { so: x.so, phan: x.phan, cau: x.cau.map((c) => ({ n: c.n, diem: C.diem[x.so].cau[c.n] })) } : ({ so: x.so, phan: x.phan, band: soBand(C.diem[x.so].band).toFixed(1), tieuChi: tc(C.diem[x.so], TIEU_CHI[x.phan] || TIEU_CHI['Task 2']) })),
      loi: congLoi(Object.values(C.htmlBai).filter(Boolean).map(demLoi)) };
  } else ct = { band: C.tong.toFixed(1), tieuChi: tc(C.diem.S, TIEU_CHI.Speaking), gopY: C.gopY };
  cho(true, 'Đang trả bài…');
  try {
    const r = await traBai(C.maBai, { tra_loi: traLoi, chi_tiet_diem: ct, diem: diemHS, nhan_xet: C.nhanXet || '', trang_thai: 'Đã chấm', cham_luc: new Date().toISOString(), da_xem: false });
    if (!r || !r.length) throw new Error('Máy chủ không cho lưu. Thầy kiểm tra đã đăng nhập đúng Gmail của thầy chưa.');
    C.daTra = true;
    try { localStorage.removeItem(khoaNhap(C.maBai)); } catch (e) { }
    bao('Đã trả bài cho ' + (C.b.ho_ten || 'học viên') + '.', 4);
    const maXong = C.maBai, bXong = C.b, trenLop = !!dl.tren_lop;
    T.ds = await layBaiCham().catch(() => T.ds);
    // bài trên lớp: chấm tiếp các em cùng buổi, hết thì về trang In-class writing của lớp
    const tiep = T.ds.filter((b) => b.trang_thai !== 'Đã chấm' && b.ma_bai !== maXong && (!trenLop || (b.tl && b.lop === bXong.lop && b.ma_de === bXong.ma_de))).slice(-1)[0]; // bài nộp sớm nhất
    location.hash = tiep ? '#/thay/cham/' + encodeURIComponent(tiep.ma_bai) : trenLop ? veLaiCham(bXong) : '#/thay/cho-cham';
  } catch (e) { bao(e.message, 8); }
  finally { cho(false); }
}

/* ================= Bài nộp từ web cũ (bài nằm trên Drive, chỉ cần điểm + nhận xét) ================= */
function veChamCu(maBai, dl, b) {
  let nhap = null; try { nhap = JSON.parse(localStorage.getItem(khoaNhap(maBai)) || 'null'); } catch (e) { }
  const laW = dl.loai === 'Writing';
  const tieuChi = laW ? (TIEU_CHI[dl.phan] || TIEU_CHI['Task 2']) : TIEU_CHI.Speaking;
  const d = (nhap && nhap.cu) || { band: dl.diem || '', tc: [] };
  C = { maBai, dl, b, cu: true, nhanXet: nhap && nhap.cu ? nhap.nhanXet : dl.nhan_xet || '' };
  const luuCu = () => { try { localStorage.setItem(khoaNhap(maBai), JSON.stringify({ cu: d, nhanXet: C.nhanXet })); } catch (e) { } daLuu(); };
  const o = (gt, nhan, ghi, to) => h('input', { value: gt || '', inputmode: 'decimal', 'aria-label': nhan, class: 'o-diem' + (to ? ' to' : ''),
    oninput: (e) => { ghi(e.target.value.trim()); e.target.classList.toggle('sai', !!e.target.value.trim() && soBand(e.target.value) == null); luuCu(); } });
  const nx = oSoan(C.nhanXet, (html) => { C.nhanXet = html; luuCu(); }, 'Nhận xét chung');
  const traCu = async () => {
    const band = soBand(d.band);
    if (band == null) return bao('Thầy chưa nhập band ' + dl.loai + ' (số từ 0 đến 9).', 6);
    if (!(await hoi({ tieuDe: 'Trả bài cho ' + (b.ho_ten || 'học viên') + '?', noiDung: 'Band ' + dl.loai + ': ' + band.toFixed(1) + '. Học viên sẽ thấy điểm và nhận xét.', co: 'Trả bài' }))) return;
    const tc = tieuChi.map((t, i) => ({ ten: t, diem: d.tc[i] || '' })).filter((y) => y.diem);
    cho(true, 'Đang trả bài…');
    try {
      const r = await traBai(maBai, { chi_tiet_diem: { band: band.toFixed(1), tieuChi: tc }, diem: band.toFixed(1), nhan_xet: C.nhanXet || '', trang_thai: 'Đã chấm', cham_luc: new Date().toISOString(), da_xem: false });
      if (!r || !r.length) throw new Error('Máy chủ không cho lưu. Thầy kiểm tra đã đăng nhập đúng Gmail của thầy chưa.');
      C.daTra = true;
      try { localStorage.removeItem(khoaNhap(maBai)); } catch (e) { }
      bao('Đã trả bài cho ' + (b.ho_ten || 'học viên') + '.', 4);
      T.ds = await layBaiCham().catch(() => T.ds);
      const tiep = T.ds.filter((x) => x.trang_thai !== 'Đã chấm' && x.ma_bai !== maBai).slice(-1)[0];
      location.hash = tiep ? '#/thay/cham/' + encodeURIComponent(tiep.ma_bai) : '#/thay/cho-cham';
    } catch (e) { bao(e.message, 8); }
    finally { cho(false); }
  };
  T.goc.replaceChildren(h('div', { class: 'thi man-cham' },
    h('header', { class: 'thi-tren' },
      h('a', { href: '#/thay/cho-cham', class: 'thi-lui', 'aria-label': 'Về danh sách chờ chấm (bài chấm dở được lưu)' }, '←'),
      h('div', { style: 'flex:1;min-width:200px;line-height:1.25' },
        h('div', { class: 'so', style: 'font-size:20px;font-weight:800' }, (b.ho_ten || '') + ' · ' + (dl.ma_de || '')),
        h('div', { style: 'font-size:13px;color:#D8CCC2' }, dl.loai + ' · ' + (dl.phan || '') + ' · ' + (dl.ket_qua || '') + ' · nộp ' + luc(new Date(dl.nop_luc)) + (dl.trang_thai === 'Đã chấm' ? ' · đã trả bài, sửa lại được' : ''))),
      h('span', { id: 'cham-luu', style: 'font-size:12px;color:#D8CCC2' }, '')),
    h('div', { class: 'thi-than' },
      h('article', { class: 'thi-doc', id: 'cham-trai' },
        h('h2', { style: 'margin-top:0' }, 'Bài nộp từ web cũ'),
        h('p', null, laW ? 'Bài viết của em nằm trên Google Drive.' : 'File ghi âm của em nằm trên Google Drive.', ' Thầy mở bài ở tab mới, nghe / đọc rồi nhập điểm và nhận xét bên phải.'),
        dl.link_bai ? h('a', { class: 'nut chinh', href: dl.link_bai, target: '_blank', rel: 'noopener', style: 'display:inline-flex;min-height:48px' }, laW ? 'Mở bài viết trên Drive ↗' : 'Mở file ghi âm trên Drive ↗')
          : h('p', { class: 'loi' }, 'Bài này không có link Drive. Thầy kiểm tra lại trong Sheet web cũ.'),
        h('p', { class: 'phu', style: 'font-size:13px' }, 'Nếu Drive báo không tìm thấy file thì bài đã bị xóa hoặc chuyển chỗ trên Drive; thầy vẫn trả điểm được từ đây.')),
      h('aside', { class: 'thi-cau cham-phai', id: 'cham-phai' },
        h('fieldset', { class: 'the-diem' }, h('legend', null, dl.loai),
          h('div', { class: 'luoi-diem' }, tieuChi.map((t, i) => [h('span', null, t), o(d.tc[i], dl.loai + ' · ' + t, (v) => { d.tc[i] = v; })]),
            h('b', null, 'Band ' + dl.loai), o(d.band, 'Band ' + dl.loai, (v) => { d.band = v; }, true))),
        h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('b', null, 'Nhận xét chung'), nx),
        h('button', { class: 'nut chinh', type: 'button', style: 'min-height:48px', onclick: traCu }, dl.trang_thai === 'Đã chấm' ? 'Lưu & trả lại bài' : 'Lưu & trả bài'),
        h('p', { class: 'phu', style: 'margin:0;font-size:13px' }, 'Bài chấm dở tự lưu trên máy này.')))));
}
