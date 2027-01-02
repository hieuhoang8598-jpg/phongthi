// Sales → Leads: kết quả test đầu vào + nhận xét + lộ trình tư vấn, và bản PDF A4 gửi phụ huynh.
//   #/thay/leads/test/<id> (nhập) · /leads/phieu/<id> (PDF)
import { h, bao } from './giao-dien.js';
import { luuLead, layGoiHoc, layKhoaHoc, layLoTrinh, layCaiDat } from './sb.js';
import { oDiem, docODiem, docSo, hopLeBand } from './thay-ho-so.js';
import { o, nutLuu, lam, oLoi, oTien } from './thay-hoc-phi.js';
import { boDau, dong, docTien } from './hoc-phi.js';
import { MOC_MAC_DINH } from './hanh-trinh.js';
import { KHOA } from './cau-hinh.js';
import { nhomModule, soMod as demMod, locBuoi, bo as boBuoi } from './lo-trinh.js';
import { oNoiDung, moSuaNoiDung, dongModule } from './thay-lo-trinh.js';

const BUOC = ['Mới', 'Đã tư vấn', 'Hẹn test', 'Đã test'];
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), ng = (d) => d.split('-').reverse().join('/');
/** Mô tả ngắn từng khóa theo Brand guide; thầy sửa được trên từng phiếu */
const MO_TA = { 'Nhóm lửa': 'Xây nền ngữ pháp, ngữ âm và từ vựng.', 'Thắp lửa': 'Học từng kỹ năng Nghe, Đọc, Viết, Nói từ những bài nhỏ nhất, tối đa thực hành.', 'Bùng cháy': 'Luyện và chữa đề, giữ năng lực ổn định, vững tâm lý trước khi thi.' };
export const oaCua = (d) => { const b = ['l', 'r', 'w', 's']; return d && !d.nen && b.every((k) => d[k] != null) ? Math.floor(b.reduce((s, k) => s + d[k], 0) / 4 * 2 + .5) / 2 : null; };
export const coDiem = (d) => !!d && Object.values(d).some((v) => typeof v === 'number');

/** Chặng lớp 1-1 thì thầy tự soạn lộ trình; lớp nhóm thì lấy theo Roadmap. Thầy chuyển tay được. */
export const tuSoan = (c) => (c && typeof c.tu_soan === 'boolean' ? c.tu_soan : /1\s*[-–—]?\s*1/.test((c && c.hinh_thuc) || ''));

export const NX_IELTS = ['Listening', 'Reading', 'Writing', 'Speaking', 'Overall'];
export const NX_NEN = ['Ngữ pháp', 'Ngữ âm', 'Từ vựng', 'Overall'];
/** Tách nhận xét thành từng phần theo dòng "Listening: …". Chữ không thuộc phần nào dồn vào Overall. */
export function tachNhanXet(chu, nhan) {
  const ra = {}; let dang = null, du = [];
  String(chu || '').split('\n').forEach((d) => {
    const k = nhan.find((x) => new RegExp('^\\s*' + x + '\\s*:', 'i').test(d));
    if (k) { dang = k; ra[k] = d.replace(new RegExp('^\\s*' + k + '\\s*:\\s*', 'i'), ''); }
    else if (dang) ra[dang] += '\n' + d;
    else du.push(d);
  });
  const con = du.join('\n').trim();
  if (con) ra.Overall = (ra.Overall ? ra.Overall.trim() + '\n' : '') + con;
  nhan.forEach((k) => { ra[k] = (ra[k] || '').trim(); });
  return ra;
}
/** Ghép lại thành một đoạn để lưu vào nhan_xet (hồ sơ học viên vẫn đọc được) */
export const ghepNhanXet = (v, nhan) => nhan.map((k) => (v[k] || '').trim() ? k + ': ' + v[k].trim() : null).filter(Boolean).join('\n');

/** Số tuần học của một chặng (theo số buổi và số buổi mỗi tuần) */
export const tuanChang = (c) => (c.buoi && c.buoi_tuan ? Math.ceil(c.buoi / c.buoi_tuan) : null);
/** Ngày dự kiến học xong: ngày bắt đầu + số tuần, trừ 1 ngày */
export function ngayXong(c) {
  const t = tuanChang(c);
  if (!c.bat_dau || !t) return '';
  const d = new Date(c.bat_dau + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + t * 7 - 1);
  return d.toISOString().slice(0, 10);
}
/** Chặng có gì để in khối Tổng quan không */
export const coTongQuan = (c) => !!(c.buoi || c.phut || c.buoi_tuan || c.bat_dau);

/** Học phí của một chặng: số buổi × đơn giá; thiếu một trong hai thì null (không in học phí) */
export const phiChang = (c) => (c.buoi && c.don_gia ? c.buoi * c.don_gia : null);

async function mocKhoa() {
  const ds = await layKhoaHoc().catch(() => []);
  return Object.fromEntries(KHOA.map((k) => { const m = { ...MOC_MAC_DINH[k], ...Object.fromEntries(Object.entries(ds.find((x) => x.ten === k) || {}).filter(([, v]) => v != null)) }; return [k, m]; }));
}
const chuMoc = (m) => (m.mocBand != null ? 'Overall ' + Number(m.mocBand).toFixed(1) : m.mocNenTang != null ? 'Mỗi phần từ ' + m.mocNenTang + '/10' : '');
/** Gợi ý các chặng: test nền tảng → từ Nhóm lửa; có band → từ khóa đầu tiên có mốc cao hơn điểm hiện tại; dừng ở khóa chạm mục tiêu */
export function goiYKhoa(diem, mucTieu, moc) {
  const oa = oaCua(diem), i0 = diem && diem.nen ? 0 : oa == null ? 1 : KHOA.findIndex((k) => moc[k].mocBand != null && moc[k].mocBand > oa), dau = i0 < 0 ? KHOA.length - 1 : i0, ra = [];
  for (let i = dau; i < KHOA.length; i++) { ra.push(KHOA[i]); if (mucTieu != null && moc[KHOA[i]].mocBand != null && moc[KHOA[i]].mocBand >= mucTieu) break; }
  return ra;
}

export async function veTest(noi, l, veLai) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang mở…'));
  const goi = (await layGoiHoc().catch(() => [])).filter((g) => g.mo);
  const moc = await mocKhoa(), khungKhoa = Object.fromEntries(await Promise.all(KHOA.map(async (k) => [k, await layLoTrinh(k).catch(() => [])])));
  const soBuoi = Object.fromEntries(KHOA.map((k) => [k, khungKhoa[k].length || null]));
  const x = l.diem || {}, lt = l.lo_trinh || {}, loiE = oLoi();
  const ngay = h('input', { type: 'date', value: l.test_ngay || homNay() }), mt = h('input', { inputmode: 'decimal', autocomplete: 'off', placeholder: 'vd 6.5', value: l.muc_tieu ? l.muc_tieu.toFixed(1) : '' });
  const nen = h('input', { type: 'checkbox', checked: !!x.nen, onchange: () => { veDiem({}); veNX(null); } }), hop = h('div'), tong = h('p', { class: 'phu', 'aria-live': 'polite' });
  const veDiem = (gt) => { hop.replaceChildren(oDiem(nen.checked, gt, 'lt')); tinhOA(); };
  const docDiem = () => ([...hop.querySelectorAll('input')].some((i) => i.value.trim()) ? { nen: nen.checked, ...docODiem(hop, nen.checked, 'lt') } : {});
  const tinhOA = () => { let v = null; try { v = oaCua(docDiem()); } catch (e) { } tong.textContent = nen.checked ? '' : v == null ? 'Đủ 4 kỹ năng thì web tự tính Overall.' : 'Overall ' + v.toFixed(1); };
  hop.addEventListener('input', tinhOA); veDiem(x);
  // nhận xét tách theo từng kỹ năng; vẫn lưu chung vào nhan_xet dạng "Listening: …" để hồ sơ học viên đọc được
  const nhanCua = () => (nen.checked ? NX_NEN : NX_IELTS);
  const oNX = {}; [...NX_IELTS, ...NX_NEN].forEach((k) => { if (!oNX[k]) oNX[k] = h('textarea', { rows: '3', maxlength: '1000', placeholder: k === 'Overall' ? 'Nhận xét chung' : 'Nhận xét phần ' + k }); });
  const hopNX = h('div', { class: 'hp-luoi' });
  const veNX = (gt) => { const nhan = nhanCua(); nhan.forEach((k) => { if (gt) oNX[k].value = gt[k] || ''; }); hopNX.replaceChildren(...nhan.map((k) => o('nx-' + boDau(k).replace(/\s/g, ''), k, oNX[k], null, k === 'Overall'))); };
  veNX(tachNhanXet(l.nhan_xet, l.diem && l.diem.nen ? NX_NEN : NX_IELTS));
  const docNX = () => ghepNhanXet(Object.fromEntries(nhanCua().map((k) => [k, oNX[k].value])), nhanCua());
  const chonGoi = (g) => ({ hinh_thuc: g ? g.hinh_thuc : '', don_gia: (g && g.don_gia) || null });
  const chang = (k, ht) => ({ ...chonGoi(goi.find((g) => g.khoa === k && g.hinh_thuc === ht) || goi.find((g) => g.khoa === k)), khoa: k, buoi: soBuoi[k], dau_ra: chuMoc(moc[k]), noi_dung: MO_TA[k], buoi_tuan: lt.buoi_tuan || null });
  // lt.buoi_tuan là ô chung của bản cũ; từ 02/01/2027 mỗi chặng có lịch riêng
  let ds = (lt.chang || []).map((c) => ({ ...c, buoi_tuan: c.buoi_tuan || lt.buoi_tuan || null })); const hopC = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const tg = h('p', { class: 'phu' }), tgPhi = h('p', { style: 'font-weight:700' }), h1 = h('input', { type: 'date', value: lt.han1 || '', onchange: () => veTG() }), h2d = h('input', { type: 'date', value: lt.han2 || '', onchange: () => veTG() });
  const veTG = () => { const b = ds.reduce((s, c) => s + (Number(c.buoi) || 0), 0), t = ds.reduce((s, c) => s + (tuanChang(c) || 0), 0), du = ds.every((c) => tuanChang(c));
    tg.textContent = b ? 'Tổng ' + b + ' buổi' + (t && du ? ', khoảng ' + t + ' tuần.' : '. Nhập số buổi mỗi tuần ở từng chặng để ước tính thời gian.') : '';
    ds.forEach((c, i) => { const e = hopC.querySelector('#lc-p' + i); if (e) e.textContent = phiChang(c) ? dong(phiChang(c)) : 'không in học phí'; });
    const p = ds.map(phiChang); tgPhi.textContent = p.length && p.every((v) => v) ? 'Học phí cả lộ trình: ' + dong(p.reduce((a, v) => a + v, 0)) + '.' : ''; };
  /** Lịch học của một chặng: ngày bắt đầu, thời lượng, số buổi mỗi tuần → in thành khối Tổng quan */
  const khoiLich = (c, i) => {
    const bd = h('input', { type: 'date', value: c.bat_dau || '', oninput: (e) => { c.bat_dau = e.target.value || null; veLich(); } });
    const ph = h('input', { type: 'number', min: '15', max: '300', step: '5', inputmode: 'numeric', value: c.phut || '', placeholder: 'vd 90', oninput: (e) => { c.phut = Number(e.target.value) || null; veLich(); } });
    const bt = h('input', { type: 'number', min: '1', max: '14', inputmode: 'numeric', value: c.buoi_tuan || '', placeholder: 'vd 2', oninput: (e) => { c.buoi_tuan = Number(e.target.value) || null; veTG(); veLich(); } });
    const xem = h('p', { class: 'phu', style: 'margin:0', 'aria-live': 'polite' });
    const veLich = () => { const t = tuanChang(c), x = ngayXong(c);
      xem.textContent = [t ? 'Khoảng ' + t + ' tuần' : '', x ? 'dự kiến xong ' + ng(x) : '', c.buoi && c.phut ? 'tổng ' + (c.buoi * c.phut / 60).toFixed(1).replace('.0', '').replace('.', ',') + ' giờ học' : ''].filter(Boolean).join(' · '); };
    veLich(); lamMoiLich[i] = veLich;
    return h('div', { class: 'ld-lich' }, h('b', null, 'Lịch học của chặng này'),
      h('div', { class: 'hp-luoi' }, o('lc-bd' + i, 'Ngày bắt đầu', bd), o('lc-ph' + i, 'Thời lượng mỗi buổi (phút)', ph), o('lc-bt' + i, 'Số buổi mỗi tuần', bt)), xem);
  };
  /** Lưu lộ trình từng buổi của một chặng; số buổi của chặng đi theo nếu thầy chưa tự đặt khác */
  const luuBuoi = (c) => async (moiDs) => {
    const cu = (c.buoi_ds || []).length;
    c.buoi_ds = moiDs;
    if (!c.buoi || c.buoi === cu) c.buoi = moiDs.length || null;
    veC();
  };
  /** Khối "Lộ trình từng buổi" của một chặng: lấy từ Roadmap của khóa rồi sửa riêng cho khách này */
  const lamMoiLich = {};
  const khoiBuoi = (c, i) => (tuSoan(c) ? khoiTuSoan(c, i) : khoiRoadmap(c, i));

  /** Khung trắng cho lớp 1-1: từng khối (module) có tiêu đề, logic giảng dạy, mục tiêu; bên trong là từng buổi */
  const khoiTuSoan = (c, i) => {
    const hop = h('div', { class: 'ld-buoi' });
    const nutNho = (chu, lam) => h('button', { class: 'nut nho', type: 'button', onclick: lam }, chu);
    let truoc = (c.buoi_ds || []).length;
    const lamMoi = () => {
      const dsB = c.buoi_ds || (c.buoi_ds = []);
      if (!c.buoi || c.buoi === truoc) { c.buoi = dsB.length || null; const oB = document.getElementById('lc-b' + i); if (oB) oB.value = c.buoi || ''; }
      truoc = dsB.length; veTG(); if (lamMoiLich[i]) lamMoiLich[i]();
      const nhom = nhomModule(dsB);
      const datMod = (nh, k, v) => { const x = nh.ds[0].x; if (!x.mod) x.mod = { ten: '' }; x.mod[k] = v; };
      const oVan = (gt, dai, cho, lam) => { const t = h('textarea', { rows: '2', maxlength: String(dai), placeholder: cho }); t.value = gt || ''; t.addEventListener('input', (e) => lam(e.target.value)); return t; };
      const veKhoi = (nh, k) => {
        const m = nh.mod || {}, tu = nh.tu, dai = nh.ds.length;
        const ten = h('input', { value: m.ten || '', maxlength: '60', placeholder: 'VD Dám nghe', oninput: (e) => datMod(nh, 'ten', e.target.value) });
        const ng2 = h('input', { value: m.nguong || '', maxlength: '60', placeholder: 'VD 6.5 – 7.0 Listening', oninput: (e) => datMod(nh, 'nguong', e.target.value) });
        return h('div', { class: 'ld-khoi' },
          h('div', { class: 'hp-dong' }, h('b', null, 'Khối ' + (k + 1) + ' · ' + dai + ' buổi'),
            h('button', { class: 'nut-chu', type: 'button', onclick: () => { const a = c.buoi_ds.slice(); a.splice(tu, dai); c.buoi_ds = a; lamMoi(); } }, 'Xóa khối')),
          h('div', { class: 'hp-luoi' }, o('kh-t' + i + '-' + k, 'Tiêu đề khối', ten), o('kh-n' + i + '-' + k, 'Ngưỡng điểm mục tiêu', ng2),
            o('kh-l' + i + '-' + k, 'Logic giảng dạy', oVan(m.logic, 300, 'VD Listening là tổng hợp nhiều kỹ năng phụ, chắc từng cái thì nghe sẽ ổn hơn', (v) => datMod(nh, 'logic', v)), null, true),
            o('kh-m' + i + '-' + k, 'Mục tiêu', oVan(m.muc_tieu, 300, 'VD Nắm vững kỹ thuật làm bài, nghe theo được băng ở tốc độ chuẩn', (v) => datMod(nh, 'muc_tieu', v)), null, true)),
          h('div', { class: 'ld-ds' }, nh.ds.map(({ x, i: j }) => h('div', { class: 'ld-soan' }, h('b', null, String(j + 1).padStart(2, '0')),
            h('div', null, h('input', { class: 'ld-ten', value: x.ten || '', maxlength: '120', placeholder: 'Tiêu đề buổi học', oninput: (e) => { x.ten = e.target.value; } }),
              oVan(x.mo, 300, 'Nội dung buổi học', (v) => { x.mo = v; })),
            h('button', { class: 'nut-chu', type: 'button', onclick: () => { c.buoi_ds = boBuoi(c.buoi_ds, j); lamMoi(); } }, 'Xóa')))),
          nutNho('+ Thêm buổi', () => { const a = c.buoi_ds.slice(); a.splice(tu + dai, 0, { ma: [], ten: '' }); c.buoi_ds = a; lamMoi(); }));
      };
      hop.replaceChildren(
        h('div', { class: 'hp-dong' }, h('b', null, 'Lộ trình tự soạn · ' + dsB.length + ' buổi · ' + nhom.length + ' khối'),
          h('span', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, nutNho('Lấy theo Roadmap ' + c.khoa, () => { c.tu_soan = false; veC(); }))),
        ...nhom.map(veKhoi),
        nutNho('+ Thêm khối', () => { (c.buoi_ds || (c.buoi_ds = [])).push({ ma: [], ten: '', mod: { ten: 'Khối ' + (nhom.length + 1) } }); lamMoi(); }));
    };
    lamMoi();
    return hop;
  };

  const khoiRoadmap = (c, i) => {
    const dsB = c.buoi_ds || [], goc = khungKhoa[c.khoa] || [], luu = luuBuoi(c);
    const nutNho = (chu, lam) => h('button', { class: 'nut nho', type: 'button', onclick: lam }, chu);
    const lay = () => luu(goc.map((x) => ({ ...x })));
    if (!dsB.length) {
      return h('div', { class: 'ld-buoi' }, h('b', null, 'Lộ trình từng buổi'),
        h('p', { class: 'phu', style: 'margin:0' }, goc.length
          ? 'Lấy lộ trình của khóa về rồi bỏ bớt, sửa chữ cho riêng em này. Phiếu in ra sẽ có từng buổi học dưới chặng này.'
          : 'Khóa ' + c.khoa + ' chưa có lộ trình. Thầy vào Content → Roadmap ' + c.khoa + ' soạn trước nhé.'),
        h('span', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
          goc.length ? nutNho('Lấy lộ trình ' + c.khoa + ' (' + goc.length + ' buổi)', lay) : null,
          nutNho('Tự soạn khung trắng', () => { c.tu_soan = true; veC(); })));
    }
    const mo = (k) => moSuaNoiDung({ ds: dsB, i: k, khoa: c.khoa, tenBuoi: (j) => 'Buổi ' + (j + 1), luu });
    const nm = demMod(dsB), giu = () => dsB.filter((x) => !x.tat).length;
    const tieuDe = h('b'), nhac = h('p', { class: 'phu', style: 'margin:0' }), demMo = [];
    let truoc = giu();
    // thầy bỏ tích buổi nào thì buổi đó không in trong phiếu; số buổi của chặng đi theo nếu thầy chưa tự đặt khác
    const demLai = () => {
      const g = giu();
      tieuDe.textContent = 'Lộ trình từng buổi · ' + g + '/' + dsB.length + ' buổi đang chọn' + (nm ? ' · ' + nm + ' module' : '');
      demMo.forEach(({ el, nh }) => { const n = nh.ds.filter(({ x }) => !x.tat).length; el.textContent = n ? ' · in ra ' + n + '/' + nh.ds.length + ' buổi' : ' · không in module này'; });
      if (!c.buoi || c.buoi === truoc) { c.buoi = g || null; const oB = document.getElementById('lc-b' + i); if (oB) oB.value = c.buoi || ''; }
      truoc = g;
      nhac.textContent = c.buoi && c.buoi !== g ? 'Số buổi của chặng đang ghi ' + c.buoi + ', lộ trình đang chọn ' + g + ' buổi.' : '';
      veTG(); if (lamMoiLich[i]) lamMoiLich[i]();
    };
    const dong = ({ x, i: k }) => {
      const t = h('input', { type: 'checkbox', checked: !x.tat, title: 'Bỏ tích thì buổi này không in trong phiếu',
        onchange: (e) => { if (e.target.checked) delete x.tat; else x.tat = true; hang.classList.toggle('tat', !!x.tat); demLai(); } });
      const hang = h('div', { class: 'ld-dong' + (x.tat ? ' tat' : '') }, t, h('b', null, String(k + 1)), oNoiDung(x, null, () => mo(k), k + 1));
      return hang;
    };
    const than = h('div', { class: 'ld-ds' }, nhomModule(dsB).flatMap((nh) => {
      const d = nh.mod ? dongModule(nh) : null, el = h('span', { class: 'phu' });
      if (d) { d.firstChild.append(el); demMo.push({ el, nh }); }
      return [d ? h('div', { class: 'ld-mod' }, d) : null, ...nh.ds.map(dong)];
    }).filter(Boolean));
    demLai();
    return h('div', { class: 'ld-buoi' },
      h('div', { class: 'hp-dong' }, tieuDe, h('span', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
        nutNho('Chọn hết', () => { dsB.forEach((x) => delete x.tat); luu(dsB); }), nutNho('Lấy lại từ Roadmap', lay), nutNho('Tự soạn', () => { c.tu_soan = true; veC(); }), nutNho('Bỏ hết', () => luu([])))),
      nhac, than, nutNho('+ Thêm buổi ' + (dsB.length + 1), () => mo(dsB.length)));
  };
  const veC = () => { hopC.replaceChildren(...ds.map((c, i) => {
    const kh = h('select', { onchange: (e) => { ds[i] = chang(e.target.value, c.hinh_thuc); veC(); } }, KHOA.map((k) => h('option', { selected: k === c.khoa }, k))), sb = h('input', { type: 'number', min: '1', max: '500', inputmode: 'numeric', value: c.buoi || '', oninput: (e) => { c.buoi = Number(e.target.value) || null; veTG(); } }), dr = h('input', { maxlength: '80', autocomplete: 'off', value: c.dau_ra || '', oninput: (e) => { c.dau_ra = e.target.value; } }), nd = h('textarea', { rows: '2', maxlength: '500', oninput: (e) => { c.noi_dung = e.target.value; } }); nd.value = c.noi_dung || '';
    const cua = goi.filter((g) => g.khoa === c.khoa), go = h('select', { onchange: (e) => { Object.assign(c, chonGoi(cua.find((g) => g.hinh_thuc === e.target.value))); veC(); } }, h('option', { value: '' }, '— không ghi học phí —'), cua.map((g) => h('option', { value: g.hinh_thuc, selected: g.hinh_thuc === c.hinh_thuc }, g.hinh_thuc)), c.hinh_thuc && !cua.some((g) => g.hinh_thuc === c.hinh_thuc) ? h('option', { value: c.hinh_thuc, selected: true }, c.hinh_thuc) : null);
    const dg = oTien(c.don_gia || '', { placeholder: 'để trống: không in học phí', oninput: (e) => { const n = docTien(e.target.value); c.don_gia = n || null; veTG(); } });
    return h('div', { class: 'hp-khung' }, h('div', { class: 'hp-dong' }, h('b', null, 'Chặng ' + (i + 1)), h('button', { class: 'nut-chu', type: 'button', onclick: () => { ds.splice(i, 1); veC(); } }, 'Bỏ chặng')), h('div', { class: 'hp-luoi' }, o('lc-k' + i, 'Khóa', kh), o('lc-b' + i, 'Số buổi', sb), o('lc-g' + i, 'Hình thức lớp', go), o('lc-t' + i, 'Đơn giá một buổi', dg), o('lc-d' + i, 'Mục tiêu đầu ra', dr, null, true), o('lc-n' + i, 'Học gì', nd, null, true)), khoiLich(c, i), khoiBuoi(c, i), h('div', { class: 'hp-dong tong' }, h('span', null, 'Học phí chặng'), h('span', { id: 'lc-p' + i }))); })); veTG(); };
  veC();
  const goiY = () => { let d = {}; try { d = docDiem(); } catch (e) { bao(e.message, 5); return; } const m = docSo(mt.value); ds = goiYKhoa(d, m == null || Number.isNaN(m) ? null : m, moc).map(chang); veC(); };
  const luu = async () => {
    const m = docSo(mt.value); if (Number.isNaN(m) || (m != null && (!hopLeBand(m) || m < 1))) throw new Error('Mục tiêu là band từ 1 đến 9, bước 0.5.');
    const diem = docDiem(), d = { test_ngay: ngay.value || null, muc_tieu: m, diem, nhan_xet: docNX(), lo_trinh: { chang: ds.map((c) => ({ khoa: c.khoa, hinh_thuc: c.hinh_thuc || '', don_gia: c.don_gia || null, buoi: c.buoi || null, bat_dau: c.bat_dau || null, phut: c.phut || null, buoi_tuan: c.buoi_tuan || null, ...(typeof c.tu_soan === 'boolean' ? { tu_soan: c.tu_soan } : {}), dau_ra: (c.dau_ra || '').trim(), noi_dung: (c.noi_dung || '').trim(), ...((c.buoi_ds || []).length ? { buoi_ds: c.buoi_ds } : {}) })), buoi_tuan: (ds[0] || {}).buoi_tuan || null, han1: h1.value || null, han2: h2d.value || null } };
    if (coDiem(diem) && BUOC.includes(l.buoc)) d.buoc = 'Đã test';
    await luuLead(l.id, d);
  };
  const nutPDF = nutLuu('Lưu và xem PDF'), nutL = h('button', { class: 'nut', type: 'button', style: 'min-height:48px', onclick: () => lam(nutL, loiE, async () => { await luu(); bao('Đã lưu kết quả test.', 3); await veLai(l.id); }) }, 'Chỉ lưu');
  noi.replaceChildren(h('a', { href: '#/thay/leads/' + l.id }, '← Leads'), h('h1', { class: 'tieu-de-trang', style: 'margin:6px 0 4px' }, 'Kết quả test: ' + l.ho_ten), h('p', { class: 'phu', style: 'margin:0 0 18px' }, 'Khi chốt, điểm và nhận xét tự vào hồ sơ học viên ở mốc Đầu vào.'),
    h('form', { class: 'hp-canh ld-chot', onsubmit: (e) => { e.preventDefault(); lam(nutPDF, loiE, async () => { await luu(); location.hash = '#/thay/leads/phieu/' + l.id; }); } },
      h('section', null, h('h2', null, 'Điểm đầu vào'), h('div', { class: 'hp-luoi' }, o('lt-ngay', 'Ngày test', ngay), o('lt-mt', 'Mục tiêu (band)', mt)), h('label', { class: 'o-chon' }, nen, 'Bài test nền tảng (Ngữ pháp · Ngữ âm · Từ vựng, thang 10)'), hop, tong),
      h('section', null, h('h2', null, 'Nhận xét'), hopNX, h('p', { class: 'phu', style: 'margin:0' }, 'Mỗi phần in một dòng riêng trong phiếu. Sau khi chốt, học viên cũng đọc được trong hồ sơ của em.')),
      h('section', null, h('h2', null, 'Lộ trình tư vấn'), h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, h('button', { class: 'nut nho', type: 'button', onclick: goiY }, ds.length ? 'Gợi ý lại theo điểm và mục tiêu' : 'Gợi ý theo điểm và mục tiêu'), h('button', { class: 'nut nho', type: 'button', onclick: () => { const con = KHOA.find((k) => !ds.some((c) => c.khoa === k)) || KHOA[2]; ds.push(chang(con)); veC(); } }, '+ Thêm chặng')),
        hopC, tg, tgPhi,
        h('div', { class: 'hp-luoi' }, o('lt-h1', 'Hạn đóng đợt 1 (50%)', h1), o('lt-h2', 'Hạn đóng đợt 2 (50%)', h2d)),
        h('p', { class: 'phu', style: 'margin:0' }, 'Hai hạn này in trong phiếu và được điền sẵn vào các đợt học phí khi thầy bấm Chốt, để Service nhắc đúng ngày.')),
      loiE, h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, nutPDF, nutL)));
}

export async function vePhieuTest(noi, l) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải phiếu…'));
  const cd = (await layCaiDat('chuyen_khoan').catch(() => null)) || {}, d = l.diem || {}, lt = l.lo_trinh || {}, chang = lt.chang || [], oa = oaCua(d), s1 = (v) => (v == null ? '—' : Number(v).toFixed(1));
  const diem = d.nen ? [['Ngữ pháp', d.nguPhap], ['Ngữ âm', d.nguAm], ['Từ vựng', d.tuVung]].map(([t, v]) => [t, v == null ? '—' : v + '/10']) : [['Listening', s1(d.l)], ['Reading', s1(d.r)], ['Writing', s1(d.w)], ['Speaking', s1(d.s)], ['Overall', s1(oa)]];
  /** Các module + buổi học của một chặng, in dưới chặng đó */
  const veBuoi = (dsB) => h('div', { class: 'pt-mod-ds' }, nhomModule(dsB).map((nh) => {
    const m = nh.mod, tu = nh.tu + 1, den = nh.tu + nh.ds.length;
    return h('section', { class: 'pt-mod' },
      m ? h('div', { class: 'pt-mod-dau' }, h('b', null, m.ten), h('span', null, 'Buổi ' + (tu === den ? tu : tu + ' – ' + den))) : null,
      m && m.logic ? h('p', { class: 'pt-mod-phu' }, h('i', null, 'Logic giảng dạy: '), m.logic) : null,
      h('ol', { class: 'pt-buoi' }, nh.ds.map(({ x, i }) => h('li', null, h('span', { class: 'so' }, String(i + 1).padStart(2, '0')),
        h('div', null, h('b', null, (x.ten || (x.kt ? 'Kiểm tra' : 'Ôn tập')) + (x.kt && x.ten ? ' · Kiểm tra' : '')), x.mo ? h('p', null, x.mo) : null)))),
      m && (m.muc_tieu || m.nguong) ? h('p', { class: 'pt-mod-phu' },
        m.muc_tieu ? [h('i', null, 'Mục tiêu module: '), m.muc_tieu, m.nguong ? h('br') : null] : null,
        m.nguong ? [h('i', null, 'Ngưỡng điểm mục tiêu: '), h('b', null, m.nguong)] : null) : null);
  }));
  /** Khối Tổng quan của một chặng, in ngay trên nội dung từng buổi */
  const veTongQuan = (c) => {
    const x = ngayXong(c), r = [['Số buổi', c.buoi ? c.buoi + ' buổi' : ''], ['Thời lượng mỗi buổi', c.phut ? c.phut + ' phút' : ''],
      ['Số buổi mỗi tuần', c.buoi_tuan ? c.buoi_tuan + ' buổi' : ''], ['Khoảng', tuanChang(c) ? tuanChang(c) + ' tuần' : ''], ['Bắt đầu', c.bat_dau ? ng(c.bat_dau) : ''], ['Dự kiến học xong', x ? ng(x) : '']].filter(([, v]) => v);
    return r.length || c.dau_ra ? h('div', { class: 'pt-tq' }, h('b', null, 'Tổng quan'),
      r.length ? h('dl', null, r.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])) : null,
      c.dau_ra ? h('p', { class: 'pt-tq-dr' }, 'Mục tiêu đầu ra: ', h('b', null, c.dau_ra)) : null) : null;
  };
  const buoi = chang.reduce((s, c) => s + (c.buoi || 0), 0), tong = chang.reduce((s, c) => s + (tuanChang(c) || 0), 0), duTuan = chang.length && chang.every((c) => tuanChang(c));
  const nhanNX = l.diem && l.diem.nen ? NX_NEN : NX_IELTS, nxV = tachNhanXet(l.nhan_xet, nhanNX);
  const nxPhan = nhanNX.map((k) => [k, nxV[k]]).filter(([, v]) => v);
  const conLai = chang.filter((c) => !locBuoi(c.buoi_ds).length); // chặng chưa có lộ trình từng buổi thì vẫn in gọn ở trang dọc
  // học phí chia hai đợt 50 / 50, làm tròn đợt đầu tới 50.000 như khi tạo đăng ký
  const coPhi = chang.filter(phiChang), tongPhi = coPhi.reduce((s, c) => s + phiChang(c), 0), dot1 = Math.round(tongPhi / 2 / 50000) * 50000;
  const khoi = (t, ...x) => h('section', null, h('h2', null, t), x);
  const to = h('article', { class: 'phieu a4' }, h('div', { class: 'dau' }, h('img', { src: 'img/logo-ngang_nen-sang.png', alt: 'Lớp thầy Hiếu' }), h('div', null, 'Ngày ' + ng(homNay()))),
    h('h1', null, 'Test report form'),
    h('dl', null, [['Học viên', l.ho_ten], ['Ngày test', l.test_ngay ? ng(l.test_ngay) : ''], ['Mục tiêu', l.muc_tieu ? 'IELTS ' + l.muc_tieu.toFixed(1) : '']].filter(([, v]) => v).flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
    coDiem(d) ? khoi('Điểm bài test', h('div', { class: 'pt-diem' }, diem.map(([t, v]) => h('div', { class: t === 'Overall' ? 'oa' : null }, h('b', null, v), h('span', null, t))))) : null,
    nxPhan.length ? khoi('Feedback', h('table', { class: 'pt-nx' }, h('tbody', null, nxPhan.map(([k, v]) => h('tr', null, h('th', { scope: 'row' }, k), h('td', null, v)))))) : null,
    conLai.length ? khoi('Lộ trình đề xuất', h('ol', { class: 'pt-chang' }, conLai.map((c) => h('li', null, h('span', { class: 'so' }, String(chang.indexOf(c) + 1)), h('div', null, h('div', { class: 'pt-ten' }, h('b', null, c.khoa), h('span', null, [c.buoi ? c.buoi + ' buổi' : '', tuanChang(c) ? 'khoảng ' + tuanChang(c) + ' tuần' : ''].filter(Boolean).join(' · '))), c.noi_dung ? h('p', null, c.noi_dung) : null, veTongQuan(c))))),
      buoi && chang.length > 1 ? h('p', { class: 'pt-tong' }, 'Cả lộ trình: ', h('b', null, buoi + ' buổi' + (duTuan ? ', khoảng ' + tong + ' tuần' : ''))) : null) : null,
    tongPhi ? khoi('Tuition fee (học phí)', h('table', { class: 'pt-hp' }, h('tbody', null,
      coPhi.map((c) => h('tr', null, h('th', { scope: 'row' }, c.khoa + (c.hinh_thuc ? ' · lớp ' + c.hinh_thuc : '') + ' · ' + c.buoi + ' buổi × ' + dong(c.don_gia)), h('td', null, dong(phiChang(c))))),
      coPhi.length > 1 ? h('tr', { class: 'tong' }, h('th', { scope: 'row' }, 'Tổng'), h('td', null, dong(tongPhi))) : null,
      h('tr', null, h('th', { scope: 'row' }, 'Đợt 1 · 50%' + (lt.han1 ? ' · hạn ' + ng(lt.han1) : '')), h('td', null, dong(dot1))),
      h('tr', null, h('th', { scope: 'row' }, 'Đợt 2 · 50%' + (lt.han2 ? ' · hạn ' + ng(lt.han2) : '')), h('td', null, dong(tongPhi - dot1))))),
      h('p', { class: 'nho', style: 'margin-top:8px' }, 'Mức học phí tính tại ngày lập phiếu.')) : null,
    h('div', { class: 'chan' }, ['Lớp thầy Hiếu', cd.lien_he].filter(Boolean).join(' · ')));
  const cu = document.title, inRa = () => { document.title = boDau('Test report form - ' + l.ho_ten).replace(/[^\w \-]/g, ''); window.addEventListener('afterprint', () => { document.title = cu; }, { once: true }); window.print(); };
  // mỗi chặng có lộ trình từng buổi được in ra một trang ngang riêng, 4 module một hàng
  const toNgang = chang.map((c) => {
    const dsIn = locBuoi(c.buoi_ds);
    return dsIn.length ? h('article', { class: 'phieu a4 ngang' },
      h('div', { class: 'dau' }, h('img', { src: 'img/logo-ngang_nen-sang.png', alt: 'Lớp thầy Hiếu' }), h('div', null, l.ho_ten, h('br'), 'Ngày ' + ng(homNay()))),
      h('h2', null, 'Learning roadmap · ' + c.khoa),
      c.noi_dung ? h('p', { class: 'pt-chu' }, c.noi_dung) : null,
      veTongQuan(c), veBuoi(dsIn),
      h('div', { class: 'chan' }, ['Lớp thầy Hiếu', cd.lien_he].filter(Boolean).join(' · '))) : null;
  }).filter(Boolean);
  noi.replaceChildren(h('div', { class: 'phieu-nut', style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:18px' }, h('a', { class: 'nut', href: '#/thay/leads/' + l.id }, '← Leads'), h('button', { class: 'nut chinh', type: 'button', onclick: inRa }, 'In / Lưu PDF'),
    l.buoc !== 'Đã chốt' ? h('a', { class: 'nut', href: '#/thay/leads/test/' + l.id }, 'Sửa nội dung') : null, h('span', { class: 'phu', style: 'font-size:13px' }, 'Ở cửa sổ in, mục Máy in chọn "Lưu dưới dạng PDF". Khổ giấy A4.')), h('div', { class: 'phieu-khung' }, to, ...toNgang));
}
