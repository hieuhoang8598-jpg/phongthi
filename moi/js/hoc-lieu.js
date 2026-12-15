// In-class materials (#/hoc-lieu): handout + slide PDF, mỗi buổi một thẻ, xếp lưới ngang như Extra practice. Buổi mở gần nhất hiện ở đầu ("Buổi tới · xem trước").
// Em chỉ thấy học liệu khóa mình + khóa thầy mở thêm (máy chủ kiểm). Học liệu chưa tới ngày mở: thấy tên, chưa mở được file.
import { h, bao } from './giao-dien.js';
import { layHocLieu, linkHocLieu, daXemHocLieu } from './sb.js';
import { KHOA, MAU_KHOA } from './cau-hinh.js';
import { soDoMa, tenLoai, tenFile, thuTuFile } from './ma-file.js';

const KY = [['L', 'Listening'], ['R', 'Reading'], ['W', 'Writing'], ['S', 'Speaking'], ['G', 'Ngữ pháp'], ['P', 'Ngữ âm'], ['V', 'Từ vựng']];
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
  buoi.forEach((fs) => fs.sort(thuTuFile));
  // "Buổi tới": buổi vừa mở gần nhất (trong 10 ngày), em chưa xem hết
  const vuaMo = [...buoi.entries()].filter(([, fs]) => fs[0].mo_tu && fs[0].mo_tu <= hn && (new Date(hn) - new Date(fs[0].mo_tu)) / 864e5 <= 10)
    .sort((a, b) => b[1][0].mo_tu.localeCompare(a[1][0].mo_tu))[0];
  const q = HL.tim.trim().toLowerCase();
  const coKy = KY.filter(([k]) => cuaKhoa.some((x) => x.ky_nang === k));
  const nutXem = (x, chinh) => h('button', { class: 'nut nho' + (chinh ? ' chinh' : ''), type: 'button', 'aria-label': 'Xem ' + tenFile(x) + ' ' + x.ma_buoi, onclick: () => mo(x, false, S, khung) }, 'Xem');
  const nutTai = (x) => h('button', { class: 'nut nho', type: 'button', 'aria-label': 'Tải về ' + tenFile(x) + ' ' + x.ma_buoi, onclick: () => mo(x, true, S, khung) }, '↓ Tải');

  const tenKy = (k) => (KY.find(([x]) => x === k) || [k, k])[1];
  const theBuoi = ([ma, fs]) => {
    const dau = fs[0], khoa = !daMo(dau), toi = !!vuaMo && vuaMo[0] === ma, xemHet = fs.every((x) => HL.daXem.has(x.id));
    return h('article', { class: 'hl-the' + (khoa ? ' khoa' : '') + (toi ? ' toi' : '') },
      h('div', { class: 'hl-the-dau' },
        h('span', { class: 'ky-nang-nho ' + ('LRWS'.includes(dau.ky_nang) ? dau.ky_nang : 'B'), 'aria-hidden': 'true' }, dau.ky_nang),
        h('span', { class: 'hl-the-buoi' }, tenKy(dau.ky_nang) + ' · Buổi ' + dau.so_buoi),
        khoa ? h('span', { class: 'chip ep-sap' }, 'Mở ngày ' + ngayVN(dau.mo_tu)) : toi ? h('span', { class: 'chip chua' }, 'Buổi tới') : xemHet ? h('span', { class: 'chip xong' }, 'Đã xem') : null),
      h('h2', null, dau.ten || tenKy(dau.ky_nang) + ' buổi ' + dau.so_buoi),
      h('div', { class: 'hl-the-files' }, fs.map((x) => h('div', { class: 'hl-the-dong' },
        h('span', { class: 'hl-the-loai' }, h('b', null, x.loai === 'CN' ? 'Note buổi học ' + ngayVN(x.ngay_hoc) : tenLoai(x.loai)), x.ten && x.ten !== dau.ten ? h('span', { class: 'mo' }, x.ten) : null, x.so_trang ? h('span', { class: 'mo' }, x.so_trang + ' trang') : null),
        khoa ? null : [nutXem(x), nutTai(x)]))),
      h('span', { class: 'mo hl-the-ma' }, 'Mã: ' + ma));
  };

  // một lưới chung (xếp theo kỹ năng, buổi mới trước); lọc kỹ năng bằng hàng nút phía trên
  const thuTu = (k) => KY.findIndex(([x]) => x === k);
  const the = [...buoi.entries()]
    .filter(([ma, fs]) => (!HL.ky || fs[0].ky_nang === HL.ky) && (!q || (ma + ' ' + fs[0].ten + ' ' + tenKy(fs[0].ky_nang) + ' buổi ' + fs[0].so_buoi).toLowerCase().includes(q)))
    .sort((a, b) => thuTu(a[1][0].ky_nang) - thuTu(b[1][0].ky_nang) || b[1][0].so_buoi - a[1][0].so_buoi).map(theBuoi);

  khung.replaceChildren(...[
    h('div', { style: 'display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap' },
      h('div', { style: 'flex:1 1 420px' },
        h('p', { class: 'nhan-nho' }, 'Materials'),
        h('h1', { class: 'tt-tieu' }, 'Học liệu của em'),
        h('p', { class: 'phu', style: 'margin:8px 0 0' }, 'Handout, slide và note sau buổi học của từng buổi. Em xem trước buổi học, xem lại note sau buổi, tải về để tự học khi không có mạng.')),
      cacKhoa.length > 1 ? h('div', { class: 'loc', role: 'group', 'aria-label': 'Khóa' }, cacKhoa.map((k) =>
        h('button', { type: 'button', 'aria-pressed': String(HL.khoa === k), onclick: () => { HL.khoa = k; HL.ky = ''; ve(S, khung); } },
          h('span', { style: 'display:inline-block;width:10px;height:10px;border-radius:999px;margin-right:8px;background:' + MAU_KHOA[k] }), k,
          !S.hs.khoaGoc.length || S.hs.khoaGoc.includes(k) ? null : h('span', { style: 'font-size:12px;opacity:.75' }, ' · thầy mở thêm')))) : null),
    vuaMo ? h('section', { class: 'hl-toi', 'aria-labelledby': 'h-toi' },
      h('div', { style: 'flex:1 1 320px' },
        h('p', { class: 'nhan-nho', style: 'color:#FFA066' }, 'Buổi tới · xem trước nhé'),
        h('h2', { id: 'h-toi' }, vuaMo[1][0].ten || vuaMo[0]),
        h('p', { style: 'margin:8px 0 0;color:#D8CCC2' }, tenKy(vuaMo[1][0].ky_nang) + ' · Buổi ' + vuaMo[1][0].so_buoi + ' · mở từ ' + ngayVN(vuaMo[1][0].mo_tu))),
      h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap' }, vuaMo[1].map((x) => h('div', { class: 'hl-the-file' },
        h('span', { class: 'hl-pdf ' + x.loai.slice(0, 2) }, x.loai.startsWith('SL') ? 'SLIDE' : x.loai === 'CN' ? 'NOTE' : 'PDF'),
        h('span', { style: 'flex:1' }, h('b', null, x.loai === 'CN' ? 'Note buổi học ' + ngayVN(x.ngay_hoc) : tenLoai(x.loai)), h('br'), h('span', { class: 'mo' }, (x.ten && x.ten !== vuaMo[1][0].ten ? x.ten + ' · ' : '') + (x.so_trang ? x.so_trang + ' trang · ' : '') + mb(x.kich_thuoc))),
        nutXem(x, true))))) : null,
    cuaKhoa.length ? h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center' },
      h('input', { type: 'search', class: 'o-tim', placeholder: 'Tìm theo tên bài, kỹ năng, buổi…', 'aria-label': 'Tìm học liệu', value: HL.tim, style: 'flex:1 1 260px',
        oninput: (e) => { HL.tim = e.target.value; clearTimeout(HL.hen); HL.hen = setTimeout(() => { ve(S, khung); const o = khung.querySelector('.o-tim'); if (o) { o.focus(); o.setSelectionRange(o.value.length, o.value.length); } }, 250); } }),
      coKy.length > 1 ? h('div', { class: 'loc', role: 'group', 'aria-label': 'Kỹ năng' },
        h('button', { type: 'button', 'aria-pressed': String(!HL.ky), onclick: () => { HL.ky = ''; ve(S, khung); } }, 'Tất cả'),
        coKy.map(([k, ten]) => h('button', { type: 'button', 'aria-pressed': String(HL.ky === k), onclick: () => { HL.ky = k; ve(S, khung); } }, ten))) : null) : null,
    the.length ? h('div', { class: 'hl-luoi' }, the) : h('p', { class: 'trong' }, cuaKhoa.length ? 'Không có học liệu nào khớp.' : 'Thầy chưa đăng học liệu nào cho khóa này. Em quay lại sau nhé.'),
    cuaKhoa.length ? h('details', { class: 'mf-hop' }, h('summary', null, 'Tên file tải về đọc thế nào?'), soDoMa(false)) : null,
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
