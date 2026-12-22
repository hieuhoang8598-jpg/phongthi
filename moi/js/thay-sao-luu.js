// Trang thầy · Sao lưu (#/thay/sao-luu): các bản đang có, sao lưu ngay, tải về máy. Máy chủ tệp làm việc này (cloudflare/src/sao-luu.js).
import { h, bao, luc } from './giao-dien.js';
import { goiSaoLuu } from './sb.js';

const QUA_LAU = 5 * 864e5; // tự chạy thứ Tư + Chủ nhật, quá 5 ngày chưa có bản mới là có trục trặc
const co = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
/** Có cần nhắc thầy không: lần gần nhất hỏng, chưa có bản nào, hoặc bản mới nhất đã quá 5 ngày */
export const canNhac = (d, bayGio = Date.now()) => !!d.loi || !d.ds.length || bayGio - new Date(d.ds[0].luc) > QUA_LAU;

export async function veSaoLuu(noi, khiXong) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang xem các bản sao lưu…'));
  let d; try { d = await goiSaoLuu('ds'); } catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  khiXong(d);
  const nut = h('button', { class: 'nut chinh', type: 'button', onclick: async () => {
    nut.disabled = true; nut.textContent = 'Đang sao lưu, thầy đợi chút…';
    try { const r = await goiSaoLuu('chay'); bao('Đã sao lưu ' + r.dong.toLocaleString('vi-VN') + ' dòng dữ liệu.', 5); } catch (e) { bao(e.message, 10); }
    veSaoLuu(noi, khiXong);
  } }, 'Sao lưu ngay');
  const tai = async (x) => { try { location.href = (await goiSaoLuu('tai', x.khoa)).url; } catch (e) { bao(e.message, 6); } };
  const moi = d.ds[0];
  noi.replaceChildren(
    h('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px' }, h('h1', { class: 'tieu-de-trang', style: 'flex:1;margin:0' }, 'Sao lưu'), nut),
    d.loi ? h('p', { class: 'loi' }, 'Lần sao lưu gần nhất (' + luc(new Date(d.loi.luc)) + ') bị lỗi: ' + d.loi.loi + '. Thầy bấm "Sao lưu ngay", vẫn lỗi thì chụp màn hình gửi Claude.')
      : moi && canNhac(d) ? h('p', { class: 'loi' }, 'Bản mới nhất đã hơn 5 ngày, có thể lịch tự động đang trục trặc. Thầy bấm "Sao lưu ngay" nhé.')
        : moi ? h('p', { style: 'margin:0 0 14px' }, h('span', { class: 'chip xong' }, '✓ Đang chạy tốt'), ' Bản mới nhất: ' + luc(new Date(moi.luc)) + '.') : null,
    d.ds.length ? h('div', { class: 'bang-khung' }, h('table', { class: 'bang' },
      h('thead', null, h('tr', null, ['Ngày giờ', 'Cách chạy', 'Số dòng', 'Dung lượng', ''].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', null, d.ds.map((x) => h('tr', null,
        h('td', null, h('b', null, new Date(x.luc).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }))),
        h('td', null, x.kieu === 'tu-dong' ? 'Tự động' : 'Thầy bấm'),
        h('td', null, x.dong.toLocaleString('vi-VN')), h('td', null, co(x.size)),
        h('td', { style: 'text-align:right' }, h('button', { class: 'nut nho', type: 'button', onclick: () => tai(x) }, 'Tải về')))))))
      : h('p', { class: 'trong' }, 'Chưa có bản nào. Thầy bấm "Sao lưu ngay" để tạo bản đầu tiên.'),
    h('p', { class: 'phu', style: 'font-size:14px' }, 'Tự chạy 2 giờ sáng thứ Tư và Chủ nhật. Giữ 12 bản gần nhất và bản đầu mỗi tháng trong 12 tháng. Bản sao lưu gồm học viên, điểm, bài làm, phần chữa, đề, lịch học; không gồm file audio, ảnh, ghi âm và học liệu.'),
    h('p', { class: 'phu', style: 'font-size:14px' }, 'File tải về có tên và bài làm của học viên: thầy cất ở chỗ riêng, đừng gửi lên chat hay GitHub. Khi cần khôi phục, thầy nhắn Claude.'));
}
