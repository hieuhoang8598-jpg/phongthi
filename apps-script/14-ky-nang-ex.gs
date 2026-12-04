/* ============================ BÀI KỸ NĂNG: BÀI TẬP Ex (đoán nghĩa, nghe, chọn nhanh) ============================ */
/** Tách các phần "Ex n – …" (đề), "Ex n" (đáp án), "Transcript – Ex n" ra khỏi file */
function knTachEx_(els) {
  const ex = {}, conLai = [];
  let phan = 'de', cur = null, curDA = null, curTs = null;
  const lay = function (k) { return ex[k] = ex[k] || { k: k, nhan: 'Ex ' + k, ten: '', els: [], da: [], ts: [], co: false }; };
  els.forEach(function (e) {
    if (e.k === 'h1' || e.k === 'h2') {
      const t = knSach_(e.t);
      cur = curDA = curTs = null;
      if (/^đáp án/i.test(t)) { phan = 'da'; conLai.push(e); return; }
      let m = t.match(/^ex\s*(\d+)\b\s*[–\-—:.]?\s*(.*)$/i);
      if (m) {
        const x = lay(+m[1]);
        if (phan === 'de') { x.ten = m[2].trim(); x.co = true; cur = x; } else curDA = x;
        return;
      }
      m = t.match(/^transcript\b.*?\bex\s*(\d+)/i);
      if (m && phan === 'da') { curTs = lay(+m[1]); return; }
      conLai.push(e); return;
    }
    if (cur) cur.els.push(e); else if (curDA) curDA.da.push(e); else if (curTs) curTs.ts.push(e); else conLai.push(e);
  });
  return { ex: Object.keys(ex).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return ex[k]; }).filter(function (x) { return x.co; }), conLai: conLai };
}
/** chữ in đậm → [ … ] */
function knDam_(runs) {
  let s = '';
  (runs || []).forEach(function (r) { s += r.b && r.t.trim() ? r.t.replace(/^(\s*)(.*?)(\s*)$/, '$1[$2]$3') : r.t; });
  return knSach_(s);
}
/** câu hỏi dạng "(T/F/NG) …", "(MCQ) … A. … · B. …", "(Điền từ) … ……", "(L / N / R) …" hoặc trắc nghiệm / chỗ trống */
function knCauEx_(runs, laDso) {
  const s = knSach_(knChu_(runs));
  const mt = s.match(/^\(([^()]{1,30})\)\s*(.+)$/);
  const meta = mt ? mt[1].trim() : '';
  if (/^t\s*\/\s*f\s*\/\s*ng$/i.test(meta)) return { loai: 'nhanh', meta: 'T/F/NG', de: knDam_(runs).replace(/^\([^)]*\)\s*/, ''), pa: ['TRUE', 'FALSE', 'NOT GIVEN'] };
  if (/^y\s*\/\s*n\s*\/\s*ng$/i.test(meta)) return { loai: 'nhanh', meta: 'Y/N/NG', de: knDam_(runs).replace(/^\([^)]*\)\s*/, ''), pa: ['YES', 'NO', 'NOT GIVEN'] };
  const tn = knTracNghiem_(runs);
  if (tn.pa) return { loai: 'mcq', meta: '', de: tn.de.replace(/^\((?:mcq|trắc nghiệm)\)\s*/i, ''), pa: tn.pa };
  if (mt && !/^\d+$/.test(meta)) { const c = knChonNhanh_(s); if (c) return { loai: 'nhanh', meta: '', de: c.de, pa: c.pa }; }
  if (/[…]{2,}|\.{4,}|_{3,}/.test(s)) {
    const de = knDam_(runs).replace(/^\((?:điền từ|điền|gap fill)\)\s*/i, '');
    return { loai: 'chu', meta: '', de: /^[…\.\s_]+$/.test(de) ? '' : de };
  }
  return null;
}
/** "[1] Câu một. [2] Câu hai." → [[1,'Câu một.'], …] */
function knCauSo_(s) {
  const out = [], re = /\[(\d+)\]\s*([\s\S]*?)(?=\s*\[\d+\]\s|$)/g;
  let x; s = knSach_(s);
  while ((x = re.exec(s))) { if (x[2].trim()) out.push([+x[1], x[2].trim()]); if (re.lastIndex === x.index) re.lastIndex++; }
  return out;
}
/** Đọc 1 bài tập Ex: đề + đáp án + transcript */
function knDocEx_(x, loi) {
  const out = { k: x.k, nhan: x.nhan, ten: x.ten, hd: [], ds: [], meo: '', note: '', cuoi: '', kieu: '', doan: [], ts: [], audio: null, soLan: -1 };
  let n = 0, nh = '';
  const them = function (q) { if (nh) { q.nh = nh; nh = ''; } out.ds.push(q); };
  x.els.forEach(function (e) {
    if (e.k === 'tbl') { // bảng "# | Đoạn văn | Câu hỏi"
      const hdr = (e.rows[0] || []).map(function (c) { return knO_(c).toLowerCase(); });
      const cD = hdr.findIndex(function (h) { return /đoạn|ngữ cảnh|context|passage/.test(h); }), cQ = hdr.findIndex(function (h) { return /câu hỏi|question/.test(h); });
      if (cQ < 0) return;
      e.rows.slice(1).forEach(function (row) {
        const so = parseInt(knO_(row[0]), 10), qr = [].concat.apply([], (row[cQ] || []).map(function (p) { return p.r || []; }));
        const q = knCauEx_(qr);
        if (!q) { if (knO_(row[cQ])) loi.push(x.nhan + ' câu ' + (so || n + 1) + ': không nhận ra dạng câu hỏi.'); return; }
        q.n = so || n + 1; n = Math.max(n, q.n);
        if (cD > -1) q.doan = knDam_([].concat.apply([], (row[cD] || []).map(function (p, i) { return (i ? [{ t: ' ' }] : []).concat(p.r || []); })));
        them(q);
      });
      return;
    }
    if (e.k !== 'p') return;
    const r = e.r || [], s = knSach_(knChu_(r));
    if (!s) return;
    let m;
    if ((m = s.match(/^audio\s*:\s*(.+)$/i))) { out.audio = { ten: m[1].trim() }; return; }
    if ((m = s.match(/^(?:số lần nghe|nghe tối đa)\s*:?\s*(\d+)/i))) { out.soLan = +m[1]; return; }
    if (/^mẹo\s*:/i.test(s)) { out.meo = s.replace(/^mẹo\s*:\s*/i, ''); return; }
    if (/^\[\d+\]/.test(s)) { knCauSo_(s).forEach(function (c) { out.doan.push(c); }); return; }
    if (/^questions?\s+\d/i.test(s)) { nh = s; return; }
    const bl = s.match(/\((\d+)\)\s*[…\.]{2,}/g);
    if (bl) {
      const de = knDam_(r);
      bl.forEach(function (b) { const so = +b.match(/\d+/)[0]; them({ n: so, loai: 'chu', meta: '', de: de }); n = Math.max(n, so); });
      return;
    }
    const q = knCauEx_(r, e.dso);
    if (q && (e.dso || q.loai !== 'chu' || /^[…\.\s_]+$/.test(s))) { q.n = ++n; them(q); return; }
    if (nh) nh += ' · ' + s; else if (!out.ds.length) out.hd.push(s); else nh = s;
  });
  if (nh) out.cuoi = nh;
  // đáp án
  const da = {}, why = {}, dung = [];
  x.da.forEach(function (e) {
    if (e.k === 'tbl') {
      const B = knBang_(e), tieu = (e.rows[0] || []).map(knO_);
      const cD = B.cot(/^đáp án/), cA = B.cot(/chấp nhận/), cT = B.cot(/dừng/), cBD = B.cot(/bắt đầu/);
      if (cBD > -1 && cT < 0) { out.khongHoTro = true; return; }
      B.dong.forEach(function (r) {
        const so = parseInt(r[0], 10); if (!so) return;
        if (cT > -1) { dung.push({ n: so, t: soDiem_(r[cT]), da: String(r[cD] || '').replace(/[^\d]/g, '') }); return; }
        if (cD > -1 && r[cD]) da[so] = r[cD].trim() + (cA > -1 && r[cA] && !/^[–\-—]+$/.test(r[cA].trim()) ? ' / ' + r[cA].trim() : '');
        const w = [];
        r.forEach(function (v, i) { if (i === 0 || i === cD || i === cA || !v || /^[–\-—]+$/.test(v.trim())) return; w.push(tieu[i] + ': ' + v); });
        if (w.length) why[so] = w.join(' · ');
      });
      return;
    }
    if (e.k !== 'p') return;
    const s = knSach_(knChu_(e.r));
    const m = s.match(/^đáp án\s*:\s*(.*)$/i);
    if (m) m[1].split(/\s*[·,;]\s*/).forEach(function (t) { const y = t.match(/^(\d+)\s*[.):]?\s*(.+)$/); if (y && !da[+y[1]]) da[+y[1]] = y[2].trim(); });
    else if (/^lưu ý/i.test(s)) out.note = s;
  });
  out.ts = x.ts.filter(function (e) { return e.k === 'p'; }).map(function (e) { return knSach_(knChu_(e.r)); }).filter(Boolean);
  if (out.khongHoTro) { loi.push(x.nhan + ' (' + (x.ten || '') + '): dạng "bấm theo băng" web chưa hỗ trợ — đã bỏ qua phần này.'); return null; }
  if (dung.length) { // băng dừng ở câu mấy
    out.kieu = 'dung';
    const coCau = out.doan.map(function (c) { return String(c[0]); });
    out.ds = dung.sort(function (a, b) { return a.t - b.t; }).map(function (d, i) {
      if (!d.da || coCau.indexOf(d.da) < 0) loi.push(x.nhan + ' lần dừng ' + d.n + ': đáp án "' + d.da + '" không có trong bài nói.');
      if (!(d.t > 0)) loi.push(x.nhan + ' lần dừng ' + d.n + ': thiếu thời điểm dừng (giây).');
      return { n: d.n, loai: 'dung', t: d.t, da: d.da };
    });
    if (!out.doan.length) loi.push(x.nhan + ': không thấy bài nói có đánh số câu [1], [2]…');
  } else {
    out.ds.forEach(function (q) {
      const d = da[q.n];
      if (!d) { loi.push(x.nhan + ' câu ' + q.n + ': chưa có đáp án.'); return; }
      if (why[q.n]) q.why = why[q.n];
      if (q.loai === 'mcq') { const L = d.trim().charAt(0).toUpperCase(); if ('ABCDEFGH'.indexOf(L) < 0 || 'ABCDEFGH'.indexOf(L) >= q.pa.length) loi.push(x.nhan + ' câu ' + q.n + ': đáp án "' + d + '" không khớp phương án.'); q.da = L; return; }
      if (q.loai === 'nhanh') {
        let v = d.split(/\s/)[0];
        const map = { T: 'TRUE', F: 'FALSE', NG: 'NOT GIVEN', Y: 'YES', N: 'NO' };
        if (/^not\s+given$/i.test(d.trim())) v = 'NOT GIVEN';
        const hit = q.pa.find(function (p) { return p.toLowerCase() === v.toLowerCase(); }) || q.pa.find(function (p) { return map[v.toUpperCase()] === p; });
        if (!hit) loi.push(x.nhan + ' câu ' + q.n + ': đáp án "' + d + '" không nằm trong ' + q.pa.join(' / ') + '.');
        q.da = hit || v; return;
      }
      q.da = d;
    });
  }
  if (out.soLan < 0) out.soLan = /ielts/i.test(out.ten) ? 1 : out.kieu === 'dung' ? 0 : (out.audio && out.ds.length && out.ds.every(function (q) { return q.loai === 'chu' && !q.de; }) ? 2 : 0);
  if (!out.audio) delete out.soLan;
  if (!out.ds.length) { loi.push(x.nhan + ': không thấy câu hỏi nào.'); return null; }
  return out;
}
/** Pillar 3 có "vùng đọc cho sẵn": câu in đậm + nhãn (Câu n) → { k: { dam:[…], goi:{câu:[số câu hỏi]} } } ; bỏ nhãn khỏi chữ */
function knTachGoi_(els) {
  const out = {};
  let k = 0, daAn = false;
  els.forEach(function (e) {
    if (e.k === 'h1' || e.k === 'h2') { const t = knSach_(e.t); if (/^đáp án/i.test(t)) daAn = true; const b = knTieuDeBai_(t); k = b && !daAn ? b.k : 0; return; }
    if (!k || e.k !== 'p' || !knDoanVan_(knChu_(e.r))) return;
    const g = out[k] = out[k] || { dam: [], goi: {} };
    let cur = 0;
    (e.r || []).forEach(function (r) {
      r.t = r.t.replace(/\(\s*câu\s*([\d,\s–\-]+)\)/gi, function (all, so) {
        String(so).split(/[,\s–\-]+/).map(Number).filter(Boolean).forEach(function (q) { const ds = g.goi[cur] = g.goi[cur] || []; if (ds.indexOf(q) < 0) ds.push(q); });
        return '';
      });
      String(r.t).split(/(\[\d+\])/).forEach(function (p) {
        const m = p.match(/^\[(\d+)\]$/);
        if (m) { cur = +m[1]; return; }
        if (r.b && p.trim() && cur && g.dam.indexOf(cur) < 0) g.dam.push(cur);
      });
    });
  });
  return out;
}
/** Đọc file bài về nhà kỹ năng: Pillar 1–3 + các bài tập Ex */
function phanTichKN_(els) {
  const goi = knTachGoi_(els);
  const t = knTachEx_(els), loiEx = [];
  const ex = t.ex.map(function (x) { return knDocEx_(x, loiEx); }).filter(Boolean);
  const de = phanTichKNGoc_(t.conLai);
  if (ex.length) {
    de.ex = ex;
    de.loi = de.loi.filter(function (s) { return !/^Không thấy phần nào làm được/.test(s); });
    de.soCau += ex.reduce(function (s, x) { return s + x.ds.length; }, 0);
  }
  de.loi = de.loi.concat(loiEx);
  de.p3.bai.forEach(function (b) {
    b.ten = String(b.ten || '').replace(/^ex\s*\d+\s*[–\-—:]\s*/i, '').replace(/^ielts(?:\s+passage\s*\d+)?\s*[:–\-—]\s*/i, '').trim() || b.ten;
    const g = goi[b.k];
    if (g && g.dam.length) { b.goiY = true; b.dam = g.dam.sort(function (a, c) { return a - c; }); b.goi = g.goi; }
  });
  return de;
}
/** Gắn file audio cho các bài tập Ex: tìm theo tên trong cùng thư mục với file đề (hoặc link Drive) */
function ganAudioKN_(de, f) {
  const can = (de.ex || []).filter(function (x) { return x.audio && x.audio.ten; });
  if (!can.length) return;
  const thuMuc = [];
  try { const it = f.getParents(); while (it.hasNext()) thuMuc.push(it.next()); } catch (e) { }
  de.audioId = [];
  can.forEach(function (x) {
    const ten = x.audio.ten;
    let id = /drive\.google|\/d\/|id=/.test(ten) ? idDrive_(ten) : '';
    if (!id) thuMuc.some(function (fd) {
      let it = fd.getFilesByName(ten);
      if (!it.hasNext() && !/\.\w{2,4}$/.test(ten)) it = fd.searchFiles('title contains "' + ten.replace(/"/g, '') + '"');
      if (it.hasNext()) { id = it.next().getId(); return true; }
      return false;
    });
    if (!id) { de.loi.push(x.nhan + ': không thấy file audio "' + ten + '" trong cùng thư mục với file đề.'); return; }
    let cong = false;
    try { const a = DriveApp.getFileById(id).getSharingAccess(); cong = a === DriveApp.Access.ANYONE || a === DriveApp.Access.ANYONE_WITH_LINK; }
    catch (e) { de.loi.push(x.nhan + ': không mở được file audio.'); }
    x.audio = { ten: ten, id: id, cong: cong };
    de.audioId.push(id);
  });
}
/** Học viên nghe audio của bài về nhà (khi file không chia sẻ công khai) */
function ngheKN(maHS, pin, ma, id) { const hs = auth_(maHS, pin); return ngheKNNoiBo_(timDeKN_(ma, hs), id); }
function thayNgheKN(ma, pin, maDe, id) { authThay_(ma, pin); return ngheKNNoiBo_(timDeKN_(maDe, null), id); }
function ngheKNNoiBo_(de, id) {
  if ((de.audioId || []).indexOf(String(id)) === -1) throw new Error('File nghe này không thuộc bài.');
  const f = DriveApp.getFileById(String(id));
  if (f.getSize() > NL_CFG.AUDIO_TOI_DA_MB * 1024 * 1024) throw new Error('File nghe quá lớn để tải qua máy chủ — thầy chia sẻ file ở chế độ "Bất kỳ ai có đường liên kết" nhé.');
  const b = f.getBlob();
  return { ten: f.getName(), mime: b.getContentType() || 'audio/mpeg', b64: Utilities.base64Encode(b.getBytes()) };
}

