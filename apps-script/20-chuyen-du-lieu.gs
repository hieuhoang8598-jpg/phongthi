/* ============================ 2.10 CHUYỂN DỮ LIỆU CŨ SANG SUPABASE ============================
 * Chạy trên Sheet thật (đã khai báo SUPABASE_URL / SUPABASE_SECRET_KEY): đọc LopHoc, HocSinh, BaiNop rồi đẩy thẳng lên Supabase.
 * Dữ liệu học viên đi thẳng từ Sheet sang Supabase, không qua chat / tài liệu.
 * - Chạy lại bao nhiêu lần cũng được: bài nộp khớp theo MaBai (dòng cũ chưa có MaBai thì tạo mã cố định từ giờ nộp + mã HS + mã đề).
 * - Không tạo tài khoản, không chuyển PIN: học viên đăng nhập bằng email Google thầy nhập trên Trang thầy.
 * - Học viên đã có email trên web mới (thầy đang quản lý ở Trang thầy) thì không bị ghi đè tên / lớp / khóa / trạng thái.
 * - Em có bài nộp nhưng không còn trong tab HocSinh → thêm vào với trạng thái "đã nghỉ" để giữ bài cũ.
 * - Bài Nghe / Đọc được nối với đề trên Supabase (nếu tìm thấy) để xem lại được trên web mới; bài khác giữ link Google Docs / Drive.
 */
const CDL = { LO: 400, HAN_MS: 280000 };

function sbKiemTraChuyenDuLieu() {
  const ui = SpreadsheetApp.getUi();
  const bc = cdlKiemTra_();
  ui.alert('Kiểm tra trước khi chuyển (chưa ghi gì lên Supabase)', bc.chu, ui.ButtonSet.OK);
}

function sbChuyenDuLieuCu() {
  const ui = SpreadsheetApp.getUi();
  const bc = cdlKiemTra_();
  if (ui.alert('Chuyển dữ liệu cũ sang Supabase?', bc.chu + '\n\nBấm OK để chuyển. Chạy lại lần nữa cũng không bị trùng.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  const kq = cdlChay_();
  ui.alert('Chuyển dữ liệu cũ', kq.chu, ui.ButtonSet.OK);
}

/* ---------- đọc Sheet ---------- */
function cdlDocBaiNop_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(CONFIG.SHEET_BAI);
  if (!sh || sh.getLastRow() < 2) return [];
  const rg = sh.getDataRange();
  const v = rg.getValues(), hien = rg.getDisplayValues(), giau = rg.getRichTextValues();
  const hdr = v[0].map(String), cLink = hdr.indexOf('LinkBai');
  const out = [];
  for (let i = 1; i < v.length; i++) {
    if (!v[i].some(function (c) { return c !== ''; })) continue;
    const o = { _dong: i + 1, _hien: {} };
    hdr.forEach(function (h, j) { o[h] = v[i][j]; o._hien[h] = hien[i][j]; });
    o._link = '';
    if (cLink > -1) {
      const rt = giau[i][cLink];
      o._link = (rt && (rt.getLinkUrl() || (rt.getRuns().map(function (r) { return r.getLinkUrl(); }).filter(Boolean)[0]))) || '';
    }
    out.push(o);
  }
  return out;
}
function cdlDocLop_() {
  const lop = {};
  try {
    readTable_('LopHoc').forEach(function (r) {
      const ma = norm_(r.Lop); if (!ma) return;
      lop[ma.toUpperCase()] = { ma: ma.toUpperCase(), khoa: dsKhoa_(r.Khoa)[0] || null, bat_dau: ngaySB_(r.BatDau), ket_thuc: ngaySB_(r.KetThuc),
        dang_hoc: norm_(r.TrangThai) !== 'Đã kết thúc', ghi_chu: norm_(r.GhiChu) };
    });
  } catch (e) { /* chưa có tab LopHoc */ }
  return lop;
}

/* ---------- đổi một dòng BaiNop sang bai_nop ---------- */
function cdlMaBai_(r) {
  const ma = norm_(r.MaBai);
  if (ma) return ma;
  const t = r.ThoiGianNop instanceof Date ? r.ThoiGianNop.getTime() : norm_(r.ThoiGianNop);
  const so = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, t + '|' + norm_(r.MaHS).toUpperCase() + '|' + norm_(r.MaDe), Utilities.Charset.UTF_8);
  return 'c' + so.slice(0, 4).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 7);
}
function cdlJson_(v) {
  if (v === '' || v == null) return null;
  if (typeof v === 'object' && !(v instanceof Date)) return v;
  const s = String(v).trim();
  if (!/^[\[{]/.test(s)) return null;
  try { return JSON.parse(s); } catch (e) { return null; }
}
function cdlGiay_(v) { // "12 phút 30 giây" / "12:30" / số giây
  if (typeof v === 'number') return Math.round(v);
  const s = norm_(v); if (!s) return null;
  let m = s.match(/(\d+)\s*phút(?:\s*(\d+)\s*giây)?/i); if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
  m = s.match(/^(\d+):(\d{1,2})$/); if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = s.match(/^(\d+)\s*giây$/i); if (m) return Number(m[1]);
  return null;
}
function cdlIso_(v) {
  if (v instanceof Date && !isNaN(v)) return v.toISOString();
  const d = v ? new Date(v) : null;
  return d && !isNaN(d) ? d.toISOString() : null;
}
const CDL_TRANG_THAI = ['Chưa chấm', 'Đang chấm', 'Đã chấm'];
function cdlDong_(r, timDe) {
  const loai = norm_(r.Loai) || 'Bài tập', maDe = norm_(r.MaDe), khoa = norm_(r.Khoa) || null;
  const nl = loai === 'Reading' || loai === 'Listening';
  const ct = cdlJson_(r.ChiTietDiem);
  return {
    ma_bai: cdlMaBai_(r), ma_hs: norm_(r.MaHS).toUpperCase(), lop: norm_(r.Lop) ? norm_(r.Lop).toUpperCase() : null, khoa: khoa,
    de_id: nl ? timDe(maDe, khoa) : null, ma_de: maDe || '(không rõ)', loai: loai, phan: norm_(r.Phan),
    nop_luc: cdlIso_(r.ThoiGianNop) || new Date(0).toISOString(), giay_lam: cdlGiay_(r.ThoiGianLam),
    ket_qua: norm_(r._hien.SoTu_ThoiLuong), trang_thai: CDL_TRANG_THAI.indexOf(norm_(r.TrangThai)) > -1 ? norm_(r.TrangThai) : (norm_(r.Diem) ? 'Đã chấm' : 'Chưa chấm'),
    diem: norm_(r._hien.Diem), nhan_xet: norm_(r.NhanXet),
    chi_tiet_diem: ct || (norm_(r.ChiTietDiem) ? { cu: norm_(r.ChiTietDiem) } : null),
    cham_luc: cdlIso_(r.NgayCham), da_xem: laTrue_(r.DaXem), dang_cau: cdlJson_(r.DangCau), tra_loi: cdlJson_(r.TraLoi),
    link_bai: r._link || '',
  };
}

/** Đếm số dòng một bảng trên Supabase (đọc tổng ở đầu trả về Content-Range) */
function cdlDem_(bang) {
  const c = sbCfg_();
  const r = UrlFetchApp.fetch(c.url + '/rest/v1/' + bang + '?select=*&limit=1', { headers: { apikey: c.key, Prefer: 'count=exact', Range: '0-0' }, muteHttpExceptions: true });
  const cr = String(r.getHeaders()['Content-Range'] || r.getHeaders()['content-range'] || '');
  return Number(cr.split('/')[1]) || 0;
}

/* ---------- kiểm tra (không ghi gì) ---------- */
function cdlKiemTra_() {
  const hs = readTable_(CONFIG.SHEET_HS).filter(function (r) { return norm_(r.MaHS); });
  const lop = cdlDocLop_(), bai = cdlDocBaiNop_();
  hs.forEach(function (r) { const m = norm_(r.Lop).toUpperCase(); if (m) lop[m] = lop[m] || 1; });
  bai.forEach(function (r) { const m = norm_(r.Lop).toUpperCase(); if (m) lop[m] = lop[m] || 1; });
  const maHS = {}, trungHS = [];
  hs.forEach(function (r) { const m = norm_(r.MaHS).toUpperCase(); if (maHS[m]) trungHS.push(m); maHS[m] = 1; });
  const ngoai = {}, maBai = {}, trungBai = [], theoLoai = {};
  let khongNgay = 0, khongMa = 0, coLink = 0;
  bai.forEach(function (r) {
    const m = norm_(r.MaHS).toUpperCase();
    if (!m) { khongMa++; return; }
    if (!maHS[m]) ngoai[m] = 1;
    const mb = cdlMaBai_(r); if (maBai[mb]) trungBai.push('dòng ' + r._dong); maBai[mb] = 1;
    if (!cdlIso_(r.ThoiGianNop)) khongNgay++;
    if (r._link) coLink++;
    const l = norm_(r.Loai) || '(trống)'; theoLoai[l] = (theoLoai[l] || 0) + 1;
  });
  const dong = [
    'Lớp (tab LopHoc + lớp có trong HocSinh / BaiNop): ' + Object.keys(lop).length,
    'Học viên trong tab HocSinh: ' + hs.length + (trungHS.length ? ' · TRÙNG mã: ' + trungHS.slice(0, 10).join(', ') : ''),
    'Học viên chỉ có trong BaiNop (đã nghỉ, sẽ thêm với trạng thái đã nghỉ): ' + Object.keys(ngoai).length,
    'Bài nộp: ' + bai.length + ' · ' + Object.keys(theoLoai).map(function (k) { return k + ' ' + theoLoai[k]; }).join(' · '),
    'Bài có link Docs / Drive: ' + coLink,
  ];
  if (khongMa) dong.push('⚠ ' + khongMa + ' bài không có mã HS → bỏ qua');
  if (khongNgay) dong.push('⚠ ' + khongNgay + ' bài không đọc được giờ nộp → ghi là ngày 01/01/1970');
  if (trungBai.length) dong.push('⚠ ' + trungBai.length + ' bài trùng MaBai (chỉ giữ dòng sau): ' + trungBai.slice(0, 8).join(', '));
  let tren = '';
  try {
    if (sbCoCauHinh_()) {
      const dem = cdlDem_;
      tren = '\n\nĐang có trên Supabase: ' + dem('lop') + ' lớp · ' + dem('hoc_sinh') + ' học viên · ' + dem('bai_nop') + ' bài nộp · ' + dem('de') + ' đề.';
    } else tren = '\n\n⚠ Sheet này chưa khai báo Supabase (SUPABASE_URL, SUPABASE_SECRET_KEY) nên chưa chuyển được.';
  } catch (e) { tren = '\n\n⚠ Chưa đọc được Supabase: ' + e.message; }
  return { chu: dong.join('\n') + tren };
}

/* ---------- chuyển ---------- */
function cdlChay_() {
  const batDau = Date.now();
  if (!sbCoCauHinh_()) return { chu: 'Sheet này chưa khai báo Supabase (SUPABASE_URL, SUPABASE_SECRET_KEY trong Thuộc tính tập lệnh).' };
  const loi = [];
  const hsRows = readTable_(CONFIG.SHEET_HS).filter(function (r) { return norm_(r.MaHS); });
  const bai = cdlDocBaiNop_().filter(function (r) { return norm_(r.MaHS); });

  // 1. Lớp
  const lop = cdlDocLop_();
  const themLop = function (ma, khoa) { ma = norm_(ma).toUpperCase(); if (ma && !lop[ma]) lop[ma] = { ma: ma, khoa: khoa || null, bat_dau: null, ket_thuc: null, dang_hoc: true, ghi_chu: '' }; };
  hsRows.forEach(function (r) { themLop(r.Lop, dsKhoa_(r.Khoa)[0]); });
  bai.forEach(function (r) { themLop(r.Lop, norm_(r.Khoa)); });
  const dsLop = Object.keys(lop).map(function (k) { return lop[k]; });
  if (dsLop.length) sbGoi_('post', '/rest/v1/lop?on_conflict=ma', dsLop, { Prefer: 'resolution=merge-duplicates,return=minimal' });

  // 2. Học viên (không đụng em đã có email: thầy quản lý trên web)
  const daQuanLy = {};
  sbGoi_('get', '/rest/v1/hoc_sinh?select=ma_hs&email=not.is.null&limit=5000').forEach(function (x) { daQuanLy[x.ma_hs] = 1; });
  const hs = {};
  hsRows.forEach(function (r) {
    const ma = norm_(r.MaHS).toUpperCase();
    hs[ma] = { ma_hs: ma, ho_ten: norm_(r.HoTen) || ma, lop: norm_(r.Lop) ? norm_(r.Lop).toUpperCase() : null, khoa: dsKhoa_(r.Khoa), dang_hoc: true };
  });
  bai.forEach(function (r) { // em đã nghỉ: chỉ còn trong BaiNop
    const ma = norm_(r.MaHS).toUpperCase();
    if (!hs[ma]) hs[ma] = { ma_hs: ma, ho_ten: norm_(r.HoTen) || ma, lop: norm_(r.Lop) ? norm_(r.Lop).toUpperCase() : null, khoa: norm_(r.Khoa) ? [norm_(r.Khoa)] : [], dang_hoc: false };
  });
  const dsHS = Object.keys(hs).filter(function (m) { return !daQuanLy[m]; }).map(function (m) { return hs[m]; });
  for (let i = 0; i < dsHS.length; i += CDL.LO) sbGoi_('post', '/rest/v1/hoc_sinh?on_conflict=ma_hs', dsHS.slice(i, i + CDL.LO), { Prefer: 'resolution=merge-duplicates,return=minimal' });

  // 3. Bài nộp: nối đề Nghe / Đọc trên Supabase để xem lại được
  const de = {};
  sbGoi_('get', '/rest/v1/de?select=id,ma_de,khoa,ma_cu&limit=5000').forEach(function (d) {
    de[d.ma_de + '|' + d.khoa] = d.id;
    (d.ma_cu || []).forEach(function (c) { if (!de[c + '|' + d.khoa]) de[c + '|' + d.khoa] = d.id; });
  });
  const timDe = function (maDe, khoa) { const goc = String(maDe || '').split('/')[0]; return de[goc + '|' + khoa] || null; };
  const theoMa = {};
  bai.forEach(function (r) { const d = cdlDong_(r, timDe); theoMa[d.ma_bai] = d; }); // trùng MaBai: giữ dòng sau
  const dsBai = Object.keys(theoMa).map(function (k) { return theoMa[k]; });
  let day = 0, xong = true;
  for (let i = 0; i < dsBai.length; i += CDL.LO) {
    if (Date.now() - batDau > CDL.HAN_MS) { xong = false; break; }
    const lo = dsBai.slice(i, i + CDL.LO);
    try { sbGoi_('post', '/rest/v1/bai_nop?on_conflict=ma_bai', lo, { Prefer: 'resolution=merge-duplicates,return=minimal' }); day += lo.length; }
    catch (e) { loi.push('Bài ' + (i + 1) + '–' + (i + lo.length) + ': ' + e.message.slice(0, 200)); }
  }

  // 4. Đối chiếu: các mã bài vừa đẩy có đủ trên Supabase chưa
  let thay = 0;
  if (!loi.length) {
    const ma = dsBai.slice(0, day).map(function (d) { return d.ma_bai; });
    for (let i = 0; i < ma.length && Date.now() - batDau < CDL.HAN_MS + 15000; i += 150) {
      const q = ma.slice(i, i + 150).map(function (m) { return '"' + m.replace(/"/g, '') + '"'; }).join(',');
      thay += sbGoi_('get', '/rest/v1/bai_nop?select=ma_bai&ma_bai=in.' + encodeURIComponent('(' + q + ')')).length;
    }
  }
  const noiDe = dsBai.filter(function (d) { return d.de_id; }).length;
  const chu = [
    'Lớp: ' + dsLop.length,
    'Học viên: ' + dsHS.length + (Object.keys(daQuanLy).length ? ' (bỏ qua ' + Object.keys(daQuanLy).length + ' em đã có email trên web mới)' : ''),
    'Bài nộp: đã đẩy ' + day + '/' + dsBai.length + (loi.length ? '' : ' · đối chiếu trên Supabase: có ' + thay + '/' + day),
    'Bài Nghe / Đọc nối được với đề (xem lại được trên web mới): ' + noiDe,
    xong ? '' : '⚠ Hết thời gian, bấm "Chuyển dữ liệu cũ" lần nữa để đẩy tiếp (không bị trùng).',
    loi.length ? '\nLỗi:\n' + loi.slice(0, 10).join('\n') : (xong && thay === day ? '\nĐủ, khớp.' : ''),
  ].filter(Boolean).join('\n');
  return { chu: chu };
}
