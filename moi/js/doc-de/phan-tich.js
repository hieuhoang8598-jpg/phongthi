// TỰ SINH bởi moi/tao-doc-de.py từ apps-script/05, 11, 12, 13, 19 — đừng sửa tay, sửa ở Apps Script rồi chạy lại.
/* eslint-disable */

function norm_(s) { return String(s == null ? '' : s).trim(); }

const NL = {
  DANG: {
    TFNG: 'True / False / Not Given', YNNG: 'Yes / No / Not Given', HEAD: 'Matching headings',
    INFO: 'Matching information', FEAT: 'Matching features', END: 'Matching sentence endings',
    MC: 'Multiple choice', MCN: 'Multiple choice (nhiều đáp án)', SUM: 'Summary completion',
    NOTE: 'Note completion', TAB: 'Table completion', FLOW: 'Flow-chart completion',
    SENT: 'Sentence completion', FORM: 'Form completion', DIAG: 'Diagram labelling',
    MAP: 'Map / Plan labelling', SHORT: 'Short-answer questions', KHAC: 'Khác',
  },
  HINT: /^(Cách dùng|Tên bài, hiện|Tên phần nghe|Dán nguyên|Dán transcript|Dán đáp án|Kỹ năng bổ trợ của|Không bắt buộc|Ghi tên kỹ năng)/i,
};

function nlText_(runs) { return (runs || []).map(function (x) { return x.t; }).join(''); }

function nlRuns_(t) { return [{ t: t }]; }

function nlNoi_(a, b) {
  const ta = nlText_(a), tb = nlText_(b);
  const can = ta && tb && !/\s$/.test(ta) && !/^\s/.test(tb) && !/[-‐–]$/.test(ta);
  return a.concat(can ? [{ t: ' ' }] : []).concat(b);
}

function nlTrim_(runs) {
  runs = runs.map(function (x) { return Object.assign({}, x); });
  while (runs.length && !runs[0].t.replace(/^\s+/, '')) runs.shift();
  while (runs.length && !runs[runs.length - 1].t.replace(/\s+$/, '')) runs.pop();
  if (runs.length) { runs[0].t = runs[0].t.replace(/^\s+/, ''); runs[runs.length - 1].t = runs[runs.length - 1].t.replace(/\s+$/, ''); }
  return runs;
}

function nlNoiDong_(blocks) {
  const out = [];
  let buf = [];
  const xa = function () {
    if (!buf.length) return;
    const dai = buf.map(function (p) { return nlText_(p.r).trim().length; }).filter(function (n) { return n > 25; }).sort(function (a, b) { return a - b; });
    const trungVi = dai.length ? dai[Math.floor(dai.length / 2)] : 0;
    let cur = null;
    buf.forEach(function (p, i) {
      const t = nlText_(p.r).trim();
      if (!cur) { cur = { k: 'p', r: nlTrim_(p.r) }; return; }
      const truoc = nlText_(cur.r).trim();
      const dongTruoc = nlText_(buf[i - 1].r).trim();
      // ngắt đoạn khi: dòng trước kết thúc câu và ngắn hơn hẳn dòng thường, hoặc dòng này bắt đầu bằng chữ cái đoạn (A, B…) / tên người nói
      const hetCau = /[.!?:"”’)\]]$/.test(dongTruoc);
      const ngan = trungVi && dongTruoc.length < trungVi * 0.8;
      const moiDoan = /^[A-H]\s+[A-Z‘'"“]/.test(t) && /[.!?"”’]$/.test(dongTruoc) || /^[A-Z][A-Z .']{1,30}:/.test(t) || p.dam;
      const quaNgan = !trungVi; // khối toàn dòng ngắn → không nối
      if (quaNgan || moiDoan || (hetCau && ngan) || cur.dam) { out.push(cur); cur = { k: 'p', r: nlTrim_(p.r), dam: p.dam }; }
      else cur.r = nlNoi_(cur.r, nlTrim_(p.r));
    });
    if (cur) out.push(cur);
    buf = [];
  };
  blocks.forEach(function (b) {
    if (b.k === 'p' && nlText_(b.r).trim()) {
      const t = nlText_(b.r).trim();
      const toanDam = b.r.length && b.r.every(function (x) { return !x.t.trim() || x.b; });
      buf.push({ k: 'p', r: b.r, dam: toanDam && t.length < 90 });
    } else { xa(); if (b.k !== 'p') out.push(b); }
  });
  xa();
  // chữ cái đầu đoạn A, B, C… (chỉ khi xuất hiện đúng thứ tự)
  const ps = out.filter(function (b) { return b.k === 'p'; });
  let ky = 'A', dem = 0;
  const danh = [];
  ps.forEach(function (p) { const m = nlText_(p.r).match(/^([A-H])\s+\S/); if (m && m[1] === ky) { danh.push(p); ky = String.fromCharCode(ky.charCodeAt(0) + 1); dem++; } });
  if (dem >= 3) danh.forEach(function (p) {
    const L = nlText_(p.r)[0];
    const r = nlTrim_(p.r); r[0].t = r[0].t.replace(/^[A-H]\s+/, '');
    p.r = r; p.chu = L;
  });
  return out.map(function (b) { if (b.k === 'p') delete b.dam; return b; });
}

function nlNoiCauHoi_(blocks) {
  const out = [];
  blocks.forEach(function (b) {
    if (b.k !== 'p') { out.push(b); return; }
    const t = nlText_(b.r).trim();
    if (!t) { out.push({ k: 'trong' }); return; }
    const truoc = out.length ? out[out.length - 1] : null;
    if (truoc && truoc.k === 'p') {
      const tt = nlText_(truoc.r).trim();
      const batDauMoi = /^(Questions?\s+\d|\(?\d{1,2}[.)]?\s|[A-J][.)]?\s|(i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii)[.)]?\s|[•●▪◦\-–]\s|Example|NB\b|TRUE\b|FALSE\b|NOT GIVEN\b|YES\b|NO\b)/.test(t);
      const oTrong = /^\(?\d{1,2}\)?\s*(?:[.…_]\s*){3,}/.test(t) && !/[.!?:;]$/.test(tt) && !/^Questions?\s/i.test(tt);
      const noi = oTrong || !batDauMoi && (
        /^[a-z(…._]/.test(t) || /^[.…_]{2,}/.test(t) ||
        /\(\d{1,2}\)$/.test(tt) || /\s\d{1,2}$/.test(tt) ||
        (/[A-Z]{2,}[\/A-Z ]*$/.test(tt) && /^[A-Z]{2,}/.test(t)) ||
        (!/[.!?:;)”"’]$/.test(tt) && /^[a-z]/.test(t)));
      if (noi) { truoc.r = nlNoi_(truoc.r, nlTrim_(b.r)); return; }
    }
    out.push({ k: 'p', r: nlTrim_(b.r) });
  });
  return out.filter(function (b) { return b.k !== 'trong'; });
}

function nlDapAn_(blocks) {
  const dong = [];
  let dem = 0;
  blocks.forEach(function (b) {
    if (b.k === 'p') {
      const t0 = nlText_(b.r).trim();
      const m0 = t0.match(/^(?:Câu\s*(?:số)?\s*)?(\d{1,2})\b/i);
      if (m0) dem = +m0[1];
      else if (b.dso === 1 && t0) { dem++; dong.push(dem + ' ' + t0); return; } // danh sách tự đánh số 1. 2. 3.
    }
    if (b.k === 'p') nlText_(b.r).replace(/\s+(?=Câu\s*số\s*\d)/gi, '\n').split(/\n/).forEach(function (s) { dong.push(s.trim()); });
    if (b.k === 'tbl') b.rows.forEach(function (row) {
      if (row.length === 1) { (row[0] || []).forEach(function (x) { dong.push(nlText_(x.r || []).trim()); }); return; } // 1 cột: mỗi đoạn 1 dòng
      const o = row.map(function (c) { return c.map(function (x) { return nlText_(x.r || []); }).join(' ').trim(); }).filter(Boolean);
      const capSo = o.length % 2 === 0 && o.every(function (x, i) { return i % 2 || /^\d{1,2}(\s*[-–&]\s*\d{1,2})?[.):]?$/.test(x); });
      if (capSo) for (let i = 0; i < o.length; i += 2) dong.push(o[i].replace(/[.):]$/, '') + ' ' + o[i + 1]);
      else o.forEach(function (x) { dong.push(x); });
    });
  });
  const kq = {};
  let cho = null;
  const ghi = function (so, gt) {
    gt = String(gt || '').replace(/[\s.…→⇥⟶|>»]+$/, '').trim(); // bỏ ký hiệu thừa ở cuối (VD nút mũi tên khi chụp màn hình)
    if (!gt) { cho = so; return; }
    const phan = gt.split('//').map(function (x) { return x.trim(); });
    const nums = so.split(/\s*(?:&|and|[-–,])\s*/).map(Number).filter(Boolean);
    let a = nums[0], b = nums[nums.length - 1];
    const ds = nums.length > 1 && b > a ? (function () { const o = []; for (let k = a; k <= b; k++) o.push(k); return o; })() : nums;
    const da = phan[0].replace(/\b(in either order|in any order|both answers? required)\b/ig, '').replace(/[()]/g, function (m) { return m; }).trim();
    const muc = { tho: da, gt: phan[1] || '', bc: phan[2] || '' };
    if (ds.length > 1) { muc.nhom = ds; ds.forEach(function (n) { kq[n] = muc; }); }
    else kq[ds[0]] = muc;
    cho = null;
  };
  dong.forEach(function (s) {
    if (!s || /^\.{2,}$|^…+$/.test(s) || /^(SECTION|PASSAGE|PART|READING|LISTENING)\b/i.test(s)) return;
    let m = s.match(/^Câu\s*(?:số)?\s*(\d{1,2}(?:\s*(?:[-–&,]|and)\s*\d{1,2})?)\s*[:.)]?\s*(.*)$/i);
    if (m) { ghi(m[1], m[2]); return; }
    m = s.match(/^(\d{1,2}(?:\s*(?:[-–&]|and)\s*\d{1,2})?)\s*[.):]?\s+(.+)$/) || s.match(/^(\d{1,2})\s*[.):]\s*$/);
    if (m) {
      // nhiều câu trên 1 dòng, cách nhau ≥ 2 dấu cách: "1 TRUE   2 FALSE   3 NOT GIVEN"
      const tach = s.split(/\s{2,}|\t+/).filter(Boolean);
      if (tach.length > 1 && tach.every(function (x) { return /^\d{1,2}(\s*[-–&]\s*\d{1,2})?\s*[.):]?\s+\S/.test(x); })) {
        tach.forEach(function (x) { const mm = x.match(/^(\d{1,2}(?:\s*[-–&]\s*\d{1,2})?)\s*[.):]?\s+(.+)$/); ghi(mm[1], mm[2]); });
      } else ghi(m[1], m[2] || '');
      return;
    }
    if (cho) ghi(cho, s);
  });
  return kq;
}

const NL_LAMA = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'];

function nlChuan_(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').replace(/^[\s"']+|[\s"'.,;!]+$/g, '').trim();
}

function nlKieu_(muc) {
  if (!muc) return { kieu: 'chu' };
  const t = muc.tho.trim(), u = t.toUpperCase();
  if (muc.nhom) {
    const chu = (u.match(/\b[A-J]\b/g) || []);
    return { kieu: 'nhieu', dung: chu };
  }
  if (/^(TRUE|FALSE|NOT GIVEN|T|F|NG)$/.test(u)) return { kieu: 'tf', dung: [{ T: 'TRUE', F: 'FALSE', NG: 'NOT GIVEN' }[u] || u] };
  if (/^(YES|NO|NOT GIVEN|Y|N|NG)$/.test(u) && !/^(N)$/.test(u)) return { kieu: 'yn', dung: [{ Y: 'YES', NG: 'NOT GIVEN' }[u] || u] };
  const lm = t.match(/^\(?([ivx]{1,4})\)?(?:[.\s]|$)/i);
  if (lm && NL_LAMA.indexOf(lm[1].toLowerCase()) > -1 && t.length <= 6) return { kieu: 'lama', dung: [lm[1].toLowerCase()] };
  const cm = t.match(/^\(?([A-J])\)?(?:[.)]?\s|$)/);
  if (cm && (t.length === 1 || /^[A-J][.)]?\s+\S/.test(t))) return { kieu: 'chon', dung: [cm[1]] };
  // chữ / số: nhiều cách viết cách nhau / hoặc ,
  const alts = t.split(/\s*[\/,]\s*|\s+OR\s+/i).map(function (x) { return x.trim(); }).filter(Boolean);
  return { kieu: 'chu', dung: alts };
}

function nlDangTuHD_(hd, kieu) {
  const s = hd.replace(/\s+/g, ' ');
  const ep = s.match(/\[\s*Dạng\s*:\s*([^\]]+)\]/i);
  if (ep) {
    const v = ep[1].trim();
    const k = Object.keys(NL.DANG).find(function (x) { return x.toLowerCase() === v.toLowerCase() || NL.DANG[x].toLowerCase() === v.toLowerCase(); });
    return k ? NL.DANG[k] : v;
  }
  const D = NL.DANG;
  if (/TRUE.*FALSE.*NOT GIVEN/i.test(s) || kieu === 'tf') return D.TFNG;
  if (/YES.*NO.*NOT GIVEN/i.test(s) || kieu === 'yn') return D.YNNG;
  if (/heading/i.test(s) || kieu === 'lama') return D.HEAD;
  if (/label/i.test(s) && /\b(map|plan)\b/i.test(s)) return D.MAP;
  if (/label/i.test(s) && /diagram/i.test(s)) return D.DIAG;
  if (/which (paragraph|section)/i.test(s) || /paragraphs?,?\s+[A-H]\s*[-–]\s*[A-H].*contains?/i.test(s)) return D.INFO;
  if (/(correct|following)? ?ending/i.test(s)) return D.END;
  if (/choose (two|three|four)/i.test(s) || kieu === 'nhieu') return D.MCN;
  if (/next to (the )?questions/i.test(s) && kieu === 'chon') return D.FEAT;
  if (/\bmatch\b|list of\b|from the box|next to questions|correct (person|researcher|scientist|letter, [A-J], [A-J])/i.test(s) && kieu === 'chon' && !/choose the correct (letter|answer)/i.test(s)) return D.FEAT;
  if (/choose the correct (letter|answer)/i.test(s)) return D.MC;
  if (/summary/i.test(s)) return D.SUM;
  if (/flow[- ]?chart/i.test(s)) return D.FLOW;
  if (/\btable\b/i.test(s)) return D.TAB;
  if (/\bnotes?\b/i.test(s)) return D.NOTE;
  if (/\bform\b/i.test(s)) return D.FORM;
  if (/sentence/i.test(s)) return D.SENT;
  if (/answer the questions/i.test(s)) return D.SHORT;
  if (kieu === 'chon') return D.MC;
  return kieu === 'chu' ? D.SHORT : D.KHAC;
}

function nlChenO_(runs, a, b, o) {
  const out = []; let pos = 0;
  runs.forEach(function (x) {
    if (x.o) { out.push(x); return; }
    const s = pos, e = pos + x.t.length; pos = e;
    if (e <= a || s >= b) { out.push(x); return; }
    if (a > s) out.push(Object.assign({}, x, { t: x.t.slice(0, a - s) }));
    if (a >= s && a < e) out.push({ o: o });
    if (b < e) out.push(Object.assign({}, x, { t: x.t.slice(b - s) }));
  });
  if (!out.some(function (x) { return x.o && x.o === o; })) out.push({ o: o });
  return out;
}

function nlTextPos_(runs) { return runs.map(function (x) { return x.o ? '' : x.t; }).join(''); }

function nlCauHoi_(blocks, dapAn, phanSo, kyEp) {
  // câu hỏi dạng danh sách tự đánh số: đánh số lại từ câu đầu của nhóm "Questions a–b"
  let tuNhom = 0, demNhom = 0;
  blocks = blocks.map(function (b) {
    if (b.k !== 'p') return b;
    const t = nlText_(b.r).trim();
    const q = t.match(/^Questions?\s+(\d{1,2})/i);
    if (q) { tuNhom = +q[1]; demNhom = 0; return b; }
    if (b.dso === 1 && tuNhom && t && !/^\(?\d{1,2}\b/.test(t)) { const n = tuNhom + demNhom++; return Object.assign({}, b, { r: [{ t: n + ' ' }].concat(b.r) }); }
    return b;
  });
  blocks = nlNoiCauHoi_(blocks);
  const nhom = [];
  let cur = null;
  blocks.forEach(function (b) {
    const t = b.k === 'p' ? nlText_(b.r).trim() : '';
    const m = t.match(/^Questions?\s*(\d{1,2})(?:\s*(?:[-–—]|to|and|&)\s*(\d{1,2}))?/i);
    if (m) {
      const tu = +m[1], den = +(m[2] || m[1]);
      // nhóm "Questions 21-30" chỉ có dòng tiêu đề, ngay sau là "Questions 21-26" → bỏ nhóm bao ngoài
      if (cur && cur.blocks.length <= 1 && tu >= cur.tu && den <= cur.den && cur.tu) nhom.pop();
      cur = { tu: tu, den: den, blocks: [] }; nhom.push(cur);
    }
    if (!cur) { cur = { tu: 0, den: 0, blocks: [] }; nhom.push(cur); }
    cur.blocks.push(b);
  });
  const ketQua = [];
  nhom.forEach(function (g, gi) {
    if (!g.tu) { // chưa có dòng Questions: đoán theo số câu xuất hiện
      const so = [];
      g.blocks.forEach(function (b) { if (b.k === 'p') (nlText_(b.r).match(/\b\d{1,2}\b/g) || []).forEach(function (x) { if (dapAn[+x]) so.push(+x); }); });
      if (!so.length) { if (ketQua.length) ketQua[ketQua.length - 1].blocks = ketQua[ketQua.length - 1].blocks.concat(g.blocks); else ketQua.push({ id: '', tu: 0, den: 0, blocks: g.blocks, o: [], hd: '', dang: '' }); return; }
      g.tu = Math.min.apply(null, so); g.den = Math.max.apply(null, so);
    }
    const trong = function (n) { return n >= g.tu && n <= g.den; };
    const o = {}; // n → slot
    const mkO = function (n) {
      if (!o[n]) {
        const k = nlKieu_(dapAn[n]);
        // đáp án 1 chữ "F" / "T": là chữ cái đoạn (Matching) trừ khi lời dặn có TRUE / FALSE
        if (k.kieu === 'tf' && /^[TF]$/i.test(dapAn[n].tho.trim()) && !/TRUE|FALSE/i.test(hd)) k.kieu = 'chon';
        o[n] = { n: n, kieu: k.kieu, nhom: dapAn[n] && dapAn[n].nhom || null };
      }
      return o[n];
    };
    // lời dặn (trước câu đầu tiên)
    let hd = '';
    for (let i = 0; i < g.blocks.length; i++) {
      const b = g.blocks[i]; if (b.k !== 'p') continue;
      const t = nlText_(b.r).trim();
      if (/^\(?(\d{1,2})[.)]?\s/.test(t) && trong(+t.match(/\d+/)[0])) break;
      hd += ' ' + t;
    }
    const lettersHD = (function () {
      const r = hd.match(/\b([A-J])\s*[-–—]\s*([A-J])\b/) || hd.match(/letters?,?\s+([A-J])(?:,\s*[A-J])*\s*(?:or|and)\s*([A-J])/i);
      if (!r) return null;
      const out = []; for (let c = r[1].charCodeAt(0); c <= r[2].charCodeAt(0); c++) out.push(String.fromCharCode(c));
      return out;
    })();
    const out = [];
    let item = null, lama = [], chuNhom = [], dsTheoItem = {};
    const chenTrong = function (r0) {
      let r = r0.map(function (x) { return Object.assign({}, x); });
      const t = nlText_(r).trim();
      const re = /\(?\b(\d{1,2})\b\)?\s*(?:[.…_]\s*){3,}/g;
      let mm;
      const thay = [];
      while ((mm = re.exec(t)) !== null) { const n = +mm[1]; if (trong(n)) thay.push([mm.index, mm.index + mm[0].replace(/\s+$/, '').length, n]); }
      if (!thay.length) return null;
      const lech = nlText_(r).indexOf(t);
      thay.reverse().forEach(function (x) { r = nlChenO_(r, x[0] + lech, x[1] + lech, mkO(x[2])); mkO(x[2]).viTri = 'trong'; });
      return r;
    };
    g.blocks.forEach(function (b) {
      if (b.k === 'tbl') { // bảng (Table / Form completion): tìm chỗ trống trong từng ô
        // trong ô: "The 6" xuống dòng "…….. tour" → nối lại để nhận chỗ trống
        const noiO = function (cell) {
          const ra = [];
          cell.forEach(function (q) {
            const t = nlText_(q.r || []).trim(), tr = ra[ra.length - 1];
            if (tr && !q.img && !tr.img && (/^[.…_]{3,}/.test(t) || /\b\d{1,2}\s*$/.test(nlText_(tr.r).trim()) && /^[.…_\s]{3,}/.test(t))) tr.r = nlNoi_(tr.r, nlTrim_(q.r));
            else ra.push({ r: q.r || [], img: q.img });
          });
          return ra;
        };
        out.push({ k: 'tbl', rows: b.rows.map(function (row) { return row.map(function (cell) { return noiO(cell).map(function (q) { return q.img ? { r: [], img: q.img } : { r: chenTrong(q.r) || q.r }; }); }); }) });
        item = null; return;
      }
      if (b.k !== 'p') { out.push(b); return; }
      let r = b.r.map(function (x) { return Object.assign({}, x); });
      const t = nlText_(r).trim();
      // 1) chỗ trống có số: "14 ……", "(9) ……", "14 ___"
      const coO = chenTrong(r);
      if (coO) { out.push({ k: 'p', r: coO }); item = null; return; }
      // 2) dòng câu hỏi bắt đầu bằng số: "6. The writer…", "25-26 Which TWO…"
      let im = t.match(/^\(?(\d{1,2})(?:\s*[-–&]\s*(\d{1,2}))?\)?[.)]?\s+(.+)$/) || t.match(/^(\d{1,2})()[.)]?([A-Za-z‘'"“(].*)$/);
      if (im && trong(+im[1])) {
        const n = +im[1], n2 = im[2] ? +im[2] : n;
        const so = []; for (let k = n; k <= n2; k++) so.push(k);
        const lech = nlText_(r).indexOf(im[3]);
        let rr = r; // bỏ số câu ở đầu
        let pos = 0; rr = [];
        r.forEach(function (x) { const s = pos, e = pos + x.t.length; pos = e; if (e <= lech) return; rr.push(Object.assign({}, x, { t: s < lech ? x.t.slice(lech - s) : x.t })); });
        so.forEach(mkO);
        item = { k: 'cau', so: so, r: rr, ds: [] };
        dsTheoItem[n] = item;
        out.push(item);
        return;
      }
      // 3) phương án A, B, C…
      const kyMoi = item ? (item.ds.length ? String.fromCharCode(item.ds[item.ds.length - 1].chu.charCodeAt(0) + 1) : 'A') : (chuNhom.length ? String.fromCharCode(chuNhom[chuNhom.length - 1].charCodeAt(0) + 1) : 'A');
      let om = t.match(/^\(?([A-J])\)?[.)]?\s+(.+)$/);
      if (!om && t.length > 1 && t[0] === kyMoi && /^[A-J](?:[a-z0-9£$€(‘'"“]|[A-Z][a-z])/.test(t)) om = [t, t[0], t.slice(1)]; // "Aextremely", "A220.", "AThey" (dán dính chữ cái)
      if (om && !(/^A\s+[a-z]+\s/.test(t) && !item && !chuNhom.length && om[1] === 'A' && /^A (study|number|few|new|recent|large|small|good|lot)\b/i.test(t))) {
        const muc = { chu: om[1], r: (function () { const lech = nlText_(r).indexOf(om[2]); let pos = 0; const rr = []; r.forEach(function (x) { const s = pos, e = pos + x.t.length; pos = e; if (e <= lech) return; rr.push(Object.assign({}, x, { t: s < lech ? x.t.slice(lech - s) : x.t })); }); return rr; })() };
        if (item) item.ds.push(muc); else { chuNhom.push(muc.chu); out.push({ k: 'pa', chu: muc.chu, r: muc.r }); }
        return;
      }
      // 4) danh sách số La Mã (List of Headings)
      const lm = t.match(/^\(?(i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii)\)?[.)]?\s+(.+)$/);
      if (lm) { lama.push(lm[1]); item = null; out.push({ k: 'pa', chu: lm[1], r: [{ t: lm[2] }] }); return; }
      item = null;
      out.push({ k: 'p', r: r });
    });
    // phương án chỉ gắn vào câu cuối nhưng các câu trước không có → là danh sách chung (Matching features)
    let cacItem = out.filter(function (x) { return x.k === 'cau'; });
    if (cacItem.length >= 2) {
      const coDs = cacItem.filter(function (x) { return x.ds.length; });
      if (coDs.length === 1 && coDs[0] === cacItem[cacItem.length - 1]) {
        const cuoi = coDs[0]; const ds = cuoi.ds; cuoi.ds = [];
        const vt = out.indexOf(cuoi);
        ds.forEach(function (m, k) { out.splice(vt + 1 + k, 0, { k: 'pa', chu: m.chu, r: m.r }); chuNhom.push(m.chu); });
      }
    }
    // số câu không tìm thấy chỗ nào → thêm ô ở cuối nhóm
    for (let n = g.tu; n <= g.den; n++) {
      if (!dapAn[n]) continue;
      const da = cacItem.some(function (x) { return x.so.indexOf(n) > -1; }) || (o[n] && o[n].viTri === 'trong');
      const laNhieuChung = dapAn[n].nhom && chuNhom.length;
      if (!da && laNhieuChung) mkO(n);
      else if (!da) { mkO(n); out.push({ k: 'cau', so: [n], r: [], ds: [], thieu: true }); }
    }
    // gán lựa chọn cho từng ô
    cacItem = out.filter(function (x) { return x.k === 'cau'; });
    Object.keys(o).forEach(function (k) {
      const s = o[k], it = cacItem.find(function (x) { return x.so.indexOf(s.n) > -1; });
      if (s.kieu === 'chon' || s.kieu === 'nhieu') {
        s.chon = it && it.ds.length ? it.ds.map(function (x) { return x.chu; }) : (chuNhom.length ? chuNhom.slice() : (lettersHD || ['A', 'B', 'C', 'D']));
        if (s.kieu === 'nhieu') s.so = (s.nhom || []).length || 2;
      }
      if (s.kieu === 'lama') s.chon = lama.length ? lama.slice() : NL_LAMA.slice(0, 8);
      if (s.kieu === 'chu' && dapAn[s.n]) {
        const m = hd.match(/(NO MORE THAN|ONE|TWO|THREE)\s+(WORDS?|WORD)/i);
        s.toiDa = /ONE WORD ONLY/i.test(hd) ? 1 : m ? ({ ONE: 1, TWO: 2, THREE: 3 }[(m[1] === 'NO MORE THAN' ? (hd.match(/NO MORE THAN\s+(ONE|TWO|THREE)/i) || [, 'THREE'])[1] : m[1]).toUpperCase()] || 0) : 0;
      }
    });
    const kieuChinh = (function () { const ks = Object.keys(o).map(function (k) { return o[k].kieu; }); return ks.sort(function (a, b) { return ks.filter(function (x) { return x === b; }).length - ks.filter(function (x) { return x === a; }).length; })[0]; })();
    const dangNhom = nlDangTuHD_(hd, kieuChinh);
    Object.keys(o).forEach(function (k) { if (dangNhom === NL.DANG.YNNG && o[k].kieu === 'tf') o[k].kieu = 'yn'; if (dangNhom === NL.DANG.TFNG && o[k].kieu === 'yn') o[k].kieu = 'tf'; });
    const kyM = hd.match(/\[\s*Kỹ năng\s*:\s*([^\]]+)\]/i);
    ketQua.push({
      id: 'P' + phanSo + 'G' + (ketQua.length + 1), tu: g.tu, den: g.den, hd: hd.trim(),
      dang: dangNhom, kyNang: kyM ? kyM[1].split(',').map(function (x) { return x.trim(); }) : (kyEp || null),
      blocks: out.map(function (b) {
        const doiO = function (r) { return r.map(function (x) { return x.o ? { o: x.o.n } : x; }); };
        if (b.k === 'tbl') b.rows.forEach(function (row) { row.forEach(function (cell) { cell.forEach(function (p) { p.r = doiO(p.r); }); }); });
        if (b.k === 'p') b.r = doiO(b.r); if (b.k === 'p' && /\[\s*(Dạng|Kỹ năng)\s*:/i.test(nlText_(b.r))) { b.r = b.r.map(function (x) { return x.o ? x : Object.assign({}, x, { t: (x.t || '').replace(/\[\s*(Dạng|Kỹ năng)\s*:[^\]]*\]/ig, '') }); }); } return b; })
        .filter(function (b) { return !(b.k === 'p' && !b.r.some(function (x) { return x.o || (x.t || '').trim(); })); }),
      o: Object.keys(o).map(function (k) { return o[k]; }),
    });
  });
  return ketQua;
}

function nlSach0_(s) { return String(s == null ? '' : s).replace(/[\u200B-\u200D\uFEFF\u2060\u00AD]/g, '').replace(/\u00A0/g, ' '); }

function nlLamSach_(els) {
  const r = function (rs) { return (rs || []).map(function (x) { return x.t != null ? Object.assign({}, x, { t: nlSach0_(x.t) }) : x; }); };
  return els.map(function (e) {
    e = Object.assign({}, e);
    if (e.t != null) e.t = nlSach0_(e.t);
    if (e.r) e.r = r(e.r);
    if (e.rows) e.rows = e.rows.map(function (row) { return row.map(function (c) { return Array.isArray(c) ? c.map(function (q) { return q && q.r ? Object.assign({}, q, { r: r(q.r) }) : q; }) : nlSach0_(c); }); });
    // "SECTION 1Questions 1-10" (dính tiêu đề phần) → "Questions 1-10"
    if (e.k === 'p' && e.r && /^\s*(SECTION|PART|PASSAGE)\s*\d+\s*(?=Questions?\s*\d)/i.test(nlText_(e.r))) {
      let bo = nlText_(e.r).match(/^\s*(SECTION|PART|PASSAGE)\s*\d+\s*/i)[0].length;
      e.r = e.r.map(function (x) { if (!bo || x.o != null) return x; const n = Math.min(bo, x.t.length); bo -= n; return Object.assign({}, x, { t: x.t.slice(n) }); }).filter(function (x) { return x.o != null || x.t; });
    }
    return e;
  });
}

function phanTichDeNL_(els) {
  els = nlLamSach_(els);
  const de = { info: {}, phan: [], loi: [] };
  let muc = '', phan = null, con = '';
  const dapAnBlocks = [];
  els.forEach(function (e) {
    if (e.k === 'hint') {
      if (NL.HINT.test(e.t.trim()) || !e.t.trim()) return;
      e = { k: 'p', r: e.r || nlRuns_(e.t) }; // thầy gõ đè vào ô nhắc
    }
    if (e.k === 'info') { e.rows.forEach(function (row) { const k = (row[0] || '').trim(), v = (row[1] || '').trim(); if (k && !/^THÔNG TIN$/i.test(k)) de.info[k] = v; }); return; }
    const t = (e.t || nlText_(e.r)).trim();
    const tieuDe1 = e.k === 'h1' || (e.k === 'p' && /^(PASSAGE|SECTION)\s+[1-4]$/i.test(t)) || (e.k === 'p' && /^(ĐÁP ÁN|THÔNG TIN)$/i.test(t) && (phan || (e.r && e.r.every(function (x) { return x.b || !x.t.trim(); }))));
    // trong mục ĐÁP ÁN: dòng "SECTION 1" / "PASSAGE 2" chỉ là tiêu đề nhỏ của đáp án, không mở phần mới
    if (tieuDe1 && muc === 'dapan' && /^(PASSAGE|SECTION|PART)\s+[1-4]/i.test(t)) { return; }
    if (tieuDe1) {
      const m = t.match(/^(PASSAGE|SECTION)\s+([1-4])/i);
      if (m) { phan = { so: +m[2], ten: (m[1].toUpperCase() === 'PASSAGE' ? 'Passage ' : 'Section ') + m[2], chuDe: '', kyNang: null, baiDoc: [], transcript: [], cauHoi: [] }; de.phan.push(phan); muc = 'phan'; con = ''; return; }
      if (/^ĐÁP ÁN/i.test(t)) { muc = 'dapan'; phan = null; return; }
      muc = /^THÔNG TIN/i.test(t) ? 'info' : muc; return;
    }
    // tiêu đề nhỏ gõ thành dòng chữ thường (quên đặt Heading 2): dòng chỉ có đúng chữ đó vẫn nhận
    const tieuDe2 = e.k === 'h2' || (e.k === 'p' && /^(Chủ đề|Kỹ năng bổ trợ|Bài đọc|Câu hỏi|Transcript)\s*:?$/i.test(t));
    if (tieuDe2 && phan) {
      if (/^Chủ đề/i.test(t)) con = 'chude';
      else if (/^Kỹ năng bổ trợ/i.test(t)) con = 'kynang';
      else if (/^Bài đọc/i.test(t)) con = 'baidoc';
      else if (/^Câu hỏi/i.test(t)) con = 'cauhoi';
      else if (/^Transcript/i.test(t)) con = 'transcript';
      return;
    }
    if (muc === 'dapan') { dapAnBlocks.push(e); return; }
    if (muc !== 'phan' || !phan) return;
    if (con === 'chude' || con === 'kynang') {
      if (e.k === 'p' && t) {
        if (/^Questions?\s+\d/i.test(t)) { con = 'cauhoi'; phan.cauHoi.push(e); return; } // dán nhầm câu hỏi lên trên
        if (con === 'chude' && !phan.chuDe) phan.chuDe = t;
        else if (con === 'kynang') phan.kyNang = (phan.kyNang || []).concat(t.split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean));
        else phan.cauHoi.push(e);
      }
      return;
    }
    if (con === 'baidoc') phan.baiDoc.push(e);
    else if (con === 'transcript') phan.transcript.push(e);
    else if (con === 'cauhoi') phan.cauHoi.push(e);
  });
  const I = de.info, lay = function (re) { const k = Object.keys(I).find(function (x) { return re.test(x); }); return k ? I[k] : ''; };
  de.ma = lay(/^Mã bộ đề/i).replace(/^Ví dụ.*$/i, '').trim();
  de.ten = lay(/^Tên bộ đề/i).replace(/^Ví dụ.*$/i, '').trim();
  de.sach = lay(/^Sách/i).replace(/^Ví dụ.*$/i, '').trim() || nlSach_(de.ten, de.ma);
  const kn = lay(/^Kỹ năng$/i);
  de.loai = /listen/i.test(kn) || de.phan.some(function (p) { return /^Section/.test(p.ten); }) ? 'Listening' : 'Reading';
  de.loaiBand = de.loai === 'Listening' ? 'L' : /general/i.test(kn) ? 'RG' : 'RA';
  // audio
  if (de.loai === 'Listening') {
    de.audio = [1, 2, 3, 4].map(function (n) { return lay(new RegExp('^Audio\\s*Section\\s*' + n, 'i')); }).map(function (x) { return /drive\.google|\/d\/|id=/.test(x) ? x : ''; });
    if (!de.audio[0]) { const a = lay(/^Audio(\s*\(.*\))?$/i); if (a) de.audio[0] = a; }
    de.moc = [0].concat([2, 3, 4].map(function (n) { return nlGiay_(lay(new RegExp('^Section\\s*' + n + '\\s*bắt đầu', 'i'))); }));
    const sl = lay(/^Số lần nghe/i); de.soLanNghe = Number(sl) || 0;
  }
  // đáp án
  const dapAn = nlDapAn_(dapAnBlocks);
  de.dapAn = dapAn;
  de.phan.forEach(function (p) {
    p.baiDoc = nlNoiDong_(p.baiDoc);
    p.transcript = nlNoiDong_(p.transcript);
    p.nhom = nlCauHoi_(p.cauHoi, dapAn, p.so, p.kyNang);
    delete p.cauHoi;
    const so = []; p.nhom.forEach(function (g) { g.o.forEach(function (o) { so.push(o.n); }); });
    const chuDoan = p.baiDoc.filter(function (b) { return b.chu; }).map(function (b) { return b.chu; });
    if (chuDoan.length) p.nhom.forEach(function (g) { if (g.dang === NL.DANG.INFO && !/\b[A-J]\s*[-–—]\s*[A-J]\b/.test(g.hd)) g.o.forEach(function (o) { if (o.kieu === 'chon') o.chon = chuDoan.slice(); }); });
    p.tu = so.length ? Math.min.apply(null, so) : 0; p.den = so.length ? Math.max.apply(null, so) : 0; p.soCau = so.length;
    if (!p.chuDe) { const tdd = p.baiDoc[0]; const tt = tdd && tdd.k === 'p' && !tdd.chu ? nlText_(tdd.r).trim() : ''; p.chuDe = de.loai === 'Reading' && tt && tt.length < 80 && !/[.?!:;,]$/.test(tt) ? tt : ''; }
    if (!p.chuDe && de.loai === 'Listening') { // Listening: dòng ngắn không phải hướng dẫn trong trang câu hỏi
      for (let gi = 0; gi < p.nhom.length && !p.chuDe; gi++) for (let bi = 0; bi < p.nhom[gi].blocks.length; bi++) {
        const b = p.nhom[gi].blocks[bi]; if (b.k !== 'p') continue;
        const t = nlText_(b.r).trim();
        if (t && t.length < 50 && !/^(Questions?|Complete|Choose|Write|Label|Answer|Match|Look|Do the|Example|NB|Which|In boxes|TRUE|FALSE|NOT|YES|NO\b)/i.test(t) && !/[.?:]$/.test(t) && !b.r.some(function (x) { return x.o; })) { p.chuDe = t; break; }
      }
    }
    if (!p.soCau) de.loi.push(p.ten + ': không tìm thấy câu hỏi nào có đáp án.');
  });
  // câu có đáp án nhưng không thuộc phần nào
  const coO = {}; de.phan.forEach(function (p) { p.nhom.forEach(function (g) { g.o.forEach(function (o) { coO[o.n] = 1; }); }); });
  const lac = Object.keys(dapAn).filter(function (n) { return !coO[n]; });
  if (lac.length) de.loi.push('Có đáp án nhưng không tìm thấy câu hỏi: ' + lac.join(', '));
  if (!Object.keys(dapAn).length) de.loi.push('Chưa đọc được đáp án nào ở mục ĐÁP ÁN.');
  if (de.loai === 'Listening' && !de.audio.some(Boolean)) de.loi.push('Chưa có link audio.');
  de.soCau = Object.keys(coO).length;
  return de;
}

function nlGiay_(s) {
  const m = String(s || '').match(/(\d{1,2})\s*[:.'phút ]+\s*(\d{1,2})/);
  return m ? (+m[1]) * 60 + (+m[2]) : (/^\d+$/.test(String(s).trim()) ? +s : null);
}

function nlSach_(ten, ma) {
  const m0 = String(ten || '').match(/^(.*\S)\s+(?:Test|Đề)\s*\d+\s*$/i);
  const t = m0 ? m0[1].replace(/[\s·|–—-]+$/, '').trim() : '';
  if (t) return t;
  const m = String(ma || '').match(/^C(?:am)?\s*(\d{1,2})\b/i);
  if (m) return 'Cambridge ' + (+m[1]);
  return '';
}

const NL_BAN_DOC = 11; // tăng số này khi sửa cách đọc đề → web tự đọc lại mọi file

function tomTatNL_(de) {
  return { ban: NL_BAN_DOC,
    loai: de.loai, ma: de.ma, ten: de.ten, sach: de.sach || '', soCau: de.soCau, loaiBand: de.loaiBand,
    phan: de.phan.map(function (p) {
      return { so: p.so, ten: p.ten, chuDe: p.chuDe, soCau: p.soCau, tu: p.tu, den: p.den,
        nhom: p.nhom.filter(function (g) { return g.o.length; }).map(function (g) { return { id: g.id, tu: g.tu, den: g.den, dang: g.dang, kyNang: g.kyNang || null, soCau: g.o.length }; }) };
    }),
  };
}

function ganKyNang_(tt, bang, khoa) {
  const ds = (bang[tt.loai] || []).filter(function (k) { return !k.khoa.length || !khoa || k.khoa.indexOf(khoa) > -1; });
  tt.thuTuKN = {}; tt.moTaKN = {};
  ds.forEach(function (k, i) { tt.thuTuKN[k.ten] = i; if (k.moTa) tt.moTaKN[k.ten] = k.moTa; });
  tt.phan.forEach(function (p) {
    p.nhom.forEach(function (g) {
      if (g.kyNang && g.kyNang.length) return;
      g.kyNang = ds.filter(function (k) { return (!k.dang.length || k.dang.indexOf(g.dang) > -1) && (!k.phan.length || k.phan.indexOf(p.so) > -1); }).map(function (k) { return k.ten; });
    });
  });
  return tt;
}

function kyNangMau_() {
  const D = NL.DANG;
  const dienTu = [D.FORM, D.NOTE, D.TAB, D.SENT, D.SUM, D.FLOW, D.SHORT].join(', ');
  return [
    // KyNang, TenKyNang, DangBai, Phan, Khoa, MoTa, ThuTu
    ['Listening', '01 Decoding & Dictation', dienTu, '', 'Thắp lửa', 'Nghe được từng từ, hết thấy “nghe bức vách”', 1],
    ['Listening', '02 Predicting & Selective Listening', [dienTu, D.MC, D.MCN].join(', '), '', 'Thắp lửa', 'Đoán trước nội dung, chọn lọc thông tin nghe', 2],
    ['Listening', '03 Following the speech', [D.MAP, D.DIAG, D.FLOW, D.NOTE, D.FEAT].join(', '), '', 'Thắp lửa', 'Di chuyển theo mạch bài nói, không “lạc lối” khi nghe', 3],
    ['Listening', '04 Information retention', [D.MCN, D.FEAT, D.MC].join(', '), '', 'Thắp lửa', 'Nhớ những gì được nghe', 4],
    ['Listening', '05 Summarizing', [D.SUM, D.NOTE, D.FLOW].join(', '), '', 'Thắp lửa', 'Tóm tắt lại thông tin chính được nghe', 5],
    ['Listening', '06 Inferring', [D.MC, D.MCN, D.FEAT].join(', '), '', 'Thắp lửa', 'Nhận diện thông tin ẩn trong bài', 6],
    ['Listening', '07 Gap filling', dienTu, '', 'Thắp lửa', 'Dạng điền từ: form, note, table', 7],
    ['Listening', '08 Multiple choice', [D.MC, D.MCN].join(', '), '', 'Thắp lửa', 'Dạng trắc nghiệm, né đáp án bẫy', 8],
    ['Listening', '09 Matching', [D.FEAT, D.MAP, D.DIAG].join(', '), '', 'Thắp lửa', 'Dạng nối thông tin', 9],
    ['Listening', '10 Common mistakes', dienTu, '', 'Thắp lửa', 'Các lỗi khiến các em dễ mất điểm oan (chính tả, số ít / số nhiều, quá số từ)', 10],
    ['Listening', 'Sorting options · sàng lọc thông tin sai', [D.MC, D.MCN, D.FEAT].join(', '), '', 'Bùng cháy', 'Buổi 03 · loại phương án sai', 11],
    ['Listening', 'Part 3: Discussion listening', '', '3', 'Bùng cháy', 'Buổi 07 · nghe thảo luận nhiều người', 12],
    ['Listening', 'Part 4: Lecture listening', '', '4', 'Bùng cháy', 'Buổi 11 · nghe bài giảng một người', 13],
    ['Reading', '11 Keywording', [D.TFNG, D.YNNG, D.SENT, D.SUM, D.NOTE, D.TAB, D.FLOW, D.SHORT, D.MC].join(', '), '', 'Thắp lửa', 'Nhận diện tín hiệu đọc, xác định nhanh và phân loại từ khóa', 11],
    ['Reading', '12 Locating information', [D.INFO, D.SUM, D.NOTE, D.TAB, D.FLOW, D.SENT, D.SHORT, D.DIAG].join(', '), '', 'Thắp lửa', 'Tìm vị trí thông tin, nhận diện paraphrase, câu hỏi Linear / Nonlinear', 12],
    ['Reading', '13 Meaning guessing / inference', [D.YNNG, D.MC, D.SUM].join(', '), '', 'Thắp lửa', 'Phán đoán nghĩa từ mới', 13],
    ['Reading', '14 Sentence simplifying', [D.TFNG, D.YNNG, D.END, D.SENT].join(', '), '', 'Thắp lửa', 'Tinh gọn câu văn, tách chính phụ trong câu / đoạn', 14],
    ['Reading', '15 Transition words', [D.HEAD, D.INFO, D.END].join(', '), '', 'Thắp lửa', 'Nhận diện liên kết giữa các câu qua từ chuyển nghĩa', 15],
    ['Reading', '16 Question - text matching', [D.TFNG, D.YNNG, D.MC, D.MCN, D.FEAT].join(', '), '', 'Thắp lửa', 'So sánh câu hỏi và nội dung đọc', 16],
    ['Reading', '17 Trap spotting', [D.TFNG, D.YNNG, D.MC, D.MCN].join(', '), '', 'Thắp lửa', 'Nhận diện bẫy hay gặp và chọn đáp án tốt hơn', 17],
    ['Reading', 'Linear questions', [D.TFNG, D.YNNG, D.MC, D.SENT, D.SHORT, D.NOTE, D.TAB, D.FLOW, D.DIAG].join(', '), '', 'Bùng cháy', 'Buổi 04 · câu hỏi theo thứ tự bài đọc', 18],
    ['Reading', 'Nonlinear questions (matching types)', [D.HEAD, D.INFO, D.FEAT, D.END, D.SUM, D.MCN].join(', '), '', 'Bùng cháy', 'Buổi 08, 12 · câu hỏi không theo thứ tự', 19],
  ];
}

function laFileKN_(els) {
  return els.some(function (e) { return (e.k === 'h1' || e.k === 'h2') && /^(pillar\s*[13]|ex\s*\d+)\b/i.test(String(e.t || '').trim()); });
}

const WS_CFG = {
  BAN_DOC: 1,
  PHUT_MAC_DINH: { 'Task 1': 20, 'Task 2': 40, 'Writing Full': 60, 'Part 1': 5, 'Part 2': 4, 'Part 3': 5, 'Speaking Full': 14 },
  SO_TU_MAC_DINH: { 'Task 1': 150, 'Task 2': 250 },
  GIAY_MOI_CAU: { 'Part 1': 40, 'Part 2': 120, 'Part 3': 60 }, // Part 1 tối đa 40 giây / câu (thầy chốt 05/12)
  GIAY_CHUAN_BI_PART2: 60,
};

const WS_RE_DE = /^Đề\s*(\d+)\s*[–—-]\s*(Writing|Speaking)\b\s*(Task\s*[12]|Part\s*[123]|Full)?\s*[:.–—-]?\s*(.*)$/i;

function laFileWS_(els) {
  return els.some(function (e) {
    return (e.k === 'h1' && /[–—-]\s*(Writing|Speaking)\s*$/i.test(e.t)) || (e.k === 'h2' && WS_RE_DE.test(e.t));
  });
}

function wsHoa_(s) { s = String(s || '').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }

function wsPhan_(s) { // "task 1" → "Task 1", "part  2" → "Part 2", "full" → "Full"
  const m = String(s || '').match(/(task|part)\s*([123])/i);
  return m ? wsHoa_(m[1]) + ' ' + m[2] : /full/i.test(s || '') ? 'Full' : '';
}

function phanTichWS_(els) {
  const kq = { loai: '', ma: '', ten: '', de: [], goiY: {}, soCau: 0, loi: [], ban: WS_CFG.BAN_DOC };
  let cur = null, trongGoiY = false, deGoiY = 0;
  const themGoiY = function (khoi) { (kq.goiY[deGoiY] = kq.goiY[deGoiY] || []).push(khoi); };

  els.forEach(function (e) {
    if (e.k === 'h1') {
      const m = e.t.match(/^(\S+)\s+(.*?)\s*[–—-]\s*(Writing|Speaking)\s*$/i);
      if (m) { kq.ma = m[1]; kq.ten = m[2]; kq.loai = wsHoa_(m[3]); } else if (!kq.ten) kq.ten = e.t;
      return;
    }
    if (e.k === 'h2') {
      if (/^Gợi ý chấm/i.test(e.t)) { trongGoiY = true; cur = null; deGoiY = 0; return; }
      if (trongGoiY) {
        const g = e.t.match(/^Đề\s*(\d+)\s*$/i);
        if (g) deGoiY = Number(g[1]); else themGoiY({ k: 'h', t: e.t });
        return;
      }
      const m = e.t.match(WS_RE_DE);
      if (m) {
        cur = { so: Number(m[1]), kyNang: wsHoa_(m[2]), phan: wsPhan_(m[3]), tieuDe: norm_(m[4]), thoiGian: 0, chuDe: '', soTu: 0, noiDung: [] };
        kq.de.push(cur);
        return;
      }
      if (cur) cur.noiDung.push({ k: 'h', t: e.t }); // tiêu đề nhỏ trong đề (VD "Part 2" của đề Full)
      return;
    }
    if (trongGoiY) {
      if (e.k === 'p' || e.k === 'hint') themGoiY({ k: 'p', r: e.r });
      else if (e.k === 'img') themGoiY({ k: 'img', src: e.src });
      else if (e.k === 'tbl') themGoiY({ k: 'tbl', rows: e.rows });
      return;
    }
    if (!cur) return;
    if (e.k === 'p' || e.k === 'hint') {
      const t = norm_(nlText_(e.r));
      if (!t) return;
      let m;
      if ((m = t.match(/^Thời gian\s*:\s*(\d+)/i))) { cur.thoiGian = Number(m[1]); return; }
      if ((m = t.match(/^Chủ đề\s*:\s*(.+)$/i))) { cur.chuDe = m[1].trim(); return; }
      if ((m = t.match(/^Số từ(?: tối thiểu)?\s*:\s*(\d+)/i))) { cur.soTu = Number(m[1]); return; }
      if (/^(Task\s*[12]|Part\s*[123])$/i.test(t)) { cur.noiDung.push({ k: 'h', t: wsPhan_(t) }); return; }
      cur.noiDung.push({ k: 'p', r: e.r });
    } else if (e.k === 'img') cur.noiDung.push({ k: 'img', src: e.src });
    else if (e.k === 'tbl') cur.noiDung.push({ k: 'tbl', rows: e.rows });
  });

  if (!kq.de.length) throw new Error('Không thấy tiêu đề đề bài dạng "Đề 1 – Writing Task 1: …" (Heading 2). Thầy xem lại file mẫu Mau_4a / Mau_4b nhé.');
  const cacKyNang = kq.de.map(function (d) { return d.kyNang; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
  if (cacKyNang.length > 1) kq.loi.push('File trộn cả Writing và Speaking — mỗi file chỉ một kỹ năng.');
  kq.loai = kq.loai || cacKyNang[0];

  kq.de.forEach(function (d, i) {
    if (d.so !== i + 1) kq.loi.push('Đề ' + d.so + ': số thứ tự đề phải lần lượt 1, 2, 3…');
    if (!d.phan) kq.loi.push('Đề ' + d.so + ': chưa ghi rõ ' + (d.kyNang === 'Writing' ? 'Task 1 / Task 2 / Full' : 'Part 1 / Part 2 / Part 3 / Full') + '.');
    const khoa = d.phan === 'Full' ? d.kyNang + ' Full' : d.phan;
    if (!d.thoiGian) d.thoiGian = WS_CFG.PHUT_MAC_DINH[khoa] || 0;
    if (d.kyNang === 'Writing') {
      if (!d.soTu) d.soTu = WS_CFG.SO_TU_MAC_DINH[d.phan] || (d.phan === 'Full' ? 0 : 150);
      if (!d.noiDung.some(function (k) { return k.k === 'p'; })) kq.loi.push('Đề ' + d.so + ': chưa có nội dung đề bài.');
      if (d.phan === 'Task 1' && !d.noiDung.some(function (k) { return k.k === 'img' || k.k === 'tbl'; })) kq.loi.push('Đề ' + d.so + ' (Task 1): chưa thấy ảnh biểu đồ / bảng số liệu (ảnh phải nhỏ hơn 2,5 MB).');
    } else {
      d.cauHoi = wsCauHoi_(d);
      if (!d.cauHoi.length) kq.loi.push('Đề ' + d.so + ': chưa có câu hỏi nào.');
    }
  });
  kq.soCau = kq.de.length;
  return kq;
}

function wsCauHoi_(d) {
  const out = [];
  let part = d.phan === 'Full' ? '' : d.phan, the = null;
  d.noiDung.forEach(function (k) {
    if (k.k === 'h' && /^Part [123]$/.test(k.t)) { part = k.t; the = null; return; }
    if (k.k !== 'p') return;
    const p = part || 'Part 1';
    if (p === 'Part 2') {
      if (!the) { the = { part: p, giay: WS_CFG.GIAY_MOI_CAU[p], chuanBi: WS_CFG.GIAY_CHUAN_BI_PART2, dong: [] }; out.push(the); }
      the.dong.push(k.r);
    } else out.push({ part: p, giay: WS_CFG.GIAY_MOI_CAU[p] || 60, r: k.r });
  });
  out.forEach(function (c, i) { c.n = i + 1; });
  return out;
}

function tomTatWS_(de) {
  return { ban: WS_CFG.BAN_DOC, loai: de.loai, ma: de.ma, ten: de.ten, soCau: de.soCau,
    thoiGian: de.de.reduce(function (s, d) { return s + (d.thoiGian || 0); }, 0),
    de: de.de.map(function (d) {
      return { so: d.so, phan: d.phan, tieuDe: d.tieuDe, chuDe: d.chuDe, thoiGian: d.thoiGian, soTu: d.soTu || 0, soCau: d.cauHoi ? d.cauHoi.length : 0 };
    }) };
}

function laWS_(loai) { return loai === 'Writing' || loai === 'Speaking'; }

export { norm_, nlText_, phanTichDeNL_, tomTatNL_, ganKyNang_, kyNangMau_, laFileKN_, laFileWS_, phanTichWS_, tomTatWS_, laWS_, NL };
