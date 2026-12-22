// Khách đổi ý sau khi chốt. Chưa đóng tiền và chưa nộp bài → xóa hẳn học viên; còn lại → cho nghỉ học. Khách về Leads, cột Không chốt.
import { h, bao, hoi } from './giao-dien.js';
import { huyChot, luuLead, suaHocVien, doiTrangThaiDK } from './sb.js';

export const LY_DO = ['Học phí', 'Lịch học không hợp', 'Chọn nơi khác', 'Hoãn lại', 'Không liên lạc được', 'Khác'];

/** Hộp hỏi lý do → chuỗi lý do, hoặc null nếu thôi */
export function hoiLyDo({ tieuDe, noiDung, co, nhan = 'Lý do', goiY = LY_DO, cho = 'Chọn hoặc gõ lý do (không bắt buộc)', khong = 'Thôi' }) {
  return new Promise((xong) => {
    const dong = (v) => { nen.remove(); document.removeEventListener('keydown', phim); xong(v); };
    const phim = (e) => { if (e.key === 'Escape') dong(null); };
    const ds = h('datalist', { id: 'ds-ly-do' }, goiY.map((x) => h('option', { value: x })));
    const ld = h('input', { id: 'o-ly-do', list: 'ds-ly-do', maxlength: '300', autocomplete: 'off', placeholder: cho });
    const nen = h('div', { class: 'hop-nen', onclick: (e) => { if (e.target === nen) dong(null); } },
      h('form', { class: 'hop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'hop-ly-do', onsubmit: (e) => { e.preventDefault(); dong(ld.value.trim()); } },
        h('h2', { id: 'hop-ly-do' }, tieuDe), noiDung ? h('p', { class: 'phu' }, noiDung) : null, h('div', { class: 'o' }, h('label', { for: 'o-ly-do' }, nhan), ld, ds),
        h('div', { class: 'hop-nut' }, h('button', { class: 'nut', type: 'button', onclick: () => dong(null) }, khong), h('button', { class: 'nut chinh', type: 'submit' }, co))));
    document.body.append(nen); document.addEventListener('keydown', phim); ld.focus();
  });
}

/** lead: dòng leads đã chốt; dk: các đăng ký của em. Trả về true nếu đã hủy */
export async function huyChotKhach(lead, dk) {
  const ld = await hoiLyDo({ tieuDe: 'Hủy chốt ' + lead.ho_ten + '?', noiDung: 'Tài khoản học viên, đăng ký khóa và điểm danh (nếu có) của em sẽ bị xóa. Khách vẫn còn trong Leads, cột Không chốt.', co: 'Hủy chốt' });
  if (ld == null) return false;
  try { await huyChot(lead.ma_hs, ld); bao('Đã hủy chốt ' + lead.ho_ten + '.', 4); return true; } catch (e) {
    if (!/không xóa được/.test(e.message)) { bao(e.message, 7); return false; }
    if (!(await hoi({ tieuDe: 'Cho em nghỉ học thay vì xóa?', noiDung: e.message + ' Tôi có thể cho em nghỉ học (không đăng nhập được nữa), hủy đăng ký chưa đóng đủ và chuyển khách về cột Không chốt. Bài và phiếu thu vẫn giữ.', co: 'Cho nghỉ học' }))) return false;
    try {
      await suaHocVien(lead.ma_hs, { dang_hoc: false });
      for (const d of dk) if (d.trang_thai === 'Đang học') await doiTrangThaiDK(d.ma, 'Đã hủy');
      await luuLead(lead.id, { buoc: 'Không chốt', ly_do: ld, ket_luc: new Date().toISOString() });
      bao('Đã cho em nghỉ học.', 4); return true;
    } catch (er) { bao(er.message, 7); return false; }
  }
}
