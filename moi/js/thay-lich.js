// Trang thầy · Lịch dạy (#/thay/lich hoặc #/thay/lich/<thứ Hai của tuần>):
// gộp mọi buổi của các lớp đang học (từ lịch lớp) với lịch khác thầy tự nhập, xem theo tuần.
// Báo khi hai lịch trùng giờ. Bấm buổi học → điểm danh buổi đó; bấm lịch riêng → sửa.
// Máy tính: lưới tuần; điện thoại: danh sách theo ngày.
import { h, bao, hoi, THU } from './giao-dien.js';
import { layLichDay, luuLichRieng, xoaLichRieng } from './sb.js';
import { homNay, tenNgay, gioCuaThu } from './thay-lop.js';

const MAU = [['#FFE3CF', '#8A3A00', '#FF7A1A'], ['#DDF2E7', '#1F6B47', '#1F8A5B'], ['#E3ECF8', '#1F4E8A', '#3D6FB8'],
  ['#F3E3F7', '#6B2A7A', '#9C4DB0'], ['#FBE3E1', '#8E2A22', '#C8372D'], ['#FFF0D6', '#7A5200', '#C98A00']];
const KIEU_RIENG = ['#EFEDEA', '#141414', '#4A4038'];
const CAO_GIO = 52; // px cho một giờ trên lưới
const THU_NGAN = [[1, 'T2'], [2, 'T3'], [3, 'T4'], [4, 'T5'], [5, 'T6'], [6, 'T7'], [7, 'CN']];

const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
const hai = (n) => String(n).padStart(2, '0');
const ngayDate = (s) => new Date(s + 'T12:00:00');
const iso = (d) => d.getFullYear() + '-' + hai(d.getMonth() + 1) + '-' + hai(d.getDate());
const cong = (s, n) => { const d = ngayDate(s); d.setDate(d.getDate() + n); return iso(d); };
const thuIso = (s) => ngayDate(s).getDay() || 7;
const thuHai = (s) => cong(s, 1 - thuIso(s));
const gio = (t) => (t ? String(t).slice(0, 5) : '');
const phut = (t) => { const [a, b] = gio(t).split(':').map(Number); return a * 60 + b; };
const ngan = (s) => { const d = ngayDate(s); return hai(d.getDate()) + '/' + hai(d.getMonth() + 1); };

let D = null; // { lop, buoi, nghi, rieng, mauLop }

export async function veLichDay(noi, tuan) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải…'));
  try {
    const d = await layLichDay();
    D = { ...d, mauLop: Object.fromEntries(d.lop.map((l, i) => [l.ma, MAU[i % MAU.length]])) };
  } catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  ve(noi, /^\d{4}-\d{2}-\d{2}$/.test(tuan || '') ? thuHai(tuan) : thuHai(homNay()));
}

/** Mọi việc trong một ngày: buổi học, buổi nghỉ, lịch riêng */
function viecTrongNgay(ngay) {
  const ds = [];
  D.buoi.filter((b) => b.ngay === ngay && b.gio_vao).forEach((b) => ds.push({
    loai: 'lop', lop: b.lop, bd: phut(b.gio_vao), kt: b.gio_tan ? phut(b.gio_tan) : phut(b.gio_vao) + 90,
    tieuDe: b.lop + ' · Buổi ' + b.so, phu: gio(b.gio_vao) + (b.gio_tan ? '–' + gio(b.gio_tan) : '') + (b.day_bu ? ' · dạy bù' : b.doi_gio ? ' · đổi giờ' : ''),
    link: '#/thay/lop/' + encodeURIComponent(b.lop) + '/' + b.ngay_goc }));
  D.nghi.filter((x) => x.ngay_goc === ngay).forEach((x) => {
    const l = D.lop.find((y) => y.ma === x.lop);
    if (!l) return;
    const [v, t] = gioCuaThu(l, thuIso(ngay));
    if (!v) return;
    ds.push({ loai: 'nghi', lop: x.lop, bd: phut(v), kt: t ? phut(t) : phut(v) + 90, tieuDe: x.lop + ' nghỉ', phu: x.ly_do || '', link: '#/thay/lop/' + encodeURIComponent(x.lop) });
  });
  D.rieng.forEach((r) => {
    const co = r.kieu === 'Một lần' ? r.ngay === ngay
      : (r.thu || []).includes(thuIso(ngay)) && (!r.tu_ngay || ngay >= r.tu_ngay) && (!r.den_ngay || ngay <= r.den_ngay);
    if (co) ds.push({ loai: 'rieng', r, bd: phut(r.gio_vao), kt: phut(r.gio_tan), tieuDe: r.ten, phu: gio(r.gio_vao) + '–' + gio(r.gio_tan) + (r.ghi_chu ? ' · ' + r.ghi_chu : '') });
  });
  ds.sort((a, b) => a.bd - b.bd || a.kt - b.kt);
  // Trùng giờ (không tính buổi nghỉ) + chia làn để khối không đè nhau
  const that = ds.filter((x) => x.loai !== 'nghi');
  that.forEach((a, i) => that.slice(i + 1).forEach((b) => { if (b.bd < a.kt && a.bd < b.kt) { a.trung = true; b.trung = true; } }));
  const lan = [];
  ds.forEach((x) => { let i = lan.findIndex((kt) => kt <= x.bd); if (i < 0) { i = lan.length; lan.push(0); } lan[i] = x.kt; x.lan = i; });
  ds.forEach((x) => { x.soLan = Math.max(1, ...ds.filter((y) => y.bd < x.kt && x.bd < y.kt).map((y) => y.lan + 1)); });
  return ds;
}

function mauViec(x) {
  if (x.loai === 'rieng') return KIEU_RIENG;
  return D.mauLop[x.lop] || MAU[0];
}

function ve(noi, tuan) {
  const nay = homNay();
  const ngay = [...Array(7)].map((_, i) => cong(tuan, i));
  const viec = Object.fromEntries(ngay.map((n) => [n, viecTrongNgay(n)]));
  const tatCa = Object.values(viec).flat();
  const gioDau = Math.min(7, ...tatCa.map((x) => Math.floor(x.bd / 60)));
  const gioCuoi = Math.max(22, ...tatCa.map((x) => Math.ceil(x.kt / 60)));
  const doi = (n) => { location.hash = '#/thay/lich/' + cong(tuan, n * 7); };

  // Trùng giờ trong tuần
  const trung = [];
  ngay.forEach((n) => {
    const ds = viec[n].filter((x) => x.loai !== 'nghi');
    ds.forEach((a, i) => ds.slice(i + 1).forEach((b) => { if (b.bd < a.kt && a.bd < b.kt) trung.push(tenNgay(n) + ': ' + a.tieuDe + ' (' + a.phu.split(' · ')[0] + ') và ' + b.tieuDe + ' (' + b.phu.split(' · ')[0] + ')'); }));
  });

  const khoiViec = (x) => {
    const [nen, chu, vien] = mauViec(x);
    const st = 'top:' + ((x.bd - gioDau * 60) / 60) * CAO_GIO + 'px;height:' + Math.max(26, ((x.kt - x.bd) / 60) * CAO_GIO - 3) + 'px;'
      + 'left:calc(' + (x.lan / x.soLan) * 100 + '% + 3px);width:calc(' + 100 / x.soLan + '% - 6px);'
      + 'background:' + nen + ';color:' + chu + ';border-left-color:' + vien;
    const noiDung = [h('b', null, x.tieuDe), h('span', null, x.phu)];
    const lop = 'khoi-viec ' + x.loai + (x.trung ? ' trung' : '');
    const nhan = x.tieuDe + ' · ' + x.phu + (x.trung ? ' · trùng giờ' : '');
    return x.loai === 'rieng'
      ? h('button', { type: 'button', class: lop, style: st, title: nhan, 'aria-label': nhan, onclick: () => moLichRieng(noi, tuan, x.r) }, noiDung)
      : h('a', { class: lop, style: st, href: x.link, title: nhan, 'aria-label': nhan }, noiDung);
  };

  const luoi = h('div', { class: 'luoi-tuan', style: '--so-gio:' + (gioCuoi - gioDau) + ';--cao-gio:' + CAO_GIO + 'px' },
    h('div', { class: 'o-goc' }),
    ngay.map((n) => h('div', { class: 'dau-ngay' + (n === nay ? ' nay' : '') }, h('span', null, THU[ngayDate(n).getDay()]), h('b', null, ngan(n)))),
    h('div', { class: 'cot-gio', 'aria-hidden': 'true' }, [...Array(gioCuoi - gioDau)].map((_, i) => h('span', null, hai(gioDau + i) + ':00'))),
    ngay.map((n) => h('div', { class: 'cot-ngay' + (n === nay ? ' nay' : ''), role: 'list', 'aria-label': tenNgay(n) },
      viec[n].map((x) => h('div', { role: 'listitem' }, khoiViec(x))))));

  const dsNgay = h('div', { class: 'ds-ngay' }, ngay.map((n) => h('section', { class: 'ngay-dt' + (n === nay ? ' nay' : '') },
    h('h3', null, tenNgay(n), n === nay ? h('span', { class: 'chip chua', style: 'margin-left:8px' }, 'hôm nay') : null),
    viec[n].length ? viec[n].map((x) => {
      const [nen, chu, vien] = mauViec(x);
      const st = 'background:' + nen + ';color:' + chu + ';border-left-color:' + vien;
      const nd = [h('b', null, x.tieuDe), h('span', null, x.phu), x.trung ? h('span', { class: 'chip sai' }, 'trùng giờ') : null];
      return x.loai === 'rieng' ? h('button', { type: 'button', class: 'dong-viec rieng', style: st, onclick: () => moLichRieng(noi, tuan, x.r) }, nd)
        : h('a', { class: 'dong-viec ' + x.loai, style: st, href: x.link }, nd);
    }) : h('p', { class: 'mo', style: 'margin:0' }, 'Trống'))));

  const soBuoi = tatCa.filter((x) => x.loai === 'lop').length, soRieng = tatCa.filter((x) => x.loai === 'rieng').length;
  const cuoiTuan = cong(tuan, 6);
  dat(noi,
    h('div', { class: 'dau-lich' },
      h('div', { style: 'flex:1 1 auto' },
        h('h1', { class: 'tieu-de-trang', style: 'margin:0' }, 'My schedule'),
        h('p', { class: 'phu', style: 'margin:2px 0 0' }, soBuoi + ' buổi học · ' + soRieng + ' lịch khác trong tuần')),
      h('div', { class: 'chuyen-tuan' },
        h('button', { type: 'button', class: 'nut nho', 'aria-label': 'Tuần trước', onclick: () => doi(-1) }, '‹'),
        h('b', null, ngan(tuan) + ' – ' + ngan(cuoiTuan) + '/' + ngayDate(cuoiTuan).getFullYear()),
        h('button', { type: 'button', class: 'nut nho', 'aria-label': 'Tuần sau', onclick: () => doi(1) }, '›'),
        tuan !== thuHai(nay) ? h('button', { type: 'button', class: 'nut nho', onclick: () => { location.hash = '#/thay/lich'; } }, 'Tuần này') : null),
      h('button', { type: 'button', class: 'nut chinh', onclick: () => moLichRieng(noi, tuan, null) }, '+ Thêm lịch khác')),
    trung.length ? h('div', { class: 'loi', role: 'status', style: 'margin-bottom:14px' }, h('b', null, 'Trùng giờ: '), trung.join(' · ')) : null,
    !D.lop.length ? h('p', { class: 'trong', style: 'margin-bottom:14px' }, 'Chưa có lớp nào có lịch học. Thầy nhập lịch ở ', h('a', { href: '#/thay/lop' }, 'My classes'), ' để buổi học tự hiện ở đây.') : null,
    h('div', { class: 'bang-khung khung-tuan' }, luoi),
    dsNgay,
    h('div', { class: 'chan-lich' },
      h('div', { class: 'chu-giai' }, D.lop.map((l) => h('span', null, h('span', { class: 'cham', style: 'background:' + D.mauLop[l.ma][2], 'aria-hidden': 'true' }), l.ma + (l.khoa ? ' · ' + l.khoa : ''))),
        h('span', null, h('span', { class: 'cham', style: 'background:' + KIEU_RIENG[2], 'aria-hidden': 'true' }), 'Lịch khác (chỉ thầy thấy)'),
        h('span', null, h('span', { class: 'cham', style: 'border:1px dashed #A99B8E', 'aria-hidden': 'true' }), 'Buổi nghỉ')),
      D.rieng.length ? h('section', { class: 'the-phu', style: 'margin-top:16px' },
        h('h2', { style: 'margin:0 0 8px;font-size:17px' }, 'Lịch khác của thầy'),
        h('ul', { class: 'ds-rieng' }, D.rieng.map((r) => h('li', null,
          h('span', { style: 'flex:1;min-width:0' }, h('b', null, r.ten), h('span', { class: 'phu', style: 'display:block;font-size:14px' }, moTaLap(r))),
          h('button', { type: 'button', class: 'nut nho', onclick: () => moLichRieng(noi, tuan, r) }, 'Sửa'))))) : null));
}

function moTaLap(r) {
  const khung = gio(r.gio_vao) + '–' + gio(r.gio_tan);
  if (r.kieu === 'Một lần') return tenNgay(r.ngay, true) + ' · ' + khung;
  const thu = THU_NGAN.filter(([s]) => (r.thu || []).includes(s)).map(([, c]) => c).join(', ');
  const han = [r.tu_ngay ? 'từ ' + ngan(r.tu_ngay) : '', r.den_ngay ? 'đến ' + tenNgay(r.den_ngay, true) : ''].filter(Boolean).join(' ');
  return 'Hằng tuần ' + thu + ' · ' + khung + (han ? ' · ' + han : '');
}

/** Hộp thêm / sửa lịch khác */
function moLichRieng(noi, tuan, r) {
  const v = r ? { ...r, thu: [...(r.thu || [])] } : { ten: '', ghi_chu: '', kieu: 'Hằng tuần', thu: [], tu_ngay: '', den_ngay: '', ngay: homNay(), gio_vao: '18:00', gio_tan: '20:00' };
  const ten = h('input', { id: 'lr-ten', maxlength: '80', value: v.ten, placeholder: 'VD: Lớp 6.5 ở IELTS Fighter, Họp giáo viên' });
  const ghiChu = h('input', { id: 'lr-ghi', maxlength: '300', value: v.ghi_chu || '', placeholder: 'VD: Phòng 302, cơ sở Lạch Tray' });
  const vao = h('input', { id: 'lr-vao', type: 'time', value: gio(v.gio_vao), 'aria-label': 'Giờ bắt đầu' });
  const tan = h('input', { type: 'time', value: gio(v.gio_tan), 'aria-label': 'Giờ kết thúc' });
  const tuNgay = h('input', { id: 'lr-tu', type: 'date', value: v.tu_ngay || '' });
  const denNgay = h('input', { id: 'lr-den', type: 'date', value: v.den_ngay || '' });
  const ngayMot = h('input', { id: 'lr-ngay', type: 'date', value: v.ngay || '' });
  const thu = new Set(v.thu);
  const nutThu = THU_NGAN.map(([s, c]) => h('button', { type: 'button', class: 'o-thu', 'aria-pressed': String(thu.has(s)), 'aria-label': THU[s % 7],
    onclick: (e) => { thu.has(s) ? thu.delete(s) : thu.add(s); e.currentTarget.setAttribute('aria-pressed', String(thu.has(s))); } }, c));
  const phanTuan = h('div', { class: 'phan-lap' },
    h('div', { class: 'o' }, h('span', { class: 'nhan', id: 'lr-thu' }, 'Thứ'), h('div', { class: 'nhom-thu', role: 'group', 'aria-labelledby': 'lr-thu' }, nutThu)),
    h('div', { class: 'hang-o' }, h('div', { class: 'o' }, h('label', { for: 'lr-tu' }, 'Từ ngày (không bắt buộc)'), tuNgay),
      h('div', { class: 'o' }, h('label', { for: 'lr-den' }, 'Đến ngày (không bắt buộc)'), denNgay)));
  const phanMot = h('div', { class: 'o phan-lap' }, h('label', { for: 'lr-ngay' }, 'Ngày'), ngayMot);
  let kieu = v.kieu;
  const doiKieu = () => { phanTuan.hidden = kieu !== 'Hằng tuần'; phanMot.hidden = kieu !== 'Một lần'; nhomKieu.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === kieu))); };
  const nhomKieu = h('div', { class: 'loc', role: 'group', 'aria-label': 'Lặp lại' }, ['Hằng tuần', 'Một lần'].map((k) => h('button', { type: 'button', onclick: () => { kieu = k; doiKieu(); } }, k)));

  const dong = () => { nen.remove(); document.removeEventListener('keydown', phim); };
  const phim = (e) => { if (e.key === 'Escape') dong(); };
  const nutLuu = h('button', { class: 'nut chinh', type: 'button', onclick: async () => {
    const d = { id: r && r.id, ten: ten.value.trim().replace(/\s+/g, ' '), ghi_chu: ghiChu.value.trim(), kieu, thu: [...thu].sort(),
      tu_ngay: tuNgay.value, den_ngay: denNgay.value, ngay: ngayMot.value, gio_vao: vao.value, gio_tan: tan.value };
    if (!d.ten) { bao('Thầy đặt tên cho lịch nhé.', 4); ten.focus(); return; }
    if (!d.gio_vao || !d.gio_tan || d.gio_tan <= d.gio_vao) { bao('Giờ kết thúc phải sau giờ bắt đầu.', 4); return; }
    if (kieu === 'Hằng tuần' && !d.thu.length) { bao('Thầy chọn ít nhất một thứ.', 4); return; }
    if (kieu === 'Hằng tuần' && d.tu_ngay && d.den_ngay && d.den_ngay < d.tu_ngay) { bao('"Đến ngày" phải sau "Từ ngày".', 4); return; }
    if (kieu === 'Một lần' && !d.ngay) { bao('Thầy chọn ngày nhé.', 4); return; }
    nutLuu.disabled = true;
    try {
      await luuLichRieng(d); dong(); bao('Đã lưu "' + d.ten + '".', 3);
      await veLichDay(noi, kieu === 'Một lần' && !r ? d.ngay : tuan);
    } catch (e) { bao(e.message, 6); nutLuu.disabled = false; }
  } }, 'Lưu');
  const nutXoa = r ? h('button', { class: 'nut', type: 'button', style: 'margin-right:auto;color:var(--sai)', onclick: async () => {
    if (!(await hoi({ tieuDe: 'Xóa "' + r.ten + '"?', noiDung: r.kieu === 'Hằng tuần' ? 'Xóa cả lịch lặp hằng tuần này.' : '', co: 'Xóa' }))) return;
    try { await xoaLichRieng(r.id); dong(); bao('Đã xóa.', 3); await veLichDay(noi, tuan); } catch (e) { bao(e.message, 6); }
  } }, 'Xóa') : null;
  const nen = h('div', { class: 'hop-nen', onclick: (e) => { if (e.target === nen) dong(); } },
    h('div', { class: 'hop hop-nghi', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'lr-tieu' },
      h('h2', { id: 'lr-tieu' }, r ? 'Sửa lịch khác' : 'Thêm lịch khác'),
      h('p', { class: 'phu', style: 'font-size:14px' }, 'Lịch dạy ở nơi khác, buổi họp, chấm thi… Chỉ thầy thấy, học viên không thấy.'),
      h('div', { class: 'o' }, h('label', { for: 'lr-ten' }, 'Tên'), ten),
      nhomKieu, phanTuan, phanMot,
      h('div', { class: 'o' }, h('label', { for: 'lr-vao' }, 'Giờ'), h('div', { class: 'ngay-bu', style: 'padding-left:0' }, vao, h('span', { 'aria-hidden': 'true', style: 'align-self:center' }, '–'), tan)),
      h('div', { class: 'o' }, h('label', { for: 'lr-ghi' }, 'Ghi chú (không bắt buộc)'), ghiChu),
      h('div', { class: 'hop-nut' }, nutXoa, h('button', { class: 'nut', type: 'button', onclick: dong }, 'Thôi'), nutLuu)));
  document.body.append(nen); document.addEventListener('keydown', phim);
  doiKieu(); ten.focus();
}
