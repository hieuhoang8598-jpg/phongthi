// Today: việc trong ngày của thầy, bốn khối Today's schedule · Marking · Leads follow-up · Service. Khối nào lỗi thì chỉ khối đó báo lỗi.
import { h } from './giao-dien.js';
import { layLichDay, layBaiCham, layLeads, layHocPhi, layChamSoc, layHocSinhGon, layNoiDungLop, layLoTrinh } from './sb.js';
import { tinhTatCa } from './hoc-phi.js';
import { viecService, dongViec, ngayEn } from './thay-service.js';
import { canFollow } from './thay-leads.js';

const vn = (t = Date.now()) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);
const gio = (t) => String(t || '').slice(0, 5), nhieu = (n, chu, nhieuChu) => n + ' ' + (n === 1 ? chu : nhieuChu || chu + 's');

export async function veToday(noi) {
  const nay = vn(), thu = new Date(nay + 'T00:00:00Z').getUTCDay() || 7;
  const tomTat = h('p', { class: 'phu', style: 'margin:4px 0 18px' }, 'Loading…'), khoi = (t) => { const than = h('div', null, h('p', { class: 'phu' }, 'Loading…')), so = h('span'); return { el: h('section', { class: 'td-the' }, h('h2', null, t, so), than), than, so }; };
  const K = [khoi("Today's schedule"), khoi('Marking'), khoi('Leads follow-up'), khoi('Service')], chu = ['', '', '', ''];
  noi.replaceChildren(h('h1', { class: 'tieu-de-trang', style: 'margin:0' }, new Date(nay + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }) + ', ' + new Date(nay + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })), tomTat, h('div', { class: 'td-luoi' }, K.map((k) => k.el)));
  const hs = layHocSinhGon(); hs.catch(() => { });
  const dat = (i, tong, con, trong) => { K[i].so.textContent = tong; chu[i] = tong; K[i].than.replaceChildren(...(con.length ? con : [h('p', { class: 'phu' }, trong)])); };
  const chay = (i, viec) => viec().catch((e) => { K[i].than.replaceChildren(h('p', { class: 'loi' }, e.message)); });

  const service = async () => {
    const [hp, cs, ds] = await Promise.all([layHocPhi(), layChamSoc(), hs]), ten = Object.fromEntries(ds.map((x) => [x.ma_hs, x.ho_ten]));
    const v = viecService(tinhTatCa(hp, nay), cs, nay);
    dat(3, nhieu(v.length, 'task'), [...v.slice(0, 6).map((x) => dongViec(x, ten[x.d.ma_hs] || x.d.ma_hs, () => chay(3, service))), ...(v.length > 6 ? [h('a', { class: 'nut nho', href: '#/thay/service', style: 'margin-top:12px' }, 'See all ' + v.length)] : [])], 'All students are looked after.');
  };
  await Promise.all([
    chay(0, async () => {
      const [d, ds] = await Promise.all([layLichDay(), hs]);
      const buoi = d.buoi.filter((b) => b.ngay === nay), nd = {};
      await Promise.all(buoi.map(async (b) => { const l = d.lop.find((x) => x.ma === b.lop); try { const r = await layNoiDungLop(b.lop), x = ((r && r.rieng) || (l.khoa ? await layLoTrinh(l.khoa) : []))[b.so - 1]; nd[b.lop + b.so] = x ? [(x.ma || []).join(', '), x.ten].filter(Boolean).join(': ') : ''; } catch (e) { } }));
      const viec = [...buoi.map((b) => ({ g: b.gio_vao || '', el: h('div', { class: 'td-dong' }, h('b', { class: 'td-gio' }, gio(b.gio_vao) || '—'), h('div', { class: 'td-chinh' }, h('div', null, h('b', null, b.lop + ' · Session ' + b.so), b.day_bu ? h('span', { class: 'chip do', style: 'margin-left:6px' }, 'make-up') : null),
        h('small', { class: 'phu' }, [nd[b.lop + b.so], nhieu(ds.filter((x) => x.lop === b.lop && x.dang_hoc).length, 'student')].filter(Boolean).join(' · '))),
        h('div', { class: 'td-nut' }, h('a', { class: 'nut nho', href: '#/thay/lop/' + encodeURIComponent(b.lop) + '/' + b.ngay_goc }, 'Attendance'), h('a', { class: 'nut nho', href: '#/thay/lop/' + encodeURIComponent(b.lop) }, 'Open class'))) })),
      ...d.rieng.filter((r) => (r.kieu === 'Một lần' ? r.ngay === nay : (r.thu || []).includes(thu) && (!r.tu_ngay || nay >= r.tu_ngay) && (!r.den_ngay || nay <= r.den_ngay))).map((r) => ({ g: r.gio_vao, el: h('div', { class: 'td-dong' }, h('b', { class: 'td-gio' }, gio(r.gio_vao)), h('div', { class: 'td-chinh' }, h('div', null, r.ten), h('small', { class: 'phu' }, 'until ' + gio(r.gio_tan) + (r.ghi_chu ? ' · ' + r.ghi_chu : '')))) })),
      ...d.nghi.filter((x) => x.ngay_goc === nay && d.lop.some((l) => l.ma === x.lop)).map((x) => ({ g: 'z', el: h('div', { class: 'td-dong' }, h('b', { class: 'td-gio' }, '—'), h('div', { class: 'td-chinh' }, h('div', null, x.lop + ' · no class today'), x.ly_do ? h('small', { class: 'phu' }, x.ly_do) : null)) }))].sort((a, b) => (a.g < b.g ? -1 : 1));
      dat(0, nhieu(buoi.length, 'class', 'classes'), viec.map((x) => x.el), 'No classes today.');
    }),
    chay(1, async () => {
      const cho = (await layBaiCham()).filter((b) => b.trang_thai !== 'Đã chấm'), nhom = {};
      cho.forEach((b) => { const k = b.tl ? 'In-class writing · ' + (b.lop || '') + ' · session ' + b.tl : b.ma_de; (nhom[k] = nhom[k] || []).push(b); });
      const ds = Object.entries(nhom).map(([k, x]) => [k, x.sort((a, b) => (a.nop_luc < b.nop_luc ? -1 : 1))]).sort((a, b) => (a[1][0].nop_luc < b[1][0].nop_luc ? -1 : 1));
      dat(1, cho.length + ' to mark', [...ds.slice(0, 6).map(([k, x]) => h('div', { class: 'td-dong' }, h('div', { class: 'td-chinh' }, h('div', null, h('b', null, k), ' · ' + nhieu(x.length, 'paper')), h('small', { class: 'phu' }, x[0].loai + ' · Oldest: ' + ngayEn(vn(Date.parse(x[0].nop_luc))))),
        h('div', { class: 'td-nut' }, h('a', { class: 'nut nho', href: '#/thay/cham/' + encodeURIComponent(x[0].ma_bai) }, 'Mark')))), ...(ds.length > 6 ? [h('a', { class: 'nut nho', href: '#/thay/cho-cham', style: 'margin-top:12px' }, 'See all')] : [])], 'Nothing to mark.');
    }),
    chay(2, async () => {
      const ds = (await layLeads()).filter((l) => canFollow(l, nay)).sort((a, b) => (a.hen || '9').localeCompare(b.hen || '9'));
      dat(2, nhieu(ds.length, 'lead'), [...ds.slice(0, 6).map((l) => { const c = l.hen ? Math.round((Date.parse(nay) - Date.parse(l.hen)) / 864e5) : null;
        return h('div', { class: 'td-dong' }, h('div', { class: 'td-chinh' }, h('div', null, h('b', null, l.ho_ten), ' ', h('span', { class: 'chip ' + (c > 0 ? 'sai' : 'do') }, c == null ? 'no date set' : c > 0 ? nhieu(c, 'day') + ' overdue' : 'today')), h('small', { class: 'phu td-gon' }, l.nk[0] ? ngayEn(l.nk[0].ngay) + ' · ' + l.nk[0].noi_dung : l.nhu_cau || l.lien_he)),
          h('div', { class: 'td-nut' }, h('a', { class: 'nut nho', href: '#/thay/leads/' + l.id }, 'Open'))); }), ...(ds.length > 6 ? [h('a', { class: 'nut nho', href: '#/thay/leads', style: 'margin-top:12px' }, 'See all ' + ds.length)] : [])], 'No one to follow up today.');
    }),
    chay(3, service)]);
  tomTat.textContent = [chu[0], chu[1], chu[2] && chu[2] + ' to follow up', chu[3] && chu[3].replace('task', 'service task')].filter(Boolean).join(' · ');
}
