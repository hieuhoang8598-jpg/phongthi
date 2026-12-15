// Trang thầy · Practice test và Extra practice của lớp (#/thay/lop/<lớp>/practice, #/thay/lop/<lớp>/extra)
// và hai thẻ tương ứng trong hồ sơ học viên. Chỉ đọc: thầy xem em nào tự luyện, luyện gì, kết quả ra sao.
import { h, bao, tenGoi } from './giao-dien.js';
import { layLuyenThem, layCauLuot, taiDeBT } from './sb.js';
import { gioHan, ngayHan } from './han.js';
import { laFull } from './lua.js';
import { CHU_DE, MUC, tienDoChuDe } from './ngu-phap.js';
import { dsChuDeU } from './hieu-ielts.js';
import { congLoi, xepLoi } from './loi-viet.js';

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


/* ===================== Điểm yếu ===================== */
const NGUONG_YEU = 0.7, IT_NHAT = 5; // dưới 70% đúng, tính trên ít nhất 5 câu
const mauPT = (x) => (x < 0.6 ? 'var(--sai)' : x < 0.8 ? 'var(--do-dang)' : 'var(--ok)');
/** Cộng dồn [đúng, tổng] theo khóa */
function gop(ds, khoa, dung, tong) {
  const o = {};
  ds.forEach((x) => { const k = khoa(x); if (k == null) return; const v = o[k] || (o[k] = [0, 0]); v[0] += dung(x); v[1] += tong(x); });
  return o;
}
/** Dạng câu Nghe / Đọc: { 'Listening|Multiple choice': [đúng, tổng] } */
function gopDang(bai) {
  const o = {};
  bai.filter((b) => (b.loai === 'Listening' || b.loai === 'Reading') && b.dangCau).forEach((b) => Object.entries(b.dangCau).forEach(([dang, v]) => {
    if (!Array.isArray(v)) return; const k = b.loai + '|' + dang, x = o[k] || (o[k] = [0, 0]); x[0] += Number(v[0]) || 0; x[1] += Number(v[1]) || 0; }));
  return o;
}
/** Danh sách yếu nhất trước: [{ ten, pt, d, t }] */
const xepYeu = (o, it = IT_NHAT) => Object.entries(o).filter(([, [, t]]) => t >= it).map(([ten, [d, t]]) => ({ ten, pt: d / t, d, t })).sort((a, b) => a.pt - b.pt);
const tenDang = (k) => { const [loai, dang] = k.split('|'); return (loai === 'Listening' ? 'L · ' : 'R · ') + dang; };

/** Một dòng thanh % đúng */
function thanhPT(ten, x, phu) {
  return h('div', { class: 'tt-dang' },
    h('div', { class: 'tt-dang-chu' }, h('b', null, ten), h('span', null, Math.round(x.pt * 100) + '% đúng · ' + x.d + '/' + x.t + ' câu' + (phu ? ' · ' + phu : ''))),
    h('div', { class: 'tt-dang-thanh', role: 'img', 'aria-label': ten + ' ' + Math.round(x.pt * 100) + '% đúng' },
      h('div', { style: 'width:' + Math.max(2, Math.round(x.pt * 100)) + '%;background:' + mauPT(x.pt) })));
}
function theYeu(tieu, ds, trong, ghi) {
  return h('section', { class: 'the-phu', style: 'flex:1 1 320px;display:flex;flex-direction:column;gap:10px;margin:0' },
    h('h2', { class: 'tieu-the', style: 'margin:0' }, tieu), ds.length ? ds : h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, trong), ghi ? h('p', { class: 'mo', style: 'margin:0;font-size:13px' }, ghi) : null);
}
/** Số em yếu ở mỗi khóa: { khóa: n } — em yếu = dưới 70% trên ít nhất 5 câu của riêng em */
function demEmYeu(hs, cua, gopEm) {
  const n = {};
  hs.forEach((x) => xepYeu(gopEm(cua(x.maHS))).filter((y) => y.pt < NGUONG_YEU).forEach((y) => { n[y.ten] = (n[y.ten] || 0) + 1; }));
  return n;
}
const chipYeu = (ten, pt) => h('span', { class: 'chip sai', style: 'display:inline-block;margin:2px 4px 2px 0', title: Math.round(pt * 100) + '% đúng' }, ten + ' ' + Math.round(pt * 100) + '%');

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
    const dangLop = xepYeu(gopDang(bai));
    const emYeuDang = demEmYeu(D.hs, (ma) => bai.filter((b) => b.maHS === ma), gopDang);
    const yeuEm = (cua) => xepYeu(gopDang(cua)).filter((y) => y.pt < NGUONG_YEU).slice(0, 3);
    const nhom = (loai) => dangLop.filter((x) => x.ten.startsWith(loai + '|')).slice(0, 6).map((x) => thanhPT(x.ten.split('|')[1], x, emYeuDang[x.ten] ? emYeuDang[x.ten] + ' em yếu' : ''));
    const o = (t) => (!t ? h('span', { class: 'mo' }, '—')
      : h('span', { class: 'hw-nop' }, h('a', { href: linkBai(t.moi, lop.ma, 'practice'), title: (deTheoId[t.moi.deId] || {}).ma + ' · nộp ' + gioHan(t.moi.nopLuc) }, h('b', null, ketQua(t.moi))),
        h('span', { class: 'mo', style: 'font-size:12px' }, t.so + ' bài' + (t.cao != null ? ' · cao nhất ' + t.cao : ''))));
    const ganDay = O.em ? bai.filter((b) => b.maHS === O.em) : bai.slice(0, 40);
    const xemCuaEm = (ma) => { O.em = ma; ve(); const el = noi.querySelector('#pr-gan'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    const tenHS = Object.fromEntries(D.hs.map((x) => [x.maHS, x.hoTen]));
    dat(noi, dau,
      h('div', { class: 'hw-khung' },
        h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center' }, nutKhoang(ve),
          h('span', { class: 'phu', style: 'font-size:14px' }, 'Bài các em tự làm ở nhóm Practice của Test bank, ' + tenKhoang() + '.')),
        !D.hs.length ? h('p', { class: 'trong' }, 'Lớp này chưa có học viên đang học.') : [
          h('p', { class: 'dai-den', style: 'margin:0' },
            h('b', null, (hang.length - chuaLam.length) + '/' + hang.length + ' em đã làm Practice test ' + tenKhoang() + ', tổng ' + bai.length + ' bài.'),
            chuaLam.length ? ' Em chưa làm bài nào xếp trên cùng.' : ' Em nào cũng đã luyện.', ' Bấm vào kết quả để mở bài.'),
          h('div', { style: 'display:flex;gap:16px;flex-wrap:wrap' },
            theYeu('Dạng câu Listening lớp hay sai', nhom('Listening'), 'Chưa đủ bài Listening để thống kê.'),
            theYeu('Dạng câu Reading lớp hay sai', nhom('Reading'), 'Chưa đủ bài Reading để thống kê.')),
          dangLop.length ? h('p', { class: 'mo', style: 'margin:0;font-size:13px' }, 'Tính trên mọi câu các em làm ' + tenKhoang() + ', dạng có ít nhất ' + IT_NHAT + ' câu, yếu nhất xếp trên. "Em yếu" = em đó đúng dưới 70% ở dạng này.') : null,
          h('div', { class: 'bang-khung' }, h('table', { class: 'bang hw-bang' },
            h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Học viên'), h('th', { scope: 'col' }, 'Số bài'),
              KY.map(([k]) => h('th', { scope: 'col' }, k)), coKhac ? h('th', { scope: 'col' }, 'Bài tập khác') : null, h('th', { scope: 'col' }, 'Dạng câu hay sai'), h('th', { scope: 'col' }, 'Lần gần nhất'))),
            h('tbody', null, hang.map((r) => h('tr', { class: r.cua.length ? null : 'thieu' },
              h('th', { scope: 'row' }, h('a', { href: '#/thay/hoc-vien/' + encodeURIComponent(r.hs.maHS) }, r.hs.hoTen)),
              h('td', null, r.cua.length ? h('button', { type: 'button', class: 'hw-han', style: 'font-weight:700;font-size:14px', onclick: () => xemCuaEm(r.hs.maHS) }, 'Xem ' + r.cua.length + ' bài') : h('span', { class: 'chip sai' }, 'Chưa làm'),
                r.cho ? h('span', { class: 'chip chua', style: 'margin-left:6px' }, r.cho + ' chờ chấm') : null),
              r.ky.map((t) => h('td', null, o(t))),
              coKhac ? h('td', null, r.khac.length ? h('span', null, r.khac.length + ' bài') : h('span', { class: 'mo' }, '—')) : null,
              h('td', { style: 'white-space:normal;min-width:200px' }, (() => { const y = yeuEm(r.cua); return y.length ? y.map((x) => chipYeu(tenDang(x.ten), x.pt)) : h('span', { class: 'mo' }, '—'); })()),
              h('td', null, r.cua.length ? ngayHan(r.cua[0].nopLuc) : h('span', { class: 'mo' }, '—'))))))),
          chuaLam.length ? h('div', null, h('button', { class: 'nut', type: 'button', onclick: () => chep('Lớp ' + lop.ma + ', các em chưa làm Practice test ' + tenKhoang() + ':\n'
            + chuaLam.map((r) => '- ' + tenGoi(r.hs.hoTen)).join('\n')) }, 'Chép danh sách em chưa làm')) : null,
          h('section', { 'aria-labelledby': 'pr-gan' },
            h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:12px 0 8px' },
              h('h2', { id: 'pr-gan', class: 'tieu-the', style: 'margin:0;flex:1 1 auto' }, O.em ? 'Bài của ' + (tenHS[O.em] || O.em) : 'Bài nộp gần đây'),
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
    h('thead', null, h('tr', null, ['Ngày nộp', tenEm ? 'Học viên' : null, 'Đề', 'Kỹ năng', 'Phạm vi', 'Kết quả', 'Bài làm'].filter(Boolean).map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', null, ds.map((b) => { const d = deTheoId[b.deId] || {}; return h('tr', null,
      h('td', null, gioHan(b.nopLuc)),
      tenEm ? h('td', null, tenEm(b)) : null,
      h('td', null, h('b', null, d.ma || b.maDe), d.ten && d.ten !== d.ma ? h('span', { class: 'mo', style: 'display:block' }, d.ten) : null),
      h('td', null, b.loai),
      h('td', null, phamVi(b)),
      h('td', null, h('b', null, ketQua(b))),
      h('td', null, h('a', { class: 'nut nho', href: linkBai(b, lop, 'practice') }, laWS(b) && b.trangThai !== 'Đã chấm' ? 'Chấm bài' : 'Xem bài'))); }))));
}

/* ===================== Extra practice ===================== */
const loaiLuot = (l) => (/^V:/.test(l.chuDe) ? 'V' : /^R:/.test(l.chuDe) ? 'R' : /^U:/.test(l.chuDe) ? 'U' : 'G');
const tenChuDe = (ma) => (CHU_DE.find((c) => c.ma === ma) || { ten: ma }).ten;
const deNguPhap = (ep) => ep.filter((d) => d.tt && d.tt.chuDe && !['Vocabulary', 'Reading', 'Understanding'].includes(d.tt.mon));
const TEN_U = {}; // mã chủ điểm IELTS understanding → tên (lấy khi tải dữ liệu lớp)
const tenChuDeU = (ma) => TEN_U[ma] || ma;

/** Tóm tắt Extra practice của một em: lượt trong khoảng đang xem + tiến độ ngữ pháp (tính trên mọi lượt) */
function tomExtra(luotEm, ep, moc) {
  const trong = luotEm.filter((l) => !moc || l.luc >= moc);
  const nhom = (k) => { const ds = trong.filter((l) => loaiLuot(l) === k); return { so: ds.length, dung: ds.reduce((s, l) => s + l.dung, 0), tong: ds.reduce((s, l) => s + l.tong, 0) }; };
  const g = luotEm.filter((l) => loaiLuot(l) === 'G');
  const td = tienDoChuDe(deNguPhap(ep), g);
  const mucCo = Object.values(td).reduce((s, t) => s + t.muc.filter((m) => m.coCau).length, 0);
  const mucXong = Object.values(td).reduce((s, t) => s + t.muc.filter((m) => m.coCau && m.xong).length, 0);
  const yeu = CHU_DE.filter((c) => td[c.ma] && td[c.ma].yeu).map((c) => ({ ten: c.ten, muc: td[c.ma].mucYeu, pt: td[c.ma].phanTramYeu }));
  return { trong, G: nhom('G'), V: nhom('V'), R: nhom('R'), U: nhom('U'), mucCo, mucXong, yeu, cuoi: luotEm.length ? luotEm.at(-1).luc : null };
}

export async function veExtraLop(noi, lop, dau) {
  dat(noi, dau, h('p', { class: 'phu' }, 'Đang tải Extra practice…'));
  let D;
  try { D = await layLuyenThem(lop.ma); } catch (e) { dat(noi, dau, h('p', { class: 'loi' }, e.message)); return; }
  const deTheoId = Object.fromEntries(D.ep.map((d) => [d.id, d]));
  dsChuDeU(D.ep.filter((d) => d.tt && d.tt.mon === 'Understanding')).forEach((c) => { TEN_U[c.ma] = c.ten; });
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
    // Điểm yếu của lớp (trong khoảng đang xem)
    const luotTrong = D.luot.filter((l) => !moc || l.luc >= moc);
    const gopNP = (ds) => gop(ds.filter((l) => loaiLuot(l) === 'G'), (l) => l.chuDe, (l) => l.dung, (l) => l.tong);
    const emYeuNP = Object.fromEntries(CHU_DE.map((c) => [c.ma, hang.filter((r) => r.t.yeu.some((y) => y.ten === c.ten)).length]));
    const npLop = xepYeu(gopNP(luotTrong)).map((x) => thanhPT(tenChuDe(x.ten), x, emYeuNP[x.ten] ? emYeuNP[x.ten] + ' em đang yếu' : ''));
    // Lỗi thầy gắn nhãn khi chữa Writing
    const wTrong = D.loiW.filter((x) => !moc || x.luc >= moc);
    const loiLop = xepLoi(congLoi(wTrong.map((x) => x.loi)));
    const emCoLoi = (ma) => new Set(wTrong.filter((x) => (x.loi[ma] || 0) > 0).map((x) => x.maHS)).size;
    const maxLoi = loiLop.length ? loiLop[0].so : 1;
    const theW = loiLop.slice(0, 8).map((x) => h('div', { class: 'tt-dang' },
      h('div', { class: 'tt-dang-chu' }, h('b', null, x.ten), h('span', null, x.so + ' lỗi · ' + emCoLoi(x.ma) + ' em')),
      h('div', { class: 'tt-dang-thanh', role: 'img', 'aria-label': x.ten + ' ' + x.so + ' lỗi' }, h('div', { style: 'width:' + Math.max(3, Math.round(x.so / maxLoi * 100)) + '%;background:var(--sai)' }))));
    const loiEm = (ma) => xepLoi(congLoi(wTrong.filter((x) => x.maHS === ma).map((x) => x.loi))).filter((x) => x.ma !== 'KHAC').slice(0, 3);
    const ganDay = (O.em ? hang.filter((r) => r.hs.maHS === O.em) : hang).flatMap((r) => r.t.trong).sort((a, b) => b.luc - a.luc).slice(0, O.em ? 500 : 40);
    const xemCuaEm = (ma) => { O.em = ma; ve(); const el = noi.querySelector('#ep-gan'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    dat(noi, dau,
      h('div', { class: 'hw-khung' },
        h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center' }, nutKhoang(ve),
          h('span', { class: 'phu', style: 'font-size:14px' }, 'Mỗi lượt = một lần em làm xong một mức Ngữ pháp hoặc IELTS understanding, một bài kiểm tra Từ vựng hoặc một bài Reading, ' + tenKhoang() + '.')),
        !D.hs.length ? h('p', { class: 'trong' }, 'Lớp này chưa có học viên đang học.') : [
          h('p', { class: 'dai-den', style: 'margin:0' },
            h('b', null, (hang.length - chuaLam.length) + '/' + hang.length + ' em đã luyện Extra practice ' + tenKhoang() + '.'),
            chuaLam.length ? ' Em chưa luyện xếp trên cùng.' : '',
            yeuTop.length ? [' Chủ điểm ngữ pháp nhiều em đang yếu: ', h('b', null, yeuTop.map(([t, n]) => t + ' (' + n + ' em)').join(', ')), '.'] : ''),
          h('div', { style: 'display:flex;gap:16px;flex-wrap:wrap' },
            theYeu('Chủ điểm ngữ pháp lớp hay sai', npLop, 'Chưa đủ lượt Ngữ pháp để thống kê.'),
            theYeu('Lỗi hay gặp khi thầy chữa Writing', theW, 'Chưa có bài Writing nào chấm có gắn nhãn lỗi ' + tenKhoang() + '.', wTrong.length ? 'Từ ' + wTrong.length + ' bài Writing thầy đã chấm.' : null)),
          h('p', { class: 'mo', style: 'margin:0;font-size:13px' }, 'Tính ' + tenKhoang() + '. Ngữ pháp: chủ điểm có ít nhất ' + IT_NHAT + ' câu, yếu nhất xếp trên, "đang yếu" = lượt gần nhất của một mức dưới 80%. Cột bên dưới: chip đỏ = Extra practice, chip cam "W ·" = lỗi khi thầy chữa Writing.'),
          h('div', { class: 'bang-khung' }, h('table', { class: 'bang hw-bang' },
            h('thead', null, h('tr', null, ['Học viên', 'Ngữ pháp', 'Mức ngữ pháp đã xong', 'Từ vựng', 'Reading', 'IELTS understanding', 'Điểm yếu ngữ pháp', 'Lần gần nhất'].map((t) => h('th', { scope: 'col' }, t)))),
            h('tbody', null, hang.map((r) => h('tr', { class: r.t.trong.length ? null : 'thieu' },
              h('th', { scope: 'row' }, h('a', { href: '#/thay/hoc-vien/' + encodeURIComponent(r.hs.maHS) }, r.hs.hoTen)),
              h('td', null, nhom(r.t.G), r.t.trong.length ? h('button', { type: 'button', class: 'hw-han', style: 'display:block', onclick: () => xemCuaEm(r.hs.maHS) }, 'Xem các lượt') : null),
              h('td', null, r.t.mucCo ? h('b', { class: r.t.mucXong === r.t.mucCo ? 'tang' : '' }, r.t.mucXong + '/' + r.t.mucCo) : h('span', { class: 'mo' }, '—')),
              h('td', null, nhom(r.t.V)),
              h('td', null, nhom(r.t.R)),
              h('td', null, nhom(r.t.U)),
              h('td', { style: 'white-space:normal;min-width:220px' }, (() => { const w = loiEm(r.hs.maHS);
                return r.t.yeu.length || w.length ? [r.t.yeu.map((y) => h('span', { class: 'chip sai', style: 'display:inline-block;margin:2px 4px 2px 0', title: 'Extra practice · lượt gần nhất mức ' + y.muc + ': ' + Math.round(y.pt * 100) + '%' }, y.ten)),
                  w.map((x) => h('span', { class: 'chip chua', style: 'display:inline-block;margin:2px 4px 2px 0', title: 'Lỗi khi thầy chữa Writing' }, 'W · ' + x.ten + ' ×' + x.so))] : h('span', { class: 'mo' }, '—'); })()),
              h('td', null, r.t.cuoi ? ngayHan(r.t.cuoi) : h('span', { class: 'chip sai' }, 'Chưa luyện'))))))),
          chuaLam.length ? h('div', null, h('button', { class: 'nut', type: 'button', onclick: () => chep('Lớp ' + lop.ma + ', các em chưa luyện Extra practice ' + tenKhoang() + ':\n'
            + chuaLam.map((r) => '- ' + tenGoi(r.hs.hoTen)).join('\n')) }, 'Chép danh sách em chưa luyện')) : null,
          h('section', { 'aria-labelledby': 'ep-gan' },
            h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:12px 0 8px' },
              h('h2', { id: 'ep-gan', class: 'tieu-the', style: 'margin:0;flex:1 1 auto' }, O.em ? 'Lượt luyện của ' + (tenHS[O.em] || O.em) : 'Lượt luyện gần đây'),
              h('label', { class: 'phu', style: 'font-size:14px;display:flex;gap:8px;align-items:center' }, 'Học viên',
                h('select', { onchange: (e) => { O.em = e.target.value; ve(); } }, h('option', { value: '' }, 'Mọi em'),
                  D.hs.map((x) => h('option', { value: x.maHS, selected: O.em === x.maHS }, x.hoTen))))),
            ganDay.length ? bangLuot(ganDay, deTheoId, (l) => tenHS[l.maHS] || l.maHS) : h('p', { class: 'trong' }, 'Chưa có lượt nào ' + tenKhoang() + '.'))]));
  };
  ve();
}

const TEN_LOAI = { G: 'Ngữ pháp', V: 'Từ vựng', R: 'Reading', U: 'IELTS understanding' };
function bangLuot(ds, deTheoId, tenEm) {
  return h('div', { class: 'bang-khung' }, h('table', { class: 'bang' },
    h('thead', null, h('tr', null, ['Lúc', tenEm ? 'Học viên' : null, 'Hạng mục', 'Bài', 'Kết quả', 'Bài làm'].filter(Boolean).map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', null, ds.map((l) => { const d = deTheoId[l.deId] || {}, k = loaiLuot(l); return h('tr', null,
      h('td', null, gioHan(l.luc)),
      tenEm ? h('td', null, tenEm(l)) : null,
      h('td', null, TEN_LOAI[k] + (k === 'G' ? ' · ' + tenChuDe(l.chuDe) : k === 'U' ? ' · ' + tenChuDeU(l.chuDe.slice(2)) : '')),
      h('td', null, h('b', null, d.ma || ''), d.ten && d.ten !== d.ma ? h('span', { class: 'mo', style: 'display:block' }, d.ten) : null, (k === 'G' || k === 'U') && l.muc ? h('span', { class: 'mo', style: 'display:block' }, 'Mức ' + l.muc) : null),
      h('td', null, h('b', { class: l.dung / l.tong >= 0.8 ? 'tang' : '' }, l.dung + '/' + l.tong), ' ', h('span', { class: 'mo' }, pt(l.dung, l.tong))),
      h('td', null, l.luot ? h('button', { type: 'button', class: 'nut nho', onclick: () => moBaiLuot(l, d, tenEm ? tenEm(l) : '') }, 'Xem bài') : null)); }))));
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
      (() => { const y = xepYeu(gopDang(D.bai)).filter((x) => x.pt < NGUONG_YEU).slice(0, 5); return y.length ? h('p', { style: 'margin:8px 0 0' }, 'Dạng câu hay sai: ', y.map((x) => chipYeu(tenDang(x.ten), x.pt))) : null; })(),
      h('div', { style: 'overflow-x:auto;margin-top:8px' }, bangBai(D.bai.slice(0, 15), deTheoId, lop, null)),
      D.bai.length > 15 ? h('p', { class: 'mo', style: 'margin:6px 0 0;font-size:13px' }, 'Đang hiện 15 bài gần nhất. Xem đủ ở My classes → lớp ' + (lop || '') + ' → Practice test.') : null));
  }
  const loiW = xepLoi(congLoi(D.loiW.map((x) => x.loi)));
  if (loiW.length) the.push(h('section', { class: 'the-phu', 'aria-labelledby': 'h-lw' },
    h('div', { class: 'tieu' }, h('h2', { id: 'h-lw', class: 'tieu-the' }, 'Lỗi khi thầy chữa Writing'), h('span', { class: 'phu' }, 'từ ' + D.loiW.length + ' bài đã chấm')),
    h('p', { style: 'margin:8px 0 0' }, loiW.map((x) => h('span', { class: 'chip chua', style: 'display:inline-block;margin:2px 4px 2px 0' }, x.ten + ' ×' + x.so)))));
  if (D.luot.length) {
    const deTheoId = Object.fromEntries(D.ep.map((d) => [d.id, d]));
    dsChuDeU(D.ep.filter((d) => d.tt && d.tt.mon === 'Understanding')).forEach((c) => { TEN_U[c.ma] = c.ten; });
    const t = tomExtra(D.luot, D.ep, null);
    const phan = [['Ngữ pháp', t.G], ['Từ vựng', t.V], ['Reading', t.R], ['IELTS understanding', t.U]].filter(([, x]) => x.so).map(([ten, x]) => ten + ' ' + x.so + ' lượt (đúng ' + pt(x.dung, x.tong) + ')');
    the.push(h('section', { class: 'the-phu', 'aria-labelledby': 'h-ep' },
      h('div', { class: 'tieu' }, h('h2', { id: 'h-ep', class: 'tieu-the' }, 'Extra practice'),
        h('span', { class: 'phu' }, phan.join(' · ') + (t.mucCo ? ' · mức ngữ pháp đã xong ' + t.mucXong + '/' + t.mucCo : ''))),
      t.yeu.length ? h('p', { style: 'margin:8px 0 0' }, 'Ngữ pháp đang yếu: ', t.yeu.map((y) => h('span', { class: 'chip sai', style: 'margin-right:4px' }, y.ten + ' · mức ' + y.muc + ' ' + Math.round(y.pt * 100) + '%'))) : null,
      h('div', { style: 'overflow-x:auto;margin-top:8px' }, bangLuot(D.luot.slice().reverse().slice(0, 15), deTheoId, null))));
  }
  return the.length ? the : null;
}

/* ===================== Xem bài một lượt Extra practice ===================== */
/** Câu hỏi (bản công khai) + câu em trả lời → { hoi, em, dapAn? } dạng chữ */
function chuCau(p, x) {
  const chuoi = (v) => (v == null || v === '' ? '(để trống)' : Array.isArray(v) ? v.map((y) => (y === '' || y == null ? '(trống)' : y)).join(' · ') : typeof v === 'object' ? JSON.stringify(v) : String(v));
  if (p && Array.isArray(p.tu)) { // Từ vựng: muc = kiểu (1 Nghĩa · 2 Ví dụ · 3 Điền từ), cau = số thứ tự từ
    const w = p.tu.find((y) => y.n === x.cau), tuCua = (n) => p.tu.find((y) => y.n === Number(n));
    if (!w) return { hoi: 'Từ số ' + x.cau, em: chuoi(x.traLoi) };
    const nghia = (y) => (y ? y.nghia + (y.nghiaVi ? ' (' + y.nghiaVi + ')' : '') : '');
    if (x.muc === 1) return { hoi: 'Nghĩa của "' + w.tu + '"', em: tuCua(x.traLoi) ? nghia(tuCua(x.traLoi)) : chuoi(x.traLoi), dapAn: nghia(w) };
    if (x.muc === 2) return { hoi: w.viDuChe || ('Ví dụ của "' + w.tu + '"'), em: tuCua(x.traLoi) ? tuCua(x.traLoi).tu : chuoi(x.traLoi), dapAn: w.tu };
    return { hoi: w.dien || ('Điền "' + w.tu + '"'), em: chuoi(x.traLoi), dapAn: w.tu };
  }
  const muc = p && ((p.muc || []).find((m) => m.so === x.muc) || (Array.isArray(p.cau) ? { cau: p.cau } : null));
  const c = muc && (muc.cau || []).find((y) => y.n === x.cau);
  const tl = x.traLoi;
  if (!c) return { hoi: 'Câu ' + x.cau, em: chuoi(tl) };
  if ((c.t === 'mcq' || c.t === 'tf') && Array.isArray(c.opts)) return { hoi: c.q || '', em: tl == null ? '(chưa chọn)' : (c.opts[Number(tl)] != null ? c.opts[Number(tl)] : chuoi(tl)) };
  if (c.t === 'fill') { const vt = Array.isArray(tl) ? tl : [tl]; let i = 0; return { hoi: c.q, em: String(c.q || '').replace(/_{2,}/g, () => '[' + (vt[i++] || '…') + ']') }; }
  if (c.t === 'match' && Array.isArray(c.left)) return { hoi: c.q || 'Nối', em: c.left.map((l, i) => l + ' → ' + ((Array.isArray(tl) && tl[i]) || '…')).join(' · ') };
  if (c.t === 'error') { const doan = [...String(c.q || '').matchAll(/\[([^\]]+)\]/g)].map((m) => m[1].trim()); return { hoi: String(c.q || '').replace(/\[([^\]]+)\]/g, '$1'), em: tl && tl.seg != null ? 'Chọn "' + (doan[tl.seg] || '?') + '", sửa thành "' + (tl.fix || '(bỏ)') + '"' : chuoi(tl) }; }
  return { hoi: c.q || '', em: chuoi(tl) };
}

async function moBaiLuot(l, d, ten) {
  const k = loaiLuot(l);
  const than = h('div', { style: 'display:flex;flex-direction:column;gap:10px;max-height:65vh;overflow:auto' }, h('p', { class: 'phu' }, 'Đang tải bài làm…'));
  const dong = () => { nen.remove(); document.removeEventListener('keydown', phim); };
  const phim = (e) => { if (e.key === 'Escape') dong(); };
  const nen = h('div', { class: 'hop-nen', onclick: (e) => { if (e.target === nen) dong(); } },
    h('div', { class: 'hop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bl-tieu', style: 'max-width:760px;width:calc(100% - 32px)' },
      h('h2', { id: 'bl-tieu' }, (ten ? ten + ' · ' : '') + (d.ma || 'Bài')),
      h('p', { class: 'phu', style: 'margin-top:0' }, TEN_LOAI[k] + (k === 'G' || k === 'U' ? ' · ' + (k === 'U' ? tenChuDeU(l.chuDe.slice(2)) : tenChuDe(l.chuDe)) + (l.muc ? ' · ' + (MUC[l.muc - 1] || 'Mức ' + l.muc) : '') : '') + ' · ' + gioHan(l.luc) + ' · đúng ' + l.dung + '/' + l.tong),
      than,
      h('div', { class: 'hop-nut', style: 'margin-top:12px' }, h('button', { class: 'nut chinh', type: 'button', onclick: dong }, 'Đóng'))));
  document.body.append(nen); document.addEventListener('keydown', phim);
  let cau, p = null;
  try { [cau, p] = await Promise.all([layCauLuot(l.maHS, l.luot), taiDeBT(l.deId).catch(() => null)]); }
  catch (e) { than.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  const ds = cau.filter((x) => x.deId === l.deId);
  if (!ds.length) { than.replaceChildren(h('p', { class: 'trong' }, 'Không tìm thấy câu trả lời của lượt này.')); return; }
  than.replaceChildren(...ds.map((x, i) => {
    const t = chuCau(p, x);
    return h('div', { style: 'border:1px solid var(--ke);border-radius:14px;padding:10px 14px;background:' + (x.dung ? 'var(--trang)' : 'var(--sai-nhat)') },
      h('div', { style: 'display:flex;gap:8px;align-items:center' }, h('b', null, 'Câu ' + (i + 1)), h('span', { class: 'chip ' + (x.dung ? 'xong' : 'sai') }, x.dung ? 'Đúng' : 'Sai')),
      t.hoi ? h('p', { style: 'margin:6px 0 0' }, t.hoi) : null,
      h('p', { style: 'margin:6px 0 0' }, h('span', { class: 'mo' }, 'Em trả lời: '), h('b', null, t.em)),
      t.dapAn && !x.dung ? h('p', { style: 'margin:4px 0 0' }, h('span', { class: 'mo' }, 'Đáp án: '), h('b', { class: 'tang' }, t.dapAn)) : null);
  }));
}
