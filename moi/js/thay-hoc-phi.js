// Trang thầy · Học phí: danh sách đăng ký, ghi thu tiền, thêm / sửa đăng ký, gói học, tài khoản nhận tiền.
//   #/thay/hoc-phi · /<mã ĐK> · /moi/<mã HS> · /cai-dat
import { h, bao, hoi } from './giao-dien.js';
import { layHocPhi, layGoiHoc, luuGoiHoc, layCaiDat, luuCaiDat, layHocSinhGon, layLopLich, layLoTrinh, luuDangKy, doiTrangThaiDK, xoaDangKy, ghiPhieuThu, huyPhieuThu, layLeads } from './sb.js';
import { tinhTatCa, chiaDiemDanh, trieu, dong, docTien, NGAN_HANG } from './hoc-phi.js';
import { huyChotKhach } from './huy-chot.js';
import { KHOA } from './cau-hinh.js';

const MAU = { 'Nhóm lửa': 'nl', 'Thắp lửa': 'tl', 'Bùng cháy': 'bc' };
const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const ng = (d) => d.split('-').reverse().join('/'), ngGon = (d) => (d.slice(0, 4) === homNay().slice(0, 4) ? ng(d).slice(0, 5) : ng(d));
const tienGon = (n) => Number(n || 0).toLocaleString('vi-VN');
const congThang = (d, n) => { const [y, m, ngay] = d.split('-').map(Number), cuoi = new Date(Date.UTC(y, m - 1 + n + 1, 0)); return new Date(Date.UTC(y, m - 1 + n, Math.min(ngay, cuoi.getUTCDate()))).toISOString().slice(0, 10); };
let D = null, loc = '', q = '';

export async function veHocPhi(noi, muc, phu) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải học phí…'));
  try {
    const [hp, goi, cd, hs, lop, leads] = await Promise.all([layHocPhi(), layGoiHoc(), layCaiDat('chuyen_khoan'), layHocSinhGon(), layLopLich(), layLeads().catch(() => [])]);
    const ten = Object.fromEntries(hs.map((x) => [x.ma_hs, x.ho_ten]));
    D = { noi, hp, goi, cd, hs, lop, leads, ds: tinhTatCa(hp, homNay()).map((d) => ({ ...d, ten: ten[d.ma_hs] || d.ma_hs })) };
  } catch (e) { noi.replaceChildren(h('h1', { class: 'tieu-de-trang' }, 'Học phí'), h('p', { class: 'loi' }, e.message)); return; }
  ve();
  if (muc === 'moi') moDangKy(null, phu); else if (muc === 'cai-dat') moCaiDat(); else if (muc) { const d = D.ds.find((x) => x.ma === muc); if (d) moChiTiet(d); }
}
/** Tải lại sau khi lưu, mở lại đúng chỗ */
const taiLai = (ma) => { history.replaceState(null, '', '#/thay/hoc-phi' + (ma ? '/' + encodeURIComponent(ma) : '')); return veHocPhi(D.noi, ma || ''); };

const LOC = [['', 'Tất cả', (d) => d.trang_thai !== 'Đã hủy'], ['qua', 'Quá hạn', (d) => d.tt[0] === 'qua'], ['dau', 'Chờ đóng đợt đầu', (d) => d.tt[0] === 'dau'],
  ['no', 'Còn nợ', (d) => d.trang_thai !== 'Đã hủy' && d.conNo > 0], ['het', 'Sắp hết buổi', (d) => d.sapHet], ['huy', 'Đã hủy', (d) => d.trang_thai === 'Đã hủy']];

function ve() {
  const con = D.ds.filter((d) => d.trang_thai !== 'Đã hủy'), tong = (k) => con.reduce((s, d) => s + Math.max(0, d[k]), 0);
  const chua = D.hs.filter((x) => x.dang_hoc !== false && !con.some((d) => d.ma_hs === x.ma_hs && d.trang_thai === 'Đang học'));
  const o = (nhan, so, phu, no) => h('div', null, nhan, h('b', { class: no ? 'no' : null }, trieu(so) + ' triệu'), h('small', null, phu));
  D.bang = h('div', { class: 'bang-khung' }); D.loc = h('div', { class: 'loc', role: 'group', 'aria-label': 'Lọc đăng ký' });
  D.canh = h('aside', { class: 'form-hv hp-canh', 'aria-label': 'Chi tiết', hidden: true });
  dat(D.noi, h('div', { class: 'hv-khung' }, h('div', { class: 'hv-chinh' },
    h('div', { class: 'hp-dau' }, h('h1', { class: 'tieu-de-trang' }, 'Học phí'),
      h('button', { class: 'nut', type: 'button', onclick: moCaiDat }, 'Gói học và tài khoản'),
      h('button', { class: 'nut chinh', type: 'button', onclick: () => moDangKy(null) }, '+ Thêm đăng ký')),
    h('div', { class: 'hp-so' }, o('Phải thu', tong('phai_dong'), con.length + ' đăng ký'), o('Đã thu', tong('daDong'), 'trong đó ' + trieu(tong('chuaDay')) + ' triệu chưa dạy'), o('Còn nợ', tong('conNo'), trieu(tong('quaHan')) + ' triệu quá hạn', tong('conNo') > 0)),
    h('input', { type: 'search', class: 'o-tim', placeholder: 'Tìm theo tên, lớp, mã đăng ký…', 'aria-label': 'Tìm đăng ký', value: q, oninput: (e) => { q = e.target.value; veBang(); } }),
    D.loc, D.bang,
    chua.length ? h('details', { class: 'hp-khung', open: !con.length }, h('summary', null, h('b', null, chua.length + ' em đang học chưa có đăng ký khóa'), ' — bấm vào tên để thêm'),
      h('div', { class: 'hp-chua' }, chua.map((x) => h('button', { class: 'nut nho', type: 'button', onclick: () => moDangKy(null, x.ma_hs) }, x.ho_ten + (x.lop ? ' · ' + x.lop : ''))))) : null),
  D.canh));
  veBang();
}

function veBang() {
  const k = q.trim().toLowerCase(), khop = D.ds.filter((d) => !k || [d.ten, d.lop, d.ma, d.ma_hs].some((v) => String(v || '').toLowerCase().includes(k)));
  dat(D.loc, LOC.map(([ma, chu, f]) => { const so = khop.filter(f).length; return so || !ma || loc === ma ? h('button', { type: 'button', 'aria-pressed': String(loc === ma), onclick: () => { loc = ma; veBang(); D.loc.querySelector('[aria-pressed="true"]').focus(); } }, chu + ' ' + so) : null; }));
  const thuTu = { qua: 0, toi: 1, dau: 2, con: 3, du: 4, huy: 5 };
  const ds = khop.filter(LOC.find((l) => l[0] === loc)[2]).sort((a, b) => thuTu[a.tt[0]] - thuTu[b.tt[0]] || ((a.toi || {}).han || '').localeCompare((b.toi || {}).han || '') || a.ten.localeCompare(b.ten, 'vi'));
  dat(D.bang, ds.length ? h('table', { class: 'bang hp-bang' }, h('thead', null, h('tr', null, ['Học viên', 'Khóa', 'Buổi', 'Đã đóng / phải đóng', 'Còn nợ', 'Tình trạng'].map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', null, ds.map((d) => h('tr', { class: D.mo === d.ma ? 'dang-mo' : '', onclick: () => moChiTiet(d) },
      h('td', null, h('button', { type: 'button' }, d.ten), h('small', null, [d.ma, d.lop].filter(Boolean).join(' · '))),
      h('td', null, h('span', { class: 'chip-khoa ' + (MAU[d.khoa] || '') }, d.khoa)),
      h('td', null, h('b', null, d.conBuoi < 0 ? 'quá ' + -d.conBuoi : 'còn ' + d.conBuoi), h('small', null, 'đã học ' + d.hoc + '/' + d.so_buoi)),
      h('td', null, h('b', null, trieu(d.daDong) + ' / ' + trieu(d.phai_dong) + ' triệu'), vach(d)),
      h('td', null, d.conNo > 0 && d.tt[0] !== 'huy' ? [trieu(d.conNo) + ' triệu', d.toi ? h('small', null, 'đợt ' + d.toi.so + ' hạn ' + ngGon(d.toi.han)) : null] : '—'),
      h('td', null, h('span', { class: 'chip ' + d.tt[2] }, d.tt[1]), d.sapHet ? h('span', { class: 'chip do' }, d.conBuoi <= 0 ? 'Hết buổi' : 'Sắp hết buổi') : null, d.trang_thai === 'Đã xong' ? h('span', { class: 'chip ep-sap' }, 'Xong khóa') : null)))))
    : h('p', { class: 'trong' }, D.ds.length ? 'Không có đăng ký nào khớp.' : 'Chưa có đăng ký nào. Thầy bấm tên từng em ở dưới để thêm.'));
}
function vach(d) { const pt = d.phai_dong > 0 ? Math.min(100, Math.round(d.daDong / d.phai_dong * 100)) : 100; const s = h('span'); s.style.width = pt + '%'; return h('div', { class: 'hp-vach', role: 'img', 'aria-label': 'Đã đóng ' + pt + '%' }, s); }

/* ---------- Khung bên phải ---------- */
function moCanh(tieuDe, phu, ...con) {
  D.canh.hidden = false;
  dat(D.canh, h('div', { style: 'display:flex;justify-content:space-between;gap:8px;align-items:flex-start' }, h('div', null, h('h2', { tabindex: '-1' }, tieuDe), phu ? h('p', { class: 'phu' }, phu) : null),
    h('button', { class: 'nut', type: 'button', 'aria-label': 'Đóng', style: 'min-height:40px;width:40px;padding:0;flex:none', onclick: () => { D.canh.hidden = true; D.mo = null; veBang(); } }, '✕')), con);
  if (D.canh.getBoundingClientRect().top > innerHeight * .7 || D.canh.getBoundingClientRect().top < 0) D.canh.scrollIntoView({ block: 'start' });
  D.canh.querySelector('h2').focus({ preventScroll: true });
}
export const o = (id, nhan, el, goi, ca) => { el.id = id; return h('div', { class: 'o' + (ca ? ' ca' : '') }, h('label', { for: id }, nhan), el, goi ? h('span', { class: 'phu', style: 'font-size:12px' }, goi) : null); };
/** Ô tiền: tự thêm dấu chấm khi rời ô */
export const oTien = (v, them = {}) => h('input', { inputmode: 'numeric', autocomplete: 'off', value: v == null || v === '' ? '' : tienGon(v), ...them, onblur: (e) => { const n = docTien(e.target.value); if (n != null && !Number.isNaN(n)) e.target.value = tienGon(n); } });
export const nutLuu = (chu) => h('button', { class: 'nut chinh', type: 'submit', style: 'min-height:48px' }, chu);
/** Chạy việc lưu: khóa nút, hiện lỗi ngay trong khung */
export async function lam(nut, loiE, viec) {
  const chu = nut.textContent; loiE.hidden = true; nut.disabled = true; nut.textContent = 'Đang lưu…';
  try { await viec(); } catch (e) { loiE.textContent = e.message; loiE.hidden = false; loiE.scrollIntoView({ block: 'nearest' }); } finally { nut.disabled = false; nut.textContent = chu; }
}
export const oLoi = () => h('p', { class: 'loi', role: 'alert', hidden: true });

function moChiTiet(d) {
  D.mo = d.ma; veBang();
  const loiE = oLoi(), phieu = D.hp.thu.filter((t) => t.dang_ky === d.ma).sort((a, b) => (a.ngay < b.ngay ? 1 : -1));
  const st = oTien(d.toi ? d.toi.thieu : ''), nt = h('input', { type: 'date', value: homNay(), max: homNay() });
  const ht = h('select', null, ['Chuyển khoản', 'Tiền mặt'].map((x) => h('option', null, x)));
  const nd = h('input', { maxlength: '200', autocomplete: 'off', value: d.toi ? 'Đóng học phí đợt ' + d.toi.so : '' });
  const nut = nutLuu('Xác nhận đã nhận tiền');
  const form = d.conNo > 0 && d.trang_thai !== 'Đã hủy' ? h('form', { onsubmit: (e) => { e.preventDefault(); lam(nut, loiE, async () => {
    const n = docTien(st.value);
    if (!n) throw new Error('Thầy nhập số tiền đã nhận nhé.');
    if (n > d.conNo) throw new Error('Số tiền nhiều hơn số còn nợ (' + dong(d.conNo) + ').');
    if (!nt.value || nt.value > homNay()) throw new Error('Ngày nhận chưa đúng.');
    const ma = await ghiPhieuThu({ dang_ky: d.ma, so_tien: n, ngay: nt.value, hinh_thuc: ht.value, noi_dung: nd.value.trim() });
    bao('Đã ghi nhận ' + dong(n) + ', phiếu thu ' + ma + '.', 4); location.hash = '#/thay/hoc-phi/phieu-thu/' + ma;
  }); } }, h('h3', null, '2. Khi đã nhận được tiền'), h('p', { class: 'phu' }, 'Bấm xác nhận là số tiền này được trừ vào số còn nợ, rồi mở phiếu thu để thầy in hoặc gửi.'), loiE, h('div', { class: 'hp-luoi' }, o('hp-st', 'Số tiền', st), o('hp-nt', 'Ngày nhận', nt), o('hp-ht', 'Hình thức', ht), o('hp-nd', 'Nội dung', nd)), nut) : loiE;
  const doi = async (tt, hoiGi) => { if (await hoi(hoiGi)) { try { await doiTrangThaiDK(d.ma, tt); bao('Đã lưu.', 3); await taiLai(d.ma); } catch (e) { bao(e.message, 6); } } };
  moCanh(d.ten, [d.ma, d.khoa, d.hinh_thuc, d.lop].filter(Boolean).join(' · '),
    h('div', { class: 'hp-khung' },
      h('div', { class: 'hp-dong' }, h('span', null, d.so_buoi + ' buổi × ' + tienGon(d.don_gia) + (d.uu_dai ? ' − ' + tienGon(d.uu_dai) : '')), h('b', null, dong(d.phai_dong))),
      d.cac.map((x) => h('div', { class: 'hp-dong' }, h('span', null, 'Đợt ' + x.so + ' · hạn ' + ng(x.han)), x.thieu === 0 ? h('span', { class: 'chip xong' }, 'đã đóng ' + tienGon(x.so_tien)) : h('b', null, x.thieu < x.so_tien ? 'thiếu ' + dong(x.thieu) : dong(x.thieu)))),
      h('div', { class: 'hp-dong tong' }, h('span', null, 'Còn nợ'), h('span', null, dong(Math.max(0, d.conNo)))),
      d.phu_huynh || d.sdt ? h('div', { class: 'phu', style: 'font-size:13px' }, 'Phụ huynh: ' + [d.phu_huynh, d.sdt].filter(Boolean).join(' · ')) : null,
      h('div', { class: 'phu', style: 'font-size:13px' }, 'Đã học ' + d.hoc + '/' + d.so_buoi + ' buổi: ' + (d.hoc - d.buoi_truoc) + ' buổi theo điểm danh từ ' + ng(d.bat_dau) + (d.buoi_truoc ? ', ' + d.buoi_truoc + ' buổi học trước đó' : '') + '. Vắng có phép không trừ buổi.'),
      d.ghi_chu ? h('p', null, d.ghi_chu) : null),
    d.conNo > 0 && d.trang_thai !== 'Đã hủy' ? [h('h3', null, '1. Báo học phí cho phụ huynh'), h('p', { class: 'phu' }, 'Phiếu có số tiền cần đóng và mã QR. Mở phiếu không ghi nhận tiền.'),
      h('a', { class: 'nut', href: '#/thay/hoc-phi/phieu-bao/' + encodeURIComponent(d.ma) }, 'Xem phiếu báo học phí (PDF)')] : null,
    form,
    phieu.length ? h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('h3', null, 'Các lần đã nhận tiền'), phieu.map((t) => h('div', { class: 'hp-dong' },
      h('span', { class: t.huy ? 'hp-huy' : null, title: t.huy ? 'Đã hủy' + (t.ly_do_huy ? ': ' + t.ly_do_huy : '') : null }, h('a', { href: '#/thay/hoc-phi/phieu-thu/' + t.ma }, t.ma), ' · ' + ng(t.ngay) + ' · ' + dong(t.so_tien)),
      t.huy ? h('span', { class: 'phu' }, 'đã hủy') : h('button', { class: 'nut-chu', type: 'button', onclick: async () => {
        if (!(await hoi({ tieuDe: 'Hủy phiếu ' + t.ma + '?', noiDung: 'Dùng khi thầy ghi nhầm. ' + dong(t.so_tien) + ' sẽ không tính vào số đã đóng nữa, phiếu vẫn còn trong danh sách với dấu đã hủy.', co: 'Hủy phiếu', khong: 'Giữ lại' }))) return;
        try { await huyPhieuThu(t.ma, 'Ghi nhầm'); bao('Đã hủy ' + t.ma + '.', 3); await taiLai(d.ma); } catch (e) { bao(e.message, 6); } } }, 'Hủy phiếu')))) : null,
    d.trang_thai === 'Đang học' && d.daDong === 0 && D.leads.some((l) => l.ma_hs === d.ma_hs && l.buoc === 'Đã chốt') ? h('div', { class: 'hp-huy-chot' }, h('h3', null, 'Khách đổi ý, không học nữa?'),
      h('p', { class: 'phu' }, 'Khách quay về Leads, cột Không chốt.'), h('button', { class: 'nut nho', type: 'button', style: 'color:var(--sai)', onclick: async () => { if (await huyChotKhach(D.leads.find((l) => l.ma_hs === d.ma_hs), [d])) await taiLai(); } }, 'Hủy chốt')) : null,
    h('div', { style: 'border-top:1px solid var(--ke);padding-top:14px;display:flex;gap:8px;flex-wrap:wrap' },
      d.trang_thai === 'Đã hủy' ? h('button', { class: 'nut nho', type: 'button', onclick: () => doi('Đang học', { tieuDe: 'Mở lại đăng ký ' + d.ma + '?', co: 'Mở lại' }) }, 'Mở lại')
        : [h('button', { class: 'nut nho', type: 'button', onclick: () => moDangKy(d) }, 'Sửa đăng ký'),
          d.trang_thai === 'Đang học' ? h('button', { class: 'nut nho', type: 'button', onclick: () => doi('Đã xong', { tieuDe: 'Em đã học xong khóa này?', noiDung: 'Đăng ký vẫn giữ trong danh sách' + (d.conNo > 0 ? ', số còn nợ vẫn được nhắc.' : '.'), co: 'Đã xong khóa' }) }, 'Đã xong khóa') : null,
          h('button', { class: 'nut nho', type: 'button', style: 'color:var(--sai)', onclick: async () => {
            if (phieu.length) return doi('Đã hủy', { tieuDe: 'Hủy đăng ký ' + d.ma + '?', noiDung: 'Đăng ký đã có phiếu thu nên không xóa hẳn. Sau khi hủy, khoản này không tính vào phải thu và còn nợ.', co: 'Hủy đăng ký', khong: 'Giữ lại' });
            if (!(await hoi({ tieuDe: 'Xóa đăng ký ' + d.ma + '?', noiDung: 'Chưa thu tiền lần nào nên xóa được. Tài khoản học viên và bài làm vẫn giữ nguyên.', co: 'Xóa', khong: 'Giữ lại' }))) return;
            try { await xoaDangKy(d.ma); bao('Đã xóa ' + d.ma + '.', 3); await taiLai(); } catch (e) { bao(e.message, 6); } } }, phieu.length ? 'Hủy đăng ký' : 'Xóa đăng ký')]));
}

/* ---------- Thêm / sửa đăng ký ---------- */
/** Phần thân của form đăng ký, dùng chung cho Học phí và trang Chốt. K = { hp, goi, lop, hs, chot }.
 *  chot: chưa có học viên (sắp tạo) → bỏ ô học viên, phụ huynh, buổi đã học. Trả về { than, nguon } ; nguon() = dữ liệu gửi máy chủ, ném lỗi nếu thiếu */
export function khungDangKy(K, d, maHS) {
  const hsDau = d ? d.ma_hs : maHS || '';
  const hs = h('select', { disabled: !!d }, h('option', { value: '' }, '— chọn học viên —'), K.hs.filter((x) => x.dang_hoc !== false || x.ma_hs === hsDau).map((x) => h('option', { value: x.ma_hs, selected: x.ma_hs === hsDau }, x.ho_ten + (x.lop ? ' · ' + x.lop : ''))));
  const goi = h('select', null, h('option', { value: '' }, '— tự nhập —'), KHOA.map((k) => h('optgroup', { label: k }, K.goi.filter((g) => g.khoa === k && g.mo).map((g) => h('option', { value: g.ma }, k + ' · ' + g.hinh_thuc + (g.don_gia ? ' · ' + tienGon(g.don_gia) : ''))))));
  if (d) { const g = K.goi.find((x) => x.khoa === d.khoa && x.hinh_thuc === d.hinh_thuc); if (g && g.mo) goi.value = g.ma; }
  const khoa = h('select', null, KHOA.map((k) => h('option', { selected: d && d.khoa === k }, k)));
  const lop = h('select', null, h('option', { value: '' }, '— chưa xếp —'), K.lop.filter((l) => l.dang_hoc || (d && d.lop === l.ma)).map((l) => h('option', { value: l.ma, selected: d && d.lop === l.ma }, l.ma)), K.chot ? h('option', { value: '__moi' }, '+ Lớp mới…') : null);
  const lopMoi = h('input', { placeholder: 'Tên lớp mới, vd NL03', 'aria-label': 'Tên lớp mới', autocomplete: 'off', hidden: true, style: 'margin-top:6px' });
  const sb = h('input', { type: 'number', min: '1', max: '500', inputmode: 'numeric', value: d ? d.so_buoi : '' }), dg = oTien(d ? d.don_gia : ''), ud = oTien(d && d.uu_dai ? d.uu_dai : '', { placeholder: '0' });
  const bd = h('input', { type: 'date', value: d ? d.bat_dau : homNay() }), bt = h('input', { type: 'number', min: '0', max: '500', inputmode: 'numeric', value: d ? d.buoi_truoc : 0 });
  const ma = h('input', { placeholder: 'để trống: máy tự đặt', autocomplete: 'off' }), ph = h('input', { value: d ? d.phu_huynh : '', autocomplete: 'off' }), sdt = h('input', { type: 'tel', value: d ? d.sdt : '', autocomplete: 'off' });
  const gc = h('input', { value: d ? d.ghi_chu : '', autocomplete: 'off', maxlength: '1000' });
  const goiSB = h('span', { class: 'phu', style: 'font-size:12px' }), goiBD = h('span', { class: 'phu', style: 'font-size:12px' }), hopDot = h('div', { style: 'display:flex;flex-direction:column;gap:8px' }), tongE = h('div', { class: 'hp-khung' });
  let dot = d ? d.cac.map((x) => ({ so_tien: x.so_tien, han: x.han })) : [{ so_tien: null, han: homNay() }], tuTay = !!d, hinhThuc = d ? d.hinh_thuc : '';
  const phaiDong = () => { const g = docTien(dg.value); return Number(sb.value) > 0 && g != null && !Number.isNaN(g) ? Number(sb.value) * g - (docTien(ud.value) || 0) : null; };
  const chia = () => { const p = phaiDong(); if (p == null || p <= 0) return; const n = dot.length, moi = Math.round(p / n / 50000) * 50000; dot.forEach((x, i) => { x.so_tien = i < n - 1 ? moi : p - moi * (n - 1); }); };
  const veTong = () => { const p = phaiDong(), t = dot.reduce((s, x) => s + (x.so_tien || 0), 0);
    dat(tongE, h('div', { class: 'hp-dong' }, h('b', null, 'Học phí phải đóng'), h('b', null, p == null ? '—' : dong(p))), p != null && t !== p ? h('div', { class: 'hp-dong canh-bao' }, h('span', null, 'Các đợt cộng lại ' + dong(t) + ', ' + (t < p ? 'còn thiếu ' : 'thừa ') + dong(Math.abs(p - t))), h('button', { class: 'nut-chu', type: 'button', onclick: () => { chia(); veDot(); } }, 'Chia đều lại')) : null); };
  const veDot = () => { dat(hopDot, dot.map((x, i) => { const t = oTien(x.so_tien, { 'aria-label': 'Số tiền đợt ' + (i + 1), oninput: (e) => { x.so_tien = docTien(e.target.value); tuTay = true; veTong(); } });
    return h('div', { class: 'hp-dot' }, h('span', null, 'Đợt ' + (i + 1)), t, h('input', { type: 'date', value: x.han, 'aria-label': 'Hạn đợt ' + (i + 1), onchange: (e) => { x.han = e.target.value; } }),
      dot.length > 1 ? h('button', { class: 'nut-x', type: 'button', 'aria-label': 'Bỏ đợt ' + (i + 1), onclick: () => { dot.splice(i, 1); chia(); veDot(); } }, '✕') : h('span')); }),
    dot.length < 6 ? h('button', { class: 'nut nho', type: 'button', style: 'align-self:flex-start', onclick: () => { dot.push({ so_tien: null, han: congThang(dot.at(-1).han || homNay(), 2) }); chia(); veDot(); } }, '+ Thêm đợt') : null); veTong(); };
  const doiSo = () => { if (!tuTay) { chia(); veDot(); } else veTong(); };
  [sb, dg, ud].forEach((e) => e.addEventListener('input', doiSo));
  // số buổi đã điểm danh kể từ ngày bắt đầu → thầy thấy ngay để khỏi nhập trùng
  const xemBuoi = () => { if (K.chot) return dat(goiBD, 'Điểm danh từ ngày này được tính vào khóa.'); if (!hs.value || !bd.value) return dat(goiBD, 'Điểm danh từ ngày này được tính vào khóa.');
    const gia = { ma: d ? d.ma : 'ĐK999999', ma_hs: hs.value, lop: lop.value || null, bat_dau: bd.value, trang_thai: 'Đang học' };
    const n = chiaDiemDanh([...K.hp.dk.filter((x) => x.ma !== gia.ma), gia], K.hp.dd)[gia.ma]; dat(goiBD, 'Web đã điểm danh ' + n + ' buổi tính vào khóa này.'); };
  const xemRoadmap = async () => { const k = khoa.value; dat(goiSB); if (/1-1/.test(hinhThuc)) { dat(goiSB, 'Lớp 1-1: thầy tự nhập số buổi.'); return; }
    const n = (await layLoTrinh(k).catch(() => [])).length; if (khoa.value !== k || /1-1/.test(hinhThuc)) return; if (n) { dat(goiSB, 'Roadmap đang có ' + n + ' buổi.'); if (!sb.value) { sb.value = n; doiSo(); } } };
  goi.onchange = () => { const g = K.goi.find((x) => x.ma === goi.value); if (!g) { hinhThuc = ''; return; } khoa.value = g.khoa; hinhThuc = g.hinh_thuc; if (g.don_gia) dg.value = tienGon(g.don_gia); sb.value = ''; doiSo(); xemRoadmap(); };
  khoa.onchange = () => { goi.value = ''; hinhThuc = ''; sb.value = ''; xemRoadmap(); };
  const chonLop = () => { lopMoi.hidden = lop.value !== '__moi'; if (!lopMoi.hidden) lopMoi.focus(); const l = K.lop.find((x) => x.ma === lop.value); if (l && !d) { if (l.bat_dau && (K.chot ? l.bat_dau > homNay() : l.bat_dau < homNay())) bd.value = l.bat_dau; if (l.khoa && l.khoa !== khoa.value) { khoa.value = l.khoa; khoa.onchange(); } } xemBuoi(); };
  const chonHS = () => { const x = K.hs.find((y) => y.ma_hs === hs.value); if (x && x.lop && [...lop.options].some((p) => p.value === x.lop)) lop.value = x.lop; chonLop(); };
  hs.onchange = chonHS; lop.onchange = chonLop; bd.onchange = xemBuoi;
  const nguon = () => {
    const p = phaiDong(), m = ma.value.trim().toUpperCase().replace(/^DK/, 'ĐK');
    if (!K.chot && !hs.value) throw new Error('Thầy chọn học viên nhé.');
    if (p == null) throw new Error('Thầy nhập số buổi và đơn giá nhé.');
    if (Number.isNaN(docTien(ud.value))) throw new Error('Ưu đãi phải là số tiền.');
    if (p < 0) throw new Error('Ưu đãi không được lớn hơn học phí.');
    if (!d && m && !/^ĐK\d{3,6}$/.test(m)) throw new Error('Mã đăng ký có dạng ĐK012.');
    if (!bd.value) throw new Error('Thầy chọn ngày bắt đầu nhé.');
    const cac = p === 0 ? [] : dot;
    if (cac.some((x) => !x.so_tien || !x.han)) throw new Error('Mỗi đợt cần đủ số tiền và hạn đóng.');
    if (cac.reduce((s, x) => s + x.so_tien, 0) !== p) throw new Error('Các đợt cộng lại phải bằng ' + dong(p) + '.');
    if (lop.value === '__moi' && !/^[A-Za-z0-9_-]{1,20}$/.test(lopMoi.value.trim())) throw new Error('Tên lớp mới chỉ gồm chữ không dấu, số, - hoặc _.');
    return { ma: d ? d.ma : m, moi: !d, ma_hs: hs.value, lop: lop.value === '__moi' ? lopMoi.value.trim().toUpperCase() : lop.value, lopMoi: lop.value === '__moi', khoa: khoa.value, hinh_thuc: hinhThuc, so_buoi: Number(sb.value), don_gia: docTien(dg.value), uu_dai: docTien(ud.value) || 0,
      bat_dau: bd.value, buoi_truoc: Number(bt.value) || 0, phu_huynh: ph.value.trim(), sdt: sdt.value.trim(), ghi_chu: gc.value.trim(), trang_thai: d ? d.trang_thai : 'Đang học', dot: cac };
  };
  veDot(); if (d) { xemBuoi(); xemRoadmap(); } else { if (!K.chot) chonHS(); if (!sb.value) xemRoadmap(); }
  return { than: [h('div', { class: 'hp-luoi' },
    K.chot ? null : o('dk-hs', 'Học viên', hs, null, true), o('dk-goi', 'Gói học', goi, null, true), o('dk-khoa', 'Khóa', khoa), (() => { const e = o('dk-lop', 'Lớp', lop); e.append(lopMoi); return e; })(),
    (() => { const e = o('dk-sb', 'Số buổi', sb); e.append(goiSB); return e; })(), o('dk-dg', 'Đơn giá một buổi', dg), o('dk-ud', 'Ưu đãi (số tiền giảm)', ud), d ? h('span') : o('dk-ma', 'Mã đăng ký', ma)),
    tongE, h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('h3', null, 'Các đợt đóng'), hopDot),
    h('div', { class: 'hp-luoi' }, (() => { const e = o('dk-bd', 'Ngày bắt đầu khóa', bd); e.append(goiBD); return e; })(), K.chot ? null : o('dk-bt', 'Buổi học trước đó', bt, 'Đã học mà web không có điểm danh.'),
      K.chot ? null : o('dk-ph', 'Phụ huynh', ph), K.chot ? null : o('dk-sdt', 'Số điện thoại', sdt), o('dk-gc', 'Ghi chú', gc, null, true))], nguon, datLop: (ma) => { lop.value = ma; chonLop(); }, datKhoa: (k) => { khoa.value = k; khoa.onchange(); },
    // đặt sẵn các đợt (chỉ hạn; số tiền để máy chia đều) — dùng khi chốt từ Leads, lấy hạn đã báo khách trong phiếu test
    datDot: (hans) => { const ds = hans.filter(Boolean); if (!ds.length) return; dot = ds.map((han) => ({ so_tien: null, han })); tuTay = false; chia(); veDot(); },
    /** Điền theo chặng đã tư vấn ở Leads: gói, số buổi, đơn giá đã báo khách */
    datChang: (c) => { const g = K.goi.find((x) => x.mo && x.khoa === c.khoa && x.hinh_thuc === c.hinh_thuc); khoa.value = c.khoa; if (g) { goi.value = g.ma; goi.onchange(); } else khoa.onchange(); if (c.don_gia) dg.value = tienGon(c.don_gia); if (c.buoi) sb.value = c.buoi; doiSo(); } };
}
function moDangKy(d, maHS) {
  D.mo = d ? d.ma : null; veBang();
  const loiE = oLoi(), nut = nutLuu(d ? 'Lưu thay đổi' : 'Lưu đăng ký'), k = khungDangKy(D, d, maHS);
  moCanh(d ? 'Sửa ' + d.ma : 'Thêm đăng ký', d ? d.ten : null, h('form', { onsubmit: (e) => { e.preventDefault(); lam(nut, loiE, async () => {
    const ra = await luuDangKy(k.nguon());
    bao('Đã lưu ' + ra + '.', 3); await taiLai(ra);
  }); } }, loiE, k.than, nut));
}

/* ---------- Gói học + tài khoản nhận tiền ---------- */
function moCaiDat() {
  D.mo = null; veBang();
  const c = D.cd || {}, loi1 = oLoi(), loi2 = oLoi(), nut1 = nutLuu('Lưu đơn giá'), nut2 = nutLuu('Lưu tài khoản');
  const gia = D.goi.map((g) => [g, oTien(g.don_gia || '', { id: 'goi-' + g.ma, placeholder: 'vd 200.000' })]);
  const nh = h('select', null, h('option', { value: '' }, '— chọn ngân hàng —'), Object.entries(NGAN_HANG).sort((a, b) => a[1].localeCompare(b[1])).map(([b, t]) => h('option', { value: b, selected: c.bin === b }, t)));
  const stk = h('input', { value: c.stk || '', inputmode: 'numeric', autocomplete: 'off' }), chu = h('input', { value: c.chu_tk || '', autocomplete: 'off' }), nguoi = h('input', { value: c.nguoi_thu || '', autocomplete: 'off' }), lh = h('input', { value: c.lien_he || '', autocomplete: 'off', placeholder: 'Số điện thoại · địa chỉ' });
  moCanh('Gói học và tài khoản', null,
    h('form', { onsubmit: (e) => { e.preventDefault(); lam(nut1, loi1, async () => {
      const moi = gia.map(([g, el]) => { const n = docTien(el.value); if (Number.isNaN(n)) throw new Error('Đơn giá ' + g.khoa + ' · ' + g.hinh_thuc + ' chưa đúng.'); return { ...g, don_gia: n || 0 }; });
      await luuGoiHoc(moi); D.goi = moi; bao('Đã lưu đơn giá. Đăng ký cũ giữ nguyên giá cũ.', 4); }); } },
      h('h3', null, 'Đơn giá một buổi'), loi1, h('div', { class: 'hp-goi' }, gia.flatMap(([g, el]) => [h('label', { for: el.id }, g.khoa + ' · ' + g.hinh_thuc, h('span', { class: 'phu' }, g.phut ? ' · ' + g.phut + ' phút' : '')), el])), nut1),
    h('form', { style: 'border-top:1px solid var(--ke);padding-top:14px', onsubmit: (e) => { e.preventDefault(); lam(nut2, loi2, async () => {
      const s = stk.value.replace(/[\s.\-]/g, '');
      if (!nh.value || !/^[A-Za-z0-9]{4,19}$/.test(s) || !chu.value.trim()) throw new Error('Thầy điền đủ ngân hàng, số tài khoản và chủ tài khoản nhé.');
      const v = { bin: nh.value, stk: s, chu_tk: chu.value.trim().toUpperCase(), nguoi_thu: nguoi.value.trim(), lien_he: lh.value.trim() };
      await luuCaiDat('chuyen_khoan', v); D.cd = v; bao('Đã lưu. Thầy mở thử một phiếu báo, quét mã QR bằng app ngân hàng để kiểm tra tên người nhận.', 8); }); } },
      h('h3', null, 'Tài khoản nhận học phí (in lên phiếu)'), loi2, h('div', { class: 'hp-luoi' }, o('cd-nh', 'Ngân hàng', nh), o('cd-stk', 'Số tài khoản', stk), o('cd-chu', 'Chủ tài khoản', chu, null, true), o('cd-nguoi', 'Tên người thu tiền', nguoi, 'In dưới chỗ ký ở phiếu thu.', true), o('cd-lh', 'Dòng liên hệ cuối phiếu', lh, null, true)), nut2));
}
