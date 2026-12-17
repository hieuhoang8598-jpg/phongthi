// Giữ lửa bản cơ bản: củi, cấp lửa, chuỗi tuần — tính từ danh sách bài đã nộp.
import { LUA } from './cau-hinh.js';
import { cuiLuyen } from './ngu-phap.js';

const GIO_VN = 7 * 3600e3;

/** Mã tuần (bắt đầu thứ Hai, giờ Việt Nam): số ngày từ 1970 của thứ Hai đầu tuần */
export function maTuan(d) {
  const ngay = Math.floor((d.getTime() + GIO_VN) / 864e5);
  const thu = (ngay + 3) % 7; // 0 = thứ Hai (01/01/1970 là thứ Năm)
  return ngay - thu;
}

export const laNL = (loai) => loai === 'Reading' || loai === 'Listening';
export const laFull = (b) => /\/FULL$/i.test(b.maDe) || /^full/i.test(b.phan || '');

export function cuiBai(b) {
  if (laNL(b.loai)) return laFull(b) ? LUA.CUI_FULL : LUA.CUI_PHAN;
  return LUA.CUI_KHAC;
}

/** luyen: các lần xong một mức Extra practice (+3 củi mỗi lần, tối đa +15 mỗi ngày; không tính vào chuỗi tuần) */
export function tinhLua(baiNop, luyen = [], bayGio = new Date()) {
  const theoTuan = new Map();
  let cui = cuiLuyen(luyen, LUA.CUI_LUYEN, LUA.CUI_LUYEN_NGAY);
  // Bài tập ngắn nộp xong là thấy đáp án, nên làm lại cùng một bài không được thêm củi / tính thêm vào chuỗi tuần
  const lanDau = {};
  baiNop.forEach((b) => { if (b.loai === 'Bài tập' && b.deId && !(lanDau[b.deId] && lanDau[b.deId].nopLuc <= b.nopLuc)) lanDau[b.deId] = b; });
  baiNop.forEach((b) => {
    if (b.loai === 'Bài tập' && b.deId && lanDau[b.deId] !== b) return;
    if (b.trenLop) return; // bài viết trên lớp thầy nhập hộ: không tính củi / chuỗi tuần
    cui += cuiBai(b);
    const t = maTuan(b.nopLuc);
    theoTuan.set(t, (theoTuan.get(t) || 0) + 1);
  });
  const tuanNay = maTuan(bayGio);
  const soTuanNay = theoTuan.get(tuanNay) || 0;
  // tuần đủ bài được thêm củi
  theoTuan.forEach((n) => { if (n >= LUA.BAI_MOI_TUAN) cui += LUA.CUI_GIU_CHUOI; });
  // chuỗi: các tuần liền nhau đủ bài, tính đến tuần trước (cộng tuần này nếu đã đủ)
  let chuoi = 0;
  for (let t = tuanNay - 7; (theoTuan.get(t) || 0) >= LUA.BAI_MOI_TUAN; t -= 7) chuoi++;
  if (soTuanNay >= LUA.BAI_MOI_TUAN) chuoi++;

  let cap = 0;
  LUA.MOC.forEach((m, i) => { if (cui >= m) cap = i; });
  const toi = LUA.MOC[cap + 1];
  return {
    cui, cap: cap + 1, ten: LUA.TEN[cap], capSau: LUA.TEN[cap + 1] || null,
    tu: LUA.MOC[cap], toi: toi ?? null, con: toi != null ? toi - cui : 0,
    phanTram: toi != null ? Math.round((cui - LUA.MOC[cap]) / (toi - LUA.MOC[cap]) * 100) : 100,
    chuoi, soTuanNay, canTuanNay: Math.max(0, LUA.BAI_MOI_TUAN - soTuanNay),
  };
}
