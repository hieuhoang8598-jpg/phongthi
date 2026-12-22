// Finance → Chi phí (ghi các khoản chi) và Dashboard (thu, chi, còn lại, học viên, leads theo tháng).
import { h, bao, hoi } from './giao-dien.js';
import { layChiPhi, luuChiPhi, xoaChiPhi, layHocPhi, layLeads, layHocSinhGon } from './sb.js';
import { tinhTatCa, trieu, dong, docTien } from './hoc-phi.js';
import { o, nutLuu, lam, oLoi, oTien } from './thay-hoc-phi.js';
import { dangTheo } from './thay-leads.js';

const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const LOAI = ['Phòng học, điện nước', 'Tài liệu, in ấn', 'Quảng cáo', 'Phần mềm, web', 'Thiết bị', 'Quà học viên', 'Khác'];
const lui = (t, n) => { const [y, m] = t.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
const tenThang = (t) => 'Tháng ' + Number(t.slice(5)) + '/' + t.slice(0, 4), thangCua = (luc) => (luc ? new Date(Date.parse(luc) + 7 * 3600e3).toISOString().slice(0, 7) : '');
const tong = (ds) => ds.reduce((s, x) => s + x.so_tien, 0);
let thang = '', sua = null;
const doiThang = (ve) => h('div', { class: 'chuyen-tuan', style: 'display:flex;gap:8px;align-items:center' }, h('button', { class: 'nut nho', type: 'button', 'aria-label': 'Tháng trước', onclick: () => { thang = lui(thang, -1); ve(); } }, '‹'), h('b', { style: 'min-width:120px;text-align:center' }, tenThang(thang)),
  h('button', { class: 'nut nho', type: 'button', 'aria-label': 'Tháng sau', disabled: thang >= homNay().slice(0, 7), onclick: () => { thang = lui(thang, 1); ve(); } }, '›'));
const theo = (ds, k) => Object.entries(ds.reduce((m, x) => ((m[k(x)] = (m[k(x)] || 0) + (x.so_tien ?? 1)), m), {})).sort((a, b) => b[1] - a[1]);
const oSo = (nhan, so, phu, no) => h('div', null, nhan, h('b', { class: no ? 'no' : null }, so), h('small', null, phu));
const thanhNgang = (ds, chu) => { const max = Math.max(1, ...ds.map((x) => x[1])); return ds.map(([t, n]) => { const s = h('span'); s.style.width = n / max * 100 + '%'; return h('div', { class: 'cp-ngang' }, h('div', { class: 'hp-dong' }, h('span', null, t), h('b', null, chu(n))), h('div', { class: 'cp-vach' }, s)); }); };

export async function veChiPhi(noi) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải chi phí…')); thang = thang || homNay().slice(0, 7);
  let ds; try { ds = await layChiPhi(); } catch (e) { noi.replaceChildren(h('h1', { class: 'tieu-de-trang' }, 'Chi phí'), h('p', { class: 'loi' }, e.message)); return; }
  const canh = h('aside', { class: 'form-hv hp-canh', 'aria-label': 'Ghi khoản chi' }), chinh = h('div', { class: 'hv-chinh' });
  const form = (x, moi) => { sua = moi ? null : x; const loiE = oLoi(), nut = nutLuu(sua ? 'Lưu thay đổi' : 'Ghi khoản chi'), v = x || {};
    const st = oTien(v.so_tien || ''), ngay = h('input', { type: 'date', value: moi || !v.ngay ? homNay() : v.ngay, max: homNay() }), loai = h('input', { list: 'ds-loai', autocomplete: 'off', maxlength: '60', value: v.loai || '' }), gc = h('input', { autocomplete: 'off', maxlength: '300', value: v.ghi_chu || '' });
    dat(canh, h('h2', null, sua ? 'Sửa khoản chi' : 'Ghi khoản chi'), h('form', { onsubmit: (e) => { e.preventDefault(); lam(nut, loiE, async () => {
      const n = docTien(st.value); if (!n) throw new Error('Thầy nhập số tiền nhé.'); if (!loai.value.trim()) throw new Error('Thầy chọn hoặc gõ loại chi phí nhé.'); if (!ngay.value) throw new Error('Thầy chọn ngày chi nhé.');
      await luuChiPhi(sua && sua.id, { so_tien: n, ngay: ngay.value, loai: loai.value.trim(), ghi_chu: gc.value.trim() }); bao('Đã lưu ' + dong(n) + '.', 3); thang = ngay.value.slice(0, 7); await veChiPhi(noi); }); } }, loiE,
      h('div', { class: 'hp-luoi' }, o('cp-st', 'Số tiền', st), o('cp-ngay', 'Ngày chi', ngay), o('cp-loai', 'Loại', loai, null, true), h('datalist', { id: 'ds-loai' }, [...new Set([...ds.map((y) => y.loai), ...LOAI])].map((y) => h('option', { value: y }))), o('cp-gc', 'Ghi chú', gc, null, true)), nut,
      sua ? h('button', { class: 'nut', type: 'button', onclick: () => form(null) }, 'Thôi') : null)); };
  const ve = () => { const t = ds.filter((x) => x.ngay.startsWith(thang)), truoc = tong(ds.filter((x) => x.ngay.startsWith(lui(thang, -1))));
    dat(chinh, h('div', { class: 'hp-dau' }, h('h1', { class: 'tieu-de-trang' }, 'Chi phí'), doiThang(ve)), h('div', { class: 'hp-so' }, oSo('Tổng chi', trieu(tong(t)) + ' triệu', t.length + ' khoản'), oSo('Tháng trước', trieu(truoc) + ' triệu', tenThang(lui(thang, -1)))),
      t.length ? h('section', { class: 'td-the' }, h('h2', null, 'Theo loại'), thanhNgang(theo(t, (x) => x.loai), dong)) : null,
      h('div', { class: 'bang-khung' }, t.length ? h('table', { class: 'bang hp-bang cp-bang' }, h('thead', null, h('tr', null, ['Ngày', 'Loại', 'Ghi chú', 'Số tiền', ''].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', null, t.map((x) => h('tr', null, h('td', null, x.ngay.slice(8) + '/' + x.ngay.slice(5, 7)), h('td', null, x.loai), h('td', null, x.ghi_chu || '—'), h('td', null, h('b', null, dong(x.so_tien))),
        h('td', { style: 'white-space:nowrap;text-align:right' }, h('button', { class: 'nut-chu', type: 'button', onclick: () => { form(x, true); canh.scrollIntoView({ block: 'nearest' }); } }, 'Chép lại'), h('button', { class: 'nut-chu', type: 'button', onclick: () => { form(x); canh.scrollIntoView({ block: 'nearest' }); } }, 'Sửa'),
          h('button', { class: 'nut-chu', type: 'button', onclick: async () => { if (!(await hoi({ tieuDe: 'Xóa khoản ' + dong(x.so_tien) + '?', noiDung: x.loai + (x.ghi_chu ? ' · ' + x.ghi_chu : ''), co: 'Xóa', khong: 'Giữ lại' }))) return; try { await xoaChiPhi(x.id); await veChiPhi(noi); } catch (e) { bao(e.message, 6); } } }, 'Xóa')))))) : h('p', { class: 'trong' }, 'Tháng này chưa ghi khoản chi nào.'))); };
  noi.replaceChildren(h('div', { class: 'hv-khung' }, chinh, canh)); form(null); ve();
}

export async function veDashboard(noi) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tính số liệu…')); thang = thang || homNay().slice(0, 7);
  let hp, cp, leads, hs; try { [hp, cp, leads, hs] = await Promise.all([layHocPhi(), layChiPhi(), layLeads(), layHocSinhGon()]); } catch (e) { noi.replaceChildren(h('h1', { class: 'tieu-de-trang' }, 'Dashboard'), h('p', { class: 'loi' }, e.message)); return; }
  const dk = tinhTatCa(hp, homNay()).filter((d) => d.trang_thai !== 'Đã hủy'), thu = hp.thu.filter((t) => !t.huy), khoaCua = Object.fromEntries(hp.dk.map((d) => [d.ma, d.khoa])), cong = (k) => dk.reduce((s, d) => s + Math.max(0, d[k]), 0);
  const ve = () => {
    const trong = (ds, t) => ds.filter((x) => x.ngay.startsWith(t)), T1 = trong(thu, thang), C1 = trong(cp, thang), con = tong(T1) - tong(C1);
    const ket = leads.filter((l) => !dangTheo(l) && thangCua(l.ket_luc) === thang), chot = ket.filter((l) => l.buoc === 'Đã chốt').length, moi = leads.filter((l) => thangCua(l.tao_luc) === thang), khong = ket.filter((l) => l.buoc === 'Không chốt');
    const sau = [...Array(6)].map((_, i) => lui(thang, i - 5)).map((t) => [t, tong(trong(thu, t)), tong(trong(cp, t))]), max = Math.max(1, ...sau.flatMap((x) => [x[1], x[2]]));
    const cot = (n, l, t) => { const e = h('span', { class: l, title: t + ': ' + dong(n) }, h('small', null, n ? trieu(n) : '')); e.style.height = Math.max(n ? 2 : 0, n / max * 100) + '%'; return e; };
    const khoi = (t, ...x) => h('section', { class: 'td-the' }, h('h2', null, t), x), rong = (ds, f, chu) => (ds.length ? thanhNgang(ds, f) : h('p', { class: 'phu' }, chu));
    dat(noi, h('div', { class: 'hv-chinh' }, h('div', { class: 'hp-dau' }, h('h1', { class: 'tieu-de-trang' }, 'Dashboard'), doiThang(ve)),
      h('div', { class: 'hp-so' }, oSo('Đã thu trong tháng', trieu(tong(T1)) + ' triệu', T1.length + ' lần nhận tiền'), oSo('Đã chi trong tháng', trieu(tong(C1)) + ' triệu', C1.length + ' khoản'), oSo('Thu trừ chi', trieu(con) + ' triệu', 'tiền vào trừ tiền ra trong tháng', con < 0)),
      khoi('Thu và chi 6 tháng', h('div', { class: 'db-chu' }, h('span', { class: 'thu' }, 'Thu'), h('span', { class: 'chi' }, 'Chi'), h('small', { class: 'phu' }, 'triệu đồng')),
        h('div', { class: 'db-cot', role: 'img', 'aria-label': sau.map(([t, a, b]) => tenThang(t) + ': thu ' + trieu(a) + ' triệu, chi ' + trieu(b) + ' triệu').join('; ') }, sau.map(([t, a, b]) => h('div', null, h('div', { class: 'db-cap' }, cot(a, 'thu', 'Thu'), cot(b, 'chi', 'Chi')), h('small', null, 'T' + Number(t.slice(5))))))),
      h('div', { class: 'td-luoi' },
        khoi('Hiện tại', h('div', { class: 'db-ds' }, [['Học viên đang học', hs.filter((x) => x.dang_hoc).length], ['Còn phải thu', trieu(cong('conNo')) + ' triệu'], ['Trong đó quá hạn', trieu(cong('quaHan')) + ' triệu'], ['Đã thu của buổi chưa dạy', trieu(cong('chuaDay')) + ' triệu'], ['Sắp hết buổi', dk.filter((d) => d.sapHet).length + ' em']].map(([a, b]) => h('div', { class: 'hp-dong' }, h('span', null, a), h('b', null, String(b)))))),
        khoi('Tuyển sinh trong tháng', h('div', { class: 'db-ds' }, [['Khách mới', moi.length], ['Đã chốt', chot], ['Không chốt', khong.length], ['Tỉ lệ chốt', ket.length ? Math.round(chot / ket.length * 100) + '% (' + chot + '/' + ket.length + ' khách đã có kết quả)' : '—'], ['Đang theo', leads.filter(dangTheo).length]].map(([a, b]) => h('div', { class: 'hp-dong' }, h('span', null, a), h('b', null, String(b)))))),
        khoi('Thu theo khóa', rong(theo(T1, (t) => khoaCua[t.dang_ky] || 'Khác'), dong, 'Tháng này chưa thu khoản nào.')), khoi('Chi theo loại', rong(theo(C1, (x) => x.loai), dong, 'Tháng này chưa ghi khoản chi nào.')),
        khoi('Nguồn khách mới', rong(theo(moi, (l) => l.nguon || 'Chưa ghi nguồn'), (n) => n + ' khách', 'Tháng này chưa có khách mới.')), khoi('Lý do không chốt', rong(theo(khong, (l) => l.ly_do || 'Không ghi lý do'), (n) => n + ' khách', 'Tháng này không có.')))));
  }; ve();
}
