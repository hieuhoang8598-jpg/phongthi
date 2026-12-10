// Chấm một câu bài tập ngắn (Ngữ pháp · Extra practice). Cách chấm giống Apps Script cũ (apps-script/02-cham-bai-tap.gs cham_),
// thêm: đáp án "Ø" / "(bỏ)" (lưu là chuỗi rỗng) khớp khi học viên để trống hoặc gõ - / x / 0 / ø.
// Dùng ở máy chủ nop-bai (Deno) và để chạy thử bằng Node.

export function norm(s) { return String(s == null ? '' : s).trim(); }

export function chuanDA(s) {
  return String(s == null ? '' : s).normalize('NFC').toLowerCase()
    .replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim()
    .replace(/[.!?]+$/, '').trim();
}
const laRong = (x) => /^(|-|–|—|x|0|ø|∅|\(bỏ\)|bỏ)$/i.test(chuanDA(x));

function khop(x, alts) {
  const n = chuanDA(x);
  return alts.some((al) => (al === '' ? laRong(x) : n !== '' && chuanDA(al) === n));
}
const hienDA = (al) => (al === '' ? 'Ø (không dùng từ nào)' : al);

/** it: câu gốc (có đáp án); a: câu trả lời của học viên → { trangThai: 'dung'|'mot-phan'|'sai'|'cho-cham', diem, toiDa, dapAn, cuaEm, giaiThich, … } */
export function chamCau(it, a) {
  const pts = it.pts || 1;
  const r = { trangThai: 'sai', diem: 0, toiDa: pts, dapAn: '', cuaEm: '', giaiThich: it.exp || '' };
  const xet = (diem) => { r.diem = Math.round(diem * 100) / 100; r.trangThai = r.diem >= pts ? 'dung' : r.diem > 0 ? 'mot-phan' : 'sai'; };
  switch (it.t) {
    case 'mcq': case 'tf': {
      const chon = a === null || a === undefined || a === '' ? -1 : Number(a);
      r.cuaEm = chon >= 0 && it.opts[chon] != null ? it.opts[chon] : '';
      r.dapAn = it.opts[it.ans]; r.dungIdx = it.ans;
      xet(chon === it.ans ? pts : 0);
      break;
    }
    case 'fill': {
      const arr = Array.isArray(a) ? a : [a];
      let dung = 0;
      r.dungTung = it.ans.map((alts, k) => { const ok = khop(arr[k], alts); if (ok) dung++; return ok; });
      r.cuaEm = it.ans.map((_, k) => norm(arr[k]) || '___').join(' | ');
      r.dapAnTung = it.ans.map((alts) => hienDA(alts[0]));
      r.dapAn = it.ans.map((alts) => alts.map(hienDA).join(' / ')).join(' | ');
      xet(pts * dung / it.ans.length);
      break;
    }
    case 'rewrite': case 'order': {
      r.cuaEm = norm(Array.isArray(a) ? a.join(' ') : a);
      r.dapAn = it.ans[0]; r.dapAnKhac = it.ans.slice(1);
      xet(khop(r.cuaEm, it.ans) ? pts : 0);
      break;
    }
    case 'error': {
      const seg = a && a.seg !== undefined && a.seg !== null && a.seg !== '' ? Number(a.seg) : -1;
      const fix = a ? norm(a.fix) : '';
      r.cuaEm = seg >= 0 && it.segs[seg] != null ? it.segs[seg] + (it.ansFix ? ' → ' + (laRong(fix) ? '(bỏ)' : fix) : '') : '';
      r.dapAn = it.segs[it.ansSeg] + (it.ansFix ? ' → ' + it.ansFix.map((x) => (x === '' ? '(bỏ)' : x)).join(' / ') : '');
      r.dungIdx = it.ansSeg; r.dungCho = seg === it.ansSeg;
      if (!it.ansFix) xet(seg === it.ansSeg ? pts : 0);
      else { r.dungSua = seg === it.ansSeg && khop(fix, it.ansFix); xet((seg === it.ansSeg ? pts / 2 : 0) + (r.dungSua ? pts / 2 : 0)); }
      break;
    }
    case 'match': {
      const arr = Array.isArray(a) ? a : [];
      let dung = 0;
      r.dungTung = it.right.map((ph, k) => { const ok = norm(arr[k]) === ph; if (ok) dung++; return ok; });
      r.cuaEm = it.left.map((l, k) => l + ' – ' + (norm(arr[k]) || '?')).join('; ');
      r.dapAnTung = it.right.slice();
      r.dapAn = it.left.map((l, k) => l + ' – ' + it.right[k]).join('; ');
      xet(pts * dung / it.left.length);
      break;
    }
    case 'write': r.trangThai = 'cho-cham'; r.cuaEm = String(a || '').replace(/\r/g, '').trim(); break;
    case 'speak': r.trangThai = 'cho-cham'; r.cuaEm = a && a.khoa ? 'Đã ghi âm' : ''; break;
  }
  return r;
}

/** Bài viết ngắn (mức Apply): web không chấm đúng sai, chỉ nhận khi đủ số từ. it.lim = số từ tối thiểu thầy ghi, không ghi thì 20. */
export const demTuViet = (s) => (String(s || '').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
export const tuToiThieu = (it) => it.lim || 20;

/** Câu web tự chấm được (Viết / Ghi âm do thầy chấm) */
export const tuCham = (it) => it.t !== 'write' && it.t !== 'speak';

/** Hai chuỗi khác nhau đúng 1 chữ (thêm, bớt hoặc đổi một chữ cái) → "sai chính tả một chữ" */
function lechMotChu(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, khac = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++khac > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return khac + (a.length - i) + (b.length - j) === 1;
}

/**
 * Chấm một câu kiểm tra Từ vựng. w: mục từ (có dienDA); kieu: 1 Nghĩa · 2 Ví dụ · 3 Điền từ.
 * Kiểu 1, 2: a = số thứ tự (n) của từ em chọn. Kiểu 3: a = chữ em gõ.
 */
export function chamTu(w, kieu, a) {
  const r = { trangThai: 'sai', diem: 0, toiDa: 1, dapAn: '', cuaEm: '', giaiThich: '', dungN: w.n, tu: w.tu };
  let dung = false;
  if (kieu === 1) {
    r.dapAn = w.nghia + (w.nghiaVi ? ' (' + w.nghiaVi + ')' : '');
    dung = Number(a) === w.n;
    r.giaiThich = w.viDu || '';
  } else if (kieu === 2) {
    r.dapAn = w.viDuTu || w.tu;
    dung = Number(a) === w.n;
    r.giaiThich = w.tu + ': ' + w.nghia + (w.nghiaVi ? ' (' + w.nghiaVi + ')' : '');
  } else {
    r.cuaEm = norm(a);
    const dap = (w.dienDA && w.dienDA.length ? w.dienDA : [w.tu]);
    r.dapAn = dap[0]; r.dapAnKhac = dap.slice(1);
    dung = khop(a, dap);
    if (!dung && r.cuaEm) r.ganDung = dap.some((x) => lechMotChu(chuanDA(a), chuanDA(x)));
    r.giaiThich = w.tu + ': ' + w.nghia + (w.nghiaVi ? ' (' + w.nghiaVi + ')' : '');
  }
  if (dung) { r.trangThai = 'dung'; r.diem = 1; }
  return r;
}

/**
 * Chấm cả bài tập về nhà (mọi Ex, nộp một lần). traLoi: { "<Ex>": { "<câu>": câu trả lời } }
 * → { diem, dung, tong, daLam, muc: [{ so, dung, tong, cau: { "<câu>": kết quả chamCau + boTrong } }] }
 */
export function chamBai(bt, traLoi) {
  const coLam = (x) => (Array.isArray(x) ? x.some((y) => norm(y)) : x && typeof x === 'object' ? (x.seg != null && x.seg !== '') || !!norm(x.fix) : x != null && norm(x) !== '');
  let diem = 0, dung = 0, tong = 0, daLam = 0;
  const muc = bt.muc.map((m) => {
    const tl = (traLoi && typeof traLoi === 'object' && traLoi[m.so]) || {}, cau = {};
    let d = 0, t = 0;
    m.cau.filter(tuCham).forEach((it) => {
      const a = tl[it.n] === undefined ? null : tl[it.n], lam = coLam(a);
      // câu Điền có đáp án "không dùng từ nào": để trống cũng là câu trả lời, nên vẫn chấm
      const k = chamCau(it, a);
      if (!lam && k.trangThai !== 'dung') k.boTrong = true;
      if (lam) daLam++;
      cau[it.n] = k; t++; diem += k.diem / (it.pts || 1);
      if (k.trangThai === 'dung') d++;
    });
    dung += d; tong += t;
    return { so: m.so, dung: d, tong: t, cau };
  });
  return { diem: Math.round(diem * 10) / 10, dung, tong, daLam, muc };
}
