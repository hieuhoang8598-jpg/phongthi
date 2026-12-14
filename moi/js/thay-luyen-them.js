// Trang thầy · Practice test và Extra practice của lớp (#/thay/lop/<lớp>/practice, #/thay/lop/<lớp>/extra)
// và hai thẻ tương ứng trong hồ sơ học viên. Chỉ đọc: thầy xem em nào tự luyện, luyện gì, kết quả ra sao.
import { h, bao, tenGoi } from './giao-dien.js';
import { layLuyenThem } from './sb.js';
import { gioHan, ngayHan } from './han.js';
import { laFull } from './lua.js';
import { CHU_DE, tienDoChuDe } from './ngu-phap.js';

const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
const KY = [['Listening', 'L'], ['Reading', 'R'], ['Writing', 'W'], ['Speaking', 'S']];
const laWS = (b) => b.loai === 'Writing' || b.loai === 'Speaking';
const soBand = (diem) => { const s = String(diem || ''); if (s.includes('/') || s.includes('%')) return null; const x = parseFloat(s); return isNaN(x) || x < 0 || x > 9 ? null : x; };
const ketQua = (b) => (laWS(b) && b.trangThai !== 'Đã chấm' ? 'Chờ chấm' : b.diem || b.ketQua || 'Đã nộp');
const linkBai = (b, lop, tab) => (laWS(b) ? '#/thay/cham/' + encodeURIComponent(b.maBai)
  : '#/thay/xem/' + encodeURIComponent(b.maBai) + '/' + encodeURIComponent(lop || '-') + '/' + tab);
const pt = (dung, tong) => (tong ? Math.round(dung / tong * 100) + '%' : '—');
const phamVi = (b) => (laFull(b) ? 'Full' : b.phan || '');
const KHOANG = [['4tuan', '4 tuần'], ['tat-ca', 'Từ đầu']];
let O = { ky: '4tuan', em: '' };
const tuMoc = () => (O.ky === '4tuan' ? new Date(Date.now() - 28 * 864e5) : null);

function nutKhoang(ve) {
  return h('div', { class: 'loc', role: 'group', 'aria-label': 'Khoảng thời gian' }, KHOANG.map(([k, chu]) =>
    h('button', { type: 'button', 'aria-pressed': String(O.ky === k), onclick: () => { O.ky = k; ve(); } }, chu)));
}
const tenKhoang = () => (O.ky === '4tuan' ? 'trong 28 ngày gần nhất' : 'từ đầu');

async function chep(chu) {
  try { await navigator.clipboard.writeText(chu); bao('Đã chép. Thầy dán vào Zalo là gửi được.', 4); }
  catch (e) { bao('Trình duyệt chưa cho chép. Thầy bôi đen danh sách trên màn hình rồi chép nhé.', 6); }
}

/* ===================== Practice test ===================== */
/** Tóm tắt một kỹ năng của một em: số bài, bài gần nhất, band cao nhất */
function tomKyNang(ds) {
  if (!ds.length) return null;
  const band = ds.map((b) => soBand(b.diem)).filter((x) => x != null);
  return { so: ds.length, moi: ds[0], cao: band.length ? Math.max(...band).toFixed(1) : null };
}

export async function vePractice(noi, lop, dau) {
  dat(noi, dau, h('p', { class: 'phu' }, 'Đang tải Practice test…'));
  let D;
  try { D = await layLuyenThem(lop.ma); } catch (e) { dat(noi, dau, h('p', { class: 'loi' }, e.message)); return; }
  const deTheoId = Object.fromEntries(D.de.map((d) => [d.id, d]));
  const ve = () => {
    const moc = tuMoc();
    const bai = D.bai.filter((b) => !moc || b.nopLuc >= moc);
    const coKhac = bai.some((b) => !KY.some(([k]) => k === b.loai));
    const hang = D.hs.map((hs) => {
      const cua = bai.filter((b) => b.maHS === hs.maHS);
      return { hs, cua, ky: KY.map(([k]) => tomKyNang(cua.filter((b) => b.loai === k))), khac: cua.filter((b) => !KY.some(([k]) => k === b.loai)), cho: cua.filter((b) => laWS(b) && b.trangThai !== 'Đã chấm').length };
    }).sort((a, b) => a.cua.length - b.cua.length || a.hs.hoTen.localeCompare(b.hs.hoTen, 'vi'));
    const chuaLam = hang.filter((r) => !r.cua.length);
    const o = (t) => (!t ? h('span', { class: 'mo' }, '—')
      : h('span', { class: 'hw-nop' }, h('a', { href: linkBai(t.moi, lop.ma, 'practice'), title: (deTheoId[t.moi.deId] || {}).ma + ' · nộp ' + gioHan(t.moi.nopLuc) }, h('b', null, ketQua(t.moi))),
        h('span', { class: 'mo', style: 'font-size:12px' }, t.so + ' bài' + (t.cao != null ? ' · cao nhất ' + t.cao : ''))));
    const ganDay = (O.em ? bai.filter((b) => b.maHS === O.em) : bai).slice(0, 40);
    const tenHS = Object.fromEntries(D.hs.map((x) => [x.maHS, x.hoTen]));
    dat(noi, dau,
      h('div', { class: 'hw-khung' },
        h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center' }, nutKhoang(ve),
          h('span', { class: 'phu', style: 'font-size:14px' }, 'Bài các em tự làm ở nhóm Practice của Test bank, ' + tenKhoang() + '.')),
        !D.hs.length ? h('p', { class: 'trong' }, 'Lớp này chưa có học viên đang học.') : [
          h('p', { class: 'dai-den', style: 'margin:0' },
            h('b', null, (hang.length - chuaLam.length) + '/' + hang.length + ' em đã làm Practice test ' + tenKhoang() + ', tổng ' + bai.length + ' bài.'),
            chuaLam.length ? ' Em chưa làm bài nào xếp trên cùng.' : ' Em nào cũng đã luyện.', ' Bấm vào kết quả để mở bài.'),
          h('div', { class: 'bang-khung' }, h('table', { class: 'bang hw-bang' },
            h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Học viên'), h('th', { scope: 'col' }, 'Số bài'),
              KY.map(([k]) => h('th', { scope: 'col' }, k)), coKhac ? h('th', { scope: 'col' }, 'Bài tập khác') : null, h('th', { scope: 'col' }, 'Lần gần nhất'))),
            h('tbody', null, hang.map((r) => h('tr', { class: r.cua.length ? null : 'thieu' },
              h('th', { scope: 'row' }, h('a', { href: '#/thay/hoc-vien/' + encodeURIComponent(r.hs.maHS) }, r.hs.hoTen)),
              h('td', null, r.cua.length ? h('b', null, String(r.cua.length)) : h('span', { class: 'chip sai' }, 'Chưa làm'),
                r.cho ? h('span', { class: 'chip chua', style: 'margin-left:6px' }, r.cho + ' chờ chấm') : null),
              r.ky.map((t) => h('td', null, o(t))),
              coKhac ? h('td', null, r.khac.length ? h('span', null, r.khac.length + ' bài') : h('span', { class: 'mo' }, '—')) : null,
              h('td', null, r.cua.length ? ngayHan(r.cua[0].nopLuc) : h('span', { class: 'mo' }, '—'))))))),
          chuaLam.length ? h('div', null, h('button', { class: 'nut', type: 'button', onclick: () => chep('Lớp ' + lop.ma + ', các em chưa làm Practice test ' + tenKhoang() + ':\n'
            + chuaLam.map((r) => '- ' + tenGoi(r.hs.hoTen)).join('\n')) }, 'Chép danh sách em chưa làm')) : null,
          h('section', { 'aria-labelledby': 'pr-gan' },
            h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:12px 0 8px' },
              h('h2', { id: 'pr-gan', class: 'tieu-the', style: 'margin:0;flex:1 1 auto' }, 'Bài nộp gần đây'),
              h('label', { class: 'phu', style: 'font-size:14px;display:flex;gap:8px;align-items:center' }, 'Học viên',
                h('select', { onchange: (e) => { O.em = e.target.value; ve(); } }, h('option', { value: '' }, 'Mọi em'),
                  D.hs.map((x) => h('option', { value: x.maHS, selected: O.em === x.maHS }, x.hoTen))))),
            ganDay.length ? bangBai(ganDay, deTheoId, lop.ma, (b) => tenHS[b.maHS] || b.maHS)
              : h('p', { class: 'trong' }, 'Chưa có bài nào ' + tenKhoang() + '.'))]));
  };
  ve();
}

/** Bảng các bài Practice: ngày, (học viên), đề, phạm vi, kết quả */
function bangBai(ds, deTheoId, lop, tenEm) {
  return h('div', { class: 'bang-khung' }, h('table', { class: 'bang' },
    h('thead', null, h('tr', null, ['Ngày nộp', tenEm ? 'Học viên' : null, 'Đề', 'Kỹ năng', 'Phạm vi', 'Kết quả'].filter(Boolean).map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', null, ds.map((b) => { const d = deTheoId[b.deId] || {}; return h('tr', null,
      h('td', null, gioHan(b.nopLuc)),
      tenEm ? h('td', null, tenEm(b)) : null,
      h('td', null, h('b', null, d.ma || b.maDe), d.ten && d.ten !== d.ma ? h('span', { class: 'mo', style: 'display:block' }, d.ten) : null),
      h('td', null, b.loai),
      h('td', null, phamVi(b)),
      h('td', null, h('a', { href: linkBai(b, lop, 'practice') }, ketQua(b)))); }))));
}

/* ===================== Extra practice ===================== */
const loaiLuot = (l) => (/^V:/.test(l.chuDe) ? 'V' : /^R:/.test(l.chuDe) ? 'R' : 'G');
const tenChuDe = (ma) => (CHU_DE.find((c) => c.ma === ma) || { ten: ma }).ten;
const deNguPhap = (ep) => ep.filter((d) => d.tt && d.tt.chuDe && !['Vocabulary', 'Reading'].includes(d.tt.mon));

/** Tóm tắt Extra practice của một em: lượt trong khoảng đang xem + tiến độ ngữ pháp (tính trên mọi lượt) */
function tomExtra(luotEm, ep, moc) {
  const trong = luotEm.filter((l) => !moc || l.luc >= moc);
  const nhom = (k) => { const ds = trong.filter((l) => loaiLuot(l) === k); return { so: ds.length, dung: ds.reduce((s, l) => s + l.dung, 0), tong: ds.reduce((s, l) => s + l.tong, 0) }; };
  const g = luotEm.filter((l) => loaiLuot(l) === 'G');
  const td = tienDoChuDe(deNguPhap(ep), g);
  const mucCo = Object.values(td).reduce((s, t) => s + t.muc.filter((m) => m.coCau).length, 0);
  const mucXong = Object.values(td).reduce((s, t) => s + t.muc.filter((m) => m.coCau && m.xong).length, 0);
  const yeu = CHU_DE.filter((c) => td[c.ma] && td[c.ma].yeu).map((c) => ({ ten: c.ten, muc: td[c.ma].mucYeu, pt: td[c.ma].phanTramYeu }));
  return { trong, G: nhom('G'), V: nhom('V'), R: nhom('R'), mucCo, mucXong, yeu, cuoi: luotEm.length ? luotEm.at(-1).luc : null };
}

export async function veExtraLop(noi, lop, dau) {
  dat(noi, dau, h('p', { class: 'phu' }, 'Đang tải Extra practice…'));
  let D;
  try { D = await layLuyenThem(lop.ma); } catch (e) { dat(noi, dau, h('p', { class: 'loi' }, e.message)); return; }
  const deTheoId = Object.fromEntries(D.ep.map((d) => [d.id, d]));
  const ve = () => {
    const moc = tuMoc();
    const hang = D.hs.map((hs) => ({ hs, t: tomExtra(D.luot.filter((l) => l.maHS === hs.maHS), D.ep, moc) }))
      .sort((a, b) => a.t.trong.length - b.t.trong.length || a.hs.hoTen.localeCompare(b.hs.hoTen, 'vi'));
    const chuaLam = hang.filter((r) => !r.t.trong.length);
    const nhom = (x) => (x.so ? h('span', { style: 'display:inline-flex;flex-direction:column;gap:2px' }, h('b', null, x.so + ' lượt'), h('span', { class: 'mo', style: 'font-size:12px' }, 'đúng ' + pt(x.dung, x.tong))) : h('span', { class: 'mo' }, '—'));
    const yeuChung = {};
    hang.forEach((r) => r.t.yeu.forEach((y) => { yeuChung[y.ten] = (yeuChung[y.ten] || 0) + 1; }));
    const yeuTop = Object.entries(yeuChung).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tenHS = Object.fromEntries(D.hs.map((x) => [x.maHS, x.hoTen]));
    const ganDay = (O.em ? hang.filter((r) => r.hs.maHS === O.em) : hang).flatMap((r) => r.t.trong).sort((a, b) => b.luc - a.luc).slice(0, 40);
    dat(noi, dau,
      h('div', { class: 'hw-khung' },
        h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center' }, nutKhoang(ve),
          h('span', { class: 'phu', style: 'font-size:14px' }, 'Mỗi lượt = một lần em làm xong một mức Ngữ pháp, một bài kiểm tra Từ vựng hoặc một bài Reading, ' + tenKhoang() + '.')),
        !D.hs.length ? h('p', { class: 'trong' }, 'Lớp này chưa có học viên đang học.') : [
          h('p', { class: 'dai-den', style: 'margin:0' },
            h('b', null, (hang.length - chuaLam.length) + '/' + hang.length + ' em đã luyện Extra practice ' + tenKhoang() + '.'),
            chuaLam.length ? ' Em chưa luyện xếp trên cùng.' : '',
            yeuTop.length ? [' Chủ điểm ngữ pháp nhiều em đang yếu: ', h('b', null, yeuTop.map(([t, n]) => t + ' (' + n + ' em)').join(', ')), '.'] : ''),
          h('div', { class: 'bang-khung' }, h('table', { class: 'bang hw-bang' },
            h('thead', null, h('tr', null, ['Học viên', 'Ngữ pháp', 'Mức ngữ pháp đã xong', 'Từ vựng', 'Reading', 'Chủ điểm đang yếu', 'Lần gần nhất'].map((t) => h('th', { scope: 'col' }, t)))),
            h('tbody', null, hang.map((r) => h('tr', { class: r.t.trong.length ? null : 'thieu' },
              h('th', { scope: 'row' }, h('a', { href: '#/thay/hoc-vien/' + encodeURIComponent(r.hs.maHS) }, r.hs.hoTen)),
              h('td', null, nhom(r.t.G)),
              h('td', null, r.t.mucCo ? h('b', { class: r.t.mucXong === r.t.mucCo ? 'tang' : '' }, r.t.mucXong + '/' + r.t.mucCo) : h('span', { class: 'mo' }, '—')),
              h('td', null, nhom(r.t.V)),
              h('td', null, nhom(r.t.R)),
              h('td', { style: 'white-space:normal;min-width:180px' }, r.t.yeu.length ? r.t.yeu.map((y) => h('span', { class: 'chip sai', style: 'display:inline-block;margin:2px 4px 2px 0', title: 'Lượt gần nhất mức ' + y.muc + ': ' + Math.round(y.pt * 100) + '%' }, y.ten)) : h('span', { class: 'mo' }, '—')),
              h('td', null, r.t.cuoi ? ngayHan(r.t.cuoi) : h('span', { class: 'chip sai' }, 'Chưa luyện'))))))),
          chuaLam.length ? h('div', null, h('button', { class: 'nut', type: 'button', onclick: () => chep('Lớp ' + lop.ma + ', các em chưa luyện Extra practice ' + tenKhoang() + ':\n'
            + chuaLam.map((r) => '- ' + tenGoi(r.hs.hoTen)).join('\n')) }, 'Chép danh sách em chưa luyện')) : null,
          h('section', { 'aria-labelledby': 'ep-gan' },
            h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:12px 0 8px' },
              h('h2', { id: 'ep-gan', class: 'tieu-the', style: 'margin:0;flex:1 1 auto' }, 'Lượt luyện gần đây'),
              h('label', { class: 'phu', style: 'font-size:14px;display:flex;gap:8px;align-items:center' }, 'Học viên',
                h('select', { onchange: (e) => { O.em = e.target.value; ve(); } }, h('option', { value: '' }, 'Mọi em'),
                  D.hs.map((x) => h('option', { value: x.maHS, selected: O.em === x.maHS }, x.hoTen))))),
            ganDay.length ? bangLuot(ganDay, deTheoId, (l) => tenHS[l.maHS] || l.maHS) : h('p', { class: 'trong' }, 'Chưa có lượt nào ' + tenKhoang() + '.'))]));
  };
  ve();
}

const TEN_LOAI = { G: 'Ngữ pháp', V: 'Từ vựng', R: 'Reading' };
function bangLuot(ds, deTheoId, tenEm) {
  return h('div', { class: 'bang-khung' }, h('table', { class: 'bang' },
    h('thead', null, h('tr', null, ['Lúc', tenEm ? 'Học viên' : null, 'Hạng mục', 'Bài', 'Kết quả'].filter(Boolean).map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', null, ds.map((l) => { const d = deTheoId[l.deId] || {}, k = loaiLuot(l); return h('tr', null,
      h('td', null, gioHan(l.luc)),
      tenEm ? h('td', null, tenEm(l)) : null,
      h('td', null, TEN_LOAI[k] + (k === 'G' ? ' · ' + tenChuDe(l.chuDe) : '')),
      h('td', null, h('b', null, d.ma || ''), d.ten && d.ten !== d.ma ? h('span', { class: 'mo', style: 'display:block' }, d.ten) : null, k === 'G' && l.muc ? h('span', { class: 'mo', style: 'display:block' }, 'Mức ' + l.muc) : null),
      h('td', null, h('b', { class: l.dung / l.tong >= 0.8 ? 'tang' : '' }, l.dung + '/' + l.tong), ' ', h('span', { class: 'mo' }, pt(l.dung, l.tong)))); }))));
}

/* ===================== Hồ sơ học viên ===================== */
/** Hai thẻ Practice test + Extra practice của một em (null nếu em chưa luyện gì) */
export async function theLuyenThem(lop, maHS) {
  let D; try { D = await layLuyenThem(lop, maHS); } catch (e) { return null; }
  const the = [];
  if (D.bai.length) {
    const deTheoId = Object.fromEntries(D.de.map((d) => [d.id, d]));
    const ky = KY.map(([k]) => [k, tomKyNang(D.bai.filter((b) => b.loai === k))]).filter(([, t]) => t);
    the.push(h('section', { class: 'the-phu', 'aria-labelledby': 'h-pr' },
      h('div', { class: 'tieu' }, h('h2', { id: 'h-pr', class: 'tieu-the' }, 'Practice test'),
        h('span', { class: 'phu' }, D.bai.length + ' bài' + (ky.length ? ' · ' + ky.map(([k, t]) => k + ' ' + t.so + (t.cao != null ? ' (cao nhất ' + t.cao + ')' : '')).join(' · ') : ''))),
      h('div', { style: 'overflow-x:auto;margin-top:8px' }, bangBai(D.bai.slice(0, 15), deTheoId, lop, null)),
      D.bai.length > 15 ? h('p', { class: 'mo', style: 'margin:6px 0 0;font-size:13px' }, 'Đang hiện 15 bài gần nhất. Xem đủ ở My classes → lớp ' + (lop || '') + ' → Practice test.') : null));
  }
  if (D.luot.length) {
    const deTheoId = Object.fromEntries(D.ep.map((d) => [d.id, d]));
    const t = tomExtra(D.luot, D.ep, null);
    const phan = [['Ngữ pháp', t.G], ['Từ vựng', t.V], ['Reading', t.R]].filter(([, x]) => x.so).map(([ten, x]) => ten + ' ' + x.so + ' lượt (đúng ' + pt(x.dung, x.tong) + ')');
    the.push(h('section', { class: 'the-phu', 'aria-labelledby': 'h-ep' },
      h('div', { class: 'tieu' }, h('h2', { id: 'h-ep', class: 'tieu-the' }, 'Extra practice'),
        h('span', { class: 'phu' }, phan.join(' · ') + (t.mucCo ? ' · mức ngữ pháp đã xong ' + t.mucXong + '/' + t.mucCo : ''))),
      t.yeu.length ? h('p', { style: 'margin:8px 0 0' }, 'Đang yếu: ', t.yeu.map((y) => h('span', { class: 'chip sai', style: 'margin-right:4px' }, y.ten + ' · mức ' + y.muc + ' ' + Math.round(y.pt * 100) + '%'))) : null,
      h('div', { style: 'overflow-x:auto;margin-top:8px' }, bangLuot(D.luot.slice().reverse().slice(0, 15), deTheoId, null))));
  }
  return the.length ? the : null;
}
