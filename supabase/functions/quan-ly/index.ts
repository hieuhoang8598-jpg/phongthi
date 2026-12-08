// Máy chủ quản lý của thầy (Edge Function): thêm / sửa học viên, tạo tài khoản đăng nhập theo email.
// Chỉ tài khoản trong bảng "thay" gọi được. Học viên đăng nhập bằng Google với đúng email thầy nhập:
// tài khoản được tạo sẵn với email đã xác nhận, nên Google tự gắn vào đúng tài khoản đó.
//
// POST { hanh_dong: 'them_hs', ho_ten, email, lop, khoa: [] }          → { ma_hs }
// POST { hanh_dong: 'sua_hs', ma_hs, ho_ten?, email?, lop?, khoa?, dang_hoc? } → { ok }
// POST { hanh_dong: 'them_lop', ma, khoa }                               → { ok }
import { createClient } from 'npm:@supabase/supabase-js@2';

const NGUON = ['https://hieuhoang8598-jpg.github.io', 'http://127.0.0.1:8766', 'http://localhost:8766'];
const URL_SB = Deno.env.get('SUPABASE_URL')!;
const KHOA_CONG_KHAI = Deno.env.get('SUPABASE_ANON_KEY')!;
const KHOA_BI_MAT = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const KHOA_HOC = ['Nhóm lửa', 'Thắp lửa', 'Bùng cháy'];
const NGHI_HAN = '876000h'; // cho nghỉ: khóa đăng nhập ~100 năm

function cors(req: Request) {
  const o = req.headers.get('origin') || '';
  return { 'access-control-allow-origin': NGUON.includes(o) ? o : NGUON[0], 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS', vary: 'origin' };
}
const tra = (req: Request, obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...cors(req) } });
class Loi extends Error { status: number; constructor(msg: string, status = 400) { super(msg); this.status = status; } }

export const chuanEmail = (e: unknown) => {
  const s = String(e ?? '').trim().toLowerCase();
  if (!s) return '';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) || s.length > 200) throw new Loi('Email "' + s + '" chưa đúng dạng.');
  return s;
};
const chuanTen = (t: unknown) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); if (!s || s.length > 100) throw new Loi('Họ tên chưa hợp lệ.'); return s; };
const chuanKhoa = (k: unknown) => (Array.isArray(k) ? k : []).map(String).filter((x) => KHOA_HOC.includes(x));
const chuanLop = (l: unknown) => { const s = String(l ?? '').trim().toUpperCase(); if (s && !/^[A-Z0-9_-]{1,20}$/.test(s)) throw new Loi('Tên lớp chỉ gồm chữ, số, - hoặc _.'); return s || null; };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  try {
    if (req.method !== 'POST') throw new Loi('Yêu cầu không hợp lệ.', 405);
    const auth = req.headers.get('authorization') || '';
    if (!/^Bearer\s+\S+/.test(auth)) throw new Loi('Thầy cần đăng nhập.', 401);
    const nguoi = createClient(URL_SB, KHOA_CONG_KHAI, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const may = createClient(URL_SB, KHOA_BI_MAT, { auth: { persistSession: false } });
    const { data: u, error: eu } = await nguoi.auth.getUser(auth.replace(/^Bearer\s+/, ''));
    if (eu || !u?.user) throw new Loi('Phiên đăng nhập đã hết. Thầy đăng nhập lại nhé.', 401);
    const { data: th } = await may.from('thay').select('email').eq('user_id', u.user.id).limit(1);
    if (!th?.length) throw new Loi('Chỉ thầy dùng được chức năng này.', 403);

    const body = await req.json().catch(() => ({}));

    /** Email đã thuộc về tài khoản khác chưa (học viên khác, hoặc thầy) */
    const kiemEmailTrung = async (email: string, boQuaUser: string | null) => {
      const { data: hs } = await may.from('hoc_sinh').select('ma_hs, user_id').eq('email', email).limit(1);
      if (hs?.length && hs[0].user_id !== boQuaUser) throw new Loi('Email này đã gắn với ' + hs[0].ma_hs + '.');
      const { data: t } = await may.from('thay').select('email').ilike('email', email).limit(1);
      if (t?.length) throw new Loi('Email này là tài khoản thầy.');
    };
    /** Tài khoản đăng nhập có email này nhưng KHÔNG gắn học viên nào, cũng không phải thầy
     *  (VD: email từng thử rồi xóa học viên, hoặc em tự đăng nhập Google trước khi thầy nhập email) → trả id, còn lại trả null */
    const taiKhoanMoCoi = async (email: string): Promise<string | null> => {
      let id: string | null = null;
      for (let trang = 1; trang <= 20 && !id; trang++) {
        const { data, error } = await may.auth.admin.listUsers({ page: trang, perPage: 1000 });
        if (error) return null;
        const ds = data?.users || [];
        id = ds.find((x: any) => String(x.email || '').toLowerCase() === email)?.id || null;
        if (ds.length < 1000) break;
      }
      if (!id) return null;
      const { data: hs } = await may.from('hoc_sinh').select('ma_hs').eq('user_id', id).limit(1);
      if (hs?.length) return null;
      const { data: t } = await may.from('thay').select('email').eq('user_id', id).limit(1);
      if (t?.length) return null;
      return id;
    };
    const loiTrung = (m: string) => /already|registered|exists/i.test(m);
    /** Tạo tài khoản đăng nhập với email đã xác nhận (Google sẽ tự gắn vào) */
    const taoTaiKhoan = async (email: string, maHS: string) => {
      const r = await may.auth.admin.createUser({ email, email_confirm: true, app_metadata: { vai: 'hoc_sinh', ma_hs: maHS } });
      if (r.error) {
        if (!loiTrung(r.error.message)) throw new Loi('Chưa tạo được tài khoản: ' + r.error.message, 500);
        const id = await taiKhoanMoCoi(email); // tài khoản cũ bỏ không → dùng lại cho em này
        if (!id) throw new Loi('Email này đã có tài khoản khác trên hệ thống.');
        const u = await may.auth.admin.updateUserById(id, { email_confirm: true, app_metadata: { vai: 'hoc_sinh', ma_hs: maHS }, ban_duration: 'none' });
        if (u.error) throw new Loi('Chưa gắn được tài khoản: ' + u.error.message, 500);
        return id;
      }
      return r.data.user!.id;
    };
    const coLop = async (lop: string | null) => {
      if (!lop) return;
      const { data } = await may.from('lop').select('ma').eq('ma', lop).limit(1);
      if (!data?.length) throw new Loi('Chưa có lớp ' + lop + '. Thầy thêm lớp trước nhé.');
    };

    if (body.hanh_dong === 'them_lop') {
      const ma = chuanLop(body.ma); if (!ma) throw new Loi('Thầy nhập tên lớp nhé.');
      const khoa = KHOA_HOC.includes(String(body.khoa)) ? String(body.khoa) : null;
      const { error } = await may.from('lop').insert({ ma, khoa });
      if (error) throw new Loi(/duplicate/i.test(error.message) ? 'Lớp ' + ma + ' đã có.' : 'Chưa thêm được lớp.', 400);
      return tra(req, { ok: true, ma });
    }

    if (body.hanh_dong === 'them_hs') {
      const hoTen = chuanTen(body.ho_ten), email = chuanEmail(body.email), lop = chuanLop(body.lop), khoa = chuanKhoa(body.khoa);
      await coLop(lop);
      if (email) await kiemEmailTrung(email, null);
      // mã tiếp theo: HS + số lớn nhất + 1
      const { data: ds } = await may.from('hoc_sinh').select('ma_hs');
      const so = (ds || []).map((x: any) => Number((String(x.ma_hs).match(/^HS(\d+)$/) || [])[1] || 0));
      const maHS = 'HS' + String(Math.max(0, ...so) + 1).padStart(3, '0');
      const userId = email ? await taoTaiKhoan(email, maHS) : null;
      const { error } = await may.from('hoc_sinh').insert({ ma_hs: maHS, ho_ten: hoTen, email: email || null, lop, khoa, user_id: userId, dang_hoc: true });
      if (error) {
        if (userId) await may.auth.admin.deleteUser(userId);
        throw new Loi('Chưa lưu được học viên. Thầy thử lại nhé.', 500);
      }
      return tra(req, { ok: true, ma_hs: maHS });
    }

    if (body.hanh_dong === 'sua_hs') {
      const maHS = String(body.ma_hs || '').toUpperCase();
      const { data: hsDs } = await may.from('hoc_sinh').select('ma_hs, user_id, email, dang_hoc').eq('ma_hs', maHS).limit(1);
      const hs = hsDs?.[0]; if (!hs) throw new Loi('Không tìm thấy học viên ' + maHS + '.', 404);
      const sua: Record<string, unknown> = {};
      if ('ho_ten' in body) sua.ho_ten = chuanTen(body.ho_ten);
      if ('lop' in body) { sua.lop = chuanLop(body.lop); await coLop(sua.lop as string | null); }
      if ('khoa' in body) sua.khoa = chuanKhoa(body.khoa);
      let userId = hs.user_id;
      if ('email' in body) {
        const email = chuanEmail(body.email);
        if (email !== (hs.email || '')) {
          if (!email) throw new Loi('Thầy không xóa email được (em sẽ không đăng nhập được). Muốn khóa thì bấm Cho nghỉ học.');
          await kiemEmailTrung(email, userId);
          if (userId) {
            let r = await may.auth.admin.updateUserById(userId, { email, email_confirm: true });
            if (r.error && loiTrung(r.error.message)) { // email đang nằm ở tài khoản bỏ không → xóa tài khoản đó rồi đổi
              const moCoi = await taiKhoanMoCoi(email);
              if (moCoi) { await may.auth.admin.deleteUser(moCoi); r = await may.auth.admin.updateUserById(userId, { email, email_confirm: true }); }
            }
            if (r.error) throw new Loi(loiTrung(r.error.message) ? 'Email này đã có tài khoản khác trên hệ thống.' : 'Chưa đổi được email: ' + r.error.message, 400);
          } else userId = await taoTaiKhoan(email, maHS);
          sua.email = email; sua.user_id = userId;
        }
      }
      if ('dang_hoc' in body) {
        sua.dang_hoc = !!body.dang_hoc;
        if (userId) await may.auth.admin.updateUserById(userId, { ban_duration: sua.dang_hoc ? 'none' : NGHI_HAN });
      }
      if (Object.keys(sua).length) {
        const { error } = await may.from('hoc_sinh').update(sua).eq('ma_hs', maHS);
        if (error) throw new Loi('Chưa lưu được thay đổi. Thầy thử lại nhé.', 500);
      }
      return tra(req, { ok: true });
    }

    throw new Loi('Yêu cầu không hợp lệ.');
  } catch (e) {
    const l = e instanceof Loi ? e : new Loi('Máy chủ gặp lỗi. Thầy thử lại sau ít phút nhé.', 500);
    if (!(e instanceof Loi)) console.error(e);
    return tra(req, { loi: l.message }, l.status);
  }
});
