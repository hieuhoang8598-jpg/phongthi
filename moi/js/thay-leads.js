// Trang thầy · Sales → Leads: khách tiềm năng theo từng bước, nhật ký trao đổi, hẹn follow, chốt thành học viên.
//   #/thay/leads · /<id> · /moi · /chot/<id>
import { h, bao, hoi } from './giao-dien.js';
import { layLeads, luuLead, xoaLead, ghiNhatKy, xoaNhatKy, layHocPhi, layGoiHoc, layHocSinhGon, layLopLich, themHocVien, suaHocVien, suaHoSo, themLop, luuDanhGia, layDanhGia, luuDangKy, layNoiDungLop, luuNoiDungLop } from './sb.js';
import { locBuoi } from './lo-trinh.js';
import { tuSoan } from './thay-lead-test.js';
import { veMail } from './thay-mail.js';
import { docSo, hopLeBand } from './thay-ho-so.js';
import { khungDangKy, o, nutLuu, lam, oLoi } from './thay-hoc-phi.js';
import { veTest, vePhieuTest, coDiem } from './thay-lead-test.js';
import { huyChotKhach, hoiLyDo } from './huy-chot.js';

const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
export const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const congNgay = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const ng = (d) => d.slice(8) + '/' + d.slice(5, 7), thangVN = (t) => (t ? new Date(Date.parse(t) + 7 * 3600e3).toISOString().slice(0, 7) : '');
export const BUOC = ['Mới', 'Đã tư vấn', 'Hẹn test', 'Đã test'];
export const dangTheo = (l) => BUOC.includes(l.buoc);
/** Khách cần liên hệ hôm nay: tới / quá ngày hẹn, hoặc đang theo mà chưa có hẹn nào */
export const canFollow = (l, nay = homNay()) => dangTheo(l) && (!l.hen || l.hen <= nay);
const NGUON = ['Facebook', 'Zalo', 'TikTok', 'Giới thiệu', 'Người quen', 'Học viên cũ'], KENH = ['Zalo', 'Gọi điện', 'Gặp trực tiếp', 'Facebook', 'Khác'];
let D = null, q = '', nguon = '', mo = 'chua';

export function chuDiem(d) {
  if (!d || !Object.values(d).some((v) => typeof v === 'number')) return '';
  if (d.nen) return 'Ngữ pháp ' + (d.nguPhap ?? '—') + ' · Ngữ âm ' + (d.nguAm ?? '—') + ' · Từ vựng ' + (d.tuVung ?? '—') + ' (thang 10)';
  const bo = ['l', 'r', 'w', 's'], du = bo.every((k) => d[k] != null), oa = du ? Math.floor(bo.reduce((s, k) => s + d[k], 0) / 4 * 2 + .5) / 2 : null;
  return bo.filter((k) => d[k] != null).map((k) => k.toUpperCase() + ' ' + d[k].toFixed(1)).join(' · ') + (du ? ' · Overall ' + oa.toFixed(1) : '');
}
function nhanHen(l) {
  if (!l.hen) return h('span', { class: 'chip do' }, 'chưa hẹn');
  const c = Math.round((Date.parse(l.hen) - Date.parse(homNay())) / 864e5);
  return h('span', { class: 'chip ' + (c < 0 ? 'sai' : c === 0 ? 'do' : 'ep-chua') }, c < 0 ? 'quá hẹn ' + -c + ' ngày' : c === 0 ? 'hôm nay' : 'hẹn ' + ng(l.hen));
}

export async function veLeads(noi, muc, phu) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải leads…'));
  try { D = { noi, ds: await layLeads() }; } catch (e) { noi.replaceChildren(h('h1', { class: 'tieu-de-trang' }, 'Leads'), h('p', { class: 'loi' }, e.message)); return; }
  if ((muc === 'test' || muc === 'phieu') && phu) { const l = D.ds.find((x) => String(x.id) === phu); if (l) return muc === 'phieu' ? vePhieuTest(noi, l) : l.buoc === 'Đã chốt' ? void (location.hash = '#/thay/leads/' + l.id) : veTest(noi, l, taiLai); }
  if (muc === 'chot') { const l = D.ds.find((x) => String(x.id) === phu); if (l) return veChot(l); }
  if (muc === 'mail') { const l = D.ds.find((x) => String(x.id) === phu); if (l) return veMail(noi, l, taiLai); }
  ve();
  if (muc === 'moi') moSua(null); else { const l = D.ds.find((x) => String(x.id) === muc); if (l) moLead(l); }
}
const taiLai = (id) => { history.replaceState(null, '', '#/thay/leads' + (id ? '/' + id : '')); return veLeads(D.noi, id ? String(id) : ''); };

function ve() {
  D.than = h('div', { style: 'display:flex;flex-direction:column;gap:14px' });
  D.canh = h('aside', { class: 'form-hv hp-canh', 'aria-label': 'Chi tiết khách', hidden: true });
  const cac = [...new Set(D.ds.map((l) => l.nguon).filter(Boolean))].sort();
  dat(D.noi, h('div', { class: 'hv-khung' }, h('div', { class: 'hv-chinh' },
    h('div', { class: 'hp-dau' }, h('h1', { class: 'tieu-de-trang' }, 'Leads ', h('span', { class: 'phu', style: 'font-size:20px' }, '(' + D.ds.filter(dangTheo).length + ' đang theo)')),
      h('button', { class: 'nut chinh', type: 'button', onclick: () => moSua(null) }, '+ Thêm khách')),
    h('div', { class: 'hv-loc' }, h('input', { type: 'search', class: 'o-tim', placeholder: 'Tìm theo tên, số điện thoại…', 'aria-label': 'Tìm khách', value: q, oninput: (e) => { q = e.target.value; veThan(); } }),
      h('select', { class: 'o-nguon', 'aria-label': 'Lọc nguồn', onchange: (e) => { nguon = e.target.value; veThan(); } }, h('option', { value: '' }, 'Mọi nguồn'), cac.map((x) => h('option', { selected: x === nguon }, x)))),
    D.than), D.canh));
  veThan();
}

function veThan() {
  const k = q.trim().toLowerCase(), ds = D.ds.filter((l) => (!nguon || l.nguon === nguon) && (!k || [l.ho_ten, l.phu_huynh, l.lien_he].some((v) => v.toLowerCase().includes(k))));
  const the = (l) => h('button', { type: 'button', class: 'ld-the' + (D.mo === l.id ? ' dang-mo' : ''), onclick: () => moLead(l) }, h('b', null, l.ho_ten), l.nhu_cau ? h('span', { class: 'phu ld-nc' }, l.nhu_cau) : null, h('span', { class: 'ld-duoi' }, h('small', { class: 'phu' }, l.nguon || ''), dangTheo(l) ? nhanHen(l) : null));
  const thang = homNay().slice(0, 7), chot = ds.filter((l) => l.buoc === 'Đã chốt'), khong = ds.filter((l) => l.buoc === 'Không chốt'), trong = (x) => x.filter((l) => thangVN(l.ket_luc) === thang).length;
  const cu = { chot, khong }[mo];
  const nut = (m, chu, x) => h('button', { type: 'button', 'aria-expanded': String(mo === m), 'aria-pressed': String(mo === m), onclick: () => { mo = mo === m ? 'chua' : m; veThan(); } }, chu + ' ' + x.length + ' · tháng này ' + trong(x));
  dat(D.than, D.ds.length ? null : h('p', { class: 'trong' }, 'Chưa có khách nào. Thầy bấm "+ Thêm khách" để ghi người đầu tiên.'),
    h('div', { class: 'ld-cot' }, BUOC.map((b) => { const x = ds.filter((l) => l.buoc === b).sort((a, c) => (a.hen || '0').localeCompare(c.hen || '0')); return h('section', { 'aria-label': b }, h('h2', null, b, h('span', null, x.length)), x.map(the)); })),
    h('div', { class: 'loc' }, nut('chot', 'Đã chốt', chot), nut('khong', 'Không chốt', khong)),
    cu ? (cu.length ? h('div', { class: 'ld-cu' }, cu.slice().sort((a, b) => ((a.ket_luc || '') < (b.ket_luc || '') ? 1 : -1)).map((l) => h('button', { type: 'button', class: 'ld-the', onclick: () => moLead(l) }, h('b', null, l.ho_ten), h('span', { class: 'phu' }, l.buoc === 'Đã chốt' ? 'chốt ' + (l.ket_luc ? ng(new Date(Date.parse(l.ket_luc) + 7 * 3600e3).toISOString().slice(0, 10)) : '') : l.ly_do || 'không ghi lý do')))) : h('p', { class: 'phu' }, 'Chưa có khách nào.')) : null);
}

function moCanh(tieuDe, phu, ...con) {
  D.canh.hidden = false;
  dat(D.canh, h('div', { style: 'display:flex;justify-content:space-between;gap:8px;align-items:flex-start' }, h('div', { style: 'min-width:0' }, h('h2', { tabindex: '-1' }, tieuDe), phu),
    h('button', { class: 'nut', type: 'button', 'aria-label': 'Đóng', style: 'min-height:40px;width:40px;padding:0;flex:none', onclick: () => { D.canh.hidden = true; D.mo = null; veThan(); } }, '✕')), con);
  const t = D.canh.getBoundingClientRect().top; if (t > innerHeight * .7 || t < 0) D.canh.scrollIntoView({ block: 'start' });
  D.canh.querySelector('h2').focus({ preventScroll: true });
}

/** Khối kết quả test trong khung chi tiết: nhập / sửa, xem PDF. Đã chốt thì điểm sửa ở hồ sơ học viên */
function khoiTest(l) {
  const co = coDiem(l.diem), coGi = co || l.nhan_xet || ((l.lo_trinh || {}).chang || []).length, chot = l.buoc === 'Đã chốt';
  if (l.buoc !== 'Đã test' && !coGi) return null;
  return h('div', { class: 'hp-khung' }, h('b', null, 'Test đầu vào và lộ trình'), l.nhan_xet ? h('p', { class: 'td-gon' }, l.nhan_xet) : null, !coGi ? h('p', { class: 'phu' }, 'Nhập điểm, nhận xét, lộ trình rồi xuất PDF gửi phụ huynh.') : null,
    h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, l.buoc !== 'Đã test' ? null : h('a', { class: 'nut nho', href: '#/thay/leads/test/' + l.id }, coGi ? 'Sửa kết quả test' : 'Nhập kết quả test'), coGi ? h('a', { class: 'nut nho', href: '#/thay/leads/phieu/' + l.id }, 'Xem PDF') : null),
    chot && co ? h('p', { class: 'phu' }, 'Điểm và nhận xét đã vào hồ sơ. Muốn sửa thì sửa ở hồ sơ học viên.') : null);
}

function moLead(l) {
  D.mo = l.id; veThan();
  const loiE = oLoi(), theo = dangTheo(l), dong2 = (a, b) => (b ? [h('dt', null, a), h('dd', null, b)] : null);
  const doi = async (thay, chu) => { try { await luuLead(l.id, thay); bao(chu || 'Đã lưu.', 3); await taiLai(l.id); } catch (e) { bao(e.message, 7); } };
  const buoc = h('select', { onchange: (e) => doi({ buoc: e.target.value }, 'Đã chuyển sang ' + e.target.value + '.') }, BUOC.map((b) => h('option', { selected: b === l.buoc }, b)));
  const kenh = h('select', null, KENH.map((x) => h('option', null, x))), nd = h('textarea', { rows: '3', maxlength: '2000', placeholder: 'Đã nói gì, khách trả lời thế nào…' }), ngay = h('input', { type: 'date', value: homNay(), max: homNay() }), hen = h('input', { type: 'date', value: l.hen && l.hen > homNay() ? l.hen : '' });
  const nhanh = (n, chu) => h('button', { class: 'nut nho', type: 'button', onclick: () => { hen.value = congNgay(homNay(), n); } }, chu), nut = nutLuu('Lưu trao đổi và hẹn');
  moCanh(l.ho_ten, h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:4px' }, h('span', { class: 'chip ' + (l.buoc === 'Đã chốt' ? 'xong' : l.buoc === 'Không chốt' ? 'ep-sap' : 'do') }, l.buoc), theo ? nhanHen(l) : null),
    h('dl', { class: 'ld-tt' }, dong2('Phụ huynh', l.phu_huynh), dong2('Liên hệ', l.lien_he), dong2('Nguồn', l.nguon), dong2('Nhu cầu', l.nhu_cau), dong2('Mục tiêu', l.muc_tieu ? l.muc_tieu.toFixed(1) : ''), dong2('Test', [l.test_ngay ? ng(l.test_ngay) : '', chuDiem(l.diem)].filter(Boolean).join(' · ')), dong2('Lý do', l.ly_do)),
    theo ? null : khoiTest(l),
    theo ? [o('ld-buoc', 'Bước', buoc), l.buoc === 'Đã test' ? khoiTest(l) : null, // thầy chốt 22/12: tới bước Đã test mới hiện phần nhập điểm
      h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, h('a', { class: 'nut chinh', href: '#/thay/leads/chot/' + l.id, style: 'flex:1 1 140px' }, 'Chốt'), h('button', { class: 'nut', type: 'button', style: 'flex:1 1 140px', onclick: async () => {
        const ld = await hoiLyDo({ tieuDe: l.ho_ten + ' không học?', noiDung: 'Khách chuyển sang cột Không chốt, thầy mở lại được bất cứ lúc nào.', co: 'Không chốt' }); if (ld != null) doi({ buoc: 'Không chốt', ly_do: ld, ket_luc: new Date().toISOString() }); } }, 'Không chốt')),
      h('form', { onsubmit: (e) => { e.preventDefault(); lam(nut, loiE, async () => {
        const co = nd.value.trim();
        if (!co && (hen.value || null) === l.hen) throw new Error('Thầy ghi nội dung trao đổi hoặc chọn ngày hẹn nhé.');
        if (hen.value && hen.value < homNay()) throw new Error('Ngày hẹn phải từ hôm nay trở đi.');
        if (co) await ghiNhatKy({ lead: l.id, ngay: ngay.value || homNay(), kenh: kenh.value, noi_dung: co });
        const thay = { hen: hen.value || null }; if (co && l.buoc === 'Mới') thay.buoc = 'Đã tư vấn';
        await luuLead(l.id, thay); bao('Đã lưu.', 3); await taiLai(l.id);
      }); } }, h('h3', null, 'Ghi trao đổi'), loiE, o('ld-nd', 'Nội dung', nd), h('div', { class: 'hp-luoi' }, o('ld-kenh', 'Qua', kenh), o('ld-ngay', 'Ngày', ngay), o('ld-hen', 'Hẹn follow tiếp', hen, null, true)), h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, nhanh(1, 'Ngày mai'), nhanh(3, '3 ngày nữa'), nhanh(7, '1 tuần nữa')), nut)]
      : l.buoc === 'Không chốt' ? h('button', { class: 'nut', type: 'button', onclick: () => doi({ buoc: l.nk.length ? 'Đã tư vấn' : 'Mới', ly_do: '', ket_luc: null, hen: homNay() }, 'Đã mở lại, hẹn follow hôm nay.') }, 'Theo lại khách này')
        : [l.ma_hs ? h('a', { class: 'nut', href: '#/thay/hoc-vien/' + encodeURIComponent(l.ma_hs) }, 'Mở hồ sơ học viên') : null, l.dang_ky ? h('a', { class: 'nut', href: '#/thay/hoc-phi/' + encodeURIComponent(l.dang_ky) }, 'Mở học phí') : null,
          l.ma_hs ? h('button', { class: 'nut nho', type: 'button', style: 'color:var(--sai);align-self:flex-start', onclick: async () => { const hp = await layHocPhi().catch(() => ({ dk: [] })); if (await huyChotKhach(l, hp.dk.filter((d) => d.ma_hs === l.ma_hs))) await taiLai(l.id); } }, 'Khách đổi ý: hủy chốt') : null],
    l.nk.length ? h('div', null, h('h3', null, 'Nhật ký'), h('ul', { class: 'ld-nk' }, l.nk.map((n) => h('li', null, h('small', { class: 'phu' }, ng(n.ngay) + (n.kenh ? ' · ' + n.kenh : '')), h('div', { style: 'white-space:pre-line' }, n.noi_dung),
      h('button', { class: 'nut-x', type: 'button', 'aria-label': 'Xóa dòng nhật ký ngày ' + ng(n.ngay), onclick: async () => { if (!(await hoi({ tieuDe: 'Xóa dòng nhật ký này?', co: 'Xóa' }))) return; try { await xoaNhatKy(n.id); await taiLai(l.id); } catch (e) { bao(e.message, 6); } } }, '✕'))))) : null,
    h('div', { style: 'border-top:1px solid var(--ke);padding-top:14px;display:flex;gap:8px;flex-wrap:wrap' }, h('button', { class: 'nut nho', type: 'button', onclick: () => moSua(l) }, 'Sửa thông tin'),
      l.buoc === 'Đã chốt' && l.ma_hs ? h('a', { class: 'nut nho', href: '#/thay/leads/mail/' + l.id }, 'Mail xác nhận') : null,
      l.buoc === 'Đã chốt' && l.ma_hs && locBuoi((((l.lo_trinh || {}).chang || [])[0] || {}).buoi_ds).length
        ? h('button', { class: 'nut nho', type: 'button', onclick: () => dayLoTrinh(l) }, 'Đẩy lộ trình sang lớp') : null,
      l.buoc !== 'Đã chốt' ? h('button', { class: 'nut nho', type: 'button', style: 'color:var(--sai)', onclick: async () => { if (!(await hoi({ tieuDe: 'Xóa ' + l.ho_ten + ' khỏi Leads?', noiDung: 'Nhật ký trao đổi cũng bị xóa. Khách không học nữa thì nên bấm Không chốt để còn thống kê.', co: 'Xóa', khong: 'Giữ lại' }))) return; try { await xoaLead(l.id); await taiLai(); } catch (e) { bao(e.message, 6); } } }, 'Xóa') : null));
}

function moSua(l) {
  D.mo = l ? l.id : null; veThan();
  const loiE = oLoi(), nut = nutLuu(l ? 'Lưu thay đổi' : 'Lưu khách'), x = l || { diem: {} }, inp = (v, them) => h('input', { autocomplete: 'off', value: v || '', ...them });
  const ten = inp(x.ho_ten, { maxlength: '100' }), ph = inp(x.phu_huynh, { maxlength: '100' }), lh = inp(x.lien_he, { maxlength: '200', placeholder: 'Số điện thoại, Zalo, link Facebook' }), ngu = inp(x.nguon, { list: 'ds-nguon', maxlength: '60' });
  const nc = h('textarea', { rows: '2', maxlength: '1000' }); nc.value = x.nhu_cau || '';
  const hen = inp(l ? l.hen : homNay(), { type: 'date' }), tn = inp(x.test_ngay, { type: 'date' }), mt = inp(x.muc_tieu ? x.muc_tieu.toFixed(1) : '', { inputmode: 'decimal', placeholder: 'vd 6.5' });
  moCanh(l ? 'Sửa ' + l.ho_ten : 'Thêm khách', null, h('form', { onsubmit: (e) => { e.preventDefault(); lam(nut, loiE, async () => {
    if (!ten.value.trim()) throw new Error('Thầy nhập tên học viên nhé.');
    const m = docSo(mt.value); if (Number.isNaN(m) || (m != null && (!hopLeBand(m) || m < 1))) throw new Error('Mục tiêu là band từ 1 đến 9, bước 0.5.');
    const d = { ho_ten: ten.value.replace(/\s+/g, ' ').trim(), phu_huynh: ph.value.trim(), lien_he: lh.value.trim(), nguon: ngu.value.trim(), nhu_cau: nc.value.trim(), hen: hen.value || null, test_ngay: tn.value || null, muc_tieu: m };
    // điền ngày test thì tự chuyển bước cho khớp, không lùi bước
    const cu = l ? l.buoc : 'Mới', nen2 = tn.value ? 'Hẹn test' : cu; if (BUOC.includes(cu) && BUOC.indexOf(nen2) > BUOC.indexOf(cu)) d.buoc = nen2;
    const r = await luuLead(l && l.id, d); bao('Đã lưu.', 3); await taiLai(r.id);
  }); } }, loiE, h('div', { class: 'hp-luoi' }, o('ls-ten', 'Tên học viên', ten, null, true), o('ls-ph', 'Phụ huynh', ph), o('ls-nguon', 'Nguồn', ngu), h('datalist', { id: 'ds-nguon' }, [...new Set([...NGUON, ...D.ds.map((y) => y.nguon).filter(Boolean)])].map((v) => h('option', { value: v }))),
    o('ls-lh', 'Liên hệ', lh, null, true), o('ls-nc', 'Nhu cầu', nc, null, true), o('ls-mt', 'Mục tiêu (band)', mt), o('ls-hen', 'Hẹn follow', hen), o('ls-tn', 'Ngày test', tn)),
    nut));
  ten.focus();
}

/** Đẩy lộ trình trong phiếu test sang lớp của em, để trang Lớp hiện nội dung từng buổi khi điểm danh */
async function dayLoTrinh(l) {
  const dsB = locBuoi((((l.lo_trinh || {}).chang || [])[0] || {}).buoi_ds);
  if (!dsB.length) return bao('Khách này chưa soạn lộ trình từng buổi trong phiếu test.', 6);
  let dk;
  try { const hp = await layHocPhi(); dk = hp.dk.find((x) => x.ma === l.dang_ky) || hp.dk.find((x) => x.ma_hs === l.ma_hs && x.trang_thai === 'Đang học'); }
  catch (e) { return bao(e.message, 6); }
  if (!dk || !dk.lop) return bao('Em này chưa được xếp lớp nên chưa đẩy được. Thầy xếp lớp ở Học phí → Đăng ký trước nhé.', 7);
  let cu = null; try { cu = await layNoiDungLop(dk.lop); } catch (e) { return bao(e.message, 7); }
  if (!(await hoi({ tieuDe: 'Đẩy lộ trình sang lớp ' + dk.lop + '?',
    noiDung: cu && cu.rieng ? 'Lớp này đang có lộ trình riêng. Đẩy sang sẽ thay bằng ' + dsB.length + ' buổi trong phiếu test, nội dung cũ không lấy lại được.'
      : 'Lớp này đang dùng Roadmap chung của khóa. Đẩy sang thì lớp có lộ trình riêng gồm ' + dsB.length + ' buổi trong phiếu test, các lớp khác không đổi.',
    co: 'Đẩy sang', khong: 'Thôi' }))) return;
  try { await luuNoiDungLop(dk.lop, dsB, dsB.length); bao('Đã đẩy ' + dsB.length + ' buổi sang lớp ' + dk.lop + '. Thầy sửa thêm ở Content → Lớp.', 7); }
  catch (e) { bao(e.message, 7); }
}

/* ---------- Chốt: tạo học viên + đăng ký khóa + phiếu báo ---------- */
async function veChot(l) {
  const noi = D.noi; noi.replaceChildren(h('p', { class: 'phu' }, 'Đang mở trang chốt…'));
  let K; try { const [hp, goi, hs, lop] = await Promise.all([layHocPhi(), layGoiHoc(), layHocSinhGon(), layLopLich()]); K = { hp, goi, hs, lop, chot: true }; } catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  if (l.buoc === 'Đã chốt') { noi.replaceChildren(h('p', { class: 'trong' }, 'Khách này đã chốt rồi.'), h('a', { class: 'nut', href: '#/thay/leads/' + l.id }, '← Leads')); return; }
  const loiE = oLoi(), nut = nutLuu('Chốt và tạo học viên'), k = khungDangKy(K, null, ''), inp = (v, them) => h('input', { autocomplete: 'off', value: v || '', ...them });
  // hạn đóng đã báo khách trong phiếu test → điền sẵn hai đợt để Service nhắc đúng ngày
  k.datDot([(l.lo_trinh || {}).han1, (l.lo_trinh || {}).han2]);
  const ten = inp(l.ho_ten, { maxlength: '100' }), ph = inp(l.phu_huynh, { maxlength: '100' }), lh = inp(l.lien_he.slice(0, 40), { maxlength: '40' }), em = inp('', { type: 'email', spellcheck: 'false', placeholder: 'vd: ten.hocvien@gmail.com' }), emPh = inp('', { type: 'email', spellcheck: 'false', placeholder: 'để gửi mail xác nhận cho phụ huynh' }), mt = inp(l.muc_tieu ? l.muc_tieu.toFixed(1) : '', { inputmode: 'decimal' });
  const pdf = h('input', { type: 'checkbox', checked: true }), mail = h('input', { type: 'checkbox', checked: true }), diem = chuDiem(l.diem);
  const lamChot = async () => {
    const p = k.nguon(), m = docSo(mt.value), email = em.value.trim().toLowerCase();
    if (!ten.value.trim()) throw new Error('Thầy nhập họ tên học viên nhé.');
    if (Number.isNaN(m) || (m != null && (!hopLeBand(m) || m < 1))) throw new Error('Mục tiêu là band từ 1 đến 9, bước 0.5.');
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Gmail của em chưa đúng dạng.');
    const emailPh = emPh.value.trim().toLowerCase();
    if (emailPh && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailPh)) throw new Error('Email phụ huynh chưa đúng dạng.');
    if (!email && !(await hoi({ tieuDe: 'Chưa có Gmail của em?', noiDung: 'Vẫn chốt được. Em chưa đăng nhập web cho tới khi thầy thêm Gmail ở My students.', co: 'Vẫn chốt' }))) return;
    if (p.lopMoi && !K.lop.some((x) => x.ma === p.lop)) { await themLop(p.lop, p.khoa); K.lop.push({ ma: p.lop, khoa: p.khoa, dang_hoc: true }); }
    // tạo học viên trước, ghi ngay vào lead: lỡ hỏng ở bước sau thì bấm lại không tạo trùng em
    const hs = { ho_ten: ten.value, lop: p.lop, khoa: [p.khoa], ...(email ? { email } : {}) };
    if (l.ma_hs) await suaHocVien(l.ma_hs, { ...hs, dang_hoc: true });
    else { l.ma_hs = (await themHocVien({ email: '', ...hs })).ma_hs; await luuLead(l.id, { ma_hs: l.ma_hs }); }
    if (!l.dkMoi) { const cu = K.hp.dk.find((d) => d.ma_hs === l.ma_hs && d.trang_thai === 'Đang học'); // lần chốt trước đã kịp lưu đăng ký → sửa đăng ký đó
      l.dkMoi = await luuDangKy({ ...p, ...(cu ? { ma: cu.ma, moi: false } : {}), ma_hs: l.ma_hs, phu_huynh: ph.value.trim(), sdt: lh.value.trim() }); }
    await luuLead(l.id, { buoc: 'Đã chốt', dang_ky: l.dkMoi, ket_luc: new Date().toISOString(), hen: null, ly_do: '', ho_ten: ten.value.trim(), phu_huynh: ph.value.trim() });
    const sot = [];
    // lớp 1-1: lộ trình đã soạn trong phiếu test được đẩy sang lớp để điểm danh theo từng buổi
    let ghiLT = '';
    const dau = ((l.lo_trinh || {}).chang || [])[0], dsB = tuSoan(dau) ? locBuoi(dau && dau.buoi_ds) : [];
    if (p.lop && dsB.length) {
      const cu = await layNoiDungLop(p.lop).catch(() => null); // null = chưa chạy SQL lộ trình
      if (p.lopMoi || !(cu && cu.rieng)) await luuNoiDungLop(p.lop, dsB, p.so_buoi || null)
        .then(() => { ghiLT = ' Lộ trình ' + dsB.length + ' buổi đã vào lớp ' + p.lop + ', sửa thêm ở Content → Lớp.'; })
        .catch(() => sot.push('lộ trình của lớp'));
      else ghiLT = ' Lớp ' + p.lop + ' đã có lộ trình riêng nên web giữ nguyên, không ghi đè.';
    }
    const hoSo = { ...(m != null ? { muc_tieu: m } : {}), ...(emailPh ? { email_ph: emailPh } : {}) };
    if (Object.keys(hoSo).length) await suaHoSo(l.ma_hs, hoSo).catch(() => suaHoSo(l.ma_hs, { ...(m != null ? { muc_tieu: m } : {}) }).catch(() => sot.push('mục tiêu')));
    // em từng nghỉ rồi chốt lại thì hồ sơ đã có Đầu vào → không thêm lần nữa
    if (diem && !(await layDanhGia(l.ma_hs).catch(() => [])).some((d) => d.maHS === l.ma_hs && d.lan === 'Đầu vào')) await luuDanhGia({ l: null, r: null, w: null, s: null, nguPhap: null, nguAm: null, tuVung: null, ...l.diem, maHS: l.ma_hs, khoa: p.khoa, lan: 'Đầu vào', ngay: l.test_ngay || homNay(), nhanXet: l.nhan_xet || '' }).catch(() => sot.push('điểm đầu vào'));
    bao('Đã chốt ' + ten.value.trim() + ', tạo học viên ' + l.ma_hs + '.' + ghiLT + (sot.length ? ' Chưa lưu được ' + sot.join(', ') + ', thầy nhập ở hồ sơ em nhé.' : ''), 8);
    location.hash = mail.checked ? '#/thay/leads/mail/' + l.id : pdf.checked && p.dot.length ? '#/thay/hoc-phi/phieu-bao/' + l.dkMoi : '#/thay/hoc-phi/' + l.dkMoi;
  };
  dat(noi, h('a', { href: '#/thay/leads/' + l.id }, '← Leads'), h('h1', { class: 'tieu-de-trang', style: 'margin:6px 0 4px' }, 'Chốt: ' + l.ho_ten), h('p', { class: 'phu', style: 'margin:0 0 18px' }, 'Thông tin lấy sẵn từ Leads. Thầy kiểm tra lại rồi bấm nút cuối trang.'),
    h('form', { class: 'hp-canh ld-chot', onsubmit: (e) => { e.preventDefault(); lam(nut, loiE, lamChot); } },
      h('section', null, h('h2', null, 'Học viên'), h('div', { class: 'hp-luoi' }, o('ch-ten', 'Họ tên', ten), o('ch-em', 'Gmail của em (để đăng nhập)', em), o('ch-ph', 'Phụ huynh', ph), o('ch-emph', 'Email phụ huynh', emPh), o('ch-lh', 'SĐT / Zalo', lh), o('ch-mt', 'Mục tiêu (band)', mt)), diem ? h('p', { class: 'phu' }, 'Điểm đầu vào' + (l.test_ngay ? ' ' + ng(l.test_ngay) : '') + ': ' + diem) : null, diem && l.nhan_xet ? h('p', { class: 'pt-chu' }, l.nhan_xet) : null, diem ? h('p', { class: 'phu' }, 'Điểm và nhận xét sẽ vào hồ sơ học viên ở mốc Đầu vào.') : null),
      h('section', null, h('h2', null, 'Khóa và học phí'), k.than),
      loiE, h('label', { class: 'o-chon' }, mail, 'Soạn mail xác nhận gửi em và phụ huynh'), h('label', { class: 'o-chon' }, pdf, 'Mở phiếu báo học phí (PDF) để gửi phụ huynh'), nut,
      h('p', { class: 'phu' }, 'Em vào My students ngay với nhãn "Chờ đóng đợt đầu" và đăng nhập được bằng Gmail trên.')));
  const dau = ((l.lo_trinh || {}).chang || [])[0]; if (dau) k.datChang(dau); // chặng đầu của lộ trình đã tư vấn
}
