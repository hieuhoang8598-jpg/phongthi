// Trang thầy · Lớp · In-class writing: chấm bài viết các em làm trên lớp (thầy chốt 17/12/2026).
//   #/thay/lop/<lớp>/tren-lop
// Thầy chọn buổi → dán ảnh đề (Task 1 / Task 2) một lần cho cả buổi → chọn em → dán bài đã gõ → Lưu & chấm.
// Bài lưu như bài Writing chờ chấm (đề nằm trong bài), chấm bằng màn chấm homework; band + lỗi vào hồ sơ em.
// Không tính củi / chuỗi tuần / hạn nộp. Quyền nhập do máy chủ kiểm (Edge Function nop-bai, chỉ thầy).
import { h, bao, hoi, cho, luc, tenGoi } from './giao-dien.js';
import { layBaiTrenLop, layTrenLopCua, nopTrenLop, xoaTrenLop, taiFileDe, linkFileThay } from './sb.js';
import { tenNgay, homNay } from './thay-lop.js';
import { xepLoi, congLoi } from './loi-viet.js';

const PHAN = ['Task 1', 'Task 2'];
const ANH_TOI_DA = 6;
const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
const khoaNhap = (lop, so) => 'plb:tren-lop:' + lop + ':' + so;

/** Chữ dán từ Word / Docs / Zalo → chữ trơn đúng kiểu web: bỏ khoảng trắng lạ, ngoặc kép cong, dòng trống thừa */
export function lamSachBai(chu) {
  return String(chu || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '')          // ký tự ẩn
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000\t]/g, ' ') // khoảng trắng lạ, tab
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'").replace(/[\u201C\u201D\u201F\u2033]/g, '"')
    .replace(/[\u2013\u2014]/g, (x) => (x === '\u2014' ? ' - ' : '-'))
    .replace(/\u2026/g, '...')
    .split('\n').map((d) => d.replace(/ {2,}/g, ' ').trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
export const demTu = (chu) => (String(chu || '').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;

/** Ảnh thầy dán → thu nhỏ (cạnh dài ≤ 2000px) cho nhẹ, giữ chữ đọc rõ */
async function thuNhoAnhDe(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error('Không đọc được ảnh này. Thầy chụp / dán lại giúp em.');
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  if (k === 1 && file.size < 900 * 1024 && /^image\/(png|jpeg|webp)$/.test(file.type)) return file;
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  const ra = (loai) => new Promise((ok) => c.toBlob(ok, loai, 0.88));
  const b = await ra('image/webp');
  return b && b.type === 'image/webp' ? b : ra('image/jpeg');
}

let S = null; // { ctx, noi, dau, so, bai, de: { phan: [...], 'Task 1': { anh, chu } … }, em, links }

/** ctx: { lop, buoi, nd, hs } từ trang lớp */
export async function veTrenLop(noi, ctx, dau) {
  const ds = danhSachBuoi(ctx);
  const truoc = S && S.ctx.lop.ma === ctx.lop.ma ? S.so : null;
  S = { ctx, noi, dau, ds, so: truoc || buoiMacDinh(ds), bai: [], links: {}, em: null };
  dat(noi, dau, h('p', { class: 'phu' }, 'Đang tải…'));
  try { S.bai = await layBaiTrenLop(ctx.lop.ma); } catch (e) { dat(noi, dau, h('p', { class: 'loi' }, e.message)); return; }
  napDe();
  ve();
}

/** Các buổi của lớp: theo lịch (có ngày) nếu có, không thì theo nội dung từng buổi */
function danhSachBuoi({ buoi, nd }) {
  const n = Math.max((buoi || []).length, (nd || []).length);
  return Array.from({ length: n }, (_, i) => {
    const b = (buoi || [])[i] || {}, x = (nd || [])[i] || {};
    const ma = x.ma || [];
    return { so: i + 1, ngay: b.ngay || '', ma: ma.find((m) => m[0] === 'W') || ma[0] || '', dsMa: ma, ten: x.ten || '', kt: !!x.kt };
  });
}
/** Mặc định: buổi gần nhất đã học (hôm nay hoặc trước đó) */
function buoiMacDinh(ds) {
  const nay = homNay();
  const da = ds.filter((b) => b.ngay && b.ngay <= nay);
  return (da.at(-1) || ds[0] || { so: 1 }).so;
}
const buoiChon = () => S.ds.find((b) => b.so === S.so) || { so: S.so, ngay: '', ma: '', dsMa: [], ten: '' };
const baiCuaBuoi = () => S.bai.filter((b) => Number(b.tl.so) === S.so);

/** Đề của buổi: nháp trên máy > đề trong bài đã nhập gần nhất > trống */
function napDe() {
  let nhap = null; try { nhap = JSON.parse(localStorage.getItem(khoaNhap(S.ctx.lop.ma, S.so)) || 'null'); } catch (e) { }
  if (nhap && Array.isArray(nhap.phan)) { S.de = nhap; return; }
  const gan = baiCuaBuoi()[0];
  const de = { phan: ['Task 2'], 'Task 1': { anh: [], chu: '' }, 'Task 2': { anh: [], chu: '' } };
  if (gan && Array.isArray(gan.tl.de) && gan.tl.de.length) {
    de.phan = gan.tl.de.map((x) => x.phan).filter((p) => PHAN.includes(p));
    gan.tl.de.forEach((x) => {
      if (!de[x.phan]) return;
      de[x.phan] = { anh: (x.noiDung || []).filter((k) => k.k === 'img').map((k) => k.r2), chu: (x.noiDung || []).filter((k) => k.k === 'p').map((k) => (k.r || []).map((r) => r.t).join('')).join('\n') };
    });
  }
  S.de = de;
}
function luuDe() { try { localStorage.setItem(khoaNhap(S.ctx.lop.ma, S.so), JSON.stringify(S.de)); } catch (e) { } }

function ve() {
  const { ctx } = S;
  // giữ chữ thầy đang dán dở khi vẽ lại (đổi Task, xóa ảnh…)
  const dsTa = [...document.querySelectorAll('#tl-nhap textarea[data-phan]')];
  if (dsTa.length && dsTa[0].dataset.em === S.em && Number(dsTa[0].dataset.so) === S.so) S.tam = { em: S.em, so: S.so, tam: Object.fromEntries(dsTa.map((t) => [t.dataset.phan, t.value])) };
  const hsLop = ctx.hs.filter((x) => x.lop === ctx.lop.ma);
  dat(S.noi, S.dau,
    h('p', { class: 'phu', style: 'margin:0 0 16px;max-width:760px' }, 'Chấm bài viết các em làm trên lớp: chọn buổi, dán đề một lần cho cả buổi, rồi dán bài từng em. Bài chấm xong vào band Writing và thống kê lỗi của em như bài về nhà, nhưng không tính củi, chuỗi tuần hay hạn nộp.'),
    h('div', { class: 'tl-luoi' },
      h('div', { class: 'tl-cot' }, theBuoi(), theDe()),
      h('div', { class: 'tl-cot' }, theHocVien(hsLop), h('div', { id: 'tl-nhap' }))));
  if (S.em) moNhap(S.em);
}

/* ---------- 1. Buổi học ---------- */
function theBuoi() {
  const nhan = (b) => 'Buổi ' + b.so + (b.ngay ? ' · ' + tenNgay(b.ngay) : '') + (b.dsMa.length ? ' · ' + b.dsMa.join(', ') : '') + (b.ten ? ' · ' + b.ten : '');
  const coBai = new Set(S.bai.map((b) => Number(b.tl.so)));
  const chon = S.ds.length
    ? h('select', { class: 'tl-chon', 'aria-label': 'Chọn buổi học', onchange: (e) => { S.so = Number(e.target.value); S.em = null; napDe(); ve(); } },
      S.ds.map((b) => { const o = h('option', { value: String(b.so) }, nhan(b) + (coBai.has(b.so) ? '  ✓ đã có bài' : '')); if (b.so === S.so) o.selected = true; return o; }))
    : h('input', { class: 'tl-chon', type: 'number', min: '1', max: '300', value: String(S.so), 'aria-label': 'Số buổi', onchange: (e) => { const n = Math.round(Number(e.target.value)); if (n >= 1 && n <= 300) { S.so = n; S.em = null; napDe(); ve(); } } });
  return h('section', { class: 'the-diem' },
    h('b', null, '1. Buổi học'), chon,
    S.ds.length ? null : h('p', { class: 'mo', style: 'margin:0' }, 'Lớp chưa có lịch học hay nội dung từng buổi, thầy gõ số buổi.'));
}

/* ---------- 2. Đề bài ---------- */
function theDe() {
  const de = S.de;
  const kieu = [['Task 1', ['Task 1']], ['Task 2', ['Task 2']], ['Task 1 + Task 2', ['Task 1', 'Task 2']]];
  const nutKieu = kieu.map(([chu, ds]) => h('button', { type: 'button', 'aria-pressed': String(ds.join() === de.phan.join()),
    onclick: () => { de.phan = ds; luuDe(); ve(); } }, chu));
  return h('section', { class: 'the-diem' },
    h('b', null, '2. Đề bài'),
    h('div', { class: 'loc', role: 'group', 'aria-label': 'Loại bài' }, nutKieu),
    de.phan.map((p) => oDe(p)),
    baiCuaBuoi().length ? h('p', { class: 'mo', style: 'margin:0' }, 'Đổi đề sau khi đã lưu: bài đã lưu giữ đề cũ, thầy mở từng em bấm Lưu lại để cập nhật.') : null);
}
function oDe(phan) {
  const d = S.de[phan];
  const anh = h('div', { class: 'tl-anh' });
  const veAnh = () => {
    dat(anh, d.anh.map((k, i) => {
      const img = h('img', { alt: 'Ảnh đề ' + phan + ' số ' + (i + 1) });
      if (S.links[k]) img.src = S.links[k];
      return h('figure', null, img, h('button', { type: 'button', class: 'tl-xoa-anh', 'aria-label': 'Bỏ ảnh ' + (i + 1), onclick: () => { d.anh.splice(i, 1); luuDe(); veAnh(); } }, '✕'));
    }));
    const thieu = d.anh.filter((k) => !S.links[k]);
    if (thieu.length) linkFileThay(thieu).then((l) => { Object.assign(S.links, l); anh.querySelectorAll('img').forEach((img, i) => { if (!img.src && S.links[d.anh[i]]) img.src = S.links[d.anh[i]]; }); }).catch(() => { });
  };
  veAnh();
  const trangThai = h('span', { class: 'mo', role: 'status' });
  const nhanAnh = async (files) => {
    const ds = [...files].filter((f) => /^image\//.test(f.type));
    if (!ds.length) return bao('Thầy dán / chọn file ảnh nhé (PNG, JPG).', 5);
    if (d.anh.length + ds.length > ANH_TOI_DA) return bao('Mỗi Task tối đa ' + ANH_TOI_DA + ' ảnh.', 5);
    for (const f of ds) {
      trangThai.textContent = 'Đang tải ảnh lên…';
      try { const b = await thuNhoAnhDe(f); d.anh.push(await taiFileDe(b, b.type)); luuDe(); veAnh(); }
      catch (e) { bao(e.message, 6); }
    }
    trangThai.textContent = '';
  };
  const chonFile = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => { nhanAnh(e.target.files); e.target.value = ''; } });
  const vung = h('div', { class: 'tl-dan', tabindex: '0', role: 'button', 'aria-label': 'Dán ảnh đề ' + phan + ': bấm vào rồi nhấn Ctrl + V, hoặc Enter để chọn ảnh',
    onpaste: (e) => { const f = [...(e.clipboardData || {}).files || []]; if (f.length) { e.preventDefault(); nhanAnh(f); } else bao('Trong bộ nhớ tạm chưa có ảnh. Thầy chụp màn hình / Copy ảnh rồi dán lại nhé.', 5); },
    ondragover: (e) => { e.preventDefault(); e.currentTarget.classList.add('keo'); },
    ondragleave: (e) => e.currentTarget.classList.remove('keo'),
    ondrop: (e) => { e.preventDefault(); e.currentTarget.classList.remove('keo'); nhanAnh(e.dataTransfer.files); },
    onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chonFile.click(); } } },
  h('b', null, 'Bấm vào đây rồi Ctrl + V để dán ảnh đề'), h('span', { class: 'mo' }, 'hoặc kéo thả ảnh vào, hoặc ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); chonFile.click(); } }, 'chọn ảnh từ máy')));
  const chu = h('textarea', { rows: '2', class: 'tl-o', placeholder: 'Gõ thêm đề bằng chữ (không bắt buộc)', 'aria-label': 'Đề ' + phan + ' bằng chữ',
    oninput: (e) => { d.chu = e.target.value; luuDe(); } });
  chu.value = d.chu || '';
  return h('div', { class: 'tl-de' }, h('span', { style: 'font-weight:700' }, phan), vung, chonFile, trangThai, anh, chu);
}

/* ---------- 3. Học viên ---------- */
function theHocVien(hsLop) {
  const bai = baiCuaBuoi();
  const cua = (ma) => bai.find((b) => b.ma_hs === ma);
  const daNhap = hsLop.filter((x) => cua(x.ma_hs)).length, daCham = bai.filter((b) => b.trang_thai === 'Đã chấm').length;
  const choCham = bai.filter((b) => b.trang_thai !== 'Đã chấm').reverse();
  return h('section', { class: 'the-diem' },
    h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap' },
      h('b', null, '3. Bài của từng em'), h('span', { class: 'phu', style: 'font-size:14px' }, daNhap + '/' + hsLop.length + ' đã nhập · ' + daCham + ' đã chấm')),
    hsLop.length ? h('div', { class: 'tl-ds-em' }, hsLop.map((x) => {
      const b = cua(x.ma_hs), dangMo = S.em === x.ma_hs;
      const tt = !b ? h('span', { class: 'chip chua' }, 'Chưa nhập')
        : b.trang_thai === 'Đã chấm' ? h('span', { class: 'chip xong' }, 'Đã chấm' + (b.diem ? ' · ' + b.diem : ''))
          : h('span', { class: 'chip do' }, 'Chờ chấm · ' + b.ket_qua);
      return h('div', { class: 'tl-em' + (dangMo ? ' mo-ra' : '') },
        h('span', { style: 'flex:1;min-width:0' }, h('b', null, x.ho_ten), ' ', tt),
        b ? h('button', { type: 'button', class: 'nut tl-nut-xoa', style: 'min-height:36px', 'aria-label': 'Xóa bài của ' + x.ho_ten, onclick: () => xoaBai(b, x) }, 'Xóa') : null,
        b && b.trang_thai === 'Đã chấm'
          ? h('a', { class: 'nut', href: '#/thay/cham/' + encodeURIComponent(b.ma_bai), style: 'min-height:36px' }, 'Xem / sửa')
          : [b ? h('a', { class: 'nut', href: '#/thay/cham/' + encodeURIComponent(b.ma_bai), style: 'min-height:36px' }, 'Chấm') : null,
            h('button', { type: 'button', class: 'nut' + (b ? '' : ' chinh'), style: 'min-height:36px', 'aria-expanded': String(dangMo), onclick: () => { S.em = dangMo ? null : x.ma_hs; ve(); } }, b ? 'Sửa bài' : 'Nhập bài')]);
    })) : h('p', { class: 'trong' }, 'Lớp chưa có học viên đang học.'),
    choCham.length ? h('a', { class: 'nut chinh', href: '#/thay/cham/' + encodeURIComponent(choCham[0].ma_bai), style: 'align-self:flex-start' }, 'Chấm ' + choCham.length + ' bài chờ chấm của buổi này') : null);
}

/* ---------- Xóa bài một em ---------- */
async function xoaBai(b, x) {
  const daCham = b.trang_thai === 'Đã chấm';
  const ok = await hoi({ tieuDe: 'Xóa bài của ' + x.ho_ten + '?',
    noiDung: 'Bài buổi ' + S.so + (daCham ? ' đã chấm (' + (b.diem || 'có điểm') + '). Xóa thì band, phần chữa và lỗi của bài này mất khỏi hồ sơ em, học viên cũng không xem lại được.' : ' chưa chấm.') + ' Không khôi phục được.',
    co: 'Xóa bài' });
  if (!ok) return;
  cho(true, 'Đang xóa…');
  try {
    await xoaTrenLop(b.ma_bai);
    try { localStorage.removeItem('plb:cham:' + b.ma_bai); } catch (e) { }
    S.bai = S.bai.filter((y) => y.ma_bai !== b.ma_bai);
    if (S.em === x.ma_hs) { S.em = null; S.tam = null; }
    bao('Đã xóa bài của ' + tenGoi(x.ho_ten) + '.', 3);
    ve();
  } catch (e) { bao(e.message, 8); }
  finally { cho(false); }
}

/* ---------- Nhập bài một em ---------- */
function moNhap(maHS) {
  const o = document.getElementById('tl-nhap'); if (!o) return;
  const x = S.ctx.hs.find((y) => y.ma_hs === maHS); if (!x) return;
  const cu = baiCuaBuoi().find((b) => b.ma_hs === maHS && b.trang_thai !== 'Đã chấm');
  const vietCu = Object.fromEntries(((cu && cu.viet) || []).map((v) => [v.phan, v.chu]));
  const oBai = {};
  const khoi = S.de.phan.map((p) => {
    const dem = h('span', { class: 'mo' });
    const ta = h('textarea', { rows: '12', class: 'tl-o tl-bai', 'data-phan': p, 'data-em': maHS, 'data-so': String(S.so), 'aria-label': 'Bài ' + p + ' của ' + x.ho_ten, placeholder: 'Dán bài ' + p + ' của ' + tenGoi(x.ho_ten) + ' vào đây (Ctrl + V). Web tự bỏ định dạng chữ.',
      oninput: () => { dem.textContent = demTu(ta.value) + ' từ'; },
      onpaste: (e) => { // dán chữ trơn đã làm sạch, đúng chỗ con trỏ
        const t = (e.clipboardData || {}).getData ? e.clipboardData.getData('text/plain') : '';
        if (!t) return;
        e.preventDefault();
        const sach = lamSachBai(t), a = ta.selectionStart, b = ta.selectionEnd;
        ta.value = ta.value.slice(0, a) + sach + ta.value.slice(b);
        ta.selectionStart = ta.selectionEnd = a + sach.length;
        ta.dispatchEvent(new Event('input'));
      } });
    ta.value = S.tam && S.tam.em === maHS && S.tam.so === S.so && S.tam.tam[p] != null ? S.tam.tam[p] : vietCu[p] || '';
    dem.textContent = demTu(ta.value) + ' từ';
    oBai[p] = ta;
    return h('label', { class: 'tl-de' }, h('span', { style: 'display:flex;justify-content:space-between' }, h('b', null, p), dem), ta);
  });
  const luu = async (chamLuon) => {
    const de = S.de.phan.map((p) => ({ phan: p, anh: S.de[p].anh, chu: (S.de[p].chu || '').trim() }));
    const viet = {};
    S.de.phan.forEach((p, i) => { oBai[p].value = lamSachBai(oBai[p].value); viet[i + 1] = oBai[p].value; });
    if (!Object.values(viet).some((v) => demTu(v) > 0)) return bao('Thầy dán bài của ' + tenGoi(x.ho_ten) + ' vào trước nhé.', 5);
    const thieuDe = de.filter((d) => !d.anh.length && !d.chu).map((d) => d.phan);
    if (thieuDe.length && !(await hoi({ tieuDe: 'Chưa có đề ' + thieuDe.join(', '), noiDung: 'Em vẫn xem được bài và điểm, chỉ là không có đề đi kèm. Thầy vẫn lưu chứ?', co: 'Vẫn lưu' }))) return;
    const b = buoiChon();
    cho(true, 'Đang lưu bài…');
    try {
      const r = await nopTrenLop({ ma_hs: maHS, ma_bai: cu ? cu.ma_bai : undefined, buoi: { so: b.so, ngay: b.ngay, ma: b.ma, ten: b.ten }, de, viet });
      S.tam = null;
      bao('Đã lưu bài của ' + tenGoi(x.ho_ten) + '.', 3);
      if (chamLuon) { location.hash = '#/thay/cham/' + encodeURIComponent(r.ma_bai); return; }
      S.bai = await layBaiTrenLop(S.ctx.lop.ma).catch(() => S.bai);
      const hsLop = S.ctx.hs.filter((y) => y.lop === S.ctx.lop.ma);
      const daCo = new Set(baiCuaBuoi().map((y) => y.ma_hs));
      const sau = hsLop.slice(hsLop.findIndex((y) => y.ma_hs === maHS) + 1).concat(hsLop).find((y) => !daCo.has(y.ma_hs));
      S.em = sau ? sau.ma_hs : null;
      ve();
      if (S.em) { const t = document.querySelector('#tl-nhap textarea'); if (t) t.focus(); }
    } catch (e) { bao(e.message, 8); }
    finally { cho(false); }
  };
  dat(o, h('section', { class: 'the-diem tl-hop-nhap' },
    h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap' },
      h('b', { style: 'font-size:17px' }, (cu ? 'Sửa bài · ' : 'Nhập bài · ') + x.ho_ten),
      h('button', { type: 'button', class: 'nut', style: 'min-height:32px;padding:0 12px', 'aria-label': 'Đóng', onclick: () => { S.em = null; S.tam = null; ve(); } }, '✕')),
    cu ? h('p', { class: 'mo', style: 'margin:0' }, 'Đã lưu ' + luc(new Date(cu.nop_luc)) + '. Lưu lại sẽ thay bài cũ (thầy chưa chấm nên không mất gì).') : null,
    khoi,
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
      h('button', { type: 'button', class: 'nut chinh', onclick: () => luu(true) }, 'Lưu & chấm ngay'),
      h('button', { type: 'button', class: 'nut', onclick: () => luu(false) }, 'Lưu, nhập em tiếp theo'),
      cu ? h('button', { type: 'button', class: 'nut tl-nut-xoa', style: 'margin-left:auto', onclick: () => xoaBai(cu, x) }, 'Xóa bài') : null)));
  o.scrollIntoView({ block: 'nearest' });
}

/* ================= My students: bài viết trên lớp của một em ================= */
const TAT_TC = { 'Task Achievement': 'TA', 'Task Response': 'TR', 'Coherence & Cohesion': 'CC', 'Lexical Resource': 'LR', Grammar: 'GRA' };
/** Điểm từng Task + từng tiêu chí: "Task 1 5.5 · TA 5 · CC 6 · LR 5 · GRA 6" */
const dongTask = (d) => h('span', { class: 'mo', style: 'display:block;white-space:nowrap' }, d.phan + (d.band ? ' ' + d.band : ''),
  (d.tieuChi || []).map((t) => [' · ', h('span', { title: t.ten }, (TAT_TC[t.ten] || t.ten) + ' ' + t.diem)]));

/** Hồ sơ học viên: thẻ In-class writing (luôn hiện khi em có lớp hoặc có bài) */
export async function theTrenLop(lop, maHS) {
  const linkLop = lop ? h('a', { href: '#/thay/lop/' + encodeURIComponent(lop) + '/tren-lop' }, 'Nhập / chấm bài lớp ' + lop) : null;
  const khung = (phu, ...con) => h('section', { class: 'the-phu', 'aria-labelledby': 'h-tl' },
    h('div', { class: 'tieu', style: 'flex-wrap:wrap' }, h('h2', { id: 'h-tl', class: 'tieu-the' }, 'In-class writing'), phu ? h('span', { class: 'phu' }, phu) : null), con);
  let ds; try { ds = await layTrenLopCua(maHS); } catch (e) { return khung('', h('p', { class: 'loi', style: 'margin:8px 0 0' }, 'Chưa tải được bài viết trên lớp: ' + e.message)); }
  if (!ds.length) return lop ? khung('', h('p', { class: 'phu', style: 'margin:8px 0 0' }, 'Em chưa có bài viết trên lớp nào. ', linkLop)) : null;
  const cham = ds.filter((b) => b.daCham), coBand = cham.filter((b) => b.diem), cho_ = ds.length - cham.length;
  const loi = xepLoi(congLoi(cham.map((b) => b.ct.loi))).slice(0, 5);
  return khung(ds.length + ' bài' + (cho_ ? ' · ' + cho_ + ' chờ chấm' : '') + (coBand[0] ? ' · band gần nhất ' + coBand[0].diem + (coBand[1] ? ' (bài trước ' + coBand[1].diem + ')' : '') : ''),
    loi.length ? h('p', { style: 'margin:8px 0 0' }, 'Lỗi hay gặp: ', loi.map((x) => h('span', { class: 'chip chua', style: 'display:inline-block;margin:2px 4px 2px 0' }, x.ten + ' ×' + x.so))) : null,
    h('div', { style: 'overflow-x:auto' }, h('table', { class: 'bang', style: 'margin-top:8px' },
      h('thead', null, h('tr', null, ['Buổi', 'Bài viết', 'Band', 'Lỗi nhiều nhất', ''].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', null, ds.map((b) => {
        const l = b.daCham ? xepLoi(congLoi([b.ct.loi])).slice(0, 3) : [];
        return h('tr', null,
          h('td', null, h('b', null, 'Buổi ' + b.so + (b.ma ? ' · ' + b.ma : '')), b.ngay ? ' · ' + tenNgay(b.ngay) : '', b.lop && b.lop !== lop ? h('span', { class: 'chip ep-chua', style: 'margin-left:6px' }, 'lớp ' + b.lop) : null,
            b.ten ? h('span', { class: 'mo', style: 'display:block' }, b.ten) : null),
          h('td', null, b.phan, h('span', { class: 'mo', style: 'display:block' }, b.ketQua)),
          h('td', null, b.daCham ? [h('b', { style: 'font-size:17px' }, b.diem || '—'), (b.ct.de || []).map(dongTask)] : h('span', { class: 'chip do' }, 'Chờ chấm')),
          h('td', null, l.length ? l.map((x) => x.ten + ' ×' + x.so).join(', ') : h('span', { class: 'mo' }, '—')),
          h('td', { style: 'text-align:right' }, h('a', { class: 'nut nho' + (b.daCham ? '' : ' chinh'), style: 'white-space:nowrap', href: '#/thay/cham/' + encodeURIComponent(b.maBai), 'aria-label': (b.daCham ? 'Xem bài' : 'Chấm bài') + ' buổi ' + b.so }, b.daCham ? 'Xem bài' : 'Chấm')));
      })))),
    linkLop ? h('p', { class: 'phu', style: 'margin:8px 0 0;font-size:13px' }, linkLop) : null);
}
