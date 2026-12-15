// "Tải đề lên" trên Trang thầy: đọc file Word ngay trên trình duyệt → kiểm tra → tải audio / ảnh / file gốc lên máy chủ tệp
// → lưu đề vào Supabase (qua máy chủ quan-ly, chỉ thầy). Cách tách phần học viên xem / phần riêng giống hệt sbTachDe_ (Apps Script).
import { docDocx } from './docx.js';
import { laFileBT, docBaiTap, congKhaiBT, tomTatBT } from './bai-tap.js';
import { tachCauNgan, soCauNgan } from './viet-ngan.js';
import { laFileTu, docBaiTu, congKhaiTu, tomTatTu } from './bai-tu.js';
import { laFileDoc, docBaiDoc, congKhaiDoc, tomTatDoc, RE_MA_DOC } from './bai-doc.js';
import { phanTichDeNL_, tomTatNL_, ganKyNang_, kyNangMau_, laFileKN_, laFileWS_, phanTichWS_, tomTatWS_, NL } from './phan-tich.js';

export const KHOA_HOC = ['Nhóm lửa', 'Thắp lửa', 'Bùng cháy'];
const AUDIO_TOI_DA = 95 * 1024 * 1024;

/** Đọc 1 file .docx → { ma, ten, loai, soCau, de, loi:[], chan:'' (lỗi chặn không lưu được), canAudio } */
async function docFileDe0(file) {
  const kq = { file, ma: '', ten: '', loai: '', soCau: 0, de: null, loi: [], chan: '', canAudio: 0, soPhan: 0 };
  if (!/\.docx$/i.test(file.name)) { kq.chan = 'Chỉ nhận file Word .docx. Google Tài liệu: Tệp → Tải xuống → Microsoft Word (.docx).'; return kq; }
  let els;
  try { els = await docDocx(file); } catch (e) { kq.chan = e.message || 'Không đọc được file này.'; return kq; }
  if (els.anhBo) kq.nhacAnh = 'Có ' + els.anhBo + ' ảnh web không đọc được (nặng hơn 2,5 MB hoặc không phải PNG / JPG). Thầy chụp lại hoặc nén nhỏ rồi chèn lại nhé.';
  try {
    if (laFileDoc(els)) { // Reading (đọc mở rộng) · Extra practice
      const de = docBaiDoc(els);
      Object.assign(kq, { de, ma: de.ma, ten: de.ten, loai: de.loai, soCau: de.soCau, loi: de.loi.slice(), soPhan: 1, mon: de.mon, chuDe: de.chuDe, tenChuDe: de.tenChuDe, mucDo: de.mucDo, soTu: de.soTu });
      if (!RE_MA_DOC.test(de.ma)) kq.chan = 'Dòng tiêu đề đầu (Heading 1) phải có dạng "RD-<chủ đề 3 chữ>-<mức 1–3>-<số> <Tên bài> – Extensive reading", VD RD-FOO-2-01.';
      else if (!de.doan.length) kq.chan = 'Chưa thấy bài đọc. Bài đọc nằm dưới tiêu đề (Heading 2) "Bài đọc", theo mẫu Mau_8_Reading.docx.';
      else if (!de.soCau) kq.chan = 'Chưa đọc được câu hỏi nào. Thầy xem lại phần "Câu hỏi" và "Đáp án (giáo viên)" theo mẫu Mau_8_Reading.docx nhé.' + (de.loi.length ? ' ' + de.loi.filter((x) => /^Câu hỏi/.test(x)).slice(0, 3).join(' ') : '');
      return kq;
    }
    if (laFileWS_(els)) {
      const de = phanTichWS_(els);
      de.loi.push(...tachCauNgan(de)); // "Câu 1. …" → bài viết ngắn, mỗi câu một ô
      Object.assign(kq, { de, ma: de.ma, ten: de.ten, loai: de.loai, soCau: de.soCau, loi: de.loi.slice(), soPhan: de.de.length, soCauNgan: soCauNgan(de) });
      if (!de.ma) kq.chan = 'Dòng tiêu đề đầu (Heading 1) phải có dạng "<Mã bài> <Tên bộ đề> – Writing" (hoặc – Speaking).';
      return kq;
    }
    if (laFileTu(els)) { // Từ vựng · Extra practice
      const de = docBaiTu(els);
      Object.assign(kq, { de, ma: de.ma, ten: de.ten, loai: de.loai, soCau: de.soCau, loi: de.loi.slice(), soPhan: 1, mon: de.mon, chuDe: de.chuDe, tenChuDe: de.tenChuDe });
      if (!de.ma) kq.chan = 'Dòng tiêu đề đầu (Heading 1) phải có dạng "<Mã bài> <Chủ đề> – Vocabulary".';
      else if (!de.chuDe) kq.chan = 'Mã ' + de.ma + ' cần dạng V-<chủ đề 3 chữ>-<số>, VD V-EDU-01.';
      else if (de.tu.length < 4) kq.chan = de.tu.length ? 'Cần ít nhất 4 từ trong bảng.' : 'Chưa đọc được từ nào. Thầy xem lại bảng theo mẫu Mau_7_Vocabulary.docx nhé.';
      return kq;
    }
    if (laFileBT(els)) { // bài tập ngắn: Ngữ pháp (Extra practice) hoặc bài tập về nhà
      const de = docBaiTap(els);
      Object.assign(kq, { de, ma: de.ma, ten: de.ten, loai: de.loai, soCau: de.soCau, loi: de.loi.slice(), soPhan: de.muc.length, mon: de.mon, chuDe: de.chuDe, tenChuDe: de.tenChuDe, veNha: de.veNha });
      if (!de.ma) kq.chan = 'Dòng tiêu đề đầu (Heading 1) phải có dạng "<Mã bài> <Tên bài> – Grammar" (bài về nhà: "– Homework" cũng được).';
      else if (de.mon === 'Understanding' && !de.chuDe) kq.chan = 'Mã ' + de.ma + ' cần dạng U-<nhóm>-<chủ điểm 3 chữ>-<số>, nhóm là W1, W2, R, L hoặc S. VD U-W1-DYN-01.';
      else if (/^G-/i.test(de.ma) && !de.chuDe) kq.chan = 'Mã ' + de.ma + ' chưa đúng chủ điểm. Dùng G-POS, G-STR, G-TEN, G-SVA, G-ART, G-CON, G-CPD, G-CPX, G-REL, G-PRE, G-VOC, G-SPE hoặc G-PUN, VD G-ART-01.';
      else if (!de.soCau) kq.chan = 'Chưa đọc được câu nào. Thầy xem lại file theo mẫu ' + (de.mon === 'Understanding' ? 'Mau_9_Understanding.docx' : 'Mau_6_Grammar.docx') + ' nhé.' + (de.veNha ? ' Mỗi phần là một Heading 2 "Ex 1 – …".' : '');
      if (de.mon === 'Understanding') kq.soLT = (de.lyThuyet || []).length;
      return kq;
    }
    if (laFileKN_(els)) { kq.chan = 'Đây là bài kỹ năng (Pillar / Ex). Web mới chưa nhận loại này, thầy vẫn thả vào Kho đề trên Drive như cũ.'; return kq; }
    const de = phanTichDeNL_(els);
    Object.assign(kq, { de, ma: de.ma, ten: de.ten, loai: de.loai, soCau: de.soCau, loi: de.loi.slice(), soPhan: de.phan.length });
    if (!de.phan.length) { kq.chan = 'Không thấy PASSAGE 1… hoặc SECTION 1…. Thầy xem lại file theo mẫu đề Full test nhé.'; return kq; }
    if (!de.ma) { kq.chan = 'Bảng THÔNG TIN thiếu dòng "Mã bộ đề".'; return kq; }
    if (!Object.keys(de.dapAn || {}).length) kq.loi.push('Chưa đọc được đáp án nào: thiếu dòng ĐÁP ÁN, hoặc đáp án là ảnh (web mới cần gõ đáp án thành chữ).');
    if (de.loai === 'Listening') {
      // audio đi kèm khi tải lên (file mp3), không cần link Drive trong bảng THÔNG TIN
      kq.loi = kq.loi.filter((x) => !/audio/i.test(x));
      // bảng THÔNG TIN có "Audio Section 2/3/4" → mỗi Section một file; không thì một file cho cả đề
      kq.canAudio = (de.audio || []).slice(1).some(Boolean) ? de.phan.length : 1;
    }
  } catch (e) { kq.chan = e.message || 'Không đọc được file này.'; }
  return kq;
}

/** Đọc file + đếm số hình đọc được (để thầy thấy ngay hình có vào web không) */
export async function docFileDe(file) {
  const kq = await docFileDe0(file);
  if (kq.nhacAnh) kq.loi.push(kq.nhacAnh);
  if (kq.veNha || kq.mon === 'Understanding') kq.soHinh = [...(kq.de.lyThuyet || []), ...kq.de.muc.flatMap((m) => [...(m.khoi || []), ...m.cau.flatMap((c) => c.khoi || [])])]
    .reduce((s, k) => s + (k.k === 'img' ? 1 : k.k === 'tbl' ? k.rows.flat(2).filter((p) => p && p.img).length : 0), 0);
  return kq;
}

/** Ghép file mp3 với đề: 1 file cho cả đề, hoặc mỗi Section một file (số Section trong tên file, hoặc theo thứ tự tên) */
export function ghepAudio(kq, dsMp3) {
  if (kq.loai !== 'Listening' || !dsMp3.length) return [];
  const ma = kq.ma.toLowerCase();
  let cua = dsMp3.filter((f) => f.name.toLowerCase().includes(ma));
  if (!cua.length && dsMp3.length <= kq.canAudio) cua = dsMp3.slice(); // chỉ có đúng chừng ấy file mp3 → của đề này
  const soCua0 = (f) => /(?:section|sec|part)\s*[-_ ]?\s*[1-4]\b/i.test(f.name);
  // bảng THÔNG TIN chỉ ghi 1 audio nhưng thầy kéo vào từng file theo Section (tên có "Section 1…") → dùng từng file
  if (kq.canAudio <= 1 && !(cua.length > 1 && cua.every(soCua0))) return cua.slice(0, 1);
  const soCua = (f) => { const m = f.name.match(/(?:section|sec|s|part|p)\s*[-_ ]?\s*([1-4])\b/i) || f.name.match(/[-_ ]([1-4])\.[a-z0-9]+$/i); return m ? Number(m[1]) : 0; };
  const out = [];
  cua.slice().sort((a, b) => (soCua(a) || 9) - (soCua(b) || 9) || a.name.localeCompare(b.name)).forEach((f, i) => { out[(soCua(f) || i + 1) - 1] = out[(soCua(f) || i + 1) - 1] || f; });
  return out;
}

/** Bảng kỹ năng bổ trợ: bảng trên Supabase nếu thầy đã nhập, không thì bảng mẫu (giống Sheet KyNangBoTro mặc định) */
export function bangKyNang(dongSb) {
  const out = { Listening: [], Reading: [] };
  const tim = (x) => { x = String(x || '').trim(); const k = Object.keys(NL.DANG).find((c) => c.toLowerCase() === x.toLowerCase() || NL.DANG[c].toLowerCase() === x.toLowerCase()); return k ? NL.DANG[k] : x; };
  const dong = dongSb && dongSb.length
    ? dongSb.map((r) => [r.ky_nang, r.ten_ky_nang, r.dang_bai, r.phan, r.khoa || '', r.mo_ta, r.thu_tu])
    : kyNangMau_();
  dong.forEach(([kn, ten, dang, phan, khoa, moTa, thuTu]) => {
    const loai = /listen/i.test(kn) ? 'Listening' : /read/i.test(kn) ? 'Reading' : '';
    if (!loai || !String(ten || '').trim()) return;
    out[loai].push({ ten: String(ten).trim(), dang: String(dang || '').split(/[,;\n]/).map(tim).filter(Boolean),
      phan: String(phan == null ? '' : phan).split(/[,;\s]+/).map(Number).filter(Boolean),
      khoa: String(khoa || '').split(',').map((x) => KHOA_HOC.find((k) => k.toLowerCase() === x.trim().toLowerCase())).filter(Boolean),
      moTa: String(moTa || '').trim(), thuTu: Number(thuTu) || 99 });
  });
  out.Listening.sort((a, b) => a.thuTu - b.thuTu); out.Reading.sort((a, b) => a.thuTu - b.thuTu);
  return out;
}

/**
 * Lưu đề: tải file gốc, ảnh (Writing / Speaking), audio (Listening) lên máy chủ tệp rồi gọi luuDe.
 * tai(file) → khóa R2; luu(payload) → { ok } | { trung:[khoa] }
 */
export async function luuFileDe(kq, { khoa, nhom, mp3 = [], ghiDe = false, bang }, { tai, luu, tienDo = () => {} }) {
  const de = JSON.parse(JSON.stringify(kq.de));
  tienDo('Đang tải file gốc…');
  const fileGoc = await tai(kq.file, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  let congKhai = {}, rieng;
  // ảnh trong đề → máy chủ tệp (Writing / Speaking, bài tập về nhà)
  const anhR2 = [];
  const daTai = new Map();
  const taiAnh = async (src) => {
    if (daTai.has(src)) return daTai.get(src);
    const m = src.match(/^data:([^;]+);base64,(.*)$/);
    if (!m) return '';
    const u8 = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    const k = await tai(new Blob([u8], { type: m[1] }), m[1]);
    daTai.set(src, k); anhR2.push(k);
    return k;
  };
  let n = 0;
  const xuLy = async (khoi) => { if (khoi.k === 'img' && /^data:/.test(khoi.src || '')) { tienDo('Đang tải ảnh ' + (++n) + '…'); khoi.r2 = await taiAnh(khoi.src); delete khoi.src; } };
  if (kq.loai === 'Bài tập') { // đáp án chỉ ở phần riêng; mã G- / V- / RD- luôn vào nhóm "Extra practice", bài về nhà theo nhóm thầy chọn
    if (de.veNha || de.mon === 'Understanding') {
      for (const m of de.muc) for (const k of [...(m.khoi || []), ...m.cau.flatMap((c) => c.khoi || [])]) await xuLy(k);
      for (const k of de.lyThuyet || []) { // Lý thuyết: hình riêng và hình trong ô bảng
        await xuLy(k);
        if (k.k === 'tbl') for (const row of k.rows) for (const cell of row) for (const p of cell) if (p.img) { const kh = { k: 'img', src: p.img }; await xuLy(kh); if (kh.r2) { delete p.img; p.r2 = kh.r2; } }
      }
      if (anhR2.length) de.anhR2 = anhR2; // máy chủ tệp chỉ cho mở ảnh có trong danh sách này
    }
    const [taoXem, taoTT] = de.mon === 'Vocabulary' ? [congKhaiTu, tomTatTu] : de.mon === 'Reading' ? [congKhaiDoc, tomTatDoc] : [congKhaiBT, tomTatBT];
    const xem = taoXem(de);
    for (const k of khoa) congKhai[k] = { tomTat: taoTT(de), de: xem };
    rieng = { de };
    tienDo('Đang lưu đề…');
    return luu({ ma_de: kq.ma, ten: kq.ten, loai: 'Bài tập', nhom: de.veNha ? nhom : 'Extra practice', khoa, so_cau: kq.soCau, loi: kq.loi.join('\n'),
      cong_khai: congKhai, rieng, file_goc: fileGoc, ghi_de: ghiDe });
  }
  if (kq.loai === 'Writing' || kq.loai === 'Speaking') {
    // ảnh đề → máy chủ tệp; gợi ý chấm chỉ ở phần riêng (giống sbTachDe_ + sbDayAnhR2_)
    for (const d of de.de) {
      for (const k of [...d.noiDung, ...(d.cau || []).flatMap((c) => c.khoi)]) {
        await xuLy(k);
        if (k.k === 'tbl') for (const row of k.rows) for (const cell of row) for (const p of cell) if (p.img) { const kh = { k: 'img', src: p.img }; await xuLy(kh); if (kh.r2) { delete p.img; p.r2 = kh.r2; } }
      }
    }
    for (const s of Object.keys(de.goiY || {})) for (const k of de.goiY[s]) await xuLy(k);
    de.anhR2 = anhR2;
    const xem = JSON.parse(JSON.stringify(de));
    delete xem.goiY; delete xem.loi;
    const tt = tomTatWS_(de);
    tt.de.forEach((x, i) => { if (de.de[i].cau) x.cauNgan = de.de[i].cau.length; });
    for (const k of khoa) congKhai[k] = { tomTat: tt, de: xem };
    rieng = { de };
  } else {
    if (de.loai === 'Listening') {
      const r2 = [];
      for (let i = 0; i < mp3.length; i++) {
        if (!mp3[i]) { r2.push(''); continue; }
        if (mp3[i].size > AUDIO_TOI_DA) throw new Error('File ' + mp3[i].name + ' lớn hơn 95 MB, thầy nén nhỏ lại giúp em.');
        tienDo('Đang tải audio ' + (i + 1) + '/' + mp3.length + ' (' + Math.round(mp3[i].size / 1048576) + ' MB)…');
        r2.push(await tai(mp3[i], mp3[i].type || 'audio/mpeg'));
      }
      de.audioR2 = r2; de.audioId = r2.slice(); de.congKhai = r2.map(() => false);
      if (!r2.some(Boolean)) kq.loi.push('Chưa có file audio: tải lại đề kèm file mp3 để học viên nghe được.');
    }
    const xem = JSON.parse(JSON.stringify(de));
    delete xem.dapAn; delete xem.loi;
    (xem.phan || []).forEach((p) => { p.coTranscript = !!(p.transcript && p.transcript.length); delete p.transcript; });
    for (const k of khoa) congKhai[k] = { tomTat: ganKyNang_(tomTatNL_(de), bang, k), de: xem };
    rieng = { de };
  }
  tienDo('Đang lưu đề…');
  return luu({ ma_de: kq.ma, ten: kq.ten, loai: kq.loai, nhom, khoa, so_cau: kq.soCau, loi: kq.loi.join('\n'),
    cong_khai: congKhai, rieng, file_goc: fileGoc, ghi_de: ghiDe });
}
