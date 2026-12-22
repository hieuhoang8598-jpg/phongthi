// Trang thầy · Học viên: danh sách, tìm / lọc, thêm học viên (tạo tài khoản theo email Google), sửa, cho nghỉ.
import { h, bao, hoi, luc } from './giao-dien.js';
import { layHocVienThay, themHocVien, suaHocVien, themLop, suaHoSo, luuDanhGia, layDiemDanhTatCa, layTrenLopCua, layDanhGia, layKhoaHoc, layHocPhi } from './sb.js';
import { tomTatChuyenCan } from './chuyen-can.js';
import { oDiem, docODiem, docSo, hopLeBand } from './thay-ho-so.js';
import { oAnh } from './avatar.js';
import { KHOA } from './cau-hinh.js';
import { tinhTatCa, trieu } from './hoc-phi.js';
import { trangThaiHV, TRANG_THAI, nhanTrangThai } from './trang-thai-hv.js';

const MAU = { 'Nhóm lửa': 'nl', 'Thắp lửa': 'tl', 'Bùng cháy': 'bc' };
const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
let D = null; // { hs, lop, demDe, tim, khoa, tt, nghi, mo }

export async function veHocVien(noi) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải học viên…'));
  try { const [d, dd, tl, dg, dsKhoa, hp] = await Promise.all([layHocVienThay(), layDiemDanhTatCa(), layTrenLopCua().catch(() => null), layDanhGia().catch(() => null), layKhoaHoc().catch(() => []), layHocPhi().catch((e) => (e.chuaSQL ? undefined : null))]);
    const homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    if (dg) d.hs.forEach((x) => { x.tt = trangThaiHV(x, dg.filter((g) => g.maHS === x.ma_hs), dsKhoa, homNay); });
    D = { ...d, dd, tl, hp: hp && tinhTatCa(hp, homNay).filter((x) => x.trang_thai !== 'Đã hủy'), tim: '', khoa: '', tt: '', nghi: false, mo: D && D.mo }; }
  catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  ve(noi);
}

function ve(noi) {
  const dang = D.hs.filter((x) => x.dang_hoc);
  const chuaEmail = dang.filter((x) => !x.email);
  const tim = h('input', { type: 'search', class: 'o-tim', placeholder: 'Tìm theo tên, mã, email…', 'aria-label': 'Tìm học viên', value: D.tim,
    oninput: (e) => { D.tim = e.target.value; veBang(); } });
  const bang = h('div', { class: 'bang-khung' });
  const locTT = h('div', { class: 'loc', role: 'group', 'aria-label': 'Lọc trạng thái' });
  // số em theo trạng thái, đếm trong danh sách đang lọc theo khóa / ô tìm; trạng thái không có em nào thì ẩn
  const veLocTT = (ds) => {
    const nut = (ma, chu, so) => h('button', { type: 'button', 'aria-pressed': String(D.tt === ma), onclick: () => { D.tt = ma; veBang(); const n = locTT.querySelector('[aria-pressed="true"]'); if (n) n.focus(); } }, chu + ' ' + so);
    dat(locTT, nut('', 'Mọi trạng thái', ds.length), TRANG_THAI.map(([ma, nhan]) => { const so = ds.filter((x) => x.tt && x.tt.ma === ma).length; return so || D.tt === ma ? nut(ma, nhan, so) : null; }));
  };
  const veBang = () => {
    const q = D.tim.trim().toLowerCase();
    const truoc = D.hs.filter((x) => (D.nghi || x.dang_hoc) && (!D.khoa || (x.khoa || []).includes(D.khoa))
      && (!q || [x.ma_hs, x.ho_ten, x.email, x.lop].some((v) => String(v || '').toLowerCase().includes(q))));
    veLocTT(truoc);
    const ds = truoc.filter((x) => !D.tt || (x.tt && x.tt.ma === D.tt));
    dat(bang, ds.length ? h('table', { class: 'bang bang-hv' },
      h('thead', null, h('tr', null, ['Học viên', 'Trạng thái', 'Khóa', 'Bài nộp', 'In-class writing', 'Chuyên cần', D.hp === undefined ? null : 'Học phí (triệu)', 'Vào web', ''].filter((t) => t != null).map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', null, ds.map((x) => h('tr', { class: (x.dang_hoc ? '' : 'nghi') + (!x.email && x.dang_hoc ? ' thieu' : '') },
        h('td', null, oHocVien(x)),
        h('td', null, oTrangThai(x)),
        h('td', null, h('div', { class: 'o-khoa' }, (x.khoa || []).length ? KHOA.filter((k) => x.khoa.includes(k)).map((k) => h('span', { class: 'chip-khoa ' + (MAU[k] || '') }, k)) : h('span', { class: 'phu' }, 'tất cả')), h('small', { class: 'o-lop' }, x.lop || 'chưa xếp lớp')),
        h('td', null, x.soBai ? oHai(x.soBai, 'bài') : TRONG()),
        h('td', null, oTrenLop(x)),
        h('td', null, oChuyenCan(x)),
        D.hp === undefined ? null : h('td', null, oHocPhi(x)),
        h('td', { class: 'phu' }, x.vaoLuc ? luc(new Date(x.vaoLuc)) : '—'),
        h('td', { style: 'text-align:right' }, h('button', { class: 'nut nho', type: 'button', onclick: () => moForm(noi, x) }, 'Sửa')))))) : h('p', { class: 'trong' }, 'Không có học viên nào khớp.'));
  };
  const nutKhoa = (k, chu) => h('button', { type: 'button', 'aria-pressed': String(D.khoa === k), onclick: () => { D.khoa = k; ve(noi); } }, chu);
  const form = h('aside', { class: 'form-hv', id: 'form-hv', hidden: !D.mo });
  dat(noi,
    h('div', { class: 'hv-khung' },
      h('div', { class: 'hv-chinh' },
        h('div', { style: 'display:flex;align-items:baseline;gap:12px;flex-wrap:wrap' },
          h('h1', { class: 'tieu-de-trang', style: 'flex:1;margin:0' }, 'My students ', h('span', { class: 'phu', style: 'font-size:20px' }, '(' + dang.length + ' đang học)')),
          h('a', { class: 'nut', href: '#/thay/danh-gia' }, 'Nhập điểm cả lớp'),
          h('button', { class: 'nut', type: 'button', onclick: () => moNhapEmail(noi) }, 'Nhập email hàng loạt'),
          h('button', { class: 'nut chinh', type: 'button', onclick: () => moForm(noi, null) }, '+ Thêm học viên')),
        h('div', { class: 'hv-loc' }, tim,
          h('div', { class: 'loc', role: 'group', 'aria-label': 'Lọc khóa' }, nutKhoa('', 'Tất cả'), KHOA.map((k) => nutKhoa(k, k))),
          h('label', { class: 'o-chon' }, h('input', { type: 'checkbox', checked: D.nghi, onchange: (e) => { D.nghi = e.target.checked; veBang(); } }), 'Hiện cả em đã nghỉ')),
        locTT,
        chuaEmail.length ? h('div', { class: 'nhac-email' }, h('b', null, chuaEmail.length + ' em chưa có email'), ' — chưa đăng nhập được web mới. Bấm Sửa để thêm.') : null,
        bang),
      form));
  veBang();
  if (D.mo) moForm(noi, D.mo === 'moi' ? null : D.hs.find((x) => x.ma_hs === D.mo) || null);
}

/** Khuôn chung của các ô số liệu: dòng chính đậm ở trên, dòng phụ nhỏ ở dưới. Không có dữ liệu: dấu — */
const oHai = (chinh, phu, them) => h('span', { class: 'o-hai' }, h('b', null, String(chinh)), h('small', null, phu), them);
const TRONG = () => h('span', { class: 'phu' }, '—');

/** Ô học viên: ảnh, tên (mở hồ sơ), dòng dưới là mã · email đăng nhập */
function oHocVien(x) {
  return h('div', { class: 'o-hv' }, h('span', { class: 'anh-dong' }, oAnh(x.ho_ten, x.anh)),
    h('div', null,
      h('div', { class: 'o-hv-ten' }, h('a', { href: '#/thay/hoc-vien/' + encodeURIComponent(x.ma_hs), title: 'Hồ sơ & hành trình' }, x.ho_ten), x.dang_hoc ? null : h('span', { class: 'chip ep-sap' }, 'đã nghỉ')),
      h('small', { title: x.email || null }, x.ma_hs + ' · ', x.email || h('span', { class: 'canh-bao' }, '⚠ chưa có email'))));
}

/** Ô trạng thái: nhãn + điểm đầu vào → mục tiêu. Rê chuột vào nhãn: điểm thi thật (đã đạt / chưa đạt) hoặc lý do. */
function oTrangThai(x) {
  if (!x.tt) return h('span', { class: 'phu', title: 'Chưa tải được điểm đánh giá, thầy tải lại trang nhé' }, '?');
  return h('div', { class: 'o-tt' }, nhanTrangThai(x.tt), x.tt.phu ? h('small', null, x.tt.phu) : null);
}

/** Ô In-class writing: band bài gần nhất + số bài, nhắc bài chờ chấm. Bấm vào mở hồ sơ em. */
function oTrenLop(x) {
  if (!D.tl) return h('span', { class: 'phu', title: 'Chưa tải được, thầy tải lại trang nhé' }, '?');
  const ds = D.tl.filter((b) => b.maHS === x.ma_hs);
  if (!ds.length) return TRONG();
  const gan = ds.find((b) => b.daCham && b.diem), cho = ds.filter((b) => !b.daCham).length;
  return h('a', { href: '#/thay/hoc-vien/' + encodeURIComponent(x.ma_hs), class: 'o-cc', title: ds.length + ' bài viết trên lớp' + (gan ? ', band gần nhất ' + gan.diem + ' (buổi ' + gan.so + ')' : '') + (cho ? ', ' + cho + ' bài chờ chấm' : '') },
    oHai(gan ? gan.diem : '—', ds.length + ' bài', cho ? h('span', { class: 'chip do' }, 'chờ chấm ' + cho) : null));
}

/** Ô học phí: đã đóng / phải đóng (triệu) của các khóa đang học, dòng dưới là tình trạng. Bấm vào mở trang Học phí. */
function oHocPhi(x) {
  if (!D.hp) return h('span', { class: 'phu', title: 'Chưa tải được, thầy tải lại trang nhé' }, '?');
  const cua = D.hp.filter((d) => d.ma_hs === x.ma_hs), dang = cua.filter((d) => d.trang_thai === 'Đang học'), ds = dang.length ? dang : cua.slice(-1);
  if (!ds.length) return h('a', { href: '#/thay/hoc-phi/moi/' + encodeURIComponent(x.ma_hs), class: 'phu o-hp', title: 'Bấm để thêm đăng ký khóa cho em' }, '+ thêm');
  const gap = ds.find((d) => d.quaHan > 0) || ds.find((d) => d.conNo > 0) || ds[0], tong = (k) => ds.reduce((s, d) => s + d[k], 0);
  return h('a', { href: '#/thay/hoc-phi/' + encodeURIComponent(gap.ma), class: 'o-hp' }, h('span', { class: 'o-hai' }, h('b', null, trieu(tong('daDong')) + ' / ' + trieu(tong('phai_dong'))),
    h('small', { class: gap.quaHan > 0 ? 'canh-bao' : null }, gap.tt[1])));
}

/** Ô chuyên cần: có mặt / số buổi đã điểm danh ở lớp hiện tại */
function oChuyenCan(x) {
  const t = tomTatChuyenCan(D.dd.filter((d) => d.ma_hs === x.ma_hs && d.lop === x.lop));
  if (!t) return TRONG();
  return h('a', { href: '#/thay/hoc-vien/' + encodeURIComponent(x.ma_hs), class: 'o-cc' + (t.canh ? ' canh' : t.pt >= 90 ? ' tot' : ''),
    title: t.co + '/' + t.tong + ' buổi có mặt (' + t.pt + '%)' + (t.vang ? ', ' + t.vang + ' buổi vắng không phép' : '') },
    oHai(t.co + '/' + t.tong, t.pt + '%', t.canh ? h('span', { class: 'chip sai' }, 'vắng ' + t.vang) : null));
}

function moForm(noi, hs) {
  D.mo = hs ? hs.ma_hs : 'moi';
  const form = document.getElementById('form-hv');
  if (!form) return;
  form.hidden = false;
  const loiE = h('p', { class: 'loi', role: 'alert', hidden: true });
  const ten = h('input', { id: 'hv-ten', value: hs ? hs.ho_ten : '', required: true, autocomplete: 'off' });
  const email = h('input', { id: 'hv-email', type: 'email', value: hs ? hs.email || '' : '', autocomplete: 'off', spellcheck: 'false', placeholder: 'vd: ten.hocvien@gmail.com' });
  const chonLop = h('select', { id: 'hv-lop' }, h('option', { value: '' }, '— chưa xếp lớp —'),
    D.lop.filter((l) => l.dang_hoc || (hs && hs.lop === l.ma)).map((l) => h('option', { value: l.ma, selected: hs && hs.lop === l.ma }, l.ma + (l.khoa ? ' · ' + l.khoa : ''))),
    h('option', { value: '__moi' }, '+ Lớp mới…'));
  const khoa = new Set(hs ? hs.khoa || [] : []);
  const oLopMoi = h('input', { placeholder: 'vd: BC04', 'aria-label': 'Tên lớp mới', style: 'flex:1;min-height:40px' });
  const hangLopMoi = h('div', { hidden: true, style: 'display:flex;gap:6px;align-items:center' }, oLopMoi,
    h('button', { class: 'nut chinh nho', type: 'button', onclick: async () => {
      const ma = oLopMoi.value.trim().toUpperCase(); if (!ma) return oLopMoi.focus();
      try {
        const k = [...khoa][0] || null;
        await themLop(ma, k);
        D.lop.push({ ma, khoa: k, dang_hoc: true });
        chonLop.insertBefore(h('option', { value: ma }, ma + (k ? ' · ' + k : '')), chonLop.lastChild);
        chonLop.value = ma; hangLopMoi.hidden = true;
        bao('Đã thêm lớp ' + ma + '.', 3);
      } catch (e) { bao(e.message, 6); }
    } }, 'Thêm lớp'),
    h('button', { class: 'nut nho', type: 'button', onclick: () => { hangLopMoi.hidden = true; chonLop.value = hs ? hs.lop || '' : ''; } }, 'Thôi'));
  chonLop.addEventListener('change', () => {
    if (chonLop.value === '__moi') { hangLopMoi.hidden = false; oLopMoi.focus(); return; }
    hangLopMoi.hidden = true;
    const l = D.lop.find((x) => x.ma === chonLop.value); if (l && l.khoa && !hs) { khoa.clear(); khoa.add(l.khoa); veKhoa(); }
  });
  const hopKhoa = h('div', { class: 'chon-khoa' });
  const veKhoa = () => dat(hopKhoa, KHOA.map((k) => h('label', { class: khoa.has(k) ? 'chon' : '' },
    h('input', { type: 'checkbox', checked: khoa.has(k), onchange: (e) => { if (e.target.checked) khoa.add(k); else khoa.delete(k); veKhoa(); } }), k)));
  veKhoa();
  const mucTieu = h('input', { id: 'hv-mt', inputmode: 'decimal', placeholder: 'vd 6.5', value: hs && hs.muc_tieu != null ? Number(hs.muc_tieu).toFixed(1) : '' });
  const ngayThi = h('input', { id: 'hv-nt', type: 'date', value: hs ? hs.ngay_thi || '' : '' });
  // điểm đầu vào: chỉ khi thêm em mới (sửa / thêm lần sau ở trang Hồ sơ)
  const hopDV = h('div');
  const ngayDV = h('input', { id: 'hv-ndv', type: 'date', value: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10) });
  const chiNhom = () => khoa.size === 1 && khoa.has('Nhóm lửa');
  let nenDV = null;
  const veDV = () => { if (chiNhom() !== nenDV) { nenDV = chiNhom(); hopDV.replaceChildren(oDiem(nenDV, {}, 'dv')); } };
  if (!hs) { veDV(); hopKhoa.addEventListener('change', veDV); }
  const nutLuu = h('button', { class: 'nut chinh', type: 'submit', style: 'min-height:48px' }, hs ? 'Lưu thay đổi' : 'Lưu học viên');
  const luu = async (e) => {
    e.preventDefault(); loiE.hidden = true;
    const d = { ho_ten: ten.value, email: email.value.trim().toLowerCase(), lop: chonLop.value === '__moi' ? '' : chonLop.value, khoa: [...khoa] };
    if (!d.ho_ten.trim()) { loiE.textContent = 'Thầy nhập họ tên nhé.'; loiE.hidden = false; return; }
    const mt = docSo(mucTieu.value);
    if (Number.isNaN(mt) || (mt != null && (!hopLeBand(mt) || mt < 1))) { loiE.textContent = 'Mục tiêu là band từ 1 đến 9, bước 0.5.'; loiE.hidden = false; return; }
    let dv = null;
    if (!hs && [...hopDV.querySelectorAll('input')].some((i) => i.value.trim())) {
      try { dv = docODiem(hopDV, nenDV, 'dv'); } catch (er) { loiE.textContent = 'Điểm đầu vào: ' + er.message; loiE.hidden = false; return; }
    }
    if (!hs && !d.email && !(await hoi({ tieuDe: 'Chưa có email?', noiDung: 'Em này chưa đăng nhập được cho tới khi thầy thêm email. Vẫn lưu?', co: 'Vẫn lưu' }))) return;
    nutLuu.disabled = true; nutLuu.textContent = 'Đang lưu…';
    try {
      if (hs) {
        const thay = {};
        if (d.ho_ten.trim() !== hs.ho_ten) thay.ho_ten = d.ho_ten;
        if (d.email !== (hs.email || '')) thay.email = d.email;
        if ((d.lop || null) !== (hs.lop || null)) thay.lop = d.lop;
        if (String([...d.khoa].sort()) !== String([...(hs.khoa || [])].sort())) thay.khoa = d.khoa;
        if (Object.keys(thay).length) await suaHocVien(hs.ma_hs, thay);
        const cu = hs.muc_tieu != null ? Number(hs.muc_tieu) : null;
        if (mt !== cu || (ngayThi.value || null) !== (hs.ngay_thi || null)) await suaHoSo(hs.ma_hs, { muc_tieu: mt, ngay_thi: ngayThi.value || null });
        bao('Đã lưu ' + hs.ma_hs + '.', 3);
      } else {
        const r = await themHocVien(d);
        const them = [];
        if (mt != null || ngayThi.value) await suaHoSo(r.ma_hs, { muc_tieu: mt, ngay_thi: ngayThi.value || null }).catch((e) => them.push('mục tiêu: ' + e.message));
        if (dv) {
          const khoaDV = [...khoa].sort((a, b) => KHOA.indexOf(a) - KHOA.indexOf(b))[0] || 'Thắp lửa';
          const trong = { l: null, r: null, w: null, s: null, nguPhap: null, nguAm: null, tuVung: null };
          await luuDanhGia({ ...trong, ...dv, maHS: r.ma_hs, khoa: khoaDV, lan: 'Đầu vào', ngay: ngayDV.value || undefined, nhanXet: '' }).catch((e) => them.push('điểm đầu vào: ' + e.message));
        }
        bao('Đã thêm ' + r.ma_hs + (d.email ? '. Em đăng nhập bằng Google với ' + d.email + ' là vào được.' : '.') + (them.length ? ' Chưa lưu được ' + them.join('; ') : ''), 8);
      }
      D.mo = null;
      await veHocVien(noi);
    } catch (er) { loiE.textContent = er.message; loiE.hidden = false; nutLuu.disabled = false; nutLuu.textContent = hs ? 'Lưu thay đổi' : 'Lưu học viên'; }
  };
  const nghi = hs ? h('button', { class: 'nut', type: 'button', style: 'color:' + (hs.dang_hoc ? 'var(--sai)' : 'var(--ok)'), onclick: async () => {
    const ok = await hoi(hs.dang_hoc
      ? { tieuDe: 'Cho ' + hs.ho_ten + ' nghỉ học?', noiDung: 'Em sẽ không đăng nhập được nữa. Bài đã nộp, điểm, củi vẫn giữ; thầy cho học lại bất cứ lúc nào.', co: 'Cho nghỉ' }
      : { tieuDe: 'Cho ' + hs.ho_ten + ' học lại?', noiDung: 'Em đăng nhập lại được bằng email cũ.', co: 'Cho học lại' });
    if (!ok) return;
    try { await suaHocVien(hs.ma_hs, { dang_hoc: !hs.dang_hoc }); D.mo = null; bao('Đã lưu.', 3); await veHocVien(noi); } catch (e) { bao(e.message, 6); }
  } }, hs.dang_hoc ? 'Cho nghỉ học' : 'Cho học lại') : null;
  dat(form, h('form', { onsubmit: luu, style: 'display:flex;flex-direction:column;gap:14px' },
    h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px' },
      h('h2', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:28px' }, hs ? 'Sửa ' + hs.ma_hs : 'Thêm học viên'),
      h('button', { class: 'nut', type: 'button', 'aria-label': 'Đóng', style: 'min-height:40px;width:40px;padding:0', onclick: () => { D.mo = null; form.hidden = true; } }, '✕')),
    loiE,
    h('div', { class: 'o' }, h('label', { for: 'hv-ten' }, 'Họ tên'), ten),
    h('div', { class: 'o' }, h('label', { for: 'hv-email' }, 'Email (Gmail) đăng nhập'), email,
      h('span', { class: 'phu', style: 'font-size:12px' }, 'Em bấm "Đăng nhập bằng Google" với đúng email này là vào được.')),
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
      h('div', { class: 'o', style: 'flex:1;min-width:140px' }, h('label', { for: 'hv-lop' }, 'Lớp'), chonLop),
      h('div', { class: 'o', style: 'flex:1;min-width:120px' }, h('span', { class: 'nhan-o' }, 'Mã học sinh'), h('div', { class: 'o-tinh' }, hs ? hs.ma_hs : 'tự đặt khi lưu'))),
    hangLopMoi,
    h('fieldset', { class: 'o' }, h('legend', null, 'Khóa được làm bài'), hopKhoa, h('span', { class: 'phu', style: 'font-size:12px' }, 'Không chọn khóa nào = được làm đề của mọi khóa.')),
    hs ? null : h('fieldset', { class: 'o' }, h('legend', null, 'Điểm đầu vào (không bắt buộc)'), hopDV,
      h('div', { class: 'o' }, h('label', { for: 'hv-ndv' }, 'Ngày kiểm tra đầu vào'), ngayDV),
      h('span', { class: 'phu', style: 'font-size:12px' }, 'Overall máy tự tính. Em chỉ học Nhóm lửa thì nhập Ngữ pháp · Ngữ âm · Từ vựng (thang 10). Sửa hoặc thêm lần sau ở trang Hồ sơ.')),
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
      h('div', { class: 'o', style: 'flex:1;min-width:110px' }, h('label', { for: 'hv-mt' }, 'Mục tiêu (band)'), mucTieu),
      h('div', { class: 'o', style: 'flex:1.4;min-width:150px' }, h('label', { for: 'hv-nt' }, 'Ngày thi (không bắt buộc)'), ngayThi)),
    nutLuu,
    hs ? h('div', { style: 'border-top:1px solid var(--ke);padding-top:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap' },
      h('span', { class: 'phu', style: 'font-size:13px' }, hs.soBai + ' bài đã nộp' + (hs.vaoLuc ? ' · vào web ' + luc(new Date(hs.vaoLuc)) : '')), nghi) : null));
  (hs ? email : ten).focus();
}

/** Dán danh sách "mã HS – email" (mỗi em một dòng; chép thẳng 2 cột từ Google Sheets cũng được) */
function moNhapEmail(noi) {
  D.mo = null;
  const form = document.getElementById('form-hv'); if (!form) return;
  form.hidden = false;
  const o = h('textarea', { rows: '10', 'aria-label': 'Danh sách mã HS và email', placeholder: 'HS001  ten1@gmail.com\nHS002, ten2@gmail.com', style: 'width:100%;box-sizing:border-box;border:1px solid var(--ke);border-radius:12px;padding:10px 12px;font:inherit;font-size:14px' });
  const xem = h('div', { style: 'font-size:14px;display:flex;flex-direction:column;gap:4px' });
  let ds = [];
  const phanTich = () => {
    const maCo = Object.fromEntries(D.hs.map((x) => [x.ma_hs, x]));
    ds = o.value.split(/\n+/).map((d) => d.trim()).filter(Boolean).map((d) => {
      const ma = ((d.match(/[A-Za-z]{1,4}\d{1,5}/) || [])[0] || '').toUpperCase();
      const em = ((d.match(/[^\s,;<>"']+@[^\s,;<>"']+\.[^\s,;<>"']+/) || [])[0] || '').toLowerCase();
      const hs = maCo[ma];
      const loi = !ma || !hs ? 'không thấy mã HS' : !em ? 'không thấy email' : hs.email === em ? 'đã có email này' : '';
      return { dong: d, ma, em, hs, loi, doi: hs && hs.email && hs.email !== em };
    });
    const trung = {}; ds.forEach((x) => { if (x.em) trung[x.em] = (trung[x.em] || 0) + 1; });
    ds.forEach((x) => { if (!x.loi && trung[x.em] > 1) x.loi = 'email bị lặp trong danh sách'; });
    const dung = ds.filter((x) => !x.loi);
    dat(xem, ds.length ? [h('b', null, dung.length + ' dòng sẵn sàng' + (ds.length - dung.length ? ' · ' + (ds.length - dung.length) + ' dòng bỏ qua' : '')),
      ds.filter((x) => x.loi || x.doi).slice(0, 12).map((x) => h('span', { class: x.loi ? 'canh-bao' : 'phu' }, (x.ma || x.dong.slice(0, 20)) + ': ' + (x.loi || 'đổi email ' + x.hs.email + ' → ' + x.em)))] : null);
    nut.disabled = !dung.length;
  };
  o.addEventListener('input', phanTich);
  const nut = h('button', { class: 'nut chinh', type: 'button', disabled: true, onclick: async () => {
    const dung = ds.filter((x) => !x.loi);
    nut.disabled = true; let xong = 0; const loi = [];
    for (const x of dung) {
      nut.textContent = 'Đang lưu ' + (xong + loi.length + 1) + '/' + dung.length + '…';
      try { await suaHocVien(x.ma, { email: x.em }); xong++; } catch (e) { loi.push(x.ma + ': ' + e.message); }
    }
    bao('Đã thêm email cho ' + xong + ' em' + (loi.length ? '. Chưa được: ' + loi.slice(0, 3).join(' · ') : '.'), 8);
    D.mo = null; await veHocVien(noi);
  } }, 'Lưu email');
  dat(form, h('div', { style: 'display:flex;flex-direction:column;gap:12px' },
    h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px' },
      h('h2', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:28px' }, 'Nhập email hàng loạt'),
      h('button', { class: 'nut', type: 'button', 'aria-label': 'Đóng', style: 'min-height:40px;width:40px;padding:0', onclick: () => { form.hidden = true; } }, '✕')),
    h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, 'Mỗi em một dòng: mã HS rồi email. Chép thẳng 2 cột từ Google Sheets / Excel cũng được.'),
    o, xem, nut));
  o.focus();
}
