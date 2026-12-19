// Trang thầy · Hồ sơ học viên (#/thay/hoc-vien/<mã HS>): hành trình (em thấy y như vậy), các lần đánh giá (thêm / sửa / xóa),
// mục tiêu, ngày thi, gỡ ảnh không phù hợp. Quyền ghi do máy chủ kiểm (bảo mật theo dòng: chỉ thầy).
import { h, bao, hoi } from './giao-dien.js';
import { layHocVienThay, layDanhGia, layKhoaHoc, luuDanhGia, xoaDanhGia, suaHoSo, layMocTuDat, layChuyenCan } from './sb.js';
import { tinhChuyenCan, theChuyenCan } from './chuyen-can.js';
import { theBaiVeNha } from './thay-homework.js';
import { theTrenLop } from './thay-tren-lop.js';
import { theLuyenThem } from './thay-luyen-them.js';
import { tinhHanhTrinh, theHanhTrinh, bangDanhGia, overallIELTS, laNenTang, MOC_MAC_DINH } from './hanh-trinh.js';
import { oAnh } from './avatar.js';
import { KHOA } from './cau-hinh.js';

const MAU = { 'Nhóm lửa': 'nl', 'Thắp lửa': 'tl', 'Bùng cháy': 'bc' };
export const LAN = ['Đầu vào', 'Giữa chặng', 'Cuối chặng', 'Thi thật'];
/** Danh sách mốc: 4 mốc có sẵn + các mốc thầy đã tự đặt (VD "Thi thử tháng 1") */
export const dsMoc = (tuDat) => LAN.concat([...new Set((tuDat || []).map((x) => String(x || '').trim()).filter((x) => x && !LAN.includes(x)))].sort((a, b) => a.localeCompare(b, 'vi')));
export const MOC_KHAC = '__khac__';
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
/** "5,5" → 5.5; trống → null; sai → NaN */
export const docSo = (v) => { const s = String(v ?? '').trim().replace(',', '.'); if (!s) return null; const x = Number(s); return isNaN(x) ? NaN : x; };
export const hopLeBand = (x) => x == null || (x >= 0 && x <= 9 && Math.abs(x * 2 - Math.round(x * 2)) < 1e-9);
export const hopLe10 = (x) => x == null || (x >= 0 && x <= 10);

let HS = null; // { hs, dg, khoa, sua: lần đánh giá đang sửa | 'moi' | null }

export async function veHoSo(noi, maHS) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải hồ sơ…'));
  try {
    const [d, dg, khoa, tuDat] = await Promise.all([layHocVienThay(), layDanhGia(maHS), layKhoaHoc(), layMocTuDat()]);
    const hs = d.hs.find((x) => x.ma_hs === maHS);
    if (!hs) { noi.replaceChildren(h('p', { class: 'trong' }, 'Không tìm thấy học viên ' + maHS + '. ', h('a', { href: '#/thay/hoc-vien' }, 'Về danh sách'))); return; }
    HS = { hs, dg, khoa, sua: null, tuDat, cc: null };
    [HS.cc, HS.hw, HS.tl, HS.lt] = await Promise.all([layChuyenCan(hs.lop, hs.ma_hs), theBaiVeNha(hs.lop, hs.ma_hs), theTrenLop(hs.lop, hs.ma_hs), theLuyenThem(hs.lop, hs.ma_hs)]);
  } catch (e) {
    noi.replaceChildren(h('p', { class: 'loi' }, /danh_gia|does not exist|schema cache/i.test(e.message) ? 'Thầy cần chạy file SQL hành trình (supabase/migrations/20261209000001_hanh_trinh_avatar.sql) trong Supabase trước.' : e.message));
    return;
  }
  ve(noi);
}

const hsHT = (hs) => ({ khoaGoc: hs.khoa || [], mucTieu: hs.muc_tieu != null ? Number(hs.muc_tieu) : null, ngayThi: hs.ngay_thi });

function ve(noi) {
  const { hs, dg, khoa } = HS;
  const ht = tinhHanhTrinh(hsHT(hs), dg, khoa);
  const form = h('aside', { class: 'form-hv', id: 'form-dg' });
  dat(noi, h('div', { class: 'hv-khung' },
    h('div', { class: 'hv-chinh' },
      h('a', { href: '#/thay/hoc-vien', style: 'font-size:14px' }, '← My students'),
      h('div', { style: 'display:flex;align-items:center;gap:14px;flex-wrap:wrap' },
        h('span', { class: 'anh-nho' }, oAnh(hs.ho_ten, hs.anh)),
        h('h1', { class: 'tieu-de-trang', style: 'margin:0' }, hs.ho_ten),
        (hs.khoa || []).map((k) => h('span', { class: 'chip-khoa ' + (MAU[k] || '') }, k)),
        h('span', { class: 'phu', style: 'font-size:14px' }, hs.ma_hs + (hs.lop ? ' · lớp ' + hs.lop : '') + (hs.email ? ' · ' + hs.email : '')),
        hs.anh ? h('button', { class: 'nut nho', type: 'button', onclick: async () => {
          if (!(await hoi({ tieuDe: 'Gỡ ảnh đại diện của ' + hs.ho_ten + '?', noiDung: 'Web hiện chữ cái tên em thay cho ảnh. Em vẫn đổi lại ảnh khác được.', co: 'Gỡ ảnh' }))) return;
          try { await suaHoSo(hs.ma_hs, { anh: null }); hs.anh = null; bao('Đã gỡ ảnh.', 3); ve(noi); } catch (e) { bao(e.message, 6); }
        } }, 'Gỡ ảnh') : null),
      theHanhTrinh(ht, hsHT(hs), { gon: true }),
      h('p', { class: 'phu', style: 'margin:-6px 0 0;font-size:13px' }, 'Khung trên là thẻ em thấy ở Learning progress → Personal Growth.'),
      h('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap' },
        h('span', { style: 'flex:1' }),
        h('button', { class: 'nut chinh', type: 'button', onclick: () => { HS.sua = 'moi'; veForm(noi); } }, '+ Thêm lần đánh giá')),
      bangDanhGia(dg, khoa, { tieuDe: 'Các lần đánh giá', suaXoa: {
        sua: (d) => { HS.sua = d; veForm(noi); },
        xoa: async (d) => {
          if (!(await hoi({ tieuDe: 'Xóa lần đánh giá "' + d.lan + '" ngày ' + d.ngay.split('-').reverse().join('/') + '?', noiDung: 'Thẻ hành trình của em sẽ tính lại không có lần này.', co: 'Xóa' }))) return;
          try { await xoaDanhGia(d.id); HS.dg = HS.dg.filter((x) => x.id !== d.id); bao('Đã xóa.', 3); ve(noi); } catch (e) { bao(e.message, 6); }
        } } }),
      h('p', { class: 'phu', style: 'margin:0;font-size:13px' }, 'Học viên thấy đúng bảng này (trừ nút Sửa / Xóa) ngay sau khi thầy lưu.'),
      HS.hw,
      HS.tl,
      HS.lt,
      theChuyenCan(HS.cc && tinhChuyenCan(HS.cc.buoi, HS.cc.dd), { lop: hs.lop, laThay: true }),
      hs.lop ? h('p', { class: 'phu', style: 'margin:-6px 0 0;font-size:13px' }, 'Em thấy mục này ở Personal Growth (không thấy ghi chú của thầy). ', h('a', { href: '#/thay/lop/' + encodeURIComponent(hs.lop) }, 'Điểm danh lớp ' + hs.lop)) : null),
    form));
  veForm(noi);
}

/** Ô nhập điểm: 4 kỹ năng (band) hoặc 3 mảng nền tảng (thang 10) */
export function oDiem(nen, gt = {}, tienTo = 'dg') {
  const o = (id, nhan, v) => h('div', { class: 'o', style: 'min-width:0' }, h('label', { for: tienTo + '-' + id }, nhan),
    h('input', { id: tienTo + '-' + id, value: v == null ? '' : String(v), inputmode: 'decimal', autocomplete: 'off', style: 'text-align:center;min-width:0' }));
  return nen
    ? h('div', { class: 'luoi-diem ba' }, o('np', 'Ngữ pháp', gt.nguPhap), o('na', 'Ngữ âm', gt.nguAm), o('tv', 'Từ vựng', gt.tuVung))
    : h('div', { class: 'luoi-diem' }, o('l', 'L', gt.l), o('r', 'R', gt.r), o('w', 'W', gt.w), o('s', 'S', gt.s));
}
/** Đọc ô điểm → { l, r, w, s } hoặc { nguPhap, nguAm, tuVung }; ném lỗi tiếng Việt nếu sai */
export function docODiem(goc, nen, tienTo = 'dg') {
  const v = (id) => docSo(goc.querySelector('#' + tienTo + '-' + id).value);
  if (nen) {
    const d = { nguPhap: v('np'), nguAm: v('na'), tuVung: v('tv') };
    if (Object.values(d).some((x) => Number.isNaN(x) || !hopLe10(x))) throw new Error('Điểm Nhóm lửa từ 0 đến 10 (vd 7 hoặc 6.5).');
    if (Object.values(d).every((x) => x == null)) throw new Error('Thầy nhập ít nhất một điểm nhé.');
    return d;
  }
  const d = { l: v('l'), r: v('r'), w: v('w'), s: v('s') };
  if (Object.values(d).some((x) => Number.isNaN(x) || !hopLeBand(x))) throw new Error('Band từ 0 đến 9, bước 0.5 (vd 5.5).');
  if (Object.values(d).every((x) => x == null)) throw new Error('Thầy nhập ít nhất một điểm nhé.');
  return d;
}

function veForm(noi) {
  const form = document.getElementById('form-dg'); if (!form) return;
  const { hs, khoa } = HS;
  const dang = HS.sua;
  if (!dang) {
    // mặc định: mục tiêu + ngày thi
    const mt = h('input', { id: 'hs-mt', value: hs.muc_tieu != null ? Number(hs.muc_tieu).toFixed(1) : '', inputmode: 'decimal', placeholder: 'vd 7.0' });
    const nt = h('input', { id: 'hs-nt', type: 'date', value: hs.ngay_thi || '' });
    const loiE = h('p', { class: 'loi', role: 'alert', hidden: true });
    const nut = h('button', { class: 'nut chinh', type: 'submit' }, 'Lưu mục tiêu');
    dat(form, h('form', { style: 'display:flex;flex-direction:column;gap:14px', onsubmit: async (e) => {
      e.preventDefault(); loiE.hidden = true;
      const m = docSo(mt.value);
      if (Number.isNaN(m) || (m != null && (!hopLeBand(m) || m < 1))) { loiE.textContent = 'Mục tiêu là band từ 1 đến 9, bước 0.5.'; loiE.hidden = false; return; }
      nut.disabled = true;
      try { await suaHoSo(hs.ma_hs, { muc_tieu: m, ngay_thi: nt.value || null }); hs.muc_tieu = m; hs.ngay_thi = nt.value || null; bao('Đã lưu mục tiêu.', 3); ve(noi); }
      catch (er) { loiE.textContent = er.message; loiE.hidden = false; nut.disabled = false; }
    } },
      h('h2', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:28px' }, 'Mục tiêu'),
      loiE,
      h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
        h('div', { class: 'o', style: 'flex:1;min-width:110px' }, h('label', { for: 'hs-mt' }, 'Band mục tiêu'), mt),
        h('div', { class: 'o', style: 'flex:1.4;min-width:150px' }, h('label', { for: 'hs-nt' }, 'Ngày thi (không bắt buộc)'), nt)),
      nut,
      h('p', { class: 'phu', style: 'margin:0;font-size:13px' }, 'Mục tiêu thấp hơn 7.0 thì thẻ dừng ở mục tiêu; cao hơn thì thêm điểm Mục tiêu sau mốc Bùng cháy. Ngày thi trống thì không hiện.')),
      oXemThem(hs));
    return;
  }
  const moi = dang === 'moi', d = moi ? {} : dang;
  const khoaMacDinh = d.khoa || (hs.khoa || []).slice().sort((a, b) => KHOA.indexOf(b) - KHOA.indexOf(a))[0] || 'Thắp lửa';
  const chonKhoa = h('select', { id: 'dg-khoa' }, KHOA.map((k) => h('option', { value: k, selected: k === khoaMacDinh }, k)));
  const lanMacDinh = d.lan || (HS.dg.some((x) => x.lan === 'Đầu vào') ? 'Cuối chặng' : 'Đầu vào');
  const chonLan = h('select', { id: 'dg-lan' }, dsMoc(HS.tuDat.concat(d.lan || [])).map((l) => h('option', { value: l, selected: l === lanMacDinh }, l)),
    h('option', { value: MOC_KHAC }, '+ Mốc khác…'));
  const tenMoc = h('input', { id: 'dg-moc', maxlength: '40', placeholder: 'VD: Thi thử tháng 1', hidden: true, 'aria-label': 'Tên mốc mới' });
  chonLan.addEventListener('change', () => { tenMoc.hidden = chonLan.value !== MOC_KHAC; if (!tenMoc.hidden) tenMoc.focus(); });
  const lanChon = () => (chonLan.value === MOC_KHAC ? tenMoc.value.trim().replace(/\s+/g, ' ') : chonLan.value);
  const ngay = h('input', { id: 'dg-ngay', type: 'date', value: d.ngay || homNay(), required: true });
  const nx = h('textarea', { id: 'dg-nx', rows: '4', maxlength: '3000', style: 'border:1px solid var(--ke);border-radius:12px;padding:10px 12px;font:inherit' }, d.nhanXet || '');
  const hopDiem = h('div');
  const overall = h('span', { class: 'chip', style: 'background:var(--den);color:#fff;font-size:14px;padding:6px 14px' });
  const laNen = () => { const k = khoa.find((x) => x.ten === chonKhoa.value) || { ten: chonKhoa.value }; return laNenTang({ ...MOC_MAC_DINH[k.ten], ...Object.fromEntries(Object.entries(k).filter(([, v]) => v != null)) }) && lanChon() !== 'Thi thật'; };
  let nenHien = null;
  const veDiem = () => {
    const nen = laNen();
    if (nen !== nenHien) { nenHien = nen; hopDiem.replaceChildren(oDiem(nen, d)); hopDiem.querySelectorAll('input').forEach((i) => i.addEventListener('input', tinh)); }
    tinh();
  };
  const tinh = () => {
    if (nenHien) { overall.hidden = true; return; }
    const v = ['l', 'r', 'w', 's'].map((k) => docSo(hopDiem.querySelector('#dg-' + k).value));
    const o = v.every((x) => x != null && !Number.isNaN(x) && hopLeBand(x)) ? overallIELTS(...v) : null;
    overall.hidden = false; overall.textContent = 'Overall ' + (o == null ? '—' : o.toFixed(1)) + ' (máy tự tính)';
  };
  chonKhoa.addEventListener('change', veDiem); chonLan.addEventListener('change', veDiem);
  const loiE = h('p', { class: 'loi', role: 'alert', hidden: true });
  const nut = h('button', { class: 'nut chinh', type: 'submit' }, moi ? 'Lưu lần đánh giá' : 'Lưu thay đổi');
  dat(form, h('form', { style: 'display:flex;flex-direction:column;gap:14px', onsubmit: async (e) => {
    e.preventDefault(); loiE.hidden = true;
    if (!lanChon()) { loiE.textContent = 'Thầy gõ tên mốc mới nhé (VD: Thi thử tháng 1).'; loiE.hidden = false; tenMoc.focus(); return; }
    let diem; try { diem = docODiem(hopDiem, nenHien); } catch (er) { loiE.textContent = er.message; loiE.hidden = false; return; }
    nut.disabled = true; nut.textContent = 'Đang lưu…';
    const trong = { l: null, r: null, w: null, s: null, nguPhap: null, nguAm: null, tuVung: null };
    try {
      const luu = await luuDanhGia({ ...trong, ...diem, id: moi ? undefined : d.id, maHS: hs.ma_hs, khoa: chonKhoa.value, lan: lanChon(), ngay: ngay.value, nhanXet: nx.value.trim() });
      HS.dg = moi ? HS.dg.concat(luu) : HS.dg.map((x) => (x.id === luu.id ? luu : x));
      if (!HS.tuDat.includes(luu.lan)) HS.tuDat.push(luu.lan);
      HS.dg.sort((a, b) => (a.ngay < b.ngay ? -1 : a.ngay > b.ngay ? 1 : 0));
      HS.sua = null; bao('Đã lưu. Thẻ hành trình của em đã cập nhật.', 4); ve(noi);
    } catch (er) { loiE.textContent = er.message; loiE.hidden = false; nut.disabled = false; nut.textContent = moi ? 'Lưu lần đánh giá' : 'Lưu thay đổi'; }
  } },
    h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px' },
      h('h2', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:28px' }, moi ? 'Thêm lần đánh giá' : 'Sửa lần đánh giá'),
      h('button', { class: 'nut', type: 'button', 'aria-label': 'Đóng', style: 'min-height:40px;width:40px;padding:0', onclick: () => { HS.sua = null; veForm(noi); } }, '✕')),
    loiE,
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
      h('div', { class: 'o', style: 'flex:1;min-width:130px' }, h('label', { for: 'dg-lan' }, 'Lần đánh giá'), chonLan, tenMoc),
      h('div', { class: 'o', style: 'flex:1;min-width:130px' }, h('label', { for: 'dg-khoa' }, 'Chặng (khóa)'), chonKhoa)),
    h('div', { class: 'o' }, h('label', { for: 'dg-ngay' }, 'Ngày'), ngay),
    hopDiem, overall,
    h('div', { class: 'o' }, h('label', { for: 'dg-nx' }, 'Nhận xét cho em (không bắt buộc)'), nx),
    nut,
    h('p', { class: 'phu', style: 'margin:0;font-size:13px' }, 'Nhóm lửa chấm Ngữ pháp · Ngữ âm · Từ vựng thang 10; các khóa khác và lần Thi thật chấm band 4 kỹ năng. Cần mốc khác (VD thi thử) thì chọn "+ Mốc khác…".')));
  veDiem();
  chonLan.focus();
}

/** Học liệu: em xin thì thầy cho xem thêm khóa khác */
function oXemThem(hs) {
  if (!('khoa_hoc_lieu' in hs)) return null; // chưa chạy SQL học liệu
  const cua = new Set(hs.khoa || []), them = new Set(hs.khoa_hoc_lieu || []);
  const hop = h('div', { class: 'chon-khoa' });
  const ve = () => hop.replaceChildren(...KHOA.filter((k) => !cua.has(k)).map((k) => h('label', { class: them.has(k) ? 'chon' : '' },
    h('input', { type: 'checkbox', checked: them.has(k), onchange: async (e) => {
      if (e.target.checked) them.add(k); else them.delete(k);
      try { await suaHoSo(hs.ma_hs, { khoa_hoc_lieu: [...them] }); hs.khoa_hoc_lieu = [...them]; bao((e.target.checked ? 'Đã mở' : 'Đã đóng') + ' học liệu ' + k + ' cho ' + hs.ho_ten + '.', 3); }
      catch (er) { bao(er.message, 6); if (e.target.checked) them.delete(k); else them.add(k); }
      ve();
    } }), k)));
  ve();
  return h('div', { style: 'border-top:1px solid var(--ke);margin-top:18px;padding-top:16px;display:flex;flex-direction:column;gap:8px' },
    h('h2', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:24px' }, 'Cho xem thêm học liệu'),
    h('p', { class: 'phu', style: 'margin:0;font-size:13px' }, 'Mặc định em chỉ thấy Materials của khóa mình. Em xin thì thầy tick khóa muốn mở:'),
    cua.size >= KHOA.length || !cua.size ? h('p', { class: 'mo', style: 'margin:0' }, 'Em đã thấy học liệu của mọi khóa.') : hop);
}
