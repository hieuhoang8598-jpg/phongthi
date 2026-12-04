/* ============================ GIỮ LỬA ============================
 * Củi, cấp lửa, chuỗi tuần, huy hiệu, lửa trại cả lớp.
 * Tất cả tính lại từ trang BaiNop mỗi lần học sinh đăng nhập / nộp bài,
 * nên thầy sửa điểm, xoá dòng... thì lần sau web tự tính lại cho đúng.
 */
const LUA = {
  MOC: [0, 100, 300, 700, 1500, 3000],
  TEN: ['Đốm lửa', 'Ngọn nến', 'Ngọn đuốc', 'Đống lửa', 'Lửa trại', 'Ngọn hải đăng'],
  CUI: { baiTap: 10, baiTapGioi: 5, speakingPart: 15, speakingFullMoiPart: 10, writingTask1: 20, writingTask2: 30, writingKhac: 20, tienBo: 10 },
  BAI_TAP_TOI_THIEU: 0.5,  // bài tập phải đúng từ 50%
  BAI_TAP_GIOI: 0.9,       // từ 90% được thưởng thêm
  TU_TOI_THIEU: { 'Task 1': 150, 'Task 2': 250, khac: 80 },
  NOI_TOI_THIEU_GIAY: 30,  // Speaking mỗi phần phải nói từ 30 giây
  BAI_MOI_TUAN: 3,
  // thưởng chuỗi: tuần giữ lửa thứ n được DAU + BUOC × (n − 1) củi, tối đa TOI_DA
  THUONG_CHUOI: { DAU: 10, BUOC: 5, TOI_DA: 30 },
  // khiên: cứ giữ đủ MOI tuần thì được 1 khiên (giữ tối đa TOI_DA); tuần hụt bài, khiên tự giữ chuỗi
  KHIEN: { MOI: 4, TOI_DA: 2 },
  TY_LE_THAM_GIA: 1, // lửa trại: tỷ lệ học viên của lớp phải nộp ít nhất 1 bài trong tuần (1 = 100%)
  NGAY_NGUOI: 7,
  SHEET_TRAI: 'LuaTrai',
  // Huy hiệu: [mã, tên, cách nhận, nhóm, chỉ số, ngưỡng]
  // chỉ số: tong (bài được tính củi), w2 (Writing Task 2 / Full), sp (Speaking), full (Full test),
  //         btGioi (bài tập đúng từ 90%), chuoi (chuỗi tuần dài nhất), tienBo (lần được thưởng tiến bộ), cap (cấp lửa)
  HUY_HIEU: [
    ['dau-tien', 'Bài đầu tiên', 'Nộp bài đầu tiên được tính củi', 'Khởi đầu', 'tong', 1],
    ['cham-chi', 'Chăm như ong', 'Nộp 10 bài được tính củi', 'Khởi đầu', 'tong', 10],
    ['ong-tho', 'Ong thợ', 'Nộp 50 bài được tính củi', 'Khởi đầu', 'tong', 50],
    ['task-2', 'Chiến binh Task 2', 'Nộp 5 bài Writing Task 2 (hoặc Full test)', 'Kỹ năng', 'w2', 5],
    ['speaking', 'Giọng nói tự tin', 'Nộp 5 bài Speaking', 'Kỹ năng', 'sp', 5],
    ['full-test', 'Thử lửa Full test', 'Hoàn thành 1 Full test (Writing, Speaking, Reading hoặc Listening)', 'Kỹ năng', 'full', 1],
    ['ngu-phap', 'Ngữ pháp vững', '10 bài tập đúng từ 90% trở lên', 'Kỹ năng', 'btGioi', 10],
    ['ben-bi', 'Giữ lửa bền bỉ', 'Giữ lửa 4 tuần liền', 'Bền bỉ', 'chuoi', 4],
    ['lua-khong-tat', 'Lửa không tắt', 'Giữ lửa 12 tuần liền', 'Bền bỉ', 'chuoi', 12],
    ['but-pha', 'Bứt phá', 'Lần đầu được thầy chấm cao hơn bài trước cùng dạng', 'Tiến bộ', 'tienBo', 1],
    ['len-doc', 'Lên dốc', '5 lần được thưởng tiến bộ', 'Tiến bộ', 'tienBo', 5],
    ['dong-lua', 'Đống lửa đầu tiên', 'Đạt cấp 4 · Đống lửa (700 củi)', 'Cấp lửa', 'cap', 4],
    ['hai-dang', 'Ngọn hải đăng', 'Đạt cấp 6 · Ngọn hải đăng (3.000 củi)', 'Cấp lửa', 'cap', 6],
  ],
  SHEET_BANG: 'GiuLua',
  PHAN_THUONG_MAC_DINH: 'Cả lớp đạt mục tiêu, thầy có quà cho cả lớp.',
};
HEADERS.LuaTrai = ['Lop', 'MucTieu', 'PhanThuong', 'TyLeThamGia'];
HEADERS.GiuLua = ['MaHS', 'HoTen', 'Lop', 'Cui', 'Cap', 'TenCap', 'ChuoiTuan', 'Khien', 'BaiTuanNay', 'TongBaiTinhCui', 'LanCuoi', 'Nguoi', 'CapNhat'];

/** Ngọn lửa của một học sinh (kèm lửa trại của lớp). */
function lua_(hs) {
  const tat = docNopLua_();
  const ket = tinhLua_(tat.filter(function (r) { return r.ma === hs.maHS.toUpperCase(); }), Date.now());
  ket.lop = luaTrai_(tat, hs, ket);
  return ket;
}

function docNopLua_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(CONFIG.SHEET_BAI);
  if (!sh || sh.getLastRow() < 2) return [];
  const vals = sh.getDataRange().getValues();
  const hdr = vals.shift().map(String);
  const c = function (h) { return hdr.indexOf(h); };
  const i = { t: c('ThoiGianNop'), ma: c('MaHS'), lop: c('Lop'), de: c('MaDe'), loai: c('Loai'), phan: c('Phan'), kq: c('SoTu_ThoiLuong'), diem: c('Diem') };
  const g = function (r, k) { return i[k] < 0 ? '' : r[i[k]]; };
  return vals.map(function (r) {
    return { t: thoiGian_(g(r, 't')), ma: norm_(g(r, 'ma')).toUpperCase(), lop: norm_(g(r, 'lop')).toLowerCase(), maDe: norm_(g(r, 'de')),
      loai: norm_(g(r, 'loai')), phan: norm_(g(r, 'phan')), kq: norm_(g(r, 'kq')), diem: norm_(g(r, 'diem')) };
  }).filter(function (r) { return r.ma && r.t; });
}

function thoiGian_(v) {
  if (v instanceof Date) return v.getTime();
  const m = String(v || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (!m) return 0;
  return Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0) - 7, +(m[5] || 0)); // giờ Việt Nam
}

/** Phần tính thuần tuý (không gọi Google) để dễ kiểm tra. rows: bài nộp của MỘT học sinh. */
function tinhLua_(rows, now) {
  rows = rows.slice().sort(function (a, b) { return a.t - b.t; });
  const C = LUA.CUI;
  const tot = {}, diemNhom = {};
  let cui = 0, tong = 0, w2 = 0, sp = 0, lanCuoi = 0;
  const demTuan = {}, thu3 = {}, suKien = [], D = { tong: 0, w2: 0, sp: 0, full: 0, btGioi: 0, tienBo: 0 }, LUC = {}, capLuc = {};
  const ghi = function (k, t) { const v = D[k]; (LUC[k] = LUC[k] || {})[v] = LUC[k][v] || t; };
  const chiTiet = rows.map(function (r) {
    const x = cuiCoBan_(r);
    const lan = tot[r.maDe];
    let duoc = 0, lyDo = x.lyDo;
    if (x.cui > 0) {
      if (!lan) { duoc = x.cui; tot[r.maDe] = { diem: x.diem }; }
      else if (x.diem != null && lan.diem != null && x.diem > lan.diem) {
        duoc = Math.floor(x.cui / 2); lyDo = 'Làm lại, điểm cao hơn lần trước nên được nửa số củi.'; lan.diem = x.diem;
      } else {
        lyDo = x.diem == null && r.loai !== 'Bài tập' && !laNL_(r.loai)
          ? 'Bài làm lại: thầy chấm xong, nếu điểm cao hơn lần trước em sẽ được thêm nửa số củi.'
          : 'Bài làm lại chưa cao điểm hơn lần trước nên chưa được thêm củi.';
      }
    }
    // tiến bộ: bài thầy chấm (Writing / Speaking) cao điểm hơn bài chấm trước cùng dạng
    let thuong = 0;
    const band = r.loai === 'Bài tập' || (laNL_(r.loai) && !/^full/i.test(r.phan)) ? null : soDiem_(r.diem);
    if (band != null) {
      const k = r.loai + '|' + (r.loai === 'Writing' ? r.phan : laNL_(r.loai) ? 'full' : '');
      if (diemNhom[k] != null && band > diemNhom[k] && duoc > 0) thuong = C.tienBo;
      diemNhom[k] = diemNhom[k] == null ? band : Math.max(diemNhom[k], band);
    }
    const tinh = duoc > 0 && r.loai !== SO_TU.LOAI; // củi sổ từ không tính là một bài nộp (chuỗi tuần, lửa trại)
    if (tinh) {
      tong++; lanCuoi = r.t;
      const wk = tuan_(r.t); demTuan[wk] = (demTuan[wk] || 0) + 1;
      if (demTuan[wk] === LUA.BAI_MOI_TUAN) thu3[wk] = r.t;
      if (r.loai === 'Writing' && /task 2|full/i.test(r.phan)) w2++;
      if (r.loai === 'Speaking') sp++;
      D.tong = tong; ghi('tong', r.t); D.w2 = w2; ghi('w2', r.t); D.sp = sp; ghi('sp', r.t);
      if (/^full/i.test(r.phan)) { D.full++; ghi('full', r.t); }
      if (r.loai === 'Bài tập' && x.diem != null && x.diem >= LUA.BAI_TAP_GIOI) { D.btGioi++; ghi('btGioi', r.t); }
    }
    if (thuong) { D.tienBo++; ghi('tienBo', r.t); }
    cui += duoc + thuong;
    if (duoc + thuong) suKien.push({ t: r.t, d: duoc + thuong });
    return { maDe: r.maDe, cui: duoc + thuong, lyDo: tinh ? (thuong ? 'Có thưởng tiến bộ +' + thuong + ' củi.' : '') : lyDo };
  });

  // chuỗi tuần
  const nay = tuan_(now), du = function (w) { return (demTuan[w] || 0) >= LUA.BAI_MOI_TUAN; };
  const TC = LUA.THUONG_CHUOI, KH = LUA.KHIEN;
  const thuongTuan = function (n) { return Math.min(TC.TOI_DA, TC.DAU + TC.BUOC * (n - 1)); };
  let chuoi = 0, chuoiMax = 0, khien = 0, demKhien = 0, cuiChuoi = 0, thuongTuanNay = 0;
  const chuoiLuc = {}, trangThaiTuan = {};
  const cacTuan = Object.keys(demTuan).map(Number);
  if (cacTuan.length) {
    for (let w = Math.min.apply(null, cacTuan); w <= nay; w++) {
      if (du(w)) {
        chuoi++; chuoiMax = Math.max(chuoiMax, chuoi);
        if (!chuoiLuc[chuoi]) chuoiLuc[chuoi] = thu3[w];
        const th = thuongTuan(chuoi); cuiChuoi += th; suKien.push({ t: thu3[w], d: th });
        if (w === nay) thuongTuanNay = th;
        trangThaiTuan[w] = 'giu';
        if (++demKhien >= KH.MOI) { khien = Math.min(KH.TOI_DA, khien + 1); demKhien = 0; }
      } else if (w < nay) { // tuần đã kết thúc mà chưa đủ bài
        if (chuoi > 0 && khien > 0) { khien--; trangThaiTuan[w] = 'khien'; }
        else { chuoi = 0; demKhien = 0; trangThaiTuan[w] = 'hut'; }
      }
    }
  }
  cui += cuiChuoi;
  suKien.sort(function (a, b) { return a.t - b.t; });
  let cong = 0;
  suKien.forEach(function (e) { cong += e.d; for (let l = 1; l <= capCua_(cong); l++) if (!capLuc[l]) capLuc[l] = e.t; });
  const dauTuan = function (w) { return (w * 7 - 3) * 864e5 - 7 * 3600e3; };
  const lich = [];
  for (let k = 7; k >= 0; k--) {
    const w = nay - k;
    lich.push({ batDau: dauTuan(w), so: demTuan[w] || 0, giu: du(w), nay: k === 0, khien: trangThaiTuan[w] === 'khien' });
  }

  const cap = capCua_(cui);
  const nguoi = !!lanCuoi && now - lanCuoi >= LUA.NGAY_NGUOI * 864e5;
  const giaTri = function (k) { return k === 'chuoi' ? chuoiMax : k === 'cap' ? cap : D[k] || 0; };
  const lucDat = function (k, n) {
    if (k === 'chuoi') return chuoiLuc[n] || null;
    if (k === 'cap') return capLuc[n] || null;
    return (LUC[k] && LUC[k][n]) || null;
  };
  return {
    cui: cui, cap: cap, tenCap: LUA.TEN[cap - 1], moc: LUA.MOC, ten: LUA.TEN,
    tongBai: tong, chuoi: chuoi, chuoiMax: chuoiMax, tuanNay: demTuan[nay] || 0, moiTuan: LUA.BAI_MOI_TUAN,
    khien: khien, khienToiDa: KH.TOI_DA, khienMoi: KH.MOI, demKhien: demKhien, cuiChuoi: cuiChuoi,
    thuongTuanNay: thuongTuanNay, thuongTuanToi: thuongTuan(chuoi + 1),
    nguoi: nguoi, lanCuoi: lanCuoi || null,
    huyHieu: LUA.HUY_HIEU.map(function (h) {
      const v = giaTri(h[4]), co = v >= h[5];
      return { ma: h[0], ten: h[1], moTa: h[2], nhom: h[3], co: co, dat: Math.min(v, h[5]), can: h[5], luc: co ? lucDat(h[4], h[5]) : null };
    }),
    lich: lich, hetTuan: dauTuan(nay + 1) - 1000,
    vua: chiTiet.length ? chiTiet[chiTiet.length - 1] : null,
    luat: { nl: { phan: NL_CFG.CUI_PHAN, full: NL_CFG.CUI_FULL, fullToiThieu: NL_CFG.FULL_TOI_THIEU }, thuongChuoi: TC, khien: KH, cui: C, baiTapToiThieu: LUA.BAI_TAP_TOI_THIEU, baiTapGioi: LUA.BAI_TAP_GIOI, tu: LUA.TU_TOI_THIEU, noiGiay: LUA.NOI_TOI_THIEU_GIAY, ngayNguoi: LUA.NGAY_NGUOI },
  };
}

/** Củi gốc của một bài (chưa xét làm lại). diem: điểm dùng để so khi làm lại. */
function cuiCoBan_(r) {
  const C = LUA.CUI, T = LUA.TU_TOI_THIEU;
  if (r.loai === 'Bài tập') {
    const m = r.kq.match(/([\d.,]+)\s*\/\s*([\d.,]+)\s*điểm/) || r.diem.match(/^([\d.,]+)\s*\/\s*([\d.,]+)$/);
    if (!m) return { cui: C.baiTap, diem: null, lyDo: '' };          // toàn phần thầy chấm
    const tl = soDiem_(m[1]) / (soDiem_(m[2]) || 1);
    if (tl < LUA.BAI_TAP_TOI_THIEU) return { cui: 0, diem: tl, lyDo: 'Bài tập cần đúng từ ' + Math.round(LUA.BAI_TAP_TOI_THIEU * 100) + '% mới được tính củi. Làm lại nhé!' };
    return { cui: C.baiTap + (tl >= LUA.BAI_TAP_GIOI ? C.baiTapGioi : 0), diem: tl, lyDo: '' };
  }
  if (laNL_(r.loai)) return cuiNL_(r);
  if (r.loai === KN_LOAI) return cuiKN_(r);
  if (r.loai === SO_TU.LOAI) return { cui: /^TU:TRA:/.test(r.maDe) ? SO_TU.CUI_TRA : SO_TU.CUI_ON, diem: null, lyDo: '' };
  const band = soDiem_(r.diem);
  const daCham = band != null; // thầy đã chấm = thầy công nhận bài → luôn được tính củi, bỏ qua số từ / thời lượng
  const choCham = ' Nếu thầy chấm bài này, em vẫn sẽ được củi.';
  if (r.loai === 'Writing') {
    const so = (r.kq.match(/\d+(?=\s*từ)/g) || []).map(Number);
    if (/^full/i.test(r.phan)) {
      const c = daCham ? C.writingTask1 + C.writingTask2 : (so[0] >= T['Task 1'] ? C.writingTask1 : 0) + (so[1] >= T['Task 2'] ? C.writingTask2 : 0);
      return { cui: c, diem: band, lyDo: c ? '' : 'Writing cần đủ số từ (Task 1 từ ' + T['Task 1'] + ', Task 2 từ ' + T['Task 2'] + ') mới được tính củi ngay.' + choCham };
    }
    const toiThieu = T[r.phan] || T.khac;
    const c = r.phan === 'Task 2' ? C.writingTask2 : r.phan === 'Task 1' ? C.writingTask1 : C.writingKhac;
    return daCham || (so[0] || 0) >= toiThieu ? { cui: c, diem: band, lyDo: '' }
      : { cui: 0, diem: band, lyDo: 'Bài viết cần từ ' + toiThieu + ' từ mới được tính củi ngay.' + choCham };
  }
  if (r.loai === 'Speaking') {
    const phan = r.kq.split('·').map(giayTu_);
    if (/^full/i.test(r.phan)) {
      const du = daCham ? Math.max(1, phan.filter(function (g) { return g > 0; }).length) : phan.filter(function (g) { return g >= LUA.NOI_TOI_THIEU_GIAY; }).length;
      return { cui: du * C.speakingFullMoiPart, diem: band, lyDo: du ? '' : 'Mỗi phần Speaking cần nói từ ' + LUA.NOI_TOI_THIEU_GIAY + ' giây mới được tính củi ngay.' + choCham };
    }
    return daCham || (phan[0] || 0) >= LUA.NOI_TOI_THIEU_GIAY ? { cui: C.speakingPart, diem: band, lyDo: '' }
      : { cui: 0, diem: band, lyDo: 'Bài nói cần từ ' + LUA.NOI_TOI_THIEU_GIAY + ' giây mới được tính củi ngay.' + choCham };
  }
  return { cui: 0, diem: null, lyDo: '' };
}

function giayTu_(s) {
  const p = String(s).match(/(\d+)\s*phút/), g = String(s).match(/(\d+)\s*giây/);
  return (p ? +p[1] * 60 : 0) + (g ? +g[1] : 0);
}
function soDiem_(s) {
  const m = String(s == null ? '' : s).match(/\d+(?:[.,]\d+)?/);
  return m ? parseFloat(m[0].replace(',', '.')) : null;
}
function capCua_(c) { let l = 1; LUA.MOC.forEach(function (m, i) { if (c >= m) l = i + 1; }); return l; }
function tuan_(ms) { return Math.floor((Math.floor((ms + 7 * 3600e3) / 864e5) + 3) / 7); } // tuần bắt đầu thứ Hai, giờ VN

/** Lửa trại cả lớp tuần này: đếm các bài được tính củi của mọi bạn cùng lớp. */
function luaTrai_(tat, hs, cuaEm) {
  const lop = norm_(hs.lop).toLowerCase();
  if (!lop) return null;
  const nay = tuan_(Date.now());
  const theoHS = {};
  tat.forEach(function (r) { if (r.lop === lop) (theoHS[r.ma] = theoHS[r.ma] || []).push(r); });
  let daNop = 0;
  const gopTuan = {};
  Object.keys(theoHS).forEach(function (ma) {
    const rs = theoHS[ma].slice().sort(function (a, b) { return a.t - b.t; });
    const kq = tinhLua_(rs, Date.now());
    daNop += kq.tuanNay; gopTuan[ma] = kq.tuanNay;
  });
  // sĩ số lấy theo trang HocSinh
  const dsHS = readTable_(CONFIG.SHEET_HS).filter(function (x) { return norm_(x.MaHS) && norm_(x.Lop).toLowerCase() === lop; });
  const siSo = Math.max(1, dsHS.length);
  const thamGia = dsHS.filter(function (x) { return (gopTuan[norm_(x.MaHS).toUpperCase()] || 0) > 0; }).length;
  let mucTieu = 0, thuong = '', tyLe = LUA.TY_LE_THAM_GIA;
  const sh = SpreadsheetApp.getActive().getSheetByName(LUA.SHEET_TRAI);
  if (sh && sh.getLastRow() > 1) {
    const r = readTable_(LUA.SHEET_TRAI).find(function (x) { return norm_(x.Lop).toLowerCase() === lop; });
    if (r) {
      mucTieu = Number(r.MucTieu) || 0; thuong = norm_(r.PhanThuong);
      const t = tyLe_(r.TyLeThamGia); if (t != null) tyLe = t;
    }
  }
  if (!mucTieu) mucTieu = Math.max(LUA.BAI_MOI_TUAN, siSo * LUA.BAI_MOI_TUAN);
  const canThamGia = Math.min(siSo, Math.ceil(siSo * tyLe - 1e-9));
  return { ten: hs.lop, daNop: daNop, mucTieu: mucTieu, phanThuong: thuong || LUA.PHAN_THUONG_MAC_DINH, gop: cuaEm.tuanNay, tuan: nay,
    siSo: siSo, thamGia: thamGia, canThamGia: canThamGia, tyLe: tyLe, dat: daNop >= mucTieu && thamGia >= canThamGia };
}
/** "80%", "0.8", "80" → 0.8 ; trống → null */
function tyLe_(v) {
  if (v === '' || v == null) return null;
  if (typeof v === 'number') return v > 1 ? v / 100 : v;
  const n = soDiem_(v); if (n == null) return null;
  return /%/.test(String(v)) || n > 1 ? Math.min(1, n / 100) : n;
}

/** Menu: bảng Giữ lửa cho thầy xem cả lớp. */
function capNhatBangLua() {
  const ss = SpreadsheetApp.getActive();
  const tat = docNopLua_();
  const now = Date.now();
  const rows = readTable_(CONFIG.SHEET_HS).filter(function (h) { return norm_(h.MaHS); }).map(function (h) {
    const ma = norm_(h.MaHS).toUpperCase();
    const k = tinhLua_(tat.filter(function (r) { return r.ma === ma; }), now);
    return [norm_(h.MaHS), norm_(h.HoTen), norm_(h.Lop), k.cui, k.cap, k.tenCap, k.chuoi, k.khien, k.tuanNay + '/' + k.moiTuan, k.tongBai,
      k.lanCuoi ? fmt_(new Date(k.lanCuoi), 'dd/MM/yyyy HH:mm') : '', k.nguoi ? 'Nguội' : '', fmt_(new Date(), 'dd/MM HH:mm')];
  });
  rows.sort(function (a, b) { return b[3] - a[3]; });
  const sh = ensureSheet_(ss, LUA.SHEET_BANG, HEADERS.GiuLua);
  ensureHeaders_(sh, HEADERS.GiuLua);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  sh.getRange('I:I').setNumberFormat('@');
  ss.setActiveSheet(sh);
}

function setupLua_(ss) {
  const sh = ensureSheet_(ss, LUA.SHEET_TRAI, HEADERS.LuaTrai);
  ensureHeaders_(sh, HEADERS.LuaTrai);
  if (sh.getLastRow() === 1) {
    const dem = {};
    readTable_(CONFIG.SHEET_HS).forEach(function (h) { const l = norm_(h.Lop); if (l) dem[l] = (dem[l] || 0) + 1; });
    const rows = Object.keys(dem).map(function (l) { return [l, dem[l] * LUA.BAI_MOI_TUAN, LUA.PHAN_THUONG_MAC_DINH, '100%']; });
    if (rows.length) sh.getRange(2, 1, rows.length, 4).setValues(rows);
    sh.setColumnWidth(3, 420);
  }
}

