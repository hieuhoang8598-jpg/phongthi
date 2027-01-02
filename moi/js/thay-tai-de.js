// Trang thầy · Kho đề · "Tải đề lên": kéo thả file Word (+ mp3) → web đọc ngay trên máy → xem kết quả → Lưu.
// Không qua Google Drive / Apps Script. Đề cùng mã đã có thì hỏi trước khi thay.
import { h, bao } from './giao-dien.js';
import { taiFileDe, kiemDeTrung, luuDeTaiLen, layKyNangBoTro, layLopCuaKhoa, layNoiDungLop, luuNoiDungLop, layLoTrinh, luuLoTrinh, layBuoiLop } from './sb.js';
import { gon } from './lo-trinh.js';
import { docFileDe, ghepAudio, bangKyNang, luuFileDe, KHOA_HOC } from './doc-de/xu-ly.js';

const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
const MB = (n) => (n / 1048576).toFixed(n > 10485760 ? 0 : 1) + ' MB';
const MAU = { Reading: 'var(--r, #6B3A1E)', Listening: 'var(--l, #C2410C)', Writing: 'var(--w)', Speaking: 'var(--s)', 'Bài tập': 'var(--cam-dam)' };

/** Mở khung tải đề lên trong `noi`; xong việc gọi `xong()` để tải lại danh sách đề */
export function moTaiDe(noi, xong) {
  const T = { de: [], mp3: [], khoa: KHOA_HOC.slice(), nhom: 'Practice', tuChon: { khoa: false, nhom: false }, ghiDe: false, dangLuu: false, bang: null,
    lop: null, lopKey: '', lopLoi: '', buoi: {} }; // giao đề vào buổi: danh sách lớp + lộ trình từng lớp (đọc khi cần)
  const ds = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const nhap = h('input', { type: 'file', multiple: true, accept: '.docx,.mp3,.m4a,.wav,audio/*', hidden: true, onchange: (e) => { them(e.target.files); e.target.value = ''; } });
  const vung = h('label', { class: 'tai-de-vung', tabindex: '0', onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nhap.click(); } } },
    nhap, h('b', null, 'Kéo thả file vào đây, hoặc bấm để chọn'),
    h('span', { class: 'phu' }, 'File Word .docx (đề Reading / Listening Full test, Writing, Speaking, bài tập về nhà ngắn, bài Grammar / Từ vựng / Reading / IELTS understanding cho Extra practice). Đề Listening: kéo kèm file mp3.'));
  ['dragenter', 'dragover'].forEach((ev) => vung.addEventListener(ev, (e) => { e.preventDefault(); vung.classList.add('dang-keo'); }));
  ['dragleave', 'drop'].forEach((ev) => vung.addEventListener(ev, (e) => { e.preventDefault(); vung.classList.remove('dang-keo'); }));
  vung.addEventListener('drop', (e) => them(e.dataTransfer.files));

  const nutLuu = h('button', { class: 'nut chinh', type: 'button', disabled: true, onclick: () => luuHet() }, 'Lưu đề');
  const chonKhoa = h('div', { class: 'loc', role: 'group', 'aria-label': 'Dùng cho khóa' }, KHOA_HOC.map((k) =>
    h('button', { type: 'button', 'aria-pressed': 'true', onclick: (e) => {
      T.tuChon.khoa = true;
      const co = T.khoa.includes(k); T.khoa = co ? T.khoa.filter((x) => x !== k) : KHOA_HOC.filter((x) => x === k || T.khoa.includes(x));
      e.currentTarget.setAttribute('aria-pressed', String(!co)); capNhat();
    } }, k)));
  const chonNhom = h('div', { class: 'loc', role: 'group', 'aria-label': 'Nhóm' }, ['Practice', 'Bài về nhà'].map((n) =>
    h('button', { type: 'button', 'aria-pressed': String(T.nhom === n), onclick: (e) => {
      T.tuChon.nhom = true; T.nhom = n; veChon(); capNhat(); // vẽ lại thẻ: khối giao bài chỉ có ở nhóm Bài về nhà
    } }, n)));
  const nhacChon = h('p', { class: 'phu', style: 'margin:0;font-size:13px', hidden: true });
  function veChon() {
    chonNhom.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === T.nhom)));
    chonKhoa.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(T.khoa.includes(b.textContent))));
  }
  /** Mọi file đều là bài về nhà (mã có -HW) → tự chọn nhóm Bài về nhà + khóa theo mã (NL / TL / BC). Thầy đã tự bấm chọn thì không đổi nữa. */
  function goiYChon() {
    const ma = T.de.filter((d) => d.kq && !d.kq.chan && d.trangThai !== 'xong').map((d) => d.kq.ma.toUpperCase());
    if (!ma.length) return;
    const laTest = ma.length && ma.every((m) => /^TEST-/i.test(m));
    if (laTest) { // mã TEST-: máy chủ tự xếp nhóm Thi đầu vào, thầy không phải chọn gì
      const bo = [...new Set(ma.map((m) => { const x = /^TEST-(NT|IE)([1-9])-[LRWS]$/i.exec(m); return x ? (x[1].toUpperCase() === 'NT' ? 'NT-' : 'IELTS-') + x[2] : '?'; }))];
      nhacChon.hidden = false; nhacChon.className = bo.includes('?') ? 'canh-bao' : 'phu';
      nhacChon.textContent = bo.includes('?')
        ? '⚠ Mã đề thi đầu vào phải dạng TEST-IE1-R (NT hoặc IE · số đề 1–9 · L / R / W / S). Mã sai thì máy chủ sẽ báo lỗi khi lưu.'
        : 'Mã TEST- nên web tự xếp vào nhóm Thi đầu vào, bộ ' + bo.join(' và ') + '. Học viên thường không nhìn thấy đề này; chỉ khách có mã dự thi mới thấy. Nhóm ở trên không còn tác dụng; khóa thì thầy chọn đúng một cái thôi.';
      veChon(); return;
    }
    const laHW = ma.every((m) => /-HW\d*$/.test(m));
    const KHOA_MA = { NL: KHOA_HOC[0], TL: KHOA_HOC[1], BC: KHOA_HOC[2] };
    const khoa = [...new Set(ma.map((m) => KHOA_MA[m.split('-')[0]] || ''))];
    const motKhoa = laHW && khoa.length === 1 && khoa[0];
    if (!T.tuChon.nhom) T.nhom = laHW ? 'Bài về nhà' : 'Practice';
    if (!T.tuChon.khoa) T.khoa = motKhoa ? [motKhoa] : KHOA_HOC.slice();
    const tron = !laHW && ma.some((m) => /-HW\d*$/.test(m)) && !(T.tuChon.nhom && T.tuChon.khoa); // vừa bài về nhà vừa đề luyện
    nhacChon.hidden = !tron && (!laHW || (T.tuChon.nhom && T.tuChon.khoa));
    nhacChon.className = tron ? 'canh-bao' : 'phu';
    nhacChon.textContent = tron ? '⚠ Đang có cả bài về nhà (mã -HW) lẫn đề khác. Khóa và nhóm áp dụng cho mọi file, thầy nên tải riêng bài về nhà.' : 'Mã có -HW nên web chọn sẵn ' + T.nhom + (motKhoa ? ' · ' + T.khoa.join(', ') : '') + '. Thầy đổi lại được trước khi lưu.';
    veChon();
  }
  const oGhiDe = h('label', { class: 'o-chon' }, h('input', { type: 'checkbox', onchange: (e) => { T.ghiDe = e.target.checked; } }),
    'Đề cùng mã đã có trên web thì thay bằng bản mới (bài nộp cũ vẫn giữ, đề được Mở lại)');

  async function them(files) {
    if (T.dangLuu) return;
    const moi = Array.from(files || []);
    moi.filter((f) => /\.(mp3|m4a|wav)$/i.test(f.name) || /^audio\//.test(f.type)).forEach((f) => { if (!T.mp3.some((x) => x.name === f.name && x.size === f.size)) T.mp3.push(f); });
    const docx = moi.filter((f) => !/\.(mp3|m4a|wav)$/i.test(f.name) && !/^audio\//.test(f.type));
    for (const f of docx) {
      const dong = { kq: null, trangThai: 'doc' };
      T.de = T.de.filter((d) => d.kq ? d.kq.file.name !== f.name : true);
      T.de.push(dong); capNhat();
      dong.kq = await docFileDe(f); dong.trangThai = dong.kq.chan ? 'chan' : 'san';
      goiYChon(); capNhat();
    }
    capNhat();
  }

  /* ---------- Giao đề vào buổi của lớp (không bắt buộc) ----------
     Lớp có lộ trình riêng (1-1) → ghi vào lộ trình của lớp đó.
     Lớp dùng Roadmap chung → ghi vào Roadmap của khóa, nên áp dụng cho mọi lớp cùng khóa (đã báo trước trên giao diện). */
  const lopTheoMa = (ma) => (T.lop || []).find((l) => l.ma === ma) || null;
  const nhanBuoi = (b) => 'Buổi ' + (b.i + 1) + (b.ngay ? ' · ' + b.ngay.slice(8, 10) + '/' + b.ngay.slice(5, 7) : '') + (b.ten ? ' · ' + b.ten : '');
  const themHw = (x, ma) => ({ ...x, hw: [...new Set([...(x.hw || []), ma])] });

  async function taiLop() {
    const key = T.khoa.slice().sort().join('|');
    if (T.lopKey === key) return;
    T.lopKey = key; T.lop = null; T.lopLoi = '';
    try { T.lop = (await Promise.all(T.khoa.map((k) => layLopCuaKhoa(k)))).flat(); }
    catch (e) { T.lop = []; T.lopLoi = e.message || 'Chưa đọc được danh sách lớp.'; }
    T.de.forEach((d) => { if (d.gan) d.gan = d.gan.filter((g) => !g.lop || lopTheoMa(g.lop)); }); // đổi khóa: bỏ lớp không còn trong danh sách
    capNhat();
  }
  async function taiBuoi(maLop) {
    if (T.buoi[maLop]) return;
    const l = lopTheoMa(maLop); if (!l) return;
    T.buoi[maLop] = { dang: true }; capNhat();
    try {
      const [r, lich] = await Promise.all([l.rieng ? layNoiDungLop(maLop) : layLoTrinh(l.khoa), layBuoiLop(maLop).catch(() => null)]);
      const nd = gon(l.rieng ? ((r && r.rieng) || []) : (r || [])), lb = (lich && lich.buoi) || [];
      T.buoi[maLop] = { ds: nd.map((x, i) => ({ i, ten: [(x.ma || []).join(' + '), x.ten].filter(Boolean).join(' · '), ngay: lb[i] ? lb[i].ngay : null })) };
    } catch (e) { T.buoi[maLop] = { loi: e.message || 'Chưa đọc được lộ trình lớp này.' }; }
    capNhat();
  }
  /** Ghi mã đề vào ô "Bài về nhà" của các buổi thầy đã chọn → câu tóm tắt để hiện dưới thẻ đề */
  async function ganHet(maDe, ds) {
    const ok = [], loi = [], daLam = new Set();
    for (const g of ds) {
      const l = lopTheoMa(g.lop); if (!l) continue;
      const khoaDich = (l.rieng ? 'lop:' + l.ma : 'khoa:' + l.khoa) + '|' + g.i;
      if (daLam.has(khoaDich)) continue;
      daLam.add(khoaDich);
      try {
        if (l.rieng) {
          const r = await layNoiDungLop(l.ma), nd = (r && r.rieng) || [];
          if (!nd[g.i]) throw new Error('buổi này không còn trong lộ trình của lớp');
          nd[g.i] = themHw(nd[g.i], maDe);
          await luuNoiDungLop(l.ma, nd, 0);
          ok.push('lớp ' + l.ma + ' buổi ' + (g.i + 1));
        } else {
          const nd = await layLoTrinh(l.khoa);
          if (!nd[g.i]) throw new Error('buổi này không còn trong Roadmap');
          nd[g.i] = themHw(nd[g.i], maDe);
          await luuLoTrinh(l.khoa, nd);
          ok.push('Roadmap ' + l.khoa + ' buổi ' + (g.i + 1) + ' (cả khóa)');
        }
      } catch (e) { loi.push('lớp ' + g.lop + ' buổi ' + (g.i + 1) + ' — ' + (e.message || 'chưa gán được')); }
    }
    T.buoi = {}; // lộ trình vừa đổi: lần sau đọc lại
    return (ok.length ? ' Đã giao vào ' + ok.join(', ') + '.' : '') + (loi.length ? ' ⚠ Chưa giao được: ' + loi.join('; ') + '.' : '');
  }

  function khoiGan(d) {
    if (T.nhom !== 'Bài về nhà' || !['san', 'trung', 'loi'].includes(d.trangThai)) return null;
    if (!d.gan) d.gan = [];
    taiLop(); // đọc danh sách lớp; tự bỏ qua nếu khóa không đổi, đọc lại khi thầy đổi khóa
    const hang = d.gan.map((g, j) => {
      const l = g.lop ? lopTheoMa(g.lop) : null, b = g.lop ? T.buoi[g.lop] : null;
      const oLop = h('select', { 'aria-label': 'Lớp', onchange: (e) => { g.lop = e.target.value; g.i = null; if (g.lop) taiBuoi(g.lop); else capNhat(); } },
        h('option', { value: '' }, '— chọn lớp —'),
        (T.lop || []).map((x) => h('option', { value: x.ma, selected: x.ma === g.lop }, x.ma + ' · ' + x.khoa + (x.rieng ? ' · lộ trình riêng' : ''))));
      const oBuoi = !g.lop ? null
        : !b || b.dang ? h('span', { class: 'phu', style: 'font-size:13px' }, 'đang đọc lộ trình…')
        : b.loi ? h('span', { class: 'loi', style: 'font-size:13px' }, b.loi)
        : !b.ds.length ? h('span', { class: 'canh-bao', style: 'font-size:13px' }, 'Lớp này chưa có lộ trình từng buổi.')
        : h('select', { 'aria-label': 'Buổi', onchange: (e) => { g.i = e.target.value === '' ? null : Number(e.target.value); } },
          h('option', { value: '' }, '— chọn buổi —'), b.ds.map((x) => h('option', { value: String(x.i), selected: g.i === x.i }, nhanBuoi(x))));
      return h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, oLop, oBuoi,
        h('button', { type: 'button', class: 'nut nho', 'aria-label': 'Bỏ dòng giao bài này', onclick: () => { d.gan.splice(j, 1); capNhat(); } }, '✕'),
        l && !l.rieng ? h('span', { class: 'canh-bao', style: 'font-size:13px;flex-basis:100%' }, 'Lớp ' + l.ma + ' dùng Roadmap chung, nên bài này sẽ hiện ở buổi đó cho mọi lớp khóa ' + l.khoa + '.') : null);
    });
    return h('div', { style: 'margin-top:10px;display:flex;flex-direction:column;gap:6px' },
      d.gan.length ? h('div', { class: 'phu', style: 'font-size:13px' }, 'Giao vào buổi của lớp · không bắt buộc. Bỏ trống thì web vẫn tự khớp theo mã buổi như cũ.') : null,
      hang,
      T.lopLoi ? h('span', { class: 'phu', style: 'font-size:13px' }, T.lopLoi) : null,
      h('button', { type: 'button', class: 'nut nho', style: 'align-self:flex-start', onclick: () => { d.gan.push({ lop: '', i: null }); capNhat(); } },
        d.gan.length ? '+ Lớp nữa' : '+ Giao vào buổi của lớp'));
  }

  function theDe(d, i) {
    if (!d.kq) return h('div', { class: 'tai-de-the' }, h('span', { class: 'phu' }, 'Đang đọc file…'));
    const k = d.kq, audio = ghepAudio(k, T.mp3);
    const thieuAudio = k.loai === 'Listening' && !k.chan && audio.filter(Boolean).length < Math.max(1, Math.min(k.canAudio, audio.length || k.canAudio));
    const tt = d.trangThai === 'xong' ? h('span', { class: 'chip xong' }, '✓ Đã lưu')
      : d.trangThai === 'dangLuu' ? h('span', { class: 'chip' }, d.tienDo || 'Đang lưu…')
      : d.trangThai === 'chan' ? h('span', { class: 'chip do' }, 'Chưa lưu được')
      : d.trangThai === 'trung' ? h('span', { class: 'chip do' }, 'Đã có đề cùng mã')
      : d.trangThai === 'loi' ? h('span', { class: 'chip do' }, 'Lỗi khi lưu') : null;
    return h('div', { class: 'tai-de-the' + (k.chan ? ' hong' : '') },
      h('div', { style: 'display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap' },
        h('div', { style: 'flex:1;min-width:240px' },
          h('div', { style: 'display:flex;gap:8px;align-items:baseline;flex-wrap:wrap' },
            h('b', { style: 'font-size:18px' }, k.ma || k.file.name),
            k.loai ? h('span', { style: 'font-weight:600;color:' + (MAU[k.loai] || 'inherit') }, k.veNha ? 'Bài tập tự chấm' : k.soCauNgan ? 'Writing · bài viết ngắn' : k.loai === 'Bài tập' ? (k.mon === 'Vocabulary' ? 'Từ vựng' : k.mon === 'Reading' ? 'Bài đọc' + (k.mucDo ? ' mức ' + k.mucDo : '') : k.mon === 'Understanding' ? 'IELTS understanding' : 'Grammar') + ' · Extra practice' + (k.tenChuDe ? ' · ' + k.tenChuDe : '') : k.loai) : null,
            k.ten ? h('span', null, k.ten) : null),
          h('div', { class: 'phu', style: 'font-size:14px;margin-top:2px' }, k.file.name + (k.chan ? '' : ' · ' + (k.loai === 'Writing' || k.loai === 'Speaking' ? k.soPhan + ' đề' + (k.soCauNgan ? ' · ' + k.soCauNgan + ' câu viết ngắn' : '') : k.loai === 'Bài tập' ? (k.mon === 'Vocabulary' ? k.soCau + ' từ' : k.mon === 'Reading' ? k.soTu + ' từ · ' + k.soCau + ' câu hỏi' : (k.mon === 'Understanding' ? (k.soLT ? 'Lý thuyết ' + k.soLT + ' đoạn · ' : 'chưa có Lý thuyết · ') : '') + k.soPhan + (k.veNha ? ' Ex · ' : ' mức · ') + k.soCau + ' câu' + (k.soHinh ? ' · ' + k.soHinh + ' hình' : '')) : k.soPhan + ' phần · ' + k.soCau + ' câu')))),
        tt,
        d.trangThai !== 'dangLuu' && d.trangThai !== 'xong' ? h('button', { type: 'button', class: 'nut nho', 'aria-label': 'Bỏ file ' + k.file.name, onclick: () => { T.de.splice(i, 1); capNhat(); } }, 'Bỏ') : null),
      k.chan ? h('p', { class: 'loi', style: 'margin:8px 0 0' }, k.chan) : null,
      k.loai === 'Listening' && !k.chan ? h('p', { style: 'margin:8px 0 0;font-size:14px', class: thieuAudio ? 'canh-bao' : 'phu' },
        thieuAudio ? '⚠ Chưa có file audio (' + (k.canAudio > 1 ? k.canAudio + ' file, mỗi Section một file' : '1 file cho cả đề') + '). Kéo file mp3 vào khung trên; tên file nên có mã đề ' + k.ma + '. Lưu không có audio thì học viên chưa nghe được.'
          : '🎧 ' + audio.map((f, n) => f ? (audio.length > 1 ? 'Section ' + (n + 1) + ': ' : '') + f.name + ' (' + MB(f.size) + ')' : null).filter(Boolean).join(' · ')) : null,
      k.loi.length ? h('ul', { class: 'canh-bao', style: 'margin:8px 0 0;padding-left:20px;font-size:14px' }, k.loi.slice(0, 8).map((x) => h('li', null, x))) : null,
      d.thongBao ? h('p', { class: d.trangThai === 'xong' ? 'phu' : 'loi', style: 'margin:8px 0 0;font-size:14px' }, d.thongBao) : null,
      k.chan ? null : khoiGan(d));
  }

  function capNhat() {
    const conLuu = T.de.filter((d) => d.kq && (d.trangThai === 'san' || d.trangThai === 'trung' || d.trangThai === 'loi'));
    dat(ds, T.de.map(theDe), T.mp3.length && !T.de.length ? h('p', { class: 'phu' }, 'Đã nhận ' + T.mp3.length + ' file audio. Kéo thêm file Word của đề.') : null);
    nutLuu.disabled = T.dangLuu || !conLuu.length || !T.khoa.length;
    nutLuu.textContent = T.dangLuu ? 'Đang lưu…' : 'Lưu ' + (conLuu.length || '') + ' đề';
  }

  async function luuHet() {
    if (!T.khoa.length) { bao('Thầy chọn ít nhất một khóa nhé.', 5); return; }
    T.dangLuu = true; capNhat();
    if (!T.bang) T.bang = bangKyNang(await layKyNangBoTro());
    let soXong = 0;
    for (const d of T.de) {
      if (!d.kq || !['san', 'trung', 'loi'].includes(d.trangThai)) continue;
      const k = d.kq;
      d.trangThai = 'dangLuu'; d.thongBao = ''; capNhat();
      try {
        const trung = await kiemDeTrung(k.ma, k.loai, T.khoa);
        if (trung.length && !T.ghiDe) {
          d.trangThai = 'trung'; d.thongBao = 'Mã ' + k.ma + ' đã có ở khóa ' + trung.join(', ') + '. Muốn thay bằng bản này thì tick ô "thay bằng bản mới" rồi bấm Lưu lại (đề sẽ được Mở).';
          capNhat(); continue;
        }
        const kq = await luuFileDe(k, { khoa: T.khoa.slice(), nhom: T.nhom, mp3: ghepAudio(k, T.mp3), ghiDe: T.ghiDe, bang: T.bang },
          { tai: taiFileDe, luu: luuDeTaiLen, tienDo: (s) => { d.tienDo = s; capNhat(); } });
        if (kq.trung) { d.trangThai = 'trung'; d.thongBao = 'Mã ' + k.ma + ' vừa có ở khóa ' + kq.trung.join(', ') + '.'; }
        else {
          d.trangThai = 'xong'; d.thongBao = 'Đã lưu cho ' + kq.khoa.join(', ') + (k.soCau ? ' · học viên thấy đề ngay (F5).' : '.'); soXong++;
          const gan = T.nhom === 'Bài về nhà' ? (d.gan || []).filter((g) => g.lop && g.i != null) : [];
          if (gan.length) { capNhat(); d.thongBao += await ganHet(String(k.ma).toUpperCase(), gan); }
        }
      } catch (e) { d.trangThai = 'loi'; d.thongBao = e.message || 'Chưa lưu được.'; }
      capNhat();
    }
    T.dangLuu = false; capNhat();
    if (soXong) { bao('Đã lưu ' + soXong + ' đề.', 5); xong && xong(); }
  }

  dat(noi, h('section', { class: 'tai-de', 'aria-label': 'Tải đề lên' },
    h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px' },
      h('h2', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:28px' }, 'Tải đề lên'),
      h('button', { class: 'nut', type: 'button', 'aria-label': 'Đóng', style: 'min-height:40px;width:40px;padding:0', onclick: () => { if (!T.dangLuu) noi.replaceChildren(); } }, '✕')),
    vung,
    h('div', { style: 'display:flex;gap:24px;flex-wrap:wrap;align-items:center' },
      h('div', null, h('div', { class: 'phu', style: 'font-size:13px;margin-bottom:4px' }, 'Dùng cho khóa'), chonKhoa),
      h('div', null, h('div', { class: 'phu', style: 'font-size:13px;margin-bottom:4px' }, 'Nhóm'), chonNhom)),
    nhacChon,
    oGhiDe, ds,
    h('div', { style: 'display:flex;gap:12px;align-items:center;flex-wrap:wrap' }, nutLuu,
      h('span', { class: 'phu', style: 'font-size:13px' }, 'Đề lưu xong hiện ngay cho học viên (đề Mở). File Word gốc được lưu kèm để tải lại sau.'))));
  capNhat();
  noi.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
