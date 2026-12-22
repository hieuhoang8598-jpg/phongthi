// Sao lưu dữ liệu Supabase vào kho R2 riêng tư: sao-luu/<ngày giờ VN>.jsonl.gz
//   Mỗi bản là một file gzip, mỗi dòng là một bảng (bảng nặng: nhiều dòng) {"bang":"…","dong":[…]}. Khôi phục: supabase/khoi-phuc.py.
//   Tự chạy 2 lần mỗi tuần (wrangler.toml → crons), thầy bấm "Sao lưu ngay" cũng được.
//   Giữ 12 bản gần nhất + bản đầu tiên của mỗi tháng trong 12 tháng.
const DAU = 'sao-luu/', LOI = 'sao-luu/_loi.json';
const GIU_GAN = 12, GIU_THANG = 12;

export const laBanSaoLuu = (k) => /^sao-luu\/\d{4}-\d{2}-\d{2}_\d{6}\.jsonl\.gz$/.test(k);

/** Các bản đang có, mới nhất trước, và lỗi của lần chạy gần nhất (nếu lần đó hỏng) */
export async function dsSaoLuu(env) {
  const ds = [];
  let cursor, loi = null;
  do {
    const r = await env.KHO.list({ prefix: DAU, include: ['customMetadata'], cursor });
    r.objects.forEach((o) => { if (laBanSaoLuu(o.key)) ds.push({ khoa: o.key, luc: o.uploaded.toISOString(), size: o.size, dong: Number(o.customMetadata.dong) || 0, kieu: o.customMetadata.kieu || '' }); });
    cursor = r.truncated ? r.cursor : null;
  } while (cursor);
  ds.sort((a, b) => (a.khoa < b.khoa ? 1 : -1));
  const o = await env.KHO.get(LOI);
  if (o) { try { loi = await o.json(); } catch (e) { } }
  return { ds, loi };
}

/** Bản nào xóa: ngoài 12 bản gần nhất và ngoài bản đầu tháng của 12 tháng gần nhất. ds: khóa, mới nhất trước */
export function canXoa(ds) {
  const giu = new Set(ds.slice(0, GIU_GAN)), dauThang = new Map();
  ds.forEach((k) => dauThang.set(k.slice(DAU.length, DAU.length + 7), k)); // duyệt từ mới tới cũ nên bản cuối cùng ghi vào là bản đầu tháng
  [...dauThang.values()].slice(0, GIU_THANG).forEach((k) => giu.add(k));
  return ds.filter((k) => !giu.has(k));
}

export async function chaySaoLuu(env, khoa, kieu) {
  const goi = (q = '') => fetch(env.SB_URL + '/functions/v1/sao-luu' + q, { headers: { 'x-khoa-sao-luu': khoa } });
  try {
    const r = await goi();
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).loi || 'máy chủ dữ liệu trả lỗi ' + r.status);
    const { bang } = await r.json(), phan = [];
    let dong = 0;
    for (let i = 0; i < bang.length; i += 3) { // 3 bảng một lượt
      const lo = await Promise.all(bang.slice(i, i + 3).map(async (b) => {
        const ra = { so: 0, du: [] };
        for (let tu = '0'; tu;) { // bảng nặng trả về nhiều phần
          const x = await goi('?bang=' + b + '&tu=' + tu);
          if (!x.ok) throw new Error((await x.json().catch(() => ({}))).loi || 'bảng ' + b + ' lỗi ' + x.status);
          const n = Number(x.headers.get('x-so-dong')), tong = Number(x.headers.get('x-tong') ?? NaN), tiep = x.headers.get('x-tiep');
          ra.so += n; ra.du.push(await x.arrayBuffer());
          if (tiep && !n) throw new Error('bảng ' + b + ' không đọc tiếp được');
          if (!tiep && ra.so !== tong) throw new Error('bảng ' + b + ' chỉ được ' + ra.so + '/' + tong + ' dòng');
          tu = tiep;
        }
        return ra;
      }));
      lo.forEach((x) => { dong += x.so; phan.push(...x.du); });
    }
    if (!dong) throw new Error('không đọc được dòng dữ liệu nào');
    const ten = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '');
    const key = DAU + ten + '.jsonl.gz', file = new Blob(phan); // nhiều đoạn gzip nối nhau vẫn là một file gzip đúng chuẩn
    await env.KHO.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: 'application/gzip', cacheControl: 'private, no-store' }, customMetadata: { dong: String(dong), kieu } });
    await env.KHO.delete(LOI);
    const xoa = canXoa((await dsSaoLuu(env)).ds.map((x) => x.khoa));
    if (xoa.length) await env.KHO.delete(xoa);
    return { ok: true, khoa: key, dong, size: file.size };
  } catch (e) {
    await env.KHO.put(LOI, JSON.stringify({ luc: new Date().toISOString(), loi: String(e.message || e).slice(0, 300) }));
    return { ok: false, loi: String(e.message || e).slice(0, 300) };
  }
}
