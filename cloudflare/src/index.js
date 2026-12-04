// Máy chủ tệp (Cloudflare Worker) cho Phòng làm bài: giữ audio / ảnh / ghi âm trong kho R2 riêng tư.
//
//   PUT  /f/<khóa>                 Apps Script đẩy file lên. Cần header x-khoa-day = KHOA_DAY.
//   HEAD /f/<khóa>                 Apps Script hỏi file đã có chưa. Cần x-khoa-day.
//   POST /ky   {de_id, khoa}       Web xin link nghe có hạn. Cần đăng nhập Supabase (Authorization: Bearer …);
//                                  chỉ cấp khi học viên được xem đề đó và file thuộc đề đó.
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
    'access-control-allow-headers': 'authorization, content-type, range',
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
const khoaHopLe = (k) => /^[a-z0-9][a-z0-9/_.-]{2,200}$/i.test(k) && !k.includes('..');

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (!env.KHOA_DAY) return json(req, { loi: 'Máy chủ tệp chưa cài khóa.' }, 500);

    // ---- Apps Script: đẩy / kiểm tra file ----
    // (Apps Script không gửi được HEAD nên hỏi "đã có chưa" bằng GET kèm x-khoa-day)
    if (url.pathname.startsWith('/f/') && (req.method === 'PUT' || ((req.method === 'HEAD' || req.method === 'GET') && req.headers.has('x-khoa-day')))) {
      if (!bangNhau(req.headers.get('x-khoa-day') || '', env.KHOA_DAY)) return json(req, { loi: 'Sai khóa.' }, 401);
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
      const r = await fetch(env.SB_URL + '/rest/v1/de?select=ds:noi_dung->de->audioR2&id=eq.' + deId, {
        headers: { apikey: env.SB_KHOA_CONG_KHAI, authorization: auth },
      });
      if (r.status === 401) return json(req, { loi: 'Phiên đăng nhập đã hết hạn. Em đăng nhập lại nhé.' }, 401);
      if (!r.ok) return json(req, { loi: 'Chưa kiểm tra được quyền nghe. Em thử lại nhé.' }, 502);
      const ds = await r.json();
      if (!ds.length || !Array.isArray(ds[0].ds) || !ds[0].ds.includes(khoa)) return json(req, { loi: 'Em chưa được nghe file này.' }, 403);
      const h = Math.floor(Date.now() / 1000) + HAN_LINK_GIAY;
      const s = await hmac(env.KHOA_DAY, 'nghe|' + khoa + '|' + h);
      return json(req, { url: url.origin + '/f/' + khoa.split('/').map(encodeURIComponent).join('/') + '?h=' + h + '&s=' + s, han: h });
    }

    // ---- Phát file theo link có hạn ----
    if (url.pathname.startsWith('/f/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const khoa = decodeURIComponent(url.pathname.slice(3));
      const h = Number(url.searchParams.get('h')), s = url.searchParams.get('s') || '';
      if (!khoaHopLe(khoa) || !h || h < Date.now() / 1000) return new Response('Link nghe đã hết hạn, em tải lại trang nhé.', { status: 403, headers: cors(req) });
      if (!bangNhau(s, await hmac(env.KHOA_DAY, 'nghe|' + khoa + '|' + h))) return new Response('Link không hợp lệ.', { status: 403, headers: cors(req) });
      const range = req.headers.get('range');
      const o = await env.KHO.get(khoa, range ? { range: req.headers } : {});
      if (!o) return new Response('Không có file.', { status: 404, headers: cors(req) });
      const hd = new Headers(cors(req));
      o.writeHttpMetadata(hd);
      hd.set('accept-ranges', 'bytes'); hd.set('etag', o.httpEtag); hd.set('cache-control', 'private, max-age=3600');
      if (range && o.range) {
        const rg = o.range;
        const bd = 'suffix' in rg ? o.size - rg.suffix : (rg.offset ?? 0);
        const dai = 'suffix' in rg ? rg.suffix : (rg.length ?? (o.size - bd));
        hd.set('content-range', 'bytes ' + bd + '-' + (bd + dai - 1) + '/' + o.size); hd.set('content-length', String(dai));
        return new Response(req.method === 'HEAD' ? null : o.body, { status: 206, headers: hd });
      }
      hd.set('content-length', String(o.size));
      return new Response(req.method === 'HEAD' ? null : o.body, { status: 200, headers: hd });
    }

    return json(req, { loi: 'Không có đường dẫn này.' }, 404);
  },
};
