/* ============================ MAIL XÁC NHẬN ============================
 * Thầy chốt một khách xong → Trang thầy hiện bản xem trước thư → bấm Gửi → web gọi hàm này.
 * Thư đi từ chính Gmail đang chạy Apps Script. Chỉ thầy gọi được (kiểm phiên đăng nhập Supabase).
 * LƯU Ý: thêm quyền gửi thư nên lần đầu Google sẽ hỏi cấp quyền lại cho Apps Script.
 */
var MAIL_TOI_DA = 30000; // cỡ nội dung thư, để lỡ tay không gửi cả quyển sách

/**
 * CHẠY HÀM NÀY MỘT LẦN để Google hỏi quyền gửi thư (Apps Script → chọn capQuyenMail → Chạy → Cho phép).
 * Hàm không gửi thư cho ai, chỉ hỏi Gmail hôm nay còn bao nhiêu lượt gửi.
 */
function capQuyenMail() {
  var con = MailApp.getRemainingDailyQuota();
  Logger.log('Đã cấp quyền gửi thư. Hôm nay còn gửi được ' + con + ' thư.');
  return con;
}

/** den: địa chỉ chính; cc: chuỗi địa chỉ ngăn bằng dấu phẩy (có thể để trống) */
function guiMail(token, den, cc, tieuDe, noiDung) {
  sbLaThayTuToken_(token);
  var to = String(den || '').trim();
  var ccs = String(cc || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  var hopLe = function (e) { return /^[^@\s,]+@[^@\s,]+\.[^@\s,]+$/.test(e); };
  if (!hopLe(to)) throw new Error('Địa chỉ người nhận chưa đúng dạng.');
  for (var i = 0; i < ccs.length; i++) if (!hopLe(ccs[i])) throw new Error('Địa chỉ CC "' + ccs[i] + '" chưa đúng dạng.');
  var td = String(tieuDe || '').trim();
  if (!td) throw new Error('Thư chưa có tiêu đề.');
  var html = String(noiDung || '');
  if (!html.trim()) throw new Error('Thư chưa có nội dung.');
  if (html.length > MAIL_TOI_DA) throw new Error('Nội dung thư dài quá, thầy rút ngắn giúp em.');
  var con = MailApp.getRemainingDailyQuota();
  if (con < 1) throw new Error('Hôm nay Gmail đã hết lượt gửi thư. Thầy gửi lại vào ngày mai nhé.');
  MailApp.sendEmail({
    to: to,
    cc: ccs.join(','),
    subject: td,
    htmlBody: html,
    body: html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n').replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim(),
    name: 'Lớp thầy Hiếu',
  });
  return { conLai: con - 1 };
}
