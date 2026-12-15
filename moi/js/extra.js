// Extra practice · Ngữ pháp (màn mẫu 20–23, thầy duyệt 10/12/2026).
//  #/extra                      bản đồ 9 chủ điểm (màn 20)
//  #/extra/<CHỦ ĐIỂM>           các mức và bài của một chủ điểm
//  #/extra/<CHỦ ĐIỂM>/<mã>/<mức> luyện một mức: kiểm tra từng câu, biết đúng sai + giải thích ngay (màn 21), xong mức (màn 22)
//  #/extra/on                   ôn Sổ câu sai
// Đáp án chỉ nằm ở máy chủ (nop-bai: kiem_cau / xong_muc).
import { h, bao } from './giao-dien.js';
import { CHU_DE, MUC, NGUONG, chuDeTheoMa, tienDoChuDe, mucViet } from './ngu-phap.js';
import { kiemCau, kiemTu, xongMuc, taiDeBT, layLuyenMuc, laySoCauSai } from './sb.js';
import { veDocMoRong, deDoc } from './doc-mo-rong.js';
import { veTuVung, deTu, cauTuOn, TEN_KIEU } from './tu-vung.js';
import { tinhLua, maTuan } from './lua.js';
import { LUA } from './cau-hinh.js';
import { demTu } from './lam-ws.js';
import { congLoi, xepLoi } from './loi-viet.js';
import { veHieu, deU } from './luyen-hieu.js';

const TEN_DANG = { mcq: 'Trắc nghiệm', tf: 'Đúng / Sai', fill: 'Điền từ', order: 'Sắp xếp', match: 'Nối', error: 'Tìm lỗi', rewrite: 'Viết lại câu', write: 'Bài viết' };
const TU_TOI_THIEU = 20; // bài viết không ghi số từ tối thiểu (máy chủ cũng dùng số này)
const daDat = (kq) => kq.trangThai === 'dung' || kq.trangThai === 'cho-cham'; // bài viết đã nộp: không tính là sai
export const pt = (x) => Math.round(x * 100) + '%';
export const homNayVN = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
const ICON = {
  dung: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',
  sai: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  so: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/></svg>',
  lui: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
};
export const icon = (k) => { const t = document.createElement('template'); t.innerHTML = ICON[k]; return t.content.firstElementChild; };

/** Hạng mục Extra practice theo thứ tự thầy chốt (10/12/2026; IELTS understanding thêm 15/12/2026). Hạng mục chưa có bài hiện "Sắp có". */
export const HANG_MUC = [
  { k: 'ngu-phap', ten: 'Ngữ pháp', tieuDe: 'Luyện ngữ pháp theo chủ điểm' },
  { k: 'tu-vung', ten: 'Từ vựng', tieuDe: 'Luyện từ vựng theo chủ đề', moTa: 'Luyện từ theo chủ đề IELTS (Education, Environment…), làm và biết đúng sai ngay như Ngữ pháp.' },
  { k: 'understanding', ten: 'IELTS understanding', tieuDe: 'IELTS understanding', moTa: 'Hiểu từng dạng bài IELTS: đọc lý thuyết ngắn, rồi luyện ngay theo 3 mức.' },
  { k: 'shadowing', ten: 'Shadowing', tieuDe: 'Shadowing', moTa: 'Nghe từng câu, ghi âm nói đuổi theo rồi nghe lại để tự so với bản gốc.' },
  { k: 'dictation', ten: 'Dictation', tieuDe: 'Dictation · chép chính tả', moTa: 'Nghe từng câu rồi gõ lại, web tô ngay những chữ em nghe sót hoặc viết sai.' },
  { k: 'dictogloss', ten: 'Dictogloss', tieuDe: 'Dictogloss', moTa: 'Nghe một đoạn ngắn hai lần, ghi ý chính rồi viết lại cả đoạn, sau đó so với đoạn gốc.' },
  { k: 'reading', ten: 'Reading', tieuDe: 'Đọc mở rộng', moTa: 'Đọc bài theo chủ đề em thích, vừa với trình độ của em, kèm vài câu hỏi hiểu ý.' },
  { k: 'free-writing', ten: 'Free writing', tieuDe: 'Viết tự do', moTa: 'Mỗi ngày viết vài dòng về một chủ đề, web đếm số từ và chuỗi ngày em viết.' },
];
const hangMucCo = (S, k) => (k === 'ngu-phap' ? deEP(S).length > 0 : k === 'tu-vung' ? deTu(S).length > 0 : k === 'reading' ? deDoc(S).length > 0 : k === 'understanding' ? deU(S).length > 0 : false); // hạng mục khác: chưa có bài
export function thanhHangMuc(S, dang) {
  return h('nav', { class: 'ep-hang-muc', 'aria-label': 'Hạng mục Extra practice' }, HANG_MUC.map((m) =>
    h('a', { href: m.k === 'ngu-phap' ? '#/extra' : '#/extra/' + m.k, 'aria-current': m.k === dang ? 'page' : null, class: hangMucCo(S, m.k) ? '' : 'sap' },
      m.ten, hangMucCo(S, m.k) || m.k === dang ? null : h('span', { class: 'ep-hm-sap' }, 'Sắp có'))));
}

/** Đề Extra practice của khóa đang chọn (học viên có nhiều khóa: mỗi mã một bản) */
export function deEP(S, mon = 'Grammar') {
  const ds = S.ep.filter((d) => (['Vocabulary', 'Reading', 'Understanding'].includes(d.tt.mon) ? d.tt.mon : 'Grammar') === mon);
  const cua = ds.filter((d) => d.khoa === S.khoa);
  const them = ds.filter((d) => d.khoa !== S.khoa && !cua.some((x) => x.ma === d.ma));
  return cua.concat(them.filter((d, i) => them.findIndex((x) => x.ma === d.ma) === i));
}
const cauDenHan = (S) => S.soSai.filter((x) => x.han <= homNayVN());

/** Việc nên làm: chủ điểm yếu (lượt gần nhất < 80%) rồi câu đến hạn ôn. Dùng cho khung "Nên luyện gì nhỉ?" và thẻ Today. */
export function viecNen(S) {
  const ds = deEP(S), td = tienDoChuDe(ds, S.luyen);
  const yeu = CHU_DE.filter((c) => td[c.ma].yeu).map((c) => {
    const t = td[c.ma], muc = t.mucYeu;
    // bài cần làm lại: lượt gần nhất ở mức yếu
    const l = S.luyen.filter((x) => x.chuDe === c.ma && x.muc === muc).at(-1);
    const de = (l && ds.find((d) => d.id === l.deId)) || ds.find((d) => d.tt.chuDe === c.ma && (d.tt.muc || []).some((m) => m.so === muc));
    return { cd: c, muc, pt: t.phanTramYeu, de, ganNhat: t.ganNhat };
  }).sort((a, b) => a.pt - b.pt);
  return { yeu, on: cauDenHan(S).length, td, ds };
}
const linkLuyen = (cd, de, muc) => '#/extra/' + cd + '/' + encodeURIComponent(de.ma) + '/' + muc;

/* ======================= Bản đồ chủ điểm (màn 20) ======================= */
export function veExtra(S, noi, ma, con) {
  if (ma && chuDeTheoMa(ma)) return veChuDe(S, noi, ma);
  if (ma === 'tu-vung') return veTuVung(S, noi, con);
  if (ma === 'reading' && deDoc(S).length) return veDocMoRong(S, noi);
  if (ma === 'understanding') return veHieu(S, noi, con); // luôn hiện các nhóm, chủ điểm chưa có bài thì "Sắp có"
  const hm = HANG_MUC.find((m) => m.k === ma);
  if (hm && hm.k !== 'ngu-phap') return veSapCo(S, noi, hm);
  const { yeu, on, td, ds } = viecNen(S);
  const tiep = CHU_DE.find((c) => td[c.ma].coBai && td[c.ma].trangThai !== 'vung');
  let goiY = null;
  if (yeu.length) {
    const y = yeu[0];
    goiY = [h('p', { class: 'ep-goi-y-chu' }, yeu.slice(0, 2).map((x, i) => [i ? ', ' : '', h('b', null, x.cd.ten), ' đang đúng ' + pt(x.pt) + ' ở mức ' + MUC[x.muc - 1]]), '.'),
      h('p', { class: 'ep-goi-y-phu' }, 'Luyện lại cho tới khi đúng từ ' + pt(NGUONG) + ' nhé.'),
      y.de ? h('a', { class: 'nut chinh', href: linkLuyen(y.cd.ma, y.de, y.muc) }, 'Luyện ' + y.cd.ten) : null];
  } else if (on) {
    goiY = [h('p', { class: 'ep-goi-y-chu' }, h('b', null, on + ' câu'), ' trong Sổ câu sai đến hạn ôn hôm nay.'),
      h('p', { class: 'ep-goi-y-phu' }, 'Ôn đúng 3 lần là câu đó rời sổ.'), h('a', { class: 'nut chinh', href: '#/extra/on' }, 'Ôn ngay')];
  } else if (tiep) {
    const t = td[tiep.ma];
    goiY = [h('p', { class: 'ep-goi-y-chu' }, t.trangThai === 'chua' ? ['Bắt đầu với ', h('b', null, tiep.ten), '.'] : ['Làm tiếp ', h('b', null, tiep.ten), ', mức ' + MUC[t.mucDang - 1] + '.']),
      h('p', { class: 'ep-goi-y-phu' }, 'Các chủ điểm xếp từ dễ đến khó, đi lần lượt là vừa sức.'), h('a', { class: 'nut chinh', href: '#/extra/' + tiep.ma }, 'Vào ' + tiep.ten)];
  }
  const tuanNay = maTuan(new Date());
  const luyenTuan = S.luyen.filter((l) => !/^[RU]:/.test(l.chuDe) && maTuan(l.luc) === tuanNay && !mucViet(S.ep.find((d) => d.id === l.deId), l.muc)); // bài viết không có đúng sai
  const cauTuan = luyenTuan.reduce((s, l) => s + l.tong, 0), dungTuan = luyenTuan.reduce((s, l) => s + l.dung, 0);
  const denHan = cauDenHan(S).length, conLai = S.soSai.length - denHan;

  noi.replaceChildren(h('div', { class: 'khung hai-cot' },
    h('section', { class: 'cot-chinh', 'aria-labelledby': 'h-ep' },
      h('div', null,
        h('p', { class: 'nhan-nho' }, 'Extra practice'),
        thanhHangMuc(S, 'ngu-phap'),
        h('h1', { id: 'h-ep' }, 'Luyện ngữ pháp theo chủ điểm')),
      goiY ? h('div', { class: 'ep-goi-y' }, h('div', { style: 'flex:1 1 320px' }, h('p', { class: 'ep-goi-y-nhan' }, 'Nên luyện gì nhỉ?'), goiY.slice(0, 2)), goiY[2]) : null,
      !ds.length ? h('p', { class: 'trong' }, 'Thầy đang soạn bài cho Extra practice. Em quay lại sau nhé.') : null,
      h('div', { class: 'ep-luoi' }, CHU_DE.map((c, i) => theChuDe(c, i, td[c.ma])))),
    h('aside', { class: 'cot-phu', 'aria-label': 'Sổ câu sai và tuần này' },
      h('section', { class: 'the-phu' + (denHan ? ' ep-noi' : ''), 'aria-labelledby': 'h-sai' },
        h('h2', { id: 'h-sai', style: 'font-size:17px' }, 'Sổ câu sai'),
        h('div', { style: 'display:flex;align-items:baseline;gap:8px;margin-top:8px' }, h('span', { class: 'so', style: 'font-size:40px;color:var(--cam-dam)' }, denHan), h('span', { class: 'phu', style: 'font-size:14px' }, 'câu đến hạn ôn hôm nay')),
        h('p', { class: 'mo', style: 'margin:8px 0' }, 'Câu em làm sai sẽ quay lại sau 1 ngày, 3 ngày, rồi 7 ngày. Làm đúng cả 3 lần thì câu đó rời sổ.'),
        denHan ? h('a', { class: 'nut chinh', href: '#/extra/on', style: 'width:100%' }, 'Ôn ' + denHan + ' câu') : null,
        conLai > 0 ? h('p', { class: 'mo', style: 'margin:8px 0 0' }, 'Còn ' + conLai + ' câu chờ ôn những ngày tới.') : null),
      theLoiViet(S, td),
      h('section', { class: 'the-phu', 'aria-labelledby': 'h-tuan' },
        h('h2', { id: 'h-tuan', style: 'font-size:17px' }, 'Tuần này'),
        h('div', { style: 'display:flex;align-items:baseline;gap:8px;margin-top:8px' }, h('span', { class: 'so', style: 'font-size:40px' }, cauTuan), h('span', { class: 'phu', style: 'font-size:14px' }, 'câu đã luyện' + (cauTuan ? ' · đúng ' + pt(dungTuan / cauTuan) : ''))),
        h('p', { class: 'mo', style: 'margin:8px 0 0' }, 'Mỗi lần xong một mức +' + LUA.CUI_LUYEN + ' củi, tối đa +' + LUA.CUI_LUYEN_NGAY + ' mỗi ngày.')),
      h('section', { class: 'the-phu', 'aria-labelledby': 'h-vung', style: 'font-size:14px' },
        h('h2', { id: 'h-vung', style: 'font-size:17px' }, 'Cách tính "Vững"'),
        h('p', { class: 'phu', style: 'margin:8px 0 0' }, 'Một mức xong khi em đúng từ ' + pt(NGUONG) + ' trở lên; mức chỉ có bài viết thì nộp đủ bài là xong. Chủ điểm ', h('b', null, 'Vững'), ' khi xong cả 3 mức và lần làm lại sau vài ngày vẫn đúng từ ' + pt(NGUONG) + '.'),
        h('p', { class: 'mo', style: 'margin:6px 0 0' }, 'Điểm Extra practice không tính vào thẻ hành trình.')))));
}

/** Lỗi thầy chữa trong các bài Writing của em (nhãn lỗi, bài chấm từ 14/12/2026) */
function theLoiViet(S, td) {
  const bai = S.baiNop.filter((b) => b.loiViet);
  const ds = xepLoi(congLoi(bai.map((b) => b.loiViet))).slice(0, 6);
  if (!ds.length) return null;
  return h('section', { class: 'the-phu', 'aria-labelledby': 'h-loi-w' },
    h('h2', { id: 'h-loi-w', style: 'font-size:17px' }, 'Lỗi hay gặp trong bài Writing'),
    h('p', { class: 'mo', style: 'margin:6px 0 8px' }, 'Thầy chữa ' + bai.length + ' bài viết của em. Chủ điểm nào sai nhiều thì luyện trước nhé.'),
    h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, ds.map((x) => {
      const co = td[x.ma] && td[x.ma].coBai;
      return h('div', { style: 'display:flex;justify-content:space-between;gap:8px;align-items:center' },
        co ? h('a', { href: '#/extra/' + x.ma, style: 'font-weight:600' }, x.ten) : h('b', null, x.ten),
        h('span', { class: 'chip sai' }, x.so + ' lỗi'));
    })));
}

/** Hạng mục chưa có bài: giới thiệu ngắn, "Sắp có" */
function veSapCo(S, noi, hm) {
  noi.replaceChildren(h('div', { class: 'khung', style: 'padding-top:32px;padding-bottom:48px;display:flex;flex-direction:column;gap:22px' },
    h('div', null, h('p', { class: 'nhan-nho' }, 'Extra practice'), thanhHangMuc(S, hm.k), h('h1', { class: 'ep-h1', id: 'h-ep' }, hm.tieuDe)),
    h('div', { class: 'ep-sap-co' },
      h('span', { class: 'chip ep-sap' }, 'Sắp có'),
      h('p', { style: 'margin:10px 0 0;font-size:17px' }, hm.moTa),
      h('p', { class: 'mo', style: 'margin:8px 0 0' }, 'Thầy đang chuẩn bị bài cho phần này. Trong lúc chờ, em luyện ', h('a', { href: '#/extra' }, 'Ngữ pháp'), ' nhé.'))));
}

function theChuDe(c, i, t) {
  const so = String(i + 1).padStart(2, '0');
  if (!t.coBai) return h('div', { class: 'ep-cd sap' },
    h('span', { class: 'ep-cd-dau' }, h('span', { class: 'ep-cd-so' }, so), h('span', { class: 'chip ep-sap' }, 'Sắp có')),
    h('span', null, h('b', { class: 'ep-cd-ten' }, c.ten), h('span', { class: 'mo' }, c.en)),
    h('span', { class: 'mo' }, 'Thầy đang soạn bài'));
  const chip = t.trangThai === 'vung' ? h('span', { class: 'chip xong' }, 'Vững') : t.yeu ? h('span', { class: 'chip sai' }, 'Điểm yếu')
    : t.trangThai === 'dang' ? h('span', { class: 'chip do' }, 'Đang luyện') : h('span', { class: 'chip ep-chua' }, 'Chưa học');
  const xong = t.muc.filter((m) => m.coCau && m.xong).length, coMuc = t.muc.filter((m) => m.coCau).length;
  const moTa = t.yeu ? MUC[t.mucYeu - 1] + ' đúng ' + pt(t.phanTramYeu)
    : t.trangThai === 'chua' ? t.soBai + ' bài · ' + t.soCau + ' câu'
    : xong + '/' + coMuc + ' mức' + (() => { const ds = t.muc.filter((m) => m.phanTram != null && !m.viet); return ds.length ? ' · đúng ' + pt(ds.reduce((s, m) => s + m.phanTram, 0) / ds.length) : ''; })();
  return h('a', { class: 'ep-cd' + (t.yeu ? ' yeu' : ''), href: '#/extra/' + c.ma },
    h('span', { class: 'ep-cd-dau' }, h('span', { class: 'ep-cd-so' }, so), chip),
    h('span', null, h('b', { class: 'ep-cd-ten' }, c.ten), h('span', { class: 'mo' }, c.en)),
    h('span', { class: 'ep-ba', role: 'img', 'aria-label': MUC.map((m, k) => m + ': ' + (!t.muc[k].coCau ? 'chưa có bài' : t.muc[k].xong ? (t.muc[k].viet ? 'đã nộp bài' : 'xong') : t.muc[k].daLam ? 'đúng ' + pt(t.muc[k].phanTram) : 'chưa làm')).join(', ') },
      t.muc.map((m) => h('span', { class: m.xong ? 'xong' : '', style: !m.xong && m.phanTram != null ? '--p:' + Math.round(m.phanTram * 100) + '%' : null }))),
    h('span', { class: 'phu', style: 'font-size:13px' }, moTa));
}

/* ======================= Một chủ điểm: các mức và bài ======================= */
function veChuDe(S, noi, ma) {
  const c = chuDeTheoMa(ma), ds = deEP(S).filter((d) => d.tt && d.tt.chuDe === ma);
  const t = tienDoChuDe(deEP(S), S.luyen)[ma];
  const luotMoi = (d, so) => S.luyen.filter((l) => l.deId === d.id && l.muc === so).at(-1);
  noi.replaceChildren(h('div', { class: 'khung', style: 'padding-top:32px;padding-bottom:48px;display:flex;flex-direction:column;gap:20px;max-width:900px' },
    h('a', { href: '#/extra', style: 'font-weight:600;align-self:flex-start' }, '← Extra practice'),
    h('div', null, h('p', { class: 'nhan-nho' }, 'Grammar · ' + String(CHU_DE.indexOf(c) + 1).padStart(2, '0')),
      h('h1', { style: 'margin:4px 0 0;font-family:var(--f-tieu-de);font-weight:900;font-size:48px;line-height:1' }, c.ten),
      h('p', { class: 'phu', style: 'margin:6px 0 0' }, c.en + (t.trangThai === 'vung' ? ' · Vững' : ''))),
    !ds.length ? h('p', { class: 'trong' }, 'Thầy đang soạn bài cho chủ điểm này. Em quay lại sau nhé.') : null,
    MUC.map((tenMuc, k) => {
      const so = k + 1, m = t.muc[k];
      const coDe = ds.filter((d) => (d.tt.muc || []).some((x) => x.so === so && x.soCau > 0));
      if (!coDe.length) return null;
      return h('section', { class: 'the-phu', 'aria-labelledby': 'h-muc-' + so },
        h('div', { class: 'tieu' }, h('h2', { id: 'h-muc-' + so, style: 'font-size:20px' }, 'Mức ' + so + ' · ' + tenMuc),
          m.xong ? h('span', { class: 'chip xong' }, m.viet ? 'Đã nộp bài' : 'Xong · đúng ' + pt(m.phanTram)) : m.daLam ? h('span', { class: 'chip do' }, 'Đúng ' + pt(m.phanTram) + ' · cần ' + pt(NGUONG)) : h('span', { class: 'chip ep-chua' }, 'Chưa làm')),
        h('div', { style: 'display:flex;flex-direction:column;gap:8px;margin-top:12px' }, coDe.map((d) => {
          const mm = d.tt.muc.find((x) => x.so === so), l = luotMoi(d, so), laViet = mucViet(d, so), dangDo = !!docNhap(S, d.id, so);
          return h('a', { class: 'the-de', href: linkLuyen(ma, d, so) },
            h('span', { class: 'giua' }, h('span', { class: 'dong-dau' }, h('span', { class: 'ma' }, d.ma),
              dangDo ? h('span', { class: 'chip do' }, 'Đang làm dở') : l ? h('span', { class: 'chip ' + (l.dung / l.tong >= NGUONG ? 'xong' : 'sai') }, laViet ? 'Đã nộp ' + l.tong + ' bài' : 'Lần gần nhất ' + l.dung + '/' + l.tong) : null),
              h('span', { class: 'ten' }, d.ten), h('span', { class: 'mo' }, laViet ? mm.soCau + ' bài viết' : mm.soCau + ' câu · ' + (mm.dang || []).map((x) => TEN_DANG[x] || x).join(', '))),
            h('span', { class: 'nut' + (!l || dangDo ? ' chinh' : ''), 'aria-hidden': 'true' }, dangDo ? 'Làm tiếp' : l ? 'Làm lại' : 'Bắt đầu'));
        })));
    })));
}

/* ======================= Lưu tạm trên máy (làm dở) ======================= */
const khoaNhap = (S, deId, muc) => 'plb:luyen:' + S.hs.maHS + ':' + deId + ':' + muc;
function docNhap(S, deId, muc) { try { return JSON.parse(localStorage.getItem(khoaNhap(S, deId, muc)) || 'null'); } catch (e) { return null; } }
function ghiNhap(S, deId, muc, v) { try { if (v) localStorage.setItem(khoaNhap(S, deId, muc), JSON.stringify(v)); else localStorage.removeItem(khoaNhap(S, deId, muc)); } catch (e) { } }

export async function lamMoi(S) {
  const [luyen, soSai] = await Promise.all([layLuyenMuc(), laySoCauSai()]);
  S.luyen = luyen; S.soSai = soSai; S.lua = tinhLua(S.baiNop, S.luyen);
}

/* ======================= Một câu: vẽ ô trả lời + hiện kết quả ======================= */
/** c: câu (phần học viên xem); tl: câu trả lời đã có; kq: kết quả đã chấm (có thì chỉ xem) → { el, layTraLoi(), daTraLoi() } */
export function oCau(c, tl, kq, khiDoi, khiEnter) {
  const xem = !!kq;
  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); khiEnter && khiEnter(); } };
  let el, layTraLoi, daTraLoi;
  const loaiO = (dung) => (!xem ? '' : dung ? ' dung' : ' sai');
  if (c.t === 'mcq' || c.t === 'tf') {
    let chon = tl == null ? null : Number(tl);
    const nut = c.opts.map((o, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(chon === i), disabled: xem || null,
      class: 'ep-pa' + (xem && kq.dungIdx === i ? ' dung' : xem && chon === i ? ' sai' : ''),
      onclick: () => { chon = i; nut.forEach((b, k) => b.setAttribute('aria-checked', String(k === i))); khiDoi(); } },
      h('b', null, c.t === 'tf' ? '' : String.fromCharCode(65 + i)), o));
    el = h('div', null, c.q ? h('p', { class: 'ep-de' }, khungTrong(c.q)) : null, h('div', { class: 'ep-ds-pa', role: 'radiogroup', 'aria-label': 'Chọn đáp án' }, nut));
    layTraLoi = () => chon; daTraLoi = () => chon != null;
  } else if (c.t === 'fill') {
    const manh = c.q.split(/_{2,}/), o = [];
    const vt = Array.isArray(tl) ? tl : [];
    const p = h('p', { class: 'ep-de ep-dien' });
    manh.forEach((m, i) => {
      p.append(m);
      if (i < manh.length - 1) {
        const inp = h('input', { type: 'text', value: vt[i] || '', 'aria-label': 'Chỗ trống ' + (i + 1), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', readonly: xem || null,
          class: 'ep-o' + (xem ? loaiO(kq.dungTung && kq.dungTung[i]) : ''), oninput: khiDoi, onkeydown: onKey });
        o.push(inp); p.append(inp);
      }
    });
    el = h('div', null, p, !xem && !c.batBuoc ? h('p', { class: 'mo', style: 'margin:6px 0 0' }, 'Chỗ nào không cần từ nào thì để trống.') : null);
    layTraLoi = () => o.map((x) => x.value.trim());
    daTraLoi = () => (c.batBuoc ? o.every((x) => x.value.trim()) : true); // Ngữ pháp: để trống cũng là câu trả lời (đáp án Ø)
  } else if (c.t === 'order') {
    let chon = Array.isArray(tl) ? tl.slice() : []; // vị trí trong c.chips
    const dong = h('div', { class: 'ep-sx-dong' + (xem ? loaiO(kq.trangThai === 'dung') : ''), 'aria-label': 'Câu em xếp' });
    const kho = h('div', { class: 'ep-sx-kho', 'aria-label': 'Các mảnh' });
    const ve = () => {
      dong.replaceChildren(...(chon.length ? chon.map((k, j) => h('button', { type: 'button', class: 'ep-manh dat', disabled: xem || null, 'aria-label': 'Bỏ "' + c.chips[k] + '"', onclick: () => { chon.splice(j, 1); ve(); khiDoi(); } }, c.chips[k]))
        : [h('span', { class: 'mo' }, 'Bấm các mảnh bên dưới theo thứ tự để xếp câu.')]));
      kho.replaceChildren(...c.chips.map((m, k) => h('button', { type: 'button', class: 'ep-manh', disabled: xem || chon.includes(k) || null, onclick: () => { chon.push(k); ve(); khiDoi(); } }, m)));
    };
    ve();
    el = h('div', { style: 'display:flex;flex-direction:column;gap:10px' }, dong, xem ? null : kho);
    layTraLoi = () => chon.map((k) => c.chips[k]).join(' '); daTraLoi = () => chon.length === c.chips.length;
    layTraLoi.viTri = () => chon.slice(); // lưu nháp theo vị trí mảnh
  } else if (c.t === 'match') {
    const vt = Array.isArray(tl) ? tl : [];
    const sel = c.left.map((l, i) => h('select', { 'aria-label': l, disabled: xem || null, class: xem ? loaiO(kq.dungTung && kq.dungTung[i]) : '', onchange: khiDoi },
      h('option', { value: '' }, 'Chọn…'), c.right.map((r) => h('option', { value: r, selected: vt[i] === r || null }, r))));
    el = h('div', null, c.q ? h('p', { class: 'ep-de' }, c.q) : null,
      h('div', { class: 'ep-noi' }, c.left.map((l, i) => h('label', { class: 'ep-noi-dong' }, h('span', null, l), sel[i],
        xem && kq.dungTung && !kq.dungTung[i] ? h('span', { class: 'ep-sua' }, '→ ' + kq.dapAnTung[i]) : null))));
    layTraLoi = () => sel.map((s) => s.value); daTraLoi = () => sel.every((s) => s.value);
  } else if (c.t === 'error') {
    let chon = tl && tl.seg != null ? Number(tl.seg) : null;
    const sua = h('input', { type: 'text', value: (tl && tl.fix) || '', class: 'ep-o rong' + (xem ? loaiO(kq.dungSua) : ''), autocomplete: 'off', spellcheck: 'false', readonly: xem || null,
      'aria-label': 'Sửa thành', placeholder: 'Sửa thành… (để trống = bỏ phần này)', oninput: khiDoi, onkeydown: onKey });
    const nut = [];
    const p = h('p', { class: 'ep-de' });
    let k = 0;
    c.q.split(/(\[[^\]]+\])/).forEach((m) => {
      const mm = m.match(/^\[([^\]]+)\]$/);
      if (!mm) { p.append(m); return; }
      const i = k++;
      const b = h('button', { type: 'button', 'aria-pressed': String(chon === i), disabled: xem || null,
        class: 'ep-doan' + (xem && kq.dungIdx === i ? ' dung' : xem && chon === i ? ' sai' : ''),
        onclick: () => { chon = i; nut.forEach((x, j) => x.setAttribute('aria-pressed', String(j === i))); khiDoi(); sua.focus(); } }, mm[1].trim());
      nut.push(b); p.append(b);
    });
    el = h('div', { style: 'display:flex;flex-direction:column;gap:10px' }, p,
      !xem ? h('p', { class: 'mo', style: 'margin:0' }, 'Bấm vào phần bị sai, rồi gõ cách sửa.') : null,
      h('label', { class: 'ep-noi-dong' }, h('span', null, 'Sửa thành'), sua));
    layTraLoi = () => ({ seg: chon, fix: sua.value.trim() }); daTraLoi = () => chon != null;
  } else if (c.t === 'write') { // bài viết: gõ tự do, đếm từ, không chấm đúng sai
    const canTu = c.lim || TU_TOI_THIEU;
    const dem = h('p', { class: 'mo ep-dem-tu', 'aria-live': 'off' });
    const o = h('textarea', { class: 'ep-viet dai', rows: 10, readonly: xem || null, 'aria-label': 'Bài viết của em', placeholder: 'Em viết bằng tiếng Anh ở đây…', spellcheck: 'false', maxlength: 8000,
      oninput: () => { veDem(); khiDoi(); } }, typeof tl === 'string' ? tl : '');
    const veDem = () => { const n = demTu(o.value); dem.textContent = n + ' từ' + (!xem && n < canTu ? ' · cần ít nhất ' + canTu + ' từ để nộp' : !xem ? ' · web tự lưu nháp trên máy này' : ''); };
    veDem();
    el = h('div', { style: 'display:flex;flex-direction:column;gap:12px' }, h('p', { class: 'ep-de ep-de-viet' }, c.q), o, dem);
    layTraLoi = () => o.value.trim(); daTraLoi = () => demTu(o.value) >= canTu;
    layTraLoi.nhap = () => o.value; // lưu nháp nguyên văn, kể cả dòng trống cuối
  } else { // rewrite
    const o = h('textarea', { class: 'ep-viet' + (xem ? loaiO(kq.trangThai === 'dung') : ''), rows: 3, readonly: xem || null, 'aria-label': 'Câu em viết lại', oninput: khiDoi,
      onkeydown: (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); khiEnter && khiEnter(); } } }, typeof tl === 'string' ? tl : '');
    el = h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('p', { class: 'ep-de' }, c.q), o);
    layTraLoi = () => o.value.trim(); daTraLoi = () => !!o.value.trim();
  }
  return { el, layTraLoi, daTraLoi };
}
/** "___" trong câu trắc nghiệm hiện thành một vạch trống dễ nhìn */
function khungTrong(q) {
  const out = [];
  String(q).split(/(_{2,})/).forEach((m) => out.push(/^_+$/.test(m) ? h('span', { class: 'ep-vach', 'aria-label': 'chỗ trống' }, '') : m));
  return out;
}

/** Hộp kết quả ngay dưới câu */
export function hopKetQua(kq, so, t) {
  if (t === 'write') return h('div', { class: 'ep-kq dung', role: 'status' },
    h('p', { class: 'ep-kq-tieu' }, icon('dung'), 'Đã nộp bài này'),
    h('p', { style: 'margin:0' }, 'Web chưa chấm bài viết. Em đọc lại một lượt, để ý đúng phần ngữ pháp của chủ điểm này nhé.'),
    kq.giaiThich ? h('p', { style: 'margin:0;white-space:pre-line' }, h('b', null, 'Gợi ý của thầy: '), kq.giaiThich) : null);
  const dung = kq.trangThai === 'dung';
  const tieu = dung ? 'Đúng rồi!' : kq.ganDung ? 'Sai chính tả một chữ'
    : kq.trangThai === 'mot-phan' && kq.dungTung ? 'Đúng ' + kq.dungTung.filter(Boolean).length + '/' + kq.dungTung.length + (t === 'match' ? ' cặp' : ' chỗ trống')
    : kq.trangThai === 'mot-phan' && kq.dungCho ? 'Đúng chỗ sai, nhưng cách sửa chưa đúng' : 'Chưa đúng';
  return h('div', { class: 'ep-kq ' + (dung ? 'dung' : 'sai'), role: 'status' },
    h('p', { class: 'ep-kq-tieu' }, icon(dung ? 'dung' : 'sai'), tieu),
    !dung ? h('p', { style: 'margin:0' }, h('span', { class: 'mo', style: 'font-size:15px' }, 'Đáp án: '), h('b', null, kq.dapAn),
      kq.dapAnKhac && kq.dapAnKhac.length ? h('span', { class: 'mo', style: 'font-size:14px' }, ' (cũng đúng: ' + kq.dapAnKhac.join(' / ') + ')') : null) : null,
    kq.giaiThich ? h('p', { style: 'margin:0' }, h('b', null, 'Vì sao? '), kq.giaiThich) : null,
    so && so.vao ? h('p', { class: 'mo ep-kq-so' }, icon('so'), 'Câu này vào Sổ câu sai, sẽ quay lại sau 1 ngày.') : null,
    so && so.roi ? h('p', { class: 'mo ep-kq-so' }, icon('dung'), 'Ôn đúng 3 lần, câu này rời Sổ câu sai.') : null,
    so && so.lan ? h('p', { class: 'mo ep-kq-so' }, icon('so'), 'Ôn đúng lần ' + so.lan + '/3, câu này quay lại sau ' + (so.lan === 1 ? '3' : '7') + ' ngày.') : null);
}

/* ======================= Luyện một mức (màn 21, 22) ======================= */
// X (tùy chọn): bài không phải Ngữ pháp (IELTS understanding) tự cho đề, tên, đường về, tiến độ và hình đi kèm câu hỏi:
//   { d, c: { ma, ten }, nhan, linkVe, tenVe, linkMuc(so), moLai(so), td(), hinh(pub, muc, cau) }
export async function moLuyen(S, goc, ma, maDe, mucSo, X) {
  try { await moMuc(S, goc, ma, maDe, mucSo, X); } catch (e) { // lỗi bất ngờ: báo cho em, không để đứng ở "Đang mở bài…"
    console.error('moLuyen', maDe, mucSo, e);
    goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'trong', role: 'alert' }, 'Web chưa mở được bài này (' + maDe + ', mức ' + mucSo + '). Em chụp màn hình gửi thầy nhé. ', h('a', { href: '#/extra' }, 'Về Extra practice'))));
  }
}
async function moMuc(S, goc, ma, maDe, mucSo, X) {
  const ds = deEP(S);
  const d = X ? X.d : ds.find((x) => x.ma === maDe && x.tt.chuDe === ma) || ds.find((x) => x.ma === maDe);
  const c = X ? X.c : chuDeTheoMa(ma) || chuDeTheoMa(d && d.tt.chuDe);
  const lk = (so) => (X ? X.linkMuc(so) : linkLuyen(c.ma, d, so));
  const veLoi = (chu) => goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'trong' }, chu, ' ', h('a', { href: '#/extra' }, 'Về Extra practice'))));
  if (!d || !c) return veLoi('Không tìm thấy bài này, hoặc bài đã đóng.');
  goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'phu' }, 'Đang mở bài…')));
  let pub;
  try { pub = await taiDeBT(d.id); } catch (e) { return veLoi(e.message); }
  const muc = (pub.muc || []).find((m) => m.so === Number(mucSo));
  if (!muc || !muc.cau.length) return veLoi('Mức này chưa có câu nào.');
  const cau = muc.cau.filter((x) => TEN_DANG[x.t]);
  if (!cau.length) return veLoi('Mức này có dạng bài web chưa hỗ trợ. Em báo thầy nhé.');
  const chiViet = cau.every((x) => x.t === 'write'), CAU = chiViet ? 'Bài' : 'Câu', cauNho = CAU.toLowerCase();
  let L = docNhap(S, d.id, muc.so);
  if (!L || !L.luot) L = { luot: uuid(), kq: {}, tl: {} };
  const xong = () => cau.every((x) => L.kq[x.n]);
  let dang = (cau.find((x) => !L.kq[x.n]) || cau[cau.length - 1]).n; // câu đang xem
  let dangGui = false;

  const mucCo = (pub.muc || []).map((m) => m.so);
  const thanh = h('div', { class: 'ep-tien', role: 'progressbar', 'aria-label': 'Đã làm', 'aria-valuemin': 0, 'aria-valuemax': cau.length }, h('div'));
  const than = h('section', { class: 'ep-than', 'aria-label': 'Câu hỏi' });
  const ben = h('aside', { class: 'ep-ben' });
  const dau = h('header', { class: 'ep-dau' }, h('div', { class: 'khung' },
    h('a', { class: 'ep-lui', href: X ? X.linkVe : '#/extra/' + c.ma, 'aria-label': 'Về chủ điểm ' + c.ten }, icon('lui')),
    h('div', { style: 'flex:1 1 220px;line-height:1.25' }, h('p', { class: 'nhan-nho', style: 'font-size:12px' }, X ? X.nhan : 'Grammar · ' + String(CHU_DE.indexOf(c) + 1).padStart(2, '0') + ' · ' + d.ma),
      h('p', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:26px' }, c.ten)),
    mucCo.length > 1 ? h('nav', { class: 'ep-muc', 'aria-label': 'Mức' }, mucCo.map((so) => {
      const daXong = S.luyen.some((l) => l.deId === d.id && l.muc === so && l.dung / l.tong >= NGUONG);
      return h('a', { href: lk(so), 'aria-current': so === muc.so ? 'page' : null, class: daXong ? 'xong' : '' }, daXong ? icon('dung') : null, MUC[so - 1] || 'Mức ' + so);
    })) : null), thanh);
  goc.replaceChildren(h('div', { class: 'ep-man' }, dau, h('main', { class: 'khung ep-hai-cot' }, than, ben)));

  function luu() { ghiNhap(S, d.id, muc.so, L); }
  function veBen() {
    const soDung = cau.filter((x) => L.kq[x.n] && daDat(L.kq[x.n].kq)).length, soSai = cau.filter((x) => L.kq[x.n] && !daDat(L.kq[x.n].kq)).length;
    const soLam = soDung + soSai;
    thanh.firstChild.style.width = (soLam / cau.length * 100) + '%'; thanh.setAttribute('aria-valuenow', soLam);
    const can = Math.ceil(NGUONG * cau.length - 1e-9);
    ben.replaceChildren(
      h('section', { class: 'the-phu', 'aria-labelledby': 'h-cau' },
        h('h2', { id: 'h-cau', style: 'font-size:17px' }, MUC[muc.so - 1] + ' · ' + cau.length + (chiViet ? ' bài viết' : ' câu')),
        h('div', { class: 'ep-o-so' }, cau.map((x) => {
          const r = L.kq[x.n], k = r ? (daDat(r.kq) ? 'dung' : 'sai') : '';
          return h('button', { type: 'button', class: k + (x.n === dang ? ' dang' : ''), 'aria-current': x.n === dang ? 'step' : null, disabled: !r && x.n !== dang || null,
            'aria-label': CAU + ' ' + x.n + (r ? (x.t === 'write' ? ', đã nộp' : k === 'dung' ? ', đúng' : ', sai') : ', chưa làm'), onclick: () => { dang = x.n; ve(); } }, x.n);
        })),
        chiViet ? h('p', { class: 'phu', style: 'margin:12px 0 0;font-size:14px' }, 'Đã nộp ', h('b', null, soLam + '/' + cau.length), ' · Nộp đủ là xong mức')
          : h('p', { class: 'phu', style: 'margin:12px 0 0;font-size:14px' }, 'Đúng ', h('b', null, soDung), ' · Sai ', h('b', null, soSai), ' · Cần ≥ ' + can + '/' + cau.length + ' để xong mức')),
      h('section', { class: 'the-phu', style: 'font-size:14px' }, h('h2', { style: 'font-size:17px' }, 'Mức này có'),
        h('p', { class: 'phu', style: 'margin:8px 0 0' }, [...new Set(cau.map((x) => TEN_DANG[x.t]))].join(' · ')),
        h('p', { class: 'mo', style: 'margin:6px 0 0' }, chiViet ? 'Trước khi bấm Nộp, em sửa thoải mái. Đã nộp thì không sửa được, nhưng em viết lại cả mức bất cứ lúc nào.' : 'Trước khi bấm Kiểm tra, em sửa câu trả lời thoải mái. Đã kiểm tra thì không sửa được, nhưng em làm lại cả mức bất cứ lúc nào.')));
  }

  function ve() {
    const c0 = cau.find((x) => x.n === dang);
    const r = L.kq[dang];
    const truoc = cau.filter((x) => L.kq[x.n] && x.n < dang).at(-1);
    let o;
    const chuNut = c0.t === 'write' ? 'Nộp bài này' : 'Kiểm tra';
    const nutKiem = h('button', { type: 'button', class: 'nut chinh to', disabled: true, onclick: () => kiem() }, chuNut);
    const khiDoi = () => { nutKiem.disabled = !o.daTraLoi(); L.tl[dang] = c0.t === 'order' ? o.layTraLoi.viTri() : c0.t === 'write' ? o.layTraLoi.nhap() : o.layTraLoi(); luu(); };
    o = oCau(c0, r ? r.tl : L.tl[dang], r ? r.kq : null, khiDoi, () => { if (!nutKiem.disabled) kiem(); });
    const tiepTheo = cau.find((x) => !L.kq[x.n]);
    const nutTiep = r ? h('button', { type: 'button', class: 'nut chinh to', onclick: () => {
      if (tiepTheo) { dang = tiepTheo.n; ve(); } else ketThuc();
    } }, tiepTheo ? CAU + ' tiếp' : chiViet ? 'Xong mức' : 'Xem kết quả') : null;
    than.replaceChildren(...[
      truoc && truoc.n === dang - 1 ? dongTruoc(truoc, L.kq[truoc.n]) : null,
      h('article', { class: 'ep-cau' + (r ? '' : ' dang') },
        h('p', { class: 'nhan-nho' }, CAU + ' ' + c0.n + ' / ' + cau.length + (chiViet ? '' : ' · ' + TEN_DANG[c0.t])),
        X && X.hinh ? X.hinh(pub, muc, c0) : null, // hình / bảng số liệu của mức và của câu (IELTS understanding)
        o.el,
        r ? hopKetQua(r.kq, r.so, c0.t) : null,
        h('div', { style: 'display:flex;gap:12px;justify-content:flex-end;flex-wrap:wrap' }, r ? nutTiep : nutKiem))].filter(Boolean));
    if (!r) nutKiem.disabled = !o.daTraLoi();
    veBen();
    const f = than.querySelector('input:not([readonly]), textarea:not([readonly])') || (r ? nutTiep : null);
    if (f) f.focus({ preventScroll: true });

    async function kiem() {
      if (dangGui || !o.daTraLoi()) return;
      dangGui = true; nutKiem.disabled = true; nutKiem.textContent = c0.t === 'write' ? 'Đang nộp…' : 'Đang kiểm tra…';
      const oViet = c0.t === 'write' && than.querySelector('textarea');
      if (oViet) oViet.readOnly = true; // đang gửi thì không gõ thêm, để bài đã nộp đúng là bài em thấy
      const tl = o.layTraLoi(), tlLuu = c0.t === 'order' ? o.layTraLoi.viTri() : tl;
      try {
        const kq = await kiemCau(d.id, muc.so, c0.n, tl, L.luot);
        L.kq[c0.n] = { kq: kq.kq, so: kq.so, tl: tlLuu }; luu();
        ve();
      } catch (e) {
        bao(e.message, 6); nutKiem.disabled = false; nutKiem.textContent = chuNut; if (oViet) oViet.readOnly = false;
      } finally { dangGui = false; }
    }
  }

  function dongTruoc(x, r) {
    const dung = daDat(r.kq);
    return h('button', { type: 'button', class: 'ep-truoc', onclick: () => { dang = x.n; ve(); } },
      h('span', { class: 'ep-truoc-dau ' + (dung ? 'dung' : 'sai') }, icon(dung ? 'dung' : 'sai')),
      h('span', { style: 'flex:1;min-width:0;text-align:left' }, CAU + ' ' + x.n + (chiViet ? '' : ' · ' + TEN_DANG[x.t])),
      h('b', { class: dung ? 'tang' : 'giam', style: 'font-size:13px' }, x.t === 'write' ? 'Đã nộp' : dung ? 'Đúng' : 'Sai'));
  }

  async function ketThuc() {
    than.replaceChildren(h('p', { class: 'phu' }, 'Đang lưu kết quả…'));
    let kq;
    try { kq = await xongMuc(d.id, muc.so, L.luot); }
    catch (e) { bao(e.message, 6); ve(); return; }
    ghiNhap(S, d.id, muc.so, null);
    await lamMoi(S).catch(() => { });
    veTongKet(kq);
  }

  function veTongKet(kq) {
    const dat = kq.dung / kq.tong >= NGUONG;
    const sai = cau.filter((x) => L.kq[x.n] && !daDat(L.kq[x.n].kq)), viet = cau.filter((x) => x.t === 'write' && L.kq[x.n]);
    const mucSau = mucCo.find((so) => so > muc.so);
    const cuiHom = S.luyen.filter((l) => homNayVN() === new Date(l.luc.getTime() + 7 * 3600e3).toISOString().slice(0, 10)).length * LUA.CUI_LUYEN;
    const duocCui = cuiHom <= LUA.CUI_LUYEN_NGAY;
    const td = X ? X.td() : tienDoChuDe(deEP(S), S.luyen)[c.ma];
    thanh.firstChild.style.width = '100%';
    goc.querySelector('.ep-hai-cot').replaceChildren(
      h('section', { class: 'ep-than', 'aria-labelledby': 'h-xong' },
        h('div', { class: 'ep-xong' },
          h('div', { class: 'ep-vong', role: 'img', 'aria-label': (chiViet ? 'Đã nộp ' : 'Đúng ') + kq.dung + ' trên ' + kq.tong + ' ' + cauNho, style: '--p:' + Math.round(kq.dung / kq.tong * 100) + '%;--m:' + (dat ? '#3FBF7F' : '#FFA066') },
            h('span', null, kq.dung + '/' + kq.tong)),
          h('div', { style: 'flex:1 1 260px' },
            h('p', { class: 'nhan-nho', style: 'color:#FFA066' }, 'Mức ' + MUC[muc.so - 1] + (dat ? ' · xong' : ' · chưa đạt')),
            h('h1', { id: 'h-xong' }, dat ? 'Qua mức ' + MUC[muc.so - 1] + ' rồi!' : 'Gần được rồi, làm lại nhé!'),
            h('p', { style: 'margin:6px 0 0;color:#D8CCC2' }, chiViet ? 'Em đã nộp đủ ' + kq.tong + ' bài viết.' : 'Đúng ' + pt(kq.dung / kq.tong) + (dat ? ', đủ mốc để xong mức.' : ', cần từ ' + pt(NGUONG) + ' để xong mức.') + (dat && mucSau ? ' Còn mức ' + MUC[mucSau - 1] + ' nữa.' : ''))),
          duocCui ? h('span', { class: 'ep-cui' }, '+' + LUA.CUI_LUYEN + ' củi') : h('span', { class: 'ep-cui', style: 'color:#D8CCC2' }, 'Hôm nay đủ ' + LUA.CUI_LUYEN_NGAY + ' củi rồi')),
        h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap' },
          dat && mucSau ? h('a', { class: 'nut chinh to', href: lk(mucSau) }, 'Sang mức ' + MUC[mucSau - 1]) : null,
          h('button', { type: 'button', class: 'nut to' + (!dat ? ' chinh' : ''), onclick: () => (X ? X.moLai(muc.so) : moLuyen(S, goc, c.ma, d.ma, muc.so)) }, 'Làm lại mức ' + MUC[muc.so - 1]),
          h('a', { class: 'nut to', href: X ? X.linkVe : '#/extra' }, X ? X.tenVe : 'Về bản đồ chủ điểm')),
        viet.length ? h('div', { style: 'display:flex;flex-direction:column;gap:10px' },
          h('h2', { style: 'margin:0;font-size:20px' }, 'Bài em vừa viết'),
          viet.map((x) => h('article', { class: 'the-phu', style: 'padding:16px 20px;display:flex;flex-direction:column;gap:6px' },
            h('p', { class: 'mo', style: 'margin:0;font-weight:700' }, CAU + ' ' + x.n + ' · ' + demTu(L.kq[x.n].tl) + ' từ'),
            h('p', { style: 'margin:0;white-space:pre-line;overflow-wrap:anywhere' }, L.kq[x.n].tl))),
          h('p', { class: 'mo', style: 'margin:0' }, 'Em muốn giữ bài để xem lại thì chép ra vở hoặc chụp màn hình nhé.')) : null,
        sai.length ? h('div', { style: 'display:flex;flex-direction:column;gap:10px' },
          h('h2', { style: 'margin:0;font-size:20px' }, sai.length + ' câu em làm sai'),
          sai.map((x) => { const r = L.kq[x.n].kq; return h('article', { class: 'the-phu', style: 'padding:16px 20px;display:flex;flex-direction:column;gap:6px' },
            h('p', { class: 'mo', style: 'margin:0;font-weight:700' }, 'Câu ' + x.n + ' · ' + TEN_DANG[x.t]),
            h('p', { style: 'margin:0' }, r.cuaEm ? [h('s', { class: 'ep-gach' }, r.cuaEm), ' '] : null, h('b', { class: 'ep-dung-chu' }, r.dapAn)),
            r.giaiThich ? h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, r.giaiThich) : null); }),
          X ? null : h('p', { class: 'phu', style: 'margin:0;display:flex;gap:8px;align-items:center;font-size:14px' }, icon('so'), sai.length + ' câu này đã vào Sổ câu sai, quay lại ngày mai.')) : null),
      h('aside', { class: 'ep-ben' }, h('section', { class: 'the-phu' },
        h('h2', { style: 'font-size:17px' }, 'Chủ điểm ' + c.ten),
        h('div', { style: 'display:flex;flex-direction:column;gap:10px;margin-top:12px;font-size:14px' }, MUC.map((m, k) => {
          const x = td.muc[k];
          if (!x.coCau) return null;
          return h('div', null, h('span', { style: 'display:flex;justify-content:space-between' }, h('span', null, m),
            x.daLam ? h('b', { class: x.xong ? 'tang' : 'giam' }, x.viet ? 'đã nộp' : pt(x.phanTram)) : h('span', { class: 'mo' }, 'chưa làm')),
            h('span', { class: 'ep-vach-muc' + (x.xong ? ' xong' : ''), style: x.daLam && !x.xong ? '--p:' + Math.round(x.phanTram * 100) + '%' : null }));
        })),
        h('p', { class: 'mo', style: 'margin:12px 0 0' }, 'Xong cả 3 mức rồi làm lại sau vài ngày vẫn đúng từ ' + pt(NGUONG) + ' thì chủ điểm lên ', h('b', null, 'Vững'), ' và rời khỏi danh sách điểm yếu.'))));
    const tieuDe = goc.querySelector('#h-xong'); tieuDe.setAttribute('tabindex', '-1'); tieuDe.focus({ preventScroll: true });
  }

  ve();
}

/* ======================= Ôn Sổ câu sai ======================= */
export async function moOnTap(S, goc) {
  const ds = cauDenHan(S);
  const lui = h('a', { class: 'ep-lui', href: '#/extra', 'aria-label': 'Về Extra practice' }, icon('lui'));
  const than = h('section', { class: 'ep-than', 'aria-label': 'Ôn câu sai' });
  const thanh = h('div', { class: 'ep-tien' }, h('div'));
  goc.replaceChildren(h('div', { class: 'ep-man' },
    h('header', { class: 'ep-dau' }, h('div', { class: 'khung' }, lui,
      h('div', { style: 'flex:1;line-height:1.25' }, h('p', { class: 'nhan-nho', style: 'font-size:12px' }, 'Extra practice'),
        h('p', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:26px' }, 'Ôn Sổ câu sai'))), thanh),
    h('main', { class: 'khung ep-hai-cot' }, than)));
  if (!ds.length) { than.append(h('p', { class: 'trong' }, 'Hôm nay không có câu nào đến hạn ôn. ', h('a', { href: '#/extra' }, 'Về Extra practice'))); return; }
  than.append(h('p', { class: 'phu' }, 'Đang mở câu hỏi…'));
  const deCua = {};
  for (const id of [...new Set(ds.map((x) => x.deId))]) { try { deCua[id] = await taiDeBT(id); } catch (e) { } }
  const hang = ds.map((x) => {
    const p = deCua[x.deId], m = p && (p.muc || []).find((y) => y.so === x.muc), c0 = m && m.cau.find((y) => y.n === x.cau);
    if (p && Array.isArray(p.tu)) { const t = cauTuOn(p, x.cau, x.muc); return t ? { ...x, ...t, de: p, laTu: true } : null; } // Từ vựng: muc = kiểu
    return c0 && TEN_DANG[c0.t] ? { ...x, c: c0, de: p } : null;
  }).filter(Boolean);
  if (!hang.length) { than.replaceChildren(h('p', { class: 'trong' }, 'Các câu đến hạn thuộc bài đã đóng. ', h('a', { href: '#/extra' }, 'Về Extra practice'))); return; }
  const luot = uuid();
  let i = 0, soDung = 0, dangGui = false;
  const kqCua = [];
  function ve() {
    thanh.firstChild.style.width = (kqCua.length / hang.length * 100) + '%';
    if (i >= hang.length) {
      than.replaceChildren(h('div', { class: 'ep-xong' },
        h('div', { style: 'flex:1' }, h('p', { class: 'nhan-nho', style: 'color:#FFA066' }, 'Ôn xong'),
          h('h1', null, 'Đúng ' + soDung + '/' + hang.length + ' câu'),
          h('p', { style: 'margin:6px 0 0;color:#D8CCC2' }, 'Câu ôn đúng sẽ quay lại thưa dần (3 ngày, rồi 7 ngày). Câu sai quay lại ngày mai.'))),
        h('div', { style: 'display:flex;gap:12px' }, h('a', { class: 'nut chinh to', href: '#/extra' }, 'Về Extra practice')));
      return;
    }
    const x = hang[i], r = kqCua[i];
    const cd = x.laTu ? null : chuDeTheoMa(x.de.chuDe);
    const nutKiem = h('button', { type: 'button', class: 'nut chinh to', disabled: true, onclick: () => kiem() }, 'Kiểm tra');
    let o;
    o = oCau(x.c, r ? r.tl : null, r ? r.kq : null, () => { nutKiem.disabled = !o.daTraLoi(); }, () => { if (!nutKiem.disabled) kiem(); });
    than.replaceChildren(h('article', { class: 'ep-cau dang' },
      h('p', { class: 'nhan-nho' }, 'Câu ' + (i + 1) + ' / ' + hang.length + ' · ' + (x.laTu ? 'Từ vựng · ' + (x.de.tenChuDe || '') + ' · ' + TEN_KIEU[x.muc] : (cd ? cd.ten + ' · ' : '') + MUC[x.muc - 1] + ' · ' + TEN_DANG[x.c.t])),
      x.dau ? x.dau() : null, o.el, r ? hopKetQua(r.kq, r.so, x.c.t) : null,
      h('div', { style: 'display:flex;gap:12px;justify-content:flex-end' }, r ? h('button', { type: 'button', class: 'nut chinh to', onclick: () => { i++; ve(); } }, i + 1 < hang.length ? 'Câu tiếp' : 'Xem kết quả') : nutKiem)));
    if (!r) nutKiem.disabled = !o.daTraLoi();
    async function kiem() {
      if (dangGui) return;
      dangGui = true; nutKiem.disabled = true; nutKiem.textContent = 'Đang kiểm tra…';
      const tl = o.layTraLoi();
      try {
        const k = x.laTu ? await kiemTu(x.deId, x.cau, x.muc, x.guiTL(tl), luot, true) : await kiemCau(x.deId, x.muc, x.cau, tl, luot, true);
        if (x.laTu) x.sauKQ(k.kq);
        kqCua[i] = { kq: k.kq, so: k.so, tl: x.c.t === 'order' ? o.layTraLoi.viTri() : tl };
        if (k.kq.trangThai === 'dung') soDung++;
        if (kqCua.length === hang.length) lamMoi(S).catch(() => { });
        ve();
      } catch (e) { bao(e.message, 6); nutKiem.disabled = false; nutKiem.textContent = 'Kiểm tra'; }
      finally { dangGui = false; }
    }
  }
  ve();
}

/* ======================= Thẻ "Điểm yếu cần luyện" trên Today (màn 23) ======================= */
export function theDiemYeu(S) {
  if (!S.ep || !S.ep.length) return null;
  const { yeu, on } = viecNen(S);
  const dong = yeu.slice(0, on ? 2 : 3).map((y) => h('div', { class: 'ep-yeu-dong' },
    h('span', { class: 'ep-yeu-so' }, String(CHU_DE.indexOf(y.cd) + 1).padStart(2, '0')),
    h('span', { style: 'flex:1 1 240px;min-width:0' }, h('b', { style: 'font-size:17px' }, y.cd.ten),
      h('span', { class: 'phu', style: 'display:block;font-size:14px' }, 'Mức ' + MUC[y.muc - 1] + ' đang đúng ' + pt(y.pt) + ', cần ' + pt(NGUONG) + '.')),
    y.de ? h('a', { class: 'nut chinh', href: linkLuyen(y.cd.ma, y.de, y.muc) }, 'Luyện lại') : null));
  if (on) dong.push(h('div', { class: 'ep-yeu-dong' },
    h('span', { class: 'ep-yeu-so on' }, icon('so')),
    h('span', { style: 'flex:1 1 240px;min-width:0' }, h('b', { style: 'font-size:17px' }, 'Sổ câu sai'),
      h('span', { class: 'phu', style: 'display:block;font-size:14px' }, on + ' câu đến hạn ôn hôm nay.')),
    h('a', { class: 'nut', href: '#/extra/on' }, 'Ôn ngay')));
  if (!dong.length) return null;
  return h('section', { class: 'ep-yeu', 'aria-labelledby': 'h-yeu' },
    h('div', { style: 'display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap' },
      h('h2', { id: 'h-yeu', style: 'margin:0;font-size:22px' }, 'Điểm yếu cần luyện'),
      h('a', { href: '#/extra', style: 'font-size:14px;font-weight:600' }, 'Xem cả ' + CHU_DE.length + ' chủ điểm')),
    dong);
}
