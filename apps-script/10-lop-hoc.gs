/* ============================ LỚP HỌC (thống kê cho thầy) ============================ */
HEADERS.LopHoc = ['Lop', 'Khoa', 'BatDau', 'KetThuc', 'TrangThai', 'GhiChu'];
function setupLopHoc_(ss) {
  const sh = ensureSheet_(ss, 'LopHoc', HEADERS.LopHoc);
  ensureHeaders_(sh, HEADERS.LopHoc);
  const co = {};
  if (sh.getLastRow() > 1) readTable_('LopHoc').forEach(function (r) { co[norm_(r.Lop).toLowerCase()] = 1; });
  // tự thêm các lớp đang có trong HocSinh (thầy sửa lại ngày bắt đầu / kết thúc)
  const moi = {};
  readTable_(CONFIG.SHEET_HS).forEach(function (h) {
    const l = norm_(h.Lop); if (!l || co[l.toLowerCase()] || moi[l]) return;
    moi[l] = dsKhoa_(h.Khoa)[0] || '';
  });
  const homNay = new Date(); homNay.setHours(0, 0, 0, 0);
  // ngày bắt đầu tạm = ngày nộp bài sớm nhất của lớp (nếu có), để bài đã nộp vẫn rơi vào tuần 1
  const som = {};
  if (Object.keys(moi).length) { const thuong = {}; Object.keys(moi).forEach(function (l) { thuong[l.toLowerCase()] = l; });
    docNopLua_().forEach(function (r) { const l = thuong[norm_(r.lop).toLowerCase()]; if (l && r.t && (!som[l] || r.t < som[l])) som[l] = r.t; }); }
  const rows = Object.keys(moi).map(function (l) {
    const bd = som[l] ? new Date(som[l]) : new Date(homNay); bd.setHours(0, 0, 0, 0);
    return [l, moi[l], bd, new Date(bd.getTime() + 12 * 7 * 864e5), 'Đang chạy', 'Thầy sửa ngày bắt đầu / kết thúc cho đúng'];
  });
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  sh.getRange('C:D').setNumberFormat('dd/MM/yyyy');
  datKiemTra_(sh, 'TrangThai', ['Đang chạy', 'Đã kết thúc']);
  datKiemTra_(sh, 'Khoa', CONFIG.KHOA);
}
/** Dữ liệu trang "Lớp học": mọi lớp trong LopHoc kèm học viên, bài nộp, củi, band, điểm thi */
function thayLop(ma, pin) {
  authThay_(ma, pin);
  const ss = SpreadsheetApp.getActive();
  // lớp mới thêm vào HocSinh mà chưa có trong LopHoc → tự thêm (trước đây chỉ thêm lúc tạo sheet lần đầu)
  const shLop = ss.getSheetByName('LopHoc');
  if (!shLop) setupLopHoc_(ss);
  else {
    const coLop = {}; readTable_('LopHoc').forEach(function (r) { coLop[norm_(r.Lop).toLowerCase()] = 1; });
    if (readTable_(CONFIG.SHEET_HS).some(function (h) { const l = norm_(h.Lop); return l && !coLop[l.toLowerCase()]; })) setupLopHoc_(ss);
  }
  const now = Date.now();
  const dsLop = readTable_('LopHoc').filter(function (r) { return norm_(r.Lop); });
  const hsAll = readTable_(CONFIG.SHEET_HS).filter(function (h) { return norm_(h.MaHS); });
  const tat = docNopLua_();
  const theoMa = {}; tat.forEach(function (r) { (theoMa[r.ma] = theoMa[r.ma] || []).push(r); });
  let thi = [];
  if (ss.getSheetByName('DiemThi')) thi = readTable_('DiemThi');
  const kho = readTable_(CONFIG.SHEET_KHO).filter(function (r) { return laTrue_(r.Mo) && Number(r.SoCau) > 0 && /về nhà/i.test(String(r.Nhom)); });
  let deBai = []; try { deBai = readTable_(CONFIG.SHEET_DE).filter(function (d) { return norm_(d.MaDe) && laTrue_(d.Mo) && /về nhà/i.test(String(d.Nhom)); }); } catch (e) { }
  const ngay = function (v) { return v instanceof Date ? v.getTime() : thoiGian_(v) || null; };
  const maCuMoi = bangMaCu_();
  const maGoc = function (m) { m = norm_(m); const i = m.indexOf('/'); m = i > -1 ? m.slice(0, i) : m; return maCuMoi[m] || m; };
  const bandKN = function (r) { // band đại diện kỹ năng của 1 bài (giống trang Tiến trình)
    const b = soDiem_(r.diem); if (b == null) return null;
    if (r.loai === 'Reading' || r.loai === 'Listening') return /^full/i.test(r.phan) && !/\//.test(String(r.diem)) ? b : null;
    if (r.loai === 'Writing') return /task 1/i.test(r.phan) ? null : b;
    if (r.loai === 'Speaking') return b;
    return null;
  };
  const KN = { Listening: 'L', Reading: 'R', Writing: 'W', Speaking: 'S' };
  const lamTron = function (x) { return Math.floor(x * 2 + 0.5) / 2; };
  return { lop: dsLop.map(function (l) {
    const ten = norm_(l.Lop), khoa = dsKhoa_(l.Khoa)[0] || norm_(l.Khoa);
    const bd = ngay(l.BatDau) || now, kt = ngay(l.KetThuc) || (bd + 12 * 7 * 864e5);
    const giao = kho.filter(function (r) { return !khoa || r.Khoa === khoa; }).map(function (r) { return { maDe: norm_(r.MaDe), ten: norm_(r.Ten) || norm_(r.MaDe) }; })
      .concat(deBai.filter(function (d) {
        const ks = dsKhoa_(d.Khoa); if (khoa && ks.length && ks.indexOf(khoa) === -1) return false;
        const lp = norm_(d.Lop); return !lp || lp.split(',').map(function (x) { return x.trim().toLowerCase(); }).indexOf(ten.toLowerCase()) > -1;
      }).map(function (d) { return { maDe: norm_(d.MaDe), ten: norm_(d.ChuDe) || (norm_(d.Loai) + ' ' + norm_(d.Phan)) }; }));
    const hs = hsAll.filter(function (h) { return norm_(h.Lop).toLowerCase() === ten.toLowerCase(); }).map(function (h) {
      const maU = norm_(h.MaHS).toUpperCase();
      const rs = (theoMa[maU] || []).slice().sort(function (a, b) { return a.t - b.t; });
      const k = tinhLua_(rs, now);
      const moi = {}, dau = {}, ovs = [];
      rs.forEach(function (r) {
        const v = bandKN(r), kn = KN[r.loai]; if (v == null || !kn) return;
        if (dau[kn] == null) dau[kn] = v; moi[kn] = v;
        if (['L', 'R', 'W', 'S'].every(function (x) { return moi[x] != null; })) ovs.push(lamTron((moi.L + moi.R + moi.W + moi.S) / 4));
      });
      const bai = rs.filter(function (r) { return r.loai !== SO_TU.LOAI; }).map(function (r) {
        let band = null, tl = null;
        if (r.loai === 'Writing' || r.loai === 'Speaking') band = soDiem_(r.diem);
        else if ((r.loai === 'Reading' || r.loai === 'Listening') && /^full/i.test(r.phan)) band = soDiem_(r.diem);
        else { const m = String(r.kq).match(/([\d.,]+)\s*\/\s*([\d.,]+)/) || String(r.diem).match(/([\d.,]+)\s*\/\s*([\d.,]+)/); if (m) tl = soDiem_(m[1]) / (soDiem_(m[2]) || 1); }
        return { maDe: maGoc(r.maDe), t: r.t, band: band, tl: tl, loai: r.loai };
      });
      const thiCua = function (ky) {
        const r = thi.find(function (x) { return norm_(x.MaHS).toUpperCase() === maU && norm_(x.KyThi) === ky && (!khoa || !norm_(x.Khoa) || norm_(x.Khoa) === khoa); });
        if (!r) return null;
        const o = { L: soDiem_(r.L), R: soDiem_(r.R), W: soDiem_(r.W), S: soDiem_(r.S) };
        o.O = ['L', 'R', 'W', 'S'].every(function (x) { return o[x] != null; }) ? lamTron((o.L + o.R + o.W + o.S) / 4) : null;
        return o;
      };
      return { maHS: norm_(h.MaHS), hoTen: norm_(h.HoTen), bai: bai,
        band: { L: moi.L, R: moi.R, W: moi.W, S: moi.S, O: ovs.length ? ovs[ovs.length - 1] : null },
        ovDau: ['L', 'R', 'W', 'S'].every(function (x) { return dau[x] != null; }) ? lamTron((dau.L + dau.R + dau.W + dau.S) / 4) : null,
        bandTruoc: ovs.length > 1 ? ovs[ovs.length - 2] : null,
        lua: { cui: k.cui, cap: k.cap, tenCap: k.tenCap, chuoi: k.chuoi, nguoi: k.nguoi },
        thi: { mid: thiCua('Mid term'), final: thiCua('Final test') } };
    });
    const choCham = hs.reduce(function (s, h) { return s + h.bai.filter(function (b) { return (b.loai === 'Writing' || b.loai === 'Speaking') && b.band == null; }).length; }, 0);
    let luaTrai = null;
    try { if (hs.length) { const t = luaTrai_(tat, { lop: ten }, { tuanNay: 0 }); luaTrai = t && { dat: t.dat, daNop: t.daNop, mucTieu: t.mucTieu, thamGia: t.thamGia }; } } catch (e) { }
    return { ten: ten, khoa: khoa, batDau: bd, ketThuc: kt, trangThai: /kết thúc/i.test(String(l.TrangThai)) ? 'Đã kết thúc' : 'Đang chạy', ghiChu: norm_(l.GhiChu), giao: giao, hs: hs, choCham: choCham, luaTrai: luaTrai };
  }) };
}
/** Bấm "Kết thúc lớp" trên web */
function thayKetThucLop(ma, pin, ten) {
  authThay_(ma, pin);
  const sh = SpreadsheetApp.getActive().getSheetByName('LopHoc');
  const hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const vals = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), hdr.length).getValues();
  const i = vals.findIndex(function (v) { return norm_(v[hdr.indexOf('Lop')]).toLowerCase() === norm_(ten).toLowerCase(); });
  if (i < 0) throw new Error('Không tìm thấy lớp ' + ten + ' trong trang LopHoc.');
  sh.getRange(i + 2, hdr.indexOf('TrangThai') + 1).setValue('Đã kết thúc');
  const ckt = hdr.indexOf('KetThuc');
  const kt = vals[i][ckt];
  if (!(kt instanceof Date) || kt.getTime() > Date.now()) sh.getRange(i + 2, ckt + 1).setValue(new Date());
  return thayLop(ma, pin);
}

