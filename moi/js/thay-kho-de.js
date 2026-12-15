// Trang thầy · Kho đề: danh sách đề trên Supabase, bật / tắt đề, giao cho lớp, nút Đồng bộ kho đề (Apps Script đọc Drive).
import { h, bao, cho, luc } from './giao-dien.js';
import { layDeThay, suaDe, dongBoKhoDe, layHocVienThay, linkFileThay } from './sb.js';
import { moTaiDe } from './thay-tai-de.js';
import { dangCuaDe, dangWCuaDe, locWriting } from './kho-de.js';

const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
const LOAI = [['', 'Tất cả'], ['Reading', 'Reading'], ['Listening', 'Listening'], ['Writing', 'Writing'], ['Speaking', 'Speaking'], ['khac', 'Kỹ năng / Bài tập']];
const MAU_LOAI = { Reading: 'var(--r, #6B3A1E)', Listening: 'var(--l, #C2410C)', Writing: 'var(--w)', Speaking: 'var(--s)' };
let K = null;
const KHUNG_TAI = h('div');
const DA_GO = 'Đã gỡ khỏi Kho đề'; // Apps Script ghi chữ này khi file không còn trong Kho đề
const daGo = (d) => d.loi === DA_GO;

export async function veKhoDeThay(noi) {
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải kho đề…'));
  try {
    const [de, hv] = await Promise.all([layDeThay(), layHocVienThay()]);
    K = { de, lop: hv.lop, demDe: hv.demDe, loai: (K && K.loai) || '', dang: (K && K.dang) || '', task: (K && K.task) || '', dangW: (K && K.dangW) || '', chiLoi: false, chiGo: false, tim: '' };
  } catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  ve(noi);
}

function moTa(d) {
  if (d.loai === 'Reading' || d.loai === 'Listening') return d.loai + ' · ' + d.so_cau + ' câu';
  if (d.loai === 'Writing' && d.tt && (d.tt.de || []).length && d.tt.de.every((x) => x.cauNgan)) return 'Writing · bài viết ngắn · ' + d.tt.de.reduce((s, x) => s + x.cauNgan, 0) + ' câu';
  if (d.loai === 'Writing') { const dg = dangWCuaDe(d.tt); return d.loai + ((d.tt && d.tt.de) || []).map((x) => ' ' + x.phan).join(' +') + (dg.length ? ' · ' + dg.join(', ') : ''); }
  if (d.loai === 'Speaking') return d.loai;
  if (d.tt && d.tt.veNha) return 'Bài tập tự chấm · ' + d.tt.muc.length + ' Ex · ' + d.so_cau + ' câu';
  if (d.tt && d.tt.mon === 'Reading') return 'Bài đọc mở rộng · mức ' + d.tt.mucDo + ' · ' + d.tt.soTu + ' từ';
  if (d.tt && d.tt.mon === 'Understanding') return 'IELTS understanding · ' + (d.tt.tenChuDe || d.tt.chuDe) + ' · ' + (d.tt.coLT ? 'có Lý thuyết · ' : '') + d.so_cau + ' câu';
  return d.loai + ' · ' + d.so_cau + ' câu';
}

/** Đề tải lên trên web: tải lại file Word gốc. Đề từ Drive: mở file trên Drive. */
function linkFile(d) {
  if (!/^tai\//.test(d.file_id || '')) return h('a', { href: 'https://drive.google.com/file/d/' + encodeURIComponent(d.file_id) + '/view', target: '_blank', rel: 'noopener' }, 'Mở file trên Drive');
  return h('a', { href: '#', onclick: async (e) => {
    e.preventDefault();
    try { const l = await linkFileThay([d.file_id]); if (l[d.file_id]) location.href = l[d.file_id]; } catch (er) { bao(er.message, 6); }
  } }, '↓ File Word gốc');
}
const veKhoDe2 = (noi) => veKhoDeThay(noi);
/** Ô chọn dạng câu hỏi (Nghe / Đọc): chỉ các dạng có trong đề đang dùng */
function chonDang(noi) {
  const dem = {};
  K.de.filter((d) => !daGo(d)).forEach((d) => Object.keys(dangCuaDe(d.tt)).forEach((dg) => { dem[dg] = (dem[dg] || 0) + 1; }));
  const ds = Object.keys(dem).sort((a, b) => dem[b] - dem[a] || a.localeCompare(b));
  if (!ds.length) return null;
  if (K.dang && !dem[K.dang]) K.dang = '';
  return h('label', { class: 'loc-dang' }, h('span', null, 'Dạng câu hỏi'),
    h('select', { onchange: (e) => { K.dang = e.target.value; ve(noi); } }, h('option', { value: '' }, 'Mọi dạng'),
      ds.map((dg) => h('option', { value: dg, selected: dg === K.dang }, dg + ' · ' + dem[dg] + ' đề'))));
}

function ve(noi) {
  const coLoi = K.de.filter((d) => d.loi && !daGo(d)), soGo = K.de.filter(daGo).length;
  const moiNhat = K.de.reduce((m, d) => (d.cap_nhat > m ? d.cap_nhat : m), '');
  const nutDB = h('button', { class: 'nut chinh', type: 'button', style: 'min-height:48px', onclick: async () => {
    nutDB.disabled = true; nutDB.textContent = 'Đang đồng bộ…';
    cho(true, 'Đang đọc thư mục Kho đề trên Drive… (có thể mất 1–3 phút)');
    try {
      const kq = await dongBoKhoDe();
      bao(kq.xong
        ? 'Đã đồng bộ' + (kq.day ? ': cập nhật ' + kq.day + ' đề' : ', không có đề mới') + (kq.loiFile ? ' · ' + kq.loiFile + ' file có lỗi' : '') + '.'
        : 'Đã đọc được một phần, còn ' + kq.conLai + ' file. Máy tự đọc tiếp trong nền, thầy tải lại trang sau ít phút.', 8);
      await veKhoDeThay(noi);
    } catch (e) { bao(e.message, 8); nutDB.disabled = false; nutDB.textContent = 'Đồng bộ kho đề'; }
    finally { cho(false); }
  } }, 'Đồng bộ kho đề');
  const khungTai = KHUNG_TAI; // giữ nguyên khung Tải đề lên (và kết quả) khi vẽ lại trang
  const nutTai = h('button', { class: 'nut', type: 'button', style: 'min-height:48px', onclick: () => moTaiDe(khungTai, () => veKhoDe2(noi)) }, 'Tải đề lên');
  if (K.loai === 'Writing') K.dang = '';
  const W = K.loai === 'Writing' ? locWriting(K.de.filter((d) => !daGo(d) && d.loai === 'Writing'), K, () => ve(noi), 'tkd-dang-w') : null;
  const bang = h('div', { class: 'bang-khung' });
  const veBang = () => {
    const q = K.tim.trim().toLowerCase();
    const ds = K.de.filter((d) => (K.chiGo ? daGo(d) : !daGo(d)) && (!K.chiLoi || d.loi) && (!K.loai || (K.loai === 'khac' ? !MAU_LOAI[d.loai] : d.loai === K.loai)) && (!K.dang || dangCuaDe(d.tt)[K.dang]) && (!W || W.khop(d))
      && (!q || [d.ma_de, d.ten, d.khoa, d.nhom].some((v) => String(v || '').toLowerCase().includes(q))));
    dat(bang, ds.length ? h('table', { class: 'bang' },
      h('thead', null, h('tr', null, ['Mã đề', 'Tên', 'Loại', 'Khóa · nhóm', 'Giao cho lớp', 'Đã nộp', 'Mở cho học viên'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', null, ds.map((d) => dongDe(d)))) : h('p', { class: 'trong' }, 'Không có đề nào khớp.'));
  };
  const dongDe = (d) => {
    const soEm = K.demDe[d.id] ? K.demDe[d.id].size : 0;
    const congTac = h('button', { type: 'button', role: 'switch', class: 'cong-tac', 'aria-checked': String(!!d.mo), 'aria-label': (d.mo ? 'Đóng' : 'Mở') + ' đề ' + d.ma_de,
      disabled: !d.so_cau, title: d.so_cau ? '' : 'Đề lỗi, chưa mở được',
      onclick: async () => {
        const moi = !d.mo; congTac.setAttribute('aria-checked', String(moi)); nhan.textContent = moi ? 'Mở' : 'Đóng';
        try { await suaDe(d.id, { mo: moi }); d.mo = moi; }
        catch (e) { bao(e.message, 6); congTac.setAttribute('aria-checked', String(d.mo)); nhan.textContent = d.mo ? 'Mở' : 'Đóng'; }
      } }, h('span'));
    const nhan = h('span', null, d.mo ? 'Mở' : 'Đóng');
    const go = daGo(d);
    return h('tr', { class: d.loi && !go ? 'thieu' : '', style: go ? 'opacity:.7' : null },
      h('td', null, h('b', null, d.ma_de)),
      h('td', null, d.ten || '—', /^tai\//.test(d.file_id || '') ? h('div', { style: 'font-size:13px' }, linkFile(d)) : null, go ? h('div', { class: 'phu', style: 'font-size:13px' }, 'Đã gỡ khỏi Kho đề · bài nộp cũ vẫn giữ. Thả lại file cùng mã đề là hiện lại.')
        : d.loi ? h('div', { class: 'canh-bao', style: 'font-size:13px' }, '⚠ ' + d.loi) : null),
      h('td', { style: 'font-weight:600;color:' + (MAU_LOAI[d.loai] || 'inherit') }, moTa(d),
        K.dang && dangCuaDe(d.tt)[K.dang] ? h('div', { class: 'phu', style: 'font-size:13px;font-weight:400' }, K.dang + ': câu ' + dangCuaDe(d.tt)[K.dang].map((g) => g.tu + (g.den > g.tu ? '–' + g.den : '')).join(', ')) : null),
      h('td', null, d.khoa + ' · ' + (d.nhom || '')),
      h('td', null, oLop(d)),
      h('td', null, soEm ? soEm + ' em' : '—'),
      h('td', null, go ? h('span', { class: 'phu' }, 'Đã gỡ') : d.so_cau ? h('span', { style: 'display:inline-flex;align-items:center;gap:8px' }, congTac, nhan)
        : d.file_id ? linkFile(d) : '—'));
  };
  const oLop = (d) => {
    const dsLop = K.lop.filter((l) => l.dang_hoc && (!l.khoa || l.khoa === d.khoa));
    const chon = new Set(d.lop || []);
    const nut = h('button', { type: 'button', class: 'nut nho', 'aria-haspopup': 'true' }, chon.size ? [...chon].join(', ') : 'Tất cả');
    const hop = h('div', { class: 'hop-lop', hidden: true });
    const veHop = () => dat(hop,
      h('p', { class: 'phu', style: 'margin:0 0 6px;font-size:12px' }, 'Không chọn lớp nào = mọi lớp của khóa ' + d.khoa),
      dsLop.length ? dsLop.map((l) => h('label', { class: 'o-chon' }, h('input', { type: 'checkbox', checked: chon.has(l.ma), onchange: (e) => { if (e.target.checked) chon.add(l.ma); else chon.delete(l.ma); } }), l.ma)) : h('p', { class: 'phu' }, 'Chưa có lớp của khóa này.'),
      h('div', { style: 'display:flex;gap:6px;margin-top:8px' },
        h('button', { type: 'button', class: 'nut chinh nho', onclick: async () => {
          const lop = [...chon];
          try { await suaDe(d.id, { lop }); d.lop = lop; nut.textContent = lop.length ? lop.join(', ') : 'Tất cả'; hop.hidden = true; }
          catch (e) { bao(e.message, 6); }
        } }, 'Lưu'),
        h('button', { type: 'button', class: 'nut nho', onclick: () => { hop.hidden = true; } }, 'Thôi')));
    nut.addEventListener('click', () => { veHop(); hop.hidden = !hop.hidden; });
    return h('div', { style: 'position:relative' }, nut, hop);
  };
  dat(noi,
    h('div', { style: 'display:flex;align-items:center;gap:16px;flex-wrap:wrap' },
      h('h1', { class: 'tieu-de-trang', style: 'flex:1;margin:0' }, 'Test bank ', h('span', { class: 'phu', style: 'font-size:20px' }, '(' + (K.de.length - soGo) + ' đề)')),
      moiNhat ? h('span', { class: 'phu', style: 'font-size:13px;text-align:right' }, 'Đề cập nhật gần nhất: ' + luc(new Date(moiNhat))) : null,
      nutTai, nutDB),
    h('p', { style: 'margin:8px 0 16px;font-size:14px;color:var(--chu-phu)' }, h('b', null, 'Tải đề lên'), ': kéo thả file Word (+ mp3) vào web, lưu ngay. Hoặc cách cũ: thả file vào Kho đề trên Drive → ', h('b', null, 'Đồng bộ kho đề'), '.'),
    khungTai,
    h('div', { class: 'hv-loc' },
      h('input', { type: 'search', class: 'o-tim', placeholder: 'Tìm mã đề, tên…', 'aria-label': 'Tìm đề', value: K.tim, oninput: (e) => { K.tim = e.target.value; veBang(); } }),
      h('div', { class: 'loc', role: 'group', 'aria-label': 'Lọc loại đề' }, LOAI.map(([k, chu]) => h('button', { type: 'button', 'aria-pressed': String(K.loai === k), onclick: () => { K.loai = k; ve(noi); } }, chu))),
      W ? [W.nhomTask, W.chon] : chonDang(noi),
      coLoi.length ? h('button', { type: 'button', class: 'nut nho', 'aria-pressed': String(K.chiLoi), style: 'color:var(--sai);border-color:var(--sai)', onclick: () => { K.chiLoi = !K.chiLoi; ve(noi); } }, '⚠ Có lỗi (' + coLoi.length + ')') : null,
      soGo ? h('button', { type: 'button', class: 'nut nho', 'aria-pressed': String(K.chiGo), onclick: () => { K.chiGo = !K.chiGo; ve(noi); } }, (K.chiGo ? '← Đề đang dùng' : 'Đã gỡ (' + soGo + ')')) : null),
    bang);
  veBang();
}
