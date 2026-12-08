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
    (kq.boQua ? '\nBỏ qua ' + kq.boQua + ' em đã có email (quản lý trên Trang thầy)' : '') +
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
  // Em đã có email (thầy quản lý trên Trang thầy, đăng nhập bằng Google): không đụng tới nữa
  const daCoEmail = {};
  try { sbGoi_('get', '/rest/v1/hoc_sinh?select=ma_hs&email=not.is.null').forEach(function (x) { daCoEmail[x.ma_hs] = true; }); } catch (e) { /* chưa chạy SQL thêm cột email */ }
  const dsHS = [];
  hsRows.forEach(function (r) {
    const ma = norm_(r.MaHS).toUpperCase();
    if (daCoEmail[ma]) { kq.boQua = (kq.boQua || 0) + 1; return; }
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

/* ---------- Đẩy đề (2.4) ----------
 * Sau mỗi lần Đồng bộ Kho đề: đề mới / đã sửa / đổi tick "Mo" được đẩy lên bảng de (phần học viên xem)
 * và de_dap_an (đáp án, transcript, toàn bộ đề gốc — chỉ máy chủ đọc). File đã xóa khỏi Kho đề → ẩn (mo = false).
 */
const SB_BAN_DE = 2; // 2: thêm audio trên R2 // tăng khi đổi cách đẩy đề → lần sau đẩy lại tất cả

function sbLoaiDe_(r) {
  const l = norm_(r.Loai);
  return l === 'Reading' || l === 'Listening' || l === KN_LOAI || laWS_(l) ? l : 'Bài tập';
}

/** Tách đề thành phần học viên xem (congKhai) và phần riêng (rieng). */
function sbTachDe_(r, bangKN) {
  const loai = sbLoaiDe_(r);
  if (loai === 'Bài tập') {
    const items = JSON.parse(r.Data || '[]');
    return { congKhai: { items: items.map(publicQ_) }, rieng: { items: items } };
  }
  const de = docCacheNL_(norm_(r.Cache));
  if (laWS_(loai)) {
    // ảnh đề → R2; gợi ý chấm chỉ nằm ở phần riêng (thầy / máy chủ)
    de.anhR2 = sbDayAnhR2_(de, norm_(r.FileId) + '-' + (Number(r.Modified) || 0));
    const xem = JSON.parse(JSON.stringify(de));
    delete xem.goiY; delete xem.loi;
    return { congKhai: { tomTat: tomTatWS_(de), de: xem }, rieng: { de: de } };
  }
  if (loai === KN_LOAI) {
    de.khoa = r.Khoa; de.maKho = norm_(r.MaDe); de.tenKho = norm_(r.Ten);
    const tt = tomTatKN_(de); tt.kyNang = tt.kyNang || kyNangKN_(norm_(r.MaDe) + ' ' + norm_(r.Ten) + ' ' + (de.ten || ''));
    return { congKhai: { tomTat: tt, de: deKN_(de) }, rieng: { de: de } };
  }
  const tt = ganKyNang_(tomTatNL_(de), bangKN, r.Khoa);
  if (de.loai === 'Listening') de.audioR2 = sbDayAudioR2_(de.audioId || []);
  const xem = JSON.parse(JSON.stringify(de));
  delete xem.dapAn; delete xem.loi;
  (xem.phan || []).forEach(function (p) { p.coTranscript = !!(p.transcript && p.transcript.length); delete p.transcript; });
  return { congKhai: { tomTat: tt, de: xem }, rieng: { de: de } };
}

function sbIso_(ms) { return Number(ms) ? new Date(Number(ms)).toISOString() : null; }

/** gioiHanMs: thời gian tối đa (còn lại thì lần Đồng bộ sau đẩy tiếp). Trả { day, an, conLai, loi[] } */
const SB_DA_GO = 'Đã gỡ khỏi Kho đề'; // ghi vào cột loi của đề trên Supabase (web mới đọc đúng chữ này)
function sbDayDe_(gioiHanMs) {
  const batDau = Date.now(), kq = { day: 0, an: 0, conLai: 0, loi: [] };
  const props = PropertiesService.getScriptProperties();
  const banDe = SB_BAN_DE + (sbR2Cfg_() ? '-r2' : ''); // vừa khai báo R2 → đẩy lại cả kho để chép audio
  const dayHet = props.getProperty('SB_BAN_DE') !== banDe;
  const tren = {};
  sbGoi_('get', '/rest/v1/de?select=' + encodeURIComponent('id,ma_de,khoa,file_id,file_sua_luc,mo,loi,nhom,ten,so_cau,ma_cu,ids:noi_dung->de->audioId,r2:noi_dung->de->audioR2') + '&limit=5000')
    .forEach(function (d) { tren[d.ma_de + '|' + d.khoa] = d; });

  const daCo = {};
  let bangKN = null;
  readTable_(CONFIG.SHEET_KHO).forEach(function (r) {
    const ma = norm_(r.MaDe), khoa = norm_(r.Khoa);
    if (!ma || !khoa) return;
    const k = ma + '|' + khoa;
    if (daCo[k]) return; // trùng mã: chỉ dòng trên cùng (giống web cũ)
    daCo[k] = 1;
    const loai = sbLoaiDe_(r), soCau = Number(r.SoCau) || 0;
    const dong = {
      ma_de: ma, khoa: khoa, loai: loai, nhom: norm_(r.Nhom) || 'Bài về nhà', ten: norm_(r.Ten), so_cau: soCau,
      mo: laTrue_(r.Mo) && soCau > 0, file_id: norm_(r.FileId), file_sua_luc: sbIso_(r.Modified),
      loi: norm_(r.Loi), ma_cu: dsMaCu_(r.MaCu), cap_nhat: new Date().toISOString(),
    };
    const cu = tren[k];
    // đề thầy đã "Tải đề lên" trên web mới (file_id tai/goc/…): bản trên web được ưu tiên, bỏ qua file cùng mã trên Drive
    if (cu && /^tai\//.test(cu.file_id || '')) { kq.loi.push(ma + ' (' + khoa + '): đã tải lên trên web mới, bỏ qua file trên Drive.'); return; }
    // Mở / Đóng đề: thầy bật tắt trên Trang thầy (web mới) → giữ nguyên lựa chọn đó; chỉ đề mới mới lấy theo cột Mo của Sheet
    // (đề từng bị gỡ khỏi Kho đề rồi thả lại → lấy lại theo cột Mo như đề mới)
    if (cu) dong.mo = (cu.loi === SB_DA_GO ? laTrue_(r.Mo) : !!cu.mo) && soCau > 0;
    // đề nghe còn file chưa có trên R2 (lần trước chép lỗi) → đẩy lại khi đã khai báo R2
    const thieuAudio = cu && loai === 'Listening' && sbR2Cfg_() && (cu.ids || []).some(function (id, i) { return id && !(cu.r2 || [])[i]; });
    const giongNhau = cu && !dayHet && !thieuAudio && cu.file_id === dong.file_id && cu.mo === dong.mo && cu.loi === dong.loi &&
      cu.nhom === dong.nhom && cu.ten === dong.ten && cu.so_cau === dong.so_cau &&
      String(cu.ma_cu || []) === String(dong.ma_cu) && (cu.file_sua_luc ? new Date(cu.file_sua_luc).getTime() : 0) === (Number(r.Modified) || 0);
    if (giongNhau) return;
    if (Date.now() - batDau > gioiHanMs || SB_DA_CHEP.byte > 120 * 1024 * 1024) { kq.conLai++; return; } // quá giờ / đã chép nhiều audio → lượt sau đẩy tiếp
    try {
      let tach = { congKhai: {}, rieng: {} };
      if (soCau > 0) tach = sbTachDe_(r, bangKN || (bangKN = bangKyNang_()));
      dong.noi_dung = tach.congKhai;
      const ra = sbGoi_('post', '/rest/v1/de?on_conflict=ma_de,khoa&select=id', [dong],
        { Prefer: 'resolution=merge-duplicates,return=representation' });
      sbGoi_('post', '/rest/v1/de_dap_an?on_conflict=de_id', [{ de_id: ra[0].id, dap_an: tach.rieng }],
        { Prefer: 'resolution=merge-duplicates,return=minimal' });
      kq.day++;
    } catch (e) { kq.loi.push(ma + ' (' + khoa + '): ' + e.message); }
  });

  // file không còn trong Kho đề → ẩn + đánh dấu "Đã gỡ" (giữ lại vì bài nộp cũ còn trỏ tới; Trang thầy lọc riêng)
  Object.keys(tren).forEach(function (k) {
    const d = tren[k];
    if (daCo[k] || d.loi === SB_DA_GO || /^tai\//.test(d.file_id || '')) return; // đề tải lên trên web không nằm trên Drive
    try { sbGoi_('patch', '/rest/v1/de?id=eq.' + d.id, { mo: false, loi: SB_DA_GO }, { Prefer: 'return=minimal' }); kq.an++; }
    catch (e) { kq.loi.push(d.ma_de + ': ' + e.message); }
  });
  kq.loi = kq.loi.concat(SB_LOI_R2.splice(0));
  if (dayHet && !kq.conLai && !kq.loi.length) props.setProperty('SB_BAN_DE', banDe);
  return kq;
}

/** Gọi sau Đồng bộ Kho đề. Không có cấu hình Supabase → trả '' (Sheet thật không đổi gì). */
function sbDayDeNeuCo_(gioiHanMs) {
  if (!sbCoCauHinh_()) return '';
  try {
    const kq = sbDayDe_(gioiHanMs);
    return '\n\nSupabase: đẩy ' + kq.day + ' đề' + (kq.an ? ', ẩn ' + kq.an + ' đề đã xóa' : '') +
      (kq.conLai ? ', còn ' + kq.conLai + ' đề lần sau đẩy tiếp' : '') +
      (kq.loi.length ? '\nLỗi:\n' + kq.loi.slice(0, 10).join('\n') : '');
  } catch (e) { return '\n\nSupabase: lỗi ' + e.message; }
}

/** Menu: chỉ đẩy đề (không đọc lại Kho đề) */
function sbDayDe() {
  const msg = sbDayDeNeuCo_(300000);
  SpreadsheetApp.getUi().alert('Supabase · đẩy đề', msg.trim() || 'Sheet này chưa khai báo Supabase.', SpreadsheetApp.getUi().ButtonSet.OK);
}

/* ---------- Audio lên Cloudflare R2 (2.6) ----------
 * Cần Thuộc tính tập lệnh R2_URL (địa chỉ máy chủ tệp) và R2_KHOA_DAY (thầy tự đặt, trùng GitHub Secrets).
 * Trả danh sách khóa R2 cùng thứ tự với audioId ('' nếu chưa đẩy được).
 */
function sbR2Cfg_() {
  const p = PropertiesService.getScriptProperties();
  const url = norm_(p.getProperty('R2_URL')).replace(/\/+$/, ''), khoa = norm_(p.getProperty('R2_KHOA_DAY'));
  return url && khoa ? { url: url, khoa: khoa } : null;
}
const SB_DA_CHEP = { byte: 0 }; // dung lượng audio đã chép trong lượt này (giới hạn để không hết bộ nhớ)
const SB_LOI_R2 = []; // lỗi chép audio trong lượt đẩy này, hiện trong hộp Đồng bộ
function sbDayAudioR2_(ids) {
  const c = sbR2Cfg_();
  if (!c) return [];
  const daDay = {};
  return ids.map(function (id) {
    if (!id) return '';
    if (daDay[id] !== undefined) return daDay[id];
    let khoa = '';
    try {
      const f = DriveApp.getFileById(id);
      khoa = 'de/' + id + '-' + f.getLastUpdated().getTime() + '.mp3';
      const dau = { 'x-khoa-day': c.khoa };
      const hoi = UrlFetchApp.fetch(c.url + '/f/' + khoa, { method: 'get', headers: dau, muteHttpExceptions: true });
      const co = hoi.getResponseCode();
      if (co === 401) throw new Error('máy chủ tệp từ chối khóa: R2_KHOA_DAY trong Apps Script phải giống hệt GitHub Secrets');
      if (co !== 200 && co !== 404) throw new Error('máy chủ tệp báo ' + co + ': ' + hoi.getContentText().slice(0, 120));
      if (co === 404) {
        if (f.getSize() > 48 * 1024 * 1024) throw new Error('file audio lớn hơn 48 MB, thầy nén nhỏ lại giúp em');
        const blob = f.getBlob();
        SB_DA_CHEP.byte += f.getSize();
        const r = UrlFetchApp.fetch(c.url + '/f/' + khoa, { method: 'put', headers: dau, contentType: blob.getContentType() || 'audio/mpeg', payload: blob, muteHttpExceptions: true });
        if (r.getResponseCode() !== 200) throw new Error('máy chủ tệp báo ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 120));
      }
    } catch (e) { console.error('R2 ' + id + ': ' + e.message); SB_LOI_R2.push('Audio ' + id + ': ' + e.message); khoa = ''; }
    daDay[id] = khoa;
    return khoa;
  });
}

/* ---------- Web mới gọi Đồng bộ kho đề (nút trên Trang thầy) ---------- */
/** Kiểm phiên đăng nhập Supabase của người gọi là thầy (repo công khai: mọi kiểm tra quyền nằm ở máy chủ) */
function sbLaThayTuToken_(token) {
  token = norm_(token);
  if (!token) throw new Error('Thầy cần đăng nhập.');
  const c = sbCfg_();
  const r = UrlFetchApp.fetch(c.url + '/auth/v1/user', { headers: { apikey: c.key, Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Phiên đăng nhập đã hết. Thầy tải lại trang rồi đăng nhập lại nhé.');
  const id = JSON.parse(r.getContentText()).id;
  if (!/^[0-9a-f-]{36}$/.test(String(id)) || !sbGoi_('get', '/rest/v1/thay?select=email&user_id=eq.' + id).length) throw new Error('Chỉ thầy dùng được chức năng này.');
}
function sbDongBoTuWeb(token) {
  sbLaThayTuToken_(token);
  CacheService.getScriptCache().remove('dongbo');
  const kq = dongBo_(200000) || {};
  if (kq.conLai === -1) throw new Error('Đang có một lần đồng bộ khác chạy. Thầy đợi khoảng 1 phút rồi bấm lại nhé.');
  if (kq.conLai > 0) { try { henDongBoTiep_(); } catch (e) { console.error(e); } return { xong: false, conLai: kq.conLai }; }
  const sb = sbDayDe_(90000);
  if (sb.conLai) { try { henDongBoTiep_(); } catch (e) { console.error(e); } }
  const loiFile = readTable_(CONFIG.SHEET_KHO).filter(function (r) { return norm_(r.Loi); }).length;
  PropertiesService.getScriptProperties().setProperty('SB_DONG_BO_LUC', new Date().toISOString());
  return { xong: !sb.conLai, day: sb.day, an: sb.an, conLai: sb.conLai, loiFile: loiFile, loi: sb.loi.slice(0, 10) };
}
