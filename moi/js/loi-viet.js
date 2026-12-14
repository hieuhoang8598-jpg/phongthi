// Nhãn lỗi khi chữa Writing (thầy chốt 14/12/2026): mỗi chỗ sửa (cụm <del>/<ins> liền nhau) mang data-loi="<mã>".
// Máy đoán sẵn nhãn (data-doan="1", hiện mờ kèm "?"), thầy bấm vào chỗ sửa để đổi. Khi trả bài, số lỗi theo nhãn
// lưu vào bai_nop.chi_tiet_diem.loi = { ART: 3, PRE: 1, … } để thống kê nhanh.
import { CHU_DE } from './ngu-phap.js';

/** Nhãn lỗi = 13 chủ điểm (9 ngữ pháp + 4 chủ điểm Writing) + Khác */
export const NHAN_LOI = [...CHU_DE.map((c) => ({ ma: c.ma, ten: c.ten })), { ma: 'KHAC', ten: 'Khác' }];
const TEN = Object.fromEntries(NHAN_LOI.map((x) => [x.ma, x.ten]));
export const tenLoi = (ma) => TEN[ma] || ma;
export const laMaLoi = (ma) => !!TEN[ma];

/* ---------- Đoán nhãn từ cặp chữ gạch → chữ sửa ---------- */
const BO = (ds) => new Set(ds.split(' '));
const MAO_TU = BO('a an the');
const GIOI_TU = BO('in on at of for to with by from about into onto during since among between over under through towards toward upon within without per across along behind beside beyond near off out up down');
const QUAN_HE = BO('who which that whom whose where when');
const LIEN_TU = BO('and but or so because although though however therefore moreover furthermore while whereas yet nevertheless nonetheless besides also thus hence consequently meanwhile unless whether if');
const CAP_SVA = [['is', 'are'], ['was', 'were'], ['has', 'have'], ['does', 'do'], ["doesn't", "don't"], ["isn't", "aren't"], ["wasn't", "weren't"], ["hasn't", "haven't"]];
const TRO_THI = BO('will would have has had is are was were be been being did do does shall going');
// động từ bất quy tắc hay gặp: nguyên thể → [quá khứ, phân từ]
const BQT = 'be was were been|become became become|begin began begun|bring brought brought|build built built|buy bought bought|choose chose chosen|come came come|do did done|draw drew drawn|drink drank drunk|drive drove driven|eat ate eaten|fall fell fallen|feel felt felt|find found found|fly flew flown|forget forgot forgotten|get got gotten|give gave given|go went gone|grow grew grown|have had had|hear heard heard|keep kept kept|know knew known|lead led led|leave left left|lose lost lost|make made made|mean meant meant|meet met met|pay paid paid|rise rose risen|run ran run|say said said|see saw seen|sell sold sold|send sent sent|show showed shown|sit sat sat|speak spoke spoken|spend spent spent|stand stood stood|take took taken|teach taught taught|tell told told|think thought thought|understand understood understood|wear wore worn|win won won|write wrote written'
  .split('|').map((x) => new Set(x.split(' ')));
const cungDongTu = (x, y) => x !== y && BQT.some((b) => b.has(x) && b.has(y));
const DUOI_TU_LOAI = /(ly|tion|sion|ment|ness|ity|ive|al|ful|less|ous|ence|ance|ent|ant|ic|ical|ize|ise|er|or|ing|ed|y)$/;

const tach = (s) => String(s || '').toLowerCase().replace(/[^a-z' ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
const chiChu = (s) => String(s || '').toLowerCase().replace(/[^a-z]+/g, '');
const trong = (tu, bo) => tu.every((x) => bo.has(x));
function khoangCach(a, b) { // Levenshtein
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const chungDau = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };

/** Đoán mã nhãn cho một chỗ sửa; '' = không đoán được */
export function doanLoi(gach, sua) {
  const g = String(gach || '').trim(), s = String(sua || '').trim();
  if (!g && !s) return '';
  if (chiChu(g) === chiChu(s)) return 'PUN'; // chỉ khác dấu câu / viết hoa
  const tg = tach(g), ts = tach(s), ca = [...tg, ...ts];
  if (!ca.length) return 'PUN';
  // bỏ phần trùng hai đầu ("in the city" → "in a city": chỉ xét "the" → "a")
  let a = tg.slice(), b = ts.slice();
  while (a.length && b.length && a[0] === b[0]) { a.shift(); b.shift(); }
  while (a.length && b.length && a.at(-1) === b.at(-1)) { a.pop(); b.pop(); }
  const con = [...a, ...b];
  if (!con.length) return 'PUN';
  if (trong(con, MAO_TU)) return 'ART';
  if (trong(con, GIOI_TU)) return 'PRE';
  if (trong(con, QUAN_HE)) return 'REL';
  if (trong(con, LIEN_TU)) return 'CON';
  if (a.length <= 1 && b.length <= 1 && a.length + b.length === 2) {
    const x = a[0], y = b[0];
    if (CAP_SVA.some(([p, q]) => (x === p && y === q) || (x === q && y === p))) return 'SVA';
    if (x + 's' === y || y + 's' === x || x + 'es' === y || y + 'es' === x || x.replace(/y$/, 'ies') === y || y.replace(/y$/, 'ies') === x) return 'SVA';
    if (TRO_THI.has(x) && TRO_THI.has(y)) return 'TEN';
    if (cungDongTu(x, y)) return 'TEN';
    if (x + 'ed' === y || y + 'ed' === x || x + 'd' === y || y + 'd' === x) return 'TEN';
    const cd = chungDau(x, y);
    // đổi đuôi từ (importance → important): chỉ khác ở cuối từ
    if (cd >= 4 && cd >= Math.max(x.length, y.length) - 4 && (DUOI_TU_LOAI.test(x) || DUOI_TU_LOAI.test(y))) return 'POS';
    if (x.length >= 3 && khoangCach(x, y) <= 2) return 'SPE';
    return 'VOC';
  }
  if (con.some((x) => QUAN_HE.has(x)) && con.length <= 3) return 'REL';
  if (con.some((x) => TRO_THI.has(x)) && con.length <= 3) return 'TEN';
  return '';
}

/* ---------- Cụm chỗ sửa trong một bài ---------- */
/** Các cụm <del>/<ins> liền nhau (giữa chỉ có khoảng trắng): [[el, el…], …] */
export function cumSua(goc) {
  const ds = [...goc.querySelectorAll('ins, del')], cum = [];
  let cu = null;
  ds.forEach((el) => {
    if (cu) {
      let n = cu.at(-1).nextSibling;
      while (n && n.nodeType === 3 && !n.data.replace(/[\s​]/g, '')) n = n.nextSibling;
      if (n === el) { cu.push(el); return; }
    }
    cu = [el]; cum.push(cu);
  });
  return cum;
}
const chuCua = (cum, tag) => cum.filter((x) => x.tagName === tag).map((x) => x.textContent.replace(/​/g, '')).join(' ');
export const nhanCua = (cum) => { const x = cum.find((e) => e.dataset.loi); return x ? { ma: x.dataset.loi, doan: x.dataset.doan === '1' } : null; };
export function datNhan(cum, ma, doan) {
  cum.forEach((e) => { if (ma) e.dataset.loi = ma; else delete e.dataset.loi; if (doan) e.dataset.doan = '1'; else delete e.dataset.doan; });
}

/** Đoán nhãn cho chỗ chưa có nhãn hoặc nhãn còn là máy đoán; vẽ lại chữ nhãn. thayDoan=false: chỉ vẽ. */
export function ganNhan(goc, thayDoan = true) {
  goc.querySelectorAll('[data-nhan]').forEach((e) => { e.removeAttribute('data-nhan'); e.classList.remove('loi-doan'); });
  cumSua(goc).forEach((cum) => {
    let n = nhanCua(cum);
    if (thayDoan && (!n || n.doan)) {
      const ma = doanLoi(chuCua(cum, 'DEL'), chuCua(cum, 'INS'));
      datNhan(cum, ma, !!ma); n = ma ? { ma, doan: true } : null;
    }
    if (!n || !laMaLoi(n.ma)) return;
    const cuoi = cum.at(-1);
    cuoi.setAttribute('data-nhan', tenLoi(n.ma) + (n.doan ? ' ?' : ''));
    if (n.doan) cuoi.classList.add('loi-doan');
  });
}

/** Đếm lỗi theo nhãn trong HTML bài chữa → { ART: 2, … } */
export function demLoi(html) {
  const t = document.createElement('template'); t.innerHTML = String(html || '');
  const dem = {};
  cumSua(t.content).forEach((cum) => { const n = nhanCua(cum); if (n && laMaLoi(n.ma)) dem[n.ma] = (dem[n.ma] || 0) + 1; });
  return dem;
}
/** Cộng nhiều { mã: số } */
export function congLoi(ds) {
  const o = {};
  ds.forEach((x) => Object.entries(x || {}).forEach(([k, v]) => { if (laMaLoi(k)) o[k] = (o[k] || 0) + (Number(v) || 0); }));
  return o;
}
/** [{ ma, ten, so }] nhiều nhất trước, bỏ "Khác" xuống cuối */
export const xepLoi = (o) => Object.entries(o).filter(([, v]) => v > 0).map(([ma, so]) => ({ ma, ten: tenLoi(ma), so }))
  .sort((a, b) => (a.ma === 'KHAC') - (b.ma === 'KHAC') || b.so - a.so);
