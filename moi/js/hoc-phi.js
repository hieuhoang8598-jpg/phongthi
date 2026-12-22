// Tính học phí (không vẽ giao diện): số buổi đã học, đã đóng, còn nợ, đợt tới hạn, tình trạng.
// Buổi đã học lấy từ điểm danh. Quy định lớp: vắng có phép KHÔNG trừ buổi; có mặt, muộn, vắng không phép đều trừ.
const TRU_BUOI = ['Có mặt', 'Muộn', 'Không phép'];
export const SAP_HET = 2; // còn từ 2 buổi trở xuống là nhắc
const ngayCach = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);

/** Mỗi dòng điểm danh thuộc đăng ký nào: đúng lớp trước, rồi đăng ký bắt đầu gần nhất; không khớp lớp thì lấy đăng ký gần nhất của em */
export function chiaDiemDanh(dk, dd) {
  const dem = Object.fromEntries(dk.map((d) => [d.ma, 0]));
  dd.forEach((x) => {
    if (!TRU_BUOI.includes(x.trang_thai)) return;
    const co = dk.filter((d) => d.ma_hs === x.ma_hs && d.trang_thai !== 'Đã hủy' && d.bat_dau <= x.ngay_goc).sort((a, b) => (a.bat_dau < b.bat_dau ? 1 : a.bat_dau > b.bat_dau ? -1 : a.ma < b.ma ? 1 : -1));
    const chon = co.find((d) => d.lop === x.lop) || co[0];
    if (chon) dem[chon.ma]++;
  });
  return dem;
}

/** Tiền đã đóng trừ dần vào các đợt theo thứ tự → từng đợt còn thiếu bao nhiêu */
export function xepDot(dot, daDong) {
  let con = daDong;
  return dot.slice().sort((a, b) => a.so - b.so).map((x) => { const tru = Math.min(con, x.so_tien); con -= tru; return { ...x, thieu: x.so_tien - tru }; });
}

/** d: dòng dang_ky; dot, thu: của riêng đăng ký này; daHoc: số buổi từ điểm danh; nay: 'YYYY-MM-DD' */
export function tinhDangKy(d, dot, thu, daHoc, nay) {
  const daDong = thu.filter((t) => !t.huy).reduce((s, t) => s + t.so_tien, 0), hoc = daHoc + d.buoi_truoc;
  const cac = xepDot(dot, daDong), toi = cac.find((x) => x.thieu > 0) || null, conNo = d.phai_dong - daDong;
  const quaHan = cac.filter((x) => x.thieu > 0 && x.han < nay).reduce((s, x) => s + x.thieu, 0);
  const conBuoi = d.so_buoi - hoc, ngay = toi ? ngayCach(nay, toi.han) : null;
  // tình trạng tiền: [mã, chữ, kiểu nhãn]
  const tt = d.trang_thai === 'Đã hủy' ? ['huy', 'Đã hủy', 'ep-sap']
    : conNo <= 0 ? ['du', 'Đã đóng đủ', 'xong']
      : quaHan > 0 ? ['qua', 'Quá hạn ' + -ngay + ' ngày', 'sai']
        : daDong === 0 ? ['dau', 'Chờ đóng đợt đầu', 'do']
          : ngay === 0 ? ['toi', 'Hạn hôm nay', 'do'] : ['con', ngay == null ? 'Còn nợ' : 'Còn ' + ngay + ' ngày', 'ep-chua'];
  return { ...d, daDong, conNo, quaHan, hoc, conBuoi, cac, toi, tt, sapHet: d.trang_thai === 'Đang học' && conBuoi <= SAP_HET,
    // tiền đã thu của các buổi chưa dạy
    chuaDay: d.trang_thai === 'Đã hủy' ? 0 : Math.max(0, Math.round(daDong - Math.max(0, Math.min(hoc, d.so_buoi)) * d.phai_dong / d.so_buoi)) };
}

/** Gộp dữ liệu máy chủ → danh sách đăng ký đã tính */
export function tinhTatCa({ dk, dot, thu, dd }, nay) {
  const hoc = chiaDiemDanh(dk, dd);
  return dk.map((d) => tinhDangKy(d, dot.filter((x) => x.dang_ky === d.ma), thu.filter((x) => x.dang_ky === d.ma), hoc[d.ma], nay));
}

export const dong = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';
export const trieu = (n) => (n / 1e6).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
/** "4.500.000", "4500000đ" → 4500000; trống → null; sai → NaN */
export const docTien = (v) => { const s = String(v ?? '').replace(/[đ\s.,]/gi, ''); if (!s) return null; return /^\d+$/.test(s) ? Number(s) : NaN; };

/* ---------- Đọc số tiền bằng chữ ---------- */
const CHU = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
function docBa(n, day) { // 0–999; day: phải đọc đủ hàng trăm
  const t = Math.floor(n / 100), c = Math.floor(n / 10) % 10, d = n % 10, ra = [];
  if (t || day) ra.push(CHU[t] + ' trăm');
  if (c > 1) ra.push(CHU[c] + ' mươi'); else if (c === 1) ra.push('mười'); else if (d && (t || day)) ra.push('linh');
  if (d) ra.push(c > 1 && d === 1 ? 'mốt' : c > 1 && d === 4 ? 'tư' : c && d === 5 ? 'lăm' : CHU[d]);
  return ra.join(' ');
}
export function bangChu(n) {
  if (!n) return 'Không đồng';
  const nhom = []; for (let x = n; x > 0; x = Math.floor(x / 1000)) nhom.push(x % 1000);
  const dv = ['', ' nghìn', ' triệu', ' tỷ'];
  const s = nhom.map((x, i) => (x ? docBa(x, i < nhom.length - 1) + dv[i] : '')).reverse().filter(Boolean).join(' ');
  return s[0].toUpperCase() + s.slice(1) + ' đồng';
}

/* ---------- Mã QR chuyển khoản (chuẩn VietQR / EMVCo), tạo ngay trên máy, không gửi dữ liệu đi đâu ---------- */
export const NGAN_HANG = { '970436': 'Vietcombank', '970418': 'BIDV', '970415': 'VietinBank', '970405': 'Agribank', '970407': 'Techcombank', '970422': 'MB Bank', '970416': 'ACB', '970432': 'VPBank', '970423': 'TPBank', '970403': 'Sacombank', '970441': 'VIB', '970443': 'SHB', '970437': 'HDBank', '970426': 'MSB', '970448': 'OCB' };
export const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
/** "họ tên học viên + mã đăng ký", không dấu. Chuẩn QR cho tối đa 25 ký tự: dài quá thì viết tắt họ đệm, luôn giữ đủ mã. */
export function noiDungCK(hoTen, ma, toiDa = 25) {
  const t = boDau(hoTen).replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean), m = boDau(ma);
  for (let i = 0; i < t.length - 1 && (t.join(' ') + ' ' + m).length > toiDa; i++) t[i] = t[i][0];
  return (t.join(' ').slice(0, toiDa - m.length - 1).trim() + ' ' + m).trim();
}
export function crc16(s) { let c = 0xffff; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); }
export function chuoiVietQR({ bin, stk, soTien, noiDung }) {
  const o = (id, v) => id + String(v.length).padStart(2, '0') + v;
  const s = o('00', '01') + o('01', '12') + o('38', o('00', 'A000000727') + o('01', o('00', bin) + o('01', stk)) + o('02', 'QRIBFTTA')) + o('53', '704') + o('54', String(soTien)) + o('58', 'VN') + o('62', o('08', noiDung)) + '6304';
  return s + crc16(s);
}
