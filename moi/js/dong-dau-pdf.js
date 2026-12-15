// Đóng dấu học liệu PDF ngay trong trình duyệt của thầy (trước khi tải lên):
// watermark logo + "Lớp thầy Hiếu" chéo giữa trang và chân trang của trung tâm + số trang — lấy theo mẫu handout của thầy.
// Chân trang vẽ thành ảnh bằng font Be Vietnam Pro của web (font chuẩn của PDF không có dấu tiếng Việt).
const PDF_LIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
export const CHAN_TRANG = 'Lớp thầy Hiếu · 0914 589 406 · 28/384 Lạch Tray, Hải Phòng';
const MAU_CHU = '#434343';

let thuVien = null, anhWM = null;
async function napThuVien() {
  if (!thuVien) thuVien = await import(PDF_LIB);
  if (!anhWM) {
    const r = await fetch('img/watermark.png');
    if (!r.ok) throw new Error('Không tải được ảnh watermark.');
    anhWM = new Uint8Array(await r.arrayBuffer());
  }
  return thuVien;
}

/** Ảnh PNG của dòng chân trang cho 1 trang (rộng = bề ngang trang, đơn vị điểm PDF) */
async function anhChanTrang(rongPt, soTrang, le) {
  await document.fonts.load('400 32px "Be Vietnam Pro"').catch(() => { });
  const k = 4, coChu = 8, cao = 14; // chữ 8pt như mẫu
  const c = document.createElement('canvas');
  c.width = Math.round(rongPt * k); c.height = Math.round(cao * k);
  const g = c.getContext('2d');
  g.scale(k, k); g.fillStyle = MAU_CHU; g.textBaseline = 'middle';
  g.font = `400 ${coChu}px "Be Vietnam Pro", Arial, sans-serif`;
  g.textAlign = 'left'; g.fillText(CHAN_TRANG, le, cao / 2);
  g.textAlign = 'right'; g.fillText(String(soTrang), rongPt - le, cao / 2);
  const blob = await new Promise((xong) => c.toBlob(xong, 'image/png'));
  return { png: new Uint8Array(await blob.arrayBuffer()), cao };
}

/** File PDF (File / Blob) → { blob, soTrang }. coDongDau = false: chỉ đếm trang, giữ nguyên file. */
export async function xuLyPdf(file, coDongDau) {
  const { PDFDocument } = await napThuVien();
  const goc = new Uint8Array(await file.arrayBuffer());
  let doc;
  try { doc = await PDFDocument.load(goc, { ignoreEncryption: false }); }
  catch (e) { throw new Error(/encrypt/i.test(String(e)) ? 'File PDF đang đặt mật khẩu, thầy xuất lại bản không khóa nhé.' : 'Không đọc được file PDF này.'); }
  const soTrang = doc.getPageCount();
  if (!coDongDau) return { blob: file, soTrang };
  const wm = await doc.embedPng(anhWM);
  const trang = doc.getPages();
  for (let i = 0; i < trang.length; i++) {
    const p = trang[i];
    const { width: W, height: H } = p.getSize();
    // watermark: rộng ~71% bề ngang trang như mẫu, không quá 60% chiều cao (slide nằm ngang)
    const tl = Math.min(0.71 * W / wm.width, 0.6 * H / wm.height);
    const w = wm.width * tl, h = wm.height * tl;
    p.drawImage(wm, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
    // chân trang: cách lề dưới ~0,5 inch, lề trái / phải theo khổ trang
    const le = Math.max(28, Math.min(72, W * 0.08));
    const { png, cao } = await anhChanTrang(W, i + 1, le);
    const anh = await doc.embedPng(png);
    p.drawImage(anh, { x: 0, y: Math.max(10, Math.min(28, H * 0.035)), width: W, height: cao });
  }
  const ra = await doc.save({ useObjectStreams: true });
  return { blob: new Blob([ra], { type: 'application/pdf' }), soTrang };
}

/** "BC-W06-HO Opinion essay.pdf" → { maBuoi, khoa, kyNang, soBuoi, loai, ten } hoặc null.
 *  Một buổi có nhiều handout / slide: HO2…HO9, SL2…SL9 (HO1 = HO). Dấu ngăn sau mã: cách, _, -, –, | đều được. */
const KHOA_MA = { NL: 'Nhóm lửa', TL: 'Thắp lửa', BC: 'Bùng cháy' };
export function docTenFile(ten) {
  ten = String(ten || '').normalize('NFC');
  // Note sau buổi học: TL-W03-CN Reporting figures for dynamic charts [TL01] 2026-12-15.pdf
  const n = ten.match(/^(NL|TL|BC)-([LRWSGPV])(\d{1,2})-CN\b[\s_|–—-]*(.*?)\s*\[\s*([A-Za-z0-9]{2,12})\s*\]\s*(\d{4})-(\d{2})-(\d{2})\s*\.(pdf|docx)$/i);
  if (n) {
    const soBuoi = Number(n[3]), ngay = n[6] + '-' + n[7] + '-' + n[8];
    const d = new Date(ngay + 'T00:00:00Z');
    if (isNaN(d) || d.toISOString().slice(0, 10) !== ngay) return null;
    return { maBuoi: n[1].toUpperCase() + '-' + n[2].toUpperCase() + String(soBuoi).padStart(2, '0'), khoa: KHOA_MA[n[1].toUpperCase()], kyNang: n[2].toUpperCase(),
      soBuoi, loai: 'CN', lop: n[5].toUpperCase(), ngayHoc: ngay, ten: n[4].replace(/[_]+/g, ' ').trim() };
  }
  const m = ten.match(/^(NL|TL|BC)-([LRWSGPV])(\d{1,2})-(HO|SL)([1-9]?)\b[\s_|\u2013\u2014-]*(.*?)\.(pdf|docx)$/i);
  if (!m) return null;
  const soBuoi = Number(m[3]);
  const ma = m[1].toUpperCase() + '-' + m[2].toUpperCase() + String(soBuoi).padStart(2, '0');
  const loai = m[4].toUpperCase() + (m[5] && m[5] !== '1' ? m[5] : '');
  return { maBuoi: ma, khoa: KHOA_MA[m[1].toUpperCase()], kyNang: m[2].toUpperCase(), soBuoi, loai, lop: '', ngayHoc: null, ten: m[6].replace(/[_]+/g, ' ').trim() };
}
