// Trang thầy · Phiếu báo học phí / Phiếu thu khổ A5: xem trước rồi in hoặc lưu PDF. Mã QR tạo ngay trên máy thầy.
import { h, bao, svg } from './giao-dien.js';
import { layHocPhi, layCaiDat, layHocSinhGon } from './sb.js';
import { tinhTatCa, dong, bangChu, noiDungCK, chuoiVietQR, boDau, NGAN_HANG } from './hoc-phi.js';

const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm';
const ng = (d) => d.split('-').reverse().join('/');
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

export async function veQR(chuoi) {
  const m = await import(QR_LIB), q = (m.default || m)(0, 'M');
  q.addData(chuoi); q.make();
  const n = q.getModuleCount(), o = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) o.push(`M${x + 4} ${y + 4}h1v1h-1z`);
  return svg(`<svg viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="Mã QR chuyển khoản" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#141414" d="${o.join('')}"/></svg>`);
}

export async function vePhieu(noi, loai, ma) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải phiếu…'));
  try {
    const [hp, cd, hs] = await Promise.all([layHocPhi(), layCaiDat('chuyen_khoan'), layHocSinhGon()]);
    const phieu = loai === 'phieu-thu' ? hp.thu.find((t) => t.ma === ma) : null;
    const d = tinhTatCa(hp, homNay()).find((x) => x.ma === (phieu ? phieu.dang_ky : ma));
    if (!d || (loai === 'phieu-thu' && !phieu)) throw new Error('Không tìm thấy phiếu ' + ma + '.');
    const ten = (hs.find((x) => x.ma_hs === d.ma_hs) || {}).ho_ten || d.ma_hs;
    const to = phieu ? phieuThu(d, phieu, hp, ten, cd || {}) : await phieuBao(d, ten, cd || {});
    const cu = document.title;
    const inRa = () => {
      document.title = boDau((phieu ? 'Phieu thu ' + ma : 'Phieu bao hoc phi ' + ma) + ' - ' + ten).replace(/[^\w \-]/g, '');
      window.addEventListener('afterprint', () => { document.title = cu; }, { once: true });
      window.print();
    };
    noi.replaceChildren(h('div', { class: 'phieu-nut', style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:18px' },
      h('a', { class: 'nut', href: '#/thay/hoc-phi/' + encodeURIComponent(d.ma) }, '← Học phí'),
      h('button', { class: 'nut chinh', type: 'button', onclick: inRa }, 'In / Lưu PDF'),
      h('span', { class: 'phu', style: 'font-size:13px' }, 'Ở cửa sổ in, mục Máy in chọn "Lưu dưới dạng PDF". Khổ giấy A5.'),
      !phieu && !(cd && cd.stk) ? h('p', { class: 'nhac-email', style: 'flex-basis:100%;margin:0' }, 'Phiếu chưa có mã QR vì thầy chưa nhập tài khoản nhận tiền. ', h('a', { href: '#/thay/hoc-phi/cai-dat' }, 'Nhập ở đây')) : null),
      h('div', { class: 'phieu-khung' }, to));
  } catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message), h('a', { class: 'nut', href: '#/thay/hoc-phi' }, '← Học phí')); }
}

const khuon = (so, ngay, tieuDe, cd, ...con) => h('article', { class: 'phieu' },
  h('div', { class: 'dau' }, h('img', { src: 'img/logo-ngang_nen-sang.png', alt: 'Lớp thầy Hiếu' }), h('div', null, 'Số: ' + so, h('br'), 'Ngày ' + ng(ngay))),
  h('h1', null, tieuDe), ...con, h('div', { class: 'chan' }, ['Lớp thầy Hiếu', cd.lien_he].filter(Boolean).join(' · ')));
const thongTin = (ds) => h('dl', null, ds.filter(([, v]) => v).flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
const bang = (dau, dongs) => h('table', null, h('thead', null, h('tr', null, dau.map((t) => h('th', { scope: 'col' }, t)))),
  h('tbody', null, dongs.map(([a, ...b]) => h('tr', null, h('th', { scope: 'row' }, a), b.map((x) => h('td', null, x))))));
const khoaHoc = (d) => [d.khoa, d.hinh_thuc, d.lop ? 'Lớp ' + d.lop : ''].filter(Boolean).join(' · ');

async function phieuBao(d, ten, cd) {
  const thieu = d.cac.filter((x) => x.thieu > 0), toi = d.toi;
  let ck = null;
  if (toi && cd.stk) {
    let qr = null;
    try { qr = await veQR(chuoiVietQR({ bin: cd.bin, stk: cd.stk, soTien: toi.thieu, noiDung: noiDungCK(ten, d.ma) })); }
    catch (e) { bao('Chưa tạo được mã QR (mạng chập chờn). Thầy tải lại trang trước khi gửi phiếu nhé.', 8); }
    ck = h('div', { class: 'ck' }, qr, h('div', null, h('b', null, 'Chuyển khoản đợt ' + toi.so + ': ' + dong(toi.thieu)), h('br'), (NGAN_HANG[cd.bin] || '') + ' · ' + cd.stk, h('br'), 'Chủ tài khoản: ' + cd.chu_tk, h('br'),
      'Nội dung: ', h('b', null, noiDungCK(ten, d.ma, 60))));
  }
  const to = khuon(d.ma, homNay(), 'Phiếu báo học phí', cd,
    thongTin([['Học viên', ten], ['Phụ huynh', d.phu_huynh], ['Khóa học', khoaHoc(d)]]),
    bang(['Nội dung', 'Thành tiền'], [[d.so_buoi + ' buổi × ' + dong(d.don_gia), dong(d.so_buoi * d.don_gia)], ...(d.uu_dai ? [['Ưu đãi', '−' + dong(d.uu_dai)]] : []), ...(d.daDong ? [['Học phí của khóa', dong(d.phai_dong)], ['Đã đóng', '−' + dong(d.daDong)]] : [])]),
    h('div', { class: 'tien' }, d.daDong ? 'Còn phải đóng' : 'Học phí phải đóng', h('span', null, dong(Math.max(0, d.conNo)))),
    thieu.length ? bang(['Đợt đóng', 'Hạn đóng', 'Số tiền'], thieu.map((x) => ['Đợt ' + x.so, ng(x.han), dong(x.thieu)])) : null,
    ck, h('p', { class: 'nho' }, d.conNo > 0 ? 'Phiếu này báo số tiền cần đóng, chưa phải xác nhận đã thu.' : 'Học phí của khóa này đã đóng đủ.'));
  if (thieu.length > 2) to.classList.add('day'); // nhiều đợt: thu gọn dòng để vẫn vừa một trang A5
  return to;
}

function phieuThu(d, t, hp, ten, cd) {
  // tính tới đúng phiếu này (in lại phiếu cũ vẫn ra số của ngày đó)
  const truoc = hp.thu.filter((x) => x.dang_ky === d.ma && !x.huy && (x.ngay < t.ngay || (x.ngay === t.ngay && x.tao_luc <= t.tao_luc))).reduce((s, x) => s + x.so_tien, 0);
  let tru = truoc; const con = d.phai_dong - truoc;
  const ke = d.cac.find((x) => { tru -= x.so_tien; return tru < 0; });
  return khuon(t.ma, t.ngay, 'Phiếu thu học phí', cd,
    t.huy ? h('div', { class: 'da-huy' }, 'PHIẾU ĐÃ HỦY') : null,
    thongTin([['Học viên', ten], ['Phụ huynh', d.phu_huynh], ['Khóa học', khoaHoc(d)], ['Mã đăng ký', d.ma], ['Nội dung', t.noi_dung || 'Đóng học phí'], ['Hình thức', t.hinh_thuc]]),
    h('div', { class: 'tien' }, 'Số tiền đã nhận', h('span', null, dong(t.so_tien))),
    h('div', null, 'Bằng chữ: ', h('em', null, bangChu(t.so_tien) + '.')),
    t.huy ? null : bang(['Tình trạng học phí', 'Số tiền'], [['Học phí phải đóng', dong(d.phai_dong)], ['Đã đóng tới ngày ' + ng(t.ngay), dong(truoc)], ['Còn lại' + (con > 0 && ke ? ' (đợt ' + ke.so + ', hạn ' + ng(ke.han) + ')' : ''), dong(Math.max(0, con))]]),
    h('div', { class: 'ky' }, h('div', null, h('b', null, 'Người nộp tiền'), h('i', null, '(Ký, ghi rõ họ tên)')), h('div', null, h('b', null, 'Người thu tiền'), h('i', null, '(Ký, ghi rõ họ tên)'), h('b', null, cd.nguoi_thu || ''))));
}
