// Hàm dựng giao diện an toàn: chữ luôn được gán dạng textContent, không chèn HTML từ dữ liệu.
export function h(tag, thuocTinh, ...con) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(thuocTinh || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  gan(e, con);
  return e;
}
function gan(e, con) {
  con.flat(Infinity).forEach((c) => {
    if (c == null || c === false) return;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  });
}

/** SVG tĩnh do web tự viết (không chứa dữ liệu người dùng) */
export function svg(chuoi) {
  const t = document.createElement('template');
  t.innerHTML = chuoi.trim();
  return t.content.firstElementChild;
}

export function bao(thongDiep, giay = 4) {
  const cu = document.querySelector('.bao'); if (cu) cu.remove();
  const e = h('div', { class: 'bao', role: 'status' }, thongDiep);
  document.body.append(e);
  setTimeout(() => e.remove(), giay * 1000);
}

export function cho(bat, chu = 'Đang tải…') {
  let e = document.querySelector('.cho');
  if (!bat) { if (e) e.remove(); return; }
  if (!e) { e = h('div', { class: 'cho', role: 'status', 'aria-live': 'polite' }); document.body.append(e); }
  e.textContent = chu;
}

export const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const hai = (n) => String(n).padStart(2, '0');
export const ngayNgan = (d) => hai(d.getDate()) + '/' + hai(d.getMonth() + 1);
export function luc(d) {
  const ms = Date.now() - d.getTime();
  if (ms < 60e3) return 'vừa xong';
  if (ms < 3600e3) return Math.floor(ms / 60e3) + ' phút trước';
  if (ms < 864e5 && new Date().getDate() === d.getDate()) return 'hôm nay ' + hai(d.getHours()) + ':' + hai(d.getMinutes());
  if (ms < 2 * 864e5) return 'hôm qua';
  return ngayNgan(d);
}
export const so = (n) => Number(n).toLocaleString('vi-VN');
export const tenGoi = (hoTen) => { const t = String(hoTen || '').trim().split(/\s+/); return t.length >= 3 ? t.slice(-2).join(' ') : t.at(-1) || ''; };
export const chuTat = (hoTen) => { const t = String(hoTen || '').trim().split(/\s+/); return (t.length > 1 ? t.at(-2)[0] + t.at(-1)[0] : (t[0] || '?').slice(0, 2)).toUpperCase(); };

/** Chữ cái kỹ năng cho ô màu */
export const chuKyNang = (loai, kyNang) => {
  const l = loai === 'Kỹ năng' ? (kyNang || 'Reading') : loai;
  return { Listening: 'L', Reading: 'R', Writing: 'W', Speaking: 'S' }[l] || 'B';
};
