// Bảng học tập của một em (thầy duyệt 19/12/2026, màn 27): dùng chung cho Trang thầy · My students → hồ sơ em
// và Learning progress → Personal Growth của học viên. Cùng số liệu, cùng bố trí; học viên không có nút sửa và ghi chú của thầy.
//   Practice scores  = full test làm ở nhà, đủ 4 kỹ năng (bài về nhà không phải full test thì không tính).
//   Classroom scores = Revision test (các lần thầy đánh giá, trừ Đầu vào và Thi thật) + bài viết trên lớp, gộp theo kỹ năng.
import { h } from './giao-dien.js';
import { layChuyenCan, layHomework, layTrenLopCua, layLuyenThem } from './sb.js';
import { tinhChuyenCan, gonChuyenCan } from './chuyen-can.js';
import { tinhHanhTrinh, daiHanhTrinh, bangDanhGia } from './hanh-trinh.js';
import { xetHan, lanDau, ngayHan, gioHan } from './han.js';
import { laFull } from './lua.js';
import { xepLoi, congLoi } from './loi-viet.js';
import { CHU_DE } from './ngu-phap.js';
import { napTenU, tomExtra, gopDang, xepYeu, tenDang, bangLuot, NGUONG_YEU } from './thay-luyen-them.js';

const SO_DIEM = 5; // điểm hiện tại = trung bình 5 bài gần nhất (thầy chốt 19/12/2026)
const SO_BAI = 3;  // bảng tổng hợp hiện sẵn 3 dòng
const MAU_KHOA = { 'Nhóm lửa': 'nl', 'Thắp lửa': 'tl', 'Bùng cháy': 'bc' };
const laWS = (b) => b.loai === 'Writing' || b.loai === 'Speaking';
const b1 = (x) => Number(x).toFixed(1);
const soBand = (v) => { const s = String(v ?? '').trim(); return /^\d(\.\d+)?$/.test(s) ? Number(s) : null; };
/** "Đúng 33/40 câu", "33/40" → [33, 40] */
const soCau = (b) => { const m = String(b.ketQua || '').match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+)/); return m && Number(m[2]) ? [Number(m[1]), Number(m[2])] : null; };
const tron = (x) => Math.round(x * 2) / 2;
const ngayVN = (s) => String(s || '').slice(0, 10).split('-').reverse().join('/');
const ngayMay = (d) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
const mo = (chu) => h('span', { class: 'mo', style: 'display:block' }, chu);
const chip = (kieu, chu) => h('span', { class: 'chip ' + kieu }, chu);

/** Trung bình 5 điểm gần nhất. ds: [{ v, ngay: 'YYYY-MM-DD' }] mới nhất trước; thang10: không làm tròn .5 → { tb, gan, ngay, n } | null */
export function diemGan(ds, thang10) {
  const x = ds.filter((y) => y.v != null).slice(0, SO_DIEM);
  if (!x.length) return null;
  const tb = x.reduce((a, y) => a + y.v, 0) / x.length;
  return { tb: thang10 ? Math.round(tb * 10) / 10 : tron(tb), gan: x[0].v, ngay: x[0].ngay, n: x.length };
}
/** Full test: Nghe / Đọc cả đề VÀ đủ 40 câu (đề 1 passage bấm "Làm cả đề" không tính, thầy chốt 19/12/2026); Writing đủ Task 1 + 2; Speaking đủ Part 1 + 2 + 3 (hoặc đề ghi Full) */
export function laFullTest(b) {
  if (b.loai === 'Listening' || b.loai === 'Reading') { const c = soCau(b); return laFull(b) && !!c && c[1] >= 40; }
  if (laFull(b)) return true;
  const p = String(b.phan || ''), co = (...ds) => ds.every((x) => p.includes(x));
  return b.loai === 'Writing' ? co('Task 1', 'Task 2') : b.loai === 'Speaking' ? co('Part 1', 'Part 2', 'Part 3') : false;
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
    h('div', { class: 'bh-hai' }, oPractice(D), oClassroom(ht, dg, D)),
    bangDanhGia(dg, khoa, { tieuDe: 'Các lần đánh giá', nut: tc.nutThem, suaXoa: tc.suaXoa }),
    h('div', { class: 'bh-hai' }, theHW(bai, D.hw, hs, laThay), theLop(D.tl, hs, laThay), thePractice(D.lt, hs, laThay), theExtra(D.lt, laThay)),
    theLoi(D.lt));
}

/* ---------- Hai khu vực điểm ---------- */
const CHU = { Listening: 'L', Reading: 'R', Writing: 'W', Speaking: 'S' };
/** Band từng Task của một bài Writing đã chấm. Bài lẻ chấm ở web cũ không có điểm từng đề: lấy band cả bài. Bài viết ngắn (5.5/8) không có band → bỏ. */
const taskCua = (b) => (b.ctDe.length ? b.ctDe : /^Task [12]$/.test(b.phan || '') ? [{ phan: b.phan, band: b.diem }] : []);
/** Writing chia Task 1 / Task 2: trung bình 5 bài gần nhất của từng Task. ds: [{ de: [{ phan, band }], ngay }] mới nhất trước */
function chiaTask(ds) {
  const tb = (task) => diemGan(ds.flatMap((b) => b.de.filter((d) => d.phan === task).map((d) => ({ v: soBand(d.band), ngay: b.ngay }))));
  return h('span', { class: 'bh-task' }, ['Task 1', 'Task 2'].map((t) => { const x = tb(t); return h('span', null, t + ' ', h('strong', null, x ? b1(x.tb) : '—')); }));
}
/** cot: [[tên, diemGan | null, chữ khi chưa có điểm, dòng thêm]] */
function hangDiem(cot) {
  return h('ul', { class: 'bh-diem' }, cot.map(([ten, x, chua, them]) => h('li', null,
    h('span', { class: 'bh-kn' }, CHU[ten] ? h('span', { class: 'ky-nang-nho ' + CHU[ten], 'aria-hidden': 'true' }, CHU[ten]) : null, ten),
    x ? [h('b', null, b1(x.tb)), h('small', null, x.n > 1 ? 'gần nhất ' + b1(x.gan) : '1 bài'), h('small', null, ngayVN(x.ngay).slice(0, 5))]
      : [h('b', { class: 'bh-ko' }, '—'), h('small', null, chua || 'chưa có')], them)));
}
const khuVuc = (id, ten, phu, than, dam) => h('section', { class: 'bh-the' + (dam ? ' dam' : ''), 'aria-labelledby': id }, h('h2', { id }, ten), h('p', { class: 'phu bh-phu' }, phu), than);
const dangNen = (ht) => { const d = ht.doan[ht.dangO]; return !!(d && d.nen); };

function oPractice(D) {
  const hong = D.lt && D.lt.loi, tatCa = hong || !D.lt ? [] : D.lt.tatCa, 
    // Nghe / Đọc: chỉ bài có trong bảng Practice test hoặc Bài về nhà ngay bên dưới, để thầy và em đối chiếu được (thầy chốt 19/12/2026)
    coBang = new Set([...(D.lt && D.lt.de || []), ...(D.hw && D.hw.de || [])].map((d) => d.id)),
    ds = tatCa.filter((b) => laFullTest(b) && (laWS(b) || coBang.has(b.deId)));
  return khuVuc('h-ps', 'Practice scores', 'Full test làm ở nhà, trung bình ' + SO_DIEM + ' bài gần nhất',
    hangDiem(Object.keys(CHU).map((k) => {
      const cua = ds.filter((b) => b.loai === k), cho = cua.filter((b) => laWS(b) && b.trangThai !== 'Đã chấm').length;
      return [k, diemGan(cua.filter((b) => b.trangThai === 'Đã chấm').map((b) => ({ v: soBand(b.diem), ngay: ngayMay(b.nopLuc) }))), hong ? 'chưa tải được' : cho ? cho + ' bài chờ chấm' : 'chưa có full test',
        // điểm từng Task tính mọi bài Writing làm ở nhà, kể cả bài chỉ có một Task (thầy chốt 19/12/2026); số lớn chỉ tính full test
        k === 'Writing' ? chiaTask(tatCa.filter((b) => b.loai === k && b.trangThai === 'Đã chấm').map((b) => ({ de: taskCua(b), ngay: ngayMay(b.nopLuc) }))) : null];
    })));
}

function oClassroom(ht, dg, D) {
  const nen = dangNen(ht), hong = D.tl && D.tl.loi;
  const cot = nen ? [['Ngữ pháp', 'nguPhap'], ['Ngữ âm', 'nguAm'], ['Từ vựng', 'tuVung']] : [['Listening', 'l'], ['Reading', 'r'], ['Writing', 'w'], ['Speaking', 's']];
  const test = dg.filter((d) => d.lan !== 'Đầu vào' && d.lan !== 'Thi thật'); // thi thật không phải bài trên lớp
  const tl = Array.isArray(D.tl) ? D.tl : [], cho = tl.filter((b) => !b.daCham).length;
  const viet = tl.filter((b) => b.daCham).map((b) => ({ v: soBand(b.diem), ngay: b.xep }));
  const moiTruoc = (ds) => ds.sort((a, b) => (a.ngay < b.ngay ? 1 : a.ngay > b.ngay ? -1 : 0));
  const bandViet = nen ? diemGan(viet) : null;
  return khuVuc('h-cs', 'Classroom scores', 'Revision test và các phần chấm trực tiếp trên lớp, trung bình ' + SO_DIEM + ' bài gần nhất' + (nen ? ' (thang 10)' : ''),
    [hangDiem(cot.map(([ten, k]) => [ten, diemGan(moiTruoc(test.map((d) => ({ v: d[k], ngay: String(d.ngay).slice(0, 10) })).concat(k === 'w' ? viet : [])), nen), k === 'w' ? (hong ? 'chưa tải được' : cho ? cho + ' bài chờ chấm' : '') : '',
      k === 'w' ? chiaTask(tl.filter((b) => b.daCham).map((b) => ({ de: b.ct.de || [], ngay: b.xep }))) : null])),
      bandViet ? h('p', { class: 'phu', style: 'margin:8px 0 0;font-size:14px' }, 'Bài viết trên lớp: band ' + b1(bandViet.tb) + '.') : null], true);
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
        : [chip('do', 'Chờ chấm'), laThay ? [' ', h('a', { class: 'nut nho chinh', href: '#/thay/cham/' + encodeURIComponent(b.maBai) }, 'Chấm')] : null]))), 'bài'), link);
}

function thePractice(D, hs, laThay) {
  if (!D || D.loi) return loiTai('h-pr', 'Practice test', D || { loi: '' });
  if (!D.bai.length) return the('h-pr', 'Practice test', '', chuaCo('Em chưa làm Practice test nào.'));
  const de = Object.fromEntries(D.de.map((d) => [d.id, d])), full = D.bai.filter(laFullTest).length;
  return the('h-pr', 'Practice test', D.bai.length + ' bài' + (full ? ' · ' + full + ' full test' : ''),
    bangGon(['Đề', 'Phần', 'Kết quả'], D.bai.map((b) => { const d = de[b.deId] || {}; return h('tr', null,
      h('td', null, h('b', null, d.ma || b.maDe), mo((d.ten && d.ten !== d.ma ? d.ten + ' · ' : '') + ngayHan(b.nopLuc))),
      h('td', null, b.loai + ' · ' + (laFullTest(b) ? 'Full' : b.phan || '')),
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
    h('details', { class: 'bh-mo' }, h('summary', null, 'Xem từng lượt'), bangLuot(D.luot.slice().reverse().slice(0, 15), Object.fromEntries(D.ep.map((d) => [d.id, d])), null)), link);
}

const SAI_YEU = 0.1; // chủ điểm ngữ pháp sai trên 10% số câu là đang yếu (thầy chốt 19/12/2026)
/** Ngữ pháp Extra practice: gộp lượt gần nhất của từng bài, từng mức theo chủ điểm → [{ ten, sai, tong }] sai nhiều nhất trước */
export function nguPhapYeu(luot) {
  const gan = {}, o = {};
  luot.filter((l) => l.tong && CHU_DE.some((c) => c.ma === l.chuDe)).forEach((l) => { const k = l.deId + '|' + l.muc; if (!gan[k] || l.luc >= gan[k].luc) gan[k] = l; });
  Object.values(gan).forEach((l) => { const x = o[l.chuDe] || (o[l.chuDe] = { sai: 0, tong: 0 }); x.sai += l.tong - l.dung; x.tong += l.tong; });
  return Object.entries(o).map(([ma, x]) => ({ ten: CHU_DE.find((c) => c.ma === ma).ten, ...x })).filter((x) => x.sai / x.tong > SAI_YEU).sort((a, b) => b.sai / b.tong - a.sai / a.tong);
}

function theLoi(D) {
  if (!D || D.loi) return null;
  napTenU(D.ep);
  const w = xepLoi(congLoi(D.loiW.map((x) => x.loi))).slice(0, 8);
  const dang = xepYeu(gopDang(D.bai)).filter((x) => x.pt < NGUONG_YEU).slice(0, 6);
  const np = nguPhapYeu(D.luot), daLuyen = D.luot.some((l) => CHU_DE.some((c) => c.ma === l.chuDe));
  const cot = (ten, ds, chua) => h('div', null, h('h3', null, ten), ds.length ? h('div', { class: 'bh-chip' }, ds) : h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, chua));
  return the('h-loi', 'Các lỗi hay gặp', '', h('div', { class: 'bh-ba' },
    cot('Lỗi thầy chữa trong bài Writing', w.map((x) => chip('chua', x.ten + ' ×' + x.so)), 'Chưa có bài Writing nào được chữa lỗi.'),
    cot('Dạng câu Nghe / Đọc hay sai', dang.map((x) => chip('sai', tenDang(x.ten) + ' ' + Math.round(x.pt * 100) + '%')), 'Chưa thấy dạng nào đúng dưới 70%.'),
    cot('Ngữ pháp đang yếu ở Extra practice', np.map((y) => chip('sai', y.ten + ' · sai ' + y.sai + '/' + y.tong + ' câu')), daLuyen ? 'Không chủ điểm nào sai trên 10% số câu.' : 'Em chưa luyện Ngữ pháp.')));
}
