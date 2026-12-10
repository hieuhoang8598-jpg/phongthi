// Bài viết ngắn trong file Writing (thầy chốt làm 10/12/2026): đề có các dòng "Câu 1. …", "Câu 2. …" thì mỗi câu là một ô viết riêng,
// thầy chấm theo từng câu (Đúng / Một phần / Chưa đúng), không chấm band.
// File mẫu: TL-W01-HW2 Short writing. Đề không có "Câu n." vẫn là bài viết dài như cũ.

const chu = (r) => (r || []).map((x) => x.t || '').join('');
const RE_CAU = /^\s*(?:Câu|Question)\s*(\d+)\s*[.:)–—-]\s*/i;

/** Bỏ n ký tự đầu của một đoạn (giữ kiểu chữ của phần còn lại) */
function botDau(r, n) {
  const out = [];
  r.forEach((x) => { const t = x.t || ''; if (n >= t.length) { n -= t.length; return; } out.push({ ...x, t: t.slice(n) }); n = 0; });
  return out;
}

/**
 * Sửa thẳng kết quả phanTichWS_: đề nào có từ 2 dòng "Câu n." đánh số 1, 2, 3… thì tách thành d.cau = [{ n, khoi: [khối] }].
 * Dòng / ảnh / bảng nằm dưới "Câu n." đi theo câu đó. Trả về các lời nhắc cho thầy.
 */
export function tachCauNgan(de) {
  const loi = [];
  if (de.loai !== 'Writing') return loi;
  de.de.forEach((d) => {
    const vt = d.noiDung.map((k, i) => { const m = k.k === 'p' && chu(k.r).match(RE_CAU); return m ? { i, n: Number(m[1]), dau: m[0].length } : null; }).filter(Boolean);
    if (vt.length < 2) return;
    if (vt.some((v, k) => v.n !== k + 1)) { loi.push('Đề ' + d.so + ': các câu phải đánh số lần lượt Câu 1, Câu 2, Câu 3… Web đang để cả đề chung một ô viết.'); return; }
    d.cau = vt.map((v, k) => {
      const khoi = d.noiDung.slice(v.i, k + 1 < vt.length ? vt[k + 1].i : undefined);
      khoi[0] = { ...khoi[0], r: botDau(khoi[0].r, v.dau) };
      return { n: v.n, khoi };
    });
    d.noiDung = d.noiDung.slice(0, vt[0].i);
    // mỗi câu đã có ô riêng nên lời dặn "ghi số câu trước mỗi câu trả lời" không còn cần
    d.noiDung.forEach((k) => { if (k.k === 'p') k.r.forEach((x) => { x.t = (x.t || '').replace(/,?\s*ghi số câu trước (?:mỗi )?câu trả lời/i, ''); }); });
  });
  return loi;
}
export const soCauNgan = (de) => (de.de || []).reduce((s, d) => s + (d.cau ? d.cau.length : 0), 0);
