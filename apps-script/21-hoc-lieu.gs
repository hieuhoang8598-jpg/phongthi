/* ============================ HỌC LIỆU (Materials) ============================ */
/**
 * Thầy thả file Word (.docx) vào Trang thầy · Học liệu → web gửi lên đây → đổi sang PDF bằng Google Docs
 * (giống bấm Tải xuống → PDF trong Docs: giữ bảng, ảnh, đầu / chân trang) → trả PDF về web.
 * Web đóng dấu (nếu chọn) rồi tải PDF lên máy chủ tệp như file PDF thường. File tạm trên Drive bị xóa ngay.
 * Chỉ thầy gọi được (kiểm phiên đăng nhập Supabase ở máy chủ).
 */
const HL_WORD_TOI_DA = 25 * 1024 * 1024;

function doiWordSangPdf(token, b64, ten) {
  sbLaThayTuToken_(token);
  if (typeof Drive === 'undefined') throw new Error('Máy chủ chưa bật Drive API. Thầy báo Claude giúp em.');
  const du = Utilities.base64Decode(String(b64 || ''));
  if (!du.length) throw new Error('File trống.');
  if (du.length > HL_WORD_TOI_DA) throw new Error('File Word lớn hơn 25 MB. Thầy xuất PDF từ Docs rồi thả file PDF nhé.');
  if (du[0] !== 0x50 || du[1] !== 0x4B) throw new Error('File này không phải Word (.docx). File .doc đời cũ thì thầy mở rồi lưu lại thành .docx nhé.');
  const tenTam = 'tam-hoc-lieu-' + String(ten || 'file').replace(/[^\w\- ]+/g, '').slice(0, 60);
  const blob = Utilities.newBlob(du, MimeType.MICROSOFT_WORD, tenTam + '.docx');
  let f;
  if (typeof Drive.Files.create === 'function') f = Drive.Files.create({ name: tenTam, mimeType: MimeType.GOOGLE_DOCS }, blob);
  else f = Drive.Files.insert({ title: tenTam, mimeType: MimeType.GOOGLE_DOCS }, blob, { convert: true });
  try {
    const pdf = DriveApp.getFileById(f.id).getAs(MimeType.PDF);
    return { pdf: Utilities.base64Encode(pdf.getBytes()) };
  } finally {
    try { DriveApp.getFileById(f.id).setTrashed(true); } catch (e) { /* bỏ qua */ }
  }
}
