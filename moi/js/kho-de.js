// Trang "Kho đề" (Test bank): mọi đề đang mở của khóa, lọc theo loại, nhóm và dạng câu hỏi (Nghe / Đọc).
// Chọn một dạng: chỉ hiện đề có dạng đó, kèm nút vào thẳng từng nhóm câu để luyện riêng.
// Writing: lọc thêm theo Task (Task 1 / Task 2 / Full test) và dạng bài (máy chủ tự gắn, xem migration dang_writing).
import { h } from './giao-dien.js';
import { theDe } from './trang-chu.js';

const LOAI = [['', 'Tất cả'], ['Listening', 'Listening'], ['Reading', 'Reading'], ['Writing', 'Writing'], ['Speaking', 'Speaking'], ['Kỹ năng', 'Bài kỹ năng'], ['Bài tập', 'Bài tập']];
const NHOM = [['', 'Mọi nhóm'], ['Bài về nhà', 'Bài về nhà'], ['Practice', 'Practice']];
const loc = { loai: '', nhom: '', dang: '', task: '', dangW: '' };

/** Dạng bài Writing theo thứ tự hiển thị (khớp tên máy chủ gắn trong supabase/migrations/…_dang_writing.sql) */
export const DANG_W = {
  'Task 1': ['Line graph', 'Bar chart', 'Pie chart', 'Table', 'Mixed charts', 'Process', 'Map'],
  'Task 2': ['Opinion', 'Discussion', 'Advantages – Disadvantages', 'Problem – Solution', 'Two-part question'],
};
const TASK = [['', 'Mọi task'], ['Task 1', 'Task 1'], ['Task 2', 'Task 2'], ['Full', 'Full test']];
/** Các Task có trong một file Writing: ['Task 1', 'Full', …] */
export const taskCuaDe = (tt) => [...new Set(((tt && tt.de) || []).map((x) => x.phan).filter(Boolean))];
/** Các dạng bài Writing có trong một file */
export const dangWCuaDe = (tt) => [...new Set(((tt && tt.de) || []).flatMap((x) => (Array.isArray(x.dang) ? x.dang : [])))];
const thuTuW = (d) => { const ds = [...DANG_W['Task 1'], ...DANG_W['Task 2']]; const i = ds.indexOf(d); return i < 0 ? 99 : i; };

/** Nhóm nút Task + ô chọn dạng bài Writing. de: các đề Writing đang xét; L: { task, dangW }; doi(): vẽ lại. Trả về [nhóm Task, ô dạng] (đã lọc), và hàm lọc. */
export function locWriting(de, L, doi, idChon) {
  const coTask = TASK.filter(([gt]) => !gt || de.some((d) => taskCuaDe(d.tt).includes(gt)));
  if (L.task && !coTask.some(([gt]) => gt === L.task)) L.task = '';
  const theoTask = de.filter((d) => !L.task || taskCuaDe(d.tt).includes(L.task));
  // dạng nào thuộc Task đang chọn (đề Full có cả dạng Task 1 lẫn Task 2)
  const hopTask = (dg) => !L.task || L.task === 'Full' || (DANG_W[L.task] || []).includes(dg) || !thuocTaskNao(dg);
  const dem = {};
  theoTask.forEach((d) => dangWCuaDe(d.tt).filter(hopTask).forEach((dg) => { dem[dg] = (dem[dg] || 0) + 1; }));
  if (L.dangW && !dem[L.dangW]) L.dangW = '';
  const ds = Object.keys(dem).sort((a, b) => thuTuW(a) - thuTuW(b) || a.localeCompare(b));
  const nhomTask = coTask.length > 2 ? h('div', { class: 'loc', role: 'group', 'aria-label': 'Task' }, coTask.map(([gt, chu]) =>
    h('button', { type: 'button', 'aria-pressed': String(L.task === gt), onclick: () => { L.task = gt; doi(); } }, chu))) : null;
  const nhomOpt = (ten) => { const o = ds.filter((dg) => thuocTaskNao(dg) === ten); return o.length ? h('optgroup', { label: ten || 'Khác' }, o.map(opt)) : null; };
  const opt = (dg) => h('option', { value: dg, selected: dg === L.dangW }, dg + ' · ' + dem[dg] + ' đề');
  const chon = ds.length ? h('div', { class: 'loc-dang' },
    h('label', { for: idChon }, 'Dạng bài'),
    h('select', { id: idChon, onchange: (e) => { L.dangW = e.target.value; doi(); } },
      h('option', { value: '' }, 'Mọi dạng (' + ds.length + ' dạng)'), nhomOpt('Task 1'), nhomOpt('Task 2'), nhomOpt('')),
    L.dangW ? h('button', { type: 'button', class: 'nut-chu', onclick: () => { L.dangW = ''; doi(); } }, 'Bỏ lọc dạng') : null) : null;
  const khop = (d) => (!L.task || taskCuaDe(d.tt).includes(L.task)) && (!L.dangW || dangWCuaDe(d.tt).includes(L.dangW));
  return { nhomTask, chon, khop };
}
const thuocTaskNao = (dg) => (DANG_W['Task 1'].includes(dg) ? 'Task 1' : DANG_W['Task 2'].includes(dg) ? 'Task 2' : '');

/** Các nhóm câu của một đề Nghe / Đọc theo dạng (lấy từ phần tóm tắt đề đã lưu): { dạng: [{ id, tu, den, soCau, phan }] } */
export function dangCuaDe(tt) {
  const out = {};
  ((tt && tt.phan) || []).forEach((p) => (p.nhom || []).forEach((g) => {
    if (!g.dang || !g.id) return;
    (out[g.dang] = out[g.dang] || []).push({ id: g.id, tu: g.tu, den: g.den, soCau: g.soCau || (g.den - g.tu + 1), phan: p.ten || '' });
  }));
  return out;
}
const soCauDang = (ds) => ds.reduce((s, g) => s + (g.soCau || 0), 0);

export function veKhoDe(S, noi) {
  const ve = () => {
    const cuaKhoa = S.de.filter((d) => d.khoa === S.khoa);
    // chỉ hiện nút loại nào khóa này đang có đề
    const coLoai = LOAI.filter(([gt]) => !gt || cuaKhoa.some((d) => d.loai === gt));
    if (loc.loai && !coLoai.some(([gt]) => gt === loc.loai)) loc.loai = '';
    const theoLoaiNhom = cuaKhoa.filter((d) => (!loc.loai || d.loai === loc.loai) && (!loc.nhom || d.nhom === loc.nhom));
    // Dạng câu hỏi có trong các đề đang lọc: dạng → số đề, số câu
    const dem = {};
    theoLoaiNhom.forEach((d) => Object.entries(dangCuaDe(d.tt)).forEach(([dang, ds]) => {
      dem[dang] = dem[dang] || { de: 0, cau: 0 }; dem[dang].de++; dem[dang].cau += soCauDang(ds);
    }));
    const dsDang = Object.keys(dem).sort((a, b) => dem[b].de - dem[a].de || a.localeCompare(b));
    if (loc.dang && !dem[loc.dang]) loc.dang = '';
    const laW = loc.loai === 'Writing';
    const W = laW ? locWriting(theoLoaiNhom, loc, ve, 'kd-dang-w') : null;
    const ds = (loc.dang ? theoLoaiNhom.filter((d) => dangCuaDe(d.tt)[loc.dang]) : theoLoaiNhom).filter((d) => !W || W.khop(d));
    const nutLoc = (bo, khoa, nhan) => h('div', { class: 'loc', role: 'group', 'aria-label': nhan }, bo.map(([gt, chu]) =>
      h('button', { type: 'button', 'aria-pressed': String(loc[khoa] === gt), onclick: () => { loc[khoa] = gt; ve(); } }, chu)));
    const chonDang = dsDang.length ? h('div', { class: 'loc-dang' },
      h('label', { for: 'kd-dang' }, 'Dạng câu hỏi'),
      h('select', { id: 'kd-dang', onchange: (e) => { loc.dang = e.target.value; ve(); } },
        h('option', { value: '' }, 'Mọi dạng (' + dsDang.length + ' dạng)'),
        dsDang.map((d) => h('option', { value: d, selected: d === loc.dang }, d + ' · ' + dem[d].de + ' đề'))),
      loc.dang ? h('button', { type: 'button', class: 'nut-chu', onclick: () => { loc.dang = ''; ve(); } }, 'Bỏ lọc dạng') : null) : null;

    // Có lọc dạng: dưới mỗi đề thêm các nhóm câu của dạng đó, bấm là vào làm riêng nhóm câu
    const the = (d) => {
      if (!loc.dang) return theDe(S, d, false);
      const nhom = dangCuaDe(d.tt)[loc.dang] || [];
      return h('div', { class: 'the-de-dang' }, theDe(S, d, false),
        h('div', { class: 'nhom-dang' }, h('span', { class: 'mo' }, 'Luyện riêng ' + loc.dang + ':'),
          nhom.map((g) => h('a', { class: 'nut nho', href: '#/lam/' + encodeURIComponent(d.ma) + '/' + encodeURIComponent(g.id) },
            [g.phan, 'Câu ' + g.tu + (g.den > g.tu ? '–' + g.den : '')].filter(Boolean).join(' · ')))));
    };
    noi.replaceChildren(h('div', { class: 'khung', style: 'padding-top:32px;padding-bottom:48px;display:flex;flex-direction:column;gap:16px' },
      h('div', null, h('p', { class: 'nhan-nho' }, S.khoa), h('h1', { class: 'so', style: 'font-size:48px;margin:4px 0 0' }, 'Kho đề')),
      nutLoc(coLoai, 'loai', 'Loại đề'), nutLoc(NHOM, 'nhom', 'Nhóm'), W ? [W.nhomTask, W.chon] : chonDang,
      h('p', { class: 'mo', style: 'margin:0' }, ds.length + ' đề' + (loc.dang ? ' có dạng ' + loc.dang + ' · ' + dem[loc.dang].cau + ' câu'
        : W && (loc.task || loc.dangW) ? ' · ' + [loc.task === 'Full' ? 'Full test' : loc.task, loc.dangW].filter(Boolean).join(' · ') : '')),
      ds.length ? h('div', { class: 'nhom-the' }, ds.map(the))
        : h('p', { class: 'trong' }, 'Chưa có đề nào ở mục này.')));
  };
  ve();
}
