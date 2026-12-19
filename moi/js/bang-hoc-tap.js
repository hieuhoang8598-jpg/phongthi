// Bảng học tập của một em (thầy duyệt 19/12/2026, màn 27): dùng chung cho Trang thầy · My students → hồ sơ em
// và Learning progress → Personal Growth của học viên. Cùng số liệu, cùng bố trí; học viên không có nút sửa và ghi chú của thầy.
//   Practice scores  = Practice test (full test ra band) + bài về nhà Listening / Reading: máy chấm theo đáp án.
//   Classroom scores = Revision test (các lần thầy đánh giá) + bài viết trên lớp: thầy chấm trực tiếp.
//   Writing / Speaking về nhà không vào hai ô này, xem ở bảng Bài về nhà.
import { h } from './giao-dien.js';
import { layChuyenCan, layHomework, layTrenLopCua, layLuyenThem } from './sb.js';
import { tinhChuyenCan, gonChuyenCan } from './chuyen-can.js';
import { tinhHanhTrinh, daiHanhTrinh, bangDanhGia } from './hanh-trinh.js';
import { xetHan, lanDau, ngayHan, gioHan } from './han.js';
import { laFull } from './lua.js';
import { xepLoi, congLoi } from './loi-viet.js';
import { napTenU, tomExtra, gopDang, xepYeu, tenDang, bangLuot, NGUONG_YEU } from './thay-luyen-them.js';

const SO_BAI = 3; // điểm hiện tại = trung bình 3 bài gần nhất; bảng tổng hợp hiện sẵn 3 dòng
const MAU_KHOA = { 'Nhóm lửa': 'nl', 'Thắp lửa': 'tl', 'Bùng cháy': 'bc' };
const laWS = (b) => b.loai === 'Writing' || b.loai === 'Speaking';
const b1 = (x) => Number(x).toFixed(1);
const soBand = (v) => { const s = String(v ?? '').trim(); return /^\d(\.\d+)?$/.test(s) ? Number(s) : null; };
/** "Đúng 33/40 câu", "33/40" → [33, 40] */
const soCau = (b) => { const m = String(b.ketQua || '').match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+)/); return m && Number(m[2]) ? [Number(m[1]), Number(m[2])] : null; };
const tron = (x) => Math.round(x * 2) / 2;
const ngayVN = (s) => String(s || '').slice(0, 10).split('-').reverse().join('/');
const trong = (chu) => h('span', { class: 'bh-trong' }, '—', chu ? h('small', null, chu) : null);
const mo = (chu) => h('span', { class: 'mo', style: 'display:block' }, chu);
const chip = (kieu, chu) => h('span', { class: 'chip ' + kieu }, chu);

/** Trung bình 3 band gần nhất (ds mới nhất trước) → { tb, gan, n } | null */
export function bandGan(ds) {
  const x = ds.map(soBand).filter((v) => v != null).slice(0, SO_BAI);
  return x.length ? { tb: tron(x.reduce((a, b) => a + b, 0) / x.length), gan: x[0], n: x.length } : null;
}
/** Kỹ năng của bài về nhà máy chấm: theo loại bài, không có thì theo mã (TL-R01-HW → Reading) */
export function kyNangHW(d, b) {
  if (b.loai === 'Listening' || b.loai === 'Reading') return b.loai;
  if (laWS(b)) return null;
  const m = String(d.ma || '').match(/^(?:NL|TL|BC)-([LRWSGPV])\d/i);
  return m ? { L: 'Listening', R: 'Reading', G: 'Nen', P: 'Nen', V: 'Nen' }[m[1].toUpperCase()] || null : null;
}

/** Tải mọi số liệu của em. Phần nào lỗi thì phần đó là { loi }, các phần khác vẫn hiện. */
export async function taiBangHoc(hs) {
  const nhe = (p) => Promise.resolve(p).catch((e) => ({ loi: e.message }));
  const [cc, hw, tl, lt] = await Promise.all([nhe(layChuyenCan(hs.lop, hs.maHS)), nhe(hs.lop ? layHomework(hs.lop, hs.maHS) : null), nhe(layTrenLopCua(hs.maHS)), nhe(layLuyenThem(null, hs.maHS))]);
  return { cc, hw, tl, lt };
}

/**
 * hs: { maHS, hoTen, lop, khoaGoc, mucTieu, ngayThi }; dg, khoa: như hành trình; D: kết quả taiBangHoc.
 * tc (Trang thầy): { laThay, anh, email, nutTen, nutMucTieu, nutThem, suaXoa }
 */
export function bangHoc(hs, dg, khoa, D, tc = {}) {
  const laThay = !!tc.laThay, ht = tinhHanhTrinh(hs, dg, khoa);
  const bai = baiHW(D.hw);
  return h('div', { class: 'bh' },
    h('section', { class: 'bh-the bh-dau', 'aria-label': 'Thông tin học viên và chuyên cần' },
      h('div', { class: 'bh-ten' }, tc.anh ? h('span', { class: 'anh-nho' }, tc.anh) : null,
        h('div', { style: 'min-width:0' },
          h('div', { class: 'bh-hang' }, h(laThay ? 'h1' : 'h2', null, hs.hoTen), (hs.khoaGoc || []).map((k) => h('span', { class: 'chip-khoa ' + (MAU_KHOA[k] || '') }, k))),
          h('p', { class: 'phu', style: 'margin:2px 0 0;font-size:14px;overflow-wrap:anywhere' }, [hs.maHS, hs.lop ? 'lớp ' + hs.lop : 'chưa xếp lớp', tc.email].filter(Boolean).join(' · ')), tc.nutTen)),
      gonChuyenCan(D.cc && !D.cc.loi ? tinhChuyenCan(D.cc.buoi, D.cc.dd) : null, { lop: hs.lop, laThay })),
    daiHanhTrinh(ht, hs, tc.nutMucTieu),
    h('div', { class: 'bh-hai' }, oPractice(ht, bai, D), oClassroom(ht, dg, D)),
    bangDanhGia(dg, khoa, { tieuDe: 'Các lần đánh giá', nut: tc.nutThem, suaXoa: tc.suaXoa }),
    h('div', { class: 'bh-hai' }, theHW(bai, D.hw, hs, laThay), theLop(D.tl, hs, laThay), thePractice(D.lt, hs, laThay), theExtra(D.lt, laThay)),
    theLoi(D.lt));
}

/* ---------- Hai khu vực điểm ---------- */
const CHU = { Listening: 'L', Reading: 'R', Writing: 'W', Speaking: 'S' };
function bangDiem(cot, hang) {
  return h('div', { style: 'overflow-x:auto' }, h('table', { class: 'bh-diem' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Nguồn điểm'), cot.map((c) => h('th', { scope: 'col' }, CHU[c] ? h('span', { class: 'ky-nang-nho ' + CHU[c], 'aria-hidden': 'true' }, CHU[c]) : null, ' ', h('span', { class: CHU[c] ? 'bh-kn' : null }, c))))),
    h('tbody', null, hang.map(([ten, phu, o]) => h('tr', null, h('th', { scope: 'row' }, ten, phu ? mo(phu) : null), o.map((x) => h('td', null, x)))))));
}
const so = (v, phu, nho) => h('span', { class: 'bh-so' + (nho ? ' nho' : '') }, h('b', null, v), phu ? h('small', null, phu) : null);
const oBand = (x, nho) => (x ? so(b1(x.tb), 'gần nhất ' + b1(x.gan), nho) : trong());
const khuVuc = (id, ten, phu, than, dam) => h('section', { class: 'bh-the' + (dam ? ' dam' : ''), 'aria-labelledby': id }, h('h2', { id }, ten), h('p', { class: 'phu bh-phu' }, phu), than);
const dangNen = (ht) => { const d = ht.doan[ht.dangO]; return !!(d && d.nen); };

function oPractice(ht, bai, D) {
  const nen = dangNen(ht), cot = ['Listening', 'Reading'].concat(nen ? ['Nền tảng'] : []);
  const pr = D.lt && !D.lt.loi ? D.lt.bai : [], hong = 'chưa tải được';
  const full = (k) => (D.lt && D.lt.loi) ? trong(hong) : oBand(bandGan(pr.filter((b) => b.loai === k && laFull(b)).map((b) => b.diem)));
  const hw = (k) => {
    if (D.hw && D.hw.loi) return trong(hong);
    const c = bai.filter((r) => r.b && kyNangHW(r.d, r.b) === k).map((r) => soCau(r.b)).filter(Boolean);
    const d = c.reduce((s, x) => s + x[0], 0), t = c.reduce((s, x) => s + x[1], 0);
    return t ? so(Math.round(d / t * 100) + '%', c.length + ' bài', true) : trong('chưa có bài');
  };
  return khuVuc('h-ps', 'Practice scores', 'Practice test và bài về nhà Listening + Reading (điểm được trả tự động dựa vào đáp án)',
    bangDiem(cot, [
      ['Full test', 'trung bình ' + SO_BAI + ' bài gần nhất', [full('Listening'), full('Reading')].concat(nen ? [trong()] : [])],
      ['Bài về nhà', 'tỉ lệ câu đúng', [hw('Listening'), hw('Reading')].concat(nen ? [hw('Nen')] : [])],
    ]));
}

function oClassroom(ht, dg, D) {
  const nen = dangNen(ht);
  const cot = nen ? [['Ngữ pháp', 'nguPhap'], ['Ngữ âm', 'nguAm'], ['Từ vựng', 'tuVung']] : [['Listening', 'l'], ['Reading', 'r'], ['Writing', 'w'], ['Speaking', 's']];
  const coDiem = (d) => cot.some(([, k]) => d[k] != null);
  const test = dg.filter((d) => d.lan !== 'Đầu vào' && d.lan !== 'Thi thật' && coDiem(d)).at(-1);
  const dau = dg.find((d) => d.lan === 'Đầu vào' && coDiem(d));
  const revision = cot.map(([, k]) => {
    const phu = dau && dau[k] != null ? 'đầu vào ' + b1(dau[k]) : '';
    return test && test[k] != null ? so(b1(test[k]), phu) : trong(phu);
  });
  const tl = Array.isArray(D.tl) ? D.tl : [];
  const viet = bandGan(tl.filter((b) => b.daCham).map((b) => b.diem)), cho = tl.filter((b) => !b.daCham).length;
  const hang = [['Revision test', test ? test.lan + ' · ' + ngayVN(test.ngay).slice(0, 5) + (test.overall != null ? ' · Overall ' + b1(test.overall) : '') : 'chưa có', revision]];
  if (!nen) hang.push(['In-class', 'trung bình ' + SO_BAI + ' bài gần nhất', [trong(), trong(), viet ? oBand(viet, true) : trong(D.tl && D.tl.loi ? 'chưa tải được' : cho ? cho + ' bài chờ chấm' : 'chưa có bài'), trong('chưa có bài')]]);
  return khuVuc('h-cs', 'Classroom scores', 'Revision test và các phần chấm trực tiếp trên lớp' + (nen ? ' (thang 10)' : ''),
    [bangDiem(cot.map(([t]) => t), hang), nen && viet ? h('p', { class: 'phu', style: 'margin:8px 0 0;font-size:14px' }, 'Bài viết trên lớp: trung bình band ' + b1(viet.tb) + ', gần nhất ' + b1(viet.gan) + '.') : null], true);
}

/* ---------- Bảng tổng hợp ---------- */
/** Bảng hiện 3 dòng đầu, có nút xem tất cả */
function bangGon(cot, hang, dv) {
  const than = h('tbody', null, hang.slice(0, SO_BAI));
  const nut = hang.length > SO_BAI ? h('button', { type: 'button', class: 'bh-xem', 'aria-expanded': 'false', onclick: () => {
    const mo_ = nut.getAttribute('aria-expanded') !== 'true';
    than.replaceChildren(...(mo_ ? hang : hang.slice(0, SO_BAI)));
    nut.setAttribute('aria-expanded', String(mo_)); nut.textContent = mo_ ? 'Thu gọn' : 'Xem cả ' + hang.length + ' ' + dv;
  } }, 'Xem cả ' + hang.length + ' ' + dv) : null;
  return [h('div', { style: 'overflow-x:auto' }, h('table', { class: 'bang' }, h('thead', null, h('tr', null, cot.map((t) => h('th', { scope: 'col' }, t)))), than)), nut];
}
function the(id, ten, phu, ...con) {
  return h('section', { class: 'bh-the', 'aria-labelledby': id }, h('div', { class: 'bh-tieu' }, h('h2', { id }, ten), phu ? h('span', { class: 'phu' }, phu) : null), con);
}
const loiTai = (id, ten, x) => the(id, ten, '', h('p', { class: 'loi' }, 'Chưa tải được phần này: ' + x.loi));
const chuaCo = (chu) => h('p', { class: 'phu', style: 'margin:8px 0 0' }, chu);
/** Link mở bài: thầy vào màn chấm / xem, học viên vào màn kết quả (bài kỹ năng web cũ chưa xem lại được) */
function moBai(b, hs, laThay, chu, tab = 'homework') {
  if (!laThay && b.loai === 'Kỹ năng') return h('b', null, chu);
  const ma = encodeURIComponent(b.maBai);
  return h('a', { href: !laThay ? '#/ket-qua/' + ma : laWS(b) ? '#/thay/cham/' + ma : '#/thay/xem/' + ma + '/' + encodeURIComponent(hs.lop || '-') + '/' + tab }, h('b', null, chu));
}
const ketQua = (b) => (laWS(b) && b.trangThai !== 'Đã chấm' ? 'Chờ chấm' : b.diem || b.ketQua || 'Đã nộp');

/** Bài về nhà đã tới buổi học, mới nhất trước: [{ d, b: lần nộp mới nhất, x: xetHan, thieu }] */
function baiHW(H) {
  if (!H || H.loi) return [];
  const nay = new Date();
  return H.de.map((d) => {
    const ds = H.bai.filter((b) => b.deId === d.id), x = xetHan(d, lanDau(ds));
    return { d, b: ds[0] || null, x, thieu: !ds.length && !!x && x.k === 'qua' };
  }).filter((r) => r.b || !(r.d.moLuc && r.d.moLuc > nay)).reverse();
}
function theHW(ds, H, hs, laThay) {
  if (H && H.loi) return loiTai('h-hw', 'Bài về nhà', H);
  if (!ds.length) return the('h-hw', 'Bài về nhà', '', chuaCo(hs.lop ? 'Chưa tới buổi nào có bài về nhà.' : 'Em chưa được xếp lớp.'));
  const tinh = ds.filter((r) => r.x && ['dung', 'muon', 'qua'].includes(r.x.k)), thieu = ds.filter((r) => r.thieu).length;
  return the('h-hw', 'Bài về nhà', 'đã nộp ' + ds.filter((r) => r.b).length + '/' + ds.length + (tinh.length ? ' · đúng hạn ' + tinh.filter((r) => r.x.k === 'dung').length + '/' + tinh.length : '') + (thieu ? ' · thiếu ' + thieu : ''),
    bangGon(['Bài', 'Nộp', 'Kết quả'], ds.map((r) => h('tr', null,
      h('td', null, h('b', null, r.d.ma), r.d.ten && r.d.ten !== r.d.ma ? mo(r.d.ten) : null),
      h('td', null, r.b ? ngayHan(r.b.nopLuc) + ' ' : '', r.thieu ? chip('sai', 'Thiếu') : r.x && r.x.k !== 'sap' ? chip(r.x.chip, r.x.chu) : r.b ? null : h('span', { class: 'mo' }, 'Chưa nộp'),
        !r.b && r.d.han ? mo('hạn ' + gioHan(r.d.han)) : null),
      h('td', null, r.b ? moBai(r.b, hs, laThay, ketQua(r.b)) : '—'))), 'bài'));
}

const TAT_TC = { 'Task Achievement': 'TA', 'Task Response': 'TR', 'Coherence & Cohesion': 'CC', 'Lexical Resource': 'LR', Grammar: 'GRA' };
function theLop(ds, hs, laThay) {
  if (ds && ds.loi) return loiTai('h-tl', 'In-class writing', ds);
  const link = laThay && hs.lop ? h('p', { style: 'margin:8px 0 0;font-size:14px' }, h('a', { href: '#/thay/lop/' + encodeURIComponent(hs.lop) + '/tren-lop' }, 'Nhập / chấm bài lớp ' + hs.lop)) : null;
  if (!ds || !ds.length) return the('h-tl', 'In-class writing', '', chuaCo('Em chưa có bài viết trên lớp nào.'), link);
  const cho = ds.filter((b) => !b.daCham).length;
  return the('h-tl', 'In-class writing', ds.length + ' bài' + (cho ? ' · ' + cho + ' chờ chấm' : ''),
    bangGon(['Buổi', 'Bài viết', 'Band'], ds.map((b) => h('tr', null,
      h('td', null, h('b', null, 'Buổi ' + b.so), b.ngay ? ' · ' + ngayVN(b.ngay).slice(0, 5) : '', b.lop && b.lop !== hs.lop ? [' ', chip('ep-chua', 'lớp ' + b.lop)] : null, b.ten ? mo(b.ten) : null),
      h('td', null, b.phan, mo(b.ketQua)),
      h('td', null, b.daCham ? [moBai({ loai: 'Writing', maBai: b.maBai }, hs, laThay, b.diem || 'Xem bài'),
        (b.ct.de || []).map((d) => mo([(b.ct.de.length > 1 ? d.phan + ' ' + (d.band || '') : ''), ...(d.tieuChi || []).map((t) => (TAT_TC[t.ten] || t.ten) + ' ' + t.diem)].filter(Boolean).join(' · ')))]
        : laThay ? h('a', { class: 'nut nho chinh', href: '#/thay/cham/' + encodeURIComponent(b.maBai) }, 'Chấm') : chip('do', 'Chờ chấm')))), 'bài'), link);
}

function thePractice(D, hs, laThay) {
  if (!D || D.loi) return loiTai('h-pr', 'Practice test', D || { loi: '' });
  if (!D.bai.length) return the('h-pr', 'Practice test', '', chuaCo('Em chưa làm Practice test nào.'));
  const de = Object.fromEntries(D.de.map((d) => [d.id, d])), full = D.bai.filter(laFull).length;
  return the('h-pr', 'Practice test', D.bai.length + ' bài' + (full ? ' · ' + full + ' full test' : ''),
    bangGon(['Đề', 'Phần', 'Kết quả'], D.bai.map((b) => { const d = de[b.deId] || {}; return h('tr', null,
      h('td', null, h('b', null, d.ma || b.maDe), mo((d.ten && d.ten !== d.ma ? d.ten + ' · ' : '') + ngayHan(b.nopLuc))),
      h('td', null, b.loai + ' · ' + (laFull(b) ? 'Full' : b.phan || '')),
      h('td', null, moBai(b, hs, laThay, ketQua(b), 'practice'), b.diem && soCau(b) && soBand(b.diem) != null ? mo(soCau(b).join('/') + ' câu') : null)); }), 'bài'));
}

function theExtra(D, laThay) {
  if (!D || D.loi) return loiTai('h-ep', 'Extra practice', D || { loi: '' });
  const link = laThay ? null : h('p', { style: 'margin:8px 0 0;font-size:14px' }, h('a', { href: '#/extra' }, 'Vào Extra practice'));
  if (!D.luot.length) return the('h-ep', 'Extra practice', '', chuaCo('Em chưa luyện Extra practice.'), link);
  napTenU(D.ep);
  const t = tomExtra(D.luot, D.ep, null);
  const hang = [['Ngữ pháp', t.G, t.mucCo ? 'xong ' + t.mucXong + '/' + t.mucCo + ' mức' : ''], ['Từ vựng', t.V], ['Reading', t.R], ['IELTS understanding', t.U]].filter(([, x]) => x.so);
  return the('h-ep', 'Extra practice', D.luot.length + ' lượt',
    h('div', { style: 'overflow-x:auto' }, h('table', { class: 'bang' }, h('thead', null, h('tr', null, ['Nhóm', 'Lượt', 'Đúng'].map((c) => h('th', { scope: 'col' }, c)))),
      h('tbody', null, hang.map(([ten, x, phu]) => h('tr', null, h('td', null, h('b', null, ten), phu ? mo(phu) : null), h('td', null, String(x.so)), h('td', null, x.tong ? Math.round(x.dung / x.tong * 100) + '%' : '—')))))),
    laThay ? h('details', { class: 'bh-mo' }, h('summary', null, 'Xem từng lượt'), bangLuot(D.luot.slice().reverse().slice(0, 15), Object.fromEntries(D.ep.map((d) => [d.id, d])), null)) : link);
}

function theLoi(D) {
  if (!D || D.loi) return null;
  napTenU(D.ep);
  const w = xepLoi(congLoi(D.loiW.map((x) => x.loi))).slice(0, 8);
  const dang = xepYeu(gopDang(D.bai)).filter((x) => x.pt < NGUONG_YEU).slice(0, 6);
  const np = tomExtra(D.luot, D.ep, null).yeu;
  const cot = (ten, ds, chua) => h('div', null, h('h3', null, ten), ds.length ? h('div', { class: 'bh-chip' }, ds) : h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, chua));
  return the('h-loi', 'Các lỗi hay gặp', '', h('div', { class: 'bh-ba' },
    cot('Lỗi thầy chữa trong bài Writing', w.map((x) => chip('chua', x.ten + ' ×' + x.so)), 'Chưa có bài Writing nào được chữa lỗi.'),
    cot('Dạng câu Nghe / Đọc hay sai', dang.map((x) => chip('sai', tenDang(x.ten) + ' ' + Math.round(x.pt * 100) + '%')), 'Chưa thấy dạng nào đúng dưới 70%.'),
    cot('Ngữ pháp đang yếu ở Extra practice', np.map((y) => chip('sai', y.ten + ' · mức ' + y.muc + ' · ' + Math.round(y.pt * 100) + '%')), 'Chưa thấy chủ điểm nào yếu.')));
}
