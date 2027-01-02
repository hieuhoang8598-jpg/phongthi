// Máy chủ quản lý của thầy (Edge Function): thêm / sửa học viên, tạo tài khoản đăng nhập theo email.
// Chỉ tài khoản trong bảng "thay" gọi được. Học viên đăng nhập bằng Google với đúng email thầy nhập:
// tài khoản được tạo sẵn với email đã xác nhận, nên Google tự gắn vào đúng tài khoản đó.
//
// POST { hanh_dong: 'huy_chot', ma_hs, ly_do }                          → { ok } (xóa em mới chốt từ Leads, chưa đóng tiền, chưa nộp bài)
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

    if (body.hanh_dong === 'huy_chot') {
      const maHS = String(body.ma_hs || '').toUpperCase();
      const { data: userId, error } = await may.rpc('xoa_hoc_sinh_moi_chot', { p_ma: maHS, p_ly_do: String(body.ly_do || '') });
      if (error) throw new Loi(error.code === 'P0001' ? error.message : 'Chưa hủy chốt được. Thầy thử lại nhé.', 400);
      if (userId) { const r = await may.auth.admin.deleteUser(userId); if (r.error) console.error('xoa tai khoan', r.error.message); } // sót thì lần sau dùng lại email vẫn được (taiKhoanMoCoi)
      return tra(req, { ok: true });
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

    // ---- Thầy "Tải đề lên" trên web: trình duyệt đã đọc file, máy chủ chỉ kiểm tra và lưu ----
    if (body.hanh_dong === 'luu_de') {
      const maDe = String(body.ma_de || '').trim();
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(maDe)) throw new Loi('Mã đề chỉ gồm chữ, số, dấu chấm, gạch ngang (VD V9-T4-R).');
      const loai = String(body.loai || '');
      if (!['Reading', 'Listening', 'Writing', 'Speaking', 'Bài tập'].includes(loai)) throw new Loi('Web mới chỉ nhận đề Reading, Listening, Writing, Speaking và bài tập ngắn.');
      // Đề thi đầu vào: mã TEST-<NT|IE><1-9>-<L|R|W|S>, VD TEST-IE1-R. Web tự xếp nhóm và bộ đề,
      // nên học viên thường không bao giờ nhìn thấy, thầy không phải vào Supabase sửa tay.
      const mTest = /^TEST-([A-Za-z]+)(\d*)-?([A-Za-z]*)$/i.exec(maDe); // không phân biệt hoa thường: mã viết thường cũng phải là đề thi đầu vào
      let boTest: string | null = null;
      if (mTest) {
        const dung = /^TEST-(NT|IE)([1-9])-([LRWS])$/i.exec(maDe);
        if (!dung) throw new Loi('Mã đề thi đầu vào phải dạng TEST-IE1-R: NT (Nền tảng) hoặc IE (IELTS), số đề 1–9, rồi L / R / W / S.');
        const KN: Record<string, string> = { L: 'Listening', R: 'Reading', W: 'Writing', S: 'Speaking' };
        const canLoai = KN[dung[3].toUpperCase()];
        if (loai !== canLoai) throw new Loi('Mã "' + maDe + '" là đề ' + canLoai + ', nhưng file này là đề ' + loai + '. Thầy sửa chữ cuối của mã nhé.');
        boTest = (dung[1].toUpperCase() === 'NT' ? 'NT-' : 'IELTS-') + dung[2];
      }
      // bài Grammar / Từ vựng / bài đọc mở rộng / IELTS understanding (mã G-… / V-… / RD-… / U-…) luôn ở nhóm Extra practice; bài tập về nhà và đề khác: Practice hoặc Bài về nhà
      const laExtra = loai === 'Bài tập' && /^(G|V|RD|U)-/i.test(maDe);
      const nhom = mTest ? 'Thi đầu vào' : laExtra ? 'Extra practice' : body.nhom === 'Practice' ? 'Practice' : 'Bài về nhà';
      if (laExtra && !/^([GV]-[A-Z]{3}-|RD-[A-Z]{3}-[1-3]-\d|U-(W1|W2|R|L|S)-[A-Z]{3}-\d)/i.test(maDe)) throw new Loi('Bài Extra practice cần mã dạng G-ART-01 (Grammar), V-EDU-01 (Từ vựng), RD-FOO-2-01 (Reading) hoặc U-W1-DYN-01 (IELTS understanding).');
      const dsKhoa = (Array.isArray(body.khoa) ? body.khoa : []).map(String).filter((k: string) => KHOA_HOC.includes(k));
      if (!dsKhoa.length) throw new Loi('Thầy chọn ít nhất một khóa nhé.');
      if (body.chi_kiem) { // hỏi trước khi tải file: mã đề này đã có ở khóa nào chưa
        const { data: co } = await may.from('de').select('khoa').eq('ma_de', maDe).in('khoa', dsKhoa);
        return tra(req, { trung: (co || []).map((d: any) => d.khoa) });
      }
      const congKhai = body.cong_khai && typeof body.cong_khai === 'object' ? body.cong_khai : null;
      const rieng = body.rieng && typeof body.rieng === 'object' ? body.rieng : null;
      if (!congKhai || !rieng || dsKhoa.some((k: string) => !congKhai[k] || typeof congKhai[k] !== 'object')) throw new Loi('Thiếu nội dung đề.');
      if (JSON.stringify(body).length > 12 * 1024 * 1024) throw new Loi('Đề quá lớn (nhiều ảnh nặng). Thầy thu nhỏ ảnh trong file Word rồi tải lại nhé.');
      const fileGoc = String(body.file_goc || '');
      if (fileGoc && !/^tai\/goc\/[0-9-]{7}\/[0-9a-f-]{36}\.docx$/.test(fileGoc)) throw new Loi('Yêu cầu không hợp lệ.');
      const soCau = Math.max(0, Math.min(500, Number(body.so_cau) || 0));
      const ten = String(body.ten || '').slice(0, 200), loi = String(body.loi || '').slice(0, 2000);
      const { data: cuDs } = await may.from('de').select('id, khoa, mo, loi, file_id').eq('ma_de', maDe).in('khoa', dsKhoa);
      const cuTheoKhoa: Record<string, any> = Object.fromEntries((cuDs || []).map((d: any) => [d.khoa, d]));
      const trung = dsKhoa.filter((k: string) => cuTheoKhoa[k]);
      if (trung.length && !body.ghi_de) return tra(req, { trung });
      const bay = new Date().toISOString(), ketQua: string[] = [];
      for (const k of dsKhoa) {
        const cu = cuTheoKhoa[k];
        const dong: Record<string, unknown> = { ma_de: maDe, khoa: k, loai, nhom, ten, so_cau: soCau, loi, noi_dung: congKhai[k],
          file_id: fileGoc || null, file_sua_luc: bay, cap_nhat: bay, bo_test: boTest };
        // tải lên = muốn giao đề: luôn Mở (kể cả khi thay bản cũ đang Đóng), miễn là đọc được câu hỏi
        dong.mo = soCau > 0;
        const r = cu ? await may.from('de').update(dong).eq('id', cu.id).select('id') : await may.from('de').insert(dong).select('id');
        if (r.error || !r.data?.length) throw new Loi('Chưa lưu được đề (khóa ' + k + '). Thầy thử lại nhé.', 500);
        const id = r.data[0].id;
        const r2 = await may.from('de_dap_an').upsert({ de_id: id, dap_an: rieng }, { onConflict: 'de_id' });
        if (r2.error) throw new Loi('Chưa lưu được đáp án (khóa ' + k + '). Thầy thử lại nhé.', 500);
        ketQua.push(k);
      }
      return tra(req, { ok: true, khoa: ketQua, nhom, bo_test: boTest });
    }

    throw new Loi('Yêu cầu không hợp lệ.');
  } catch (e) {
    const l = e instanceof Loi ? e : new Loi('Máy chủ gặp lỗi. Thầy thử lại sau ít phút nhé.', 500);
    if (!(e instanceof Loi)) console.error(e);
    return tra(req, { loi: l.message }, l.status);
  }
});
