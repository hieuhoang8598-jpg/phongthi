// Thi đầu vào: khách chưa phải học viên làm bài test trên web.
// Khách vào bằng mã dự thi thầy gửi. Mọi khách dùng chung một tài khoản test, nên:
//  - bảo mật theo dòng đã chặn tài khoản này đọc bảng bài nộp (khách không xem được bài của khách khác);
//  - vì vậy ở đây không hỏi máy chủ "đã nộp bài nào chưa", mà nhớ trên máy của khách.
// Tên + số điện thoại khách nhập một lần, gắn vào từng bài nộp để thầy biết bài của ai.
import { h, chuKyNang } from './giao-dien.js';
import { vaoBangMaThi, ganTenKhach } from './sb.js';

const KHOA_NHO = 'plb:thi';      // { ma, boTest, khoa, ten, sdt }
const KHOA_XONG = 'plb:thi-xong'; // [mã đề đã nộp]

export function thongTinThi() {
  try { const x = JSON.parse(localStorage.getItem(KHOA_NHO) || 'null'); return x && typeof x === 'object' ? x : null; } catch (e) { return null; }
}
function luuThongTin(x) { try { localStorage.setItem(KHOA_NHO, JSON.stringify(x)); } catch (e) { } }
const dsXong = () => { try { return JSON.parse(localStorage.getItem(KHOA_XONG) || '[]') || []; } catch (e) { return []; } };
/** Gọi sau khi khách nộp xong một bài: nhớ là đã làm + gắn tên khách vào bài */
export async function xongBaiThi(maDe, maBai) {
  try { localStorage.setItem(KHOA_XONG, JSON.stringify([...new Set([...dsXong(), String(maDe).toUpperCase()])])); } catch (e) { }
  const t = thongTinThi();
  if (!t || !t.ten || !maBai) return;
  try { await ganTenKhach(maBai, t.ma, t.ten, t.sdt); } catch (e) { console.warn('gan_ten', e); }
}

/* ---------- Màn nhập mã dự thi (trước khi đăng nhập) ---------- */
export function veNhapMa(goc, xong, maSan) {
  const loiE = h('p', { class: 'loi', role: 'alert', hidden: true });
  const o = h('input', { id: 'ma-thi', name: 'ma-thi', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false',
    maxlength: '12', required: true, value: maSan || '', style: 'text-transform:uppercase;letter-spacing:3px;font-weight:700' });
  const nut = h('button', { class: 'nut chinh', type: 'submit', style: 'width:100%' }, 'Vào làm bài');
  const form = h('form', { class: 'form-dn', onsubmit: async (e) => {
    e.preventDefault(); loiE.hidden = true; nut.disabled = true; nut.textContent = 'Đang mở…';
    try {
      const d = await vaoBangMaThi(o.value);
      const cu = thongTinThi() || {};
      const maGon = String(o.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      luuThongTin({ ma: maGon, boTest: d.boTest, khoa: d.khoa, ten: cu.ma === maGon ? cu.ten || '' : d.tenKhach || '', sdt: cu.ma === maGon ? cu.sdt || '' : '' });
      await xong();
    } catch (err) { loiE.textContent = err.message; loiE.hidden = false; nut.disabled = false; nut.textContent = 'Vào làm bài'; }
  } },
    h('p', { class: 'nhan-nho' }, 'Lớp thầy Hiếu'),
    h('h2', null, 'Bài test đầu vào'),
    h('p', { style: 'margin:0;color:var(--chu-phu)' }, 'Em nhập mã dự thi thầy gửi nhé.'),
    h('div', { class: 'o' }, h('label', { for: 'ma-thi' }, 'Mã dự thi'), o),
    nut, loiE,
    h('p', { class: 'mo', style: 'margin:4px 0 0' }, 'Mã gồm 8 chữ và số. Chưa có mã hoặc mã báo hết hạn thì em nhắn thầy qua Zalo nhé.'),
    h('p', { class: 'mo', style: 'margin:0' }, h('a', { href: '#/' }, '← Em là học viên, vào bằng Google')));
  goc.replaceChildren(h('div', { class: 'dang-nhap' },
    h('div', { class: 'trai' },
      h('img', { src: 'img/logo-ngang_nen-den.png', alt: 'Lớp thầy Hiếu', style: 'height:56px;width:auto;align-self:flex-start;margin-left:-8px' }),
      h('h1', null, 'Xem em', h('br'), h('span', null, 'đang ở đâu.')),
      h('p', { style: 'margin:0;color:#D8CCC2;max-width:380px' }, 'Bài test 4 kỹ năng. Làm xong phần nào nghỉ cũng được, quay lại máy này là làm tiếp.')),
    h('div', { class: 'phai' }, form)));
  o.focus();
}

/* ---------- Màn khách nhập tên ---------- */
function veNhapTen(goc, t, xong) {
  const ten = h('input', { id: 'kh-ten', name: 'kh-ten', autocomplete: 'name', required: true, value: t.ten || '' });
  const sdt = h('input', { id: 'kh-sdt', name: 'kh-sdt', type: 'tel', inputmode: 'tel', autocomplete: 'tel', value: t.sdt || '' });
  const loiE = h('p', { class: 'loi', role: 'alert', hidden: true });
  const form = h('form', { class: 'the-phu', style: 'max-width:520px;margin:0 auto;display:flex;flex-direction:column;gap:12px', onsubmit: (e) => {
    e.preventDefault();
    const v = ten.value.replace(/\s+/g, ' ').trim();
    if (!v) { loiE.textContent = 'Em nhập họ tên nhé.'; loiE.hidden = false; return; }
    luuThongTin({ ...t, ten: v, sdt: sdt.value.trim() });
    xong();
  } },
    h('h1', { style: 'margin:0;font-size:26px' }, 'Em tên gì?'),
    h('p', { class: 'phu', style: 'margin:0' }, 'Thầy cần tên của em để chấm bài và báo kết quả. Em điền đúng tên thật nhé.'),
    h('div', { class: 'o' }, h('label', { for: 'kh-ten' }, 'Họ và tên'), ten),
    h('div', { class: 'o' }, h('label', { for: 'kh-sdt' }, 'Số điện thoại (không bắt buộc)'), sdt),
    loiE,
    h('button', { class: 'nut chinh', type: 'submit', style: 'min-height:48px' }, 'Bắt đầu làm bài'));
  goc.replaceChildren(h('main', { id: 'noi-dung' }, h('div', { class: 'khung', style: 'padding:48px 16px' }, form)));
  ten.focus();
}

/* ---------- Màn chính của khách: danh sách bài test ---------- */
const THU_TU = { Listening: 1, Reading: 2, Writing: 3, Speaking: 4 };
const MO_TA = {
  Listening: 'Nghe và điền đáp án. Web chấm ngay, ra band luôn.',
  Reading: 'Đọc và trả lời. Web chấm ngay, ra band luôn.',
  Writing: 'Viết bài. Thầy chấm tay rồi báo lại em.',
  Speaking: 'Trả lời bằng cách ghi âm. Thầy nghe rồi báo lại em.',
};

export function veThi(S, goc) {
  const t = thongTinThi();
  if (!t) { goc.replaceChildren(h('main', { id: 'noi-dung' }, h('div', { class: 'khung', style: 'padding:48px 16px' },
    h('p', { class: 'trong' }, 'Phiên làm bài đã hết. Em mở lại bằng mã dự thi thầy gửi nhé.'),
    h('p', null, h('a', { class: 'nut', href: '#/thi' }, 'Nhập mã dự thi'))))); return; }
  if (!t.ten) return veNhapTen(goc, t, () => veThi(S, goc));

  const xong = dsXong();
  const de = S.de.filter((d) => !t.boTest || d.boTest === t.boTest)
    .filter((d, i, a) => a.findIndex((x) => x.ma === d.ma) === i) // thầy tải một đề cho nhiều khóa = nhiều bản cùng mã: chỉ hiện một thẻ
    .sort((a, b) => (THU_TU[a.loai] || 9) - (THU_TU[b.loai] || 9) || a.ma.localeCompare(b.ma));
  const daXong = de.filter((d) => xong.includes(d.ma.toUpperCase())).length;

  const the = (d) => {
    const roi = xong.includes(d.ma.toUpperCase());
    const diaChi = d.loai === 'Listening' || d.loai === 'Reading' ? '#/lam/' + encodeURIComponent(d.ma) + '/FULL' : '#/lam/' + encodeURIComponent(d.ma);
    return h('a', { class: 'the-de', href: diaChi },
      h('span', { class: 'ky-nang ' + chuKyNang(d.loai), 'aria-hidden': 'true' }, chuKyNang(d.loai)),
      h('span', { class: 'giua' },
        h('span', { class: 'dong-dau' }, h('span', { class: 'ma' }, d.loai), roi ? h('span', { class: 'chip xong' }, 'Đã nộp') : null),
        h('span', { class: 'ten' }, d.ten),
        h('span', { class: 'mo' }, MO_TA[d.loai] || '')),
      h('span', { class: 'nut' + (roi ? '' : ' chinh'), 'aria-hidden': 'true' }, roi ? 'Làm lại' : 'Bắt đầu'));
  };

  goc.replaceChildren(
    h('header', { class: 'thanh-tren' }, h('div', { class: 'khung' },
      h('img', { src: 'img/logo-ngang_nen-sang.png', alt: 'Lớp thầy Hiếu' }),
      h('span', { style: 'flex:1' }),
      h('span', { class: 'phu', style: 'font-size:14px' }, t.ten))),
    h('main', { id: 'noi-dung' }, h('div', { class: 'khung', style: 'padding:32px 16px 64px;max-width:760px' },
      h('p', { class: 'nhan-nho' }, 'Bài test đầu vào'),
      h('h1', { style: 'margin:4px 0 0' }, 'Chào ' + t.ten + ', em làm lần lượt 4 phần nhé'),
      h('p', { class: 'phu', style: 'margin:8px 0 0' }, de.length
        ? 'Đã xong ' + daXong + '/' + de.length + ' phần. Nghe và Đọc có điểm ngay sau khi nộp; Viết và Nói thầy chấm rồi báo lại em.'
        : 'Thầy chưa mở bài test cho mã này. Em nhắn thầy nhé.'),
      h('p', { class: 'phu', style: 'margin:8px 0 0;font-size:13px' }, 'Làm hết một phần rồi nghỉ cũng được, nhưng em nhớ quay lại đúng máy và đúng trình duyệt này để làm tiếp.'),
      h('div', { class: 'nhom-the', style: 'margin-top:20px' }, de.map(the)),
      daXong && daXong === de.length ? h('p', { class: 'the-phu', style: 'margin-top:20px' },
        h('b', null, 'Em làm xong hết rồi, cảm ơn em! '), 'Thầy sẽ chấm phần Viết và Nói rồi báo kết quả cho em sớm nhất.') : null)));
}
