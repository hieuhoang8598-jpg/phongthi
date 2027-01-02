// Máy chủ nộp bài + xem lại bài (Supabase Edge Function).
// Chấm trên máy chủ bằng đúng code chấm của Apps Script (../_shared/cham-nl.js), nên học viên không sửa được điểm
// và không đọc được đáp án trước khi nộp.
//
// POST { hanh_dong: 'nop', de_id, pv, tra_loi, giay_lam }  → { ma_bai, kq, transcript }
// POST { hanh_dong: 'xem', ma_bai }                        → { ma_bai, de_id, pv, tra_loi, kq, transcript, nop_luc, giay_lam }
// Extra practice (bài tập ngắn, chấm ngay từng câu):
// POST { hanh_dong: 'kiem_cau', de_id, muc, n, tra_loi, luot, on_lai } → { kq, so }   (so = thay đổi ở Sổ câu sai)
// POST { hanh_dong: 'xong_muc', de_id, muc, luot }                    → { dung, tong, luc }
//          Câu dạng bài viết ('write'): chỉ lưu bài, không chấm đúng sai (kq.trangThai = 'cho-cham'), không vào Sổ câu sai.
// Bài đọc mở rộng (Extra practice · Reading) dùng chung kiem_cau / xong_muc với muc = 1; chu_de ghi 'R:<chủ đề>', không vào Sổ câu sai.
// IELTS understanding (mã U-…) dùng chung kiem_cau / xong_muc như Grammar; chu_de ghi 'U:<nhóm>-<chủ điểm>' (VD U:W1-DYN), không vào Sổ câu sai.
// Bài tập về nhà ngắn (Ex 1, Ex 2…, nộp một lần): POST { hanh_dong: 'nop_bt', de_id, tra_loi: { "<Ex>": { "<câu>": … } }, giay_lam }
//          → giống 'xem' (điểm + từng câu đúng sai, giải thích)
// Từ vựng: POST { hanh_dong: 'kiem_tu', de_id, n, kieu (1 Nghĩa · 2 Ví dụ · 3 Điền từ), tra_loi, luot, on_lai } → { kq, so }
//          POST { hanh_dong: 'xong_kt', de_id, luot } → { dung, tong, luc }
// Bài viết trên lớp (chỉ thầy nhập hộ em, 17/12/2026): POST { hanh_dong: 'nop_tren_lop', ma_hs, ma_bai?, buoi: { so, ngay, ma, ten },
//          de: [{ so, phan: 'Task 1' | 'Task 2', anh: [khóa R2 tai/anh/…], chu }], viet: { "<so>": bài } } → { ma_bai }
//          Lưu như bài Writing chờ chấm, de_id trống, đề nằm ở tra_loi.trenLop. Có ma_bai (bài chưa chấm) thì sửa bài đó.
//          Bài trên lớp không tính hạn, củi, chuỗi tuần; vẫn tính band Writing và lỗi.
//          POST { hanh_dong: 'xoa_tren_lop', ma_bai } → { xoa: true }  (chỉ thầy, chỉ bài trên lớp; bài đã chấm cũng xóa được)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { ketQuaNL_, phamViNL_, tenPhamVi_ } from '../_shared/cham-nl.js';
import { chamCau, tuCham, chamTu, chamBai, demTuViet, tuToiThieu } from '../_shared/cham-bt.js';

const NGUON = ['https://hieuhoang8598-jpg.github.io', 'http://127.0.0.1:8766', 'http://localhost:8766'];
const URL_SB = Deno.env.get('SUPABASE_URL')!;
const KHOA_CONG_KHAI = Deno.env.get('SUPABASE_ANON_KEY')!;
const KHOA_BI_MAT = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

function cors(req: Request) {
  const o = req.headers.get('origin') || '';
  return {
    'access-control-allow-origin': NGUON.includes(o) ? o : NGUON[0],
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
    vary: 'origin',
  };
}
const tra = (req: Request, obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...cors(req) } });
class Loi extends Error { status: number; constructor(msg: string, status = 400) { super(msg); this.status = status; } }

/** Ngày theo giờ Việt Nam (YYYY-MM-DD), cộng thêm `them` ngày */
const ngayVN = (them = 0) => new Date(Date.now() + 7 * 3600e3 + them * 864e5).toISOString().slice(0, 10);
const LA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Sổ câu sai: sau lần ôn đúng thứ 1 → 3 ngày, thứ 2 → 7 ngày, thứ 3 → rời sổ */
const LUI_ON = [1, 3, 7];

/** Bài viết trên lớp */
const KHOA_MA: Record<string, string> = { 'Nhóm lửa': 'NL', 'Thắp lửa': 'TL', 'Bùng cháy': 'BC' };
const KHOA_ANH_DE = /^tai\/anh\/\d{4}-\d{2}\/[0-9a-f-]{36}\.(png|jpg|webp|gif|bmp)$/;
const demTu = (chu: string) => (chu.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;

const phutGiay = (s: number) => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ' phút ' + (s % 60) + ' giây'; };

/** Transcript chỉ trả sau khi nộp (Listening) */
/** Bằng chứng tự tìm: thay chữ đáp án bằng cả câu trong bài đọc / transcript chứa nó (thầy ghi sẵn bằng chứng thì giữ nguyên) */
function caBangChung(de: any, v: any, kq: any) {
  v.phan.forEach((p: any) => {
    const doan = ((de.loai === 'Reading' ? p.baiDoc : p.transcript) || []).filter((b: any) => b.k === 'p')
      .map((b: any) => (b.r || []).map((x: any) => x.t || '').join('')).filter((t: string) => t.trim());
    let tu = 0; // đáp án IELTS đi theo thứ tự bài: tìm tiếp từ đoạn của câu trước
    p.nhom.forEach((g: any) => g.o.forEach((o: any) => {
      const muc = de.dapAn[o.n], bc = kq.bangChung[o.n];
      if (!muc || muc.bc) return;
      if (muc.gt) { kq.bangChung[o.n] = muc.gt; return; } // "8 NOT GIVEN // câu trong bài": phần sau // là bằng chứng
      if (typeof bc !== 'string') return;
      const can = bc.toLowerCase();
      for (let k = 0; k < doan.length; k++) {
        const i = (tu + k) % doan.length, vt = doan[i].toLowerCase().indexOf(can);
        if (vt < 0) continue;
        const cau = doan[i].split(/(?<=[.!?…])\s+/);
        let dem = 0, chon = doan[i];
        for (const c of cau) { if (vt >= dem && vt < dem + c.length + 1) { chon = c; break; } dem += c.length + 1; }
        const tuDau = chon.toLowerCase().indexOf(can);
        kq.bangChung[o.n] = tuDau > -1 ? { cau: chon.trim(), tu: chon.substr(tuDau, can.length) } : { cau: chon.trim() };
        tu = i; return;
      }
    }));
  });
  return kq;
}

/** Bài đọc / transcript dạng chữ thường (để web tô vùng bằng chứng) + câu nào thuộc phần nào */
function baiCua(de: any, v: any) {
  const phanCua: Record<string, number> = {};
  const bai = v.phan.map((p: any) => {
    p.nhom.forEach((g: any) => g.o.forEach((o: any) => { phanCua[o.n] = p.so; }));
    const doan = ((de.loai === 'Reading' ? p.baiDoc : p.transcript) || []).filter((b: any) => b.k === 'p')
      .map((b: any) => (b.r || []).map((x: any) => x.t || '').join('')).filter((t: string) => t.trim());
    return { so: p.so, ten: p.ten || (de.loai === 'Reading' ? 'Passage ' : 'Section ') + p.so, chuDe: p.chuDe || '', doan };
  });
  return { bai, phanCua };
}

const transcriptCua = (de: any, v: any) => de.loai === 'Listening' ? v.phan.map((p: any) => ({ so: p.so, transcript: p.transcript || [] })) : [];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  try {
    if (req.method !== 'POST') throw new Loi('Yêu cầu không hợp lệ.', 405);
    const auth = req.headers.get('authorization') || '';
    if (!/^Bearer\s+\S+/.test(auth)) throw new Loi('Em cần đăng nhập.', 401);
    const nguoi = createClient(URL_SB, KHOA_CONG_KHAI, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const may = createClient(URL_SB, KHOA_BI_MAT, { auth: { persistSession: false } });
    const { data: u, error: eu } = await nguoi.auth.getUser(auth.replace(/^Bearer\s+/, ''));
    if (eu || !u?.user) throw new Loi('Phiên đăng nhập đã hết. Em đăng nhập lại nhé.', 401);

    const { data: hsDs } = await may.from('hoc_sinh').select('ma_hs, ho_ten, lop, khoa, dang_hoc').eq('user_id', u.user.id).limit(1);
    const hs = hsDs?.[0];
    const { data: thayDs } = await may.from('thay').select('email').eq('user_id', u.user.id).limit(1);
    const laThay = !!thayDs?.length;
    if (!hs && !laThay) throw new Loi('Tài khoản này chưa gắn với học viên nào.', 403);

    const body = await req.json().catch(() => ({}));

    /** Đề gốc (có đáp án) — chỉ sau khi chắc chắn người hỏi được xem đề này */
    const layDeGoc = async (deId: string, kiemQuyen: boolean) => {
      if (!/^[0-9a-f-]{36}$/.test(String(deId))) throw new Loi('Yêu cầu không hợp lệ.');
      if (kiemQuyen) { // bảo mật theo dòng: học viên chỉ thấy đề đang mở, đúng khóa, đúng lớp
        const { data } = await nguoi.from('de').select('id').eq('id', deId).limit(1);
        if (!data?.length) throw new Loi('Đề này không còn mở cho em.', 403);
      }
      const [{ data: d }, { data: da }] = await Promise.all([
        may.from('de').select('id, ma_de, khoa, loai, ten, pub:noi_dung->de').eq('id', deId).single(),
        may.from('de_dap_an').select('dap_an').eq('de_id', deId).single(),
      ]);
      const de = da?.dap_an?.de;
      if (!d || !de || !de.dapAn) throw new Loi('Đề này chưa sẵn sàng để chấm. Em báo thầy nhé.', 409);
      de.maKho = d.ma_de; de.khoa = d.khoa;
      // đề học viên được xem (không có đáp án), để web vẽ lại nguyên đề khi xem bài
      Object.defineProperty(de, 'congKhai', { value: d.pub ? { ...d.pub, id: d.id, maKho: d.ma_de, tenKho: d.ten, khoa: d.khoa } : null });
      return de;
    };

    /** Đề Writing / Speaking: phần học viên xem (không có gợi ý chấm) */
    const layDeWS = async (deId: string, kiemQuyen: boolean) => {
      if (!/^[0-9a-f-]{36}$/.test(String(deId))) throw new Loi('Yêu cầu không hợp lệ.');
      if (kiemQuyen) {
        const { data } = await nguoi.from('de').select('id').eq('id', deId).limit(1);
        if (!data?.length) throw new Loi('Đề này không còn mở cho em.', 403);
      }
      const { data: d } = await may.from('de').select('id, ma_de, khoa, loai, ten, pub:noi_dung->de').eq('id', deId).single();
      if (!d || !d.pub || !['Writing', 'Speaking'].includes(d.loai)) throw new Loi('Đề này chưa sẵn sàng. Em báo thầy nhé.', 409);
      return { ...d.pub, id: d.id, maKho: d.ma_de, tenKho: d.ten, khoa: d.khoa, loai: d.loai };
    };

    /** Bài tập ngắn (Extra practice): đề + đáp án, sau khi chắc học viên được xem đề này */
    const layBT = async (deId: string, veNha = false) => {
      if (!LA_UUID.test(String(deId))) throw new Loi('Yêu cầu không hợp lệ.');
      const { data: thay } = await nguoi.from('de').select('id').eq('id', deId).limit(1);
      if (!thay?.length) throw new Loi('Bài này không còn mở cho em.', 403);
      const [{ data: d }, { data: da }] = await Promise.all([
        may.from('de').select('id, ma_de, khoa, loai, nhom').eq('id', deId).single(),
        may.from('de_dap_an').select('dap_an').eq('de_id', deId).single(),
      ]);
      const bt = da?.dap_an?.de;
      if (!d || d.loai !== 'Bài tập' || !bt || !(Array.isArray(bt.muc) || Array.isArray(bt.tu))) throw new Loi('Bài này chưa sẵn sàng. Em báo thầy nhé.', 409);
      // bài về nhà không được kiểm tra từng câu (sẽ lộ đáp án trước khi nộp); bài Extra practice không nộp như bài về nhà
      if (veNha === (d.nhom === 'Extra practice')) throw new Loi('Yêu cầu không hợp lệ.');
      return { d, bt };
    };

    /** Bài tập về nhà: phần học viên xem (không có đáp án), để web vẽ lại bài khi xem kết quả */
    const deBT = async (deId: string) => {
      const { data } = await may.from('de').select('id, ma_de, ten, khoa, pub:noi_dung->de').eq('id', deId).single();
      return data?.pub ? { ...data.pub, id: data.id, maKho: data.ma_de, tenKho: data.ten, khoa: data.khoa } : null;
    };

    /** Ghi Sổ câu sai sau khi chấm: sai → quay lại sau 1 ngày; ôn đúng → 3 ngày → 7 ngày → rời sổ */
    const capNhatSo = async (khoaSo: Record<string, unknown>, dung: boolean, onLai: boolean) => {
      if (!dung) {
        await may.from('so_cau_sai').upsert({ ...khoaSo, lan: 0, han: ngayVN(LUI_ON[0]), sai_luc: new Date().toISOString() }, { onConflict: 'ma_hs,de_id,muc,cau' });
        return { vao: true, han: ngayVN(LUI_ON[0]) };
      }
      if (!onLai) return null;
      const { data: cu } = await may.from('so_cau_sai').select('lan').match(khoaSo).limit(1);
      if (!cu?.length) return null;
      const lan = cu[0].lan + 1;
      if (lan >= LUI_ON.length) { await may.from('so_cau_sai').delete().match(khoaSo); return { roi: true }; }
      await may.from('so_cau_sai').update({ lan, han: ngayVN(LUI_ON[lan]) }).match(khoaSo);
      return { lan, han: ngayVN(LUI_ON[lan]) };
    };

    if (body.hanh_dong === 'kiem_tu') {
      if (!hs || !hs.dang_hoc) throw new Loi('Chỉ học viên đang học mới luyện được.', 403);
      const luot = String(body.luot || '');
      if (!LA_UUID.test(luot)) throw new Loi('Yêu cầu không hợp lệ.');
      const { d, bt } = await layBT(body.de_id);
      const kieu = Number(body.kieu), n = Number(body.n);
      const w = Array.isArray(bt.tu) ? bt.tu.find((x: any) => x.n === n) : null;
      if (!w || ![1, 2, 3].includes(kieu) || (kieu === 3 && !(w.dienDA || []).length) || (kieu === 2 && !w.viDuTu)) throw new Loi('Không tìm thấy câu này. Em tải lại trang nhé.', 404);
      const traLoi = body.tra_loi === undefined ? null : body.tra_loi;
      if (JSON.stringify(traLoi).length > 500) throw new Loi('Câu trả lời quá dài.');
      const kq = chamTu(w, kieu, traLoi);
      const dung = kq.trangThai === 'dung', onLai = body.on_lai === true;
      const { error } = await may.from('luyen_cau').insert({ ma_hs: hs.ma_hs, de_id: d.id, muc: kieu, cau: n, luot, on_lai: onLai, dung, diem: kq.diem, tra_loi: traLoi });
      if (error) {
        if (error.code === '23505') throw new Loi('Câu này em đã kiểm tra rồi.', 409);
        throw new Loi('Chưa lưu được câu trả lời. Em bấm Kiểm tra lại nhé.', 500);
      }
      const so = await capNhatSo({ ma_hs: hs.ma_hs, de_id: d.id, muc: kieu, cau: n }, dung, onLai);
      return tra(req, { kq, so });
    }

    if (body.hanh_dong === 'xong_kt') {
      if (!hs || !hs.dang_hoc) throw new Loi('Chỉ học viên đang học mới luyện được.', 403);
      const luot = String(body.luot || '');
      if (!LA_UUID.test(luot)) throw new Loi('Yêu cầu không hợp lệ.');
      const { data: daCo } = await may.from('luyen_muc').select('dung, tong, luc').eq('luot', luot).eq('ma_hs', hs.ma_hs).limit(1);
      if (daCo?.length) return tra(req, daCo[0]);
      const { d, bt } = await layBT(body.de_id);
      if (!Array.isArray(bt.tu)) throw new Loi('Yêu cầu không hợp lệ.');
      const { data: rows } = await may.from('luyen_cau').select('dung').eq('luot', luot).eq('ma_hs', hs.ma_hs).eq('de_id', d.id).eq('on_lai', false);
      const tong = (rows || []).length;
      if (tong < 4) throw new Loi('Em làm thêm vài câu rồi mới xong bài kiểm tra được nhé.');
      const dung = (rows || []).filter((r: any) => r.dung).length;
      const { data: lm, error } = await may.from('luyen_muc').insert({ ma_hs: hs.ma_hs, de_id: d.id, chu_de: 'V:' + String(bt.chuDe || ''), muc: 0, luot, dung, tong })
        .select('dung, tong, luc').single();
      if (error) throw new Loi('Chưa lưu được kết quả. Em bấm lại nhé.', 500);
      return tra(req, lm);
    }

    if (body.hanh_dong === 'kiem_cau') {
      if (!hs || !hs.dang_hoc) throw new Loi('Chỉ học viên đang học mới luyện được.', 403);
      const luot = String(body.luot || '');
      if (!LA_UUID.test(luot)) throw new Loi('Yêu cầu không hợp lệ.');
      const { d, bt } = await layBT(body.de_id);
      const mucSo = Number(body.muc), n = Number(body.n);
      const muc = (bt.muc || []).find((m: any) => m.so === mucSo);
      const it = muc && muc.cau.find((c: any) => c.n === n);
      const laViet = it?.t === 'write', onLai = body.on_lai === true;
      if (!it || !(tuCham(it) || (laViet && !onLai))) throw new Loi('Không tìm thấy câu này. Em tải lại trang nhé.', 404);
      const traLoi = body.tra_loi === undefined ? null : body.tra_loi;
      if (JSON.stringify(traLoi).length > (laViet ? 20000 : 4000)) throw new Loi(laViet ? 'Bài viết quá dài.' : 'Câu trả lời quá dài.');
      if (laViet && (typeof traLoi !== 'string' || demTuViet(traLoi) < tuToiThieu(it))) throw new Loi('Em viết ít nhất ' + tuToiThieu(it) + ' từ rồi mới nộp nhé.');
      const kq = chamCau(it, traLoi);
      const dung = laViet || kq.trangThai === 'dung'; // bài viết: nộp là tính đã làm
      const { error } = await may.from('luyen_cau').insert({ ma_hs: hs.ma_hs, de_id: d.id, muc: mucSo, cau: n, luot, on_lai: onLai, dung, diem: kq.diem, tra_loi: traLoi });
      if (error && laViet) {
        // nộp lại cùng một lượt (lần trước đã lưu nhưng rớt mạng trước khi web nhận được): giữ bản mới nhất, không báo lỗi
        const { error: e2 } = error.code === '23505'
          ? await may.from('luyen_cau').update({ tra_loi: traLoi }).match({ ma_hs: hs.ma_hs, luot, de_id: d.id, muc: mucSo, cau: n })
          : { error };
        if (e2) throw new Loi('Chưa lưu được bài viết. Em bấm Nộp lại nhé, bài vẫn còn trên máy.', 500);
      } else if (error) {
        if (error.code === '23505') throw new Loi('Câu này em đã kiểm tra rồi.', 409);
        throw new Loi('Chưa lưu được câu trả lời. Em bấm Kiểm tra lại nhé.', 500);
      }
      if (laViet) return tra(req, { kq, so: null });
      // bài đọc mở rộng: câu hỏi chỉ kiểm tra hiểu bài, không vào Sổ câu sai (hỏi lại mà không có bài đọc thì vô nghĩa)
      // IELTS understanding: câu hỏi đi kèm hình / Lý thuyết, hỏi lại riêng lẻ trong Sổ câu sai dễ khó hiểu → cũng không vào sổ
      const so = bt.mon === 'Reading' || bt.mon === 'Understanding' ? null : await capNhatSo({ ma_hs: hs.ma_hs, de_id: d.id, muc: mucSo, cau: n }, dung, onLai);
      return tra(req, { kq, so });
    }

    if (body.hanh_dong === 'xong_muc') {
      if (!hs || !hs.dang_hoc) throw new Loi('Chỉ học viên đang học mới luyện được.', 403);
      const luot = String(body.luot || '');
      if (!LA_UUID.test(luot)) throw new Loi('Yêu cầu không hợp lệ.');
      const { data: daCo } = await may.from('luyen_muc').select('dung, tong, luc').eq('luot', luot).eq('ma_hs', hs.ma_hs).limit(1);
      if (daCo?.length) return tra(req, daCo[0]);
      const { d, bt } = await layBT(body.de_id);
      const mucSo = Number(body.muc);
      const muc = (bt.muc || []).find((m: any) => m.so === mucSo);
      if (!muc) throw new Loi('Không tìm thấy mức này.', 404);
      // mức có câu tự chấm: tính điểm theo các câu đó; mức chỉ có bài viết: nộp đủ là xong. Cả hai đều phải nộp hết bài viết.
      const cham = muc.cau.filter(tuCham).map((c: any) => c.n), viet = muc.cau.filter((c: any) => c.t === 'write').map((c: any) => c.n);
      const tinh = cham.length ? cham : viet, tong = tinh.length;
      const { data: rows } = await may.from('luyen_cau').select('cau, dung').eq('luot', luot).eq('ma_hs', hs.ma_hs).eq('de_id', d.id).eq('muc', mucSo).eq('on_lai', false);
      const daLam = new Set((rows || []).map((r: any) => r.cau));
      if (!tong || [...cham, ...viet].some((n: number) => !daLam.has(n))) throw new Loi('Em làm hết các câu của mức này rồi mới xong được nhé.');
      const dung = (rows || []).filter((r: any) => r.dung && tinh.includes(r.cau)).length;
      const { data: lm, error } = await may.from('luyen_muc').insert({ ma_hs: hs.ma_hs, de_id: d.id, chu_de: (bt.mon === 'Reading' ? 'R:' : bt.mon === 'Understanding' ? 'U:' : '') + String(bt.chuDe || ''), muc: mucSo, luot, dung, tong })
        .select('dung, tong, luc').single();
      if (error) throw new Loi('Chưa lưu được kết quả. Em bấm lại nhé.', 500);
      return tra(req, lm);
    }

    if (body.hanh_dong === 'nop_bt') {
      if (!hs || !hs.dang_hoc) throw new Loi('Chỉ học viên đang học mới nộp được bài.', 403);
      const { d, bt } = await layBT(body.de_id, true);
      if (!Array.isArray(bt.muc)) throw new Loi('Yêu cầu không hợp lệ.');
      const traLoi = body.tra_loi && typeof body.tra_loi === 'object' ? body.tra_loi : {};
      if (JSON.stringify(traLoi).length > 45000) throw new Loi('Bài làm quá dài.');
      const kq = chamBai(bt, traLoi);
      if (!kq.daLam) throw new Loi('Em chưa làm câu nào. Làm xong rồi mới nộp nhé.');
      // Nhóm lửa chấm thang 10; khóa khác ghi số điểm / số câu
      const diem = d.khoa === 'Nhóm lửa' ? Math.round(kq.diem / kq.tong * 100) / 10 + '/10' : kq.diem + '/' + kq.tong;
      const giay = Math.max(0, Math.min(864e3, Math.round(Number(body.giay_lam) || 0)));
      const { data: bn, error } = await may.from('bai_nop').insert({
        ma_hs: hs.ma_hs, lop: hs.lop, khoa: d.khoa, de_id: d.id, ma_de: d.ma_de, loai: 'Bài tập', phan: kq.muc.length + ' Ex', giay_lam: giay,
        ket_qua: 'Đúng ' + kq.dung + '/' + kq.tong + ' câu', trang_thai: 'Đã chấm', cham_luc: new Date().toISOString(), diem, tra_loi: traLoi,
      }).select('ma_bai, nop_luc').single();
      if (error) throw new Loi('Chưa lưu được bài. Em bấm Nộp lại nhé, bài vẫn còn trên máy.', 500);
      return tra(req, { ma_bai: bn.ma_bai, nop_luc: bn.nop_luc, loai: 'Bài tập', diem, giay_lam: giay, tra_loi: traLoi, kq, de: await deBT(d.id) });
    }

    if (body.hanh_dong === 'goi_y') { // chỉ thầy: gợi ý chấm của đề W/S (học viên không bao giờ nhận phần này)
      if (!laThay) throw new Loi('Chỉ thầy xem được gợi ý chấm.', 403);
      if (!/^[0-9a-f-]{36}$/.test(String(body.de_id))) throw new Loi('Yêu cầu không hợp lệ.');
      const { data } = await may.from('de_dap_an').select('goi_y:dap_an->de->goiY').eq('de_id', body.de_id).limit(1);
      return tra(req, { goi_y: data?.[0]?.goi_y || {} });
    }

    if (body.hanh_dong === 'nop_ws') {
      if (!hs || !hs.dang_hoc) throw new Loi('Chỉ học viên đang học mới nộp được bài.', 403);
      const de = await layDeWS(body.de_id, true);
      const dsDe = Array.isArray(de.de) ? de.de : [];
      const bai = body.bai && typeof body.bai === 'object' ? body.bai : {};
      const ghiAm: string[] = [];
      let ketQua = '', phan = dsDe.map((x: any) => x.phan).filter(Boolean).join(' + ');
      if (de.loai === 'Writing') {
        let tong = 0;
        const viet = dsDe.map((x: any) => {
          const chu = String((bai.viet || {})[x.so] || '').slice(0, 20000);
          // bài viết ngắn: web gửi "Câu 1. …" mỗi câu một dòng; không đếm chữ "Câu 1." vào số từ
          const tu = ((x.cau ? chu.replace(/^Câu \d+\.( \(chưa trả lời\)$)?/gm, '') : chu).match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
          tong += tu;
          return { so: x.so, phan: x.phan, chu, tu };
        });
        if (!viet.some((v: any) => v.tu > 0)) throw new Loi('Bài viết còn trống, em viết rồi mới nộp nhé.');
        bai.viet = viet;
        const cauNgan = dsDe.reduce((s: number, x: any) => s + (x.cau?.length || 0), 0);
        if (cauNgan && dsDe.every((x: any) => x.cau)) phan = 'Bài viết ngắn';
        ketQua = cauNgan && phan === 'Bài viết ngắn' ? cauNgan + ' câu · ' + tong + ' từ' : viet.map((v: any) => (dsDe.length > 1 ? v.phan + ': ' : '') + v.tu + ' từ').join(' · ');
      } else {
        const tienTo = 'ghi/' + hs.ma_hs + '/';
        let soCau = 0, daGhi = 0;
        const noi = dsDe.map((x: any) => {
          const cau = (x.cauHoi || []).map((c: any) => {
            soCau++;
            const g = ((bai.noi || {})[x.so] || {})[c.n] || {};
            const khoa = typeof g.khoa === 'string' && g.khoa.startsWith(tienTo) && /^[a-z0-9/_.-]+$/i.test(g.khoa) ? g.khoa : '';
            if (khoa) { daGhi++; ghiAm.push(khoa); }
            return { n: c.n, part: c.part, khoa, giay: Math.max(0, Math.min(600, Math.round(Number(g.giay) || 0))) };
          });
          return { so: x.so, phan: x.phan, cau };
        });
        if (!daGhi) throw new Loi('Em chưa ghi âm câu nào.');
        bai.noi = noi;
        ketQua = daGhi + '/' + soCau + ' câu';
      }
      const { data: bn, error } = await may.from('bai_nop').insert({
        ma_hs: hs.ma_hs, lop: hs.lop, khoa: de.khoa, de_id: de.id, ma_de: de.maKho, loai: de.loai, phan,
        giay_lam: Math.max(0, Math.round(Number(body.giay_lam) || 0)), ket_qua: ketQua, trang_thai: 'Chưa chấm',
        tra_loi: bai, ghi_am: ghiAm,
      }).select('ma_bai, nop_luc').single();
      if (error) throw new Loi('Chưa lưu được bài. Em bấm Nộp lại nhé, bài vẫn còn trên máy.', 500);
      return tra(req, { ma_bai: bn.ma_bai, nop_luc: bn.nop_luc });
    }

    if (body.hanh_dong === 'nop_tren_lop') {
      if (!laThay) throw new Loi('Chỉ thầy nhập được bài trên lớp.', 403);
      const maHS = String(body.ma_hs || '');
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(maHS)) throw new Loi('Yêu cầu không hợp lệ.');
      const { data: hsL } = await may.from('hoc_sinh').select('ma_hs, lop, khoa').eq('ma_hs', maHS).limit(1);
      const em = hsL?.[0];
      if (!em) throw new Loi('Không tìm thấy học viên này.', 404);
      const b = body.buoi && typeof body.buoi === 'object' ? body.buoi : {};
      const so = Math.round(Number(b.so));
      if (!(so >= 1 && so <= 300)) throw new Loi('Thầy chọn buổi học trước nhé.');
      const maBuoi = /^[LRWSGPV]\d{2}$/.test(String(b.ma || '')) ? String(b.ma) : '';
      const ngay = /^\d{4}-\d{2}-\d{2}$/.test(String(b.ngay || '')) ? String(b.ngay) : '';
      const tenBuoi = String(b.ten || '').replace(/\s+/g, ' ').trim().slice(0, 200);
      const dsVao = Array.isArray(body.de) ? body.de.slice(0, 2) : [];
      const PHAN = ['Task 1', 'Task 2'];
      if (!dsVao.length || dsVao.some((x: any) => !PHAN.includes(x?.phan)) || new Set(dsVao.map((x: any) => x.phan)).size !== dsVao.length) throw new Loi('Thầy chọn Task 1, Task 2 hoặc cả hai nhé.');
      const tatCaAnh: string[] = [];
      const dsDe = dsVao.map((x: any, i: number) => {
        const anh = (Array.isArray(x.anh) ? x.anh : []).map(String).slice(0, 6);
        if (!anh.every((k: string) => KHOA_ANH_DE.test(k))) throw new Loi('Ảnh đề không hợp lệ, thầy dán lại ảnh nhé.');
        tatCaAnh.push(...anh);
        const chu = String(x.chu || '').slice(0, 5000);
        const noiDung = [
          ...chu.split(/\n+/).map((t) => t.trim()).filter(Boolean).map((t) => ({ k: 'p', r: [{ t }] })),
          ...anh.map((r2: string) => ({ k: 'img', r2 })),
        ];
        return { so: i + 1, phan: x.phan, noiDung };
      });
      const vietVao = body.viet && typeof body.viet === 'object' ? body.viet : {};
      let tong = 0;
      const viet = dsDe.map((x: any) => {
        const chu = String(vietVao[x.so] || '').slice(0, 20000);
        const tu = demTu(chu); tong += tu;
        return { so: x.so, phan: x.phan, chu, tu };
      });
      if (!viet.some((v: any) => v.tu > 0)) throw new Loi('Bài viết còn trống, thầy dán bài của em vào trước nhé.');
      const maDe = (KHOA_MA[em.khoa] || 'CL') + '-' + (maBuoi || 'B' + String(so).padStart(2, '0')) + '-CL';
      const traLoi = { viet, trenLop: { so, ngay, ma: maBuoi, ten: tenBuoi, anh: tatCaAnh, de: dsDe } };
      const dong = { ma_de: maDe, loai: 'Writing', phan: dsDe.map((x: any) => x.phan).join(' + '),
        ket_qua: viet.map((v: any) => (dsDe.length > 1 ? v.phan + ': ' : '') + v.tu + ' từ').join(' · '), tra_loi: traLoi };
      if (body.ma_bai) { // sửa bài đã nhập, khi thầy chưa trả bài
        const { data: cuL } = await may.from('bai_nop').select('ma_bai, ma_hs, trang_thai, tl:tra_loi->trenLop').eq('ma_bai', String(body.ma_bai)).limit(1);
        const cu = cuL?.[0];
        if (!cu || !cu.tl || cu.ma_hs !== maHS) throw new Loi('Không tìm thấy bài này.', 404);
        if (cu.trang_thai === 'Đã chấm') throw new Loi('Bài này đã trả cho em, thầy sửa trong màn chấm nhé.', 409);
        const { error } = await may.from('bai_nop').update(dong).eq('ma_bai', cu.ma_bai);
        if (error) throw new Loi('Chưa lưu được bài. Thầy bấm Lưu lại nhé.', 500);
        return tra(req, { ma_bai: cu.ma_bai });
      }
      const { data: bn, error } = await may.from('bai_nop').insert({
        ...dong, ma_hs: maHS, lop: em.lop, khoa: em.khoa, de_id: null, giay_lam: null, trang_thai: 'Chưa chấm',
      }).select('ma_bai').single();
      if (error) throw new Loi('Chưa lưu được bài. Thầy bấm Lưu lại nhé.', 500);
      return tra(req, { ma_bai: bn.ma_bai });
    }

    if (body.hanh_dong === 'xoa_tren_lop') {
      if (!laThay) throw new Loi('Chỉ thầy xóa được bài trên lớp.', 403);
      const maBai = String(body.ma_bai || '');
      if (!/^[A-Za-z0-9_-]{1,60}$/.test(maBai)) throw new Loi('Yêu cầu không hợp lệ.');
      const { data: cuL } = await may.from('bai_nop').select('ma_bai, de_id, tl:tra_loi->trenLop').eq('ma_bai', maBai).limit(1);
      const cu = cuL?.[0];
      if (!cu) throw new Loi('Bài này đã được xóa rồi.', 404);
      if (cu.de_id || !cu.tl) throw new Loi('Chỉ xóa được bài viết trên lớp.', 403); // bài học viên tự nộp không xóa ở đây
      const { error } = await may.from('bai_nop').delete().eq('ma_bai', maBai);
      if (error) throw new Loi('Chưa xóa được bài. Thầy thử lại nhé.', 500);
      return tra(req, { xoa: true });
    }

    // Thầy xóa một bài nộp trùng của học viên (em lỡ làm lại lần hai). Chỉ xóa được khi em còn bài nộp khác
    // của đúng đề đó, và bài bị xóa chưa chấm — để không bao giờ mất bài nộp duy nhất hay bài đã có điểm.
    if (body.hanh_dong === 'xoa_trung') {
      if (!laThay) throw new Loi('Chỉ thầy xóa được bài nộp.', 403);
      const maBai = String(body.ma_bai || '');
      if (!/^[A-Za-z0-9_-]{1,60}$/.test(maBai)) throw new Loi('Yêu cầu không hợp lệ.');
      const { data: cuL } = await may.from('bai_nop').select('ma_bai, ma_hs, de_id, ma_de, trang_thai').eq('ma_bai', maBai).limit(1);
      const cu = cuL?.[0];
      if (!cu) throw new Loi('Bài này đã được xóa rồi.', 404);
      if (!cu.de_id) throw new Loi('Bài viết trên lớp thì xóa ở tab In-class writing nhé.', 403);
      if (cu.trang_thai === 'Đã chấm') throw new Loi('Bài đã chấm thì không xóa ở đây.', 403);
      const { data: khac } = await may.from('bai_nop').select('ma_bai').eq('ma_hs', cu.ma_hs).eq('de_id', cu.de_id).neq('ma_bai', cu.ma_bai).limit(1);
      if (!khac?.length) throw new Loi('Đây là bài nộp duy nhất của em cho đề này nên không xóa được.', 409);
      const { error } = await may.from('bai_nop').delete().eq('ma_bai', maBai);
      if (error) throw new Loi('Chưa xóa được bài. Thầy thử lại nhé.', 500);
      return tra(req, { xoa: true });
    }

    if (body.hanh_dong === 'nop') {
      if (!hs || !hs.dang_hoc) throw new Loi('Chỉ học viên đang học mới nộp được bài.', 403);
      const de = await layDeGoc(body.de_id, true);
      if (de.loai !== 'Reading' && de.loai !== 'Listening') throw new Loi('Loại bài này chưa nộp được trên web mới.');
      const traLoi = body.tra_loi && typeof body.tra_loi === 'object' ? body.tra_loi : {};
      if (JSON.stringify(traLoi).length > 45000) throw new Loi('Bài làm quá dài.');
      let v; try { v = phamViNL_(de, body.pv); } catch (e) { throw new Loi((e as Error).message); }
      const kq = caBangChung(de, v, ketQuaNL_(de, v, traLoi));
      const { data: bn, error } = await may.from('bai_nop').insert({
        ma_hs: hs.ma_hs, lop: hs.lop, khoa: de.khoa, de_id: body.de_id, ma_de: de.maKho + '/' + v.pv, loai: de.loai,
        phan: tenPhamVi_(de, v), giay_lam: Math.max(0, Math.round(Number(body.giay_lam) || 0)),
        ket_qua: kq.dung + '/' + kq.tong + ' câu', trang_thai: 'Đã chấm', cham_luc: new Date().toISOString(),
        diem: kq.band != null ? String(kq.band) : kq.dung + '/' + kq.tong, dang_cau: kq.theoDang, tra_loi: traLoi,
      }).select('ma_bai, nop_luc').single();
      if (error) throw new Loi('Chưa lưu được bài. Em bấm Nộp lại nhé, bài vẫn còn trên máy.', 500);
      return tra(req, { ma_bai: bn.ma_bai, nop_luc: bn.nop_luc, kq, ...baiCua(de, v), de: de.congKhai, transcript: transcriptCua(de, v), giay_lam: Number(body.giay_lam) || 0 });
    }

    if (body.hanh_dong === 'xem') {
      let q = may.from('bai_nop').select('ma_bai, ma_hs, de_id, ma_de, tra_loi, nop_luc, giay_lam, loai, phan, ket_qua, trang_thai, diem, nhan_xet, chi_tiet_diem, cham_luc, link_bai').eq('ma_bai', String(body.ma_bai || '')).limit(1);
      if (!laThay) q = q.eq('ma_hs', hs!.ma_hs);
      const { data: bnDs } = await q;
      const bn = bnDs?.[0];
      if (!bn) throw new Loi('Không tìm thấy bài này.', 404);
      const tl = bn.loai === 'Writing' && !bn.de_id && bn.tra_loi?.trenLop;
      if (tl) { // bài viết trên lớp: đề nằm trong bài
        const daCham = bn.trang_thai === 'Đã chấm';
        const de = { id: null, maBaiLop: bn.ma_bai, maKho: bn.ma_de, loai: 'Writing',
          ten: 'Bài viết trên lớp · Buổi ' + tl.so + (tl.ten ? ' · ' + tl.ten : ''), trenLop: { so: tl.so, ngay: tl.ngay, ten: tl.ten }, de: tl.de || [] };
        const ra: any = { ma_bai: bn.ma_bai, de_id: null, loai: bn.loai, phan: bn.phan, ket_qua: bn.ket_qua, nop_luc: bn.nop_luc,
          giay_lam: bn.giay_lam, trang_thai: bn.trang_thai, tren_lop: true, de, bai: bn.tra_loi };
        if (daCham || laThay) { ra.diem = bn.diem; ra.nhan_xet = bn.nhan_xet; ra.chi_tiet_diem = bn.chi_tiet_diem; ra.cham_luc = bn.cham_luc; }
        else ra.bai = { viet: (bn.tra_loi.viet || []).map((v: any) => ({ so: v.so, phan: v.phan, chu: v.chu, tu: v.tu })), trenLop: tl };
        return tra(req, ra);
      }
      if (!bn.de_id || ((bn.loai === 'Writing' || bn.loai === 'Speaking') && !bn.tra_loi)) { // bài chuyển từ web cũ
        const daCham = bn.trang_thai === 'Đã chấm';
        return tra(req, { cu: true, ma_bai: bn.ma_bai, loai: bn.loai, ma_de: bn.ma_de, phan: bn.phan, ket_qua: bn.ket_qua, nop_luc: bn.nop_luc,
          giay_lam: bn.giay_lam, trang_thai: bn.trang_thai, link_bai: bn.link_bai || '',
          diem: daCham || laThay ? bn.diem : '', nhan_xet: daCham || laThay ? bn.nhan_xet : '' });
      }
      if (bn.loai === 'Writing' || bn.loai === 'Speaking') {
        const daCham = bn.trang_thai === 'Đã chấm';
        const ra: any = { ma_bai: bn.ma_bai, de_id: bn.de_id, loai: bn.loai, phan: bn.phan, ket_qua: bn.ket_qua, nop_luc: bn.nop_luc,
          giay_lam: bn.giay_lam, trang_thai: bn.trang_thai, de: await layDeWS(bn.de_id, false), bai: bn.tra_loi || {} };
        if (daCham || laThay) { ra.diem = bn.diem; ra.nhan_xet = bn.nhan_xet; ra.chi_tiet_diem = bn.chi_tiet_diem; ra.cham_luc = bn.cham_luc; }
        else if (ra.bai) ra.bai = { viet: ra.bai.viet?.map((v: any) => ({ so: v.so, phan: v.phan, chu: v.chu, tu: v.tu })), noi: ra.bai.noi }; // chưa trả bài: không gửi phần chữa
        return tra(req, ra);
      }
      if (bn.loai === 'Bài tập') { // đã nộp thì được xem lại, kể cả khi bài đã đóng
        const { data: da } = await may.from('de_dap_an').select('dap_an').eq('de_id', bn.de_id).limit(1);
        const bt = da?.[0]?.dap_an?.de, de = await deBT(bn.de_id);
        if (!bt || !Array.isArray(bt.muc) || !de) throw new Loi('Chưa mở lại được bài này. Em báo thầy nhé.', 409);
        return tra(req, { ma_bai: bn.ma_bai, de_id: bn.de_id, loai: bn.loai, diem: bn.diem, nop_luc: bn.nop_luc, giay_lam: bn.giay_lam, tra_loi: bn.tra_loi || {}, kq: chamBai(bt, bn.tra_loi || {}), de });
      }
      const de = await layDeGoc(bn.de_id, false); // đã nộp thì được xem lại, kể cả khi đề đã đóng
      const pv = bn.ma_de.slice(bn.ma_de.lastIndexOf('/') + 1);
      const v = phamViNL_(de, pv);
      return tra(req, { ma_bai: bn.ma_bai, de_id: bn.de_id, pv, ...baiCua(de, v), de: de.congKhai, tra_loi: bn.tra_loi || {}, kq: caBangChung(de, v, ketQuaNL_(de, v, bn.tra_loi || {})),
        transcript: transcriptCua(de, v), nop_luc: bn.nop_luc, giay_lam: bn.giay_lam, thoi_gian: phutGiay(bn.giay_lam) });
    }

    throw new Loi('Yêu cầu không hợp lệ.');
  } catch (e) {
    const l = e instanceof Loi ? e : new Loi('Máy chủ gặp lỗi. Em thử lại sau ít phút nhé.', 500);
    if (!(e instanceof Loi)) console.error(e);
    return tra(req, { loi: l.message }, l.status);
  }
});
