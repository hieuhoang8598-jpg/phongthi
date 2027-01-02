// Khung web mới: đăng nhập, thanh menu, chuyển trang theo địa chỉ (#/hom-nay, #/kho-de…).
import { h, bao, cho, chuTat } from './giao-dien.js';
import { dangNhap, dangXuat, phienHienTai, layHocSinh, layDe, layBaiNop, layLuaTraiLop, sb, laThay, dangNhapGoogle, layLuyenMuc, laySoCauSai, layHan } from './sb.js';
import { moTrangThay, veThay } from './thay.js';
import { tinhLua } from './lua.js';
import { veTrangChu } from './trang-chu.js';
import { veKhoDe } from './kho-de.js';
import { veChonPhamVi, moBaiNL, dungBai } from './lam-nl.js';
import { veKetQua } from './ket-qua.js';
import { moBaiWS, dungBaiWS } from './lam-ws.js';
import { moBaiBT, dungBaiBT } from './lam-bt.js';
import { laNL } from './lua.js';
import { MAU_KHOA } from './cau-hinh.js';
import { veTienTrinh, quenTienTrinh } from './tien-trinh.js';
import { avatarLua } from './avatar.js';
import { moHoSo } from './ho-so-em.js';
import { veHocLieu } from './hoc-lieu.js';
import { veExtra, moLuyen, moOnTap } from './extra.js';
import { moLyThuyet, moLuyenHieu } from './luyen-hieu.js';
import { moTuVung } from './tu-vung.js';
import { moBaiDoc } from './doc-mo-rong.js';
import { maXemNhu, batXemNhu, ghiThongTin, dangXemNhu, thoatXemNhu, LOI_CHI_XEM } from './xem-nhu.js';
import { veNhapMa, veThi, thongTinThi } from './thi.js';

/** '#/thi' hoặc '#/thi/ABCD2345' → mã trong địa chỉ ('' nếu không có); null = không phải trang thi đầu vào */
function maThiTuDiaChi() { const p = location.hash.split('/'); return p[1] === 'thi' ? decodeURIComponent(p[2] || '') : null; }

const S = { hs: null, khoa: '', de: [], ep: [], luyen: [], soSai: [], baiNop: [], lua: null, luaTrai: null, han: {} };
const goc = document.getElementById('app');

// Menu 3 mục (thầy chốt 10/12/2026); mục có trang con thì hiện thêm một hàng tab ngay dưới thanh trên.
const TRANG = [
  { href: '#/hom-nay', chu: 'Today', con: [['#/hom-nay', 'Today']] },
  { href: '#/kho-de', chu: 'Materials', con: [['#/kho-de', 'Test bank'], ['#/extra', 'Extra practice'], ['#/hoc-lieu', 'In-class materials']] },
  { href: '#/tien-trinh', chu: 'Learning progress', con: [['#/tien-trinh/hanh-trinh', 'Personal Growth'], ['#/tien-trinh/bai-ve-nha', 'Homework summary'], ['#/lop', 'Class']] },
];

/* ---------- Đăng nhập ---------- */
function veDangNhap(loi) {
  const loiE = h('p', { class: 'loi', role: 'alert', hidden: !loi }, loi || '');
  const ma = h('input', { id: 'ma', name: 'ma', autocomplete: 'username', autocapitalize: 'characters', spellcheck: 'false', required: true });
  const pin = h('input', { id: 'pin', name: 'pin', type: 'password', inputmode: 'numeric', autocomplete: 'current-password', required: true });
  const nut = h('button', { class: 'nut chinh', type: 'submit', style: 'width:100%' }, 'Vào bằng mã');
  const nutGoogle = h('button', { class: 'nut nut-google', type: 'button', onclick: async () => {
    nutGoogle.disabled = true; loiE.hidden = true;
    try { await dangNhapGoogle(); } catch (err) { loiE.textContent = err.message; loiE.hidden = false; nutGoogle.disabled = false; }
  } }, h('span', { class: 'logo-g', 'aria-hidden': 'true' }), 'Đăng nhập bằng Google');
  // Tạm thời (trước ngày chuyển): đăng nhập bằng mã + PIN qua địa chỉ có ?ma để thử bằng học viên mẫu
  const choMa = new URLSearchParams(location.search).has('ma');
  const form = h('form', { class: 'form-dn', onsubmit: async (e) => {
    e.preventDefault(); loiE.hidden = true; nut.disabled = true; nut.textContent = 'Đang vào…';
    try { await dangNhap(ma.value, pin.value); await vao(); }
    catch (err) { loiE.textContent = err.message; loiE.hidden = false; nut.disabled = false; nut.textContent = 'Vào bằng mã'; }
  } },
    h('p', { class: 'nhan-nho' }, 'Phòng làm bài'),
    h('h2', null, 'Đăng nhập'),
    h('p', { style: 'margin:0;color:var(--chu-phu)' }, 'Dùng đúng email em đã đăng ký với thầy.'),
    nutGoogle,
    loiE,
    h('p', { class: 'mo', style: 'margin:4px 0 0' }, 'Không cần mã học sinh hay mật khẩu. Thầy cũng đăng nhập ở đây. Chưa vào được? Nhắn thầy qua Zalo.'),
    h('p', { class: 'mo', style: 'margin:0' }, h('a', { href: '#/thi' }, 'Em đến test đầu vào, có mã dự thi →')),
    h('p', { class: 'mo', style: 'margin:0' }, h('a', { href: 'rieng-tu.html' }, 'Quyền riêng tư')),
    choMa ? h('div', { class: 'dn-thay' },
      h('p', { class: 'phu', style: 'margin:0 0 8px;font-size:13px' }, 'Đăng nhập bằng mã (tạm thời, để thử)'),
      h('div', { class: 'o' }, h('label', { for: 'ma' }, 'Mã học sinh'), ma),
      h('div', { class: 'o' }, h('label', { for: 'pin' }, 'Mật khẩu'), pin), nut) : null);
  goc.replaceChildren(h('div', { class: 'dang-nhap' },
    h('div', { class: 'trai' },
      h('img', { src: 'img/logo-ngang_nen-den.png', alt: 'Lớp thầy Hiếu', style: 'height:56px;width:auto;align-self:flex-start;margin-left:-8px' }),
      h('h1', null, 'Học là', h('br'), h('span', null, 'phải hành.')),
      h('p', { style: 'margin:0;color:#D8CCC2;max-width:380px' }, 'Làm bài về nhà, luyện đề Nghe / Đọc, xem điểm và giữ lửa mỗi tuần.')),
    h('div', { class: 'phai' }, form)));
  (choMa ? ma : nutGoogle).focus();
}

/* ---------- Khung sau khi đăng nhập ---------- */
function thanhTren() {
  let hien = location.hash.split('/').slice(0, 2).join('/') || '#/hom-nay';
  // Learning progress: tab con theo phần thứ 3 của địa chỉ (#/tien-trinh/bai-ve-nha); mặc định Personal Growth
  if (hien === '#/tien-trinh') hien += '/' + (location.hash.split('/')[2] === 'bai-ve-nha' ? 'bai-ve-nha' : 'hanh-trinh');
  const muc = TRANG.find((t) => t.con.some(([href]) => href === hien)) || TRANG[0];
  const chonKhoa = S.hs.khoa.length > 1 ? h('label', { style: 'display:flex;align-items:center;gap:6px;font-size:13px' },
    h('span', { style: 'width:10px;height:10px;border-radius:999px;background:' + MAU_KHOA[S.khoa] }),
    h('select', { 'aria-label': 'Khóa học', style: 'min-height:40px;border:1px solid var(--ke);border-radius:999px;padding:0 12px;background:#fff',
      onchange: (e) => { S.khoa = e.target.value; try { localStorage.setItem('plb:khoa:' + S.hs.maHS, S.khoa); } catch (x) { } veTrang(); } },
      S.hs.khoa.map((k) => h('option', { value: k, selected: k === S.khoa }, k)))) : null;
  return h('header', { class: 'thanh-tren' }, h('div', { class: 'khung' },
    h('a', { href: '#/hom-nay', 'aria-label': 'Trang chủ' }, h('img', { src: 'img/logo-ngang_nen-sang.png', alt: 'Lớp thầy Hiếu' })),
    h('nav', { class: 'menu', 'aria-label': 'Mục chính' }, TRANG.map((t) => h('a', { href: t.href, 'aria-current': t === muc ? 'page' : null }, t.chu))),
    chonKhoa,
    h('button', { class: 'ai', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': 'Hồ sơ của em: ' + S.hs.hoTen + ', ' + S.lua.ten + ', ' + S.lua.cui + ' củi',
      onclick: () => (dangXemNhu() ? bao(LOI_CHI_XEM, 4) : moHoSo(S, veTrang)) },
      avatarLua({ hoTen: S.hs.hoTen, anh: S.hs.anh, cap: S.lua.cap, phanTram: S.lua.phanTram, kichThuoc: 46 }),
      h('span', { class: 'ten' }, h('b', null, S.hs.hoTen), h('span', null, S.lua.ten + ' · ' + S.lua.cui + ' củi')))),
    muc.con.length > 1 ? h('nav', { class: 'menu-con', 'aria-label': muc.chu }, h('div', { class: 'khung' },
      muc.con.map(([href, chu]) => h('a', { href, 'aria-current': href === hien ? 'page' : null }, chu)))) : null);
}

function deTheoMa(ma) {
  return S.de.find((d) => d.ma === ma && d.khoa === S.khoa) || S.de.find((d) => d.ma === ma || d.maCu.includes(ma));
}

function veTrang() {
  dungBai(); dungBaiWS(); dungBaiBT();
  const [, r = 'hom-nay', ma, pv, muc, cheDo] = location.hash.split('/').map(decodeURIComponent);
  if (r === 'extra' && ma === 'on') return moOnTap(S, goc); // ôn Sổ câu sai: toàn màn hình
  if (r === 'extra' && ma === 'tu-vung' && pv && muc) return moTuVung(S, goc, pv, muc, cheDo); // học từ / kiểm tra: toàn màn hình
  if (r === 'extra' && ma === 'reading' && pv) return moBaiDoc(S, goc, pv); // đọc một bài: toàn màn hình
  if (r === 'extra' && ma === 'understanding' && pv && muc && cheDo) return moLuyenHieu(S, goc, pv, muc, Number(cheDo)); // IELTS understanding: luyện một mức
  if (r === 'extra' && ma === 'understanding' && pv && muc) return moLyThuyet(S, goc, pv, muc); // IELTS understanding: đọc Lý thuyết
  if (r === 'extra' && ma && pv && muc) return moLuyen(S, goc, ma, pv, muc); // luyện một mức: toàn màn hình
  if (r === 'ket-qua' && ma) return veKetQua(S, ma, goc); // xem lại: toàn màn hình như lúc làm bài
  if (r === 'lam' && ma) { // Writing / Speaking, bài tập ngắn: vào thẳng màn làm bài toàn màn hình
    const d = deTheoMa(ma);
    if (d && (d.loai === 'Writing' || d.loai === 'Speaking')) return moBaiWS(S, d, goc);
    if (d && d.loai === 'Bài tập' && d.tt && d.tt.veNha) return moBaiBT(S, d, goc); // bài tập về nhà ngắn
  }
  if (r === 'lam' && pv) { // màn làm bài: toàn màn hình, không có thanh menu
    const d = deTheoMa(ma);
    if (d && laNL(d.loai)) return moBaiNL(S, d, pv, goc);
  }
  if (S.hs && S.hs.laTest) return veThi(S, goc); // khách thi đầu vào: danh sách bài test, không có menu học viên
  const noi = h('main', { id: 'noi-dung' });
  goc.replaceChildren(thanhTren(), noi);
  if (r === 'lam') {
    const d = deTheoMa(ma);
    if (!d) { noi.append(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'trong' }, 'Không tìm thấy đề này, hoặc đề đã đóng. ', h('a', { href: '#/kho-de' }, 'Về Kho đề')))); return; }
    if (laNL(d.loai)) return veChonPhamVi(S, d, noi);
  }
  if (r === 'kho-de') return veKhoDe(S, noi);
  if (r === 'tien-trinh') return veTienTrinh(S, noi, ma);
  if (r === 'hoc-lieu') return veHocLieu(S, noi);
  if (r === 'extra') return veExtra(S, noi, ma, pv);
  if (r === 'hom-nay' || r === '') return veTrangChu(S, noi);
  noi.append(h('div', { class: 'khung', style: 'padding-top:48px;padding-bottom:48px' },
    h('p', { class: 'trong' }, 'Phần này thầy đang làm, em quay lại sau nhé. ', h('a', { href: '#/hom-nay' }, 'Về trang Today'))));
}

async function taiDuLieu() {
  if (dangXemNhu()) ghiThongTin(await layHocSinh()); // cần khóa + lớp của em trước để lọc đề
  const [hs, de, baiNop, luaTrai, luyen, soSai, han] = await Promise.all([layHocSinh(), layDe(), layBaiNop(), layLuaTraiLop(), layLuyenMuc(), laySoCauSai(), layHan()]);
  // Extra practice tách riêng: không lẫn vào Test bank, Today, Homework summary
  S.hs = hs; S.de = de.filter((d) => d.nhom !== 'Extra practice'); S.ep = de.filter((d) => d.nhom === 'Extra practice' && d.tt && d.tt.chuDe);
  S.baiNop = baiNop; S.luaTrai = luaTrai; S.luyen = luyen; S.soSai = soSai; S.han = han; quenTienTrinh();
  S.lua = tinhLua(baiNop, luyen);
  let nho = ''; try { nho = localStorage.getItem('plb:khoa:' + hs.maHS) || ''; } catch (e) { }
  S.khoa = hs.khoa.includes(nho) ? nho : hs.khoa[hs.khoa.length - 1];
  if (hs.laTest) S.khoa = (thongTinThi() || {}).khoa || S.khoa || '';
}

/** Thanh nhắc luôn nổi ở góc dưới khi thầy xem như học viên */
const thanhXemNhu = () => h('div', { class: 'thanh-xem-nhu', role: 'status' }, h('span', null, 'Đang xem như ', h('b', null, S.hs.hoTen), ' · chỉ xem'), h('button', { type: 'button', class: 'nut nho', onclick: thoatXemNhu }, 'Thoát'));

let LA_THAY = false;
async function vao() {
  cho(true, 'Đang mở lớp…');
  try {
    const thay = await laThay();
    const ma = thay ? maXemNhu() : null;
    if (ma) {
      batXemNhu(ma);
      try { await taiDuLieu(); } catch (e) { bao(e.message, 6); thoatXemNhu(); return; }
      document.body.append(thanhXemNhu());
      veTrang();
      return;
    }
    if (thay) { LA_THAY = true; cho(false); await moTrangThay(goc, thay); return; }
    await taiDuLieu();
    if (S.hs.laTest) { if (!location.hash.startsWith('#/lam/')) location.hash = '#/thi-lam'; veTrang(); return; }
    if (!location.hash) location.hash = '#/hom-nay';
    veTrang();
  } catch (e) {
    await dangXuat().catch(() => { });
    veDangNhap(e.message);
  } finally { cho(false); }
}

window.addEventListener('hashchange', () => {
  if (LA_THAY) { veThay(); window.scrollTo(0, 0); return; }
  if (S.hs) { veTrang(); window.scrollTo(0, 0); return; }
  const m = maThiTuDiaChi(); // chưa đăng nhập: #/thi là màn nhập mã dự thi, còn lại là màn đăng nhập
  if (m !== null) veNhapMa(goc, vao, m); else veDangNhap();
});
sb.auth.onAuthStateChange((su) => { if (su === 'SIGNED_OUT' && S.hs) { S.hs = null; veDangNhap('Phiên đăng nhập đã hết. Em đăng nhập lại nhé.'); } });

(async () => {
  // quay về từ trang đăng nhập Google mà bị từ chối (Gmail chưa được khai báo)
  const loiGoogle = new URLSearchParams(location.hash.slice(1)).get('error_description') || new URLSearchParams(location.search).get('error_description');
  if (loiGoogle) { history.replaceState(null, '', location.pathname + location.search); veDangNhap(/signup|not allowed|disabled/i.test(loiGoogle) ? 'Email Google này chưa được thầy đăng ký. Em nhắn thầy qua Zalo để thầy thêm email nhé.' : /banned/i.test(loiGoogle) ? 'Tài khoản này đang tạm khóa. Em nhắn thầy nhé.' : 'Đăng nhập Google chưa được: ' + loiGoogle); return; }
  try {
    if (await phienHienTai()) { await vao(); return; }
    const m = maThiTuDiaChi();
    if (m !== null) veNhapMa(goc, vao, m); else veDangNhap();
  } catch (e) { veDangNhap(); bao(e.message); }
})();
