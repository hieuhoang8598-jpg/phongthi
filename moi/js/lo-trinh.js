// Nội dung từng buổi học: các phép sửa trên danh sách (không đụng giao diện, không gọi máy chủ).
// Một buổi: { ma: ['W01'], ten: 'Task 1 · …', mo: 'mô tả 1–2 dòng', kt: true nếu là buổi kiểm tra, hw: ['TL-HW05'] bài về nhà gắn thêm,
//             mod: { ten: 'Dám nghe', logic, muc_tieu, nguong } khi buổi này MỞ ĐẦU một module }
// Vị trí trong danh sách = buổi 1, 2, 3… Số trong mã là buổi của riêng kỹ năng (W01 = buổi Writing đầu tiên).
// Module = dải buổi liên tiếp tính từ buổi có mod tới trước buổi có mod tiếp theo. Mod đi theo VỊ TRÍ (đổi chỗ, chèn, bỏ đều giữ ranh giới module).

export const KHOA_MA = { 'Nhóm lửa': 'NL', 'Thắp lửa': 'TL', 'Bùng cháy': 'BC' };
export const buoiRong = () => ({ ma: [], ten: '' });
export const laRong = (x) => !x || (!(x.ma || []).length && !x.ten && !x.mo && !x.kt && !(x.hw || []).length && !x.mod);
/** Module rỗng thì coi như không có */
export const laModRong = (m) => !m || !String(m.ten || '').trim();
/** Chuyển mod của buổi a sang buổi b (giữ ranh giới module theo vị trí) */
const doiMod = (a, b) => {
  const x = { ...b }, m = a && a.mod;
  if (m) x.mod = m; else delete x.mod;
  return x;
};
/** Bỏ các buổi trống ở cuối */
export const gon = (ds) => { const a = (ds || []).slice(); while (a.length && laRong(a.at(-1))) a.pop(); return a; };
const du = (ds, n) => { const a = (ds || []).slice(); while (a.length < n) a.push(buoiRong()); return a; };

/** "w1, R02" → { ma: ['W01', 'R02'], sai: [] } */
export function docMa(chu) {
  const ma = [], sai = [];
  String(chu || '').split(/[\s,;+]+/).filter(Boolean).forEach((x) => {
    const m = x.toUpperCase().match(/^([LRWSGPV])(\d{1,2})$/);
    if (!m || Number(m[2]) < 1) return sai.push(x);
    const k = m[1] + m[2].padStart(2, '0');
    if (!ma.includes(k)) ma.push(k);
  });
  return { ma, sai };
}

export const sua = (ds, i, x) => { const a = du(ds, i + 1); a[i] = x; return gon(a); };
/** Chèn buổi mới vào vị trí i. Nếu đang chèn ngay đầu một module mà buổi mới không tự mở module thì nó vào module đó (mod dời lên trên). */
export const chen = (ds, i, x) => {
  const a = du(ds, i), cu = a[i];
  a.splice(i, 0, cu && cu.mod && !x.mod ? { ...x, mod: cu.mod } : x);
  if (cu && cu.mod && !x.mod) a[i + 1] = doiMod(null, cu);
  return gon(a);
};
/** Bỏ buổi i. Buổi mở đầu module bị bỏ thì buổi ngay sau mở đầu module đó. */
export const bo = (ds, i) => {
  const a = (ds || []).slice(), cu = a[i];
  a.splice(i, 1);
  if (cu && cu.mod && a[i] && !a[i].mod) a[i] = { ...a[i], mod: cu.mod };
  return gon(a);
};
/** Đổi chỗ nội dung hai buổi; ranh giới module giữ nguyên theo vị trí. */
export const doiCho = (ds, i, j) => { const a = du(ds, Math.max(i, j) + 1), x = a[i], y = a[j]; a[i] = doiMod(x, y); a[j] = doiMod(y, x); return gon(a); };

/**
 * Gom buổi thành module: [{ mod, tu, ds: [{ x, i }] }] theo đúng thứ tự.
 * Các buổi trước module đầu tiên nằm trong một nhóm mod = null.
 */
export function nhomModule(ds) {
  const ra = [];
  (ds || []).forEach((x, i) => {
    if (!ra.length || (x && !laModRong(x.mod))) ra.push({ mod: (x && x.mod) || null, tu: i, ds: [] });
    ra[ra.length - 1].ds.push({ x, i });
  });
  return ra;
}
/**
 * Bỏ các buổi thầy đã bỏ tích (x.tat) và đánh lại số thứ tự.
 * Buổi mở đầu module bị bỏ thì module chuyển sang buổi còn giữ đầu tiên của nó;
 * module bị bỏ hết buổi thì mất luôn.
 */
export function locBuoi(ds) {
  const ra = [];
  let cho;
  (ds || []).forEach((x) => {
    if (!x) return;
    if (!laModRong(x.mod)) cho = x.mod;
    if (x.tat) return;
    if (cho) { ra.push({ ...x, mod: cho }); cho = undefined; return; }
    const y = { ...x }; delete y.mod; ra.push(y);
  });
  return ra;
}

/** Đếm số module (0 = lộ trình chưa chia module) */
export const soMod = (ds) => (ds || []).filter((x) => x && !laModRong(x.mod)).length;

/** Nội dung cũ nằm ở buổi khác sau khi sửa: [{ x, tu, den }] (den = null: bị bỏ) */
export function dichChuyen(cu, moi) {
  return (cu || []).map((x, i) => ({ x, tu: i, den: moi.indexOf(x) })).filter((d) => !laRong(d.x) && d.den !== d.tu).map((d) => ({ ...d, den: d.den < 0 ? null : d.den }));
}

/** Mã đề bài về nhà → mã buổi: "TL-W01-HW2" → { khoa: 'TL', ma: 'W01' } */
export function maCuaBai(maDe) {
  const m = String(maDe || '').toUpperCase().match(/^(NL|TL|BC)-([LRWSGPV])(\d{1,2})-HW\d*$/);
  return m ? { khoa: m[1], ma: m[2] + m[3].padStart(2, '0') } : null;
}

/**
 * Gắn bài về nhà vào buổi. dsBai: [mã đề] của khóa.
 * Mã xuất hiện ở hai buổi (một bài dạy hai buổi) → bài về nhà đi với buổi sau, khi đã học xong.
 * → { theoBuoi: [[mã đề]], chuaGan: [mã đề] }
 */
export function ganBai(ds, dsBai, khoa) {
  const theoBuoi = (ds || []).map(() => []), chuaGan = [];
  [...new Set(dsBai)].sort().forEach((b) => {
    let i = ds.findLastIndex((x) => (x.hw || []).includes(b));
    if (i < 0) { const m = maCuaBai(b); if (m && m.khoa === KHOA_MA[khoa]) i = ds.findLastIndex((x) => (x.ma || []).includes(m.ma)); }
    if (i < 0) chuaGan.push(b); else theoBuoi[i].push(b);
  });
  return { theoBuoi, chuaGan };
}
