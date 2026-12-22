// Sales → Service: việc chăm sóc học viên đang học. Máy tự nhắc: học phí tới hạn, sắp hết buổi, tới mốc báo phụ huynh.
import { h, bao, hoi } from './giao-dien.js';
import { layHocPhi, layChamSoc, layHocSinhGon, ghiChamSoc, xoaChamSoc } from './sb.js';
import { tinhTatCa, trieu } from './hoc-phi.js';
import { hoiLyDo } from './huy-chot.js';

const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const cach = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const ngayEn = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const NGHI_NHAC = 3; // đã nhắc học phí thì 3 ngày sau mới hiện lại
/** Mốc báo phụ huynh theo Chính sách lớp học: sau 5 buổi, giữa khóa, cuối khóa */
const mocCua = (n) => [['5', 5, 'first 5 sessions'], ['giua', Math.ceil(n / 2), 'mid-course'], ['cuoi', n, 'end of course']].filter(([k, x]) => (k === '5' ? n > 5 : k === 'giua' ? x > 5 : true));
const nhieu = (n, chu) => n + ' ' + chu + (n === 1 ? '' : 's');

/** ds: đăng ký đã tính (tinhTatCa); cs: bảng cham_soc → các việc cần làm, gấp trước */
export function viecService(ds, cs, nay) {
  const ra = [];
  ds.forEach((d) => {
    if (d.trang_thai === 'Đã hủy') return;
    const cua = cs.filter((c) => c.dang_ky === d.ma), log = (v) => cua.filter((c) => c.viec === v);
    if (d.toi && d.conNo > 0) {
      const con = cach(nay, d.toi.han), nhac = log('hoc-phi').filter((c) => c.ngay >= d.toi.han || cach(c.ngay, d.toi.han) <= 3), cuoi = nhac.map((c) => c.ngay).sort().at(-1);
      if (con <= 3 && !(cuoi && cach(cuoi, nay) < NGHI_NHAC)) ra.push({ viec: 'hoc-phi', d, uu: con, ten: (d.daDong === 0 && con >= 0 ? 'first payment' : 'tuition') + ' ' + trieu(con < 0 ? d.quaHan : d.toi.thieu).replace(',', '.') + 'M',
        nhan: con < 0 ? nhieu(-con, 'day') + ' overdue' : con === 0 ? 'today' : 'in ' + nhieu(con, 'day'), mau: con < 0 ? 'sai' : con === 0 ? 'do' : 'ep-chua',
        phu: 'Due ' + ngayEn(d.toi.han) + (nhac.length ? ', reminded ' + (nhac.length === 1 ? 'once' : nhac.length + ' times') + ', last on ' + ngayEn(cuoi) : '') });
    }
    if (d.trang_thai !== 'Đang học') return;
    if (d.sapHet && !log('het-buoi').length) ra.push({ viec: 'het-buoi', d, uu: 1, ten: d.conBuoi > 0 ? nhieu(d.conBuoi, 'session') + ' left' : 'no sessions left', nhan: d.conBuoi > 0 ? 'ending soon' : 'course finished', mau: 'do', phu: 'Ask about the next course or the exam' });
    const m = mocCua(d.so_buoi).filter(([, x]) => d.hoc >= x).at(-1);
    if (m && !log('phu-huynh').some((c) => c.moc === m[0])) ra.push({ viec: 'phu-huynh', moc: m[0], d, uu: 5, ten: 'parent update', nhan: m[2], mau: 'ep-chua', phu: nhieu(d.hoc, 'session') + ' done out of ' + d.so_buoi });
  });
  return ra.sort((a, b) => a.uu - b.uu);
}

const VIEC = { 'hoc-phi': ['Reminded about tuition', ['Đã nhắn Zalo cho phụ huynh', 'Đã gọi điện', 'Hẹn đóng sau']], 'het-buoi': ['Asked about the next step', ['Học tiếp khóa sau', 'Đi thi', 'Tạm dừng']], 'phu-huynh': ['Updated the parent', ['Đã nhắn Zalo cho phụ huynh', 'Đã gọi điện']] };
/** Một dòng việc, dùng cho Today và Service. xong(): gọi sau khi ghi */
export function dongViec(v, ten, xong) {
  return h('div', { class: 'td-dong' }, h('div', { class: 'td-chinh' }, h('div', null, h('a', { href: '#/thay/hoc-vien/' + encodeURIComponent(v.d.ma_hs) }, ten), ' · ' + v.ten + ' ', h('span', { class: 'chip ' + v.mau }, v.nhan)), h('small', { class: 'phu' }, v.phu)),
    h('div', { class: 'td-nut' }, v.viec !== 'phu-huynh' ? h('a', { class: 'nut nho', href: '#/thay/hoc-phi/' + encodeURIComponent(v.d.ma) }, 'View') : null,
      h('button', { class: 'nut nho', type: 'button', onclick: async () => {
        const nd = await hoiLyDo({ tieuDe: VIEC[v.viec][0], noiDung: ten + (v.viec === 'hoc-phi' ? '. This will not record a payment; it hides the task for 3 days.' : ''), nhan: 'Note', goiY: VIEC[v.viec][1], cho: 'What was said or agreed (optional)', co: 'Save', khong: 'Cancel' }); if (nd == null) return;
        try { await ghiChamSoc({ ma_hs: v.d.ma_hs, dang_ky: v.d.ma, viec: v.viec, moc: v.moc || '', ngay: homNay(), noi_dung: nd }); bao('Saved.', 3); await xong(); } catch (e) { bao(e.message, 7); } } }, 'Log')));
}

export async function veService(noi) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Loading…'));
  let hp, cs, hs; try { [hp, cs, hs] = await Promise.all([layHocPhi(), layChamSoc(), layHocSinhGon()]); } catch (e) { noi.replaceChildren(h('h1', { class: 'tieu-de-trang' }, 'Service'), h('p', { class: 'loi' }, e.message)); return; }
  const ten = Object.fromEntries(hs.map((x) => [x.ma_hs, x.ho_ten])), viec = viecService(tinhTatCa(hp, homNay()), cs, homNay()), lai = () => veService(noi);
  const nhom = [['Tuition', 'hoc-phi'], ['Ending soon', 'het-buoi'], ['Parent updates', 'phu-huynh']];
  noi.replaceChildren(h('h1', { class: 'tieu-de-trang' }, 'Service ', h('span', { class: 'phu', style: 'font-size:20px' }, '(' + viec.length + ')')),
    h('div', { class: 'td-luoi' }, ...nhom.map(([t, k]) => { const ds = viec.filter((v) => v.viec === k); return h('section', { class: 'td-the' }, h('h2', null, t, h('span', null, String(ds.length))), ds.length ? ds.map((v) => dongViec(v, ten[v.d.ma_hs] || v.d.ma_hs, lai)) : h('p', { class: 'phu' }, 'Nothing to do.')); }),
      h('section', { class: 'td-the' }, h('h2', null, 'Recent log', h('span', null, String(cs.length))), cs.length ? cs.slice(-15).reverse().map((c) => h('div', { class: 'td-dong' }, h('div', { class: 'td-chinh' }, h('div', null, (ten[c.ma_hs] || c.ma_hs) + ' · ' + VIEC[c.viec][0].toLowerCase()), h('small', { class: 'phu' }, ngayEn(c.ngay) + (c.noi_dung ? ' · ' + c.noi_dung : ''))),
        h('button', { class: 'nut-x', type: 'button', 'aria-label': 'Delete this log', onclick: async () => { if (!(await hoi({ tieuDe: 'Delete this log?', noiDung: 'The task may show up again.', co: 'Delete', khong: 'Cancel' }))) return; try { await xoaChamSoc(c.id); lai(); } catch (e) { bao(e.message, 6); } } }, '✕'))) : h('p', { class: 'phu' }, 'Nothing logged yet.'))));
}
