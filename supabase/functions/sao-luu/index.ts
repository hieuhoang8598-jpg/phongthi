// Sao lưu: trả MỘT PHẦN của một bảng dưới dạng một dòng {"bang":"…","dong":[…]} nén gzip. Chỉ máy chủ tệp (Cloudflare Worker) gọi được.
//   GET /sao-luu                   → { bang: [tên các bảng] }
//   GET /sao-luu?bang=<tên>&tu=<n> → gzip, đọc từ dòng n. Header: x-so-dong = số dòng trong phần này, x-tong = số dòng cả bảng,
//                                    x-tiep = dòng bắt đầu của phần sau (trống = đã hết bảng)
// Bảng nặng (đề, đáp án, bài nộp) được chia nhiều phần và đọc ít dòng mỗi lượt; lượt nào máy chủ đọc quá lâu thì tự giảm một nửa rồi thử lại.
// Khóa: máy chủ tệp tính từ KHOA_DAY. Ở đây chỉ giữ dấu vân tay của khóa (_shared/khoa-sao-luu.js), Action tự điền lúc đẩy lên.
import { BANG, BANG_MOI } from '../_shared/bang-sao-luu.js';
import { DAU_KHOA } from '../_shared/khoa-sao-luu.js';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const KHOA_BI_MAT = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const NANG = ['de', 'de_dap_an', 'bai_nop'];
const TRANG = 500, TRANG_NANG = 25; // PostgREST trả tối đa 1.000 dòng mỗi lần
const PHAN_TOI_DA = 6_000_000; // ký tự mỗi phần, để không quá giới hạn bộ nhớ / thời gian của hàm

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
  const q = new URL(req.url).searchParams, bang = q.get('bang'), batDau = Math.max(0, Math.floor(Number(q.get('tu')) || 0));
  if (!bang) return new Response(JSON.stringify({ bang: Object.keys(BANG) }), { headers: { 'content-type': 'application/json' } });
  const khoaChinh = Object.hasOwn(BANG, bang) ? (BANG as Record<string, string>)[bang] : '';
  if (!khoaChinh) return loi('Không có bảng này.', 400);
  try {
    const nen = new CompressionStream('gzip'), ghi = nen.writable.getWriter(), ma = new TextEncoder();
    const ra = new Response(nen.readable).arrayBuffer();
    ra.catch(() => { });
    let so = 0, tong = 0, dai = 0, het = false, trang = NANG.includes(bang) ? TRANG_NANG : TRANG;
    await ghi.write(ma.encode('{"bang":' + JSON.stringify(bang) + ',"dong":['));
    while (!het && dai < PHAN_TOI_DA) {
      const tu = batDau + so;
      const r = await fetch(URL_SB + '/rest/v1/' + bang + '?select=*&order=' + khoaChinh + '&offset=' + tu + '&limit=' + trang,
        { headers: { apikey: KHOA_BI_MAT, authorization: 'Bearer ' + KHOA_BI_MAT, prefer: 'count=exact' } });
      if (!r.ok) {
        const l = await r.json().catch(() => ({}));
        if (r.status === 404 && ['PGRST205', '42P01'].includes(l.code) && BANG_MOI.includes(bang)) { het = true; break; }
        if (r.status >= 500 && trang > 1) { trang = Math.ceil(trang / 4); continue; }
        throw new Error('đọc bảng ' + bang + ' từ dòng ' + tu + ' lỗi ' + r.status + (l.code ? ' (' + l.code + ')' : ''));
      }
      const m = (r.headers.get('content-range') || '').match(/^(?:(\d+)-(\d+)|\*)\/(\d+)$/);
      if (!m) throw new Error('bảng ' + bang + ' không trả số dòng');
      // PostgREST xuống dòng giữa các bản ghi; dấu xuống dòng trong nội dung luôn ở dạng \\n nên bỏ xuống dòng thật là an toàn
      const chu = (await r.text()).replace(/[\r\n]+/g, '').trim(), n = m[1] ? Number(m[2]) - Number(m[1]) + 1 : 0;
      tong = Number(m[3]);
      if (n) await ghi.write(ma.encode((so ? ',' : '') + chu.slice(1, -1))); // bỏ [ ] của từng trang để nối thành một mảng
      so += n; dai += chu.length;
      het = !n || batDau + so >= tong;
    }
    if (het && batDau + so < tong) throw new Error('bảng ' + bang + ' đọc được ' + (batDau + so) + '/' + tong + ' dòng');
    await ghi.write(ma.encode(']}\n'));
    await ghi.close();
    return new Response(await ra, { headers: { 'content-type': 'application/gzip', 'x-so-dong': String(so), 'x-tong': String(tong), 'x-tiep': het ? '' : String(batDau + so) } });
  } catch (e) { return loi((e as Error).message, 502); }
});
