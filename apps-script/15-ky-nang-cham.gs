/* ============================ BÀI KỸ NĂNG: CHẤM (dùng chung máy chủ + trang web) ============================ */
var KN_CFG = {
  CUI_HOAN_THANH: 10,                       // làm đủ 4 phần
  CUI_DUNG: [[0.9, 15], [0.7, 10], [0.5, 5]], // thưởng theo % đúng (chỉ khi đã hoàn thành)
  P1_DAT: 0.7, P1_THUA_TOI_DA: 2,           // Pillar 1: từ khóa đúng ≥70%, thừa ≤ 2 từ
  P3_DU_TU_KHOA: 0.8,                       // Pillar 3: tìm đủ ≥80% từ khóa trong câu chứa đáp án
  P3_SAU_KHI_SAI: 0.5,                      // tìm đúng sau khi sai được 0,5 điểm
  P3_SAI_HIEN_DA: 2,                        // sai 2 lần thì cho xem đáp án
};
var KN_CACH = ['Đồng nghĩa', 'Đổi từ loại', 'Chủ động ↔ bị động', 'Phủ định + trái nghĩa', 'Chung ↔ cụ thể', 'Cụm danh từ ↔ mệnh đề', 'Số ↔ chữ', 'Giải thích thay cho từ'];
var KN_STOP = {}; 'a an the of to in on at for by and or is are was were be it its their they this that from with as'.split(' ').forEach(function (w) { KN_STOP[w] = 1; });

function knNorm(w) { return String(w).toLowerCase().replace(/[’‘]/g, "'").replace(/^[^a-z0-9$]+/, '').replace(/[^a-z0-9%]+$/, '').replace(/'s$/, ''); }
function knToks(text) {
  var out = [];
  String(text || '').split(/(\s+)/).forEach(function (ch) {
    if (!ch) return;
    if (/^\s+$/.test(ch)) { out.push({ sp: ch }); return; }
    var m = ch.match(/^([("“‘'\[]*)(.*?)([)"”’'\].,;:!?]*)$/);
    if (!m || !m[2]) { out.push({ sp: ch }); return; }
    out.push({ pre: m[1], w: m[2], post: m[3], blank: /^…+$|^\.{3,}$/.test(m[2]) });
  });
  return out;
}
function knNormList(str) {
  return knToks(String(str || '').replace(/\(.*?\)/g, ' ').replace(/[·\/]/g, ' ')).filter(function (t) { return t.w && !t.blank; })
    .map(function (t) { return knNorm(t.w); }).filter(Boolean);
}
function knKeySet(str) { var s = {}; knNormList(str).forEach(function (n) { s[n] = 1; }); return s; }
function knWordList(scope, text) {
  var i = 0;
  return knToks(text).filter(function (t) { return t.w && !t.blank; }).map(function (t) { return { k: scope + ':' + (i++), n: knNorm(t.w) }; });
}
function knTimCum(list, phrase) {
  var p = knNormList(phrase);
  if (!p.length) return [];
  for (var i = 0; i + p.length <= list.length; i++) {
    var ok = true;
    for (var j = 0; j < p.length; j++) if (list[i + j] !== p[j]) { ok = false; break; }
    if (ok) return p.map(function (_, j) { return i + j; });
  }
  return [];
}
function knCapNotes(cap) { return String(cap || '').split('·').map(function (s) { return s.trim(); }).filter(function (s) { return s && s.indexOf('=') < 0; }); }
function knCapPairs(cap) {
  return String(cap || '').split('·').map(function (s) { return s.trim(); }).filter(function (s) { return s.indexOf('=') > -1; }).map(function (s) {
    var i = s.indexOf('=');
    return { q: s.slice(0, i).trim(), p: s.slice(i + 1).replace('(≠)', '').trim(), trai: /\(≠\)/.test(s) };
  });
}
function knCauText(bai, n) {
  for (var a = 0; a < bai.doan.length; a++) { var cs = bai.doan[a][1]; for (var b = 0; b < cs.length; b++) if (cs[b][0] === n) return cs[b][1]; }
  return '';
}
function knDoanCua(bai, n) {
  for (var a = 0; a < bai.doan.length; a++) if (bai.doan[a][1].some(function (c) { return c[0] === n; })) return bai.doan[a][0];
  return '';
}

/** Gạch từ khóa + khoanh Anchor của một câu hỏi. marks: { khóaTừ: 'gach' | 'khoanh' } */
function knChamTuKhoa(scope, q, marks) {
  var list = knWordList(scope, q.de), out = { cls: {}, kw: null, an: null };
  if (q.kw) {
    var K = knKeySet(q.kw), Kn = Object.keys(K), M = list.filter(function (x) { return marks[x.k]; }), Ms = {};
    M.forEach(function (x) { Ms[x.n] = 1; });
    var dung = Kn.filter(function (n) { return Ms[n]; }).length, thua = M.filter(function (x) { return !K[x.n]; });
    out.kw = { dung: dung, tong: Kn.length, thua: thua.map(function (x) { return x.n; }), pass: Kn.length > 0 && dung / Kn.length >= KN_CFG.P1_DAT && thua.length <= KN_CFG.P1_THUA_TOI_DA };
    M.forEach(function (x) { if (marks[x.k] === 'gach') out.cls[x.k] = K[x.n] ? 'r-ok' : 'r-bad'; });
    list.forEach(function (x) { if (K[x.n] && !marks[x.k]) out.cls[x.k] = 'r-miss'; });
  }
  var nhom = String(q.an || '').split('/').map(function (s) { return knKeySet(s); }).filter(function (s) { return Object.keys(s).length; });
  if (nhom.length) {
    var U = {}; nhom.forEach(function (s) { Object.keys(s).forEach(function (n) { U[n] = 1; }); });
    var A = list.filter(function (x) { return marks[x.k] === 'khoanh'; });
    out.an = { pass: A.length > 0 && A.every(function (x) { return U[x.n]; }), co: A.length > 0 };
    A.forEach(function (x) { out.cls[x.k] = U[x.n] ? 'r-ok' : 'r-bad'; });
    list.forEach(function (x) { if (U[x.n] && !marks[x.k]) out.cls[x.k] = 'r-missA'; });
  } else out.an = { pass: true, khong: true };
  return out;
}
/** Từ khóa cần tìm trong bài: Anchor + vế bài đọc của cặp paraphrase + từ câu hỏi có nguyên văn trong câu chứa đáp án (bỏ từ bổ trợ) */
function knMucTieu(bai, q) {
  var T = {}, qn = {};
  knNormList(q.de).forEach(function (n) { if (!KN_STOP[n]) qn[n] = 1; });
  var parts = String(q.an || '').split(/[·\/]/).concat([].concat.apply([], knCapPairs(q.cap).map(function (p) { return p.p.split('…'); })))
    .map(function (x) { return x.trim(); }).filter(Boolean);
  (q.vt || []).forEach(function (n) {
    var L = knWordList('p:b' + bai.k + ':' + n, knCauText(bai, n)), ns = L.map(function (x) { return x.n; });
    L.forEach(function (x) { if (qn[x.n]) T[x.k] = x.n; });
    parts.forEach(function (pt) { knTimCum(ns, pt).forEach(function (id) { T[L[id].k] = L[id].n; }); });
  });
  Object.keys(T).forEach(function (k) { if (KN_STOP[T[k]]) delete T[k]; });
  return T;
}
/** Kiểm tra phần highlight trong bài của một câu Pillar 3. hl: { khóaTừ: idCụm } */
function knKiemTra3(bai, q, hl) {
  var T = knMucTieu(bai, q), Tk = Object.keys(T), norms = {};
  (q.vt || []).forEach(function (n) { knWordList('p:b' + bai.k + ':' + n, knCauText(bai, n)).forEach(function (x) { norms[x.k] = x.n; }); });
  var h = Object.keys(hl || {}).filter(function (k) {
    if (norms[k] != null) return !KN_STOP[norms[k]];
    var p = k.split(':'); var L = knWordList(p.slice(0, 3).join(':'), knCauText(bai, +p[2])); var x = L[+p[3]];
    return !(x && KN_STOP[x.n]);
  });
  if (!h.length || !Tk.length) return false;
  var dungCau = h.every(function (k) { return q.vt.indexOf(+k.split(':')[2]) > -1; });
  var co = Tk.filter(function (k) { return hl[k]; }).length, thua = h.filter(function (k) { return !T[k]; }).length;
  return dungCau && co / Tk.length >= KN_CFG.P3_DU_TU_KHOA && thua <= Math.max(2, Tk.length);
}
function knKhop2B(text, g) {
  var a = knNormList(text).filter(function (n) { return !KN_STOP[n]; }).join(' ');
  if (!a) return false;
  return (g || []).some(function (x) {
    return String(x[0]).split('/').some(function (s) { return knNormList(s).filter(function (n) { return !KN_STOP[n]; }).join(' ') === a; });
  });
}
/** Kiểu ô trả lời của 1 câu Pillar 3: { k:'nut', pa:[…] } hoặc { k:'chu' } (null nếu không có đáp án) */
function knKieuDap(b, q) {
  if (!q.da) return null;
  var m = String(q.meta || ''), nh = (b.nhom || []).filter(function (g) { return g.tu <= q.n && q.n <= g.den; })[0], hd = nh ? nh.hd : '';
  if (/^T\/F\/NG$/i.test(m) || /true|false|not given/i.test(m)) return { k: 'nut', pa: ['TRUE', 'FALSE', 'NOT GIVEN'] };
  if (/^Y\/N\/NG$/i.test(m) || /\byes\b/i.test(m)) return { k: 'nut', pa: ['YES', 'NO', 'NOT GIVEN'] };
  if (q.pa && q.pa.length) return { k: 'nut', pa: q.pa.map(function (x, i) { return 'ABCDEFGH'.charAt(i); }) };
  if (/đoạn nào/i.test(m)) { var ds = (b.doan || []).map(function (d) { return d[0]; }).filter(Boolean); if (ds.length) return { k: 'nut', pa: ds }; }
  if (/ghép/i.test(m)) { var lc = []; (hd.match(/(?:^|·)\s*([A-H])[.)]\s/g) || []).forEach(function (x) { var c = x.replace(/[^A-H]/g, ''); if (lc.indexOf(c) < 0) lc.push(c); }); if (lc.length < 2) lc = ['A', 'B', 'C', 'D']; return { k: 'nut', pa: lc }; }
  if (/^[A-H]$/.test(String(q.da).trim())) return { k: 'nut', pa: ['A', 'B', 'C', 'D'] };
  return { k: 'chu' };
}
function knDungDap(q, v) {
  var chuan = function (s) { return String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9à-ỹ' ]+/g, ' ').replace(/\s+/g, ' ').trim(); };
  v = chuan(v); if (!v) return false;
  return String(q.da || '').split(/\s*\/\s*|\s+or\s+|\s+hoặc\s+/i).some(function (d) { d = chuan(d.replace(/\([^)]*\)/g, '')); return d && (d === v || (d.length === 1 && v.charAt(0) === d && v.length === 1)); });
}
/** Các bài tập Ex (đọc được cả đề cũ chỉ có "pl") */
function knExDs(de) {
  if (de.ex) return de.ex;
  if (de.pl && de.pl.ds && de.pl.ds.length) return [{ k: 1, nhan: de.pl.nhan, ten: de.pl.ten, hd: de.pl.hd || [], meo: de.pl.meo || '', note: de.pl.note || '', ds: de.pl.ds.map(function (q) { return { n: q.n, loai: 'nhanh', de: q.de, pa: q.pa, da: q.da, why: q.why }; }) }];
  return [];
}
function knPlDs(de) { return [].concat.apply([], knExDs(de).map(function (x) { return x.ds; })); }
/** Câu trả lời đã chọn ở bài tập Ex k (đọc được bản nháp cũ st.pl) */
function knExSt(st, k) { return (st.ex && st.ex[k]) || (k === 1 && st.pl) || {}; }
function knExXong(st, k) { return !!((st.exdone && st.exdone[k]) || (k === 1 && st.pldone)); }
function knExDung(q, v) {
  if (!v) return false;
  if (q.loai === 'chu') return knDungDap(q, v);
  return String(v).toLowerCase() === String(q.da || '').toLowerCase();
}
function knTongP3(de) { return de.p3.bai.reduce(function (s, b) { return s + b.ds.length; }, 0); }
/** Điểm + củi của một bài (st: trạng thái bài làm). kiemLai = true: chấm lại phần highlight (máy chủ dùng) */
function knDiem(de, st, kiemLai) {
  st = st || {};
  var exs = knExDs(de), exKq = {}, pl = 0, plToi = 0, exXong = true;
  exs.forEach(function (x) {
    var c = knExSt(st, x.k), done = knExXong(st, x.k), dat = 0;
    if (done) x.ds.forEach(function (q) { if (knExDung(q, c[q.n])) dat++; });
    exKq[x.k] = { dat: dat, toi: x.ds.length, xong: done };
    pl += dat; plToi += x.ds.length; if (!done) exXong = false;
  });
  var marks = st.marks || {}, a2 = st.a2 || {}, b2 = st.b2 || {}, loc = st.loc || {}, hl = st.hl || {}, bxong = st.bxong || {};
  var p1 = 0;
  if (st.p1done) de.p1.ds.forEach(function (q) { var r = knChamTuKhoa('q:p1:' + q.n, q, marks); p1 += (r.kw && r.kw.pass ? 1 : 0) + (r.an.pass ? 1 : 0); });
  var a = 0;
  if (st.a2done) de.a2.ds.forEach(function (q) { var r = a2[q.n] || {}; a += (r.L === q.da ? 1 : 0) + ((q.c || []).indexOf(r.c) > -1 ? 1 : 0); });
  var p3 = 0, p3xong = 0, dap = 0, dapToi = 0, dapSt = st.dap || {}, viTri = 0;
  de.p3.bai.forEach(function (b) {
    var bk = 'b' + b.k;
    b.ds.forEach(function (q) {
      var qk = bk + '|' + q.n, l = loc[qk];
      if (b.goiY) { // vùng đọc cho sẵn: chỉ chấm đáp án
        if (knKieuDap(b, q)) { dapToi++; if (bxong[bk] && knDungDap(q, dapSt[qk])) dap++; }
        if (bxong[bk]) p3xong++;
        return;
      }
      viTri++;
      if (st.dap && knKieuDap(b, q)) { dapToi++; if (knDungDap(q, dapSt[qk])) dap++; }
      if (!l || !l.xong) return;
      p3xong++;
      if (l.gave) return;
      if (kiemLai && !knKiemTra3(b, q, hl[qk])) return;
      p3 += l.tries ? KN_CFG.P3_SAU_KHI_SAI : 1;
    });
  });
  var b2xong = de.b2.ds.filter(function (x) { var r = b2[x.n] || {}; return String(r.t1 || '').trim() && String(r.t2 || '').trim(); }).length;
  var tong3 = knTongP3(de);
  var toiDa = plToi + de.p1.ds.length * 2 + de.a2.ds.length * 2 + viTri + dapToi, dat = pl + p1 + a + p3 + dap, pct = toiDa ? dat / toiDa : 0;
  var xong = { pl: exXong, ex: exKq, p1: !de.p1.ds.length || !!st.p1done, a2: !de.a2.ds.length || !!st.a2done, b2: !de.b2.ds.length || (b2xong === de.b2.ds.length && !!st.b2rev), p3: p3xong === tong3 };
  exs.forEach(function (x) { xong['x' + x.k] = exKq[x.k].xong; });
  var hoanThanh = xong.pl && xong.p1 && xong.a2 && xong.b2 && xong.p3;
  var muc = KN_CFG.CUI_DUNG.filter(function (x) { return pct >= x[0] - 1e-9; })[0];
  return {
    pl: pl, plToi: plToi, ex: exKq, p1: p1, a2: a, p3: p3, viTri: viTri, dap: dap, dapToi: dapToi, p3xong: p3xong, tong3: tong3, b2xong: b2xong, dat: Math.round(dat * 10) / 10, toiDa: toiDa, pct: pct, xong: xong, hoanThanh: hoanThanh,
    cuiHT: hoanThanh ? KN_CFG.CUI_HOAN_THANH : 0, cuiDung: hoanThanh && muc ? muc[1] : 0,
  };
}

