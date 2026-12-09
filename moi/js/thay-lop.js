// Trang thầy · Lớp học: lịch học của lớp, nghỉ / dạy bù, điểm danh từng buổi.
//   #/thay/lop                 → lớp đầu tiên đang học
//   #/thay/lop/<lớp>           → lịch học + danh sách buổi
//   #/thay/lop/<lớp>/<ngày gốc> → điểm danh một buổi
// Ngày từng buổi do máy chủ xếp (hàm buoi_lop); ở đây chỉ tính lại để xem trước khi thầy đổi lịch.
// Quyền sửa do máy chủ kiểm (bảo mật theo dòng: chỉ tài khoản trong bảng "thay").
import { h, bao, hoi, THU } from './giao-dien.js';
import { layLopLich, luuLichLop, layBuoiLop, luuLichDoi, xoaLichDoi, luuDiemDanh, layHocSinhGon } from './sb.js';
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
const khungGio = (b) => (b.gio_vao ? gio(b.gio_vao) + (b.gio_tan ? '–' + gio(b.gio_tan) : '') : '');

/** Xếp buổi giống hàm buoi_lop trên máy chủ (chỉ để xem trước) */
export function xepBuoi(lop, doi) {
  if (!lop || !lop.bat_dau || !lop.so_buoi || !(lop.thu_hoc || []).length) return [];
  const theoNgay = Object.fromEntries((doi || []).map((x) => [x.ngay_goc, x]));
  const ds = [];
  let d = lop.bat_dau;
  for (let i = 0; ds.length < lop.so_buoi && i < 1500; i++, d = congNgay(d, 1)) {
    if (!lop.thu_hoc.includes(thuIso(d))) continue;
    const x = theoNgay[d];
    if (!x) ds.push({ ngay: d, ngay_goc: d, gio_vao: lop.gio_vao, day_bu: false });
    else if (x.ngay_moi) ds.push({ ngay: x.ngay_moi, ngay_goc: d, gio_vao: x.gio_vao || lop.gio_vao, day_bu: true });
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

let L = null; // { ds lớp, chon, lop, buoi, doi, dd, hs }

export async function veLopThay(noi, maLop, ngayGoc) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải…'));
  try {
    const [ds, hs] = await Promise.all([layLopLich(), layHocSinhGon()]);
    const dangHoc = ds.filter((l) => l.dang_hoc);
    const chon = maLop && ds.some((l) => l.ma === maLop) ? maLop : (dangHoc[0] || ds[0] || {}).ma;
    if (!chon) { dat(noi, h('h1', { class: 'tieu-de-trang' }, 'Lớp học'), h('p', { class: 'trong' }, 'Chưa có lớp nào. Thầy thêm lớp ở trang Học viên trước nhé.')); return; }
    const { buoi, doi, dd } = await layBuoiLop(chon);
    L = { ds, dangHoc, chon, lop: ds.find((l) => l.ma === chon), buoi, doi, dd, hs: hs.filter((x) => x.dang_hoc) };
  } catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  if (ngayGoc) return veDiemDanh(noi, ngayGoc);
  veLich(noi);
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
    vao: h('input', { id: 'll-vao', type: 'time', value: gio(lop.gio_vao) }),
    tan: h('input', { id: 'll-tan', type: 'time', value: gio(lop.gio_tan) }),
    soBuoi: h('input', { id: 'll-so', type: 'number', min: '1', max: '200', inputmode: 'numeric', value: lop.so_buoi || '', style: 'width:96px' }),
    thu: new Set(lop.thu_hoc || []),
  };
  const xemTruoc = h('p', { class: 'phu', style: 'margin:0;font-size:14px', 'aria-live': 'polite' });
  const lichNhap = () => ({ bat_dau: f.batDau.value || null, thu_hoc: [...f.thu].sort(), gio_vao: f.vao.value || null, gio_tan: f.tan.value || null, so_buoi: parseInt(f.soBuoi.value, 10) || null });
  const capNhatXem = () => {
    const x = lichNhap(), ds = xepBuoi(x, L.doi), nghi = L.doi.filter((d) => !d.ngay_moi).length;
    if (!x.bat_dau || !x.thu_hoc.length || !x.so_buoi) { dat(xemTruoc, 'Thầy nhập ngày bắt đầu, chọn thứ học và số buổi, web sẽ tự xếp ngày từng buổi.'); return; }
    dat(xemTruoc, 'Web tự xếp ' + x.so_buoi + ' buổi' + (nghi ? ', đã trừ ' + nghi + ' buổi nghỉ' : '') + ': ',
      h('b', null, 'buổi cuối ' + tenNgay(ds.at(-1).ngay, true)), '.');
  };
  const nutThu = THU_NGAN.map(([so, chu]) => h('button', { type: 'button', class: 'o-thu', 'aria-pressed': String(f.thu.has(so)), 'aria-label': THU[so % 7],
    onclick: (e) => { f.thu.has(so) ? f.thu.delete(so) : f.thu.add(so); e.currentTarget.setAttribute('aria-pressed', String(f.thu.has(so))); capNhatXem(); } }, chu));
  [f.batDau, f.vao, f.tan, f.soBuoi].forEach((o) => o.addEventListener('input', capNhatXem));
  capNhatXem();

  const nutLuu = h('button', { class: 'nut chinh', type: 'button', onclick: async () => {
    const x = lichNhap();
    if (!x.bat_dau || !x.thu_hoc.length || !x.so_buoi) { bao('Thầy nhập đủ ngày bắt đầu, thứ học và số buổi nhé.', 4); return; }
    if (!x.gio_vao || !x.gio_tan) { bao('Thầy nhập giờ vào và giờ tan nhé (dùng để tính hạn bài về nhà).', 5); return; }
    if (x.gio_tan <= x.gio_vao) { bao('Giờ tan phải sau giờ vào.', 4); return; }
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
      o('ll-vao', 'Giờ vào', f.vao), o('ll-tan', 'Giờ tan', f.tan), o('ll-so', 'Số buổi', f.soBuoi), nutLuu),
    xemTruoc);

  // ---------- Danh sách buổi (chèn cả buổi nghỉ để thầy thấy) ----------
  const nghi = L.doi.filter((d) => !d.ngay_moi).map((d) => ({ nghi: true, ...d, ngay: d.ngay_goc }));
  const dong = [...L.buoi.map((b) => ({ ...b })), ...nghi].sort((a, b) => (a.ngay < b.ngay ? -1 : a.ngay > b.ngay ? 1 : a.nghi ? -1 : 1));
  const nutNho = (chu, onclick, chinh) => h('button', { type: 'button', class: 'nut nho' + (chinh ? ' den' : ''), onclick }, chu);
  const tbody = h('tbody', null, dong.map((b) => {
    if (b.nghi) {
      return h('tr', { class: 'nghi-buoi' },
        h('td', null, '—'), h('td', null, h('s', null, tenNgay(b.ngay))),
        h('td', null, h('span', { class: 'chip nghi' }, 'Nghỉ'), ' ', b.ly_do || 'các buổi sau lùi theo lịch'),
        h('td', null, nutNho('Bỏ nghỉ', () => boDoi(noi, b, 'nghỉ'))));
    }
    const ds = ddTheoNgay[b.ngay_goc] || [];
    const laToi = toi && b.ngay_goc === toi.ngay_goc, daQua = b.ngay < nay, homnay = b.ngay === nay;
    const link = '#/thay/lop/' + encodeURIComponent(lop.ma) + '/' + b.ngay_goc;
    return h('tr', { class: laToi ? 'buoi-toi' : null },
      h('td', null, h('b', null, String(b.so))),
      h('td', null, h('span', { style: daQua ? 'color:var(--chu-phu)' : null }, tenNgay(b.ngay)),
        h('span', { class: 'mo', style: 'display:block' }, [khungGio(b), b.day_bu ? 'dạy bù, thay ' + tenNgay(b.ngay_goc) : '', laToi ? (homnay ? 'hôm nay' : 'buổi tới') : ''].filter(Boolean).join(' · '))),
      h('td', null, ds.length ? h('a', { href: link }, tomTat(ds))
        : daQua || homnay ? h('a', { class: 'nut nho' + (homnay ? ' den' : ''), href: link }, daQua ? 'Chưa điểm danh' : 'Điểm danh')
          : h('span', { class: 'mo' }, 'chưa học')),
      h('td', null, b.day_bu ? nutNho('Bỏ dạy bù', () => boDoi(noi, b, 'dạy bù'))
        : !ds.length && !daQua ? nutNho('Nghỉ / dời', () => moNghiDoi(noi, b)) : null));
  }));

  dat(noi,
    h('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px' },
      h('h1', { class: 'tieu-de-trang', style: 'margin:0;flex:1 1 auto' }, 'Lớp ' + lop.ma, ' ',
        h('span', { class: 'phu', style: 'font-size:20px' }, '· ' + [lop.khoa, hsLop.length + ' học viên'].filter(Boolean).join(' · '))),
      h('div', { class: 'loc', role: 'group', 'aria-label': 'Chọn lớp' }, (L.dangHoc.some((l) => l.ma === lop.ma) ? L.dangHoc : L.dangHoc.concat(lop)).map((l) =>
        h('button', { type: 'button', 'aria-pressed': String(l.ma === lop.ma), onclick: () => { location.hash = '#/thay/lop/' + encodeURIComponent(l.ma); } }, l.ma)))),
    h('div', { class: 'lop-bo-cuc' },
      h('div', { class: 'lop-chinh' }, formLich,
        h('p', { class: 'dai-den', style: 'margin:0' }, h('b', null, 'Điểm danh:'), ' mặc định cả lớp Có mặt, thầy chỉ bấm em nào muộn hoặc vắng. Muộn vẫn tính là có mặt.'),
        L.buoi.length ? h('div', { class: 'bang-khung' }, h('table', { class: 'bang bang-buoi' },
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Buổi'), h('th', { scope: 'col' }, 'Ngày học'), h('th', { scope: 'col' }, 'Điểm danh'), h('th', { scope: 'col' }, h('span', { class: 'an' }, 'Thao tác')))),
          tbody))
          : h('p', { class: 'trong' }, 'Lớp chưa có lịch. Thầy nhập lịch học ở trên rồi bấm Lưu lịch.')),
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
  const ok = await hoi({ tieuDe: kieu === 'nghỉ' ? 'Bỏ nghỉ ' + tenNgay(b.ngay_goc) + '?' : 'Bỏ dạy bù?',
    noiDung: kieu === 'nghỉ' ? 'Lớp học lại vào ' + tenNgay(b.ngay_goc) + ', các buổi sau quay về lịch cũ.' : 'Buổi ' + b.so + ' quay về ngày ' + tenNgay(b.ngay_goc) + '.', co: kieu === 'nghỉ' ? 'Bỏ nghỉ' : 'Bỏ dạy bù' });
  if (!ok) return;
  try { await xoaLichDoi(L.lop.ma, b.ngay_goc); bao('Đã cập nhật lịch.', 3); await veLopThay(noi, L.lop.ma); } catch (e) { bao(e.message, 6); }
}

/** Hộp Nghỉ / dời một buổi */
function moNghiDoi(noi, b) {
  const lop = L.lop;
  let kieu = 'nghi';
  const ngayBu = h('input', { type: 'date', id: 'nd-ngay', 'aria-label': 'Ngày dạy bù', min: homNay() });
  const gioBu = h('input', { type: 'time', id: 'nd-gio', 'aria-label': 'Giờ vào buổi dạy bù', value: gio(lop.gio_vao) });
  const lyDo = h('input', { id: 'nd-ly-do', maxlength: '200', placeholder: 'VD: Thầy bận việc gia đình' });
  const ketQua = h('div', { class: 'xem-doi', 'aria-live': 'polite' });
  const capNhat = () => {
    const moi = kieu === 'nghi' ? { ngay_goc: b.ngay_goc } : ngayBu.value ? { ngay_goc: b.ngay_goc, ngay_moi: ngayBu.value, gio_vao: gioBu.value } : null;
    ngayBu.disabled = gioBu.disabled = kieu === 'nghi';
    nhanNghi.classList.toggle('chon', kieu === 'nghi'); nhanBu.classList.toggle('chon', kieu === 'bu');
    if (!moi) { dat(ketQua, h('span', { class: 'mo' }, 'Thầy chọn ngày dạy bù.')); return; }
    const sau = xepBuoi(lop, L.doi.filter((d) => d.ngay_goc !== b.ngay_goc).concat(moi));
    const cuoiCu = L.buoi.at(-1), cuoiMoi = sau.at(-1), buoiNay = sau.find((x) => x.so === b.so);
    dat(ketQua, h('b', null, 'Web sẽ tự đổi:'), h('ul', null,
      kieu === 'nghi'
        ? [h('li', null, 'Buổi ' + b.so + ' thành ' + tenNgay(buoiNay.ngay) + ', các buổi sau lùi theo.'),
          cuoiCu && cuoiMoi && cuoiCu.ngay !== cuoiMoi.ngay ? h('li', null, 'Buổi cuối: ' + tenNgay(cuoiCu.ngay, true) + ' → ' + tenNgay(cuoiMoi.ngay, true) + '.') : null]
        : [h('li', null, 'Buổi ' + b.so + ' học ' + tenNgay(ngayBu.value) + (gioBu.value ? ' lúc ' + gioBu.value : '') + '.'), h('li', null, 'Các buổi khác giữ nguyên ngày.')],
      h('li', null, 'Hạn bài về nhà theo buổi sẽ lùi theo lịch mới.')));
  };
  const radio = (gt, chu, phu) => {
    const r = h('input', { type: 'radio', name: 'nd-kieu', value: gt, checked: gt === kieu, onchange: () => { kieu = gt; capNhat(); } });
    return h('label', { class: 'chon-doi' }, r, h('span', null, h('b', null, chu), h('br'), h('span', { class: 'phu' }, phu)));
  };
  const nhanNghi = radio('nghi', 'Nghỉ, lùi theo lịch', 'Buổi này và các buổi sau lùi sang các ngày học kế tiếp.');
  const nhanBu = radio('bu', 'Dạy bù ngày khác', 'Chỉ buổi này đổi ngày, các buổi khác giữ nguyên.');
  [ngayBu, gioBu].forEach((o) => o.addEventListener('input', capNhat));

  const dong = () => { nen.remove(); document.removeEventListener('keydown', phim); };
  const phim = (e) => { if (e.key === 'Escape') dong(); };
  const nutCo = h('button', { class: 'nut chinh', type: 'button', onclick: async () => {
    if (kieu === 'bu' && !ngayBu.value) { bao('Thầy chọn ngày dạy bù nhé.', 4); ngayBu.focus(); return; }
    nutCo.disabled = true;
    try {
      await luuLichDoi(lop.ma, b.ngay_goc, kieu === 'bu' ? ngayBu.value : null, kieu === 'bu' ? gioBu.value : null, lyDo.value.trim());
      dong(); bao(kieu === 'nghi' ? 'Đã cho nghỉ buổi ' + b.so + '.' : 'Đã đổi buổi ' + b.so + ' sang ' + tenNgay(ngayBu.value) + '.', 4);
      await veLopThay(noi, lop.ma);
    } catch (e) { bao(e.message, 6); nutCo.disabled = false; }
  } }, 'Lưu');
  const nen = h('div', { class: 'hop-nen', onclick: (e) => { if (e.target === nen) dong(); } },
    h('div', { class: 'hop hop-nghi', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'nd-tieu' },
      h('h2', { id: 'nd-tieu' }, 'Nghỉ / dời buổi ' + b.so),
      h('p', { class: 'phu' }, tenNgay(b.ngay) + (khungGio(b) ? ' · ' + khungGio(b) : '')),
      h('fieldset', { class: 'nhom-doi' }, h('legend', { class: 'an' }, 'Cách xử lý'), nhanNghi, nhanBu,
        h('div', { class: 'ngay-bu' }, ngayBu, gioBu)),
      h('div', { class: 'o' }, h('label', { for: 'nd-ly-do' }, 'Lý do (không bắt buộc)'), lyDo),
      ketQua,
      h('div', { class: 'hop-nut' }, h('button', { class: 'nut', type: 'button', onclick: dong }, 'Thôi'), nutCo)));
  document.body.append(nen); document.addEventListener('keydown', phim);
  capNhat();
  nhanNghi.querySelector('input').focus();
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

  const nay = homNay();
  dat(noi, quay,
    h('div', { style: 'display:flex;align-items:flex-end;gap:12px 20px;flex-wrap:wrap;margin:8px 0 14px' },
      h('div', { style: 'flex:1 1 auto' },
        h('h1', { class: 'tieu-de-trang', style: 'margin:0;line-height:1.1' }, 'Điểm danh buổi ' + b.so),
        h('p', { class: 'phu', style: 'margin:2px 0 0' }, [tenNgay(b.ngay), khungGio(b), b.day_bu ? 'dạy bù' : '', b.ngay > nay ? 'chưa tới ngày học' : ''].filter(Boolean).join(' · '))),
      demEl),
    h('p', { class: 'dai-den' }, h('b', null, 'Mặc định cả lớp Có mặt.'), ' Thầy chỉ bấm em nào đi muộn hoặc vắng, rồi Lưu. Sửa lại được bất cứ lúc nào.'),
    !hang.length ? h('p', { class: 'trong' }, 'Lớp này chưa có học viên đang học.')
      : h('div', { class: 'bang-khung khung-dd' },
        h('div', { class: 'dau-dd', 'aria-hidden': 'true' }, h('span', null, 'Học viên'), h('span', null, 'Buổi ' + b.so), h('span', null, 'Buổi 1–' + b.so + ' · có mặt')),
        ul,
        h('div', { class: 'chan-dd' }, nutLuu, trangThaiLuu)),
    h('div', { style: 'margin-top:12px' }, chuGiai()));
}
