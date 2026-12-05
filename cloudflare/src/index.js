// Máy chủ tệp (Cloudflare Worker) cho Phòng làm bài: giữ audio / ảnh / ghi âm trong kho R2 riêng tư.
//
//   PUT  /f/<khóa>                 Apps Script đẩy file lên. Cần header x-khoa-day = KHOA_DAY.
//   HEAD /f/<khóa>                 Apps Script hỏi file đã có chưa. Cần x-khoa-day.
//   POST /ky   {de_id, khoa}       Web xin link nghe / xem ảnh đề có hạn. Cần đăng nhập Supabase (Authorization: Bearer …);
//                                  chỉ cấp khi học viên được xem đề đó và file thuộc đề đó.
//   POST /ghi  (thân = file ghi âm) Học viên tải bản ghi Speaking lên. Cần đăng nhập; lưu vào ghi/<mã HS>/….
//   POST /ky-ghi {khoa}            Link nghe lại bản ghi: chỉ chính học viên đó hoặc thầy.
//   GET  /f/<khóa>?h=…&s=…         Phát file theo link có hạn (hỗ trợ tua: Range).
//
// Bí mật: KHOA_DAY (đặt bằng GitHub Secrets → wrangler secret). Không có trong mã nguồn.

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

const khoaHopLe = (k) => /^[a-z0-9][a-z0-9/_.-]{2,200}$/i.test(k) && !k.includes('..');

export default {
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
      if (coRange) hd.set('content-range', 'bytes ' + bd + '-' + kt + '/' + tong);
      if (req.method === 'HEAD') return new Response(null, { status: coRange ? 206 : 200, headers: hd });
      const o = await env.KHO.get(khoa, coRange ? { range: { offset: bd, length: kt - bd + 1 } } : {});
      if (!o) return new Response('Không có file.', { status: 404, headers: cors(req) });
      return new Response(o.body, { status: coRange ? 206 : 200, headers: hd });
    }

    return json(req, { loi: 'Không có đường dẫn này.' }, 404);
  },
};
