// Extra practice · Ngữ pháp: danh sách chủ điểm, mức, và cách tính tiến độ (dùng chung cho bộ đọc đề, trang học viên, Today).
// Thứ tự chủ điểm từ dễ đến khó (thầy chốt 09/12/2026). Mã chủ điểm nằm trong mã bài: G-ART-01 → ART.

export const CHU_DE = [
  { ma: 'POS', ten: 'Từ loại', en: 'Parts of speech' },
  { ma: 'STR', ten: 'Cấu tạo câu', en: 'Sentence structure' },
  { ma: 'TEN', ten: 'Thì cơ bản', en: 'Basic tenses' },
  { ma: 'SVA', ten: 'Hòa hợp chủ vị', en: 'Subject–verb agreement' },
  { ma: 'ART', ten: 'Mạo từ', en: 'Articles' },
  { ma: 'CON', ten: 'Liên từ', en: 'Conjunctions' },
  { ma: 'CPD', ten: 'Câu ghép', en: 'Compound sentences' },
  { ma: 'CPX', ten: 'Câu phức', en: 'Complex sentences' },
  { ma: 'REL', ten: 'Mệnh đề quan hệ', en: 'Relative clauses' },
  // 4 chủ điểm thêm 14/12/2026 (lỗi hay gặp khi chữa Writing); chưa có bài thì hiện "Sắp có"
  { ma: 'PRE', ten: 'Giới từ', en: 'Prepositions' },
  { ma: 'VOC', ten: 'Từ vựng / dùng từ', en: 'Word choice' },
  { ma: 'SPE', ten: 'Chính tả', en: 'Spelling' },
  { ma: 'PUN', ten: 'Dấu câu', en: 'Punctuation' },
];
export const MUC = ['Understand', 'Use', 'Apply'];
export const NGUONG = 0.8;          // đúng từ 80% là xong một mức
export const NGAY_ON_LAI = 2;       // "Vững": xong 3 mức, rồi một lần làm sau ít nhất 2 ngày vẫn đúng từ 80%

const boDau = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** "G-ART-01" → 'ART'; hoặc tên chủ điểm ("Mạo từ", "Articles") → 'ART' */
export function maChuDe(maBai, tenChuDe) {
  const m = String(maBai || '').toUpperCase().match(/^G-([A-Z]{3})-/);
  if (m && CHU_DE.some((c) => c.ma === m[1])) return m[1];
  const k = boDau(tenChuDe);
  const c = k && CHU_DE.find((x) => boDau(x.ten) === k || boDau(x.en) === k || x.ma.toLowerCase() === k);
  return c ? c.ma : '';
}
export const chuDeTheoMa = (ma) => CHU_DE.find((c) => c.ma === ma) || null;

const NGAY = 864e5;

/** Mức chỉ có bài viết (thường là Apply): web không chấm đúng sai, nộp đủ bài là xong mức */
export const mucViet = (d, so) => {
  const m = d && d.tt && (d.tt.muc || []).find((x) => x.so === so);
  return !!m && (m.dang || []).length > 0 && m.dang.every((x) => x === 'write');
};

/**
 * Tiến độ từng chủ điểm, tính từ các đề Extra practice (dsDe) và các lượt đã làm xong một mức (luot).
 * luot: [{ deId, chuDe, muc, dung, tong, luc: Date }]
 * → { [ma]: { coBai, soBai, soCau, muc: [{ xong, phanTram|null }], trangThai: 'sap'|'chua'|'dang'|'vung', yeu, phanTramMoi, mucDang } }
 */
export function tienDoChuDe(dsDe, luot, dsChuDe = CHU_DE) { // dsChuDe: IELTS understanding dùng danh sách chủ điểm riêng
  const out = {};
  dsChuDe.forEach((c) => {
    const de = dsDe.filter((d) => d.tt && d.tt.chuDe === c.ma);
    const lc = luot.filter((l) => l.chuDe === c.ma).sort((a, b) => a.luc - b.luc);
    const muc = MUC.map((_, i) => {
      const so = i + 1;
      const coCau = de.some((d) => (d.tt.muc || []).some((m) => m.so === so && m.soCau > 0));
      // gộp lượt tốt nhất của từng đề ở mức này: tổng câu đúng / tổng câu ≥ 80% là xong mức
      const theoDe = {};
      lc.filter((l) => l.muc === so).forEach((l) => {
        const cu = theoDe[l.deId];
        if (!cu || l.dung / l.tong >= cu.dung / cu.tong) theoDe[l.deId] = l;
      });
      const ds = Object.values(theoDe);
      const dung = ds.reduce((s, l) => s + l.dung, 0), tong = ds.reduce((s, l) => s + l.tong, 0);
      const moi = lc.filter((l) => l.muc === so).at(-1) || null;
      const coDe = de.filter((d) => (d.tt.muc || []).some((m) => m.so === so && m.soCau > 0));
      return { coCau, viet: coDe.length > 0 && coDe.every((d) => mucViet(d, so)), daLam: ds.length > 0, phanTram: tong ? dung / tong : null, moi: moi ? moi.dung / moi.tong : null, xong: tong > 0 && dung / tong >= NGUONG,
        xongLuc: (() => { // lúc mức này đạt lần đầu
          const l = lc.find((x) => x.muc === so && x.dung / x.tong >= NGUONG); return l ? l.luc : null; })() };
    });
    const coMuc = muc.filter((m) => m.coCau);
    const coBai = de.length > 0 && coMuc.length > 0;
    const xongHet = coBai && coMuc.every((m) => m.xong);
    let vung = false;
    if (xongHet) {
      const moc = new Date(Math.max(...coMuc.map((m) => m.xongLuc.getTime())));
      // lần làm lại phải là mức có chấm đúng sai (nộp lại bài viết chưa nói lên là còn nhớ)
      vung = lc.some((l) => !mucViet(de.find((d) => d.id === l.deId), l.muc) && l.luc.getTime() - moc.getTime() >= NGAY_ON_LAI * NGAY && l.dung / l.tong >= NGUONG);
    }
    const daLam = lc.length > 0;
    // điểm yếu: đã làm, mà lượt gần nhất của một mức đang dưới 80% (chưa vững)
    const yeuMuc = muc.findIndex((m) => m.daLam && m.moi != null && m.moi < NGUONG);
    const yeu = !vung && yeuMuc > -1;
    const mucDang = Math.max(0, muc.findIndex((m) => m.coCau && !m.xong));
    out[c.ma] = {
      coBai, soBai: de.length, soCau: de.reduce((s, d) => s + (d.soCau || 0), 0), muc,
      trangThai: !coBai ? 'sap' : vung ? 'vung' : daLam ? 'dang' : 'chua',
      yeu, mucYeu: yeuMuc > -1 ? yeuMuc + 1 : null, phanTramYeu: yeuMuc > -1 ? muc[yeuMuc].moi : null,
      mucDang: (mucDang > -1 ? mucDang : 0) + 1,
      ganNhat: daLam ? lc.at(-1).luc : null,
    };
  });
  return out;
}

/** Củi từ Extra practice: mỗi lượt xong một mức (hoặc một bài đọc, lần đầu) +cuiBo, mỗi ngày (giờ VN) tối đa +toiDaNgay */
export function cuiLuyen(luot, cuiBo, toiDaNgay) {
  const theoNgay = new Map(), daDoc = new Set();
  luot.slice().sort((a, b) => a.luc - b.luc).forEach((l) => {
    if (/^R:/.test(l.chuDe)) { if (daDoc.has(l.deId)) return; daDoc.add(l.deId); } // bài đọc: chỉ lần đầu có củi (làm lại là đã biết đáp án)
    const n = Math.floor((l.luc.getTime() + 7 * 3600e3) / NGAY); theoNgay.set(n, (theoNgay.get(n) || 0) + cuiBo);
  });
  let cui = 0; theoNgay.forEach((v) => { cui += Math.min(v, toiDaNgay); });
  return cui;
}
