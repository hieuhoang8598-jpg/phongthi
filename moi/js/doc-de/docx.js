// Đọc file Word (.docx) ngay trên trình duyệt → danh sách phần tử giống hệt docElsNL_ trong Apps Script
// ({k:'h1'|'h2'|'p'|'hint'|'info'|'tbl'|'img', t, r:[{t,b,i,u}], rows, src, dso}), để dùng chung bộ phân tích đề.
// Không cần thư viện ngoài: tự giải nén .docx (zip) bằng DecompressionStream của trình duyệt.

const ANH_TOI_DA = 2.5 * 1024 * 1024; // giống Apps Script: ảnh lớn hơn thì bỏ qua
const LAMA = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'];
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

/* ---------- giải nén zip ---------- */
async function giaiNen(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('File này không phải file Word (.docx) hợp lệ.');
  const soMuc = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const muc = {};
  for (let n = 0; n < soMuc; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const cachNen = dv.getUint16(p + 10, true), coNen = dv.getUint32(p + 20, true);
    const dTen = dv.getUint16(p + 28, true), dPhu = dv.getUint16(p + 30, true), dCmt = dv.getUint16(p + 32, true);
    const vt = dv.getUint32(p + 42, true);
    const ten = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + dTen));
    muc[ten] = { cachNen, coNen, vt };
    p += 46 + dTen + dPhu + dCmt;
  }
  const doc = async (ten) => {
    const m = muc[ten];
    if (!m) return null;
    const bd = m.vt + 30 + dv.getUint16(m.vt + 26, true) + dv.getUint16(m.vt + 28, true);
    const du = u8.subarray(bd, bd + m.coNen);
    if (m.cachNen === 0) return du;
    if (m.cachNen !== 8) throw new Error('File Word dùng kiểu nén lạ, chưa đọc được.');
    const ra = new Blob([du]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(ra).arrayBuffer());
  };
  return { doc, ten: Object.keys(muc) };
}

/* ---------- tiện ích XML ---------- */
const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
const con = (el, ten) => Array.from(el.childNodes).filter((n) => n.nodeType === 1 && n.namespaceURI === W && n.localName === ten);
const con1 = (el, ten) => con(el, ten)[0] || null;
const thuocTinh = (el, ten) => (el ? el.getAttributeNS(W, ten) || el.getAttribute('w:' + ten) : null);
const bat = (el) => { if (!el) return false; const v = thuocTinh(el, 'val'); return v == null || !/^(0|false|off|none)$/i.test(v); };
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const LOAI_ANH = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp' };

/** Shift+Enter (xuống dòng mềm) → tách thành nhiều đoạn (giống tachDongMem_) */
function tachDongMem(runs) {
  const out = [[]];
  runs.forEach((x) => {
    x.t.split(/[\r\n\u000b]/).forEach((s, i) => { if (i) out.push([]); if (s) out[out.length - 1].push({ ...x, t: s }); });
  });
  return out;
}
function gopRuns(ds) { // gộp các mẩu cùng kiểu chữ (giống runsNL_)
  const out = [];
  ds.forEach((r) => {
    if (!r.t) return;
    const tr = out[out.length - 1];
    if (tr && !!tr.b === !!r.b && !!tr.i === !!r.i && !!tr.u === !!r.u) tr.t += r.t; else out.push({ ...r });
  });
  return out;
}

/**
 * file (File / Blob .docx) → els
 */
export async function docDocx(file) {
  const z = await giaiNen(await file.arrayBuffer());
  const chuCua = async (ten) => { const u = await z.doc(ten); return u ? new TextDecoder().decode(u) : ''; };
  const docXml = await chuCua('word/document.xml');
  if (!docXml) throw new Error('File này không phải file Word (.docx) hợp lệ.');
  const d = xml(docXml);
  // kiểu đoạn: styleId → tên ("heading 1", "title"…), kiểu chữ đậm / nghiêng mặc định của kiểu đoạn, danh sách gắn với kiểu
  const kieu = {};
  const sx = await chuCua('word/styles.xml');
  if (sx) {
    Array.from(xml(sx).getElementsByTagNameNS(W, 'style')).forEach((s) => {
      const id = thuocTinh(s, 'styleId'), ten = thuocTinh(con1(s, 'name'), 'val') || '';
      const rpr = con1(s, 'rPr'), ppr = con1(s, 'pPr'), np = ppr && con1(ppr, 'numPr');
      kieu[id] = { ten: ten.toLowerCase(), cha: thuocTinh(con1(s, 'basedOn'), 'val'), b: rpr ? bat(con1(rpr, 'b')) : null,
        np: np ? { id: thuocTinh(con1(np, 'numId'), 'val'), lv: Number(thuocTinh(con1(np, 'ilvl'), 'val') || 0) } : null };
    });
  }
  const tenKieu = (id) => { for (let k = id, n = 0; k && kieu[k] && n < 10; k = kieu[k].cha, n++) if (/^(heading [1-9]|title)$/.test(kieu[k].ten)) return kieu[k].ten; return kieu[id] ? kieu[id].ten : ''; };
  // danh sách đánh số: numId → kiểu số theo cấp
  const dsSo = {};
  const nx = await chuCua('word/numbering.xml');
  if (nx) {
    const n = xml(nx), truuTuong = {};
    Array.from(n.getElementsByTagNameNS(W, 'abstractNum')).forEach((a) => {
      const cap = {};
      con(a, 'lvl').forEach((l) => { cap[Number(thuocTinh(l, 'ilvl'))] = thuocTinh(con1(l, 'numFmt'), 'val') || ''; });
      truuTuong[thuocTinh(a, 'abstractNumId')] = cap;
    });
    Array.from(n.getElementsByTagNameNS(W, 'num')).forEach((m) => { dsSo[thuocTinh(m, 'numId')] = truuTuong[thuocTinh(con1(m, 'abstractNumId'), 'val')] || {}; });
  }
  // ảnh: rId → đường dẫn trong zip
  const lienKet = {};
  const rx = await chuCua('word/_rels/document.xml.rels');
  if (rx) Array.from(xml(rx).getElementsByTagName('Relationship')).forEach((r) => { lienKet[r.getAttribute('Id')] = r.getAttribute('Target'); });
  const anhCache = {};
  const anh = async (rid) => {
    const dich = lienKet[rid];
    if (!dich || /^https?:/i.test(dich)) return null;
    const duong = dich.startsWith('/') ? dich.slice(1) : 'word/' + dich.replace(/^\.\//, '');
    if (duong in anhCache) return anhCache[duong];
    const u = await z.doc(duong);
    const duoi = (duong.split('.').pop() || '').toLowerCase();
    if (!u || u.length > ANH_TOI_DA || !LOAI_ANH[duoi]) els.anhBo = (els.anhBo || 0) + 1; // để nhắc thầy, không bỏ ảnh trong im lặng
    anhCache[duong] = u && u.length <= ANH_TOI_DA && LOAI_ANH[duoi] ? 'data:' + LOAI_ANH[duoi] + ';base64,' + b64(u) : null;
    return anhCache[duong];
  };

  /** đoạn → { runs, anh:[src], kieu, so } */
  const docDoan = async (p) => {
    const ppr = con1(p, 'pPr');
    const kId = thuocTinh(ppr && con1(ppr, 'pStyle'), 'val');
    const k = kId ? kieu[kId] : null;
    const runs = [], anhDs = [];
    const duyet = async (el) => {
      for (const n of Array.from(el.childNodes)) {
        if (n.nodeType !== 1) continue;
        const ten = n.localName;
        if (ten === 'del' || ten === 'pPr' || ten === 'rPr' || ten === 'moveFrom') continue;
        if (ten === 'r' && n.namespaceURI === W) {
          const rpr = con1(n, 'rPr');
          const st = { b: rpr && con1(rpr, 'b') ? bat(con1(rpr, 'b')) : !!(k && k.b), i: rpr ? bat(con1(rpr, 'i')) : false, u: rpr ? bat(con1(rpr, 'u')) : false };
          for (const c of Array.from(n.childNodes)) {
            if (c.nodeType !== 1) continue;
            const t = c.localName;
            if (t === 't' && c.namespaceURI === W) runs.push({ t: c.textContent, ...st });
            else if (t === 'tab') runs.push({ t: '\t', ...st });
            else if ((t === 'br' && thuocTinh(c, 'type') !== 'page') || t === 'cr') runs.push({ t: '\n', ...st });
            else if (t === 'noBreakHyphen') runs.push({ t: '-', ...st });
            else if (t === 'drawing' || t === 'pict' || t === 'object') {
              for (const b of [...Array.from(c.getElementsByTagNameNS('*', 'blip')), ...Array.from(c.getElementsByTagNameNS('*', 'imagedata'))]) {
                const rid = b.getAttribute('r:embed') || b.getAttribute('r:id') || b.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') || b.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
                const src = rid && await anh(rid);
                if (src) anhDs.push(src);
              }
            }
          }
          continue;
        }
        await duyet(n); // hyperlink, ins, smartTag, fldSimple, sdt…
      }
    };
    await duyet(p);
    const r = gopRuns(runs.map((x) => { const o = { t: x.t }; if (x.b) o.b = 1; if (x.i) o.i = 1; if (x.u) o.u = 1; return o; }));
    const np = ppr && con1(ppr, 'numPr');
    let so = np ? { id: thuocTinh(con1(np, 'numId'), 'val'), lv: Number(thuocTinh(con1(np, 'ilvl'), 'val') || 0) } : null;
    if (!so) for (let id = kId, n = 0; id && kieu[id] && n < 10; id = kieu[id].cha, n++) if (kieu[id].np) { so = kieu[id].np; break; }
    if (so && (!so.id || so.id === '0')) so = null; // numId 0 = bỏ đánh số
    return { r, anh: anhDs, ten: tenKieu(kId), so };
  };

  const els = [];
  let truoc = []; // các mục danh sách liền trước (để đếm vị trí như viTriTrongDs_)
  const viTri = (so) => {
    let n = 1;
    for (let k = truoc.length - 1; k >= 0; k--) { const x = truoc[k]; if (x.id !== so.id) break; if (x.lv === so.lv) n++; }
    return n;
  };
  const nhanSo = (so, n) => {
    const f = (dsSo[so.id] || {})[so.lv] || '';
    if (/^upperLetter$/i.test(f)) return { nhan: String.fromCharCode(64 + n) };
    if (/^lowerRoman$/i.test(f)) return { nhan: LAMA[n - 1] || '' };
    if (/^lowerLetter$/i.test(f)) return { nhan: String.fromCharCode(96 + n) };
    if (/^(decimal|decimalZero|ordinal|cardinalText|ordinalText)/i.test(f)) return { dso: so.lv + 1 };
    return {};
  };

  const thanBai = con1(d.documentElement, 'body');
  const duyetThan = async (cha) => {
    for (const n of Array.from(cha.childNodes)) {
      if (n.nodeType !== 1 || n.namespaceURI !== W) continue;
      if (n.localName === 'sdt') { const c = con1(n, 'sdtContent'); if (c) await duyetThan(c); continue; }
      if (n.localName === 'p') {
        const p = await docDoan(n);
        p.anh.forEach((src) => els.push({ k: 'img', src }));
        const t = p.r.map((x) => x.t).join('');
        if (p.ten === 'heading 1' || p.ten === 'title') { truoc = []; if (t.trim()) els.push({ k: 'h1', t: t.trim() }); continue; }
        if (p.ten === 'heading 2' || p.ten === 'heading 3') { truoc = []; if (t.trim()) els.push(p.ten === 'heading 3' ? { k: 'h2', t: t.trim(), cap: 3 } : { k: 'h2', t: t.trim() }); continue; }
        let r = p.r;
        if (p.so) {
          const vt = viTri(p.so); truoc.push(p.so);
          const ns = nhanSo(p.so, vt);
          if (ns.nhan) r = [{ t: ns.nhan + ' ' }].concat(r);
          if (ns.dso) { tachDongMem(r).forEach((rr, k) => els.push(k ? { k: 'p', r: rr } : { k: 'p', r: rr, dso: ns.dso })); continue; }
          // gạch đầu dòng (bullet): đánh dấu để phần Lý thuyết (IELTS understanding) vẽ lại thành danh sách; bộ đọc khác bỏ qua dấu này
          if (!ns.nhan && /^bullet$/i.test((dsSo[p.so.id] || {})[p.so.lv] || '')) { tachDongMem(r).forEach((rr, k) => els.push(k ? { k: 'p', r: rr } : { k: 'p', r: rr, gach: p.so.lv + 1 })); continue; }
        } else truoc = [];
        tachDongMem(r).forEach((rr) => els.push({ k: 'p', r: rr }));
        continue;
      }
      if (n.localName === 'tbl') {
        truoc = [];
        const rows = [];
        for (const tr of con(n, 'tr')) {
          const cells = [];
          for (const tc of con(tr, 'tc')) {
            const ps = [];
            const doc1 = async (el) => {
              for (const c of Array.from(el.childNodes)) {
                if (c.nodeType !== 1 || c.namespaceURI !== W) continue;
                if (c.localName === 'p') {
                  const p = await docDoan(c);
                  p.anh.forEach((src) => ps.push({ r: [], img: src }));
                  tachDongMem(p.r).forEach((rr) => ps.push({ r: rr }));
                } else if (c.localName === 'sdt') { const s = con1(c, 'sdtContent'); if (s) await doc1(s); }
              }
            };
            await doc1(tc);
            const tcpr = con1(tc, 'tcPr'), shd = tcpr && con1(tcpr, 'shd');
            const fill = (thuocTinh(shd, 'fill') || '').toLowerCase();
            cells.push({ ps, bg: /^[0-9a-f]{6}$/.test(fill) ? '#' + fill : '' });
          }
          rows.push(cells);
        }
        const chu = (cell) => cell.ps.map((p) => p.r.map((x) => x.t).join('')).join('\n').trim();
        if (rows.length === 1 && rows[0].length === 1 && /^#fff6ee$/.test(rows[0][0].bg)) {
          els.push({ k: 'hint', t: chu(rows[0][0]), r: [].concat(...rows[0][0].ps.map((p, i) => (i ? [{ t: ' ' }] : []).concat(p.r))) });
          continue;
        }
        if (rows.length === 1 && rows[0].length === 1) { // bảng 1 ô: bóc ra thành các đoạn
          rows[0][0].ps.forEach((p) => { if (p.img) els.push({ k: 'img', src: p.img }); else els.push({ k: 'p', r: p.r }); });
          continue;
        }
        const laInfo = rows.length && rows[0].length <= 3 && (/^THÔNG TIN$/i.test(chu(rows[0][0])) || rows.some((row) => /^Mã bộ đề/i.test(chu(row[0] || { ps: [] }))));
        if (laInfo) { els.push({ k: 'info', rows: rows.map((row) => [chu(row[0] || { ps: [] }), row[1] ? chu(row[1]) : '']) }); continue; }
        els.push({ k: 'tbl', rows: rows.map((row) => row.map((cell) => cell.ps)) });
      }
    }
  };
  if (thanBai) await duyetThan(thanBai);
  return els;
}
