// Mail xác nhận sau khi chốt: thầy xem trước, sửa lời nhắn rồi bấm Gửi. Thư đi từ Gmail của thầy qua Apps Script.
import { h, bao } from './giao-dien.js';
import { layHoSoMail, guiMail, layHocPhi, layCaiDat } from './sb.js';
import { nhomModule, locBuoi } from './lo-trinh.js';

const ng = (d) => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '');
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const diaChiWeb = () => location.href.split('#')[0];
/** Địa chỉ tuyệt đối của ảnh trong thư (thư mở ở Gmail nên phải là link đầy đủ) */
const anhLogo = () => new URL('img/logo-ngang_nen-sang.png', document.baseURI).href;

/** Thân thư HTML. dk: dòng đăng ký (có thể null); dsB: lộ trình đã lọc */
export function thanThu({ hs, dk, dsB, loiNhan, lienHe }) {
  const d = [];
  if (dk) {
    if (dk.khoa) d.push(['Khóa học', dk.khoa]);
    if (dk.lop) d.push(['Lớp', dk.lop]);
    if (dk.so_buoi) d.push(['Số buổi', dk.so_buoi + ' buổi']);
    if (dk.bat_dau) d.push(['Ngày bắt đầu', ng(dk.bat_dau)]);
  }
  const bang = d.length ? '<table style="border-collapse:collapse;margin:14px 0">' + d.map(([k, v]) =>
    `<tr><td style="padding:4px 18px 4px 0;color:#4A4038">${esc(k)}</td><td style="padding:4px 0;font-weight:700">${esc(v)}</td></tr>`).join('') + '</table>' : '';
  const lt = dsB.length ? '<h3 style="font-size:16px;margin:22px 0 8px;color:#8A3A00">Lộ trình học</h3>' + nhomModule(dsB).map((nh) => {
    const m = nh.mod, tu = nh.tu + 1, den = nh.tu + nh.ds.length;
    return `<div style="border-left:3px solid #FF7A1A;padding:2px 0 2px 12px;margin:0 0 14px">${m
      ? `<div style="font-weight:700">${esc(m.ten)} <span style="color:#4A4038;font-weight:400">· Buổi ${tu === den ? tu : tu + ' – ' + den}</span></div>`
      + (m.muc_tieu ? `<div style="color:#4A4038;font-size:13px;margin-top:2px">Mục tiêu: ${esc(m.muc_tieu)}</div>` : '') : ''}
      <ol style="margin:6px 0 0;padding-left:20px">${nh.ds.map(({ x }) =>
        `<li style="margin:3px 0"><b>${esc(x.ten || (x.kt ? 'Kiểm tra' : 'Ôn tập'))}</b>${x.mo ? `<div style="color:#4A4038;font-size:13px">${esc(x.mo)}</div>` : ''}</li>`).join('')}</ol></div>`;
  }).join('') : '';
  const dn = hs && hs.email ? `<h3 style="font-size:16px;margin:22px 0 8px;color:#8A3A00">Đăng nhập phòng làm bài</h3>
    <p style="margin:0 0 6px">Em vào <a href="${esc(diaChiWeb())}">${esc(diaChiWeb())}</a> rồi bấm đăng nhập bằng chính Gmail <b>${esc(hs.email)}</b> này.</p>
    <p style="margin:0;color:#4A4038;font-size:13px">Ở đó em xem bài thầy giao, làm bài, nộp Writing / Speaking và theo dõi tiến độ của mình.</p>` : '';
  const logo = esc(anhLogo());
  return `<div style="background:#FFF6EE;padding:24px 16px">
  <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#141414;max-width:640px;margin:0 auto;background:#ffffff;border-radius:14px;padding:26px 28px">
    <img src="${logo}" alt="Lớp thầy Hiếu" width="190" style="width:190px;height:auto;display:block;margin:0 0 18px">
    <p style="margin:0 0 10px">Thầy chào em${hs && hs.ho_ten ? ' ' + esc(hs.ho_ten) : ''} và gia đình,</p>
    <p style="margin:0 0 4px">Thầy xác nhận em đã đăng ký học tại Lớp thầy Hiếu. Thông tin khóa học của em:</p>
    ${bang}${loiNhan ? `<p style="margin:0 0 14px;white-space:pre-line">${esc(loiNhan)}</p>` : ''}${lt}${dn}
    <div style="margin:26px 0 0;border-top:1px solid #E3D7CB;padding-top:14px;color:#4A4038;font-size:13px;line-height:1.5">
      <div style="font-weight:700;color:#141414">Lớp thầy Hiếu</div>
      <div style="letter-spacing:.08em;font-size:11px;text-transform:uppercase">Tiếng Anh · IELTS</div>
      ${lienHe ? `<div style="margin-top:4px">${esc(lienHe)}</div>` : ''}
      <div style="margin-top:8px;color:#8A3A00">Thư này thầy gửi từ phòng làm bài của lớp. Có gì chưa rõ em nhắn lại cho thầy nhé.</div>
    </div>
  </div></div>`;
}

export async function veMail(noi, l, taiLai) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang soạn thư…'));
  let hs = null, dk = null, cd = {};
  try {
    [hs, cd] = await Promise.all([l.ma_hs ? layHoSoMail(l.ma_hs) : null, layCaiDat().catch(() => ({}))]);
    if (l.dang_ky) { const hp = await layHocPhi().catch(() => null); dk = hp && hp.dk.find((x) => x.ma === l.dang_ky); }
  } catch (e) { noi.replaceChildren(h('a', { href: '#/thay/leads/' + l.id }, '← Leads'), h('p', { class: 'loi' }, e.message)); return; }
  const dau = ((l.lo_trinh || {}).chang || [])[0], dsB = locBuoi(dau && dau.buoi_ds);
  const den = h('input', { type: 'email', spellcheck: 'false', value: (hs && hs.email) || '' });
  const cc = h('input', { type: 'email', spellcheck: 'false', value: (hs && hs.email_ph) || '', placeholder: 'để trống nếu không gửi phụ huynh' });
  const td = h('input', { maxlength: '150', value: 'Xác nhận đăng ký khóa học · ' + ((hs && hs.ho_ten) || l.ho_ten) });
  const ln = h('textarea', { rows: '3', maxlength: '1000', placeholder: 'vd: Buổi đầu em mang theo tai nghe và vở ghi nhé.' });
  const xem = h('div', { class: 'mail-xem' });
  const than = () => thanThu({ hs: hs || { ho_ten: l.ho_ten }, dk, dsB, loiNhan: ln.value.trim(), lienHe: cd.lien_he });
  const veXem = () => { xem.innerHTML = than(); };
  ln.addEventListener('input', veXem); veXem();
  const o = (id, nhan, el, goi) => h('div', { class: 'o' }, h('label', { for: id }, nhan), (el.id = id, el), goi ? h('small', { class: 'phu' }, goi) : null);
  const loiE = h('p', { class: 'loi', hidden: true });
  const nut = h('button', { class: 'nut chinh', type: 'button', style: 'min-height:48px' }, 'Gửi mail xác nhận');
  nut.onclick = async () => {
    loiE.hidden = true; nut.disabled = true; const cu = nut.textContent; nut.textContent = 'Đang gửi…';
    try {
      const r = await guiMail(den.value.trim(), cc.value.trim(), td.value.trim(), than());
      bao('Đã gửi thư cho ' + den.value.trim() + (cc.value.trim() ? ' và ' + cc.value.trim() : '') + '.' + (r.conLai != null ? ' Hôm nay còn gửi được ' + r.conLai + ' thư.' : ''), 7);
      nut.textContent = 'Đã gửi'; return;
    } catch (e) { loiE.textContent = e.message; loiE.hidden = false; nut.disabled = false; nut.textContent = cu; }
  };
  noi.replaceChildren(h('a', { href: '#/thay/leads/' + l.id }, '← Leads'),
    h('h1', { class: 'tieu-de-trang', style: 'margin:6px 0 4px' }, 'Mail xác nhận: ' + ((hs && hs.ho_ten) || l.ho_ten)),
    h('p', { class: 'phu', style: 'margin:0 0 18px' }, 'Thư đi từ Gmail của thầy. Thầy đọc lại bản xem trước rồi mới bấm gửi.'),
    h('div', { class: 'hp-canh' },
      h('section', null, h('h2', null, 'Người nhận'),
        h('div', { class: 'hp-luoi' }, o('ml-den', 'Gửi tới', den, 'Gmail của học viên.'), o('ml-cc', 'CC phụ huynh', cc)),
        o('ml-td', 'Tiêu đề', td), o('ml-ln', 'Lời nhắn thêm của thầy', ln, 'Hiện ngay dưới bảng thông tin khóa học.'),
        !dsB.length ? h('p', { class: 'phu' }, 'Khách này chưa có lộ trình từng buổi nên thư không kèm phần Lộ trình học.') : null,
        !dk ? h('p', { class: 'phu' }, 'Chưa đọc được đăng ký nên thư không có bảng khóa / lớp / số buổi.') : null),
      h('section', null, h('h2', null, 'Xem trước'), xem),
      loiE, h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, nut,
        h('a', { class: 'nut', href: '#/thay/hoc-phi/' + (l.dang_ky || ''), style: 'min-height:48px;display:inline-flex;align-items:center' }, 'Bỏ qua, sang học phí'))));
}
