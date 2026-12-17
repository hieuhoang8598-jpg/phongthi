// Learning progress: tab Personal Growth (thẻ hành trình, điểm thầy đánh giá) và tab Homework summary (bài về nhà).
import { h, svg, luc, chuKyNang } from './giao-dien.js';
import { layDanhGia, layKhoaHoc, layChuyenCan } from './sb.js';
import { tinhChuyenCan, theChuyenCan } from './chuyen-can.js';
import { tinhHanhTrinh, theHanhTrinh, phanKyNang, bangDanhGia } from './hanh-trinh.js';
import { laNL, maTuan } from './lua.js';
import { tenBai, baiCuaDe, hanDe } from './trang-chu.js';
import { lanDau } from './han.js';

const TAB = [['hanh-trinh', 'Personal Growth'], ['bai-ve-nha', 'Homework summary']];
let boNho = null; // { dg, khoa } — tải 1 lần mỗi lần vào trang

export async function veTienTrinh(S, noi, tab) {
  tab = TAB.some(([k]) => k === tab) ? tab : 'hanh-trinh';
  const than = h('div', { class: 'tt-than' });
  noi.replaceChildren(h('div', { class: 'khung tt-khung' },
    h('div', null,
      h('p', { class: 'nhan-nho' }, 'Learning progress'),
      h('h1', { class: 'tt-tieu' }, 'Mỗi ngày lại cố gắng thêm một chút nữa nhé')),
    than)); // tab Personal Growth / Homework summary nằm ở hàng tab con của menu (app.js)
  if (tab === 'bai-ve-nha') return veBaiVeNha(S, than);
  than.append(h('p', { class: 'phu' }, 'Đang tải hành trình…'));
  try {
    if (!boNho || boNho.ma !== S.hs.maHS) {
      const [dg, khoa, cc] = await Promise.all([layDanhGia().catch(() => []), layKhoaHoc(), layChuyenCan(S.hs.lop, S.hs.maHS)]);
      boNho = { ma: S.hs.maHS, dg, khoa, cc };
    }
  } catch (e) { than.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  const ht = tinhHanhTrinh(S.hs, boNho.dg, boNho.khoa);
  than.replaceChildren(theHanhTrinh(ht, S.hs), phanKyNang(ht, boNho.dg),
    theChuyenCan(boNho.cc && tinhChuyenCan(boNho.cc.buoi, boNho.cc.dd), { lop: S.hs.lop }), bangDanhGia(boNho.dg, boNho.khoa));
}
export function quenTienTrinh() { boNho = null; }

/* ================= Homework summary ================= */
const KY = { Listening: 'Listening', Reading: 'Reading', Writing: 'Writing', Speaking: 'Speaking' };
const soBand = (diem) => { const s = String(diem || ''); if (s.includes('/') || s.includes('%')) return null; const x = parseFloat(s); return isNaN(x) || x < 0 || x > 9 ? null : x; };
let BL = { ky: 'chang', loc: '' };

function veBaiVeNha(S, than) {
  const deTheoId = Object.fromEntries(S.de.map((d) => [d.id, d]));
  const bayGio = new Date();
  const tuMoc = BL.ky === '4tuan' ? new Date(bayGio - 28 * 864e5) : null;
  const trongKy = S.baiNop.filter((b) => (BL.ky === 'chang' ? !b.khoa || b.khoa === S.khoa : true) && (!tuMoc || b.nopLuc >= tuMoc));
  const giao = S.de.filter((d) => d.khoa === S.khoa && d.nhom === 'Bài về nhà');
  const daNop = new Set(S.baiNop.map((b) => b.deId).filter(Boolean));
  const giaoDaNop = giao.filter((d) => daNop.has(d.id)).length;
  const xh = giao.map((d) => hanDe(S, d)).filter((x) => x && ['dung', 'muon', 'qua'].includes(x.k)), dungHan = xh.filter((x) => x.k === 'dung').length;
  const tuLuyen = trongKy.filter((b) => (deTheoId[b.deId] || {}).nhom === 'Practice').length;
  const choCham = trongKy.filter((b) => (b.loai === 'Writing' || b.loai === 'Speaking') && b.trangThai !== 'Đã chấm');

  const nutKy = (k, chu) => h('button', { type: 'button', 'aria-pressed': String(BL.ky === k), onclick: () => { BL.ky = k; veBaiVeNha(S, than); } }, chu);
  const o = (nhan, so, phu, den) => h('div', { class: 'tt-o' + (den ? ' den' : '') }, h('span', { class: 'tt-o-nhan' }, nhan), h('span', { class: 'so tt-o-so' }, so), phu);

  than.replaceChildren(
    h('div', { class: 'tt-loc-hang' },
      h('div', { class: 'loc', role: 'group', 'aria-label': 'Khoảng thời gian' }, nutKy('4tuan', '4 tuần'), nutKy('chang', 'Chặng này'), nutKy('tat-ca', 'Từ đầu')),
      h('span', { class: 'phu', style: 'font-size:14px' }, BL.ky === 'chang' ? 'Chặng ' + S.khoa : BL.ky === '4tuan' ? '28 ngày gần nhất' : 'Mọi bài em đã nộp')),
    h('section', { class: 'tt-bon-o', 'aria-label': 'Tổng quan bài về nhà' },
      o('Bài thầy giao đã nộp · ' + S.khoa, [String(giaoDaNop), h('span', { class: 'tt-o-mau' }, '/' + giao.length)],
        giao.length > giaoDaNop ? h('a', { href: '#/kho-de' }, (giao.length - giaoDaNop) + ' bài chưa nộp →') : h('span', null, giao.length ? 'Đủ hết rồi, giỏi lắm!' : 'Chưa có bài giao'), true),
      xh.length ? o('Nộp đúng hạn', [String(dungHan), h('span', { class: 'tt-o-mau' }, '/' + xh.length)], h('span', null, dungHan === xh.length ? 'bài đã hết hạn, giỏi lắm!' : 'bài có hạn')) : null,
      o('Chuỗi tuần', String(S.lua.chuoi || 0), h('span', null, 'tuần này ' + Math.min(S.lua.soTuanNay, 3) + '/3 bài')),
      o('Bài tự luyện thêm', String(tuLuyen), h('span', null, 'ở Kho đề luyện tập')),
      o('Chờ thầy chấm', String(choCham.length), h('span', null, choCham[0] ? tenBai(choCham[0]) : 'Không có bài nào'))),
    h('div', { class: 'tt-hai' }, bieuDoBand(S, trongKy), dangCau(trongKy)),
    wsGanDay(trongKy) || '',
    danhSach(trongKy, than, S),
    h('p', { class: 'ht-ghi' }, 'Điểm bài về nhà giúp em theo dõi việc luyện tập hằng ngày. Điểm ở tab ', h('a', { href: '#/tien-trinh/hanh-trinh' }, 'Personal Growth'), ' chỉ đổi khi thầy đánh giá trực tiếp.'));
}

/** Band bài luyện Nghe / Đọc theo tuần (trung bình các bài có band trong tuần) */
function bieuDoBand(S, ds) {
  const theoTuan = new Map();
  ds.filter((b) => laNL(b.loai) && soBand(b.diem) != null).forEach((b) => {
    const t = maTuan(b.nopLuc), o = theoTuan.get(t) || { L: [], R: [] };
    o[b.loai === 'Listening' ? 'L' : 'R'].push(soBand(b.diem)); theoTuan.set(t, o);
  });
  const tuan = [...theoTuan.keys()].sort((a, b) => a - b).slice(-10);
  const tieu = h('div', { class: 'ht-phan-dau' }, h('h2', null, 'Band bài luyện Nghe / Đọc'),
    h('span', { class: 'ht-chu-giai' }, h('span', null, h('i', { class: 'cg-L' }), 'Listening'), h('span', null, h('i', { class: 'cg-R' }), 'Reading'),
      S.hs.mucTieu != null ? h('span', null, h('i', { class: 'cg-vach' }), 'Mục tiêu ' + S.hs.mucTieu.toFixed(1)) : null));
  if (!tuan.length) return h('section', { class: 'tt-the', style: 'flex:999 1 560px' }, tieu, h('p', { class: 'trong' }, 'Em làm bài Nghe / Đọc có tính band (Full test, một phần) để thấy đường band ở đây.'));
  const tb = (a) => (a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length * 2) / 2 : null);
  const diem = tuan.map((t) => ({ t, L: tb(theoTuan.get(t).L), R: tb(theoTuan.get(t).R) }));
  const tat = diem.flatMap((d) => [d.L, d.R]).filter((x) => x != null).concat(S.hs.mucTieu != null ? [S.hs.mucTieu] : []);
  const lo = Math.max(0, Math.floor(Math.min(...tat)) - 0.5), hi = Math.min(9, Math.ceil(Math.max(...tat)) + 0.5);
  const W = 1000, H = 270, x0 = 56, x1 = 930, y0 = 30, y1 = 232;
  const X = (i) => (diem.length === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (diem.length - 1));
  const Y = (v) => y1 - (v - lo) / (hi - lo || 1) * (y1 - y0);
  const ngayTuan = (t) => { const d = new Date(t * 864e5); return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0'); };
  const p = [];
  for (let v = Math.ceil(lo); v <= hi; v++) p.push(`<line x1="${x0 - 6}" y1="${Y(v)}" x2="${x1}" y2="${Y(v)}" stroke="#F2E9E1"/><text x="${x0 - 12}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(1)}</text>`);
  if (S.hs.mucTieu != null) p.push(`<line x1="${x0 - 6}" y1="${Y(S.hs.mucTieu)}" x2="${x1}" y2="${Y(S.hs.mucTieu)}" stroke="#E2531B" stroke-width="2" stroke-dasharray="8 6"/>`);
  const nhanX = diem.length > 6 ? diem.map((d, i) => (i % 2 === diem.length % 2 ? null : d)) : diem;
  diem.forEach((d, i) => { if (nhanX[i]) p.push(`<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${ngayTuan(d.t)}</text>`); });
  [['R', '#141414'], ['L', '#FF7A1A']].forEach(([k, m]) => {
    const pts = diem.map((d, i) => (d[k] == null ? null : [X(i), Y(d[k])])).filter(Boolean);
    if (pts.length > 1) p.push(`<polyline fill="none" stroke="${m}" stroke-width="3" stroke-linejoin="round" points="${pts.map((q) => q.join(',')).join(' ')}"/>`);
    pts.forEach((q) => p.push(`<circle cx="${q[0]}" cy="${q[1]}" r="5" fill="${m}"/>`));
    const cuoi = diem.map((d, i) => [d[k], i]).filter(([v]) => v != null).pop();
    if (cuoi) p.push(`<text x="${X(cuoi[1]) + 12}" y="${Y(cuoi[0]) + 6}" font-size="19" font-weight="700" fill="${k === 'L' ? '#8A3A00' : '#141414'}">${cuoi[0].toFixed(1)}</text>`);
  });
  const nhan = ['Listening', 'Reading'].map((k) => { const v = diem.map((d) => d[k[0]]).filter((x) => x != null); return v.length ? k + ' từ ' + v[0].toFixed(1) + ' tới ' + v[v.length - 1].toFixed(1) : ''; }).filter(Boolean).join(', ');
  const ve = svg(`<svg viewBox="0 0 ${W} ${H}" class="tt-bieu-do" role="img" aria-label="Band bài luyện theo tuần: ${nhan}"><g font-size="17" fill="#7A6D62" font-family="Be Vietnam Pro, sans-serif">${p.join('')}</g></svg>`);
  return h('section', { class: 'tt-the', style: 'flex:999 1 560px' }, tieu, ve,
    h('p', { class: 'mo', style: 'margin:0' }, 'Mỗi chấm là band trung bình các bài Nghe / Đọc em nộp trong tuần đó (cả bài thầy giao lẫn bài tự luyện).'));
}

function dangCau(ds) {
  const gop = {};
  ds.filter((b) => laNL(b.loai) && b.dangCau).forEach((b) => Object.entries(b.dangCau).forEach(([dang, [d, t]]) => { gop[dang] = gop[dang] || [0, 0]; gop[dang][0] += d; gop[dang][1] += t; }));
  const xep = Object.entries(gop).filter(([, [, t]]) => t >= 3).map(([dang, [d, t]]) => ({ dang, pt: Math.round(d / t * 100), d, t })).sort((a, b) => a.pt - b.pt).slice(0, 5);
  return h('section', { class: 'tt-the', style: 'flex:1 1 320px' },
    h('h2', null, 'Dạng câu cần luyện'),
    xep.length ? [xep.map((x) => h('div', { class: 'tt-dang' },
      h('div', { class: 'tt-dang-chu' }, h('b', null, x.dang), h('span', null, x.pt + '% đúng · ' + x.d + '/' + x.t)),
      h('div', { class: 'tt-dang-thanh', role: 'img', 'aria-label': x.dang + ' ' + x.pt + '% đúng' },
        h('div', { style: 'width:' + Math.max(2, x.pt) + '%;background:' + (x.pt < 60 ? 'var(--sai)' : x.pt < 80 ? 'var(--do-dang)' : 'var(--ok)') })))),
    h('a', { class: 'nut chinh', href: '#/kho-de', style: 'margin-top:auto' }, 'Luyện thêm ở Kho đề')]
      : h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, 'Làm thêm bài Nghe / Đọc để thấy dạng câu em hay sai.'));
}

function wsGanDay(ds) {
  const o = ['Writing', 'Speaking'].map((loai) => {
    const da = ds.filter((b) => b.loai === loai && b.trangThai === 'Đã chấm' && soBand(b.diem) != null);
    if (!da.length) return null;
    return h('div', { class: 'tt-ws' },
      h('span', { class: 'so', style: 'font-size:44px' }, soBand(da[0].diem).toFixed(1)),
      h('span', { class: 'phu', style: 'font-size:14px' }, h('b', { style: 'color:var(--den);font-size:15px' }, loai), ' · band thầy chấm gần nhất', h('br'),
        da.length + ' bài: ' + da.slice(0, 5).map((b) => soBand(b.diem).toFixed(1)).join(' · ') + ' · ',
        h('a', { href: '#/ket-qua/' + encodeURIComponent(da[0].maBai) }, loai === 'Writing' ? 'xem bài chữa' : 'nghe lại')));
  }).filter(Boolean);
  return o.length ? h('section', { class: 'tt-ws-hang', 'aria-label': 'Writing và Speaking' }, o) : null;
}

let soDong = 15;
function danhSach(ds, than, S) {
  const loc = BL.loc;
  const loai = (b) => (b.loai === 'Kỹ năng' || b.loai === 'Bài tập' ? 'Bài tập' : b.loai);
  const hien = ds.filter((b) => !loc || loai(b) === loc);
  const nut = (k, chu) => h('button', { type: 'button', 'aria-pressed': String(loc === k), onclick: () => { BL.loc = k; soDong = 15; veBaiVeNha(S, than); } }, chu);
  // nhãn đúng hạn / muộn: chỉ ở lần nộp đầu của bài về nhà
  const nhanHan = (b) => {
    const d = S.de.find((x) => x.id === b.deId && x.nhom === 'Bài về nhà');
    if (!d || lanDau(baiCuaDe(d, S.baiNop)) !== b) return null;
    const x = hanDe(S, d); return x ? [' ', h('span', { class: 'chip ' + x.chip }, x.chu)] : null;
  };
  const ketQua = (b) => {
    if (b.trangThai !== 'Đã chấm' && (b.loai === 'Writing' || b.loai === 'Speaking')) return h('span', { class: 'chip do' }, 'Chờ chấm');
    const band = soBand(b.diem);
    if (band != null) return [h('b', null, 'Band ' + band.toFixed(1)), b.ketQua ? ' · ' + b.ketQua : ''];
    return h('b', null, b.diem || b.ketQua || 'Đã nộp');
  };
  return h('section', { class: 'ht-phan', 'aria-labelledby': 'h-ds' },
    h('div', { class: 'ht-phan-dau' }, h('h2', { id: 'h-ds' }, 'Tất cả bài đã nộp'),
      h('div', { class: 'loc', role: 'group', 'aria-label': 'Lọc kỹ năng' }, nut('', 'Tất cả'), Object.keys(KY).map((k) => nut(k, k)), nut('Bài tập', 'Bài tập'))),
    hien.length ? h('div', { class: 'bang-khung' }, h('table', { class: 'bang' },
      h('thead', null, h('tr', null, ['Ngày nộp', 'Bài', 'Loại', 'Kết quả', ''].map((c) => h('th', { scope: 'col' }, c)))),
      h('tbody', null, hien.slice(0, soDong).map((b) => h('tr', null,
        h('td', null, luc(b.nopLuc), nhanHan(b)),
        h('td', null, h('span', { class: 'ky-nang-nho ' + chuKyNang(b.loai) }, chuKyNang(b.loai)), ' ', tenBai(b), b.trenLop ? [' ', h('span', { class: 'chip' }, 'Trên lớp')] : null),
        h('td', { class: 'phu' }, loai(b)),
        h('td', null, ketQua(b)),
        h('td', { style: 'text-align:right' }, (b.loai === 'Bài tập' && !b.deId) || b.loai === 'Kỹ năng' ? null : h('a', { href: '#/ket-qua/' + encodeURIComponent(b.maBai) }, b.loai === 'Speaking' ? 'Nghe lại' : 'Xem lại')))))))
      : h('p', { class: 'trong' }, 'Chưa có bài nào trong khoảng này.'),
    hien.length > soDong ? h('button', { class: 'nut', type: 'button', style: 'align-self:center', onclick: () => { soDong += 30; veBaiVeNha(S, than); } }, 'Xem thêm ' + Math.min(30, hien.length - soDong) + ' bài cũ hơn') : null);
}
