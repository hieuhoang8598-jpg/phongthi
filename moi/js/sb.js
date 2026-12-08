// Kết nối Supabase: đăng nhập và đọc dữ liệu. Quyền xem dữ liệu do máy chủ quyết định (bảo mật theo dòng).
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SB_URL, SB_KHOA, MIEN_EMAIL, TIEN_TO_MK, KHOA, R2_URL, APPS_SCRIPT_URL } from './cau-hinh.js';

export const sb = createClient(SB_URL, SB_KHOA, {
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

async function chay(q) {
  let r;
  try { r = await q; } catch (e) { throw loiMang(e); }
  if (r.error) {
    if (r.error.code === 'PGRST301' || /JWT/i.test(r.error.message)) throw new Error('Phiên đăng nhập đã hết hạn. Em đăng nhập lại nhé.');
    throw loiMang(r.error);
  }
  return r.data;
}

export async function layHocSinh() {
  const ds = await chay(sb.from('hoc_sinh').select('ma_hs, ho_ten, lop, khoa').limit(1));
  if (!ds.length) throw new Error('Tài khoản này chưa gắn với học viên nào. Em nhắn thầy nhé.');
  const h = ds[0];
  return { maHS: h.ma_hs, hoTen: h.ho_ten, lop: h.lop || '', khoa: h.khoa && h.khoa.length ? h.khoa : KHOA.slice() };
}

/** Danh sách đề (chỉ phần tóm tắt, không tải nội dung đề) */
export async function layDe() {
  const ds = await chay(sb.from('de')
    .select('id, ma_de, ma_cu, khoa, loai, nhom, ten, so_cau, thoi_gian, cap_nhat, tt:noi_dung->tomTat')
    .order('ma_de'));
  return ds.map((d) => ({
    id: d.id, ma: d.ma_de, maCu: d.ma_cu || [], khoa: d.khoa, loai: d.loai, nhom: d.nhom, ten: d.ten || d.ma_de,
    soCau: d.so_cau, thoiGian: d.thoi_gian, capNhat: d.cap_nhat, tt: d.tt || null,
  }));
}

export async function layBaiNop() {
  const ds = await chay(sb.from('bai_nop')
    .select('ma_bai, ma_de, de_id, loai, phan, khoa, ket_qua, diem, trang_thai, nop_luc, cham_luc, da_xem, dang_cau')
    .order('nop_luc', { ascending: false }));
  return ds.map((b) => ({
    maBai: b.ma_bai, maDe: b.ma_de, deId: b.de_id, loai: b.loai, phan: b.phan, khoa: b.khoa, ketQua: b.ket_qua,
    diem: b.diem, trangThai: b.trang_thai, nopLuc: new Date(b.nop_luc), chamLuc: b.cham_luc ? new Date(b.cham_luc) : null,
    daXem: b.da_xem, dangCau: b.dang_cau || null,
  }));
}

/** Lửa trại lớp: số bài tuần này của từng bạn cùng lớp (máy chủ chỉ trả tên + số bài) */
export async function layLuaTraiLop() {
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
export const nopBaiNL = (deId, pv, traLoi, giayLam) => goiChamBai({ hanh_dong: 'nop', de_id: deId, pv, tra_loi: traLoi, giay_lam: giayLam });
export const xemBaiNL = (maBai) => goiChamBai({ hanh_dong: 'xem', ma_bai: maBai });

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
    chay(sb.from('bai_nop').select('ma_bai, ma_hs, lop, ma_de, de_id, loai, phan, ket_qua, trang_thai, diem, nop_luc, cham_luc')
      .in('loai', ['Writing', 'Speaking']).order('nop_luc', { ascending: false }).limit(300)),
    chay(sb.from('hoc_sinh').select('ma_hs, ho_ten, lop')),
  ]);
  const ten = Object.fromEntries(hs.map((x) => [x.ma_hs, x]));
  return bai.map((b) => ({ ...b, ho_ten: (ten[b.ma_hs] || {}).ho_ten || b.ma_hs }));
}
export const xemBaiThay = (maBai) => goiChamBai({ hanh_dong: 'xem', ma_bai: maBai });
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
    chay(sb.from('hoc_sinh').select('ma_hs, ho_ten, email, lop, khoa, dang_hoc, user_id').order('ma_hs')),
    chay(sb.from('lop').select('ma, khoa, dang_hoc').order('ma')),
    chay(sb.from('bai_nop').select('ma_hs, de_id').limit(50000)),
    chay(sb.rpc('lan_dang_nhap_cuoi')).catch(() => []),
  ]);
  const dem = {}, demDe = {};
  bai.forEach((b) => { dem[b.ma_hs] = (dem[b.ma_hs] || 0) + 1; if (b.de_id) (demDe[b.de_id] = demDe[b.de_id] || new Set()).add(b.ma_hs); });
  const vao = Object.fromEntries((lan || []).map((x) => [x.ma_hs, x.luc]));
  return { hs: hs.map((x) => ({ ...x, soBai: dem[x.ma_hs] || 0, vaoLuc: vao[x.ma_hs] || null })), lop, demDe };
}
export async function layDeThay() {
  return chay(sb.from('de').select('id, ma_de, ten, loai, khoa, nhom, lop, so_cau, mo, loi, cap_nhat, file_id').order('cap_nhat', { ascending: false }).limit(2000));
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
