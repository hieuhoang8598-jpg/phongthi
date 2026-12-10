// Hạn bài về nhà: đúng hạn / muộn / còn bao lâu. Hạn do máy chủ tính (hàm han_bai), ở đây chỉ so giờ và viết thành chữ.
import { THU } from './giao-dien.js';

const VN = 7 * 3600e3, hai = (n) => String(n).padStart(2, '0');
const vn = (d) => new Date(d.getTime() + VN); // đọc bằng getUTC… để luôn ra giờ Việt Nam
export const ngayHan = (d) => { const x = vn(d); return hai(x.getUTCDate()) + '/' + hai(x.getUTCMonth() + 1); };
/** "19:00 Thứ Ba 15/12" */
export const gioHan = (d) => { const x = vn(d); return hai(x.getUTCHours()) + ':' + hai(x.getUTCMinutes()) + ' ' + THU[x.getUTCDay()] + ' ' + ngayHan(d); };
/** "2 ngày 3 giờ", "5 giờ", "40 phút" */
export function khoang(ms) {
  const p = Math.max(1, Math.floor(Math.abs(ms) / 60e3)), n = Math.floor(p / 1440), g = Math.floor((p % 1440) / 60);
  return n >= 3 ? n + ' ngày' : n ? n + ' ngày' + (g ? ' ' + g + ' giờ' : '') : g ? g + ' giờ' : p + ' phút';
}

/**
 * Trạng thái hạn của một bài. h: { han, moLuc } (Date | null); nop: lần nộp đầu tiên { nopLuc, han } hoặc null.
 * Đã nộp thì so với hạn lúc nộp hoặc hạn hiện tại, lấy hạn muộn hơn: đổi lịch không làm bài đúng hạn thành muộn, gia hạn thì bài được tính lại.
 * → null (bài không có hạn) | { k: 'dung' | 'muon' | 'qua' | 'con' | 'sap', chip: lớp màu, chu }
 */
export function xetHan(h, nop, bayGio = new Date()) {
  const han = (h && h.han) || null;
  if (nop) {
    const moc = Math.max(han ? han.getTime() : 0, nop.han ? nop.han.getTime() : 0);
    if (!moc) return null;
    return nop.nopLuc.getTime() <= moc ? { k: 'dung', chip: 'xong', chu: 'Đúng hạn' } : { k: 'muon', chip: 'muon', chu: 'Muộn ' + khoang(nop.nopLuc - moc) };
  }
  if (h && h.moLuc && h.moLuc > bayGio) return { k: 'sap', chip: 'ep-chua', chu: 'Sau buổi học ' + ngayHan(h.moLuc) };
  if (!han) return null;
  if (han < bayGio) return { k: 'qua', chip: 'sai', chu: 'Quá hạn ' + khoang(bayGio - han) };
  return { k: 'con', chip: 'do', chu: 'Còn ' + khoang(han - bayGio) };
}
/** Lần nộp đầu tiên trong các lần nộp của một bài */
export const lanDau = (ds) => ds.reduce((a, b) => (!a || b.nopLuc < a.nopLuc ? b : a), null);
/** Dòng máy chủ trả → { [de_id]: { han, moLuc, buoi, suaTay, ma } } */
export const bangHan = (ds) => Object.fromEntries((ds || []).map((x) => [x.de_id, { ma: x.ma_de, buoi: x.buoi, suaTay: x.sua_tay, han: x.han ? new Date(x.han) : null, moLuc: x.mo_luc ? new Date(x.mo_luc) : null }]));
