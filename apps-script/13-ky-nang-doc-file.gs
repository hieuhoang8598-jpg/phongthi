/* ============================ BÀI KỸ NĂNG (Homework Pillar 1–3): ĐỌC FILE ============================
   File Docs có các tiêu đề "Pillar 1…", "2A…", "2B…", "Pillar 3…", "Bài đọc n…" và phần "Đáp án (giáo viên)".
   Hàm thuần JS (không gọi dịch vụ Google) để test được ngoài Apps Script. */

/** Có phải file bài kỹ năng không: có tiêu đề bắt đầu bằng "Pillar 1" */
function laFileKN_(els) {
  return els.some(function (e) { return (e.k === 'h1' || e.k === 'h2') && /^(pillar\s*[13]|ex\s*\d+)\b/i.test(String(e.t || '').trim()); });
}
function knChu_(r) { return (r || []).map(function (x) { return x.t; }).join(''); }
function knO_(cell) { return (cell || []).map(function (p) { return knChu_(p.r); }).join('\n').replace(/[ ]/g, ' ').trim(); }
function knSach_(s) { return String(s || '').replace(/[ ]/g, ' ').replace(/[​-‍﻿]/g, '').replace(/\s+/g, ' ').trim(); }
/** "(T/F/NG) The …" → { meta, de } */
function knMeta_(s) {
  const m = knSach_(s).match(/^\(([^)]{1,40})\)\s*(.+)$/);
  return m ? { meta: m[1].trim(), de: m[2].trim() } : { meta: '', de: knSach_(s) };
}
/** "[3]", "[7]–[8]", "C [11]–[13]", "B [8]–[9]" → [3] / [7,8] / [11,12,13] */
function knViTri_(s) {
  s = String(s || '');
  const out = [];
  const re = /\[(\d+)\](?:\s*[–\-—]\s*\[(\d+)\])?/g;
  let m;
  while ((m = re.exec(s))) {
    const a = +m[1], b = m[2] ? +m[2] : a;
    for (let n = a; n <= b && n - a < 30; n++) if (out.indexOf(n) === -1) out.push(n);
  }
  return out;
}
/** bảng → { cot(tênRegex) → chỉ số, dong: [[chữ ô]] } (dòng đầu là tiêu đề) */
function knBang_(tbl) {
  const rows = tbl.rows.map(function (row) { return row.map(knO_); });
  const hdr = (rows[0] || []).map(function (h) { return h.toLowerCase(); });
  return {
    hdr: hdr,
    cot: function (re) { for (let i = 0; i < hdr.length; i++) if (re.test(hdr[i])) return i; return -1; },
    dong: rows.slice(1).filter(function (r) { return r.some(function (x) { return x; }); }),
  };
}
/** "A. [1] The idea … [2] For …" → { nhan, cau: [[1,'The idea …'], …] } */
function knDoanVan_(s) {
  s = knSach_(s);
  const m = s.match(/^([A-L])[.)]\s*(\[\d+\][\s\S]*)$/) || s.match(/^()(\[\d+\][\s\S]*)$/);
  if (!m) return null;
  const cau = [];
  const re = /\[(\d+)\]\s*([\s\S]*?)(?=\s*\[\d+\]\s|$)/g;
  let x;
  while ((x = re.exec(m[2]))) { if (x[2].trim()) cau.push([+x[1], x[2].trim()]); if (re.lastIndex === x.index) re.lastIndex++; }
  return cau.length ? { nhan: m[1], cau: cau } : null;
}
/** "Stem … A. opt · B. opt · C. opt · D. opt" → { de, pa } ; giữ chữ in đậm của phần đề thành [ … ] */
function knTracNghiem_(runs) {
  let s = '';
  (runs || []).forEach(function (r) { s += r.b && r.t.trim() ? r.t.replace(/^(\s*)(.*?)(\s*)$/, '$1[$2]$3') : r.t; });
  s = knSach_(s);
  const i = s.search(/\s\[?A\.\]?\s/);
  if (i < 0) return { de: s, pa: null };
  const de = s.slice(0, i).trim(), rest = s.slice(i).replace(/\[([A-D]\.)\]/g, '$1');
  const pa = [];
  const re = /([A-D])\.\s*([\s\S]*?)(?=\s*·\s*[A-D]\.\s|$)/g;
  let m;
  while ((m = re.exec(rest.trim()))) { pa.push(m[2].replace(/\s*·\s*$/, '').replace(/[\[\]]/g, '').trim()); if (re.lastIndex === m.index) re.lastIndex++; }
  return { de: de, pa: pa.length >= 2 ? pa : null };
}
/** "Cách" ô: "3 Chủ động ↔ bị động + 1" → [3,1] */
/** "(L / N / R) Câu …" → { pa:['L','N','R'], de } (câu chọn nhanh của phần Phân loại) */
function knChonNhanh_(s) {
  const m = knSach_(s).match(/^\(\s*([^()]{1,60}?)\s*\)\s*(.+)$/);
  if (!m || m[1].indexOf('/') < 0) return null;
  const pa = m[1].split('/').map(function (x) { return x.trim(); }).filter(Boolean);
  if (pa.length < 2 || pa.length > 6 || pa.some(function (x) { return x.length > 14; })) return null;
  return { pa: pa, de: m[2].trim() };
}
/** tiêu đề bài đọc: "Bài đọc 2 – …", "IELTS Passage 1: …", "Passage 3 …" */
function knTieuDeBai_(t) {
  const m = t.match(/^(?:ielts\s+)?(?:reading\s+)?(?:bài đọc|passage)\s*(\d+)\s*[–\-—:.]?\s*(.*)$/i);
  return m ? { k: +m[1], ten: m[2].trim(), ielts: /ielts/i.test(t) } : null;
}
function knSoCach_(s) {
  const out = [];
  (String(s || '').match(/(^|\+|,|\/|hoặc)\s*(\d)\b/g) || []).forEach(function (x) { const n = +x.replace(/\D/g, ''); if (n >= 1 && n <= 8 && out.indexOf(n) === -1) out.push(n); });
  return out;
}
/** Gợi ý 2B: "rise · go up (1) · growth · an increase in (2) · doubled (7)" → [['rise',[1]],…] */
function knGoiY_(s) {
  const out = [], cho = [];
  knSach_(s).split(/\s*·\s*/).forEach(function (x) {
    if (!x) return;
    const m = x.match(/^(.*?)\s*\(([\d,\s]+)\)\s*$/);
    if (m) {
      const so = m[2].split(/[,\s]+/).map(Number).filter(Boolean);
      cho.concat([m[1]]).forEach(function (t) { if (t) out.push([t.trim(), so]); });
      cho.length = 0;
    } else cho.push(x);
  });
  cho.forEach(function (t) { out.push([t, []]); });
  return out;
}
/** Summary có chỗ trống (9) …… (10) …… → { n: vế câu chứa chỗ trống đó } */
function knTachTomTat_(s) {
  s = knSach_(s);
  const out = {};
  const cau = s.split(/(?<=[.!?…])\s+(?=[A-Z"“])/);
  cau.forEach(function (c) {
    const re = /\((\d+)\)\s*[…\.]{2,}/g, cho = [];
    let m;
    while ((m = re.exec(c))) cho.push({ n: +m[1], a: m.index, b: re.lastIndex });
    if (!cho.length) return;
    let dau = 0;
    cho.forEach(function (x, i) {
      let cuoi = c.length;
      if (i < cho.length - 1) {
        const giua = c.slice(x.b, cho[i + 1].a);
        let cat = giua.lastIndexOf(', ');
        if (cat > -1) cat += 1; else { const o = giua.search(/\s(or|and|but)\s/); cat = o > -1 ? o : 0; }
        cuoi = x.b + cat;
      }
      out[x.n] = c.slice(dau, cuoi).replace(new RegExp('\\(' + x.n + '\\)\\s*(?=[…\\.]{2,})'), '').trim().replace(/^[,;]\s*/, '');
      dau = cuoi;
    });
  });
  return out;
}

function phanTichKNGoc_(els) {
  const de = { loai: 'Kỹ năng', ten: '', gioiThieu: [], loi: [],
    p1: { hd: [], ds: [], note: '' }, a2: { hd: [], ds: [] }, b2: { hd: [], ds: [] }, p3: { hd: [], bai: [] },
    pl: { nhan: '', ten: '', hd: [], ds: [], meo: '', note: '' } };
  let demPL = 0, plCho = null, p1Head = ''; // plCho: phần chưa rõ loại, thành "Phân loại" khi có câu dạng "(A / B / C) …"
  const dsPL = {};
  let muc = '', dapAn = false, bai = null, nhom = null, baiDA = null, demP1 = 0, demA2 = 0;
  const dsDA = { p1: {}, a2: {}, b2: {}, p3: {} };
  const timBai = function (k) { return de.p3.bai.find(function (b) { return b.k === k; }); };

  els.forEach(function (e) {
    const t = e.t != null ? knSach_(e.t) : e.r ? knSach_(knChu_(e.r)) : '';
    if (e.k === 'h1' && (e.lv || 1) === 1 && !de.ten && !/^pillar/i.test(t)) { de.ten = t; return; }
    if (e.k === 'h1' || e.k === 'h2') {
      if (/^đáp án/i.test(t)) { dapAn = true; muc = ''; return; }
      if (dapAn) {
        let m;
        if (/^pillar\s*1\b/i.test(t)) muc = 'd1';
        else if (/2A/i.test(t)) muc = 'd2a';
        else if (/2B/i.test(t)) muc = 'd2b';
        else if ((m = t.match(/(?:bài đọc|passage)\s*(\d+)/i))) { muc = 'd3'; baiDA = +m[1]; }
        else muc = 'dpl'; // tiêu đề khác (vd "Phần 1 – …"): đáp án phần chọn nhanh
        return;
      }
      let m;
      if (/^pillar\s*1\b/i.test(t)) { muc = 'p1'; p1Head = t; }
      else if (/^(pillar\s*)?2A\b/i.test(t)) muc = 'a2';
      else if (/^(pillar\s*)?2B\b/i.test(t)) muc = 'b2';
      else if (/^pillar\s*2\b/i.test(t)) muc = 'p2';
      else if (/^pillar\s*3\b/i.test(t)) { muc = 'p3'; bai = null; }
      else if ((m = knTieuDeBai_(t))) {
        muc = 'bai';
        let ten = m.ten, lv = '';
        const ielts = m.ielts || /ielts/i.test(ten);
        const lvm = ten.match(/\(([^)]+)\)\s*$/); if (lvm) { lv = lvm[1].trim(); ten = ten.slice(0, lvm.index).trim(); }
        if (ten.indexOf(':') > -1) ten = ten.slice(ten.indexOf(':') + 1).trim();
        bai = { k: m.k, ten: ten, lv: lv || (ielts ? 'IELTS' : ''), ielts: ielts, gioiThieu: '', doan: [], nhom: [], ds: [] };
        nhom = null;
        de.p3.bai.push(bai);
      } else if (/^hướng dẫn/i.test(t)) muc = 'hd';
      else if (e.k === 'h2' && (e.lv || 2) === 2 && muc !== 'p3' && muc !== 'bai' && !de.pl.ds.length) { // phần khác (vd "Phần 1 – Linear hay Non-linear")
        const tach = t.split(/\s+[–\-—:]\s+/);
        plCho = { nhan: tach[0], ten: tach.slice(1).join(' – ') || '', hd: [] }; muc = 'pl';
      }
      else muc = muc === 'bai' ? 'bai' : '';
      return;
    }

    /* ---------- phần đáp án ---------- */
    if (dapAn) {
      if (e.k === 'tbl') {
        const B = knBang_(e);
        if (muc === 'd1') {
          const cN = 0, cK = B.cot(/từ khóa/), cA = B.cot(/anchor/);
          B.dong.forEach(function (r) { const n = parseInt(r[cN], 10); if (n) dsDA.p1[n] = { kw: cK > -1 ? r[cK] : '', an: cA > -1 ? r[cA] : '' }; });
        } else if (muc === 'd2a') {
          const cD = B.cot(/^đáp án/), cC = B.cot(/^cách/), cW = B.cot(/vì sao đúng/), cS = B.cot(/khác sai|vì sao.*sai/);
          B.dong.forEach(function (r) { const n = parseInt(r[0], 10); if (n) dsDA.a2[n] = { da: (r[cD] || '').trim().charAt(0).toUpperCase(), c: knSoCach_(r[cC]), tenCach: r[cC] || '', why: cW > -1 ? r[cW] : '', sai: cS > -1 ? r[cS] : '' }; });
        } else if (muc === 'd2b') {
          const cG = B.cot(/cách paraphrase|gợi ý|có thể/);
          B.dong.forEach(function (r) { const n = parseInt(r[0], 10); if (n) dsDA.b2[n] = knGoiY_(r[cG > -1 ? cG : r.length - 1]); });
        } else if (muc === 'dpl') {
          const cD = B.cot(/^đáp án/), cW = B.cot(/dấu hiệu|vì sao|giải thích|lý do/);
          B.dong.forEach(function (r) { const n = parseInt(r[0], 10); if (n && cD > -1 && r[cD]) dsPL[n] = { da: r[cD].trim(), why: cW > -1 ? r[cW] : '' }; });
        } else if (muc === 'd3' && baiDA) {
          const cA = B.cot(/anchor/), cV = B.cot(/số câu|vị trí|đoạn/), cP = B.cot(/paraphrase/), cD = B.cot(/^đáp án/);
          const d = dsDA.p3[baiDA] = dsDA.p3[baiDA] || {};
          B.dong.forEach(function (r) { const n = parseInt(r[0], 10); if (n) d[n] = { an: cA > -1 ? r[cA] : '', vt: knViTri_(cV > -1 ? r[cV] : ''), cap: cP > -1 ? r[cP].replace(/^[–\-—]$/, '') : '', da: cD > -1 ? r[cD] : '' }; });
        }
      } else if (e.k === 'p' && t) {
        if (muc === 'd1' && /^lưu ý/i.test(t)) de.p1.note = t;
        if (muc === 'dpl') {
          const m = t.match(/^đáp án\s*:\s*(.*)$/i);
          if (m) m[1].split(/\s*[·,;]\s*/).forEach(function (x) { const y = x.match(/^(\d+)\s*[.):]?\s*(.+)$/); if (y && !dsPL[+y[1]]) dsPL[+y[1]] = { da: y[2].trim(), why: '' }; });
          else if (/^lưu ý/i.test(t)) de.pl.note = t;
        }
        if (muc === 'd2a') { const m = t.match(/^đáp án\s*:\s*(.*)$/i); if (m) (m[1].match(/(\d+)\s*([A-D])/g) || []).forEach(function (x) { const y = x.match(/(\d+)\s*([A-D])/); dsDA.a2[+y[1]] = dsDA.a2[+y[1]] || { da: y[2], c: [], why: '', sai: '' }; }); }
      }
      return;
    }

    /* ---------- phần học viên ---------- */
    if (e.k === 'img') return;
    if (muc === 'hd') { if (e.k === 'p' && t && !/^nộp bài/i.test(t)) de.gioiThieu.push(t); return; }
    if (muc === 'pl' && plCho) {
      if (e.k !== 'p' || !t) return;
      const c = knChonNhanh_(t);
      if (c) {
        if (!de.pl.ds.length) { de.pl.nhan = plCho.nhan; de.pl.ten = plCho.ten; de.pl.hd = plCho.hd; }
        de.pl.ds.push({ n: ++demPL, de: c.de, pa: c.pa });
      } else if (/^mẹo\s*:/i.test(t)) { if (de.pl.ds.length) de.pl.meo = t.replace(/^mẹo\s*:\s*/i, ''); }
      else if (!de.pl.ds.length) plCho.hd.push(t);
      return;
    }
    if (muc === 'p1') {
      if (e.k !== 'p' || !t) return;
      const q = knMeta_(t);
      if (e.dso || q.meta) de.p1.ds.push({ n: ++demP1, meta: q.meta, de: q.de });
      else de.p1.hd.push(t);
      return;
    }
    if (muc === 'a2') {
      if (e.k !== 'p' || !t) return;
      const x = knTracNghiem_(e.r || [{ t: t }]);
      if (x.pa) de.a2.ds.push({ n: ++demA2, de: x.de.replace(/^\d+[.)]\s*/, ''), pa: x.pa });
      else de.a2.hd.push(t);
      return;
    }
    if (muc === 'b2') {
      if (e.k === 'tbl') {
        const B = knBang_(e), cT = B.cot(/từ|cụm/);
        B.dong.forEach(function (r) { const n = parseInt(r[0], 10); if (n && r[cT > -1 ? cT : 1]) de.b2.ds.push({ n: n, tu: r[cT > -1 ? cT : 1] }); });
      } else if (e.k === 'p' && t) {
        if (/^ví dụ/i.test(t)) de.b2.viDu = t.replace(/^ví dụ\s*:\s*/i, '');
        else if (/^mẹo/i.test(t)) de.b2.meo = t.replace(/^mẹo\s*:\s*/i, '');
        else de.b2.hd.push(t);
      }
      return;
    }
    if (muc === 'bai' && bai) {
      if (e.k === 'p') {
        if (!t || /^thời gian\s*:/i.test(t) || /^tự đánh giá/i.test(t)) return;
        const dv = knDoanVan_(t);
        if (dv) { bai.doan.push([dv.nhan, dv.cau]); return; }
        const g = t.match(/^questions?\s*(\d+)\s*[–\-—]\s*(\d+)\s*[–\-—:·]?\s*(.*)$/i);
        if (g) { nhom = { tu: +g[1], den: +g[2], hd: t.replace(/\s+[–\-—]\s+/, ' · '), tom: '', dem: +g[1] - 1 }; bai.nhom.push(nhom); return; }
        if (nhom && /^A[.)]\s+\S/.test(t) && /·\s*B[.)]\s/.test(t) && !/\?/.test(t)) { nhom.hd += ' · ' + t; return; } // danh sách lựa chọn để ghép (A. … · B. …)
        if (nhom && /\(\d+\)\s*[…\.]{2,}/.test(t)) {
          nhom.tom = t;
          const v = knTachTomTat_(t);
          Object.keys(v).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) { bai.ds.push({ n: n, meta: '', de: v[n] }); nhom.dem = Math.max(nhom.dem, n); });
          return;
        }
        if (nhom && nhom.dem < nhom.den) { // câu hỏi: danh sách đánh số hoặc đoạn thường nằm ngay sau dòng "Questions …"
          if (!e.dso && /^(mẹo|lưu ý|gợi ý|ghi chú)\s*:/i.test(t)) return;
          const x = knTracNghiem_(e.r || [{ t: t }]);
          const q = knMeta_(x.de.replace(/[\[\]]/g, ''));
          bai.ds.push({ n: ++nhom.dem, meta: q.meta || (/true|false|not given/i.test(nhom.hd) ? 'T/F/NG' : /\byes\b/i.test(nhom.hd) ? 'Y/N/NG' : /which paragraph/i.test(nhom.hd) ? 'Đoạn nào?' : /\bmatch\b/i.test(nhom.hd) ? 'Ghép' : ''), de: q.de, pa: x.pa });
          return;
        }
        if (!bai.doan.length && !nhom) bai.gioiThieu = (bai.gioiThieu ? bai.gioiThieu + ' ' : '') + t;
        return;
      }
      if (e.k === 'tbl' && !bai.nhom.length) {
        const B = knBang_(e), cQ = B.cot(/câu hỏi/);
        if (cQ < 0) return;
        B.dong.forEach(function (r) { const n = parseInt(r[0], 10); if (n && r[cQ]) { const q = knMeta_(r[cQ]); bai.ds.push({ n: n, meta: q.meta, de: q.de }); } });
      }
      return;
    }
    if (muc === 'p3' && e.k === 'p' && t && !e.dso) de.p3.hd.push(t);
  });

  /* ---------- ghép đáp án ---------- */
  const tachAn = function (s) {
    s = knSach_(s);
    const note = (s.match(/\(([^)]*)\)/g) || []).map(function (x) { return x.slice(1, -1).replace(/^không có anchor( rõ)?\s*[–\-—,]?\s*/i, '').trim(); }).filter(Boolean).join(' · ');
    let con = s.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^[–\-—]/.test(con)) { const them = con.replace(/^[–\-—]\s*/, ''); con = ''; return { an: '', note: note + (them ? ' – ' + them : '') }; }
    return { an: con, note: note };
  };
  // "Pillar 1" mà toàn câu dạng "(L / N / R) …" và không có đáp án từ khóa → thật ra là phần chọn nhanh
  if (de.p1.ds.length && !Object.keys(dsDA.p1).length && !de.pl.ds.length && Object.keys(dsPL).length) {
    const cs = de.p1.ds.map(function (q) { return q.meta ? knChonNhanh_('(' + q.meta + ') ' + q.de) : null; });
    if (cs.every(Boolean)) {
      const tach = p1Head.split(/\s+[–\-—:]\s+/);
      de.pl.nhan = tach[0]; de.pl.ten = tach.slice(1).join(' – ');
      de.pl.hd = de.p1.hd.filter(function (x) { return !/^mẹo\s*:/i.test(x); });
      const meo = de.p1.hd.filter(function (x) { return /^mẹo\s*:/i.test(x); })[0]; if (meo) de.pl.meo = meo.replace(/^mẹo\s*:\s*/i, '');
      de.pl.ds = cs.map(function (c, i) { return { n: i + 1, de: c.de, pa: c.pa }; });
      de.p1 = { hd: [], ds: [], note: '' };
    }
  }
  de.p1.ds.forEach(function (q) {
    const d = dsDA.p1[q.n];
    if (!d) { de.loi.push('Pillar 1 câu ' + q.n + ': chưa có đáp án (từ khóa / Anchor).'); return; }
    q.kw = d.kw; const a = tachAn(d.an); q.an = a.an; q.anNote = a.note;
  });
  de.a2.ds.forEach(function (q) {
    const d = dsDA.a2[q.n];
    if (!d || !d.da) { de.loi.push('Pillar 2A câu ' + q.n + ': chưa có đáp án.'); return; }
    q.da = d.da; q.c = d.c; q.why = d.why; q.sai = d.sai;
    if (!d.c.length) de.loi.push('Pillar 2A câu ' + q.n + ': chưa ghi số cách paraphrase.');
  });
  de.b2.ds.forEach(function (x) { x.g = dsDA.b2[x.n] || []; });
  de.pl.ds.forEach(function (q) {
    const d = dsPL[q.n];
    if (!d) { de.loi.push(de.pl.nhan + ' câu ' + q.n + ': chưa có đáp án.'); return; }
    const da = q.pa.find(function (x) { return x.toLowerCase() === d.da.split(/\s/)[0].toLowerCase(); });
    if (!da) { de.loi.push(de.pl.nhan + ' câu ' + q.n + ': đáp án "' + d.da + '" không nằm trong các lựa chọn ' + q.pa.join(' / ') + '.'); return; }
    q.da = da; q.why = d.why;
  });
  de.p3.bai.forEach(function (b) {
    const d = dsDA.p3[b.k] || {};
    const coCau = {};
    b.doan.forEach(function (dv) { dv[1].forEach(function (c) { coCau[c[0]] = 1; }); });
    if (!b.doan.length) de.loi.push('Bài đọc ' + b.k + ': không thấy bài đọc (đoạn phải bắt đầu bằng "A. [1] …").');
    if (!b.ds.length) de.loi.push('Bài đọc ' + b.k + ': không thấy câu hỏi.');
    b.ds.forEach(function (q) {
      const x = d[q.n];
      if (!x || !x.vt.length) { de.loi.push('Bài đọc ' + b.k + ' câu ' + q.n + ': chưa có vị trí [số câu] trong đáp án.'); q.vt = []; return; }
      const a = tachAn(x.an);
      q.an = a.an; q.anNote = a.note; q.vt = x.vt; q.cap = x.cap; q.da = x.da;
      const ngoai = x.vt.filter(function (n) { return !coCau[n]; });
      if (ngoai.length) de.loi.push('Bài đọc ' + b.k + ' câu ' + q.n + ': vị trí [' + ngoai.join(', ') + '] không có trong bài đọc.');
    });
    b.nhom.forEach(function (g) { delete g.dem; });
  });
  if (!de.p1.ds.length && !de.a2.ds.length && !de.pl.ds.length && !de.p3.bai.length) de.loi.push('Không thấy phần nào làm được (Pillar 1, Pillar 2A, Pillar 3 hoặc phần chọn nhanh).');
  if (!de.pl.ds.length) delete de.pl;
  de.soCau = (de.pl ? de.pl.ds.length : 0) + de.p1.ds.length + de.a2.ds.length + de.p3.bai.reduce(function (s, b) { return s + b.ds.length; }, 0);
  return de;
}

