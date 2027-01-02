// Kết nối Supabase: đăng nhập và đọc dữ liệu. Quyền xem dữ liệu do máy chủ quyết định (bảo mật theo dòng).
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { bangHan } from './han.js';
import { SB_URL, SB_KHOA, MIEN_EMAIL, TIEN_TO_MK, KHOA, R2_URL, APPS_SCRIPT_URL } from './cau-hinh.js';
import { dangXemNhu, emThayDe, emThayHocLieu, fetchChiXem, chanGhi } from './xem-nhu.js';

export const sb = createClient(SB_URL, SB_KHOA, {
  global: { fetch: fetchChiXem },
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'plb-moi-phien' },
});

function loiMang(e) {
  const m = String((e && e.message) || e || '');
  if (/fetch|network|Failed to fetch|Load failed/i.test(m)) return new Error('Không kết nối được máy chủ. Em kiểm tra mạng rồi thử lại nhé.');
  return e instanceof Error ? e : new Error(m);
}

export async function dangNhap(ma, pin) {
  ma = String(ma || '').trim(); pin = String(pin || '').trim();
  if (!ma || !pin) throw new Error('Em nhập đủ mã học sinh và mật khẩu nhé.');
  let r;
  try {
    r = await sb.auth.signInWithPassword({ email: ma.toLowerCase() + '@' + MIEN_EMAIL, password: TIEN_TO_MK + pin });
  } catch (e) { throw loiMang(e); }
  if (r.error) {
    if (r.error.status === 429) throw new Error('Em thử sai nhiều lần quá. Đợi vài phút rồi thử lại nhé.');
    if (r.error.status === 400) throw new Error('Mã học sinh hoặc mật khẩu chưa đúng. Em kiểm tra lại nhé.');
    throw loiMang(r.error);
  }
  return r.data.session;
}

export async function phienHienTai() {
  const { data } = await sb.auth.getSession();
  return data.session;
}

export async function dangXuat() { await sb.auth.signOut(); }

/** Thầy đọc được dữ liệu mọi em: khi xem như học viên thì chỉ lấy dòng của em đó */
const cuaEm = (q) => (dangXemNhu() ? q.eq('ma_hs', dangXemNhu().ma) : q);

async function chay(q) {
  let r;
  try { r = await q; } catch (e) { throw loiMang(e); }
  if (r.error) {
    if (r.error.code === 'PGRST301' || /JWT/i.test(r.error.message)) throw new Error('Phiên đăng nhập đã hết hạn. Em đăng nhập lại nhé.');
    throw loiMang(r.error);
  }
  return r.data;
}

/* Cột tóm tắt của đề.
   Sau khi chạy SQL 20261229000001 thì đọc cột `tom_tat` (nhỏ, nhanh).
   Chưa chạy SQL thì tự lùi về cách cũ (`noi_dung->tomTat`) để web vẫn chạy, chỉ là chậm. */
let COT_TT = 'tt:tom_tat';
async function voiTomTat(tao) {
  try { return await tao(COT_TT); } catch (e) {
    if (COT_TT !== 'tt:tom_tat') throw e;
    if (!/tom_tat/.test(String((e && e.message) || e))) throw e;
    COT_TT = 'tt:noi_dung->tomTat';
    return tao(COT_TT);
  }
}

export async function layHocSinh() {
  // chưa chạy SQL hành trình (cột mới chưa có) → đọc như cũ, web vẫn chạy
  const ds = await chay(cuaEm(sb.from('hoc_sinh').select('ma_hs, ho_ten, lop, khoa, muc_tieu, ngay_thi, anh, khoa_hoc_lieu, la_test')).limit(1))
    .catch(() => chay(cuaEm(sb.from('hoc_sinh').select('ma_hs, ho_ten, lop, khoa, muc_tieu, ngay_thi, anh, khoa_hoc_lieu')).limit(1)))
    .catch(() => chay(cuaEm(sb.from('hoc_sinh').select('ma_hs, ho_ten, lop, khoa, muc_tieu, ngay_thi, anh')).limit(1)))
    .catch(() => chay(cuaEm(sb.from('hoc_sinh').select('ma_hs, ho_ten, lop, khoa')).limit(1)));
  if (!ds.length) throw new Error('Tài khoản này chưa gắn với học viên nào. Em nhắn thầy nhé.');
  const h = ds[0];
  return { maHS: h.ma_hs, hoTen: h.ho_ten, lop: h.lop || '', khoa: h.khoa && h.khoa.length ? h.khoa : KHOA.slice(), khoaGoc: h.khoa || [],
    mucTieu: h.muc_tieu != null ? Number(h.muc_tieu) : null, ngayThi: h.ngay_thi || null, anh: h.anh || null, khoaHocLieu: h.khoa_hoc_lieu || [],
    laTest: !!h.la_test }; // tài khoản khách thi đầu vào
}

/* ---------- Hành trình học: mốc khóa + các lần thầy đánh giá ---------- */
export async function layKhoaHoc() {
  const ds = await chay(sb.from('khoa_hoc').select('ten, thu_tu, moc_band, moc_nen_tang').order('thu_tu'))
    .catch(() => chay(sb.from('khoa_hoc').select('ten, thu_tu').order('thu_tu')));
  return ds.map((k) => ({ ten: k.ten, thuTu: k.thu_tu, mocBand: k.moc_band != null ? Number(k.moc_band) : null, mocNenTang: k.moc_nen_tang != null ? Number(k.moc_nen_tang) : null }));
}
const soHoacNull = (x) => (x == null ? null : Number(x));
export const docDanhGia = (d) => ({ id: d.id, maHS: d.ma_hs, khoa: d.khoa, lan: d.lan, ngay: d.ngay, nhanXet: d.nhan_xet || '',
  l: soHoacNull(d.l), r: soHoacNull(d.r), w: soHoacNull(d.w), s: soHoacNull(d.s), overall: soHoacNull(d.overall),
  nguPhap: soHoacNull(d.ngu_phap), nguAm: soHoacNull(d.ngu_am), tuVung: soHoacNull(d.tu_vung) });
const COT_DG = 'id, ma_hs, khoa, lan, ngay, l, r, w, s, overall, ngu_phap, ngu_am, tu_vung, nhan_xet';
/** Các lần thầy đánh giá (học viên: chỉ của mình; thầy: truyền mã HS) */
export async function layDanhGia(maHS) {
  let q = sb.from('danh_gia').select(COT_DG).order('ngay', { ascending: true }).order('tao_luc', { ascending: true });
  if (maHS) q = q.eq('ma_hs', maHS);
  return (await chay(q)).map(docDanhGia);
}

/* ---------- Ảnh đại diện ---------- */
/** Đổi ảnh: 'google' | 'r2:anh/…' | 'chu:0'…'chu:5' → giá trị mới */
export async function doiAnh(kieu) {
  let r;
  try { r = await sb.rpc('doi_anh', { kieu }); } catch (e) { throw loiMang(e); }
  if (r.error) throw new Error(/[À-ỹ]/.test(r.error.message) ? r.error.message : 'Chưa đổi được ảnh. Em thử lại nhé.');
  return r.data;
}
/** Tải ảnh (đã thu nhỏ) lên máy chủ tệp → khóa R2 */
export async function taiAnh(blob) {
  chanGhi();
  if (!R2_URL) throw new Error('Máy chủ tệp chưa cài xong. Em báo thầy nhé.');
  let r;
  try {
    r = await fetch(R2_URL + '/anh', { method: 'POST', headers: { authorization: 'Bearer ' + await phienToken(), 'content-type': blob.type }, body: blob });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.loi || 'Chưa tải được ảnh lên. Em thử lại nhé.');
  return j.khoa;
}
/** Link xem ảnh đại diện lưu ở R2 → { khoa: url } */
export async function linkAnh(dsKhoa) {
  if (!dsKhoa.length || !R2_URL) return {};
  let r;
  try {
    r = await fetch(R2_URL + '/ky-anh', { method: 'POST', headers: { authorization: 'Bearer ' + await phienToken(), 'content-type': 'application/json' }, body: JSON.stringify({ khoa: dsKhoa }) });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => ({}));
  return r.ok ? j.links || {} : {};
}
/** Ảnh trong tài khoản Google đang đăng nhập (nếu có) */
export async function anhGoogle() {
  const { data } = await sb.auth.getUser().catch(() => ({ data: {} }));
  const m = (data && data.user && data.user.user_metadata) || {};
  const u = m.avatar_url || m.picture || '';
  return /^https:\/\//.test(u) ? u : null;
}

/** Danh sách đề (chỉ phần tóm tắt, không tải nội dung đề) */
export async function layDe() {
  const ds = await voiTomTat((c) => chay(sb.from('de')
    .select('id, ma_de, ma_cu, khoa, loai, nhom, ten, so_cau, thoi_gian, cap_nhat, mo, lop, bo_test, ' + c)
    .order('ma_de')));
  return ds.filter((d) => !dangXemNhu() || emThayDe(d)).map((d) => ({
    id: d.id, ma: d.ma_de, maCu: d.ma_cu || [], khoa: d.khoa, loai: d.loai, nhom: d.nhom, ten: d.ten || d.ma_de,
    soCau: d.so_cau, thoiGian: d.thoi_gian, capNhat: d.cap_nhat, tt: d.tt || null, boTest: d.bo_test || '',
  }));
}

export async function layBaiNop() {
  const doc = (cot) => chay(cuaEm(sb.from('bai_nop').select(cot)).order('nop_luc', { ascending: false }));
  const cot = 'ma_bai, ma_de, de_id, loai, phan, khoa, ket_qua, diem, trang_thai, nop_luc, cham_luc, da_xem, dang_cau, tl:tra_loi->trenLop->so';
  const ds = await doc(cot + ', han, loi:chi_tiet_diem->loi').catch(() => doc(cot + ', han')).catch(() => doc(cot)); // chưa chạy SQL hạn bài: đọc như cũ
  return ds.map((b) => ({
    maBai: b.ma_bai, maDe: b.ma_de, deId: b.de_id, loai: b.loai, phan: b.phan, khoa: b.khoa, ketQua: b.ket_qua,
    diem: b.diem, trangThai: b.trang_thai, nopLuc: new Date(b.nop_luc), chamLuc: b.cham_luc ? new Date(b.cham_luc) : null,
    daXem: b.da_xem, dangCau: b.dang_cau || null, han: b.han ? new Date(b.han) : null,
    loiViet: b.trang_thai === 'Đã chấm' && b.loi && typeof b.loi === 'object' ? b.loi : null,
    trenLop: b.tl != null ? Number(b.tl) || true : null, // bài viết trên lớp: số buổi
  }));
}
/** Em đã mở bài thầy chấm → tắt nhãn "Mới chấm" (lỗi thì thôi, lần sau mở lại) */
export async function daXemBai(maBai) { if (dangXemNhu()) return; try { await sb.rpc('da_xem_bai', { ds_ma_bai: [maBai] }); } catch (e) { } }
/** Hạn bài về nhà của một lớp (trống = lớp của em đang đăng nhập) → { [de_id]: { han, moLuc, buoi, suaTay, ma } }. Chưa chạy SQL hoặc lỗi → {} (web chạy như chưa có hạn). */
export async function layHan(lop) {
  if (dangXemNhu()) { lop = lop || dangXemNhu().lop; if (!lop) return {}; }
  try { return bangHan(await chay(sb.rpc('han_bai', lop ? { p_lop: lop } : {}))); } catch (e) { console.warn('han_bai', e); return {}; }
}

/** Lửa trại lớp: số bài tuần này của từng bạn cùng lớp (máy chủ chỉ trả tên + số bài) */
export async function layLuaTraiLop() {
  if (dangXemNhu()) return null; // máy chủ chỉ trả lửa trại cho chính học viên
  try { return await chay(sb.rpc('lua_trai_lop')); }
  catch (e) { console.warn('lua_trai_lop', e); return null; }
}

/** Link nghe có hạn (3 giờ) cho 1 file của đề, do máy chủ tệp cấp sau khi kiểm tra quyền */
export async function linkNghe(deId, khoa) {
  if (!R2_URL) throw new Error('Máy chủ tệp chưa cài xong. Em báo thầy nhé.');
  const { data } = await sb.auth.getSession();
  if (!data.session) throw new Error('Phiên đăng nhập đã hết. Em đăng nhập lại nhé.');
  let r;
  try {
    r = await fetch(R2_URL + '/ky', { method: 'POST', headers: { authorization: 'Bearer ' + data.session.access_token, 'content-type': 'application/json' }, body: JSON.stringify({ de_id: deId, khoa }) });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.loi || 'Chưa lấy được file nghe. Em thử lại nhé.');
  return j.url;
}

/** Gọi máy chủ chấm bài (Supabase Edge Function nop-bai) */
async function goiChamBai(body) {
  let r;
  try { r = await sb.functions.invoke('nop-bai', { body }); } catch (e) { throw loiMang(e); }
  if (r.error) {
    let loi = '';
    try { loi = (await r.error.context.json()).loi; } catch (e) { }
    throw new Error(loi || 'Không kết nối được máy chủ chấm bài. Em thử lại nhé, bài vẫn còn trên máy.');
  }
  return r.data;
}
/* ---------- Extra practice (bài tập ngắn, chấm ngay từng câu) ---------- */
/** Kiểm tra một câu → { kq, so } */
export const kiemCau = (deId, muc, n, traLoi, luot, onLai = false) => goiChamBai({ hanh_dong: 'kiem_cau', de_id: deId, muc, n, tra_loi: traLoi, luot, on_lai: onLai });
/** Xong một mức → { dung, tong, luc } */
export const xongMuc = (deId, muc, luot) => goiChamBai({ hanh_dong: 'xong_muc', de_id: deId, muc, luot });
/** Từ vựng: kiểm tra một câu (kieu 1 Nghĩa · 2 Ví dụ · 3 Điền từ) → { kq, so } */
export const kiemTu = (deId, n, kieu, traLoi, luot, onLai = false) => goiChamBai({ hanh_dong: 'kiem_tu', de_id: deId, n, kieu, tra_loi: traLoi, luot, on_lai: onLai });
/** Từ vựng: xong một bài kiểm tra → { dung, tong, luc } */
export const xongKT = (deId, luot) => goiChamBai({ hanh_dong: 'xong_kt', de_id: deId, luot });
/** Từng câu em đã kiểm tra của các bài (Từ vựng: muc = kiểu, cau = số thứ tự từ) */
export async function layLuyenCau(dsDeId) {
  if (!dsDeId.length) return [];
  try {
    const ds = await chay(cuaEm(sb.from('luyen_cau').select('de_id, muc, cau, dung, luc')).in('de_id', dsDeId).order('luc'));
    return ds.map((x) => ({ deId: x.de_id, muc: x.muc, cau: x.cau, dung: x.dung, luc: new Date(x.luc) }));
  } catch (e) { return []; }
}
/** Các lần xong một mức của em (chưa chạy SQL Extra practice thì trả rỗng) */
export async function layLuyenMuc() {
  try {
    const ds = await chay(cuaEm(sb.from('luyen_muc').select('de_id, chu_de, muc, dung, tong, luc')).order('luc'));
    return ds.map((l) => ({ deId: l.de_id, chuDe: l.chu_de, muc: l.muc, dung: l.dung, tong: l.tong, luc: new Date(l.luc) }));
  } catch (e) { return []; }
}
/** Sổ câu sai của em: [{ deId, muc, cau, lan, han: 'YYYY-MM-DD' }] */
export async function laySoCauSai() {
  try {
    const ds = await chay(cuaEm(sb.from('so_cau_sai').select('de_id, muc, cau, lan, han')).order('han'));
    return ds.map((x) => ({ deId: x.de_id, muc: x.muc, cau: x.cau, lan: x.lan, han: x.han }));
  } catch (e) { return []; }
}
/** Nội dung bài tập (phần học viên xem, không có đáp án) */
export async function taiDeBT(id) {
  const ds = await chay(sb.from('de').select('id, ma_de, ten, khoa, pub:noi_dung->de').eq('id', id).limit(1));
  if (!ds.length || !ds[0].pub) throw new Error('Bài này không còn mở. Em tải lại trang nhé.');
  return { ...ds[0].pub, id: ds[0].id, maKho: ds[0].ma_de, tenKho: ds[0].ten };
}

export const nopBaiNL = (deId, pv, traLoi, giayLam) => goiChamBai({ hanh_dong: 'nop', de_id: deId, pv, tra_loi: traLoi, giay_lam: giayLam });

/* ---------- Thi đầu vào: khách vào bằng mã dự thi ---------- */
async function goiThi(body, khongCanDangNhap) {
  let r;
  try { r = await sb.functions.invoke('thi-dau-vao', { body, ...(khongCanDangNhap ? { headers: { authorization: 'Bearer ' + SB_KHOA } } : {}) }); }
  catch (e) { throw loiMang(e); }
  if (r.error) {
    let loi = '';
    try { loi = (await r.error.context.json()).loi; } catch (e) { }
    throw new Error(loi || 'Không kết nối được máy chủ. Em thử lại nhé.');
  }
  return r.data;
}
/** Khách nhập mã dự thi → đổi lấy phiên đăng nhập tài khoản test → { boTest, khoa, tenKhach } */
export async function vaoBangMaThi(ma) {
  const d = await goiThi({ hanh_dong: 'doi_ma', ma }, true);
  const { error } = await sb.auth.verifyOtp({ token_hash: d.token_hash, type: 'magiclink' });
  if (error) throw new Error('Mã đúng nhưng chưa mở được bài test. Em thử lại sau ít phút nhé.');
  return { boTest: d.bo_test, khoa: d.khoa, tenKhach: d.ten_khach || '' };
}
/** Gắn tên + số điện thoại khách vào bài vừa nộp, để thầy biết bài của ai */
export const ganTenKhach = (maBai, ma, ten, sdt) => goiThi({ hanh_dong: 'gan_ten', ma_bai: maBai, ma, ten, sdt });
/** Thầy tạo mã dự thi */
export const taoMaThi = (boTest, khoa, tenKhach, ngay) => goiThi({ hanh_dong: 'tao_ma', bo_test: boTest, khoa, ten_khach: tenKhach, ngay });
export const xemBaiNL = (maBai) => goiChamBai({ hanh_dong: 'xem', ma_bai: maBai });

/** Nộp bài tập về nhà ngắn (chấm ngay) → kết quả giống khi xem lại */
export const nopBaiBT = (deId, traLoi, giayLam) => goiChamBai({ hanh_dong: 'nop_bt', de_id: deId, tra_loi: traLoi, giay_lam: giayLam });

/* ---------- Writing / Speaking ---------- */
/** Đề W/S đầy đủ (phần học viên xem) */
export async function taiDeWS(id) {
  const ds = await chay(sb.from('de').select('id, ma_de, ten, khoa, loai, de:noi_dung->de').eq('id', id).limit(1));
  if (!ds.length || !ds[0].de) throw new Error('Không mở được đề này, hoặc đề đã đóng.');
  const d = ds[0];
  return { ...d.de, id: d.id, maKho: d.ma_de, tenKho: d.ten || d.ma_de, khoa: d.khoa, loai: d.loai };
}
async function phienToken() {
  const { data } = await sb.auth.getSession();
  if (!data.session) throw new Error('Phiên đăng nhập đã hết. Em đăng nhập lại nhé.');
  return data.session.access_token;
}
/** Tải 1 bản ghi Speaking lên máy chủ tệp → khóa file */
export async function taiGhiAm(blob) {
  chanGhi();
  if (!R2_URL) throw new Error('Máy chủ tệp chưa cài xong. Em báo thầy nhé.');
  let r;
  try {
    r = await fetch(R2_URL + '/ghi', { method: 'POST', headers: { authorization: 'Bearer ' + await phienToken(), 'content-type': (blob.type || 'audio/webm').split(';')[0] }, body: blob });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.loi || 'Chưa tải được bản ghi lên. Em thử lại nhé.');
  return j.khoa;
}
/** Link nghe lại các bản ghi (của chính em, hoặc thầy) → { khoa: url } */
export async function linkGhiAm(dsKhoa) {
  if (!dsKhoa.length) return {};
  let r;
  try {
    r = await fetch(R2_URL + '/ky-ghi', { method: 'POST', headers: { authorization: 'Bearer ' + await phienToken(), 'content-type': 'application/json' }, body: JSON.stringify({ khoa: dsKhoa }) });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.loi || 'Chưa mở được bản ghi. Em thử lại nhé.');
  return j.links || {};
}
export const nopBaiWS = (deId, bai, giayLam) => goiChamBai({ hanh_dong: 'nop_ws', de_id: deId, bai, giay_lam: giayLam });

/* ---------- Thầy ---------- */
export async function laThay() {
  const ds = await chay(sb.from('thay').select('email, ten').limit(1));
  return ds[0] || null;
}
export async function dangNhapGoogle() {
  const den = location.origin + location.pathname;
  const r = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: den, queryParams: { prompt: 'select_account' } } });
  if (r.error) throw loiMang(r.error);
}
/** Bài Writing / Speaking (thầy xem tất cả) + tên học viên */
export async function layBaiCham() {
  const [bai, hs] = await Promise.all([
    (() => { const cot = 'ma_bai, ma_hs, lop, ma_de, de_id, loai, phan, ket_qua, trang_thai, diem, nop_luc, cham_luc, tl:tra_loi->trenLop->so, kh:tra_loi->khach', doc = (c) => chay(sb.from('bai_nop').select(c).in('loai', ['Writing', 'Speaking']).order('nop_luc', { ascending: false }).limit(300));
      return doc(cot + ', han').catch(() => doc(cot)); })(),
    chay(sb.from('hoc_sinh').select('ma_hs, ho_ten, lop')),
  ]);
  const ten = Object.fromEntries(hs.map((x) => [x.ma_hs, x]));
  // khách thi đầu vào: mọi bài mang chung mã TEST, tên thật nằm trong tra_loi.khach
  return bai.map((b) => ({ ...b, ho_ten: (b.kh && b.kh.ten) || (ten[b.ma_hs] || {}).ho_ten || b.ma_hs }));
}
export const xemBaiThay = (maBai) => goiChamBai({ hanh_dong: 'xem', ma_bai: maBai });
/* ---------- Thầy: bài viết trên lớp (nhập hộ em, chấm như homework) ---------- */
/** Lưu bài trên lớp của một em → { ma_bai }. Có maBai (bài chưa chấm) thì sửa bài đó. */
export const nopTrenLop = (d) => goiChamBai({ hanh_dong: 'nop_tren_lop', ...d });
/** Xóa một bài trên lớp (chỉ thầy; máy chủ chỉ cho xóa bài trên lớp) */
export const xoaTrenLop = (maBai) => goiChamBai({ hanh_dong: 'xoa_tren_lop', ma_bai: maBai });
/** Thầy xóa một bài nộp trùng (máy chủ chỉ cho xóa khi em còn bài nộp khác của đúng đề đó và bài này chưa chấm) */
export const xoaBaiTrung = (maBai) => goiChamBai({ hanh_dong: 'xoa_trung', ma_bai: maBai });
/** Bài trên lớp của một lớp (mới nhất trước): kèm số buổi và bài viết để sửa lại */
export async function layBaiTrenLop(lop) {
  const ds = await chay(sb.from('bai_nop').select('ma_bai, ma_hs, ma_de, phan, ket_qua, trang_thai, diem, nop_luc, tl:tra_loi->trenLop, viet:tra_loi->viet')
    .eq('lop', lop).eq('loai', 'Writing').is('de_id', null).not('tra_loi->trenLop', 'is', null).order('nop_luc', { ascending: false }).limit(1000));
  return ds.filter((b) => b.tl && b.tl.so);
}
/** Bài trên lớp của một em (mọi lớp em từng học) hoặc của tất cả học viên (bỏ trống maHS), buổi mới nhất trước. Không tải nội dung bài viết. */
export async function layTrenLopCua(maHS) {
  const ds = await docHet(() => {
    const q = sb.from('bai_nop').select('ma_bai, ma_hs, lop, phan, ket_qua, trang_thai, diem, nop_luc, ct:chi_tiet_diem, so:tra_loi->trenLop->so, ngay:tra_loi->trenLop->>ngay, ma:tra_loi->trenLop->>ma, ten:tra_loi->trenLop->>ten')
      .eq('loai', 'Writing').is('de_id', null).not('tra_loi->trenLop', 'is', null);
    return (maHS ? q.eq('ma_hs', maHS) : q).order('nop_luc', { ascending: false }).order('ma_bai');
  });
  const ngayVN = (t) => new Date(new Date(t).getTime() + 7 * 3600e3).toISOString().slice(0, 10);
  return ds.map((b) => ({ maBai: b.ma_bai, maHS: b.ma_hs, lop: b.lop, phan: b.phan, ketQua: b.ket_qua, daCham: b.trang_thai === 'Đã chấm', diem: b.diem || '',
    ct: b.ct && typeof b.ct === 'object' ? b.ct : {}, so: Number(b.so) || 0, ngay: b.ngay || '', ma: b.ma || '', ten: b.ten || '', xep: b.ngay || ngayVN(b.nop_luc) }))
    .sort((x, y) => (x.xep < y.xep ? 1 : x.xep > y.xep ? -1 : y.so - x.so));
}
/** Link xem ảnh đề của bài trên lớp (học viên chủ bài hoặc thầy) → { khóa: url } */
export async function linkAnhLop(maBai, dsKhoa) {
  if (!dsKhoa.length) return {};
  let r;
  try {
    r = await fetch(R2_URL + '/ky-lop', { method: 'POST', headers: { authorization: 'Bearer ' + await phienToken(), 'content-type': 'application/json' }, body: JSON.stringify({ ma_bai: maBai, khoa: dsKhoa }) });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.loi || 'Chưa mở được ảnh đề. Em thử lại nhé.');
  return j.links || {};
}
export const layGoiY = (deId) => goiChamBai({ hanh_dong: 'goi_y', de_id: deId });
export async function traBai(maBai, thay) {
  return chay(sb.from('bai_nop').update(thay).eq('ma_bai', maBai).select('ma_bai'));
}

/* ---------- Thầy: học viên, kho đề ---------- */
async function goiQuanLy(body) {
  let r;
  try { r = await sb.functions.invoke('quan-ly', { body }); } catch (e) { throw loiMang(e); }
  if (r.error) {
    let loi = '';
    try { loi = (await r.error.context.json()).loi; } catch (e) { }
    throw new Error(loi || 'Không kết nối được máy chủ. Thầy thử lại nhé.');
  }
  return r.data;
}
export const themHocVien = (d) => goiQuanLy({ hanh_dong: 'them_hs', ...d });
export const suaHocVien = (maHS, d) => goiQuanLy({ hanh_dong: 'sua_hs', ma_hs: maHS, ...d });
export const themLop = (ma, khoa) => goiQuanLy({ hanh_dong: 'them_lop', ma, khoa });
export async function layHocVienThay() {
  const [hs, lop, bai, lan] = await Promise.all([
    chay(sb.from('hoc_sinh').select('ma_hs, ho_ten, email, lop, khoa, dang_hoc, user_id, muc_tieu, ngay_thi, anh, khoa_hoc_lieu').order('ma_hs'))
      .catch(() => chay(sb.from('hoc_sinh').select('ma_hs, ho_ten, email, lop, khoa, dang_hoc, user_id, muc_tieu, ngay_thi, anh').order('ma_hs')))
      .catch(() => chay(sb.from('hoc_sinh').select('ma_hs, ho_ten, email, lop, khoa, dang_hoc, user_id').order('ma_hs'))),
    chay(sb.from('lop').select('ma, khoa, dang_hoc').order('ma')),
    layHet(() => sb.from('bai_nop').select('ma_hs, de_id').order('id')),
    chay(sb.rpc('lan_dang_nhap_cuoi')).catch(() => []),
  ]);
  const dem = {}, demDe = {};
  bai.forEach((b) => { dem[b.ma_hs] = (dem[b.ma_hs] || 0) + 1; if (b.de_id) (demDe[b.de_id] = demDe[b.de_id] || new Set()).add(b.ma_hs); });
  const vao = Object.fromEntries((lan || []).map((x) => [x.ma_hs, x.luc]));
  return { hs: hs.map((x) => ({ ...x, soBai: dem[x.ma_hs] || 0, vaoLuc: vao[x.ma_hs] || null })), lop, demDe };
}
export async function layDeThay() {
  return voiTomTat((c) => chay(sb.from('de').select('id, ma_de, ten, loai, khoa, nhom, lop, so_cau, mo, loi, cap_nhat, file_id, ' + c).order('cap_nhat', { ascending: false }).limit(2000)));
}
export async function suaDe(id, thay) {
  const r = await chay(sb.from('de').update(thay).eq('id', id).select('id'));
  if (!r.length) throw new Error('Không lưu được. Thầy kiểm tra đã đăng nhập đúng Gmail của thầy chưa.');
}
/** Nút Đồng bộ kho đề: Apps Script đọc Drive rồi đẩy thẳng lên Supabase */
export async function dongBoKhoDe() {
  const { data } = await sb.auth.getSession();
  if (!data.session) throw new Error('Phiên đăng nhập đã hết. Thầy đăng nhập lại nhé.');
  let r;
  try {
    r = await fetch(APPS_SCRIPT_URL, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'sbDongBoTuWeb', args: [data.session.access_token] }) });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => null);
  if (!j) throw new Error('Máy chủ đồng bộ không trả lời. Thầy thử lại sau ít phút nhé.');
  if (!j.ok) throw new Error(String(j.error || 'Đồng bộ chưa được.').replace(/\s*\[.*\]$/, ''));
  return j.data;
}

/** Học liệu: đổi file Word (.docx) sang PDF bằng Google Docs trên máy chủ Apps Script (chỉ thầy) */
export async function doiWordSangPdf(file) {
  const { data } = await sb.auth.getSession();
  if (!data.session) throw new Error('Phiên đăng nhập đã hết. Thầy đăng nhập lại nhé.');
  const b = new Uint8Array(await file.arrayBuffer());
  let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  let r;
  try {
    r = await fetch(APPS_SCRIPT_URL, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'doiWordSangPdf', args: [data.session.access_token, btoa(s), file.name.replace(/\.docx$/i, '')] }) });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => null);
  if (!j) throw new Error('Máy chủ đổi PDF không trả lời. Thầy thử lại sau ít phút nhé.');
  if (!j.ok) throw new Error(String(j.error || 'Chưa đổi được sang PDF.').replace(/\s*\[.*\]$/, ''));
  const t = atob(j.data.pdf); const ra = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) ra[i] = t.charCodeAt(i);
  return new Blob([ra], { type: 'application/pdf' });
}

/* ---------- Thầy: hành trình học ---------- */
/** Sửa trực tiếp mục tiêu / ngày thi / ảnh của học viên (bảo mật theo dòng: chỉ thầy) */
export async function suaHoSo(maHS, thay) {
  const r = await chay(sb.from('hoc_sinh').update(thay).eq('ma_hs', maHS).select('ma_hs'));
  if (!r.length) throw new Error('Không lưu được. Thầy kiểm tra đã đăng nhập đúng Gmail của thầy chưa.');
}
const loiDG = (e) => {
  const m = String((e && e.message) || e || '');
  if (/band_hop_le/.test(m)) return new Error('Band phải từ 0 đến 9, bước 0.5 (vd 5.5).');
  if (/thang_10/.test(m)) return new Error('Điểm Nhóm lửa phải từ 0 đến 10.');
  if (/co_diem/.test(m)) return new Error('Thầy nhập ít nhất một điểm nhé.');
  if (/danh_gia_lan_check/.test(m)) return new Error('Mốc tự đặt cần chạy file SQL mới trước (supabase/migrations/20261209000002_moc_danh_gia_tu_dat.sql).');
  if (/lan_hop_le/.test(m)) return new Error('Tên mốc dài 1–40 ký tự.');
  return e instanceof Error ? e : new Error(m);
};
const dongDG = (d) => ({ ma_hs: d.maHS, khoa: d.khoa, lan: d.lan, ngay: d.ngay, nhan_xet: d.nhanXet || '',
  l: d.l, r: d.r, w: d.w, s: d.s, ngu_phap: d.nguPhap, ngu_am: d.nguAm, tu_vung: d.tuVung });
/** Thêm (không có id) hoặc sửa 1 lần đánh giá */
export async function luuDanhGia(d) {
  try {
    const q = d.id ? sb.from('danh_gia').update(dongDG(d)).eq('id', d.id) : sb.from('danh_gia').insert(dongDG(d));
    const r = await chay(q.select(COT_DG));
    if (!r.length) throw new Error('Không lưu được. Thầy kiểm tra đã đăng nhập đúng Gmail của thầy chưa.');
    return docDanhGia(r[0]);
  } catch (e) { throw loiDG(e); }
}
/** Lưu một lúc nhiều lần đánh giá (nhập cả lớp) */
export async function luuDanhGiaNhieu(ds) {
  try { return (await chay(sb.from('danh_gia').insert(ds.map(dongDG)).select(COT_DG))).map(docDanhGia); }
  catch (e) { throw loiDG(e); }
}
/** Các tên mốc thầy đã tự đặt (ngoài 4 mốc có sẵn), để chọn lại cho thống nhất */
export async function layMocTuDat() {
  try { const ds = await chay(sb.from('danh_gia').select('lan').limit(5000)); return [...new Set(ds.map((d) => d.lan))]; } catch (e) { return []; }
}
export async function xoaDanhGia(id) {
  await chay(sb.from('danh_gia').delete().eq('id', id));
}
/** Đổi mốc của 1 khóa */
export async function suaMocKhoa(ten, thay) {
  const r = await chay(sb.from('khoa_hoc').update(thay).eq('ten', ten).select('ten'));
  if (!r.length) throw new Error('Không lưu được mốc. Thầy kiểm tra đã chạy file SQL mới chưa.');
}

/* ---------- Thầy "Tải đề lên" (đọc file Word ngay trên trình duyệt) ---------- */
/** Tải một file (audio / ảnh / Word gốc) lên máy chủ tệp → khóa R2 */
export async function taiFileDe(blob, loai) {
  if (!R2_URL) throw new Error('Máy chủ tệp chưa cài xong.');
  let r;
  try {
    r = await fetch(R2_URL + '/day-de', { method: 'POST', headers: { authorization: 'Bearer ' + await phienToken(), 'content-type': loai || blob.type || 'application/octet-stream' }, body: blob });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.loi || 'Chưa tải được file lên. Thầy thử lại nhé.');
  return j.khoa;
}
export const kiemDeTrung = (maDe, loai, khoa) => goiQuanLy({ hanh_dong: 'luu_de', chi_kiem: true, ma_de: maDe, loai, khoa }).then((d) => d.trung || []);
export const luuDeTaiLen = (d) => goiQuanLy({ hanh_dong: 'luu_de', ...d });
/** Sao lưu (chỉ thầy): viec = 'ds' | 'chay' | 'tai' */
export async function goiSaoLuu(viec, khoa) {
  let r;
  try {
    r = await fetch(R2_URL + '/sao-luu', { method: 'POST', headers: { authorization: 'Bearer ' + await phienToken(), 'content-type': 'application/json' }, body: JSON.stringify({ viec, khoa }) });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.loi || 'Máy chủ sao lưu không trả lời. Thầy thử lại sau ít phút nhé.');
  return j;
}
/** Link tải file đề đã tải lên (VD file Word gốc), chỉ thầy */
export async function linkFileThay(dsKhoa) {
  let r;
  try {
    r = await fetch(R2_URL + '/ky-thay', { method: 'POST', headers: { authorization: 'Bearer ' + await phienToken(), 'content-type': 'application/json' }, body: JSON.stringify({ khoa: dsKhoa }) });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.loi || 'Chưa mở được file. Thầy thử lại nhé.');
  return j.links || {};
}
export async function layKyNangBoTro() {
  try { return await chay(sb.from('ky_nang_bo_tro').select('ky_nang, ten_ky_nang, dang_bai, phan, khoa, mo_ta, thu_tu')); } catch (e) { return []; }
}

/* ---------- Học liệu (Materials) ---------- */
const COT_HL = 'id, ma_buoi, loai, khoa, ky_nang, so_buoi, ten, so_trang, kich_thuoc, mo, mo_tu, dong_dau, cap_nhat';
/** Học liệu em được thấy (bảo mật theo dòng) + những cái em đã xem */
export async function layHocLieu() {
  const [ds, xem] = await Promise.all([
    chay(sb.from('hoc_lieu').select(COT_HL).order('so_buoi')),
    chay(cuaEm(sb.from('hoc_lieu_xem').select('hoc_lieu_id'))).catch(() => []),
  ]);
  return { ds: ds.filter((x) => !dangXemNhu() || emThayHocLieu(x)), daXem: new Set(xem.map((x) => x.hoc_lieu_id)) };
}
/** Link xem (mở trong trình duyệt) và link tải về, có hạn 3 giờ */
export async function linkHocLieu(id) {
  if (!R2_URL) throw new Error('Máy chủ tệp chưa cài xong. Em báo thầy nhé.');
  let r;
  try {
    r = await fetch(R2_URL + '/ky-hl', { method: 'POST', headers: { authorization: 'Bearer ' + await phienToken(), 'content-type': 'application/json' }, body: JSON.stringify({ id }) });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.loi || 'Chưa mở được học liệu. Em thử lại nhé.');
  return j;
}
export async function daXemHocLieu(id) { try { await sb.rpc('da_xem_hoc_lieu', { id_hl: id }); } catch (e) { } }

/* Thầy */
export async function layHocLieuThay() {
  const [ds, goc, xem] = await Promise.all([
    chay(sb.from('hoc_lieu').select(COT_HL).order('so_buoi')),
    chay(sb.from('hoc_lieu_goc').select('id, ma_buoi, ten, url').order('tao_luc')),
    chay(sb.from('hoc_lieu_xem').select('ma_hs, hoc_lieu_id').limit(50000)),
  ]);
  return { ds, goc, xem };
}
export async function taiHocLieu(blob) {
  let r;
  try {
    r = await fetch(R2_URL + '/hl', { method: 'POST', headers: { authorization: 'Bearer ' + await phienToken(), 'content-type': 'application/pdf' }, body: blob });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.loi || 'Chưa tải được file lên. Thầy thử lại nhé.');
  return j.khoa;
}
/** Thêm mới hoặc thay file của cùng buổi + loại (HO / SL) */
export async function luuHocLieu(d) {
  const r = await chay(sb.from('hoc_lieu').upsert({ ...d, cap_nhat: new Date().toISOString() }, { onConflict: 'ma_buoi,loai' }).select(COT_HL));
  if (!r.length) throw new Error('Không lưu được. Thầy kiểm tra đã chạy file SQL học liệu chưa.');
  return r[0];
}
export async function suaHocLieu(id, thay) {
  const r = await chay(sb.from('hoc_lieu').update(thay).eq('id', id).select(COT_HL));
  if (!r.length) throw new Error('Không lưu được. Thầy thử lại nhé.');
  return r[0];
}
export async function xoaHocLieu(id) { await chay(sb.from('hoc_lieu').delete().eq('id', id)); }
export async function themLinkGoc(maBuoi, ten, url) {
  const r = await chay(sb.from('hoc_lieu_goc').insert({ ma_buoi: maBuoi, ten, url }).select('id, ma_buoi, ten, url'))
    .catch((e) => { throw /url_check|check constraint/i.test(e.message) ? new Error('Link phải là link Google Docs / Drive (https://docs.google.com/… hoặc https://drive.google.com/…).') : e; });
  return r[0];
}
export async function xoaLinkGoc(id) { await chay(sb.from('hoc_lieu_goc').delete().eq('id', id)); }

/* ---------- Thầy: lịch lớp + điểm danh ---------- */
const CHUA_CHAY_SQL_LICH = 'Cần chạy file SQL mới trước: supabase/migrations/20261209000003_lich_lop_diem_danh.sql (Supabase → SQL Editor).';
const CHUA_CHAY_SQL_GIO = 'Cần chạy file SQL mới trước: supabase/migrations/20261209000004_gio_theo_buoi.sql (Supabase → SQL Editor).';
const loiLich = (e) => {
  const m = String((e && e.message) || e || '');
  if (/gio_thu|gio_tan.*lich_doi|lich_doi.*gio_tan|doi_gio|gio_doi_hop_le/i.test(m) && !/gio_doi_hop_le/.test(m)) return new Error(CHUA_CHAY_SQL_GIO);
  if (/gio_doi_hop_le/.test(m)) return new Error('Giờ tan phải sau giờ vào.');
  if (/thu_hoc|gio_vao|so_buoi|lich_doi|diem_danh|buoi_lop|schema cache|does not exist/i.test(m) && !/lich_hop_le/.test(m)) return new Error(CHUA_CHAY_SQL_LICH);
  if (/lich_hop_le/.test(m)) return new Error('Lịch chưa đúng: giờ tan phải sau giờ vào, số buổi từ 1 đến 200.');
  return e instanceof Error ? e : new Error(m);
};
export async function layLopLich() {
  try { return await chay(sb.from('lop').select('ma, khoa, dang_hoc, bat_dau, thu_hoc, gio_vao, gio_tan, gio_thu, so_buoi').order('ma')); }
  catch (e) { throw loiLich(e); }
}
export async function luuLichLop(ma, thay) {
  try {
    const r = await chay(sb.from('lop').update(thay).eq('ma', ma).select('ma, khoa, dang_hoc, bat_dau, thu_hoc, gio_vao, gio_tan, gio_thu, so_buoi'));
    if (!r.length) throw new Error('Không lưu được. Thầy kiểm tra đã đăng nhập đúng Gmail của thầy chưa.');
    return r[0];
  } catch (e) { throw loiLich(e); }
}
/** Các buổi của lớp (máy chủ xếp theo lịch, đã trừ buổi nghỉ / đổi ngày buổi dạy bù) + buổi nghỉ + điểm danh */
export async function layBuoiLop(ma) {
  try {
    const [buoi, doi, dd] = await Promise.all([
      chay(sb.rpc('buoi_lop', { p_lop: ma })),
      chay(sb.from('lich_doi').select('ngay_goc, ngay_moi, gio_vao, gio_tan, ly_do').eq('lop', ma).order('ngay_goc')),
      chay(sb.from('diem_danh').select('ngay_goc, ma_hs, trang_thai, ghi_chu, cap_nhat').eq('lop', ma).limit(20000)),
    ]);
    return { buoi, doi, dd };
  } catch (e) { throw loiLich(e); }
}
/** Nghỉ (ngayMoi trống) · đổi giờ (ngayMoi = ngayGoc) · dạy bù ngày khác, cho một buổi theo lịch */
export async function luuLichDoi(lop, ngayGoc, ngayMoi, gioVao, gioTan, lyDo) {
  try {
    await chay(sb.from('lich_doi').upsert({ lop, ngay_goc: ngayGoc, ngay_moi: ngayMoi || null, gio_vao: (ngayMoi && gioVao) || null, gio_tan: (ngayMoi && gioTan) || null, ly_do: lyDo || '' }, { onConflict: 'lop,ngay_goc' }));
  } catch (e) { throw loiLich(e); }
}
/** Ghi nhiều dòng lich_doi một lượt (dời buổi + các ô lịch bị lùi theo) */
export async function luuLichDoiNhieu(lop, ds) {
  if (!ds.length) return;
  try {
    await chay(sb.from('lich_doi').upsert(ds.map((x) => ({ lop, ngay_goc: x.ngay_goc, ngay_moi: x.ngay_moi || null,
      gio_vao: (x.ngay_moi && x.gio_vao) || null, gio_tan: (x.ngay_moi && x.gio_tan) || null, ly_do: x.ly_do || '' })), { onConflict: 'lop,ngay_goc' }));
  } catch (e) { throw loiLich(e); }
}
export async function xoaLichDoiNhieu(lop, dsNgayGoc) {
  if (!dsNgayGoc.length) return;
  try { await chay(sb.from('lich_doi').delete().eq('lop', lop).in('ngay_goc', dsNgayGoc)); } catch (e) { throw loiLich(e); }
}
export async function xoaLichDoi(lop, ngayGoc) {
  try { await chay(sb.from('lich_doi').delete().eq('lop', lop).eq('ngay_goc', ngayGoc)); } catch (e) { throw loiLich(e); }
}
/** Lưu điểm danh cả lớp một buổi: ds = [{ ma_hs, trang_thai, ghi_chu }] */
export async function luuDiemDanh(lop, ngayGoc, ds) {
  const luc = new Date().toISOString();
  try {
    const r = await chay(sb.from('diem_danh').upsert(ds.map((x) => ({ lop, ngay_goc: ngayGoc, ma_hs: x.ma_hs, trang_thai: x.trang_thai, ghi_chu: x.ghi_chu || '', cap_nhat: luc })),
      { onConflict: 'lop,ngay_goc,ma_hs' }).select('ma_hs'));
    if (r.length !== ds.length) throw new Error('Không lưu được. Thầy kiểm tra đã đăng nhập đúng Gmail của thầy chưa.');
  } catch (e) { throw loiLich(e); }
}
/** Học viên (gọn) để điểm danh: không tải bài nộp */
/** Hồ sơ gọn để soạn mail xác nhận. Chưa chạy SQL email_ph thì bỏ qua cột đó. */
export async function layHoSoMail(maHS) {
  const r = await chay(sb.from('hoc_sinh').select('ma_hs, ho_ten, email, email_ph, lop, khoa').eq('ma_hs', maHS))
    .catch(() => chay(sb.from('hoc_sinh').select('ma_hs, ho_ten, email, lop, khoa').eq('ma_hs', maHS)));
  return r[0] || null;
}
/** Gửi thư qua Apps Script (chạy bằng Gmail của thầy). Chỉ thầy gọi được; máy chủ kiểm tra lại phiên đăng nhập. */
export async function guiMail(den, cc, tieuDe, noiDung) {
  const { data } = await sb.auth.getSession();
  if (!data.session) throw new Error('Phiên đăng nhập đã hết. Thầy đăng nhập lại nhé.');
  let r;
  try {
    r = await fetch(APPS_SCRIPT_URL, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'guiMail', args: [data.session.access_token, den, cc || '', tieuDe, noiDung] }) });
  } catch (e) { throw loiMang(e); }
  const j = await r.json().catch(() => null);
  if (!j) throw new Error('Máy chủ gửi thư không trả lời. Thầy thử lại sau ít phút nhé.');
  if (!j.ok) throw new Error(String(j.error || 'Chưa gửi được thư.').replace(/\s*\[.*\]$/, ''));
  return j.data || {};
}

export async function layHocSinhGon() {
  return chay(sb.from('hoc_sinh').select('ma_hs, ho_ten, lop, dang_hoc, anh').order('ho_ten'))
    .catch(() => chay(sb.from('hoc_sinh').select('ma_hs, ho_ten, lop, dang_hoc').order('ho_ten')));
}

/* ---------- Thầy: nội dung từng buổi học ---------- */
const loiLoTrinh = (e) => (/noi_dung_hop_le|lo_trinh|noi_dung|schema cache|does not exist/i.test(String((e && e.message) || e || ''))
  ? new Error('Cần chạy file SQL mới trước: supabase/migrations/20261210000002_lo_trinh.sql (Supabase → SQL Editor).') : e instanceof Error ? e : new Error(String(e)));
const KHONG_LUU = 'Không lưu được. Thầy kiểm tra đã đăng nhập đúng Gmail của thầy chưa.';
/** Lộ trình riêng của lớp: { rieng: [...] }, hoặc { rieng: null } = dùng lộ trình chung của khóa. Chưa chạy SQL → null (trang lớp vẫn chạy như cũ). */
export async function layNoiDungLop(ma) {
  try { const r = await chay(sb.from('lop').select('noi_dung').eq('ma', ma)); return { rieng: (r[0] && r[0].noi_dung) || null }; }
  catch (e) { if (/SQL/.test(loiLoTrinh(e).message)) return null; throw e; }
}
/** Các lớp đang học của khóa: lịch, nghỉ / dời, có lộ trình riêng không (trang Roadmap) */
export async function layLopCuaKhoa(khoa) {
  const [lop, rieng, doi] = await Promise.all([layLopLich(),
    chay(sb.from('lop').select('ma').not('noi_dung', 'is', null)).catch((e) => { throw loiLoTrinh(e); }),
    chay(sb.from('lich_doi').select('lop, ngay_goc, ngay_moi, gio_vao, gio_tan').limit(5000)).catch((e) => { throw loiLich(e); })]);
  const co = new Set(rieng.map((x) => x.ma));
  return lop.filter((l) => l.khoa === khoa && l.dang_hoc).map((l) => ({ ...l, rieng: co.has(l.ma), doi: doi.filter((d) => d.lop === l.ma) }));
}
export async function tangSoBuoi(ma, soBuoi) { await luuLichLop(ma, { so_buoi: soBuoi }); }
/** ds trống (null) = lớp quay về dùng lộ trình chung. soBuoi: tăng luôn số buổi của lớp (khi chèn thêm buổi) */
export async function luuNoiDungLop(ma, ds, soBuoi) {
  let r;
  try { r = await chay(sb.from('lop').update({ noi_dung: ds, ...(soBuoi ? { so_buoi: soBuoi } : {}) }).eq('ma', ma).select('ma')); } catch (e) { throw loiLoTrinh(e); }
  if (!r.length) throw new Error(KHONG_LUU);
}
export async function layLoTrinh(khoa) {
  try { const r = await chay(sb.from('lo_trinh').select('ds').eq('khoa', khoa)); return (r[0] && r[0].ds) || []; } catch (e) { throw loiLoTrinh(e); }
}
export async function luuLoTrinh(khoa, ds) {
  let r;
  try { r = await chay(sb.from('lo_trinh').upsert({ khoa, ds, cap_nhat: new Date().toISOString() }, { onConflict: 'khoa' }).select('khoa')); } catch (e) { throw loiLoTrinh(e); }
  if (!r.length) throw new Error(KHONG_LUU);
}
/** Mã các bài về nhà của khóa (lop: bỏ bài chỉ giao cho lớp khác) */
export async function layMaBaiVeNha(khoa, lop) {
  const ds = await chay(sb.from('de').select('ma_de, lop').eq('nhom', 'Bài về nhà').eq('khoa', khoa).limit(2000));
  return ds.filter((d) => !lop || !(d.lop || []).length || d.lop.includes(lop)).map((d) => d.ma_de.toUpperCase());
}

/* ---------- Thầy: homework của lớp ---------- */
const loiHan = (e) => (/han_bai|han_rieng|bai_nop\.han|schema cache|does not exist/i.test(String((e && e.message) || e || ''))
  ? new Error('Cần chạy file SQL mới trước: supabase/migrations/20261211000001_han_bai.sql (Supabase → SQL Editor).') : e instanceof Error ? e : new Error(String(e)));
/** Bài về nhà của lớp (theo thứ tự buổi), học viên đang học, mọi lần nộp (mới nhất trước). maHS: chỉ một em */
export async function layHomework(lop, maHS) {
  try {
    const [han, hs] = await Promise.all([chay(sb.rpc('han_bai', { p_lop: lop })),
      maHS ? [{ ma_hs: maHS, ho_ten: '' }] : chay(sb.from('hoc_sinh').select('ma_hs, ho_ten').eq('lop', lop).eq('dang_hoc', true).order('ho_ten'))]);
    const bang = bangHan(han), id = han.map((x) => x.de_id), ma = hs.map((x) => x.ma_hs);
    const [ten, bai] = id.length && ma.length ? await Promise.all([
      chay(sb.from('de').select('id, ten').in('id', id)),
      chay(sb.from('bai_nop').select('ma_bai, ma_hs, de_id, loai, phan, ket_qua, trang_thai, diem, nop_luc, han').in('de_id', id).in('ma_hs', ma).order('nop_luc', { ascending: false }).limit(20000)),
    ]) : [[], []];
    const tenDe = Object.fromEntries(ten.map((x) => [x.id, x.ten]));
    return { de: han.map((x) => ({ ...bang[x.de_id], id: x.de_id, ten: tenDe[x.de_id] || '' })), hs: hs.map((x) => ({ maHS: x.ma_hs, hoTen: x.ho_ten })),
      bai: bai.map((b) => ({ maBai: b.ma_bai, maHS: b.ma_hs, deId: b.de_id, loai: b.loai, ketQua: b.ket_qua, trangThai: b.trang_thai, diem: b.diem, nopLuc: new Date(b.nop_luc), han: b.han ? new Date(b.han) : null })) };
  } catch (e) { throw loiHan(e); }
}
/* ---------- Thầy: Practice test + Extra practice của lớp ---------- */
/** Đọc hết các dòng (Supabase trả tối đa 1.000 dòng mỗi lần) */
async function docHet(taoQ, toiDa = 20000) {
  const ra = [];
  for (let i = 0; i < toiDa; i += 1000) {
    const ds = await chay(taoQ().range(i, i + 999));
    ra.push(...ds);
    if (ds.length < 1000) break;
  }
  return ra;
}
/** Bài Practice test + lượt Extra practice của học viên đang học trong lớp (maHS: chỉ một em, không cần lớp) */
export async function layLuyenThem(lop, maHS) {
  const hs = maHS ? [{ ma_hs: maHS, ho_ten: '' }] : await chay(sb.from('hoc_sinh').select('ma_hs, ho_ten').eq('lop', lop).eq('dang_hoc', true).order('ho_ten'));
  const ma = hs.map((x) => x.ma_hs);
  if (!ma.length) return { hs: [], de: [], ep: [], bai: [], luot: [], loiW: [] };
  const [de, ep, bai, luot] = await Promise.all([
    docHet(() => sb.from('de').select('id, ma_de, ten, loai, khoa').eq('nhom', 'Practice').order('ma_de')),
    voiTomTat((c) => docHet(() => sb.from('de').select('id, ma_de, ten, khoa, so_cau, ' + c).eq('nhom', 'Extra practice').order('ma_de'))),
    docHet(() => sb.from('bai_nop').select('ma_bai, ma_hs, de_id, ma_de, loai, phan, ket_qua, trang_thai, diem, nop_luc, dang_cau, tl:tra_loi->trenLop->so, ct:chi_tiet_diem->de').in('ma_hs', ma).order('nop_luc', { ascending: false })),
    docHet(() => sb.from('luyen_muc').select('ma_hs, de_id, chu_de, muc, dung, tong, luc, luot').in('ma_hs', ma).order('luc'), 50000).catch(() => []), // chưa chạy SQL Extra practice
  ]);
  // Lỗi thầy gắn nhãn khi chữa Writing (bài chấm từ 14/12/2026): chi_tiet_diem.loi
  const loiW = await docHet(() => sb.from('bai_nop').select('ma_bai, ma_hs, cham_luc, loi:chi_tiet_diem->loi').in('ma_hs', ma).eq('loai', 'Writing').eq('trang_thai', 'Đã chấm').not('chi_tiet_diem->loi', 'is', null).order('cham_luc', { ascending: false })).catch(() => []);
  const laPr = new Set(de.map((d) => d.id));
  const docB = (b) => ({ ctDe: Array.isArray(b.ct) ? b.ct : [], maBai: b.ma_bai, maHS: b.ma_hs, deId: b.de_id, maDe: b.ma_de, loai: b.loai, phan: b.phan,
      ketQua: b.ket_qua, trangThai: b.trang_thai, diem: b.diem, nopLuc: new Date(b.nop_luc), dangCau: b.dang_cau || null });
  return {
    hs: hs.map((x) => ({ maHS: x.ma_hs, hoTen: x.ho_ten })),
    de: de.map((d) => ({ id: d.id, ma: d.ma_de, ten: d.ten || '', loai: d.loai, khoa: d.khoa })),
    ep: ep.map((d) => ({ id: d.id, ma: d.ma_de, ten: d.ten || d.ma_de, khoa: d.khoa, soCau: d.so_cau, tt: d.tt || null })),
    bai: bai.filter((b) => laPr.has(b.de_id)).map(docB),
    tatCa: bai.filter((b) => b.tl == null).map(docB), // mọi bài làm ở nhà (về nhà, Practice, web cũ), không có bài trên lớp
    loiW: loiW.filter((x) => x.loi && typeof x.loi === 'object').map((x) => ({ maBai: x.ma_bai, maHS: x.ma_hs, luc: new Date(x.cham_luc || 0), loi: x.loi })),
    luot: luot.map((l) => ({ maHS: l.ma_hs, deId: l.de_id, chuDe: l.chu_de, muc: l.muc, dung: l.dung, tong: l.tong, luc: new Date(l.luc), luot: l.luot })),
  };
}
/** Thầy: từng câu em trả lời trong một lượt Extra practice */
export async function layCauLuot(maHS, luot) {
  const ds = await chay(sb.from('luyen_cau').select('de_id, muc, cau, dung, tra_loi, luc').eq('ma_hs', maHS).eq('luot', luot).order('cau'));
  return ds.map((x) => ({ deId: x.de_id, muc: x.muc, cau: x.cau, dung: x.dung, traLoi: x.tra_loi, luc: new Date(x.luc) }));
}
/** Hạn riêng của một bài cho một lớp; han trống = không có hạn */
export async function luuHanRieng(lop, maDe, han) {
  let r;
  try { r = await chay(sb.from('han_rieng').upsert({ lop, ma_de: maDe.toUpperCase(), han, cap_nhat: new Date().toISOString() }, { onConflict: 'lop,ma_de' }).select('ma_de')); } catch (e) { throw loiHan(e); }
  if (!r.length) throw new Error(KHONG_LUU);
}
export async function xoaHanRieng(lop, maDe) {
  try { await chay(sb.from('han_rieng').delete().eq('lop', lop).eq('ma_de', maDe.toUpperCase())); } catch (e) { throw loiHan(e); }
}

/* ---------- Thầy: lịch dạy tổng (các lớp + lịch riêng) ---------- */
const CHUA_CHAY_SQL_RIENG = 'Cần chạy file SQL mới trước: supabase/migrations/20261209000005_lich_rieng.sql (Supabase → SQL Editor).';
const loiRieng = (e) => {
  const m = String((e && e.message) || e || '');
  if (/lich_rieng_hop_le/.test(m)) return new Error('Lịch chưa đúng: giờ tan phải sau giờ vào, hằng tuần thì chọn ít nhất một thứ, một lần thì chọn ngày.');
  if (/lich_rieng|schema cache|does not exist/i.test(m)) return new Error(CHUA_CHAY_SQL_RIENG);
  return e instanceof Error ? e : new Error(m);
};
const COT_LR = 'id, ten, ghi_chu, kieu, thu, tu_ngay, den_ngay, ngay, gio_vao, gio_tan';
/** Mọi buổi của các lớp đang học có lịch + buổi nghỉ + lịch riêng của thầy */
export async function layLichDay() {
  const lop = (await layLopLich()).filter((l) => l.dang_hoc && l.bat_dau && l.so_buoi && (l.thu_hoc || []).length);
  const [buoi, nghi, rieng] = await Promise.all([
    Promise.all(lop.map((l) => chay(sb.rpc('buoi_lop', { p_lop: l.ma })).then((ds) => ds.map((b) => ({ ...b, lop: l.ma }))))).then((x) => x.flat()).catch((e) => { throw loiLich(e); }),
    chay(sb.from('lich_doi').select('lop, ngay_goc, ly_do').is('ngay_moi', null)).catch((e) => { throw loiLich(e); }),
    chay(sb.from('lich_rieng').select(COT_LR).order('tao_luc')).catch((e) => { throw loiRieng(e); }),
  ]);
  return { lop, buoi, nghi, rieng };
}
export async function luuLichRieng(d) {
  const dong = { ten: d.ten, ghi_chu: d.ghi_chu || '', kieu: d.kieu, thu: d.kieu === 'Hằng tuần' ? d.thu : [],
    tu_ngay: d.kieu === 'Hằng tuần' ? d.tu_ngay || null : null, den_ngay: d.kieu === 'Hằng tuần' ? d.den_ngay || null : null,
    ngay: d.kieu === 'Một lần' ? d.ngay : null, gio_vao: d.gio_vao, gio_tan: d.gio_tan };
  try {
    const r = await chay((d.id ? sb.from('lich_rieng').update(dong).eq('id', d.id) : sb.from('lich_rieng').insert(dong)).select(COT_LR));
    if (!r.length) throw new Error('Không lưu được. Thầy kiểm tra đã đăng nhập đúng Gmail của thầy chưa.');
    return r[0];
  } catch (e) { throw loiRieng(e); }
}
export async function xoaLichRieng(id) {
  try { await chay(sb.from('lich_rieng').delete().eq('id', id)); } catch (e) { throw loiRieng(e); }
}

/* ---------- Chuyên cần (học viên xem của mình; thầy xem mọi em) ---------- */
/** Các buổi của lớp + điểm danh của một em ở lớp đó. Chưa chạy SQL lịch lớp → null (web vẫn chạy). */
export async function layChuyenCan(lop, maHS) {
  if (!lop) return null;
  try {
    const [buoi, dd] = await Promise.all([
      chay(sb.rpc('buoi_lop', { p_lop: lop })),
      chay(sb.from('diem_danh').select('ngay_goc, trang_thai, ghi_chu').eq('lop', lop).eq('ma_hs', maHS)),
    ]);
    return { buoi, dd };
  } catch (e) { return null; }
}
/** Mọi dòng điểm danh (thầy) để tóm tắt chuyên cần ở danh sách học viên */
export async function layDiemDanhTatCa() {
  try { return await layHet(() => sb.from('diem_danh').select('ma_hs, lop, ngay_goc, trang_thai').order('lop').order('ngay_goc').order('ma_hs')); } catch (e) { return []; }
}
/** Máy chủ chỉ trả tối đa 1.000 dòng mỗi lần hỏi → hỏi tiếp tới khi hết. taoQ phải có thứ tự cố định. */
async function layHet(taoQ) {
  const ra = [];
  for (;;) { const r = await chay(taoQ().range(ra.length, ra.length + 999)); ra.push(...r); if (r.length < 1000) return ra; }
}

/* ---------- Thầy: Leads, chăm sóc học viên, chi phí (chỉ thầy đọc được) ---------- */
/** Báo cho menu của thầy tính lại các con số sau khi ghi */
const baoDem = (r) => { window.dispatchEvent(new Event('plb:dem')); return r; };
const vh = async (viec) => { try { return await viec(); } catch (e) {
  const m = String((e && e.message) || e || '');
  if (/nhan_xet|lo_trinh/.test(m) && /schema cache|does not exist/i.test(m)) throw new Error('Cần chạy file SQL mới trước: supabase/migrations/20261222000003_lead_test.sql (Supabase → SQL Editor).');
  if (/schema cache|does not exist|PGRST20/i.test(m)) throw Object.assign(new Error('Cần chạy file SQL mới trước: supabase/migrations/20261222000002_van_hanh.sql (Supabase → SQL Editor).'), { chuaSQL: true });
  if (/check constraint|out of range|invalid input/i.test(m)) throw new Error('Có ô chưa hợp lệ hoặc quá dài. Thầy kiểm tra lại nhé.');
  throw e instanceof Error ? e : new Error(m);
} };
const mot = async (q) => { const r = await chay(q); if (!r.length) throw new Error('Không lưu được. Thầy kiểm tra đã đăng nhập đúng Gmail của thầy chưa.'); return baoDem(r[0]); };
export const layLeads = () => vh(async () => {
  const [ds, nk] = await Promise.all([layHet(() => sb.from('leads').select('*').order('id')), layHet(() => sb.from('lead_nhat_ky').select('*').order('id'))]);
  return ds.map((x) => ({ ...x, muc_tieu: x.muc_tieu == null ? null : Number(x.muc_tieu), nk: nk.filter((n) => n.lead === x.id).sort((a, b) => (a.ngay < b.ngay ? 1 : a.ngay > b.ngay ? -1 : b.id - a.id)) }));
});
export const luuLead = (id, d) => vh(() => mot((id ? sb.from('leads').update(d).eq('id', id) : sb.from('leads').insert(d)).select('*')));
export const xoaLead = (id) => vh(() => chay(sb.from('leads').delete().eq('id', id)));
export const ghiNhatKy = (d) => vh(() => mot(sb.from('lead_nhat_ky').insert(d).select('*')));
export const xoaNhatKy = (id) => vh(() => chay(sb.from('lead_nhat_ky').delete().eq('id', id)));
export const layChamSoc = () => vh(() => layHet(() => sb.from('cham_soc').select('*').order('id')));
export const ghiChamSoc = (d) => vh(() => mot(sb.from('cham_soc').insert(d).select('*')));
export const xoaChamSoc = (id) => vh(() => chay(sb.from('cham_soc').delete().eq('id', id)));
export const layChiPhi = () => vh(() => layHet(() => sb.from('chi_phi').select('*').order('ngay', { ascending: false }).order('id', { ascending: false })));
export const luuChiPhi = (id, d) => vh(() => mot((id ? sb.from('chi_phi').update(d).eq('id', id) : sb.from('chi_phi').insert(d)).select('*')));
export const xoaChiPhi = (id) => vh(() => chay(sb.from('chi_phi').delete().eq('id', id)));
/** Số bài Writing / Speaking đang chờ chấm (chỉ đếm, không tải bài) */
export async function demChoCham() { const r = await sb.from('bai_nop').select('ma_bai', { count: 'exact', head: true }).in('loai', ['Writing', 'Speaking']).neq('trang_thai', 'Đã chấm'); return r.error ? null : r.count; }
export const huyChot = (maHS, lyDo) => goiQuanLy({ hanh_dong: 'huy_chot', ma_hs: maHS, ly_do: lyDo });

/* ---------- Thầy: đăng ký khóa + học phí (chỉ thầy đọc được, máy chủ chặn học viên) ---------- */
const loiHP = (e) => {
  const m = String((e && e.message) || e || '');
  if (/schema cache|does not exist|PGRST20/i.test(m)) return Object.assign(new Error('Cần chạy file SQL mới trước: supabase/migrations/20261222000001_hoc_phi.sql (Supabase → SQL Editor).'), { chuaSQL: true });
  if (/phieu_thu_dang_ky_fkey/.test(m)) return new Error('Đăng ký này đã có phiếu thu nên không xóa được. Thầy dùng "Hủy đăng ký" nhé.');
  if (/uu_dai_hop_le/.test(m)) return new Error('Ưu đãi không được lớn hơn học phí.');
  if (/check constraint|out of range/i.test(m)) return new Error('Có ô chưa hợp lệ. Thầy kiểm tra lại số buổi, số tiền, mã đăng ký (vd ĐK012).');
  return e instanceof Error ? e : new Error(m);
};
const hp = async (viec) => { try { return await viec(); } catch (e) { throw loiHP(e); } };
export const layHocPhi = () => hp(async () => {
  const [dk, dot, thu, dd] = await Promise.all([
    layHet(() => sb.from('dang_ky').select('*').order('ma')), layHet(() => sb.from('dot_dong').select('*').order('dang_ky').order('so')),
    layHet(() => sb.from('phieu_thu').select('*').order('ma')),
    // điểm danh hỏng thì báo lỗi, không âm thầm coi như chưa học buổi nào
    layHet(() => sb.from('diem_danh').select('ma_hs, lop, ngay_goc, trang_thai').order('lop').order('ngay_goc').order('ma_hs'))]);
  return { dk, dot, thu, dd };
});
export const layGoiHoc = () => hp(() => chay(sb.from('goi_hoc').select('*').order('thu_tu').order('ma')));
export const luuGoiHoc = (ds) => hp(() => chay(sb.from('goi_hoc').upsert(ds)));
export const layCaiDat = (khoa) => hp(async () => { const r = await chay(sb.from('cai_dat').select('gia_tri').eq('khoa', khoa)); return (r[0] && r[0].gia_tri) || null; });
export const luuCaiDat = (khoa, gia_tri) => hp(() => chay(sb.from('cai_dat').upsert({ khoa, gia_tri, cap_nhat: new Date().toISOString() })));
export const luuDangKy = (p) => hp(() => chay(sb.rpc('luu_dang_ky', { p })).then(baoDem));
export const doiTrangThaiDK = (ma, trang_thai) => hp(() => chay(sb.from('dang_ky').update({ trang_thai }).eq('ma', ma).select('ma')));
export const xoaDangKy = (ma) => hp(() => chay(sb.from('dang_ky').delete().eq('ma', ma)));
export const ghiPhieuThu = (p) => hp(() => chay(sb.rpc('ghi_phieu_thu', { p })).then(baoDem));
export const huyPhieuThu = (ma, ly_do_huy) => hp(() => chay(sb.from('phieu_thu').update({ huy: true, ly_do_huy }).eq('ma', ma).select('ma')));
