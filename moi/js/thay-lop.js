// Trang thầy · Lớp học: lịch học của lớp, nghỉ / dạy bù, điểm danh từng buổi.
//   #/thay/lop                 → lớp đầu tiên đang học
//   #/thay/lop/<lớp>           → lịch học + danh sách buổi
//   #/thay/lop/<lớp>/<ngày gốc> → điểm danh một buổi
//   #/thay/lop/<lớp>/homework  → bảng theo dõi bài về nhà
// Ngày từng buổi do máy chủ xếp (hàm buoi_lop); ở đây chỉ tính lại để xem trước khi thầy đổi lịch.
// Quyền sửa do máy chủ kiểm (bảo mật theo dòng: chỉ tài khoản trong bảng "thay").
import { h, bao, hoi, THU } from './giao-dien.js';
import { layLopLich, luuLichLop, layBuoiLop, luuLichDoiNhieu, xoaLichDoiNhieu, luuDiemDanh, layHocSinhGon, layNoiDungLop, luuNoiDungLop, layMaBaiVeNha, layLoTrinh, luuLoTrinh, layLopCuaKhoa, tangSoBuoi } from './sb.js';
import { oNoiDung, moSuaNoiDung, baiChuaGan, daiLoTrinh } from './thay-lo-trinh.js';
import { ganBai, gon } from './lo-trinh.js';
import { veHomework } from './thay-homework.js';
import { vePractice, veExtraLop } from './thay-luyen-them.js';
import { veTrenLop } from './thay-tren-lop.js';
import { oAnh } from './avatar.js';

export const TRANG_THAI = [
  ['Có mặt', 'co'], ['Muộn', 'muon'], ['Có phép', 'phep'], ['Không phép', 'vang'],
];
const LOP_TT = Object.fromEntries(TRANG_THAI);
const CHU_TT = { 'Có mặt': '', Muộn: 'M', 'Có phép': 'P', 'Không phép': 'K' };
const THU_NGAN = [[1, 'T2'], [2, 'T3'], [3, 'T4'], [4, 'T5'], [5, 'T6'], [6, 'T7'], [7, 'CN']];

const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
export const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const ngayDate = (s) => new Date(s + 'T12:00:00');
const hai = (n) => String(n).padStart(2, '0');
const isoChuoi = (d) => d.getFullYear() + '-' + hai(d.getMonth() + 1) + '-' + hai(d.getDate());
const congNgay = (s, n) => { const d = ngayDate(s); d.setDate(d.getDate() + n); return isoChuoi(d); };
const thuIso = (s) => ngayDate(s).getDay() || 7;
/** "Thứ Ba 08/12" (thêm năm nếu khác năm nay) */
export function tenNgay(s, coNam) {
  const d = ngayDate(s);
  const nam = coNam || d.getFullYear() !== ngayDate(homNay()).getFullYear() ? '/' + d.getFullYear() : '';
  return THU[d.getDay()] + ' ' + hai(d.getDate()) + '/' + hai(d.getMonth() + 1) + nam;
}
const gio = (t) => (t ? String(t).slice(0, 5) : '');
const khungGio_ = (b) => (b.gio_vao ? gio(b.gio_vao) + (b.gio_tan ? '–' + gio(b.gio_tan) : '') : '');

const phut = (t) => { const [a, b] = gio(t).split(':').map(Number); return a * 60 + b; };
const congPhut = (t, n) => { const m = ((phut(t) + n) % 1440 + 1440) % 1440; return hai(Math.floor(m / 60)) + ':' + hai(m % 60); };
/** Giờ vào / tan thường lệ của một thứ (1 = Thứ Hai … 7 = Chủ nhật): giờ riêng của thứ đó, nếu không có thì giờ chung */
export function gioCuaThu(lop, thu) {
  const g = (lop.gio_thu || {})[String(thu)];
  return [gio((g && g[0]) || lop.gio_vao) || null, gio((g && g[1]) || lop.gio_tan) || null];
}
// Dấu đầu dòng Lý do của buổi nghỉ do web tự tạo khi dời một buổi (để Bỏ dạy bù biết mà xóa kèm). Không hiện cho thầy.
const TU_LUI = '(tự lùi) ';
export const boDauTuLui = (s) => (s || '').startsWith(TU_LUI) ? s.slice(TU_LUI.length) : (s || '');

/** Hộp lịch cần ghi khi sửa một buổi: dòng của chính buổi đó + các ô lịch từ sau ngày gốc đến hết ngày mới
 *  cho nghỉ, để các buổi sau tự lùi xuống các ngày học kế tiếp. Dời lên sớm hơn thì không ai phải lùi. */
function luiTheo(lop, b, moi, doiCu) {
  const ds = [moi];
  if (!moi.ngay_moi || moi.ngay_moi <= b.ngay_goc) return ds;
  const daCo = new Set((doiCu || []).filter((d) => d.ngay_goc !== b.ngay_goc).map((d) => d.ngay_goc));
  const lyDo = TU_LUI + 'buổi ' + b.so + ' dời sang ' + tenNgay(moi.ngay_moi, true);
  for (let d = congNgay(b.ngay_goc, 1); d <= moi.ngay_moi; d = congNgay(d, 1)) {
    if (!(lop.thu_hoc || []).includes(thuIso(d)) || daCo.has(d)) continue;
    ds.push({ ngay_goc: d, ngay_moi: null, ly_do: lyDo });
  }
  return ds;
}

/** Xếp buổi giống hàm buoi_lop trên máy chủ (chỉ để xem trước) */
export function xepBuoi(lop, doi) {
  if (!lop || !lop.bat_dau || !lop.so_buoi || !(lop.thu_hoc || []).length) return [];
  const theoNgay = Object.fromEntries((doi || []).map((x) => [x.ngay_goc, x]));
  const ds = [];
  let d = lop.bat_dau;
  for (let i = 0; ds.length < lop.so_buoi && i < 1500; i++, d = congNgay(d, 1)) {
    if (!lop.thu_hoc.includes(thuIso(d))) continue;
    const x = theoNgay[d], [vao, tan] = gioCuaThu(lop, thuIso(d));
    if (!x) ds.push({ ngay: d, ngay_goc: d, gio_vao: vao, gio_tan: tan, day_bu: false, doi_gio: false });
    else if (x.ngay_moi) {
      const v = x.gio_vao || vao;
      ds.push({ ngay: x.ngay_moi, ngay_goc: d, gio_vao: v, gio_tan: x.gio_tan || (x.gio_vao && vao && tan ? congPhut(x.gio_vao, phut(tan) - phut(vao)) : tan),
        day_bu: x.ngay_moi !== d, doi_gio: x.ngay_moi === d });
    }
  }
  return ds.sort((a, b) => (a.ngay < b.ngay ? -1 : a.ngay > b.ngay ? 1 : 0)).map((b, i) => ({ ...b, so: i + 1 }));
}

/** Tóm tắt điểm danh một buổi: "7 có mặt · 1 muộn · 1 có phép" */
function tomTat(ds) {
  const dem = {};
  ds.forEach((x) => { dem[x.trang_thai] = (dem[x.trang_thai] || 0) + 1; });
  return TRANG_THAI.filter(([t]) => dem[t]).map(([t]) => dem[t] + ' ' + t.toLowerCase()).join(' · ');
}
const coMat = (t) => t === 'Có mặt' || t === 'Muộn';

let L = null; // { ds lớp, chon, lop, buoi, doi, dd, hs, nd: nội dung từng buổi (null = chưa chạy SQL), rieng: lớp có lộ trình riêng, cungKhoa: các lớp cùng khóa, bai: mã bài về nhà }

export async function veLopThay(noi, maLop, ngayGoc) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải…'));
  try {
    const [ds, hs] = await Promise.all([layLopLich(), layHocSinhGon()]);
    const dangHoc = ds.filter((l) => l.dang_hoc);
    const chon = maLop && ds.some((l) => l.ma === maLop) ? maLop : (dangHoc[0] || ds[0] || {}).ma;
    if (!chon) { dat(noi, h('h1', { class: 'tieu-de-trang' }, 'My classes'), h('p', { class: 'trong' }, 'Chưa có lớp nào. Thầy thêm lớp ở trang My students trước nhé.')); return; }
    const lop = ds.find((l) => l.ma === chon);
    const [{ buoi, doi, dd }, r, bai] = await Promise.all([layBuoiLop(chon), layNoiDungLop(chon), lop.khoa ? layMaBaiVeNha(lop.khoa, chon).catch(() => []) : []]);
    const [chung, cungKhoa] = r && lop.khoa ? await Promise.all([layLoTrinh(lop.khoa), layLopCuaKhoa(lop.khoa)]) : [[], []];
    const nd = r && (r.rieng || chung);
    L = { ds, dangHoc, chon, lop, buoi, doi, dd, nd: nd && gon(nd), rieng: !!(r && r.rieng), cungKhoa, bai, hs: hs.filter((x) => x.dang_hoc) };
  } catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  if (ngayGoc === 'homework') return veHomework(noi, L.lop, dauLop('homework'));
  if (ngayGoc === 'practice') return vePractice(noi, L.lop, dauLop('practice'));
  if (ngayGoc === 'extra') return veExtraLop(noi, L.lop, dauLop('extra'));
  if (ngayGoc === 'tren-lop') return veTrenLop(noi, { lop: L.lop, buoi: L.buoi, nd: L.nd, hs: L.hs }, dauLop('tren-lop'));
  if (ngayGoc) return veDiemDanh(noi, ngayGoc);
  veLich(noi);
}

/** Đầu trang của lớp: tên lớp, chọn lớp, các tab Lịch học · Homework · In-class writing · Practice test · Extra practice. tab: '' | 'homework' | 'tren-lop' | 'practice' | 'extra' */
const TAB_LOP = [['', 'Lịch học'], ['homework', 'Homework'], ['tren-lop', 'In-class writing'], ['practice', 'Practice test'], ['extra', 'Extra practice']];
function dauLop(tab = '') {
  const { lop } = L, n = L.hs.filter((x) => x.lop === lop.ma).length, duoi = tab ? '/' + tab : '', goc = '#/thay/lop/' + encodeURIComponent(lop.ma);
  return [h('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px' },
    h('h1', { class: 'tieu-de-trang', style: 'margin:0;flex:1 1 auto' }, 'Lớp ' + lop.ma, ' ',
      h('span', { class: 'phu', style: 'font-size:20px' }, '· ' + [lop.khoa, n + ' học viên'].filter(Boolean).join(' · '))),
    h('div', { class: 'loc', role: 'group', 'aria-label': 'Chọn lớp' }, (L.dangHoc.some((l) => l.ma === lop.ma) ? L.dangHoc : L.dangHoc.concat(lop)).map((l) =>
      h('button', { type: 'button', 'aria-pressed': String(l.ma === lop.ma), onclick: () => { location.hash = '#/thay/lop/' + encodeURIComponent(l.ma) + duoi; } }, l.ma)))),
  h('nav', { class: 'lop-tab', 'aria-label': 'Trang của lớp' }, TAB_LOP.map(([k, chu]) => h('a', { href: goc + (k ? '/' + k : ''), 'aria-current': k === tab ? 'page' : null }, chu)))];
}

/* ===================== Lịch học + danh sách buổi ===================== */
function veLich(noi) {
  const { lop } = L;
  const hsLop = L.hs.filter((x) => x.lop === lop.ma);
  const ddTheoNgay = {};
  L.dd.forEach((x) => (ddTheoNgay[x.ngay_goc] = ddTheoNgay[x.ngay_goc] || []).push(x));
  const nay = homNay();
  const toi = L.buoi.find((b) => b.ngay >= nay);

  // ---------- Form lịch ----------
  const f = {
    batDau: h('input', { id: 'll-bat-dau', type: 'date', value: lop.bat_dau || '' }),
    soBuoi: h('input', { id: 'll-so', type: 'number', min: '1', max: '200', inputmode: 'numeric', value: lop.so_buoi || '', style: 'width:96px' }),
    thu: new Set(lop.thu_hoc || []),
    gio: {}, // thứ → [vào, tan]
  };
  (lop.thu_hoc || []).forEach((t) => { f.gio[t] = gioCuaThu(lop, t); });
  const khungGioThu = h('div', { class: 'gio-thu' });
  const veGioThu = () => {
    const ds = [...f.thu].sort();
    if (!ds.length) { dat(khungGioThu, h('span', { class: 'mo' }, 'Chọn thứ học để nhập giờ.')); return; }
    dat(khungGioThu, ds.map((t) => {
      const ten = THU[t % 7], g = f.gio[t];
      const vao = h('input', { type: 'time', id: 'll-vao-' + t, value: g[0] || '', 'aria-label': 'Giờ vào ' + ten, oninput: (e) => { g[0] = e.target.value; capNhatXem(); } });
      const tan = h('input', { type: 'time', value: g[1] || '', 'aria-label': 'Giờ tan ' + ten, oninput: (e) => { g[1] = e.target.value; capNhatXem(); } });
      return h('div', { class: 'dong-gio' }, h('label', { for: 'll-vao-' + t }, ten), vao, h('span', { 'aria-hidden': 'true' }, '–'), tan);
    }));
  };
  const xemTruoc = h('p', { class: 'phu', style: 'margin:0;font-size:14px', 'aria-live': 'polite' });
  const lichNhap = () => {
    const thu = [...f.thu].sort(), dau = f.gio[thu[0]] || [];
    return { bat_dau: f.batDau.value || null, thu_hoc: thu, so_buoi: parseInt(f.soBuoi.value, 10) || null,
      gio_vao: dau[0] || null, gio_tan: dau[1] || null, gio_thu: Object.fromEntries(thu.map((t) => [String(t), f.gio[t]])) };
  };
  const capNhatXem = () => {
    const x = lichNhap(), ds = xepBuoi(x, L.doi), nghi = L.doi.filter((d) => !d.ngay_moi).length;
    if (!x.bat_dau || !x.thu_hoc.length || !x.so_buoi) { dat(xemTruoc, 'Thầy nhập ngày bắt đầu, chọn thứ học và số buổi, web sẽ tự xếp ngày từng buổi.'); return; }
    dat(xemTruoc, 'Web tự xếp ' + x.so_buoi + ' buổi' + (nghi ? ', đã trừ ' + nghi + ' buổi nghỉ' : '') + ': ',
      h('b', null, 'buổi cuối ' + tenNgay(ds.at(-1).ngay, true)), '.');
  };
  const nutThu = THU_NGAN.map(([so, chu]) => h('button', { type: 'button', class: 'o-thu', 'aria-pressed': String(f.thu.has(so)), 'aria-label': THU[so % 7],
    onclick: (e) => {
      if (f.thu.has(so)) f.thu.delete(so);
      else { f.thu.add(so); if (!f.gio[so]) { const truoc = f.gio[[...f.thu].sort().find((t) => f.gio[t])]; f.gio[so] = truoc ? truoc.slice() : ['19:00', '21:00']; } }
      e.currentTarget.setAttribute('aria-pressed', String(f.thu.has(so))); veGioThu(); capNhatXem();
    } }, chu));
  [f.batDau, f.soBuoi].forEach((o) => o.addEventListener('input', capNhatXem));
  veGioThu(); capNhatXem();

  const nutLuu = h('button', { class: 'nut chinh', type: 'button', onclick: async () => {
    const x = lichNhap();
    if (!x.bat_dau || !x.thu_hoc.length || !x.so_buoi) { bao('Thầy nhập đủ ngày bắt đầu, thứ học và số buổi nhé.', 4); return; }
    for (const t of x.thu_hoc) {
      const [v, n] = x.gio_thu[String(t)] || [];
      if (!v || !n) { bao('Thầy nhập giờ vào và giờ tan cho ' + THU[t % 7] + ' nhé (dùng để tính hạn bài về nhà).', 5); return; }
      if (n <= v) { bao(THU[t % 7] + ': giờ tan phải sau giờ vào.', 4); return; }
    }
    if (x.so_buoi > 200) { bao('Số buổi tối đa 200.', 4); return; }
    const doiNgay = x.bat_dau !== lop.bat_dau || x.thu_hoc.join() !== (lop.thu_hoc || []).slice().sort().join();
    if (doiNgay && L.dd.length && !(await hoi({ tieuDe: 'Đổi ngày học?', noiDung: 'Lớp đã có điểm danh. Điểm danh gắn với ngày học cũ: buổi nào không còn rơi vào ngày đó sẽ không hiện điểm danh nữa (dữ liệu vẫn giữ, đổi lại lịch cũ là hiện lại).', co: 'Vẫn đổi' }))) return;
    nutLuu.disabled = true; nutLuu.textContent = 'Đang lưu…';
    try { await luuLichLop(lop.ma, x); bao('Đã lưu lịch lớp ' + lop.ma + '.', 3); await veLopThay(noi, lop.ma); }
    catch (e) { bao(e.message, 7); nutLuu.disabled = false; nutLuu.textContent = 'Lưu lịch'; }
  } }, 'Lưu lịch');

  const o = (id, chu, el) => h('div', { class: 'o' }, h('label', { for: id }, chu), el);
  const formLich = h('section', { class: 'the-phu', 'aria-labelledby': 'll-tieu', style: 'display:flex;flex-direction:column;gap:14px' },
    h('h2', { id: 'll-tieu', style: 'margin:0;font-size:17px' }, 'Lịch học'),
    h('div', { class: 'lich-form' },
      o('ll-bat-dau', 'Ngày bắt đầu', f.batDau),
      h('div', { class: 'o' }, h('span', { id: 'll-thu', class: 'nhan' }, 'Thứ học'), h('div', { role: 'group', 'aria-labelledby': 'll-thu', class: 'nhom-thu' }, nutThu)),
      o('ll-so', 'Số buổi', f.soBuoi)),
    h('div', { class: 'o' }, h('span', { class: 'nhan' }, 'Giờ học từng thứ'), khungGioThu),
    h('div', null, nutLuu),
    xemTruoc);

  // ---------- Danh sách buổi (chèn cả buổi nghỉ để thầy thấy) ----------
  const ngayCoBuoi = new Set(L.buoi.map((x) => x.ngay));
  const nghi = L.doi.filter((d) => !d.ngay_moi && !ngayCoBuoi.has(d.ngay_goc)).map((d) => ({ nghi: true, ...d, ngay: d.ngay_goc }));
  const dong = [...L.buoi.map((b) => ({ ...b })), ...nghi].sort((a, b) => (a.ngay < b.ngay ? -1 : a.ngay > b.ngay ? 1 : a.nghi ? -1 : 1));
  const nutNho = (chu, onclick, chinh) => h('button', { type: 'button', class: 'nut nho' + (chinh ? ' den' : ''), onclick }, chu);
  // ---------- Nội dung từng buổi ----------
  const coND = L.nd !== null;
  const gan = coND ? ganBai(L.nd, L.bai, lop.khoa) : null;
  const dungChung = coND && !L.rieng && !!lop.khoa;
  // caKhoa: sửa vào lộ trình chung (mọi lớp dùng chung đổi theo); không thì lưu thành lộ trình riêng của lớp
  const luuND = async (ds, themBuoi, caKhoa) => {
    if (caKhoa) { await luuLoTrinh(lop.khoa, ds); if (themBuoi) await tangSoBuoi(lop.ma, themBuoi); } else await luuNoiDungLop(lop.ma, ds, themBuoi);
    bao(caKhoa ? 'Đã lưu lộ trình chung ' + lop.khoa + '.' : ds ? 'Đã lưu lộ trình riêng của lớp ' + lop.ma + '.' : 'Lớp ' + lop.ma + ' đã dùng lộ trình chung.', 4); const y = window.scrollY; await veLopThay(noi, lop.ma); window.scrollTo(0, y);
  };
  const ngayBuoi = (i) => { const b = L.buoi[i]; return 'Buổi ' + (i + 1) + (b ? ', ' + tenNgay(b.ngay) : ''); };
  const suaND = (i) => moSuaNoiDung({ ds: L.nd, i, soBuoi: lop.so_buoi, tenBuoi: ngayBuoi, khoa: lop.khoa, dsBai: lop.khoa ? L.bai : null, luu: luuND,
    chonCho: dungChung ? { ma: lop.ma, lop: L.cungKhoa.filter((l) => !l.rieng) } : null });
  const thua = coND ? L.nd.slice(L.buoi.length) : [];

  const tbody = h('tbody', null, dong.map((b) => {
    if (b.nghi) {
      return h('tr', { class: 'nghi-buoi' },
        h('td', null, '—'), h('td', null, h('s', null, tenNgay(b.ngay))),
        h('td', { colspan: coND ? 2 : null }, h('span', { class: 'chip nghi' }, 'Nghỉ'), ' ', boDauTuLui(b.ly_do) || 'các buổi sau lùi theo lịch'),
        h('td', null, nutNho('Bỏ nghỉ', () => boDoi(noi, b, 'nghỉ'))));
    }
    const ds = ddTheoNgay[b.ngay_goc] || [];
    const laToi = toi && b.ngay_goc === toi.ngay_goc, daQua = b.ngay < nay, homnay = b.ngay === nay;
    const link = '#/thay/lop/' + encodeURIComponent(lop.ma) + '/' + b.ngay_goc;
    return h('tr', { class: laToi ? 'buoi-toi' : null },
      h('td', null, h('b', null, String(b.so))),
      h('td', null, h('div', { class: 'o-ngay' },
        h('span', { style: daQua ? 'color:var(--chu-phu)' : null }, tenNgay(b.ngay)),
        h('button', { type: 'button', class: 'nut nho', 'aria-label': 'Sửa ngày học buổi ' + b.so, onclick: () => moNghiDoi(noi, b, ds.length > 0) }, 'Sửa')),
        h('span', { class: 'mo', style: 'display:block' }, [khungGio_(b), b.day_bu ? 'dạy bù, thay ' + tenNgay(b.ngay_goc) : '', b.doi_gio ? 'đổi giờ' : '', laToi ? (homnay ? 'hôm nay' : 'buổi tới') : ''].filter(Boolean).join(' · '))),
      coND ? h('td', null, oNoiDung(L.nd[b.so - 1], gan.theoBuoi[b.so - 1], () => suaND(b.so - 1), b.so)) : null,
      h('td', null, ds.length ? h('a', { href: link }, tomTat(ds))
        : daQua || homnay ? h('a', { class: 'nut nho' + (homnay ? ' den' : ''), href: link }, daQua ? 'Chưa điểm danh' : 'Điểm danh')
          : h('span', { class: 'mo' }, 'chưa học')),
      h('td', null, b.day_bu ? nutNho('Bỏ dạy bù', () => boDoi(noi, b, 'dạy bù')) : b.doi_gio ? nutNho('Bỏ đổi giờ', () => boDoi(noi, b, 'đổi giờ')) : null));
  }));

  dat(noi, dauLop(),
    h('div', { class: 'lop-bo-cuc' },
      h('div', { class: 'lop-chinh' }, formLich,
        h('p', { class: 'dai-den', style: 'margin:0' }, h('b', null, 'Điểm danh:'), ' mặc định cả lớp Có mặt, thầy chỉ bấm em nào muộn hoặc vắng. Muộn vẫn tính là có mặt.'),
        coND && lop.khoa ? daiLoTrinh(lop, L.rieng, L.cungKhoa, L.nd, luuND) : null,
        L.buoi.length ? h('div', { class: 'bang-khung' }, h('table', { class: 'bang bang-buoi' },
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Buổi'), h('th', { scope: 'col' }, 'Ngày học'), coND ? h('th', { scope: 'col' }, 'Nội dung') : null, h('th', { scope: 'col' }, 'Điểm danh'), h('th', { scope: 'col' }, h('span', { class: 'an' }, 'Thao tác')))),
          tbody))
          : h('p', { class: 'trong' }, 'Lớp chưa có lịch. Thầy nhập lịch học ở trên rồi bấm Lưu lịch.'),
        !coND ? h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, 'Muốn ghi nội dung từng buổi, thầy chạy file SQL supabase/migrations/20261210000002_lo_trinh.sql trước nhé.') : [
          L.buoi.length && thua.length ? h('p', { class: 'nhac-email', style: 'margin:0' }, h('b', null, thua.length + ' nội dung chưa có ngày học'), ' vì lớp chỉ có ' + L.buoi.length + ' buổi: '
            + thua.slice(0, 3).map((x) => [(x.ma || []).join(' + '), x.ten].filter(Boolean).join(' · ')).join('; ') + (thua.length > 3 ? '…' : '') + '. Thầy tăng Số buổi ở trên' + (L.rieng ? ', hoặc bỏ bớt nội dung.' : ', hoặc tách lộ trình riêng nếu lớp này học ít buổi hơn.')) : null,
          baiChuaGan(gan.chuaGan)]),
      h('aside', { class: 'lop-phu' }, theChuyenCan(hsLop))));
}

/** Thẻ chuyên cần cả lớp + em cần để ý (vắng không phép từ 2 buổi) */
function theChuyenCan(hsLop) {
  const ma = new Set(hsLop.map((x) => x.ma_hs));
  const ngayBuoi = new Set(L.buoi.map((b) => b.ngay_goc));
  const ds = L.dd.filter((x) => ma.has(x.ma_hs) && ngayBuoi.has(x.ngay_goc));
  if (!ds.length) return h('section', { class: 'the-phu' }, h('h2', { class: 'tieu-the' }, 'Chuyên cần lớp'), h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, 'Chưa có buổi nào được điểm danh.'));
  const co = ds.filter((x) => coMat(x.trang_thai)).length, soBuoi = new Set(ds.map((x) => x.ngay_goc)).size;
  const vang = {};
  ds.filter((x) => x.trang_thai === 'Không phép').forEach((x) => (vang[x.ma_hs] = (vang[x.ma_hs] || 0) + 1));
  const deY = hsLop.filter((x) => (vang[x.ma_hs] || 0) >= 2).sort((a, b) => vang[b.ma_hs] - vang[a.ma_hs]);
  return [
    h('section', { class: 'the-phu', style: 'display:flex;flex-direction:column;gap:10px' },
      h('h2', { class: 'tieu-the' }, 'Chuyên cần lớp'),
      h('div', { style: 'display:flex;align-items:baseline;gap:10px' },
        h('span', { class: 'so', style: 'font-size:48px;line-height:1;color:var(--ok)' }, Math.round((co / ds.length) * 100) + '%'),
        h('span', { class: 'phu', style: 'font-size:14px' }, 'có mặt, ' + soBuoi + ' buổi đã điểm danh', h('br'), '(' + co + '/' + ds.length + ' lượt, tính cả đi muộn)')),
      chuGiai()),
    deY.length ? h('section', { class: 'the-phu de-y' }, h('h2', { style: 'margin:0 0 6px;font-size:16px' }, 'Cần để ý'),
      deY.map((x) => h('p', { style: 'margin:0 0 4px;font-size:14px' }, h('b', null, x.ho_ten), ' vắng không phép ' + vang[x.ma_hs] + ' buổi.'))) : null,
  ];
}
const chuGiai = () => h('div', { class: 'chu-giai' }, TRANG_THAI.map(([t, c]) => h('span', null, h('span', { class: 'cham ' + c, 'aria-hidden': 'true' }, CHU_TT[t]), t)));

async function boDoi(noi, b, kieu) {
  const [vao, tan] = gioCuaThu(L.lop, thuIso(b.ngay_goc));
  // Các buổi nghỉ web tự tạo lúc dời buổi này: xóa kèm để các buổi sau quay về lịch cũ.
  const keo = kieu === 'dạy bù'
    ? L.doi.filter((d) => !d.ngay_moi && (d.ly_do || '').startsWith(TU_LUI) && d.ngay_goc > b.ngay_goc && d.ngay_goc <= b.ngay).map((d) => d.ngay_goc) : [];
  const ok = await hoi({ tieuDe: kieu === 'nghỉ' ? 'Bỏ nghỉ ' + tenNgay(b.ngay_goc) + '?' : 'Bỏ ' + kieu + '?',
    noiDung: kieu === 'nghỉ' ? 'Lớp học lại vào ' + tenNgay(b.ngay_goc) + ', các buổi sau quay về lịch cũ.'
      : 'Buổi ' + b.so + ' quay về ' + tenNgay(b.ngay_goc) + (vao ? ', ' + vao + (tan ? '–' + tan : '') : '')
        + (keo.length ? '. Các buổi sau cũng quay về lịch cũ.' : '.'), co: 'Bỏ ' + kieu });
  if (!ok) return;
  try { await xoaLichDoiNhieu(L.lop.ma, keo.concat(b.ngay_goc)); bao('Đã cập nhật lịch.', 3); await veLopThay(noi, L.lop.ma); } catch (e) { bao(e.message, 6); }
}

/** Hộp Sửa buổi: nghỉ (lùi lịch) · chỉ đổi giờ · đổi sang ngày khác.
 *  daDiemDanh = buổi đã có điểm danh → không cho chọn Nghỉ (điểm danh gắn với ngày gốc, cho nghỉ là mất khỏi bảng). */
function moNghiDoi(noi, b, daDiemDanh) {
  const lop = L.lop;
  const chiDoiNgay = !!daDiemDanh || b.ngay < homNay();
  let kieu = chiDoiNgay ? 'bu' : 'nghi';
  const ngayBu = h('input', { type: 'date', id: 'nd-ngay', 'aria-label': 'Ngày học mới', value: b.ngay });
  const gioVao = h('input', { type: 'time', id: 'nd-vao', 'aria-label': 'Giờ vào', value: gio(b.gio_vao) });
  const gioTan = h('input', { type: 'time', id: 'nd-tan', 'aria-label': 'Giờ tan', value: gio(b.gio_tan) });
  const lyDo = h('input', { id: 'nd-ly-do', maxlength: '200', placeholder: 'VD: Thầy bận việc gia đình' });
  const ketQua = h('div', { class: 'xem-doi', 'aria-live': 'polite' });
  const khungNgay = h('div', { class: 'ngay-bu' }, ngayBu);
  const khungGio = h('div', { class: 'ngay-bu' }, h('span', { class: 'phu', style: 'font-size:14px;align-self:center' }, 'Giờ'), gioVao, h('span', { 'aria-hidden': 'true', style: 'align-self:center' }, '–'), gioTan);
  const thongTin = () => {
    if (kieu === 'nghi') return { ngay_goc: b.ngay_goc };
    if (!gioVao.value || !gioTan.value || gioTan.value <= gioVao.value) return null;
    if (kieu === 'gio') return { ngay_goc: b.ngay_goc, ngay_moi: b.ngay_goc, gio_vao: gioVao.value, gio_tan: gioTan.value };
    return ngayBu.value ? { ngay_goc: b.ngay_goc, ngay_moi: ngayBu.value, gio_vao: gioVao.value, gio_tan: gioTan.value } : null;
  };
  const capNhat = () => {
    khungNgay.hidden = kieu !== 'bu'; khungGio.hidden = kieu === 'nghi';
    [nhanNghi, nhanGio, nhanBu].forEach((x) => x.classList.toggle('chon', x.dataset.kieu === kieu));
    const moi = thongTin();
    if (!moi) {
      dat(ketQua, h('span', { class: 'mo' }, kieu === 'bu' && !ngayBu.value ? 'Thầy chọn ngày học mới.' : 'Thầy nhập giờ vào và giờ tan (giờ tan sau giờ vào).'));
      return;
    }
    const ghi = luiTheo(lop, b, moi, L.doi);
    const soLui = ghi.length - 1;
    const sau = xepBuoi(lop, L.doi.filter((d) => d.ngay_goc !== b.ngay_goc).concat(ghi));
    const cuoiCu = L.buoi.at(-1), cuoiMoi = sau.at(-1), buoiNay = sau.find((x) => x.so === b.so);
    const nayMoi = sau.find((x) => x.ngay_goc === b.ngay_goc); // buổi này sau khi đổi (buổi đánh số lại theo ngày)
    const khung = gioVao.value + '–' + gioTan.value;
    dat(ketQua, h('b', null, 'Web sẽ tự đổi:'), h('ul', null,
      kieu === 'nghi'
        ? [h('li', null, 'Buổi ' + b.so + ' thành ' + tenNgay(buoiNay.ngay) + ', các buổi sau lùi theo.'),
          cuoiCu && cuoiMoi && cuoiCu.ngay !== cuoiMoi.ngay ? h('li', null, 'Buổi cuối: ' + tenNgay(cuoiCu.ngay, true) + ' → ' + tenNgay(cuoiMoi.ngay, true) + '.') : null]
        : kieu === 'gio'
          ? [h('li', null, 'Buổi ' + b.so + ' vẫn học ' + tenNgay(b.ngay) + ', giờ ' + khungGio_(b) + ' → ' + khung + '.'), h('li', null, 'Các buổi khác giữ nguyên.')]
          : [h('li', null, 'Buổi ' + b.so + ': ' + tenNgay(b.ngay) + ' → ', h('b', null, tenNgay(ngayBu.value, true)), ', ' + khung + '.'),
            soLui ? h('li', null, 'Các buổi sau lùi theo: buổi ' + (b.so + 1) + ' ' + (sau.find((x) => x.so === b.so + 1) ? tenNgay(sau.find((x) => x.so === b.so + 1).ngay, true) : '—')
              + (cuoiCu && cuoiMoi && cuoiCu.ngay !== cuoiMoi.ngay ? ', buổi cuối ' + tenNgay(cuoiCu.ngay, true) + ' → ' + tenNgay(cuoiMoi.ngay, true) : '') + '.')
              : h('li', null, 'Các buổi sau giữ nguyên ngày (ngày mới vẫn trước buổi kế tiếp).'),
            soLui > 3 ? h('li', { class: 'canh-bao' }, 'Lớp sẽ nghỉ ' + soLui + ' buổi theo lịch cũ — thầy xem có đúng ý không.') : null],
      h('li', null, 'Hạn bài về nhà theo buổi sẽ đổi theo lịch mới.'),
      daDiemDanh ? h('li', null, 'Điểm danh của buổi này vẫn giữ nguyên.') : null,
      kieu === 'bu' && nayMoi && nayMoi.so !== b.so
        ? h('li', { class: 'canh-bao' }, 'Buổi này thành buổi ' + nayMoi.so + ' (web đánh số theo ngày học), nên nội dung các buổi sẽ dịch theo.') : null));
  };
  const radio = (gt, chu, phu) => {
    const r = h('input', { type: 'radio', name: 'nd-kieu', value: gt, checked: gt === kieu, onchange: () => { kieu = gt; capNhat(); } });
    return h('label', { class: 'chon-doi', 'data-kieu': gt }, r, h('span', null, h('b', null, chu), h('br'), h('span', { class: 'phu' }, phu)));
  };
  const nhanNghi = radio('nghi', 'Nghỉ, lùi theo lịch', daDiemDanh ? 'Buổi này đã điểm danh nên không cho nghỉ. Thầy xóa điểm danh trước nếu thật sự muốn bỏ buổi này.' : 'Buổi này và các buổi sau lùi sang các ngày học kế tiếp.');
  const nhanGio = radio('gio', 'Chỉ đổi giờ', 'Vẫn học đúng ngày, khác giờ. Các buổi khác giữ nguyên.');
  const nhanBu = radio('bu', 'Đổi sang ngày khác', 'Buổi này sang ngày thầy chọn (dạy bù, học sớm, sửa ngày ghi nhầm). Các buổi sau tự lùi xuống các ngày học kế tiếp.');
  if (daDiemDanh) { nhanNghi.classList.add('khoa'); nhanNghi.querySelector('input').disabled = true; }
  [ngayBu, gioVao, gioTan].forEach((o) => o.addEventListener('input', capNhat));

  const dong = () => { nen.remove(); document.removeEventListener('keydown', phim); };
  const phim = (e) => { if (e.key === 'Escape') dong(); };
  const nutCo = h('button', { class: 'nut chinh', type: 'button', onclick: async () => {
    const moi = thongTin();
    if (!moi) { bao(kieu === 'bu' && !ngayBu.value ? 'Thầy chọn ngày học mới nhé.' : 'Thầy nhập giờ vào và giờ tan (giờ tan sau giờ vào) nhé.', 4); return; }
    nutCo.disabled = true;
    try {
      const ghi = luiTheo(lop, b, { ...moi, ly_do: lyDo.value.trim() }, L.doi);
      await luuLichDoiNhieu(lop.ma, ghi);
      dong();
      bao(kieu === 'nghi' ? 'Đã cho nghỉ buổi ' + b.so + '.' : kieu === 'gio' ? 'Đã đổi giờ buổi ' + b.so + ' thành ' + moi.gio_vao + '–' + moi.gio_tan + '.'
        : 'Đã đổi buổi ' + b.so + ' sang ' + tenNgay(moi.ngay_moi, true) + (ghi.length > 1 ? ', các buổi sau đã lùi theo.' : '.'), 4);
      await veLopThay(noi, lop.ma);
    } catch (e) { bao(e.message, 6); nutCo.disabled = false; }
  } }, 'Lưu');
  const nen = h('div', { class: 'hop-nen', onclick: (e) => { if (e.target === nen) dong(); } },
    h('div', { class: 'hop hop-nghi', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'nd-tieu' },
      h('h2', { id: 'nd-tieu' }, 'Sửa buổi ' + b.so),
      h('p', { class: 'phu' }, tenNgay(b.ngay) + (khungGio_(b) ? ' · ' + khungGio_(b) : '')),
      h('fieldset', { class: 'nhom-doi' }, h('legend', { class: 'an' }, 'Cách xử lý'), nhanNghi, nhanGio, nhanBu, khungNgay, khungGio),
      h('div', { class: 'o' }, h('label', { for: 'nd-ly-do' }, 'Lý do (không bắt buộc)'), lyDo),
      ketQua,
      h('div', { class: 'hop-nut' }, h('button', { class: 'nut', type: 'button', onclick: dong }, 'Thôi'), nutCo)));
  document.body.append(nen); document.addEventListener('keydown', phim);
  capNhat();
  (chiDoiNgay ? nhanBu : nhanNghi).querySelector('input').focus();
}

/* ===================== Điểm danh một buổi ===================== */
function veDiemDanh(noi, ngayGoc) {
  const { lop } = L;
  const b = L.buoi.find((x) => x.ngay_goc === ngayGoc);
  const quay = h('a', { href: '#/thay/lop/' + encodeURIComponent(lop.ma), style: 'font-size:14px' }, '← Lớp ' + lop.ma);
  if (!b) { dat(noi, quay, h('p', { class: 'trong', style: 'margin-top:16px' }, 'Không tìm thấy buổi này trong lịch lớp (có thể lịch vừa đổi).')); return; }
  const daCo = Object.fromEntries(L.dd.filter((x) => x.ngay_goc === ngayGoc).map((x) => [x.ma_hs, x]));
  const tenHS = Object.fromEntries(L.hs.map((x) => [x.ma_hs, x]));
  // Học viên đang học lớp này + em đã có điểm danh buổi này nhưng đã chuyển lớp
  const ds = L.hs.filter((x) => x.lop === lop.ma).concat(Object.keys(daCo).filter((m) => !L.hs.some((x) => x.ma_hs === m && x.lop === lop.ma))
    .map((m) => ({ ...(tenHS[m] || { ma_hs: m, ho_ten: m }), daChuyen: true })));
  const buoiTruoc = L.buoi.filter((x) => x.so <= b.so);
  const ddTheoHS = {};
  L.dd.forEach((x) => ((ddTheoHS[x.ma_hs] = ddTheoHS[x.ma_hs] || {})[x.ngay_goc] = x.trang_thai));

  const hang = ds.map((hs) => ({ hs, tt: (daCo[hs.ma_hs] || {}).trang_thai || 'Có mặt', ghiChu: (daCo[hs.ma_hs] || {}).ghi_chu || '' }));
  const demEl = h('div', { class: 'dem-tt', 'aria-live': 'polite' });
  const veDem = () => {
    const dem = {};
    hang.forEach((r) => (dem[r.tt] = (dem[r.tt] || 0) + 1));
    dat(demEl, TRANG_THAI.map(([t, c]) => h('span', { class: 'chip-tt ' + c }, (dem[t] || 0) + ' ' + t.toLowerCase())));
  };
  const lichSu = (r) => {
    const cu = ddTheoHS[r.hs.ma_hs] || {};
    const o = buoiTruoc.map((x) => {
      const t = x.ngay_goc === ngayGoc ? r.tt : cu[x.ngay_goc];
      return h('span', { class: 'cham ' + (t ? LOP_TT[t] : 'chua'), title: 'Buổi ' + x.so + ': ' + (t || 'chưa điểm danh') }, t ? CHU_TT[t] : '');
    });
    const daDD = buoiTruoc.filter((x) => x.ngay_goc === ngayGoc || cu[x.ngay_goc]);
    const co = daDD.filter((x) => coMat(x.ngay_goc === ngayGoc ? r.tt : cu[x.ngay_goc])).length;
    const vang = daDD.filter((x) => (x.ngay_goc === ngayGoc ? r.tt : cu[x.ngay_goc]) === 'Không phép').length;
    return [h('span', { class: 'hang-cham', role: 'img', 'aria-label': 'Có mặt ' + co + ' trên ' + daDD.length + ' buổi đã điểm danh' }, o),
      h('span', { class: vang >= 2 ? 'mo canh' : 'mo' }, co + '/' + daDD.length + (vang >= 2 ? ' · vắng ' + vang + ' buổi' : ''))];
  };

  const ul = h('ul', { class: 'ds-dd' });
  const veHang = (r, li) => {
    const ghi = h('input', { class: 'ghi-dd', value: r.ghiChu, maxlength: '200', placeholder: 'Ghi chú (nếu có)', 'aria-label': 'Ghi chú cho ' + r.hs.ho_ten, oninput: (e) => { r.ghiChu = e.target.value; } });
    dat(li,
      h('span', { class: 'ten-dd' }, h('span', { class: 'anh-dong' }, oAnh(r.hs.ho_ten, r.hs.anh)),
        h('span', null, h('b', null, r.hs.ho_ten), h('span', { class: 'mo', style: 'display:block' }, r.hs.ma_hs + (r.hs.daChuyen ? ' · đã chuyển lớp' : '')))),
      h('div', { class: 'nhom-tt', role: 'group', 'aria-label': 'Điểm danh ' + r.hs.ho_ten }, TRANG_THAI.map(([t, c]) =>
        h('button', { type: 'button', class: 'nut-tt ' + c, 'aria-pressed': String(r.tt === t), onclick: () => { r.tt = t; veHang(r, li); veDem(); if (t !== 'Có mặt') setTimeout(() => li.querySelector('.ghi-dd').focus()); } }, t))),
      h('span', { class: 'cot-lich-su' }, lichSu(r)),
      r.tt !== 'Có mặt' || r.ghiChu ? h('span', { class: 'o-ghi' }, ghi) : null);
    li.className = 'dd-' + LOP_TT[r.tt];
  };
  hang.forEach((r) => { const li = h('li'); veHang(r, li); ul.append(li); });
  veDem();

  const lanCuoi = Object.values(daCo).map((x) => x.cap_nhat).sort().at(-1);
  const trangThaiLuu = h('span', { class: 'mo', style: 'font-size:13px' }, lanCuoi ? 'Lưu lần cuối ' + (() => { const d = new Date(new Date(lanCuoi).getTime() + 7 * 3600e3).toISOString(); return d.slice(11, 16) + ' ' + tenNgay(d.slice(0, 10)); })() : 'Buổi này chưa lưu điểm danh');
  const nutLuu = h('button', { class: 'nut chinh to', type: 'button', onclick: async () => {
    if (!hang.length) return;
    nutLuu.disabled = true; nutLuu.textContent = 'Đang lưu…';
    try {
      await luuDiemDanh(lop.ma, ngayGoc, hang.map((r) => ({ ma_hs: r.hs.ma_hs, trang_thai: r.tt, ghi_chu: r.ghiChu.trim() })));
      bao('Đã lưu điểm danh buổi ' + b.so + '.', 3);
      await veLopThay(noi, lop.ma, ngayGoc);
    } catch (e) { bao(e.message, 6); nutLuu.disabled = false; nutLuu.textContent = 'Lưu điểm danh'; }
  } }, 'Lưu điểm danh');

  const nay = homNay(), nd = (L.nd || [])[b.so - 1];
  dat(noi, quay,
    h('div', { style: 'display:flex;align-items:flex-end;gap:12px 20px;flex-wrap:wrap;margin:8px 0 14px' },
      h('div', { style: 'flex:1 1 auto' },
        h('h1', { class: 'tieu-de-trang', style: 'margin:0;line-height:1.1' }, 'Điểm danh buổi ' + b.so),
        h('p', { class: 'phu', style: 'margin:2px 0 0' }, [tenNgay(b.ngay), khungGio_(b), b.day_bu ? 'dạy bù' : '', b.ngay > nay ? 'chưa tới ngày học' : ''].filter(Boolean).join(' · ')),
        nd ? h('p', { style: 'margin:2px 0 0;font-weight:600' }, [(nd.ma || []).join(' + '), nd.ten || (nd.kt ? 'Kiểm tra' : '')].filter(Boolean).join(' · ')) : null),
      demEl),
    h('p', { class: 'dai-den' }, h('b', null, 'Mặc định cả lớp Có mặt.'), ' Thầy chỉ bấm em nào đi muộn hoặc vắng, rồi Lưu. Sửa lại được bất cứ lúc nào.'),
    !hang.length ? h('p', { class: 'trong' }, 'Lớp này chưa có học viên đang học.')
      : h('div', { class: 'bang-khung khung-dd' },
        h('div', { class: 'dau-dd', 'aria-hidden': 'true' }, h('span', null, 'Học viên'), h('span', null, 'Buổi ' + b.so), h('span', null, 'Buổi 1–' + b.so + ' · có mặt')),
        ul,
        h('div', { class: 'chan-dd' }, nutLuu, trangThaiLuu)),
    h('div', { style: 'margin-top:12px' }, chuGiai()));
}
