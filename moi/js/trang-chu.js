// Trang "Hôm nay": dải ngọn lửa, bài cần làm, bài vừa chấm, band gần đây, lửa trại lớp.
import { h, svg, THU, ngayNgan, luc, so, tenGoi, chuKyNang } from './giao-dien.js';
import { NEN_CAP } from './ngon-lua.js';
import { avatarLua } from './avatar.js';
import { moDoiAnh } from './ho-so-em.js';
import { LUA } from './cau-hinh.js';
import { laNL, laFull } from './lua.js';
import { theDiemYeu } from './extra.js';
import { xetHan, lanDau, gioHan } from './han.js';

const TEN_PHAN = { Reading: 'passage', Listening: 'section' };

/** Bài nộp của 1 đề (Nghe / Đọc lưu mã dạng "MÃ/PHẠM VI") */
export function baiCuaDe(d, baiNop) {
  const ma = [d.ma, ...d.maCu];
  return baiNop.filter((b) => ma.some((m) => b.maDe === m || b.maDe.startsWith(m + '/')));
}
/** Nháp trên máy có câu trả lời thật không. Mở đề ra xem rồi thoát (nháp rỗng) không tính là đang làm dở. */
function nhapCoBai(n) {
  if (!n || typeof n !== 'object') return false;
  const coChu = (o) => Object.values(o || {}).some((s) => String(s == null ? '' : s).trim());
  const coO = (o) => Object.values(o || {}).some((v) => v != null && v !== '' && !(Array.isArray(v) && !v.length));
  if (n.loai === 'ws') return coChu(n.viet) || Object.values(n.ngan || {}).some(coChu) // đã viết bài hoặc điền ô câu ngắn
    || Object.values(n.noi || {}).some((m) => Object.values(m || {}).some((g) => g && g.khoa)); // hoặc đã ghi âm
  if (n.loai === 'bt') return Object.values(n.tl || {}).some(coO);
  return coO(n.tl) || coO(n.to) || coO(n.toCau) || !!(n.xemLai && n.xemLai.length); // Nghe / Đọc: trả lời, highlight, note, cờ xem lại
}
export function coNhap(maHS, d) {
  try { return nhapCoBai(JSON.parse(localStorage.getItem('plb:nhap:' + maHS + ':' + d.ma) || 'null')); } catch (e) { return false; }
}
/** Đã nộp thì luôn giữ trạng thái đã nộp; nháp lúc đó chỉ là em đang làm lại (dangDo), không phải chưa làm. */
export function trangThaiDe(S, d) {
  const dangDo = coNhap(S.hs.maHS, d);
  const ds = baiCuaDe(d, S.baiNop), n = ds.length;
  if (!n) return dangDo ? { k: 'do', chu: 'Đang làm dở' } : { k: 'chua', chu: 'Chưa làm' };
  if (d.loai === 'Writing' || d.loai === 'Speaking') return { k: 'xong', dangDo, chu: ds[0].trangThai === 'Đã chấm' ? (String(ds[0].diem).includes('/') ? 'Điểm ' : 'Band ') + ds[0].diem : 'Chờ thầy chấm' };
  if (d.loai === 'Bài tập' && ds[0].diem) return { k: 'xong', dangDo, chu: 'Điểm ' + ds[0].diem };
  return { k: 'xong', dangDo, chu: laNL(d.loai) ? 'Đã luyện ' + n + ' lần' : 'Đã nộp' };
}
/** Hạn của một bài về nhà: { k, chip, chu } hoặc null (bài không có hạn) */
export const hanDe = (S, d) => xetHan((S.han || {})[d.id], lanDau(baiCuaDe(d, S.baiNop)));
/** " · hạn 19:00 Thứ Ba 15/12" khi bài chưa nộp và có hạn */
export function dongHan(S, d) {
  const h0 = (S.han || {})[d.id], x = hanDe(S, d);
  return h0 && h0.han && x && (x.k === 'con' || x.k === 'qua' || x.k === 'sap') ? ' · hạn ' + gioHan(h0.han) + (x.k === 'qua' ? ', vẫn nộp được' : '') : '';
}
export function moTaDe(d) {
  if (laNL(d.loai) && d.tt && d.tt.phan) return d.tt.phan.length + ' ' + TEN_PHAN[d.loai] + ' · ' + d.soCau + ' câu';
  if (d.loai === 'Kỹ năng') return 'Bài về nhà kỹ năng · ' + d.soCau + ' câu';
  if ((d.loai === 'Writing' || d.loai === 'Speaking') && d.tt && d.tt.de) {
    const ds = d.tt.de;
    const ngan = ds.reduce((s, x) => s + (x.cauNgan || 0), 0);
    if (ngan && ds.every((x) => x.cauNgan)) return 'Writing bài viết ngắn · ' + ngan + ' câu · ' + (d.tt.thoiGian || 0) + ' phút';
    const dangW = d.loai === 'Writing' ? [...new Set(ds.flatMap((x) => (Array.isArray(x.dang) ? x.dang : [])))] : [];
    return d.loai + ' ' + ds.map((x) => x.phan).join(' + ') + (dangW.length ? ' · ' + dangW.join(', ') : '') + (d.loai === 'Speaking' ? ' · ' + ds.reduce((s, x) => s + (x.soCau || 0), 0) + ' câu' : ' · ' + (d.tt.thoiGian || 0) + ' phút');
  }
  if (d.loai === 'Bài tập' && d.tt && d.tt.veNha) return 'Bài tập' + (d.tt.tenChuDe ? ' ' + d.tt.tenChuDe : '') + ' · ' + d.tt.muc.length + ' Ex · ' + d.soCau + ' câu';
  return d.loai + ' · ' + d.soCau + ' câu';
}
export function theDe(S, d, noi) {
  const st = trangThaiDe(S, d), hn = hanDe(S, d);
  return h('a', { class: 'the-de' + (noi ? ' noi' : ''), href: '#/lam/' + encodeURIComponent(d.ma) },
    h('span', { class: 'ky-nang ' + chuKyNang(d.loai, d.tt && d.tt.kyNang), 'aria-hidden': 'true' }, chuKyNang(d.loai, d.tt && d.tt.kyNang)),
    h('span', { class: 'giua' },
      h('span', { class: 'dong-dau' }, h('span', { class: 'ma' }, d.ma), h('span', { class: 'chip ' + st.k }, st.chu),
        st.dangDo ? h('span', { class: 'chip do' }, 'Đang làm lại') : null, hn ? h('span', { class: 'chip ' + hn.chip }, hn.chu) : null),
      h('span', { class: 'ten' }, d.ten),
      h('span', { class: 'mo' }, moTaDe(d) + (d.nhom === 'Practice' ? ' · Practice' : '') + dongHan(S, d))),
    h('span', { class: 'nut' + (noi ? ' chinh' : ''), 'aria-hidden': 'true' }, st.k === 'do' || st.dangDo ? 'Làm tiếp' : st.k === 'xong' ? 'Làm lại' : 'Bắt đầu'));
}

function daiLua(L, S) {
  const toi = L.cap >= 5;
  const nen = NEN_CAP[L.cap - 1];
  return h('section', { class: 'dai-lua' + (toi ? ' toi' : ''), style: 'background:' + nen, 'aria-labelledby': 'h-lua' },
    h('div', { class: 'khung' },
      h('div', { class: 'tren' },
        h('div', { class: 'vong-anh' },
          avatarLua({ hoTen: S.hs.hoTen, anh: S.hs.anh, cap: L.cap, phanTram: L.phanTram, kichThuoc: 230,
            nhan: 'Ảnh của em trong khung lửa cấp ' + L.cap + ' ' + L.ten + ', ' + L.phanTram + '% tới cấp sau' }),
          h('button', { class: 'nut-chu', type: 'button', onclick: () => moDoiAnh(S, () => window.dispatchEvent(new HashChangeEvent('hashchange'))) }, 'Đổi ảnh')),
        h('div', { class: 'giua' },
          h('p', { class: 'nhan-nho' }, 'Ngọn lửa của em · cấp ' + L.cap + '/6'),
          h('h2', { id: 'h-lua' }, L.ten),
          h('div', { style: 'display:flex;align-items:baseline;gap:10px;margin-top:10px;flex-wrap:wrap' },
            h('span', { class: 'so', style: 'font-size:30px' }, so(L.cui) + ' củi'),
            h('span', { class: 'phu' }, L.capSau ? ['còn ', so(L.con), ' củi nữa thành ', h('b', null, L.capSau)] : 'Em đã lên cấp cao nhất rồi!')),
          h('div', { class: 'thanh', role: 'progressbar', 'aria-label': L.capSau ? 'Tiến tới ' + L.capSau : 'Cấp cao nhất', 'aria-valuenow': L.phanTram, 'aria-valuemin': 0, 'aria-valuemax': 100, style: 'margin-top:10px' },
            h('div', { style: 'width:' + Math.max(2, L.phanTram) + '%' })),
          h('p', { class: 'mo phu', style: 'margin:8px 0 0' }, 'Full test +' + LUA.CUI_FULL + ' · luyện 1 phần +' + LUA.CUI_PHAN + ' · bài khác +' + LUA.CUI_KHAC + ' · tuần đủ ' + LUA.BAI_MOI_TUAN + ' bài +' + LUA.CUI_GIU_CHUOI + ' · Extra practice +' + LUA.CUI_LUYEN + ' mỗi mức (tối đa +' + LUA.CUI_LUYEN_NGAY + '/ngày)')),
        h('div', { class: 'o-chuoi' },
          h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px' },
            h('b', null, L.chuoi ? 'Chuỗi ' + L.chuoi + ' tuần' : 'Bắt đầu chuỗi tuần'),
            h('span', { class: 'mo phu' }, 'tuần này ' + Math.min(L.soTuanNay, LUA.BAI_MOI_TUAN) + '/' + LUA.BAI_MOI_TUAN + ' bài')),
          h('div', { class: 'ba', 'aria-hidden': 'true' }, Array.from({ length: LUA.BAI_MOI_TUAN }, (_, i) => h('span', { class: i < L.soTuanNay ? 'xong' : '' }))),
          h('p', { class: 'mo phu', style: 'margin:8px 0 0' }, L.canTuanNay ? 'Còn ' + L.canTuanNay + ' bài trước Chủ nhật để giữ lửa.' : 'Tuần này đủ bài rồi, giỏi lắm!'))),
      h('ol', { class: 'duong-lua', 'aria-label': 'Con đường lửa' },
        LUA.TEN.map((t, i) => {
          const k = i + 1 < L.cap ? '' : i + 1 === L.cap ? 'dang' : 'chua';
          return h('li', { class: k }, h('b', null, t), h('br'), so(LUA.MOC[i]) + ' củi' + (k === 'dang' ? ' · em đang ở đây' : k === '' ? ' · đã qua' : ''));
        }))));
}

function bandGanDay(S) {
  const full = S.baiNop.filter((b) => laNL(b.loai) && laFull(b) && !isNaN(parseFloat(b.diem)));
  const o = ['Listening', 'Reading'].map((loai) => {
    const ds = full.filter((b) => b.loai === loai);
    if (!ds.length) return null;
    const moi = parseFloat(ds[0].diem), cu = ds[1] ? parseFloat(ds[1].diem) : null;
    const chenh = cu == null ? null : Math.round((moi - cu) * 10) / 10;
    return h('div', { style: 'border-radius:14px;background:var(--nen-phu);padding:12px 14px' },
      h('span', { class: 'chip', style: 'background:var(--' + chuKyNang(loai) + ');color:#fff;border-radius:6px' }, chuKyNang(loai)),
      h('div', { class: 'so', style: 'font-size:34px;margin-top:6px' }, moi.toFixed(1)),
      chenh == null ? h('div', { class: 'mo' }, 'lần đầu làm Full test') :
        h('div', { class: chenh >= 0 ? 'tang' : 'giam', style: 'font-size:12px' }, (chenh >= 0 ? '▲ +' : '▼ −') + Math.abs(chenh).toFixed(1) + ' so với lần trước'));
  }).filter(Boolean);
  // dạng câu yếu nhất trong 10 bài Nghe / Đọc gần nhất
  const gop = {};
  S.baiNop.filter((b) => laNL(b.loai) && b.dangCau).slice(0, 10).forEach((b) => {
    Object.entries(b.dangCau).forEach(([dang, [d, t]]) => { gop[dang] = gop[dang] || [0, 0]; gop[dang][0] += d; gop[dang][1] += t; });
  });
  const yeu = Object.entries(gop).filter(([, [, t]]) => t >= 3).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1])[0];
  return h('div', { class: 'the-phu' },
    h('h2', { style: 'font-size:17px' }, 'Band gần đây'),
    o.length ? h('div', { style: 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px' }, o)
      : h('p', { class: 'phu', style: 'margin:8px 0 0;font-size:14px' }, 'Làm 1 Full test Nghe hoặc Đọc để thấy band của em ở đây.'),
    yeu ? h('p', { class: 'phu', style: 'margin:12px 0 0;font-size:13px' }, 'Dạng em hay sai nhất: ', h('b', null, yeu[0]), ' (' + yeu[1][0] + '/' + yeu[1][1] + ' câu đúng).') : null);
}

function luaTraiLop(S) {
  const ds = S.luaTrai;
  if (!ds || ds.length < 2) return null;
  const mucTieu = ds.length * LUA.BAI_MOI_TUAN, tong = ds.reduce((s, r) => s + r.so_bai, 0);
  const pt = Math.min(100, Math.round(tong / mucTieu * 100));
  const top = ds.slice(0, 3); const toi = ds.findIndex((r) => r.la_toi);
  const hang = (r, i) => h('li', { class: r.la_toi ? 'toi' : '' }, h('b', { style: 'width:18px' }, i + 1), h('span', { style: 'flex:1' }, tenGoi(r.ten) + (r.la_toi ? ' (em)' : '')), h('span', { class: 'mo' }, r.so_bai + ' bài'));
  return h('div', { class: 'the-phu' },
    h('div', { class: 'tieu' }, h('h2', { style: 'font-size:17px' }, 'Lửa trại lớp ' + S.hs.lop), h('span', { class: 'mo phu' }, tong + ' / ' + mucTieu + ' bài')),
    h('div', { class: 'thanh', role: 'progressbar', 'aria-label': 'Mục tiêu tuần của lớp', 'aria-valuenow': pt, 'aria-valuemin': 0, 'aria-valuemax': 100, style: 'background:var(--ke-2);margin-top:10px;max-width:none;height:10px' },
      h('div', { style: 'width:' + Math.max(2, pt) + '%;background:var(--k-bung)' })),
    h('p', { class: 'phu', style: 'margin:8px 0 12px;font-size:13px' }, 'Mục tiêu tuần: mỗi bạn ' + LUA.BAI_MOI_TUAN + ' bài.'),
    h('ol', { class: 'xep-hang' }, top.map(hang), toi > 2 ? hang(ds[toi], toi) : null));
}

/** "V7-T1-R/FULL" → "V7-T1-R · Full test", "X/P2" → "X · Phần 2", "X/P2G1" → "X · Phần 2, nhóm 1" */
export function tenBai(b) {
  const [ma, pv] = b.maDe.split('/');
  if (!pv) return ma;
  const m = pv.toUpperCase().match(/^P(\d)(?:G(\d+))?$/);
  return ma + ' · ' + (pv.toUpperCase() === 'FULL' ? 'Full test' : m ? 'Phần ' + m[1] + (m[2] ? ', nhóm ' + m[2] : '') : pv);
}

const HAN_MOI = 14 * 864e5;
/** Writing / Speaking thầy vừa trả trong 14 ngày mà em chưa mở xem */
export const moiCham = (b, bayGio = new Date()) => (b.loai === 'Writing' || b.loai === 'Speaking') && b.trangThai === 'Đã chấm' && !b.daXem && !!b.chamLuc && bayGio - b.chamLuc < HAN_MOI;

export function veTrangChu(S, noi) {
  const bayGio = new Date();
  const cuaKhoa = S.de.filter((d) => d.khoa === S.khoa);
  const chuaNop = cuaKhoa.filter((d) => d.nhom === 'Bài về nhà' && trangThaiDe(S, d).k !== 'xong'); // bài đã nộp không quay lại đây, kể cả khi em đang làm lại
  const hanCua = (d) => { const x = (S.han || {})[d.id]; return x && x.han && !baiCuaDe(d, S.baiNop).length ? x.han.getTime() : Infinity; };
  const chuaToi = (d) => (hanDe(S, d) || {}).k === 'sap'; // bài của buổi chưa học
  // quá hạn trước, rồi bài gần hạn nhất; bài không có hạn: đang làm dở trước, rồi mới nhất trước
  const canLam = chuaNop.filter((d) => !chuaToi(d)).sort((a, b) => (hanCua(a) === hanCua(b) ? 0 : hanCua(a) - hanCua(b))
    || (coNhap(S.hs.maHS, b) - coNhap(S.hs.maHS, a)) || (new Date(b.capNhat) - new Date(a.capNhat)));
  const sapToi = chuaNop.filter(chuaToi).sort((a, b) => S.han[a.id].moLuc - S.han[b.id].moLuc);
  const quaHan = canLam.filter((d) => (hanDe(S, d) || {}).k === 'qua').length;
  const doDang = cuaKhoa.filter((d) => trangThaiDe(S, d).k === 'do').length;
  const thangNay = S.baiNop.filter((b) => b.nopLuc.getMonth() === bayGio.getMonth() && b.nopLuc.getFullYear() === bayGio.getFullYear()).length;
  // bài thầy vừa trả lên đầu (kể cả bài nộp đã lâu), rồi tới các bài có điểm gần nhất
  const moi = S.baiNop.filter((b) => moiCham(b, bayGio)).sort((a, b) => b.chamLuc - a.chamLuc);
  const daCham = moi.slice(0, 5).concat(S.baiNop.filter((b) => b.diem && !moi.includes(b)).slice(0, Math.max(0, 3 - moi.length)));
  const nhomCham = daCham.length ? h('div', { class: 'nhom-the' },
      h('h2', null, 'Bài đã chấm gần đây'),
      moi.length ? h('p', { class: 'phu', style: 'margin:-6px 0 0' }, 'Thầy vừa trả ' + moi.length + ' bài, em mở xem phần chữa nhé.') : null,
      daCham.map((b) => h('div', { class: 'the-de', style: 'flex-wrap:wrap' },
        h('span', { class: 'ky-nang ' + chuKyNang(b.loai), 'aria-hidden': 'true' }, chuKyNang(b.loai)),
        h('span', { class: 'giua', style: 'min-width:200px' }, h('span', { class: 'ten', style: 'margin:0' }, tenBai(b), moi.includes(b) ? h('span', { class: 'chip moi', style: 'margin-left:8px;vertical-align:middle' }, 'Mới chấm') : null), h('span', { class: 'mo' }, 'Nộp ' + luc(b.nopLuc) + (b.ketQua ? ' · ' + b.ketQua : ''))),
        h('span', { class: 'so', style: 'font-size:36px' }, b.diem),
        h('a', { href: '#/ket-qua/' + encodeURIComponent(b.maBai), style: 'font-weight:600' }, 'Xem lại bài')))) : null;
  const L = S.lua;
  const loiChao = canLam.length
    ? 'Chào ' + tenGoi(S.hs.hoTen) + ', hôm nay làm ' + Math.min(canLam.length, Math.max(1, L.canTuanNay || 1)) + ' bài nhé'
    : 'Chào ' + tenGoi(S.hs.hoTen) + ', em làm hết bài về nhà rồi';

  noi.replaceChildren(
    daiLua(L, S),
    h('div', { class: 'khung hai-cot' },
      h('section', { class: 'cot-chinh', 'aria-labelledby': 'h-homnay' },
        h('div', null,
          h('p', { class: 'nhan-nho' }, THU[bayGio.getDay()] + ', ' + ngayNgan(bayGio) + ' · ' + S.khoa),
          h('h1', { id: 'h-homnay' }, loiChao),
          h('p', { class: 'phu', style: 'margin:8px 0 0' }, quaHan ? 'Em có ' + quaHan + ' bài quá hạn. Vẫn nộp được, làm sớm nhé.' : canLam.length ? 'Bài gần hạn nhất ở trên cùng. Mỗi bài nộp là thêm củi cho ngọn lửa của em.' : 'Vào Kho đề để luyện thêm, hoặc làm lại bài cũ để lên band nhé.')),
        h('div', { class: 'ba-o' },
          h('div', null, h('div', { class: 'so', style: 'color:var(--cam-dam)' }, canLam.length), h('div', { class: 'nhan' }, 'Bài về nhà cần làm')),
          h('div', null, h('div', { class: 'so', style: 'color:var(--do-dang)' }, doDang), h('div', { class: 'nhan' }, 'Đang làm dở')),
          h('div', null, h('div', { class: 'so', style: 'color:var(--ok)' }, thangNay), h('div', { class: 'nhan' }, 'Đã nộp tháng này'))),
        moi.length ? nhomCham : null, // có bài vừa trả: đưa lên trên cho em thấy ngay
        h('div', { class: 'nhom-the' },
          h('h2', null, 'Bài thầy giao'),
          canLam.length ? canLam.slice(0, 6).map((d, i) => theDe(S, d, i === 0))
            : h('p', { class: 'trong' }, 'Chưa có bài về nhà mới. Em vào ', h('a', { href: '#/kho-de' }, 'Kho đề'), ' để luyện thêm nhé.'),
          canLam.length > 6 ? h('a', { href: '#/kho-de', style: 'font-weight:600' }, 'Xem cả ' + canLam.length + ' bài trong Kho đề') : null),
        sapToi.length ? h('div', { class: 'nhom-the' }, h('h2', null, 'Sắp tới'),
          h('p', { class: 'mo', style: 'margin:-6px 0 0' }, 'Bài của buổi chưa học. Học xong buổi đó rồi làm nhé.'),
          sapToi.slice(0, 3).map((d) => theDe(S, d, false))) : null,
        theDiemYeu(S),
        moi.length ? null : nhomCham),
      h('aside', { class: 'cot-phu', 'aria-label': 'Tiến bộ và lớp' }, bandGanDay(S), luaTraiLop(S))));
}
