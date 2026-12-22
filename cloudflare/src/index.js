// Máy chủ tệp (Cloudflare Worker) cho Phòng làm bài: giữ audio / ảnh / ghi âm trong kho R2 riêng tư.
//
//   PUT  /f/<khóa>                 Apps Script đẩy file lên. Cần header x-khoa-day = KHOA_DAY.
//   HEAD /f/<khóa>                 Apps Script hỏi file đã có chưa. Cần x-khoa-day.
//   POST /ky   {de_id, khoa}       Web xin link nghe / xem ảnh đề có hạn. Cần đăng nhập Supabase (Authorization: Bearer …);
//                                  chỉ cấp khi học viên được xem đề đó và file thuộc đề đó.
//   POST /ky-lop {ma_bai, khoa}   Link xem ảnh đề của bài viết trên lớp: Supabase (bảo mật theo dòng) cho xem bài đó và ảnh thuộc bài đó.
//   POST /ghi  (thân = file ghi âm) Học viên tải bản ghi Speaking lên. Cần đăng nhập; lưu vào ghi/<mã HS>/….
//   POST /ky-ghi {khoa}            Link nghe lại bản ghi: chỉ chính học viên đó hoặc thầy.
//   POST /anh  (thân = ảnh)        Học viên tải ảnh đại diện lên. Cần đăng nhập; lưu vào anh/<mã HS>/….
//   POST /ky-anh {khoa}            Link xem ảnh đại diện (học viên hoặc thầy đã đăng nhập).
//   POST /day-de (thân = file)     Thầy "Tải đề lên" trên web: audio / ảnh đề / file Word gốc. Chỉ thầy; lưu vào tai/<loại>/….
//   POST /ky-thay {khoa}           Link tải file đề (tai/…) cho thầy (VD tải lại file Word gốc).
//   POST /hl   (thân = PDF)        Thầy tải học liệu lên → hl/<uuid>.pdf.
//   POST /ky-hl {id}               Link xem / tải học liệu: Supabase (bảo mật theo dòng) quyết định; học viên chưa tới ngày mở thì từ chối.
//   POST /sao-luu {viec}           Thầy: 'ds' = danh sách bản sao lưu, 'chay' = sao lưu ngay, 'tai' + khoa = link tải.
//   GET  /f/<khóa>?h=…&s=…         Phát file theo link có hạn (hỗ trợ tua: Range).
//
// Bí mật: KHOA_DAY (đặt bằng GitHub Secrets → wrangler secret). Không có trong mã nguồn.

import { chaySaoLuu, dsSaoLuu, laBanSaoLuu } from './sao-luu.js';

const NGUON_DUOC_PHEP = ['https://hieuhoang8598-jpg.github.io', 'http://127.0.0.1:8766', 'http://localhost:8766'];
const HAN_LINK_GIAY = 3 * 3600;

function cors(req) {
  const o = req.headers.get('origin');
  return {
    'access-control-allow-origin': NGUON_DUOC_PHEP.includes(o) ? o : NGUON_DUOC_PHEP[0],
    'access-control-allow-methods': 'GET, HEAD, POST, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type, range, x-cau',
    'access-control-expose-headers': 'content-length, content-range, accept-ranges',
    vary: 'origin',
  };
}
const json = (req, obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...cors(req) } });

async function hmac(khoa, chuoi) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(khoa), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(chuoi));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function bangNhau(a, b) { // so sánh không lộ thời gian
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const GHI_TOI_DA = 4 * 1024 * 1024; // 4 MB / câu (2 phút ghi âm ~ 1 MB)
const DUOI_GHI = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/aac': 'aac', 'audio/wav': 'wav' };
const HL_TOI_DA = 60 * 1024 * 1024; // học liệu PDF
const ANH_TOI_DA = 1024 * 1024; // 1 MB (web gửi ảnh đã thu nhỏ, thường ~50 KB)
const DUOI_ANH = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };
/** Kiểm tra mấy byte đầu đúng là ảnh (không tin content-type do trình duyệt gửi) */
function laAnhThat(b, loai) {
  if (loai === 'image/png') return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (loai === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (loai === 'image/webp') return String.fromCharCode(b[0], b[1], b[2], b[3]) === 'RIFF' && String.fromCharCode(b[8], b[9], b[10], b[11]) === 'WEBP';
  return false;
}

/** Hỏi Supabase bằng phiên của người gọi: { maHS } nếu là học viên, { thay: true } nếu là thầy */
async function aiDangGoi(env, auth) {
  const goi = (duong) => fetch(env.SB_URL + '/rest/v1/' + duong, { headers: { apikey: env.SB_KHOA_CONG_KHAI, authorization: auth } });
  const [a, b] = await Promise.all([goi('hoc_sinh?select=ma_hs,dang_hoc&limit=2'), goi('thay?select=email&limit=1')]);
  if (a.status === 401 || b.status === 401) return { hetPhien: true };
  if (!a.ok || !b.ok) return { loi: true };
  const hs = await a.json(), th = await b.json();
  if (th.length) return { thay: true };
  if (hs.length === 1) return { maHS: hs[0].ma_hs, dangHoc: hs[0].dang_hoc };
  return {};
}
async function linkKy(url, KHOA_DAY, khoa) {
  const h = Math.floor(Date.now() / 1000) + HAN_LINK_GIAY;
  const s = await hmac(KHOA_DAY, 'nghe|' + khoa + '|' + h);
  return { url: url.origin + '/f/' + khoa.split('/').map(encodeURIComponent).join('/') + '?h=' + h + '&s=' + s, han: h };
}

const DE_TOI_DA = 95 * 1024 * 1024; // file đề thầy tải lên (audio cả đề ~ 20–50 MB)
const LOAI_DE = {
  'audio/mpeg': ['audio', 'mp3'], 'audio/mp3': ['audio', 'mp3'], 'audio/mp4': ['audio', 'm4a'], 'audio/x-m4a': ['audio', 'm4a'], 'audio/wav': ['audio', 'wav'], 'audio/x-wav': ['audio', 'wav'],
  'image/png': ['anh', 'png'], 'image/jpeg': ['anh', 'jpg'], 'image/gif': ['anh', 'gif'], 'image/webp': ['anh', 'webp'], 'image/bmp': ['anh', 'bmp'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['goc', 'docx'],
};
const khoaHopLe = (k) => /^[a-z0-9][a-z0-9/_.-]{2,200}$/i.test(k) && !k.includes('..');

/** Khóa gọi hàm sao-luu trên Supabase, tính từ KHOA_DAY (Action day-supabase-functions tính y như vậy) */
async function khoaSaoLuu(KHOA_DAY) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(KHOA_DAY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('sao-luu')))].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export default {
  async scheduled(su, env) {
    const kq = await chaySaoLuu(env, await khoaSaoLuu(String(env.KHOA_DAY || '').trim()), 'tu-dong');
    if (!kq.ok) throw new Error('Sao lưu hỏng: ' + kq.loi); // để Cloudflare ghi nhận lần chạy lỗi
  },

  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    const KHOA_DAY = String(env.KHOA_DAY || '').trim(); // bỏ dấu cách thừa khi dán
    if (!KHOA_DAY) return json(req, { loi: 'Máy chủ tệp chưa cài khóa.' }, 500);

    // ---- Apps Script: đẩy / kiểm tra file ----
    // (Apps Script không gửi được HEAD nên hỏi "đã có chưa" bằng GET kèm x-khoa-day)
    if (url.pathname.startsWith('/f/') && (req.method === 'PUT' || ((req.method === 'HEAD' || req.method === 'GET') && req.headers.has('x-khoa-day')))) {
      if (!bangNhau(req.headers.get('x-khoa-day') || '', KHOA_DAY)) return json(req, { loi: 'Sai khóa.' }, 401);
      const khoa = decodeURIComponent(url.pathname.slice(3));
      if (!khoaHopLe(khoa)) return json(req, { loi: 'Tên file không hợp lệ.' }, 400);
      if (req.method !== 'PUT') { const o = await env.KHO.head(khoa); return json(req, { co: !!o, size: o ? o.size : 0 }, o ? 200 : 404); }
      const loai = req.headers.get('content-type') || 'application/octet-stream';
      await env.KHO.put(khoa, req.body, { httpMetadata: { contentType: loai, cacheControl: 'private, max-age=86400' } });
      return json(req, { ok: true, khoa });
    }

    // ---- Web: xin link nghe có hạn ----
    if (url.pathname === '/ky' && req.method === 'POST') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json(req, { loi: 'Em cần đăng nhập.' }, 401);
      let body; try { body = await req.json(); } catch (e) { return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400); }
      const deId = String(body.de_id || ''), khoa = String(body.khoa || '');
      if (!/^[0-9a-f-]{36}$/.test(deId) || !khoaHopLe(khoa)) return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400);
      // hỏi Supabase bằng chính phiên của học viên: bảo mật theo dòng chỉ trả đề em được xem
      const r = await fetch(env.SB_URL + '/rest/v1/de?select=ds:noi_dung->de->audioR2,anh:noi_dung->de->anhR2&id=eq.' + deId, {
        headers: { apikey: env.SB_KHOA_CONG_KHAI, authorization: auth },
      });
      if (r.status === 401) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Em đăng nhập lại nhé.' }, 401);
      if (!r.ok) return json(req, { loi: 'Chưa kiểm tra được quyền nghe. Em thử lại nhé.' }, 502);
      const ds = await r.json();
      const thuocDe = ds.length && [ds[0].ds, ds[0].anh].some((x) => Array.isArray(x) && x.includes(khoa));
      if (!thuocDe) return json(req, { loi: 'Em chưa được mở file này.' }, 403);
      return json(req, await linkKy(url, KHOA_DAY, khoa));
    }

    // ---- Ảnh đề của bài viết trên lớp: chính học viên đó hoặc thầy (Supabase quyết định ai đọc được bài) ----
    if (url.pathname === '/ky-lop' && req.method === 'POST') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json(req, { loi: 'Em cần đăng nhập.' }, 401);
      let body; try { body = await req.json(); } catch (e) { return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400); }
      const maBai = String(body.ma_bai || ''), ds = (Array.isArray(body.khoa) ? body.khoa : [body.khoa]).map(String).slice(0, 20);
      if (!/^[a-z0-9]{6,40}$/i.test(maBai) || !ds.length || !ds.every((k) => khoaHopLe(k) && k.startsWith('tai/anh/'))) return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400);
      const r = await fetch(env.SB_URL + '/rest/v1/bai_nop?select=anh:tra_loi->trenLop->anh&ma_bai=eq.' + maBai, { headers: { apikey: env.SB_KHOA_CONG_KHAI, authorization: auth } });
      if (r.status === 401) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Em đăng nhập lại nhé.' }, 401);
      if (!r.ok) return json(req, { loi: 'Chưa kiểm tra được quyền xem. Em thử lại nhé.' }, 502);
      const dong = await r.json();
      const anh = dong.length && Array.isArray(dong[0].anh) ? dong[0].anh : [];
      if (!ds.every((k) => anh.includes(k))) return json(req, { loi: 'Em chưa được xem ảnh này.' }, 403);
      const links = {};
      for (const k of ds) links[k] = (await linkKy(url, KHOA_DAY, k)).url;
      return json(req, { links });
    }

    // ---- Học viên tải bản ghi Speaking ----
    if (url.pathname === '/ghi' && req.method === 'POST') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json(req, { loi: 'Em cần đăng nhập.' }, 401);
      const loai = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!DUOI_GHI[loai]) return json(req, { loi: 'Định dạng ghi âm không hỗ trợ.' }, 400);
      if (Number(req.headers.get('content-length') || 0) > GHI_TOI_DA) return json(req, { loi: 'Bản ghi quá dài.' }, 413);
      const ai = await aiDangGoi(env, auth);
      if (ai.hetPhien) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Em đăng nhập lại nhé.' }, 401);
      if (ai.loi) return json(req, { loi: 'Chưa kiểm tra được tài khoản. Em thử lại nhé.' }, 502);
      if (!ai.maHS || !ai.dangHoc) return json(req, { loi: 'Tài khoản này chưa được nộp bài.' }, 403);
      const du = await req.arrayBuffer();
      if (!du.byteLength) return json(req, { loi: 'Bản ghi trống, em ghi lại nhé.' }, 400);
      if (du.byteLength > GHI_TOI_DA) return json(req, { loi: 'Bản ghi quá dài.' }, 413);
      const khoa = 'ghi/' + ai.maHS + '/' + new Date().toISOString().slice(0, 10) + '/' + crypto.randomUUID() + '.' + DUOI_GHI[loai];
      await env.KHO.put(khoa, du, { httpMetadata: { contentType: loai, cacheControl: 'private, max-age=86400' } });
      return json(req, { khoa, size: du.byteLength });
    }

    // ---- Link nghe lại bản ghi: chính học viên đó hoặc thầy ----
    if (url.pathname === '/ky-ghi' && req.method === 'POST') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json(req, { loi: 'Em cần đăng nhập.' }, 401);
      let body; try { body = await req.json(); } catch (e) { return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400); }
      const ds = (Array.isArray(body.khoa) ? body.khoa : [body.khoa]).map(String).slice(0, 60);
      if (!ds.length || !ds.every((k) => khoaHopLe(k) && k.startsWith('ghi/'))) return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400);
      const ai = await aiDangGoi(env, auth);
      if (ai.hetPhien) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Em đăng nhập lại nhé.' }, 401);
      if (ai.loi) return json(req, { loi: 'Chưa kiểm tra được tài khoản. Em thử lại nhé.' }, 502);
      if (!ai.thay && !(ai.maHS && ds.every((k) => k.startsWith('ghi/' + ai.maHS + '/')))) return json(req, { loi: 'Em chưa được nghe bản ghi này.' }, 403);
      const links = {};
      for (const k of ds) links[k] = (await linkKy(url, KHOA_DAY, k)).url;
      return json(req, { links });
    }

    // ---- Học viên tải ảnh đại diện (web đã thu nhỏ còn 512px, webp/jpeg) ----
    if (url.pathname === '/anh' && req.method === 'POST') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json(req, { loi: 'Em cần đăng nhập.' }, 401);
      const loai = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!DUOI_ANH[loai]) return json(req, { loi: 'Ảnh phải là JPG, PNG hoặc WebP.' }, 400);
      if (Number(req.headers.get('content-length') || 0) > ANH_TOI_DA) return json(req, { loi: 'Ảnh quá lớn.' }, 413);
      const ai = await aiDangGoi(env, auth);
      if (ai.hetPhien) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Em đăng nhập lại nhé.' }, 401);
      if (ai.loi) return json(req, { loi: 'Chưa kiểm tra được tài khoản. Em thử lại nhé.' }, 502);
      if (!ai.maHS || !ai.dangHoc) return json(req, { loi: 'Tài khoản này chưa đổi ảnh được.' }, 403);
      const du = await req.arrayBuffer();
      if (!du.byteLength) return json(req, { loi: 'Ảnh trống.' }, 400);
      if (du.byteLength > ANH_TOI_DA) return json(req, { loi: 'Ảnh quá lớn.' }, 413);
      if (!laAnhThat(new Uint8Array(du, 0, Math.min(16, du.byteLength)), loai)) return json(req, { loi: 'File này không phải ảnh.' }, 400);
      const khoa = 'anh/' + ai.maHS + '/' + crypto.randomUUID() + '.' + DUOI_ANH[loai];
      await env.KHO.put(khoa, du, { httpMetadata: { contentType: loai, cacheControl: 'private, max-age=604800' } });
      return json(req, { khoa });
    }

    // ---- Link xem ảnh đại diện: ai đã đăng nhập cũng xin được (tên file ngẫu nhiên, chỉ lộ qua dữ liệu được phép xem) ----
    if (url.pathname === '/ky-anh' && req.method === 'POST') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json(req, { loi: 'Em cần đăng nhập.' }, 401);
      let body; try { body = await req.json(); } catch (e) { return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400); }
      const ds = (Array.isArray(body.khoa) ? body.khoa : [body.khoa]).map(String).slice(0, 200);
      if (!ds.length || !ds.every((k) => /^anh\/[A-Z0-9]+\/[a-z0-9-]{8,60}\.(webp|jpg|png)$/.test(k))) return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400);
      const ai = await aiDangGoi(env, auth);
      if (ai.hetPhien) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Em đăng nhập lại nhé.' }, 401);
      if (ai.loi) return json(req, { loi: 'Chưa kiểm tra được tài khoản. Em thử lại nhé.' }, 502);
      if (!ai.thay && !ai.maHS) return json(req, { loi: 'Tài khoản này chưa xem được ảnh.' }, 403);
      const links = {};
      for (const k of ds) links[k] = (await linkKy(url, KHOA_DAY, k)).url;
      return json(req, { links });
    }

    // ---- Thầy tải file đề lên (Trang thầy · Kho đề · Tải đề lên) ----
    if (url.pathname === '/day-de' && req.method === 'POST') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json(req, { loi: 'Thầy cần đăng nhập.' }, 401);
      const loai = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!LOAI_DE[loai]) return json(req, { loi: 'Loại file này chưa nhận (chỉ mp3 / m4a / wav, ảnh, file Word .docx).' }, 400);
      if (Number(req.headers.get('content-length') || 0) > DE_TOI_DA) return json(req, { loi: 'File lớn hơn 95 MB, thầy nén nhỏ lại giúp em.' }, 413);
      const ai = await aiDangGoi(env, auth);
      if (ai.hetPhien) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Thầy đăng nhập lại nhé.' }, 401);
      if (ai.loi) return json(req, { loi: 'Chưa kiểm tra được tài khoản. Thầy thử lại nhé.' }, 502);
      if (!ai.thay) return json(req, { loi: 'Chỉ thầy tải đề lên được.' }, 403);
      const du = await req.arrayBuffer();
      if (!du.byteLength) return json(req, { loi: 'File trống.' }, 400);
      if (du.byteLength > DE_TOI_DA) return json(req, { loi: 'File lớn hơn 95 MB, thầy nén nhỏ lại giúp em.' }, 413);
      const [thuMuc, duoi] = LOAI_DE[loai];
      if (thuMuc === 'anh' && !laAnhThat(new Uint8Array(du, 0, Math.min(16, du.byteLength)), loai) && loai !== 'image/gif' && loai !== 'image/bmp') return json(req, { loi: 'File này không phải ảnh.' }, 400);
      const khoa = 'tai/' + thuMuc + '/' + new Date().toISOString().slice(0, 7) + '/' + crypto.randomUUID() + '.' + duoi;
      await env.KHO.put(khoa, du, { httpMetadata: { contentType: loai, cacheControl: 'private, max-age=86400' } });
      return json(req, { khoa, size: du.byteLength });
    }

    // ---- Link tải file đề cho thầy (VD file Word gốc) ----
    if (url.pathname === '/ky-thay' && req.method === 'POST') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json(req, { loi: 'Thầy cần đăng nhập.' }, 401);
      let body; try { body = await req.json(); } catch (e) { return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400); }
      const ds = (Array.isArray(body.khoa) ? body.khoa : [body.khoa]).map(String).slice(0, 60);
      if (!ds.length || !ds.every((k) => khoaHopLe(k) && k.startsWith('tai/'))) return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400);
      const ai = await aiDangGoi(env, auth);
      if (ai.hetPhien) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Thầy đăng nhập lại nhé.' }, 401);
      if (ai.loi) return json(req, { loi: 'Chưa kiểm tra được tài khoản. Thầy thử lại nhé.' }, 502);
      if (!ai.thay) return json(req, { loi: 'Chỉ thầy tải được file này.' }, 403);
      const links = {};
      for (const k of ds) links[k] = (await linkKy(url, KHOA_DAY, k)).url;
      return json(req, { links });
    }

    // ---- Thầy tải học liệu (PDF) lên ----
    if (url.pathname === '/hl' && req.method === 'POST') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json(req, { loi: 'Thầy cần đăng nhập.' }, 401);
      if ((req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() !== 'application/pdf') return json(req, { loi: 'Học liệu phải là file PDF.' }, 400);
      if (Number(req.headers.get('content-length') || 0) > HL_TOI_DA) return json(req, { loi: 'File quá lớn (tối đa 60 MB).' }, 413);
      const ai = await aiDangGoi(env, auth);
      if (ai.hetPhien) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Thầy đăng nhập lại nhé.' }, 401);
      if (ai.loi) return json(req, { loi: 'Chưa kiểm tra được tài khoản. Thầy thử lại nhé.' }, 502);
      if (!ai.thay) return json(req, { loi: 'Chỉ thầy tải học liệu lên được.' }, 403);
      const du = await req.arrayBuffer();
      if (du.byteLength > HL_TOI_DA) return json(req, { loi: 'File quá lớn (tối đa 60 MB).' }, 413);
      const dau = new Uint8Array(du, 0, Math.min(5, du.byteLength));
      if (String.fromCharCode(...dau) !== '%PDF-') return json(req, { loi: 'File này không phải PDF.' }, 400);
      const khoa = 'hl/' + crypto.randomUUID() + '.pdf';
      await env.KHO.put(khoa, du, { httpMetadata: { contentType: 'application/pdf', cacheControl: 'private, max-age=86400' } });
      return json(req, { khoa, size: du.byteLength });
    }

    // ---- Link xem / tải học liệu: hỏi Supabase bằng phiên người gọi (bảo mật theo dòng quyết định em thấy được không) ----
    if (url.pathname === '/ky-hl' && req.method === 'POST') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json(req, { loi: 'Em cần đăng nhập.' }, 401);
      let body; try { body = await req.json(); } catch (e) { return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400); }
      const id = String(body.id || '');
      if (!/^[0-9a-f-]{36}$/.test(id)) return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400);
      const [r, ai] = await Promise.all([
        fetch(env.SB_URL + '/rest/v1/hoc_lieu?select=khoa_r2,mo_tu,ma_buoi,loai,ten&id=eq.' + id, { headers: { apikey: env.SB_KHOA_CONG_KHAI, authorization: auth } }),
        aiDangGoi(env, auth),
      ]);
      if (r.status === 401 || ai.hetPhien) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Em đăng nhập lại nhé.' }, 401);
      if (!r.ok || ai.loi) return json(req, { loi: 'Chưa kiểm tra được quyền xem. Em thử lại nhé.' }, 502);
      const ds = await r.json();
      if (!ds.length || !khoaHopLe(ds[0].khoa_r2) || !ds[0].khoa_r2.startsWith('hl/')) return json(req, { loi: 'Em chưa được mở học liệu này.' }, 403);
      const homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
      if (!ai.thay && ds[0].mo_tu && ds[0].mo_tu > homNay) return json(req, { loi: 'Học liệu này mở từ ngày ' + ds[0].mo_tu.split('-').reverse().join('/') + '.' }, 403);
      const { url: link } = await linkKy(url, KHOA_DAY, ds[0].khoa_r2);
      const ten = (ds[0].ma_buoi + '-' + ds[0].loai + ' ' + (ds[0].ten || '')).trim().replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 120) + '.pdf';
      return json(req, { url: link, tai: link + '&ten=' + encodeURIComponent(ten) });
    }

    // ---- Sao lưu dữ liệu (chỉ thầy) ----
    if (url.pathname === '/sao-luu' && req.method === 'POST') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json(req, { loi: 'Thầy cần đăng nhập.' }, 401);
      let body; try { body = await req.json(); } catch (e) { return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400); }
      const ai = await aiDangGoi(env, auth);
      if (ai.hetPhien) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Thầy đăng nhập lại nhé.' }, 401);
      if (ai.loi) return json(req, { loi: 'Chưa kiểm tra được tài khoản. Thầy thử lại nhé.' }, 502);
      if (!ai.thay) return json(req, { loi: 'Chỉ thầy xem được phần sao lưu.' }, 403);
      if (body.viec === 'ds') return json(req, await dsSaoLuu(env));
      if (body.viec === 'chay') { const kq = await chaySaoLuu(env, await khoaSaoLuu(KHOA_DAY), 'bam-tay'); return json(req, kq.ok ? kq : { loi: 'Sao lưu chưa được: ' + kq.loi }, kq.ok ? 200 : 502); }
      if (body.viec === 'tai' && laBanSaoLuu(String(body.khoa || ''))) return json(req, await linkKy(url, KHOA_DAY, body.khoa));
      return json(req, { loi: 'Yêu cầu không hợp lệ.' }, 400);
    }

    // ---- Phát file theo link có hạn ----
    if (url.pathname.startsWith('/f/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const khoa = decodeURIComponent(url.pathname.slice(3));
      const h = Number(url.searchParams.get('h')), s = url.searchParams.get('s') || '';
      if (!khoaHopLe(khoa) || !h || h < Date.now() / 1000) return new Response('Link nghe đã hết hạn, em tải lại trang nhé.', { status: 403, headers: cors(req) });
      if (!bangNhau(s, await hmac(KHOA_DAY, 'nghe|' + khoa + '|' + h))) return new Response('Link không hợp lệ.', { status: 403, headers: cors(req) });
      const meta = await env.KHO.head(khoa);
      if (!meta) return new Response('Không có file.', { status: 404, headers: cors(req) });
      const tong = meta.size;
      // tự đọc header Range (bytes=a-b | bytes=a- | bytes=-n) để trả Content-Range chính xác
      let bd = 0, kt = tong - 1, coRange = false;
      const m = (req.headers.get('range') || '').match(/^bytes=(\d*)-(\d*)$/);
      if (m && (m[1] || m[2])) {
        coRange = true;
        if (m[1]) { bd = Number(m[1]); kt = m[2] ? Math.min(Number(m[2]), tong - 1) : tong - 1; }
        else { bd = Math.max(0, tong - Number(m[2])); kt = tong - 1; }
        if (bd > kt || bd >= tong) return new Response(null, { status: 416, headers: { ...cors(req), 'content-range': 'bytes */' + tong } });
      }
      const hd = new Headers(cors(req));
      meta.writeHttpMetadata(hd);
      hd.set('accept-ranges', 'bytes'); hd.set('etag', meta.httpEtag); hd.set('cache-control', 'private, max-age=3600');
      hd.set('content-length', String(kt - bd + 1));
      const tenTai = url.searchParams.get('ten'); // ?ten=… : tải về (không mở trong trình duyệt)
      if (tenTai && khoa.startsWith('hl/')) hd.set('content-disposition', "attachment; filename=\"" + tenTai.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[^\x20-\x7e]|"/g, '') + "\"; filename*=UTF-8''" + encodeURIComponent(tenTai));
      if (coRange) hd.set('content-range', 'bytes ' + bd + '-' + kt + '/' + tong);
      if (req.method === 'HEAD') return new Response(null, { status: coRange ? 206 : 200, headers: hd });
      const o = await env.KHO.get(khoa, coRange ? { range: { offset: bd, length: kt - bd + 1 } } : {});
      if (!o) return new Response('Không có file.', { status: 404, headers: cors(req) });
      return new Response(o.body, { status: coRange ? 206 : 200, headers: hd });
    }

    return json(req, { loi: 'Không có đường dẫn này.' }, 404);
  },
};
