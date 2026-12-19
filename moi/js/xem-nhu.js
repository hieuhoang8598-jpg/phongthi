// Chế độ "Xem như học viên" (thầy mở từ hồ sơ trong My students): dùng phiên đăng nhập của thầy, hiện đúng trang của một em, CHỈ XEM.
//   Mở: địa chỉ #/xem-nhu/<mã HS> (tab mới). Nhớ trong sessionStorage nên tải lại trang vẫn giữ, đóng tab là hết.
//   Chặn ghi ở một chỗ: mọi lệnh gửi Supabase đi qua fetchChiXem; tải tệp lên gọi chanGhi().
//   Đây là chốt an toàn phía trình duyệt cho thầy khỏi bấm nhầm; quyền thật vẫn do máy chủ kiểm.
const KHOA_NHO = 'plb-xem-nhu';
export const LOI_CHI_XEM = 'Thầy đang xem như học viên nên không thao tác được, chỉ xem thôi.';
let HV = null; // { ma, khoa, lop, hocLieu }

/** Mã học viên cần xem (từ địa chỉ hoặc tab đang xem dở), null = vào Trang thầy như thường */
export function maXemNhu() {
  const m = location.hash.match(/^#\/xem-nhu\/(.+)$/);
  try {
    if (m) { const ma = decodeURIComponent(m[1]); sessionStorage.setItem(KHOA_NHO, ma); history.replaceState(null, '', location.pathname + location.search + '#/hom-nay'); return ma; }
    if (/^#\/thay(\/|$)/.test(location.hash)) sessionStorage.removeItem(KHOA_NHO);
    return sessionStorage.getItem(KHOA_NHO);
  } catch (e) { return m ? decodeURIComponent(m[1]) : null; }
}
export const dangXemNhu = () => HV;
export function batXemNhu(ma) {
  HV = { ma, khoa: [], lop: '', hocLieu: [] };
  // bài làm dở, thẻ đã đọc… của học viên không ghi vào máy thầy
  const ghi = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (!String(k).startsWith('plb:')) ghi.call(this, k, v); };
}
export function ghiThongTin(hs) { HV = { ...HV, khoa: hs.khoaGoc, lop: hs.lop, hocLieu: hs.khoaHocLieu }; }
export function thoatXemNhu() {
  const ma = HV && HV.ma;
  try { sessionStorage.removeItem(KHOA_NHO); } catch (e) { }
  location.hash = ma ? '#/thay/hoc-vien/' + encodeURIComponent(ma) : '#/thay';
  location.reload();
}
export function chanGhi() { if (HV) throw new Error(LOI_CHI_XEM); }

/* Cùng điều kiện với máy chủ (duoc_xem_de, duoc_xem_hoc_lieu): thầy đọc được mọi đề nên phải lọc lại cho đúng cái em thấy */
export const emThayDe = (d) => !!d.mo && (!HV.khoa.length || HV.khoa.includes(d.khoa))
  && (!(d.lop || []).length || d.lop.some((x) => x.toLowerCase() === HV.lop.toLowerCase()));
export const emThayHocLieu = (x) => !!x.mo && (!HV.khoa.length || HV.khoa.includes(x.khoa) || HV.hocLieu.includes(x.khoa));

const RPC_DOC = ['han_bai', 'buoi_lop'];
function duocGui(url, cach, than) {
  if (cach === 'GET' || cach === 'HEAD') return true;
  const p = new URL(url, location.href).pathname;
  if (p.startsWith('/auth/v1/')) return true; // giữ phiên đăng nhập của thầy
  if (p.startsWith('/rest/v1/rpc/')) return RPC_DOC.includes(p.split('/').pop());
  if (p === '/functions/v1/nop-bai') { try { return JSON.parse(than).hanh_dong === 'xem'; } catch (e) { return false; } }
  return false;
}
export async function fetchChiXem(url, tuy = {}) {
  const u = typeof url === 'string' ? url : url.url || String(url);
  if (HV && !duocGui(u, String(tuy.method || url.method || 'GET').toUpperCase(), tuy.body))
    return new Response(JSON.stringify({ message: LOI_CHI_XEM, loi: LOI_CHI_XEM }), { status: 403, headers: { 'content-type': 'application/json' } });
  return fetch(url, tuy);
}
