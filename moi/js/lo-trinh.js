// Nội dung từng buổi học: các phép sửa trên danh sách (không đụng giao diện, không gọi máy chủ).
// Một buổi: { ma: ['W01'], ten: 'Task 1 · …', kt: true nếu là buổi kiểm tra, hw: ['TL-HW05'] bài về nhà gắn thêm }
// Vị trí trong danh sách = buổi 1, 2, 3… Số trong mã là buổi của riêng kỹ năng (W01 = buổi Writing đầu tiên).

export const KHOA_MA = { 'Nhóm lửa': 'NL', 'Thắp lửa': 'TL', 'Bùng cháy': 'BC' };
export const buoiRong = () => ({ ma: [], ten: '' });
export const laRong = (x) => !x || (!(x.ma || []).length && !x.ten && !x.kt && !(x.hw || []).length);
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
export const chen = (ds, i, x) => { const a = du(ds, i); a.splice(i, 0, x); return gon(a); };
export const bo = (ds, i) => { const a = (ds || []).slice(); a.splice(i, 1); return gon(a); };
export const doiCho = (ds, i, j) => { const a = du(ds, Math.max(i, j) + 1); [a[i], a[j]] = [a[j], a[i]]; return gon(a); };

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
