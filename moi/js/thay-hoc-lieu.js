// Trang thầy · Học liệu (#/thay/hoc-lieu): kéo thả PDF → web đọc tên file, đóng dấu watermark + chân trang (nếu cần),
// tải lên R2 riêng tư, ghi vào bảng hoc_lieu. Mở / đóng, ngày tự mở, số em đã xem, link file gốc trên Drive (chỉ thầy).
import { h, bao, hoi } from './giao-dien.js';
import { layHocLieuThay, layHocVienThay, taiHocLieu, luuHocLieu, suaHocLieu, xoaHocLieu, themLinkGoc, xoaLinkGoc, linkHocLieu, doiWordSangPdf } from './sb.js';
import { xuLyPdf, docTenFile } from './dong-dau-pdf.js';
const laWord = (f) => /\.docx$/i.test(f.name);
import { KHOA } from './cau-hinh.js';
import { soDoMa, tenLoai, tenFile, thuTuFile } from './ma-file.js';

const MAU = { 'Nhóm lửa': ['#FF9A3D', '#FFF0D6', '#8A5A00'], 'Thắp lửa': ['#FF7A1A', '#FFE3CF', '#8A3A00'], 'Bùng cháy': ['#E2531B', '#FBE3E1', '#8E2A22'] };
const KY = { L: 'Listening', R: 'Reading', W: 'Writing', S: 'Speaking', G: 'Ngữ pháp', P: 'Ngữ âm', V: 'Từ vựng' };
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const ngayVN = (s) => String(s).split('-').reverse().join('/');
const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
const mb = (n) => (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
let L = null; // { ds, goc, xem, hs, khoa, tim, cho: [] }

export async function veHocLieuThay(noi) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải học liệu…'));
  try {
    const [d, hv] = await Promise.all([layHocLieuThay(), layHocVienThay()]);
    L = { ...d, hs: hv.hs.filter((x) => x.dang_hoc), khoa: (L && L.khoa) || 'Bùng cháy', tim: (L && L.tim) || '', cho: (L && L.cho) || [] };
  } catch (e) {
    noi.replaceChildren(h('p', { class: 'loi' }, /hoc_lieu|does not exist|schema cache/i.test(e.message) ? 'Thầy cần chạy file SQL học liệu (supabase/migrations/20261209000002_hoc_lieu.sql) trong Supabase trước.' : e.message));
    return;
  }
  ve(noi);
}

/** Số em của khóa được thấy học liệu này (đúng khóa, hoặc được mở thêm) */
const soEmKhoa = (k) => L.hs.filter((x) => !(x.khoa || []).length || (x.khoa || []).includes(k) || (x.khoa_hoc_lieu || []).includes(k)).length;

/** Thầy thu gọn sơ đồ tên file thì lần sau web giữ nguyên thu gọn */
function dongSoDo(dat) {
  try { if (dat === undefined) return localStorage.getItem('plb:thay:dong-so-do-ten') === '1'; localStorage.setItem('plb:thay:dong-so-do-ten', dat ? '1' : '0'); } catch (e) { }
  return false;
}

function ve(noi) {
  const theoKhoa = Object.fromEntries(KHOA.map((k) => [k, L.ds.filter((x) => x.khoa === k)]));
  const q = L.tim.trim().toLowerCase();
  const ds = theoKhoa[L.khoa].filter((x) => !q || (x.ma_buoi + ' ' + x.ten + ' ' + (x.lop || '')).toLowerCase().includes(q));
  // gộp theo buổi
  const buoi = new Map();
  ds.forEach((x) => { if (!buoi.has(x.ma_buoi)) buoi.set(x.ma_buoi, []); buoi.get(x.ma_buoi).push(x); });
  const chonFile = h('input', { type: 'file', accept: 'application/pdf,.pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', multiple: true, hidden: true, onchange: (e) => { them(e.target.files, noi); e.target.value = ''; } });
  const vung = h('div', { class: 'hl-tha', tabindex: '0', role: 'button', 'aria-label': 'Chọn file PDF hoặc Word học liệu',
    onclick: () => chonFile.click(), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chonFile.click(); } },
    ondragover: (e) => { e.preventDefault(); vung.classList.add('keo'); }, ondragleave: () => vung.classList.remove('keo'),
    ondrop: (e) => { e.preventDefault(); vung.classList.remove('keo'); them(e.dataTransfer.files, noi); } },
  h('span', { class: 'hl-tha-icon', 'aria-hidden': 'true' }, '↑'),
  h('div', { style: 'flex:1 1 320px' }, h('b', { style: 'font-size:17px' }, 'Kéo thả file PDF hoặc Word vào đây'), ' hoặc bấm để chọn file',
    h('p', { class: 'phu', style: 'margin:4px 0 0;font-size:14px' }, 'Web đọc tên file để xếp khóa · kỹ năng · buổi. Cách đặt tên ở ngay phía trên.')), chonFile);

  dat(noi, h('div', { class: 'hl-thay' },
    h('div', { style: 'display:flex;align-items:baseline;gap:12px;flex-wrap:wrap' },
      h('h1', { class: 'tieu-de-trang', style: 'margin:0;flex:1' }, 'Materials ', h('span', { class: 'phu', style: 'font-size:20px' }, '(' + L.ds.length + ' file)'))),
    h('details', { class: 'mf-hop', open: !dongSoDo(), ontoggle: (e) => dongSoDo(!e.currentTarget.open) }, h('summary', null, 'Đặt tên file thế nào?'), soDoMa(true)),
    vung,
    L.cho.length ? veCho(noi) : null,
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:6px' },
      h('div', { class: 'loc', role: 'group', 'aria-label': 'Khóa' }, KHOA.map((k) =>
        h('button', { type: 'button', 'aria-pressed': String(L.khoa === k), onclick: () => { L.khoa = k; ve(noi); } }, k + ' · ' + theoKhoa[k].length))),
      h('input', { type: 'search', class: 'o-tim', placeholder: 'Tìm theo mã buổi, tên bài, lớp…', 'aria-label': 'Tìm học liệu', value: L.tim, style: 'flex:1 1 220px',
        oninput: (e) => { L.tim = e.target.value; clearTimeout(L.hen); L.hen = setTimeout(() => { ve(noi); const o = noi.querySelector('.o-tim'); if (o) { o.focus(); o.setSelectionRange(o.value.length, o.value.length); } }, 250); } })),
    buoi.size ? h('div', { class: 'bang-khung' }, h('table', { class: 'bang' },
      h('thead', null, h('tr', null, ['Buổi', 'Học viên xem', 'Mở', 'Đã xem', 'Chỉ thầy (Drive)', ''].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', null, [...buoi.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([ma, fs]) => dongBuoi(ma, fs, noi)))))
      : h('p', { class: 'trong' }, q ? 'Không có học liệu nào khớp.' : 'Khóa ' + L.khoa + ' chưa có học liệu. Thầy kéo thả file PDF hoặc Word vào ô phía trên.')));
}

function dongBuoi(ma, fs, noi) {
  fs.sort(thuTuFile);
  const dau = fs[0], ids = fs.map((x) => x.id);
  const xem = new Set(L.xem.filter((x) => ids.includes(x.hoc_lieu_id)).map((x) => x.ma_hs)).size;
  const tong = soEmKhoa(dau.khoa);
  const tuongLai = dau.mo_tu && dau.mo_tu > homNay();
  const chip = !dau.mo ? h('span', { class: 'chip' }, 'Đang đóng') : tuongLai ? h('span', { class: 'chip do' }, 'Tự mở ' + ngayVN(dau.mo_tu)) : h('span', { class: 'chip xong' }, 'Đang mở');
  const doiMo = async (thay) => {
    try { const moi = await Promise.all(fs.map((x) => suaHocLieu(x.id, thay))); moi.forEach((m) => { const i = L.ds.findIndex((x) => x.id === m.id); if (i >= 0) L.ds[i] = m; }); bao('Đã lưu ' + ma + '.', 3); ve(noi); }
    catch (e) { bao(e.message, 6); }
  };
  const goc = L.goc.filter((g) => g.ma_buoi === ma);
  return h('tr', null,
    h('td', null, h('b', null, ma), ' ', dau.ten, h('br'), h('span', { class: 'mo' }, KY[dau.ky_nang] + ' · buổi ' + dau.so_buoi)),
    h('td', null, fs.map((x, i) => [i ? ' · ' : '', h('a', { href: '#', title: x.ten || '', onclick: (e) => { e.preventDefault(); moFile(x.id); } }, tenFile(x)),
      h('span', { class: 'mo' }, ' (' + x.so_trang + ' tr' + (x.dong_dau ? ', đã đóng dấu' : '') + ')')])),
    h('td', null, h('div', { style: 'display:flex;flex-direction:column;gap:6px;align-items:flex-start' }, chip,
      h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center' },
        h('button', { class: 'nut nho', type: 'button', onclick: () => doiMo({ mo: !dau.mo }) }, dau.mo ? 'Đóng' : 'Mở'),
        h('label', { class: 'mo', style: 'display:inline-flex;align-items:center;gap:4px' }, 'từ',
          h('input', { type: 'date', value: dau.mo_tu || '', 'aria-label': 'Ngày tự mở ' + ma, style: 'min-height:36px;border:1px solid var(--ke);border-radius:8px;padding:0 6px;font:inherit;font-size:13px',
            onchange: (e) => doiMo({ mo_tu: e.target.value || null }) }))))),
    h('td', { style: 'white-space:nowrap' }, dau.mo && !tuongLai ? xem + '/' + tong + ' em' : h('span', { class: 'mo' }, '—')),
    h('td', null, h('div', { style: 'display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center' },
      goc.map((g) => h('span', { style: 'white-space:nowrap' }, h('a', { href: g.url, target: '_blank', rel: 'noopener' }, g.ten),
        h('button', { class: 'nut-x', type: 'button', 'aria-label': 'Bỏ link ' + g.ten, onclick: async () => {
          if (!(await hoi({ tieuDe: 'Bỏ link "' + g.ten + '"?', noiDung: 'Chỉ bỏ link trên web, file trên Drive không bị xóa.', co: 'Bỏ link' }))) return;
          try { await xoaLinkGoc(g.id); L.goc = L.goc.filter((x) => x.id !== g.id); ve(noi); } catch (e) { bao(e.message, 6); }
        } }, '×'))),
      h('button', { class: 'nut nho', type: 'button', onclick: (e) => moGanLink(e.currentTarget, ma, noi) }, '+ Gắn link Drive'))),
    h('td', { style: 'text-align:right' }, fs.map((x) => h('button', { class: 'nut nho', type: 'button', style: 'color:var(--sai);margin:2px', onclick: async () => {
      if (!(await hoi({ tieuDe: 'Xóa ' + tenFile(x) + ' ' + ma + '?', noiDung: 'Học viên sẽ không thấy file này nữa. File gốc trên Drive vẫn còn.', co: 'Xóa' }))) return;
      try { await xoaHocLieu(x.id); L.ds = L.ds.filter((y) => y.id !== x.id); bao('Đã xóa.', 3); ve(noi); } catch (e) { bao(e.message, 6); }
    } }, 'Xóa ' + tenFile(x)))));
}

function moGanLink(nut, ma, noi) {
  const ten = h('input', { placeholder: 'Tên (vd Docs gốc, Giáo án)', 'aria-label': 'Tên link', maxlength: '60', style: 'min-height:36px;border:1px solid var(--ke);border-radius:8px;padding:0 8px;font:inherit;font-size:13px;width:150px' });
  const url = h('input', { type: 'url', placeholder: 'https://docs.google.com/…', 'aria-label': 'Link Drive', style: 'min-height:36px;border:1px solid var(--ke);border-radius:8px;padding:0 8px;font:inherit;font-size:13px;width:220px' });
  const o = h('form', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center', onsubmit: async (e) => {
    e.preventDefault();
    const t = ten.value.trim() || 'File gốc', u = url.value.trim();
    if (!/^https:\/\/(docs|drive)\.google\.com\//.test(u)) { bao('Link phải bắt đầu bằng https://docs.google.com/ hoặc https://drive.google.com/', 6); url.focus(); return; }
    try { L.goc.push(await themLinkGoc(ma, t, u)); bao('Đã gắn link.', 3); ve(noi); } catch (er) { bao(er.message, 6); }
  } }, ten, url, h('button', { class: 'nut chinh nho', type: 'submit' }, 'Lưu'), h('button', { class: 'nut nho', type: 'button', onclick: () => ve(noi) }, 'Thôi'));
  nut.replaceWith(o); ten.focus();
}

async function moFile(id) {
  const cua = window.open('', '_blank'); // mở tab ngay khi bấm để trình duyệt không chặn
  try { const { url } = await linkHocLieu(id); if (cua) cua.location = url; else location.href = url; }
  catch (e) { if (cua) cua.close(); bao(e.message, 6); }
}

/* ---------- Hàng chờ đăng ---------- */
function them(files, noi) {
  [...files].forEach((f) => {
    const t = docTenFile(f.name);
    const loi = /\.doc$/i.test(f.name) ? 'File .doc đời cũ: thầy mở rồi lưu thành .docx' : !/\.(pdf|docx)$/i.test(f.name) ? 'Chỉ nhận PDF hoặc Word (.docx)' : !t ? 'Tên file chưa đúng quy tắc' : laWord(f) && f.size > 25 * 1048576 ? 'File Word lớn quá 25 MB' : f.size > 60 * 1048576 ? 'File lớn quá 60 MB' : '';
    const cu = t && L.ds.find((x) => x.ma_buoi === t.maBuoi && x.loai === t.loai && (x.lop || '') === t.lop);
    const soEmLop = t && t.lop ? L.hs.filter((x) => String(x.lop || '').toUpperCase() === t.lop).length : 0;
    L.cho.push({ f, t, loi, cu, soEmLop, moTu: homNay(), dongDau: t ? t.loai.startsWith('SL') || t.loai === 'CN' : false, trangThai: '' });
  });
  ve(noi);
}

function veCho(noi) {
  const dung = L.cho.filter((x) => !x.loi && !x.xong);
  const nut = h('button', { class: 'nut chinh', type: 'button', disabled: !dung.length, onclick: async () => {
    nut.disabled = true;
    for (const x of dung) {
      try {
        x.trangThai = 'Đang xử lý…'; ve(noi);
        let pdf = x.f;
        if (laWord(x.f)) { x.trangThai = 'Đang đổi Word sang PDF…'; ve(noi); pdf = await doiWordSangPdf(x.f); x.trangThai = 'Đang xử lý…'; ve(noi); }
        const { blob, soTrang } = await xuLyPdf(pdf, x.dongDau);
        x.trangThai = 'Đang tải lên…'; ve(noi);
        const khoaR2 = await taiHocLieu(blob);
        const moi = await luuHocLieu({ ma_buoi: x.t.maBuoi, loai: x.t.loai, khoa: x.t.khoa, ky_nang: x.t.kyNang, so_buoi: x.t.soBuoi,
          ten: x.t.ten, lop: x.t.lop, ngay_hoc: x.t.ngayHoc, khoa_r2: khoaR2, so_trang: soTrang, kich_thuoc: blob.size, mo: true, mo_tu: x.moTu && x.moTu > homNay() ? x.moTu : null, dong_dau: x.dongDau });
        L.ds = L.ds.filter((y) => !(y.ma_buoi === moi.ma_buoi && y.loai === moi.loai && (y.lop || '') === (moi.lop || ''))).concat(moi);
        x.xong = true; x.trangThai = 'Đã đăng';
      } catch (e) { x.trangThai = ''; x.loi = x.t.loai === 'CN' && /hoc_lieu_loai_check|check constraint|lop|ngay_hoc|column|schema cache/i.test(e.message) ? 'Web chưa nhận note buổi học: thầy chạy file SQL 20261215000002_note_buoi_hoc.sql trong Supabase trước' : /hoc_lieu_loai_check|violates check constraint/i.test(e.message) && x.t.loai.length > 2 ? 'Web chưa nhận ' + x.t.loai + ': thầy chạy file SQL 20261215000001_hoc_lieu_nhieu_file.sql trong Supabase trước' : e.message; }
    }
    const loi = L.cho.filter((x) => x.loi).length;
    bao(loi ? 'Đăng xong, ' + loi + ' file chưa được (xem lý do trong bảng).' : 'Đã đăng ' + dung.length + ' file. Học viên thấy ngay (hoặc từ ngày mở).', 6);
    L.cho = L.cho.filter((x) => !x.xong);
    if (dung.length) L.khoa = dung[0].t.khoa;
    ve(noi);
  } }, 'Đăng ' + dung.length + ' file');
  return h('section', { class: 'the-phu hl-cho', 'aria-label': 'File vừa thả' },
    h('div', { style: 'display:flex;align-items:center;gap:8px' }, h('h2', { style: 'margin:0;font-size:16px;flex:1' }, 'Vừa thả ' + L.cho.length + ' file · kiểm tra rồi bấm Đăng'),
      h('button', { class: 'nut nho', type: 'button', onclick: () => { L.cho = []; ve(noi); } }, 'Bỏ hết')),
    h('div', { class: 'bang-khung', style: 'border:0' }, h('table', { class: 'bang' },
      h('thead', null, h('tr', null, ['File', 'Web hiểu là', 'Mở cho học viên từ', 'Watermark + chân trang', ''].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', null, L.cho.map((x, i) => {
        const [m, nhat, dam] = x.t ? MAU[x.t.khoa] : [];
        return h('tr', null,
          h('td', null, h('b', null, x.f.name), h('br'), h('span', { class: 'mo' }, mb(x.f.size) + (laWord(x.f) ? ' · Word → web đổi sang PDF' : ''))),
          h('td', null, x.loi ? h('span', { class: 'canh-bao' }, '⚠ ' + x.loi) : [h('span', { class: 'chip', style: 'background:' + nhat + ';color:' + dam }, x.t.khoa), ' ' + KY[x.t.kyNang] + ' · buổi ' + String(x.t.soBuoi).padStart(2, '0') + ' · ' + tenLoai(x.t.loai),
            x.t.lop ? h('span', { style: 'display:block' }, 'Lớp ' + x.t.lop + ' · học ngày ' + ngayVN(x.t.ngayHoc) + ' · chỉ lớp này thấy') : null,
            x.t.lop && !x.soEmLop ? h('span', { class: 'canh-bao', style: 'display:block' }, '⚠ Chưa có học viên nào ở lớp ' + x.t.lop + '. Thầy xem lại tên lớp trong tên file.') : null,
            x.cu ? h('span', { class: 'mo', style: 'display:block' }, 'Sẽ thay ' + (x.t.lop ? 'note cũ của lớp ' + x.t.lop : tenLoai(x.t.loai) + ' cũ') + ' ở buổi này') : null]),
          h('td', null, x.loi ? null : h('input', { type: 'date', value: x.moTu, 'aria-label': 'Ngày mở ' + x.f.name, style: 'min-height:40px;border:1px solid var(--ke);border-radius:10px;padding:0 8px;font:inherit', onchange: (e) => { x.moTu = e.target.value; } })),
          h('td', null, x.loi ? null : h('label', { style: 'display:inline-flex;align-items:center;gap:8px' },
            h('input', { type: 'checkbox', checked: x.dongDau, style: 'width:18px;height:18px;accent-color:var(--cam)', onchange: (e) => { x.dongDau = e.target.checked; ve(noi); } }), x.dongDau ? 'Web tự thêm' : 'File đã có sẵn')),
          h('td', { style: 'text-align:right;white-space:nowrap' }, x.trangThai ? h('span', { class: 'mo' }, x.trangThai) : h('button', { class: 'nut-x', type: 'button', 'aria-label': 'Bỏ ' + x.f.name, onclick: () => { L.cho.splice(i, 1); ve(noi); } }, '×')));
      })))),
    h('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, nut,
      h('span', { class: 'mo' }, 'Handout xuất từ mẫu Docs đã có watermark + chân trang thì để "File đã có sẵn" (không in hai lần). Slide và note mặc định để web tự thêm.')));
}
