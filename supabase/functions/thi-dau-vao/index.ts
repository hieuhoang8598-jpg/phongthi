// Thi đầu vào: khách chưa phải học viên vẫn làm được bài test trên web.
// Thầy tạo một MÃ DỰ THI rồi gửi cho khách; khách nhập mã là vào thẳng, không cần tài khoản riêng.
// Mọi khách dùng chung một tài khoản test (hoc_sinh.la_test = true). Bảo mật theo dòng đã chặn
// tài khoản này đọc bảng bài nộp, nên khách không xem được bài của khách khác; thầy vẫn xem được hết.
//
// POST { hanh_dong: 'tao_ma', bo_test, khoa, ten_khach?, ngay? }  — cần thầy đăng nhập → { ma, het_han }
// POST { hanh_dong: 'doi_ma', ma }                                — không cần đăng nhập → { token_hash, bo_test, khoa, ten_khach }
// POST { hanh_dong: 'gan_ten', ma_bai, ma, ten, sdt }              — khách đang thi → { ok } (gắn tên khách vào bài vừa nộp)
//
// token_hash: web gọi sb.auth.verifyOtp({ token_hash, type: 'magiclink' }) để có phiên đăng nhập.
// Mật khẩu tài khoản test không tồn tại và không bao giờ đi qua trình duyệt.
import { createClient } from 'npm:@supabase/supabase-js@2';

const NGUON = ['https://hieuhoang8598-jpg.github.io', 'http://127.0.0.1:8766', 'http://localhost:8766'];
const URL_SB = Deno.env.get('SUPABASE_URL')!;
const KHOA_CONG_KHAI = Deno.env.get('SUPABASE_ANON_KEY')!;
const KHOA_BI_MAT = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const KHOA_HOC = ['Nhóm lửa', 'Thắp lửa', 'Bùng cháy'];
const MA_HS_TEST = 'TEST';
const EMAIL_TEST = 'test@hv.lopthayhieu.invalid';
const CHU_MA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // bỏ chữ / số dễ đọc nhầm: I, O, 0, 1
const DAI_MA = 8;

function cors(req: Request) {
  const o = req.headers.get('origin') || '';
  return { 'access-control-allow-origin': NGUON.includes(o) ? o : NGUON[0], 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS', vary: 'origin' };
}
const tra = (req: Request, obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...cors(req) } });
class Loi extends Error { status: number; constructor(msg: string, status = 400) { super(msg); this.status = status; } }

const maMoi = () => Array.from(crypto.getRandomValues(new Uint8Array(DAI_MA)), (n) => CHU_MA[n % CHU_MA.length]).join('');
const chuanMa = (m: unknown) => String(m ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Tài khoản test dùng chung: tạo nếu chưa có, trả về ma_hs */
async function boDamTaiKhoanTest(may: ReturnType<typeof createClient>) {
  const { data: ds } = await may.from('hoc_sinh').select('ma_hs, user_id').eq('ma_hs', MA_HS_TEST).limit(1);
  let userId: string | null = ds?.[0]?.user_id ?? null;
  if (!userId) {
    const { data: co } = await may.auth.admin.listUsers({ page: 1, perPage: 200 });
    userId = co?.users?.find((u: { email?: string }) => (u.email || '').toLowerCase() === EMAIL_TEST)?.id ?? null;
  }
  if (!userId) {
    const { data: moi, error } = await may.auth.admin.createUser({ email: EMAIL_TEST, email_confirm: true, app_metadata: { vai: 'hoc_sinh', ma_hs: MA_HS_TEST } });
    if (error || !moi?.user) throw new Loi('Chưa tạo được tài khoản test. Thầy thử lại nhé.', 500);
    userId = moi.user.id;
  }
  const dong = { ma_hs: MA_HS_TEST, ho_ten: 'Khách thi đầu vào', khoa: [], dang_hoc: true, la_test: true, user_id: userId };
  const { error: e2 } = await may.from('hoc_sinh').upsert(dong, { onConflict: 'ma_hs' });
  if (e2) throw new Loi('Chưa lưu được tài khoản test: ' + e2.message, 500);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  try {
    if (req.method !== 'POST') throw new Loi('Yêu cầu không hợp lệ.', 405);
    const may = createClient(URL_SB, KHOA_BI_MAT, { auth: { persistSession: false } });
    const body = await req.json().catch(() => ({}));

    // ---- Khách đổi mã dự thi lấy phiên đăng nhập (không cần đăng nhập trước) ----
    if (body.hanh_dong === 'doi_ma') {
      const ma = chuanMa(body.ma);
      if (ma.length !== DAI_MA) throw new Loi('Mã dự thi gồm ' + DAI_MA + ' chữ và số. Em kiểm tra lại nhé.');
      const { data: ds } = await may.from('ma_thi').select('ma, bo_test, khoa, ten_khach, het_han, dung_luc').eq('ma', ma).limit(1);
      const m = ds?.[0];
      if (!m) throw new Loi('Mã dự thi không đúng. Em kiểm tra lại, hoặc nhắn thầy xin mã mới nhé.', 404);
      if (new Date(m.het_han).getTime() < Date.now()) throw new Loi('Mã dự thi đã hết hạn. Em nhắn thầy xin mã mới nhé.', 410);
      await boDamTaiKhoanTest(may);
      const { data: lk, error } = await may.auth.admin.generateLink({ type: 'magiclink', email: EMAIL_TEST });
      if (error || !lk?.properties?.hashed_token) throw new Loi('Chưa mở được bài test. Em thử lại sau ít phút nhé.', 500);
      if (!m.dung_luc) await may.from('ma_thi').update({ dung_luc: new Date().toISOString() }).eq('ma', ma);
      return tra(req, { token_hash: lk.properties.hashed_token, bo_test: m.bo_test, khoa: m.khoa, ten_khach: m.ten_khach || '' });
    }

    const auth = req.headers.get('authorization') || '';
    if (!/^Bearer\s+\S+/.test(auth)) throw new Loi('Cần đăng nhập.', 401);
    const nguoi = createClient(URL_SB, KHOA_CONG_KHAI, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const { data: u, error: eu } = await nguoi.auth.getUser(auth.replace(/^Bearer\s+/, ''));
    if (eu || !u?.user) throw new Loi('Phiên đăng nhập đã hết. Em mở lại bằng mã dự thi nhé.', 401);

    // ---- Khách gắn tên mình vào bài vừa nộp (thầy nhìn Marking là biết bài của ai) ----
    if (body.hanh_dong === 'gan_ten') {
      const { data: hsDs } = await may.from('hoc_sinh').select('ma_hs, la_test').eq('user_id', u.user.id).limit(1);
      const hs = hsDs?.[0];
      if (!hs?.la_test) throw new Loi('Chức năng này chỉ dành cho khách thi đầu vào.', 403);
      const maBai = String(body.ma_bai || '');
      if (!/^[A-Za-z0-9_-]{1,60}$/.test(maBai)) throw new Loi('Yêu cầu không hợp lệ.');
      const ten = String(body.ten || '').replace(/\s+/g, ' ').trim().slice(0, 100);
      const sdt = String(body.sdt || '').replace(/[^0-9+ .-]/g, '').trim().slice(0, 20);
      if (!ten) throw new Loi('Em nhập họ tên trước nhé.');
      const { data: bnDs } = await may.from('bai_nop').select('ma_bai, ma_hs, nop_luc, tra_loi').eq('ma_bai', maBai).limit(1);
      const bn = bnDs?.[0];
      if (!bn || bn.ma_hs !== hs.ma_hs) throw new Loi('Không tìm thấy bài này.', 404);
      if (Date.now() - new Date(bn.nop_luc).getTime() > 2 * 3600e3) throw new Loi('Bài này nộp đã lâu, không đổi tên được nữa.', 409);
      const traLoi = { ...(bn.tra_loi && typeof bn.tra_loi === 'object' ? bn.tra_loi : {}), khach: { ten, sdt, ma: chuanMa(body.ma) } };
      const { error } = await may.from('bai_nop').update({ tra_loi: traLoi }).eq('ma_bai', maBai);
      if (error) throw new Loi('Chưa lưu được tên. Em báo thầy nhé.', 500);
      return tra(req, { ok: true });
    }

    // ---- Thầy tạo mã ----
    const { data: th } = await may.from('thay').select('email').eq('user_id', u.user.id).limit(1);
    if (!th?.length) throw new Loi('Chỉ thầy dùng được chức năng này.', 403);

    if (body.hanh_dong === 'tao_ma') {
      const boTest = String(body.bo_test || '').trim();
      if (!/^[A-Za-z0-9-]{1,20}$/.test(boTest)) throw new Loi('Bộ đề test chưa hợp lệ.');
      const khoa = String(body.khoa || '');
      if (!KHOA_HOC.includes(khoa)) throw new Loi('Thầy chọn khóa cho bài test nhé.');
      const tenKhach = String(body.ten_khach || '').replace(/\s+/g, ' ').trim().slice(0, 100) || null;
      const ngay = Math.min(60, Math.max(1, Number(body.ngay) || 7));
      const hetHan = new Date(Date.now() + ngay * 86400e3).toISOString();
      await boDamTaiKhoanTest(may);
      for (let i = 0; i < 5; i++) {
        const ma = maMoi();
        const { error } = await may.from('ma_thi').insert({ ma, bo_test: boTest, khoa, ten_khach: tenKhach, het_han: hetHan });
        if (!error) return tra(req, { ma, het_han: hetHan, ngay });
        if (error.code !== '23505') throw new Loi('Chưa tạo được mã: ' + error.message, 500);
      }
      throw new Loi('Chưa tạo được mã, thầy bấm lại nhé.', 500);
    }

    throw new Loi('Yêu cầu không hợp lệ.');
  } catch (e) {
    const l = e instanceof Loi ? e : new Loi('Máy chủ gặp lỗi. Thử lại sau ít phút nhé.', 500);
    if (!(e instanceof Loi)) console.error(e);
    return tra(req, { loi: l.message }, l.status);
  }
});
