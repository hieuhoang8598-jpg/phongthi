// Extra practice · IELTS understanding (15/12/2026).
//  #/extra/understanding                         các nhóm (Writing Task 1, Writing Task 2, Reading, Listening, Speaking) và chủ điểm
//  #/extra/understanding/<chủ điểm>              các bài của một chủ điểm (VD W1-DYN): Lý thuyết + 3 mức
//  #/extra/understanding/<chủ điểm>/<mã>         đọc Lý thuyết (toàn màn hình)
//  #/extra/understanding/<chủ điểm>/<mã>/<mức>   luyện một mức: dùng chung màn luyện của Ngữ pháp, thêm hình / bảng số liệu
import { h } from './giao-dien.js';
import { deEP, thanhHangMuc, icon, pt, moLuyen, homNayVN } from './extra.js';
import { MUC, NGUONG } from './ngu-phap.js';
import { NHOM_U, dsChuDeU, tienDoU, nhomCua } from './hieu-ielts.js';
import { taiDeBT } from './sb.js';
import { veKhoi } from './lam-bt.js';
import { anhR2 } from './lam-ws.js';
import { LUA } from './cau-hinh.js';
import { maTuan } from './lua.js';

export const deU = (S) => deEP(S, 'Understanding');
const GOC = '#/extra/understanding';
const linkCD = (cd) => GOC + '/' + encodeURIComponent(cd);
const linkLT = (cd, ma) => linkCD(cd) + '/' + encodeURIComponent(ma);
const linkMuc = (cd, ma, so) => linkLT(cd, ma) + '/' + so;
const xepMa = (a, b) => a.ma.localeCompare(b.ma, 'en', { numeric: true });

/* ---------- đã đọc Lý thuyết (lưu trên máy em) ---------- */
const khoaDoc = (S, id) => 'plb:lt:' + S.hs.maHS + ':' + id;
const daDoc = (S, id) => { try { return !!localStorage.getItem(khoaDoc(S, id)); } catch (e) { return false; } };
const ghiDoc = (S, id) => { try { localStorage.setItem(khoaDoc(S, id), homNayVN()); } catch (e) { } };

/** Kết quả một mức của một bài: lượt tốt nhất (xong khi ≥ 80%) */
function mucCuaBai(S, d, so) {
  const ds = S.luyen.filter((l) => l.deId === d.id && l.muc === so);
  if (!ds.length) return null;
  const tot = ds.reduce((a, l) => (l.dung / l.tong > a.dung / a.tong ? l : a), ds[0]);
  return { pt: tot.dung / tot.tong, xong: tot.dung / tot.tong >= NGUONG, lan: ds.length };
}

/* ======================= Trang chính: nhóm + chủ điểm ======================= */
export function veHieu(S, noi, cd) {
  if (cd) return veChuDeU(S, noi, cd);
  const ds = deU(S), cdAll = dsChuDeU(ds), td = tienDoU(ds, S.luyen);
  // gợi ý: chủ điểm đang yếu, không thì chủ điểm có bài mà chưa vững (theo thứ tự)
  const yeu = cdAll.filter((c) => td[c.ma].yeu).sort((a, b) => td[a.ma].phanTramYeu - td[b.ma].phanTramYeu)[0];
  const tiep = yeu || cdAll.find((c) => td[c.ma].coBai && td[c.ma].trangThai !== 'vung');
  const tuanNay = maTuan(new Date());
  const luotTuan = S.luyen.filter((l) => /^U:/.test(l.chuDe) && maTuan(l.luc) === tuanNay);
  noi.replaceChildren(h('div', { class: 'khung hai-cot' },
    h('section', { class: 'cot-chinh', 'aria-labelledby': 'h-u' },
      h('div', null,
        h('p', { class: 'nhan-nho' }, 'Extra practice'),
        thanhHangMuc(S, 'understanding'),
        h('h1', { id: 'h-u' }, 'IELTS understanding'),
        h('p', { class: 'phu', style: 'margin:6px 0 0;max-width:640px' }, 'Hiểu từng dạng bài IELTS. Mỗi bài có phần Lý thuyết ngắn để em đọc trước, rồi luyện 3 mức Understand · Use · Apply.')),
      tiep ? h('div', { class: 'ep-goi-y' },
        h('div', { style: 'flex:1 1 320px' }, h('p', { class: 'ep-goi-y-nhan' }, 'Nên học gì nhỉ?'),
          h('p', { class: 'ep-goi-y-chu' }, yeu ? [h('b', null, tiep.ten), ' đang đúng ' + pt(td[tiep.ma].phanTramYeu) + ' ở mức ' + MUC[td[tiep.ma].mucYeu - 1] + '.']
            : td[tiep.ma].trangThai === 'chua' ? ['Bắt đầu với ', h('b', null, tiep.ten), '.'] : ['Học tiếp ', h('b', null, tiep.ten), '.']),
          h('p', { class: 'ep-goi-y-phu' }, yeu ? 'Đọc lại Lý thuyết rồi luyện lại tới khi đúng từ ' + pt(NGUONG) + ' nhé.' : (nhomCua(tiep.ma) || {}).ten || '')),
        h('a', { class: 'nut chinh', href: linkCD(tiep.ma) }, 'Vào ' + tiep.ten)) : null,
      !ds.length ? h('p', { class: 'trong' }, 'Thầy đang soạn bài cho IELTS understanding. Em quay lại sau nhé.') : null,
      NHOM_U.map((n) => {
        const cua = cdAll.filter((c) => (nhomCua(c.ma) || {}).ma === n.ma);
        return h('section', { class: 'u-nhom', 'aria-labelledby': 'h-u-' + n.ma, style: '--mau:' + n.mau },
          h('h2', { id: 'h-u-' + n.ma, class: 'u-nhom-ten' }, h('span', { class: 'u-nhom-dau', 'aria-hidden': 'true' }), n.ten),
          cua.length ? h('div', { class: 'ep-luoi' }, cua.map((c, i) => theCD(c, i, td[c.ma])))
            : h('p', { class: 'u-nhom-sap' }, h('span', { class: 'chip ep-sap' }, 'Sắp có'), ' Thầy đang soạn bài cho phần này.'));
      })),
    h('aside', { class: 'cot-phu', 'aria-label': 'Cách học và tuần này' },
      h('section', { class: 'the-phu', 'aria-labelledby': 'h-u-cach', style: 'font-size:14px' },
        h('h2', { id: 'h-u-cach', style: 'font-size:17px' }, 'Cách học một bài'),
        h('ol', { class: 'u-cach' },
          h('li', null, h('b', null, 'Đọc Lý thuyết'), ': ví dụ mẫu và cách làm, đọc kỹ một lần.'),
          h('li', null, h('b', null, 'Understand'), ': nhận ra đúng hay sai.'),
          h('li', null, h('b', null, 'Use'), ': tự chọn, tự điền.'),
          h('li', null, h('b', null, 'Apply'), ': tự viết, như khi đi thi.')),
        h('p', { class: 'mo', style: 'margin:8px 0 0' }, 'Mỗi mức đúng từ ' + pt(NGUONG) + ' là xong. Xong cả 3 mức, làm lại sau vài ngày vẫn đúng từ ' + pt(NGUONG) + ' thì chủ điểm lên ', h('b', null, 'Vững'), '.')),
      h('section', { class: 'the-phu', 'aria-labelledby': 'h-u-tuan' },
        h('h2', { id: 'h-u-tuan', style: 'font-size:17px' }, 'Tuần này'),
        h('div', { style: 'display:flex;align-items:baseline;gap:8px;margin-top:8px' }, h('span', { class: 'so', style: 'font-size:40px' }, luotTuan.length), h('span', { class: 'phu', style: 'font-size:14px' }, 'mức đã luyện')),
        h('p', { class: 'mo', style: 'margin:8px 0 0' }, 'Mỗi lần xong một mức +' + LUA.CUI_LUYEN + ' củi, tối đa +' + LUA.CUI_LUYEN_NGAY + ' mỗi ngày (chung với Ngữ pháp).')))));
}

function theCD(c, i, t) {
  const so = String(i + 1).padStart(2, '0');
  if (!t.coBai) return h('div', { class: 'ep-cd sap' },
    h('span', { class: 'ep-cd-dau' }, h('span', { class: 'ep-cd-so' }, so), h('span', { class: 'chip ep-sap' }, 'Sắp có')),
    h('span', null, h('b', { class: 'ep-cd-ten' }, c.ten), c.en ? h('span', { class: 'mo' }, c.en) : null),
    h('span', { class: 'mo' }, 'Thầy đang soạn bài'));
  const chip = t.trangThai === 'vung' ? h('span', { class: 'chip xong' }, 'Vững') : t.yeu ? h('span', { class: 'chip sai' }, 'Cần ôn')
    : t.trangThai === 'dang' ? h('span', { class: 'chip do' }, 'Đang học') : h('span', { class: 'chip ep-chua' }, 'Chưa học');
  const xong = t.muc.filter((m) => m.coCau && m.xong).length, coMuc = t.muc.filter((m) => m.coCau).length;
  return h('a', { class: 'ep-cd' + (t.yeu ? ' yeu' : ''), href: linkCD(c.ma) },
    h('span', { class: 'ep-cd-dau' }, h('span', { class: 'ep-cd-so' }, so), chip),
    h('span', null, h('b', { class: 'ep-cd-ten' }, c.ten), c.en ? h('span', { class: 'mo' }, c.en) : null),
    h('span', { class: 'ep-ba', role: 'img', 'aria-label': MUC.map((m, k) => m + ': ' + (!t.muc[k].coCau ? 'chưa có bài' : t.muc[k].xong ? 'xong' : t.muc[k].daLam ? 'đúng ' + pt(t.muc[k].phanTram) : 'chưa làm')).join(', ') },
      t.muc.map((m) => h('span', { class: m.xong ? 'xong' : '', style: !m.xong && m.phanTram != null ? '--p:' + Math.round(m.phanTram * 100) + '%' : null }))),
    h('span', { class: 'phu', style: 'font-size:13px' }, t.trangThai === 'chua' ? t.soBai + ' bài · ' + t.soCau + ' câu' : xong + '/' + coMuc + ' mức'));
}

/* ======================= Một chủ điểm: các bài ======================= */
function veChuDeU(S, noi, cd) {
  const ds = deU(S), c = dsChuDeU(ds).find((x) => x.ma === cd), n = nhomCua(cd);
  const bai = ds.filter((d) => d.tt.chuDe === cd).sort(xepMa);
  const t = c && tienDoU(ds, S.luyen)[cd];
  noi.replaceChildren(h('div', { class: 'khung', style: 'padding-top:32px;padding-bottom:48px;display:flex;flex-direction:column;gap:20px;max-width:900px' },
    h('a', { href: GOC, style: 'font-weight:600;align-self:flex-start' }, '← IELTS understanding'),
    h('div', null, h('p', { class: 'nhan-nho', style: n ? 'color:' + n.mau : null }, 'IELTS understanding · ' + (n ? n.ten : cd)),
      h('h1', { style: 'margin:4px 0 0;font-family:var(--f-tieu-de);font-weight:900;font-size:44px;line-height:1.05' }, c ? c.ten : cd),
      c && c.en ? h('p', { class: 'phu', style: 'margin:6px 0 0' }, c.en + (t && t.trangThai === 'vung' ? ' · Vững' : '')) : null),
    !bai.length ? h('div', { class: 'ep-sap-co' }, h('span', { class: 'chip ep-sap' }, 'Sắp có'),
      h('p', { style: 'margin:10px 0 0' }, 'Thầy đang soạn bài cho chủ điểm này. Em quay lại sau nhé.')) : null,
    bai.map((d, i) => {
      const muc = (d.tt.muc || []).filter((m) => m.soCau > 0), doc = daDoc(S, d.id);
      return h('section', { class: 'the-phu u-bai', 'aria-labelledby': 'h-bai-' + i },
        h('div', { class: 'tieu' }, h('h2', { id: 'h-bai-' + i, style: 'font-size:20px' }, d.ten), h('span', { class: 'ma mo' }, d.ma)),
        h('div', { class: 'u-buoc' },
          d.tt.coLT ? h('a', { class: 'u-buoc-o' + (doc ? ' xong' : ' dau'), href: linkLT(cd, d.ma) },
            h('span', { class: 'u-buoc-ten' }, doc ? icon('dung') : null, 'Lý thuyết'), h('span', { class: 'mo' }, doc ? 'Đã đọc · đọc lại' : 'Đọc trước')) : null,
          muc.map((m) => {
            const k = mucCuaBai(S, d, m.so);
            return h('a', { class: 'u-buoc-o' + (k && k.xong ? ' xong' : '') + (!k && (doc || !d.tt.coLT) && !muc.some((x) => x.so < m.so && !(mucCuaBai(S, d, x.so) || {}).xong) ? ' dau' : ''), href: linkMuc(cd, d.ma, m.so) },
              h('span', { class: 'u-buoc-ten' }, k && k.xong ? icon('dung') : null, 'Mức ' + m.so + ' · ' + (MUC[m.so - 1] || m.ten)),
              h('span', { class: k && !k.xong ? 'giam' : 'mo' }, !k ? m.soCau + ' câu' : k.xong ? 'Xong · đúng ' + pt(k.pt) : 'Đúng ' + pt(k.pt) + ' · cần ' + pt(NGUONG)));
          })));
    })));
}

/* ======================= Đọc Lý thuyết ======================= */
export async function moLyThuyet(S, goc, cd, ma) {
  const d = deU(S).find((x) => x.ma === ma);
  const diaChi = location.hash;
  const veLoi = (chu) => goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'trong' }, chu, ' ', h('a', { href: linkCD(cd) }, 'Về chủ điểm'))));
  if (!d) return veLoi('Không tìm thấy bài này, hoặc bài đã đóng.');
  goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'phu' }, 'Đang mở bài…')));
  let p;
  try { p = await taiDeBT(d.id); } catch (e) { if (location.hash === diaChi) veLoi(e.message); return; }
  if (location.hash !== diaChi) return;
  const n = nhomCua(cd), muc = (p.muc || []).filter((m) => m.cau.length);
  const lt = p.lyThuyet || [];
  ghiDoc(S, d.id);
  const muc1 = muc[0];
  goc.replaceChildren(h('div', { class: 'ep-man' },
    h('header', { class: 'ep-dau' }, h('div', { class: 'khung' },
      h('a', { class: 'ep-lui', href: linkCD(cd), 'aria-label': 'Về chủ điểm' }, icon('lui')),
      h('div', { style: 'flex:1 1 220px;line-height:1.25' }, h('p', { class: 'nhan-nho', style: 'font-size:12px' }, 'IELTS understanding · ' + (n ? n.ten : cd) + ' · ' + d.ma),
        h('p', { style: 'margin:0;font-family:var(--f-tieu-de);font-weight:900;font-size:26px' }, 'Lý thuyết')))),
    h('main', { class: 'khung ep-hai-cot' },
      h('div', { class: 'ep-than' },
        h('article', { class: 'lt-bai' }, h('h1', null, p.ten || d.ten),
          lt.length ? veLT(d.id, lt) : h('p', { class: 'trong' }, 'Bài này chưa có phần lý thuyết. Em vào luyện luôn nhé.')),
        muc1 ? h('div', { class: 'rd-xong-doc' },
          h('p', { style: 'margin:0;flex:1 1 260px' }, 'Đọc xong rồi? Luyện ngay ', h('b', null, 'Mức ' + muc1.so + ' · ' + (MUC[muc1.so - 1] || '')), ' khi còn nhớ nhé.'),
          h('a', { class: 'nut chinh to', href: linkMuc(cd, d.ma, muc1.so) }, 'Bắt đầu luyện')) : null),
      h('aside', { class: 'ep-ben' },
        h('section', { class: 'the-phu', 'aria-labelledby': 'h-lt-muc' },
          h('h2', { id: 'h-lt-muc', style: 'font-size:17px' }, 'Luyện bài này'),
          h('div', { style: 'display:flex;flex-direction:column;gap:8px;margin-top:12px' }, muc.map((m) => {
            const k = mucCuaBai(S, d, m.so);
            return h('a', { class: 'u-buoc-o' + (k && k.xong ? ' xong' : ''), href: linkMuc(cd, d.ma, m.so) },
              h('span', { class: 'u-buoc-ten' }, k && k.xong ? icon('dung') : null, 'Mức ' + m.so + ' · ' + (MUC[m.so - 1] || m.ten)),
              h('span', { class: 'mo' }, !k ? m.cau.length + ' câu' : k.xong ? 'Xong · đúng ' + pt(k.pt) : 'Đúng ' + pt(k.pt)));
          }))),
        h('section', { class: 'the-phu', style: 'font-size:14px' }, h('h2', { style: 'font-size:17px' }, 'Mẹo'),
          h('p', { class: 'phu', style: 'margin:8px 0 0' }, 'Bấm vào hình để phóng to. Khi luyện, em quay lại trang này bất cứ lúc nào bằng mũi tên ở góc trên.'))))));
  const t = goc.querySelector('.lt-bai h1'); if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
}

/** Chữ đậm / nghiêng / gạch chân */
function veRuns(cha, runs) {
  (runs || []).forEach((x) => {
    let n = document.createTextNode(x.t || '');
    if (x.u) n = h('u', null, n);
    if (x.i) n = h('i', null, n);
    if (x.b) n = h('b', null, n);
    cha.append(n);
  });
  return cha;
}

/** Các khối Lý thuyết → HTML. Gạch đầu dòng / đánh số liền nhau gộp thành một danh sách. */
export function veLT(deId, ds) {
  const out = [];
  let ds0 = null; // danh sách đang mở: { loai: 'ul'|'ol', el }
  ds.forEach((k) => {
    const laDs = k.k === 'p' && (k.gach || k.dso);
    if (!laDs) ds0 = null;
    if (laDs) {
      const loai = k.gach ? 'ul' : 'ol';
      if (!ds0 || ds0.loai !== loai) { ds0 = { loai, el: h(loai, { class: 'lt-ds' }) }; out.push(ds0.el); }
      ds0.el.append(veRuns(h('li', { style: (k.gach || k.dso) > 1 ? 'margin-left:' + ((k.gach || k.dso) - 1) * 22 + 'px' : null }), k.r));
    } else if (k.k === 'p') out.push(veRuns(h('p'), k.r));
    else if (k.k === 'h') out.push(h('h2', null, k.t));
    else if (k.k === 'hint') out.push(veRuns(h('div', { class: 'lt-meo' }), k.r));
    else if (k.k === 'img') out.push(...veKhoi(deId, [k]));
    else if (k.k === 'tbl') out.push(h('div', { class: 'bang-khung lt-bang' }, h('table', null, h('tbody', null, (k.rows || []).map((row, r) => h('tr', null, row.map((cell) => {
      const td = h(r === 0 ? 'th' : 'td', r === 0 ? { scope: 'col' } : null);
      (cell || []).forEach((p, i) => { if (p.r2 || p.img) td.append(anhR2(deId, p.r2, p.img)); if (i && (p.r || []).length) td.append(h('br')); veRuns(td, p.r); });
      return td;
    })))))));
  });
  return out;
}

/* ======================= Luyện một mức ======================= */
export function moLuyenHieu(S, goc, cd, ma, so) {
  const d = deU(S).find((x) => x.ma === ma);
  const c = dsChuDeU(deU(S)).find((x) => x.ma === cd) || { ma: cd, ten: cd };
  if (!d) return goc.replaceChildren(h('div', { class: 'khung', style: 'padding:48px 32px' }, h('p', { class: 'trong' }, 'Không tìm thấy bài này, hoặc bài đã đóng. ', h('a', { href: linkCD(cd) }, 'Về chủ điểm'))));
  const n = nhomCua(cd);
  return moLuyen(S, goc, cd, ma, so, {
    d, c,
    nhan: 'IELTS understanding · ' + (n ? n.ten + ' · ' : '') + d.ma,
    linkVe: linkCD(cd), tenVe: 'Về chủ điểm',
    linkMuc: (m) => linkMuc(cd, d.ma, m),
    moLai: (m) => moLuyenHieu(S, goc, cd, ma, m),
    td: () => tienDoU(deU(S), S.luyen)[cd],
    // hướng dẫn + hình / bảng số liệu của mức (dùng chung cho mọi câu), rồi hình riêng của câu
    hinh: (pub, muc, cau) => {
      const chung = (muc.khoi || []).filter((k) => k.k !== 'p'), rieng = cau.khoi || [];
      if (!muc.hd && !chung.length && !rieng.length) return null;
      return h('div', { class: 'u-hinh' },
        muc.hd ? h('p', { class: 'bt-hd', style: 'margin:0;white-space:pre-line' }, muc.hd) : null,
        chung.length ? h('div', { class: 'bt-khoi-ex' }, veKhoi(pub.id, chung)) : null,
        rieng.length ? h('div', { class: 'bt-khoi-ex' }, veKhoi(pub.id, rieng)) : null,
        d.tt.coLT ? h('a', { href: linkLT(cd, d.ma), class: 'mo', style: 'font-size:14px;font-weight:600' }, 'Xem lại Lý thuyết') : null);
    },
  });
}
