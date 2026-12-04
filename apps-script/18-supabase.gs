/* ============================ SUPABASE (web mới) ============================
 * Chỉ chạy khi Script Properties có SUPABASE_URL và SUPABASE_SECRET_KEY (thầy tự dán).
 * Sheet chưa khai báo → menu không hiện mục Supabase, mọi thứ như cũ.
 */

const SB = {
  MIEN_EMAIL: 'hv.lopthayhieu.invalid', // email giả cho học viên: hs001@hv.lopthayhieu.invalid (không gửi thư được)
  TIEN_TO_MK: 'lth-',                   // mật khẩu Supabase = 'lth-' + PIN (Supabase cần ≥ 6 ký tự); web ghép giống hệt
};

function sbCoCauHinh_() {
  try {
    const p = PropertiesService.getScriptProperties();
    return !!(p.getProperty('SUPABASE_URL') && p.getProperty('SUPABASE_SECRET_KEY'));
  } catch (e) { return false; }
}

function sbCfg_() {
  const p = PropertiesService.getScriptProperties();
  const url = norm_(p.getProperty('SUPABASE_URL')).replace(/\/+$/, '');
  const key = norm_(p.getProperty('SUPABASE_SECRET_KEY'));
  if (!url || !key) throw new Error('Thiếu SUPABASE_URL hoặc SUPABASE_SECRET_KEY trong Thuộc tính tập lệnh.');
  return { url: url, key: key };
}

/** Gọi Supabase bằng khóa bí mật. Trả JSON (hoặc null), lỗi thì ném ra kèm nội dung. */
function sbGoi_(method, path, body, them) {
  const c = sbCfg_();
  const headers = Object.assign({ apikey: c.key }, them || {}); // khóa sb_secret_… chỉ đặt ở apikey
  const opt = { method: method, headers: headers, muteHttpExceptions: true, contentType: 'application/json' };
  if (body !== undefined) opt.payload = JSON.stringify(body);
  const r = UrlFetchApp.fetch(c.url + path, opt);
  const code = r.getResponseCode(), text = r.getContentText();
  if (code >= 300) throw new Error('Supabase ' + method + ' ' + path.split('?')[0] + ' → ' + code + ': ' + text.slice(0, 300));
  return text ? JSON.parse(text) : null;
}

function sbEmailHS_(maHS) { return norm_(maHS).toLowerCase() + '@' + SB.MIEN_EMAIL; }
function sbMatKhau_(pin) { return SB.TIEN_TO_MK + norm_(pin); }

/** Mọi tài khoản đăng nhập hiện có: email → id */
function sbDsTaiKhoan_() {
  const out = {};
  for (let trang = 1; trang < 50; trang++) {
    const r = sbGoi_('get', '/auth/v1/admin/users?per_page=1000&page=' + trang);
    const ds = (r && r.users) || [];
    ds.forEach(function (u) { if (u.email) out[u.email.toLowerCase()] = u.id; });
    if (ds.length < 1000) break;
  }
  return out;
}

/** Menu: chép lớp + học viên lên Supabase, tạo / cập nhật tài khoản đăng nhập (mã + PIN). */
function sbDongBoHocSinh() {
  const ui = SpreadsheetApp.getUi();
  const kq = sbDongBoHocSinh_();
  ui.alert('Supabase · đồng bộ học viên',
    'Lớp: ' + kq.lop + '\nHọc viên: ' + kq.hs + ' (tạo mới ' + kq.moi + ', cập nhật ' + kq.cu + ')' +
    '\nTài khoản thầy mới tạo: ' + kq.thay +
    (kq.loi.length ? '\n\nLỗi:\n' + kq.loi.slice(0, 15).join('\n') : '\n\nKhông có lỗi.'),
    ui.ButtonSet.OK);
}

function sbDongBoHocSinh_() {
  const kq = { lop: 0, hs: 0, moi: 0, cu: 0, thay: 0, loi: [] };
  const hsRows = readTable_(CONFIG.SHEET_HS).filter(function (r) { return norm_(r.MaHS); });

  // 1. Lớp: từ tab LopHoc + mọi lớp đang có trong HocSinh
  const lop = {};
  try {
    readTable_('LopHoc').forEach(function (r) {
      const ma = norm_(r.Lop); if (!ma) return;
      const k = dsKhoa_(r.Khoa)[0] || null;
      lop[ma.toLowerCase()] = {
        ma: ma, khoa: k, bat_dau: ngaySB_(r.BatDau), ket_thuc: ngaySB_(r.KetThuc),
        dang_hoc: norm_(r.TrangThai) !== 'Đã kết thúc', ghi_chu: norm_(r.GhiChu),
      };
    });
  } catch (e) { /* chưa có tab LopHoc */ }
  hsRows.forEach(function (r) {
    const ma = norm_(r.Lop); if (!ma || lop[ma.toLowerCase()]) return;
    lop[ma.toLowerCase()] = { ma: ma, khoa: dsKhoa_(r.Khoa)[0] || null, bat_dau: null, ket_thuc: null, dang_hoc: true, ghi_chu: '' };
  });
  const dsLop = Object.keys(lop).map(function (k) { return lop[k]; });
  if (dsLop.length) sbGoi_('post', '/rest/v1/lop?on_conflict=ma', dsLop, { Prefer: 'resolution=merge-duplicates,return=minimal' });
  kq.lop = dsLop.length;

  // 2. Tài khoản đăng nhập học viên
  const taiKhoan = sbDsTaiKhoan_();
  const dsHS = [];
  hsRows.forEach(function (r) {
    const ma = norm_(r.MaHS).toUpperCase();
    const pin = norm_(r.PIN).split(',')[0].trim(); // nhiều PIN cách nhau dấu phẩy: dùng PIN đầu
    if (!pin) { kq.loi.push(ma + ': chưa có PIN'); return; }
    const email = sbEmailHS_(ma);
    try {
      let id = taiKhoan[email];
      if (id) {
        sbGoi_('put', '/auth/v1/admin/users/' + id, { password: sbMatKhau_(pin) });
        kq.cu++;
      } else {
        const u = sbGoi_('post', '/auth/v1/admin/users', {
          email: email, password: sbMatKhau_(pin), email_confirm: true, app_metadata: { vai: 'hoc_sinh', ma_hs: ma },
        });
        id = u.id; kq.moi++;
      }
      const lopHS = norm_(r.Lop);
      dsHS.push({ ma_hs: ma, user_id: id, ho_ten: norm_(r.HoTen) || ma, lop: lopHS ? lop[lopHS.toLowerCase()].ma : null,
        khoa: dsKhoa_(r.Khoa), dang_hoc: true });
    } catch (e) { kq.loi.push(ma + ': ' + e.message); }
  });
  if (dsHS.length) sbGoi_('post', '/rest/v1/hoc_sinh?on_conflict=ma_hs', dsHS, { Prefer: 'resolution=merge-duplicates,return=minimal' });
  kq.hs = dsHS.length;

  // 3. Thầy: Gmail trong bảng "thay" chưa có tài khoản → tạo sẵn để đăng nhập Google tự gắn vào
  try {
    sbGoi_('get', '/rest/v1/thay?select=email&user_id=is.null').forEach(function (t) {
      const email = norm_(t.email).toLowerCase();
      if (taiKhoan[email]) {
        sbGoi_('patch', '/rest/v1/thay?email=eq.' + encodeURIComponent(t.email), { user_id: taiKhoan[email] }, { Prefer: 'return=minimal' });
      } else {
        sbGoi_('post', '/auth/v1/admin/users', { email: email, email_confirm: true, app_metadata: { vai: 'thay' } });
      }
      kq.thay++;
    });
  } catch (e) { kq.loi.push('Tài khoản thầy: ' + e.message); }
  return kq;
}

function ngaySB_(v) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, CONFIG.MUI_GIO, 'yyyy-MM-dd');
  const m = norm_(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : null;
}
