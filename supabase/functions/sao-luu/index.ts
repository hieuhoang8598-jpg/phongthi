// Sao lưu: trả MỘT bảng dưới dạng một dòng {"bang":"…","dong":[…]} nén gzip. Chỉ máy chủ tệp (Cloudflare Worker) gọi được.
//   GET /sao-luu            → { bang: [tên các bảng] }
//   GET /sao-luu?bang=<tên> → gzip; số dòng ở header x-so-dong
// Khóa: máy chủ tệp tính từ KHOA_DAY. Ở đây chỉ giữ dấu vân tay của khóa (_shared/khoa-sao-luu.js), Action tự điền lúc đẩy lên.
import { BANG } from '../_shared/bang-sao-luu.js';
import { DAU_KHOA } from '../_shared/khoa-sao-luu.js';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const KHOA_BI_MAT = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const TRANG = 500; // PostgREST trả tối đa 1.000 dòng mỗi lần

function bangNhau(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const loi = (chu: string, status: number) => new Response(JSON.stringify({ loi: chu }), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

Deno.serve(async (req) => {
  if (!/^[0-9a-f]{64}$/.test(DAU_KHOA)) return loi('Máy chủ dữ liệu chưa cài khóa sao lưu.', 500);
  const bam = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(req.headers.get('x-khoa-sao-luu') || ''));
  if (!bangNhau([...new Uint8Array(bam)].map((x) => x.toString(16).padStart(2, '0')).join(''), DAU_KHOA)) return loi('Khóa sao lưu không khớp.', 401);
  const bang = new URL(req.url).searchParams.get('bang');
  if (!bang) return new Response(JSON.stringify({ bang: Object.keys(BANG) }), { headers: { 'content-type': 'application/json' } });
  const khoaChinh = Object.hasOwn(BANG, bang) ? (BANG as Record<string, string>)[bang] : '';
  if (!khoaChinh) return loi('Không có bảng này.', 400);
  try {
    const nen = new CompressionStream('gzip'), ghi = nen.writable.getWriter(), ma = new TextEncoder();
    const ra = new Response(nen.readable).arrayBuffer();
    ra.catch(() => { });
    let so = 0, tong = 0;
    await ghi.write(ma.encode('{"bang":' + JSON.stringify(bang) + ',"dong":['));
    for (let tu = 0; ; tu += TRANG) {
      const r = await fetch(URL_SB + '/rest/v1/' + bang + '?select=*&order=' + khoaChinh + '&offset=' + tu + '&limit=' + TRANG,
        { headers: { apikey: KHOA_BI_MAT, authorization: 'Bearer ' + KHOA_BI_MAT, prefer: 'count=exact' } });
      if (!r.ok) { await r.body?.cancel(); throw new Error('đọc bảng ' + bang + ' lỗi ' + r.status); }
      const m = (r.headers.get('content-range') || '').match(/^(?:(\d+)-(\d+)|\*)\/(\d+)$/);
      if (!m) throw new Error('bảng ' + bang + ' không trả số dòng');
      // PostgREST xuống dòng giữa các bản ghi; dấu xuống dòng trong nội dung luôn ở dạng \\n nên bỏ xuống dòng thật là an toàn
      const chu = (await r.text()).replace(/[\r\n]+/g, '').trim(), n = m[1] ? Number(m[2]) - Number(m[1]) + 1 : 0;
      tong = Number(m[3]);
      if (n) await ghi.write(ma.encode((so ? ',' : '') + chu.slice(1, -1))); // bỏ [ ] của từng trang để nối thành một mảng
      so += n;
      if (!n || so >= tong) break;
    }
    if (so < tong) throw new Error('bảng ' + bang + ' đọc được ' + so + '/' + tong + ' dòng');
    await ghi.write(ma.encode(']}\n'));
    await ghi.close();
    return new Response(await ra, { headers: { 'content-type': 'application/gzip', 'x-so-dong': String(so) } });
  } catch (e) { return loi((e as Error).message, 502); }
});
