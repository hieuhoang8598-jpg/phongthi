// Materials (#/hoc-lieu): handout + slide PDF theo khóa → kỹ năng → buổi. Buổi mở gần nhất hiện ở đầu ("Buổi tới · xem trước").
// Em chỉ thấy học liệu khóa mình + khóa thầy mở thêm (máy chủ kiểm). Học liệu chưa tới ngày mở: thấy tên, chưa mở được file.
import { h, bao } from './giao-dien.js';
import { layHocLieu, linkHocLieu, daXemHocLieu } from './sb.js';
import { KHOA, MAU_KHOA } from './cau-hinh.js';

const KY = [['L', 'Listening'], ['R', 'Reading'], ['W', 'Writing'], ['S', 'Speaking'], ['G', 'Ngữ pháp'], ['P', 'Ngữ âm'], ['V', 'Từ vựng']];
const TEN_LOAI = { HO: 'Handout', SL: 'Slide' };
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const ngayVN = (s) => String(s).split('-').reverse().join('/').slice(0, 5);
const mb = (n) => (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
let HL = null; // { ds, daXem, khoa, ky, tim }

export async function veHocLieu(S, noi) {
  const khung = h('div', { class: 'khung tt-khung' });
  noi.replaceChildren(khung);
  khung.append(h('p', { class: 'phu' }, 'Đang tải học liệu…'));
  try {
    const d = await layHocLieu();
    const cacKhoa = KHOA.filter((k) => d.ds.some((x) => x.khoa === k));
    HL = { ...d, khoa: HL && cacKhoa.includes(HL.khoa) ? HL.khoa : cacKhoa.includes(S.khoa) ? S.khoa : cacKhoa[0] || S.khoa, ky: (HL && HL.ky) || '', tim: '' };
  } catch (e) {
    khung.replaceChildren(h('p', { class: 'trong' }, /hoc_lieu|does not exist|schema cache/i.test(e.message) ? 'Thầy đang chuẩn bị mục Materials, em quay lại sau nhé.' : e.message));
    return;
  }
  ve(S, khung);
}

function ve(S, khung) {
  const hn = homNay();
  const cacKhoa = KHOA.filter((k) => HL.ds.some((x) => x.khoa === k));
  const cuaKhoa = HL.ds.filter((x) => x.khoa === HL.khoa);
  const daMo = (x) => !x.mo_tu || x.mo_tu <= hn;
  // gộp theo buổi
  const buoi = new Map();
  cuaKhoa.forEach((x) => { if (!buoi.has(x.ma_buoi)) buoi.set(x.ma_buoi, []); buoi.get(x.ma_buoi).push(x); });
  buoi.forEach((fs) => fs.sort((a, b) => a.loai.localeCompare(b.loai)));
  // "Buổi tới": buổi vừa mở gần nhất (trong 10 ngày), em chưa xem hết
  const vuaMo = [...buoi.entries()].filter(([, fs]) => fs[0].mo_tu && fs[0].mo_tu <= hn && (new Date(hn) - new Date(fs[0].mo_tu)) / 864e5 <= 10)
    .sort((a, b) => b[1][0].mo_tu.localeCompare(a[1][0].mo_tu))[0];
  const q = HL.tim.trim().toLowerCase();
  const coKy = KY.filter(([k]) => cuaKhoa.some((x) => x.ky_nang === k));
  const nutXem = (x, chinh) => h('button', { class: 'nut nho' + (chinh ? ' chinh' : ''), type: 'button', onclick: () => mo(x, false, S, khung) }, 'Xem');
  const nutTai = (x) => h('button', { class: 'nut nho', type: 'button', onclick: () => mo(x, true, S, khung) }, '↓ Tải về');

  const dongBuoi = ([ma, fs]) => {
    const dau = fs[0], khoa = !daMo(dau), xemHet = fs.every((x) => HL.daXem.has(x.id));
    return h('div', { class: 'hl-dong' + (khoa ? ' khoa' : '') + (vuaMo && vuaMo[0] === ma ? ' toi' : '') },
      h('span', { class: 'hl-ma' }, ma),
      h('span', { class: 'hl-ten' }, h('b', null, dau.ten || ma),
        vuaMo && vuaMo[0] === ma ? h('span', { class: 'hl-nhan-toi' }, 'Buổi tới') : null,
        !khoa && xemHet ? h('span', { class: 'hl-da-xem' }, '✓ đã xem') : null, h('br'),
        h('span', { class: 'mo' }, fs.map((x) => TEN_LOAI[x.loai] + (x.so_trang ? ' ' + x.so_trang + ' trang' : '')).join(' · '))),
      khoa ? h('span', { class: 'chip', style: 'background:var(--ke-2);color:var(--chu-phu)' }, 'Sắp mở · ' + ngayVN(dau.mo_tu))
        : fs.map((x) => h('span', { class: 'hl-nut' }, fs.length > 1 ? h('span', { class: 'mo' }, TEN_LOAI[x.loai]) : null, nutXem(x), nutTai(x))));
  };

  const nhom = coKy.filter(([k]) => !HL.ky || HL.ky === k).map(([k, ten]) => {
    const ds = [...buoi.entries()].filter(([ma, fs]) => fs[0].ky_nang === k && (!q || (ma + ' ' + fs[0].ten).toLowerCase().includes(q)))
      .sort((a, b) => b[1][0].so_buoi - a[1][0].so_buoi);
    if (!ds.length) return null;
    return h('section', { class: 'hl-nhom', 'aria-label': ten },
      h('h2', null, h('span', { class: 'ky-nang-nho ' + ('LRWS'.includes(k) ? k : 'B') }, k), ten),
      h('div', { class: 'hl-ds' }, ds.map(dongBuoi)));
  }).filter(Boolean);

  khung.replaceChildren(...[
    h('div', { style: 'display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap' },
      h('div', { style: 'flex:1 1 420px' },
        h('p', { class: 'nhan-nho' }, 'Materials'),
        h('h1', { class: 'tt-tieu' }, 'Học liệu của em'),
        h('p', { class: 'phu', style: 'margin:8px 0 0' }, 'Handout và slide của từng buổi. Em xem trước buổi học, tải về để tự học khi không có mạng.'),
        h('p', { class: 'hl-quy-tac' }, h('b', null, 'Cách đọc mã:'), ' ', h('code', null, 'BC-W06-HO'), ' = khóa Bùng cháy · Writing · buổi 06 · Handout',
          h('span', { class: 'hl-gach' }, '|'), 'HO = handout · SL = slide · NL / TL / BC = Nhóm lửa / Thắp lửa / Bùng cháy')),
      cacKhoa.length > 1 ? h('div', { class: 'loc', role: 'group', 'aria-label': 'Khóa' }, cacKhoa.map((k) =>
        h('button', { type: 'button', 'aria-pressed': String(HL.khoa === k), onclick: () => { HL.khoa = k; HL.ky = ''; ve(S, khung); } },
          h('span', { style: 'display:inline-block;width:10px;height:10px;border-radius:999px;margin-right:8px;background:' + MAU_KHOA[k] }), k,
          !S.hs.khoaGoc.length || S.hs.khoaGoc.includes(k) ? null : h('span', { style: 'font-size:12px;opacity:.75' }, ' · thầy mở thêm')))) : null),
    vuaMo ? h('section', { class: 'hl-toi', 'aria-labelledby': 'h-toi' },
      h('div', { style: 'flex:1 1 320px' },
        h('p', { class: 'nhan-nho', style: 'color:#FFA066' }, 'Buổi tới · xem trước nhé'),
        h('h2', { id: 'h-toi' }, vuaMo[0] + (vuaMo[1][0].ten ? ' · ' + vuaMo[1][0].ten : '')),
        h('p', { style: 'margin:8px 0 0;color:#D8CCC2' }, KY.find(([k]) => k === vuaMo[1][0].ky_nang)[1] + ' · mở từ ' + ngayVN(vuaMo[1][0].mo_tu))),
      h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap' }, vuaMo[1].map((x) => h('div', { class: 'hl-the-file' },
        h('span', { class: 'hl-pdf ' + x.loai }, x.loai === 'SL' ? 'SLIDE' : 'PDF'),
        h('span', { style: 'flex:1' }, h('b', null, TEN_LOAI[x.loai]), h('br'), h('span', { class: 'mo' }, (x.so_trang ? x.so_trang + ' trang · ' : '') + mb(x.kich_thuoc))),
        nutXem(x, true))))) : null,
    cuaKhoa.length ? h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center' },
      h('input', { type: 'search', class: 'o-tim', placeholder: 'Tìm theo tên bài, mã buổi…', 'aria-label': 'Tìm học liệu', value: HL.tim, style: 'flex:1 1 260px',
        oninput: (e) => { HL.tim = e.target.value; clearTimeout(HL.hen); HL.hen = setTimeout(() => { ve(S, khung); const o = khung.querySelector('.o-tim'); if (o) { o.focus(); o.setSelectionRange(o.value.length, o.value.length); } }, 250); } }),
      coKy.length > 1 ? h('div', { class: 'loc', role: 'group', 'aria-label': 'Kỹ năng' },
        h('button', { type: 'button', 'aria-pressed': String(!HL.ky), onclick: () => { HL.ky = ''; ve(S, khung); } }, 'Tất cả'),
        coKy.map(([k, ten]) => h('button', { type: 'button', 'aria-pressed': String(HL.ky === k), onclick: () => { HL.ky = k; ve(S, khung); } }, ten))) : null) : null,
    nhom.length ? nhom : h('p', { class: 'trong' }, cuaKhoa.length ? 'Không có học liệu nào khớp.' : 'Thầy chưa đăng học liệu nào cho khóa này. Em quay lại sau nhé.'),
    h('p', { class: 'ht-ghi' }, 'File tải về là PDF, có watermark và chân trang của Lớp thầy Hiếu. Em dùng để tự học, không chia sẻ ra ngoài nhé. Muốn xem học liệu khóa khác thì em nhắn thầy.'),
  ].flat().filter(Boolean));
}

async function mo(x, tai, S, khung) {
  const cua = tai ? null : window.open('', '_blank'); // mở tab ngay lúc bấm để trình duyệt không chặn
  try {
    const l = await linkHocLieu(x.id);
    if (tai) { const a = h('a', { href: l.tai, download: '' }); document.body.append(a); a.click(); a.remove(); }
    else if (cua) cua.location = l.url; else location.href = l.url;
    if (!HL.daXem.has(x.id)) { HL.daXem.add(x.id); daXemHocLieu(x.id); ve(S, khung); }
  } catch (e) { if (cua) cua.close(); bao(e.message, 6); }
}
