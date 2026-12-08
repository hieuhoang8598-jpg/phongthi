// Trang thầy · Nhập điểm đánh giá cả lớp (#/thay/danh-gia) + mốc band của từng khóa.
// Dòng nào để trống thì không lưu (em vắng). Overall máy tự tính kiểu IELTS.
import { h, bao } from './giao-dien.js';
import { layHocVienThay, layKhoaHoc, luuDanhGiaNhieu, suaMocKhoa, layMocTuDat } from './sb.js';
import { overallIELTS, laNenTang, MOC_MAC_DINH } from './hanh-trinh.js';
import { docSo, hopLeBand, hopLe10, dsMoc } from './thay-ho-so.js';
import { oAnh } from './avatar.js';
import { KHOA } from './cau-hinh.js';

const MAU = { 'Nhóm lửa': ['#FF9A3D', '#FFF0D6'], 'Thắp lửa': ['#FF7A1A', '#FFE3CF'], 'Bùng cháy': ['#E2531B', '#FBE3E1'] };
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
let D = null; // { hs, lop, khoa, chonLop, lan, ngay }

export async function veDanhGiaLop(noi) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải…'));
  try {
    const [d, khoa, tuDat] = await Promise.all([layHocVienThay(), layKhoaHoc(), layMocTuDat()]);
    const lop = d.lop.filter((l) => l.dang_hoc);
    D = { hs: d.hs.filter((x) => x.dang_hoc), lop, khoa: khoa.map((k) => ({ ...MOC_MAC_DINH[k.ten], ...Object.fromEntries(Object.entries(k).filter(([, v]) => v != null)) })),
      tuDat, nhapMoc: false, chonLop: D && lop.some((l) => l.ma === D.chonLop) ? D.chonLop : (lop[0] || {}).ma || '', lan: (D && D.lan) || 'Cuối chặng', ngay: (D && D.ngay) || homNay() };
  } catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  ve(noi);
}

function oMoc(k) {
  const nen = laNenTang(k), [m, nhat] = MAU[k.ten] || MAU['Thắp lửa'];
  const o = h('input', { id: 'moc-' + k.ten, value: nen ? String(k.mocNenTang) : (k.mocBand != null ? Number(k.mocBand).toFixed(1) : ''), inputmode: 'decimal' });
  o.addEventListener('change', async () => {
    const x = docSo(o.value);
    const sai = x == null || Number.isNaN(x) || (nen ? !hopLe10(x) : !hopLeBand(x) || x < 1);
    if (sai) { o.setAttribute('aria-invalid', 'true'); bao(nen ? 'Mốc nền tảng từ 0 đến 10.' : 'Mốc band từ 1 đến 9, bước 0.5.', 4); return; }
    o.removeAttribute('aria-invalid');
    try { await suaMocKhoa(k.ten, nen ? { moc_nen_tang: x } : { moc_band: x }); if (nen) k.mocNenTang = x; else k.mocBand = x; bao('Đã lưu mốc ' + k.ten + '.', 3); }
    catch (e) { bao(e.message, 6); }
  });
  return h('div', { class: 'moc-o', style: 'background:' + nhat },
    h('span', { style: 'width:14px;height:14px;border-radius:999px;flex:none;background:' + m }),
    h('label', { for: 'moc-' + k.ten }, k.ten, h('span', null, nen ? 'không tính band · đạt khi mỗi mảng ≥' : 'mốc band cuối chặng')), o);
}

function ve(noi) {
  const lop = D.lop.find((l) => l.ma === D.chonLop);
  const khoaLop = (lop && lop.khoa) || 'Thắp lửa';
  const k = D.khoa.find((x) => x.ten === khoaLop) || { ten: khoaLop, ...MOC_MAC_DINH[khoaLop] };
  const nen = laNenTang(k) && D.lan !== 'Thi thật';
  const dsHS = D.hs.filter((x) => x.lop === D.chonLop);
  const cot = nen ? [['np', 'Ngữ pháp'], ['na', 'Ngữ âm'], ['tv', 'Từ vựng']] : [['l', 'L'], ['r', 'R'], ['w', 'W'], ['s', 'S']];
  const hang = dsHS.map((x) => ({ hs: x, o: {}, ov: h('td', { class: 'ov' }, '—'), moc: h('td', { class: 'mo' }, ''), nx: null }));

  const tinhDong = (r) => {
    const v = cot.map(([c]) => docSo(r.o[c].value));
    cot.forEach(([c], i) => { const x = v[i]; r.o[c].setAttribute('aria-invalid', String(Number.isNaN(x) || (x != null && (nen ? !hopLe10(x) : !hopLeBand(x))))); });
    const trong = v.every((x) => x == null);
    if (trong) { r.ov.textContent = '—'; dat(r.moc, h('span', { class: 'mo' }, 'bỏ qua')); return; }
    if (nen) {
      r.ov.textContent = '—';
      const soDat = v.filter((x) => x != null && x >= k.mocNenTang).length;
      dat(r.moc, h('span', { class: soDat === 3 ? 'chip xong' : 'chip do' }, soDat === 3 ? '✓ Đạt nền tảng' : soDat + '/3 mảng đạt'));
      return;
    }
    const o = v.every((x) => x != null && !Number.isNaN(x)) ? overallIELTS(...v) : null;
    r.ov.textContent = o == null ? '…' : o.toFixed(1);
    if (o == null || k.mocBand == null || D.lan === 'Đầu vào') { dat(r.moc, h('span', { class: 'mo' }, o == null ? 'thiếu điểm' : '—')); return; }
    dat(r.moc, o >= k.mocBand ? h('span', { class: 'chip xong' }, '✓ Đạt')
      : [h('span', { class: 'chip do' }, 'Chưa đạt (−' + (k.mocBand - o).toFixed(1) + ')'), h('span', { class: 'mo', style: 'display:block;font-size:12px;margin-top:2px' }, 'vẫn lên khóa được')]);
  };
  const tbody = h('tbody', null, hang.map((r) => {
    cot.forEach(([c, ten]) => { r.o[c] = h('input', { inputmode: 'decimal', 'aria-label': ten + ', ' + r.hs.ho_ten, autocomplete: 'off', oninput: () => tinhDong(r) }); });
    r.nx = h('input', { class: 'nx', 'aria-label': 'Nhận xét, ' + r.hs.ho_ten, placeholder: 'Không bắt buộc', maxlength: '3000' });
    const tr = h('tr', null,
      h('th', { scope: 'row', style: 'color:var(--den);font-size:14px;white-space:nowrap' }, h('span', { class: 'anh-dong' }, oAnh(r.hs.ho_ten, r.hs.anh)), r.hs.ho_ten, h('span', { class: 'phu', style: 'font-weight:400' }, ' · ' + r.hs.ma_hs)),
      cot.map(([c]) => h('td', null, r.o[c])), nen ? null : r.ov, r.moc, h('td', null, r.nx));
    tinhDong(r);
    return tr;
  }));
  const nutLuu = h('button', { class: 'nut chinh', type: 'button', style: 'min-height:48px', onclick: async () => {
    const ds = [];
    for (const r of hang) {
      const v = cot.map(([c]) => docSo(r.o[c].value));
      if (v.every((x) => x == null)) continue;
      if (v.some((x) => Number.isNaN(x) || (x != null && (nen ? !hopLe10(x) : !hopLeBand(x))))) { bao('Điểm của ' + r.hs.ho_ten + ' chưa đúng (' + (nen ? 'thang 10' : 'band 0–9, bước 0.5') + ').', 6); r.o[cot[0][0]].focus(); return; }
      const trong = { l: null, r: null, w: null, s: null, nguPhap: null, nguAm: null, tuVung: null };
      const d = nen ? { nguPhap: v[0], nguAm: v[1], tuVung: v[2] } : { l: v[0], r: v[1], w: v[2], s: v[3] };
      ds.push({ ...trong, ...d, maHS: r.hs.ma_hs, khoa: khoaLop, lan: D.lan, ngay: D.ngay, nhanXet: r.nx.value.trim() });
    }
    if (!ds.length) { bao('Thầy chưa nhập điểm em nào.', 4); return; }
    nutLuu.disabled = true; nutLuu.textContent = 'Đang lưu…';
    try { await luuDanhGiaNhieu(ds); bao('Đã lưu điểm cho ' + ds.length + ' em. Thẻ hành trình của từng em đã cập nhật.', 6); await veDanhGiaLop(noi); }
    catch (e) { bao(e.message, 6); nutLuu.disabled = false; nutLuu.textContent = 'Lưu cả lớp'; }
  } }, 'Lưu cả lớp');

  dat(noi,
    h('a', { href: '#/thay/hoc-vien', style: 'font-size:14px' }, '← Danh sách học viên'),
    h('h1', { class: 'tieu-de-trang', style: 'margin:8px 0 20px' }, 'Nhập điểm đánh giá cả lớp'),
    h('section', { class: 'the-phu', style: 'display:flex;flex-direction:column;gap:12px;margin-bottom:24px' },
      h('div', { style: 'display:flex;align-items:baseline;gap:12px;flex-wrap:wrap' },
        h('h2', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:26px;flex:1' }, 'Mốc band của từng khóa'),
        h('span', { class: 'mo' }, 'Đặt một lần, dùng cho mọi học viên · sửa xong là tự lưu')),
      h('div', { class: 'moc-luoi' }, KHOA.map((t) => oMoc(D.khoa.find((x) => x.ten === t) || { ten: t, ...MOC_MAC_DINH[t] }))),
      h('p', { class: 'mo', style: 'margin:0' }, 'Mục tiêu của em cao hơn mốc Bùng cháy (tới 9.0) thì thẻ thêm điểm "Mục tiêu" sau mốc; thấp hơn thì thẻ dừng ở mục tiêu.')),
    h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px' },
      h('div', { class: 'o' }, h('label', { for: 'dgl-lop' }, 'Lớp'),
        h('select', { id: 'dgl-lop', style: 'min-width:200px', onchange: (e) => { D.chonLop = e.target.value; ve(noi); } },
          D.lop.map((l) => h('option', { value: l.ma, selected: l.ma === D.chonLop }, l.ma + (l.khoa ? ' · ' + l.khoa : ''))))),
      h('fieldset', { class: 'o', style: 'border:0;margin:0;padding:0' }, h('legend', { style: 'font-size:14px;font-weight:600;color:var(--chu-phu);margin-bottom:4px' }, 'Lần đánh giá'),
        h('div', { class: 'loc', role: 'group' }, dsMoc(D.tuDat.concat(D.lan)).map((l) =>
          h('button', { type: 'button', 'aria-pressed': String(D.lan === l && !D.nhapMoc), onclick: () => { D.lan = l; D.nhapMoc = false; ve(noi); } }, l)),
          D.nhapMoc
            ? h('input', { 'aria-label': 'Tên mốc mới', maxlength: '40', placeholder: 'VD: Thi thử tháng 1', value: '', style: 'min-height:40px;border:1px solid var(--cam);border-radius:999px;padding:0 14px;font:inherit',
                onchange: (e) => { const t = e.target.value.trim().replace(/\s+/g, ' '); if (!t) return; D.lan = t; D.nhapMoc = false; if (!D.tuDat.includes(t)) D.tuDat.push(t); ve(noi); } })
            : h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { D.nhapMoc = true; ve(noi); setTimeout(() => { const o = noi.querySelector('input[aria-label="Tên mốc mới"]'); if (o) o.focus(); }); } }, '+ Mốc khác'))),
      h('div', { class: 'o' }, h('label', { for: 'dgl-ngay' }, 'Ngày'), h('input', { id: 'dgl-ngay', type: 'date', value: D.ngay, onchange: (e) => { D.ngay = e.target.value || homNay(); } })),
      !nen && k.mocBand != null && D.lan !== 'Đầu vào' ? h('span', { class: 'chip', style: 'background:' + (MAU[khoaLop] || MAU['Thắp lửa'])[1] + ';color:var(--cam-dam);font-size:14px;padding:10px 14px' }, 'So với mốc ' + khoaLop + ': ' + Number(k.mocBand).toFixed(1)) : null,
      nen ? h('span', { class: 'chip', style: 'background:#FFF0D6;color:#8A5A00;font-size:14px;padding:10px 14px' }, 'Nhóm lửa: thang 10, đạt khi mỗi mảng ≥ ' + k.mocNenTang) : null),
    !D.lop.length ? h('p', { class: 'trong' }, 'Chưa có lớp nào đang học.')
      : !dsHS.length ? h('p', { class: 'trong' }, 'Lớp này chưa có học viên đang học.')
        : h('div', { class: 'bang-khung' }, h('table', { class: 'bang bang-diem' },
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Học viên'), cot.map(([, t]) => h('th', { scope: 'col', style: 'text-align:center' }, t)),
            nen ? null : h('th', { scope: 'col', style: 'text-align:center' }, 'Overall'), h('th', { scope: 'col' }, nen ? 'Mốc nền tảng' : 'Mốc ' + (k.mocBand != null ? Number(k.mocBand).toFixed(1) : '')), h('th', { scope: 'col' }, 'Nhận xét cho em'))),
          tbody)),
    dsHS.length ? h('div', { style: 'display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:14px' }, nutLuu,
      h('span', { class: 'phu', style: 'font-size:14px' }, 'Dòng trống thì không lưu (em vắng). Lưu xong, thẻ hành trình của từng em đổi ngay. Overall máy tự tính kiểu IELTS.')) : null);
}
