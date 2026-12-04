// TỰ SINH bởi tao-cham-nl.py từ apps-script/11, 12 — đừng sửa tay, sửa ở Apps Script rồi chạy lại.

const NL_LAMA = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'];

function nlText_(runs) { return (runs || []).map(function (x) { return x.t; }).join(''); }
function nlRuns_(t) { return [{ t: t }]; }
// ghép 2 dãy run, chèn 1 dấu cách nếu cần
function nlNoi_(a, b) {
  const ta = nlText_(a), tb = nlText_(b);
  const can = ta && tb && !/\s$/.test(ta) && !/^\s/.test(tb) && !/[-‐–]$/.test(ta);
  return a.concat(can ? [{ t: ' ' }] : []).concat(b);
}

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

function nlChamO_(o, muc, tl) {
  if (!muc) return { dung: false, dapAn: '' };
  const k = nlKieu_(muc);
  if (o.kieu === 'nhieu') return null; // chấm theo nhóm
  if (o.kieu === 'chon' || o.kieu === 'lama') { // chữ cái / số La Mã: so trực tiếp
    const da = (muc.tho.match(/^\(?([A-Za-z]{1,4})\)?/) || [, muc.tho])[1].trim();
    const ok = String(tl || '').trim().toLowerCase() === da.toLowerCase();
    return { dung: ok, dapAn: o.kieu === 'chon' ? da.toUpperCase() : da.toLowerCase() };
  }
  if (k.kieu === 'chu') {
    const v = nlChuan_(tl);
    if (!v) return { dung: false, dapAn: k.dung.join(' / ') };
    const ok = k.dung.some(function (a) {
      const bien = [a];
      if (/\(.+?\)/.test(a)) { bien.push(a.replace(/\s*\([^)]*\)\s*/g, ' ')); bien.push(a.replace(/[()]/g, '')); }
      return bien.some(function (b) { const x = nlChuan_(b); return x === v || x.replace(/\s/g, '') === v.replace(/\s/g, ''); });
    });
    return { dung: ok, dapAn: k.dung.join(' / ') };
  }
  const v = String(tl || '').trim().toUpperCase().replace(/^NG$/, 'NOT GIVEN');
  return { dung: k.dung.map(function (x) { return x.toUpperCase(); }).indexOf(v === 'T' ? 'TRUE' : v === 'F' ? 'FALSE' : v) > -1, dapAn: k.dung.join('') };
}

function nlCham_(de, dsNhom, traLoi) {
  const kq = {}; let dung = 0, tong = 0;
  const theoDang = {};
  dsNhom.forEach(function (g) {
    const daNhom = {};
    g.o.forEach(function (o) {
      const muc = de.dapAn[o.n];
      if (o.kieu === 'nhieu') {
        const key = (o.nhom || [o.n]).join(',');
        if (daNhom[key]) return; daNhom[key] = 1;
        const dungDs = (nlKieu_(muc).dung || []);
        const chon = (traLoi[o.n] || []).map(function (x) { return String(x).toUpperCase(); });
        const so = o.nhom || [o.n];
        let d = chon.filter(function (x) { return dungDs.indexOf(x) > -1; }).length;
        d = Math.min(d, so.length);
        so.forEach(function (n, i) { kq[n] = { dung: i < d, dapAn: dungDs.join(', '), gt: muc ? muc.gt : '', bc: muc ? muc.bc : '' }; });
        dung += d; tong += so.length;
        (theoDang[g.dang] = theoDang[g.dang] || [0, 0]); theoDang[g.dang][0] += d; theoDang[g.dang][1] += so.length;
        return;
      }
      const r = nlChamO_(o, muc, traLoi[o.n]);
      kq[o.n] = { dung: r.dung, dapAn: r.dapAn, gt: muc ? muc.gt : '', bc: muc ? muc.bc : '' };
      if (r.dung) dung++; tong++;
      (theoDang[g.dang] = theoDang[g.dang] || [0, 0]); if (r.dung) theoDang[g.dang][0]++; theoDang[g.dang][1]++;
    });
  });
  return { kq: kq, dung: dung, tong: tong, theoDang: theoDang };
}

const NL_BAND = {
  L: [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [11, 4], [8, 3.5], [6, 3], [4, 2.5], [0, 0]],
  RA: [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [0, 0]],
  RG: [[40, 9], [39, 8.5], [37, 8], [36, 7.5], [34, 7], [32, 6.5], [30, 6], [27, 5.5], [23, 5], [19, 4.5], [15, 4], [12, 3.5], [9, 3], [6, 2.5], [0, 0]],
};

function nlBand_(loaiBand, dung, tong) {
  const quy = tong && tong !== 40 ? Math.round(dung / tong * 40) : dung;
  const bang = NL_BAND[loaiBand] || NL_BAND.RA;
  for (let i = 0; i < bang.length; i++) if (quy >= bang[i][0]) return bang[i][1];
  return 0;
}

function nlTimBangChung_(blocks, ds) {
  const chu = blocks.filter(function (b) { return b.k === 'p'; }).map(function (b) { return nlText_(b.r); }).join('\n').toLowerCase();
  let tu = 0; const out = {};
  ds.forEach(function (x) {
    if (x.bc) { out[x.n] = x.bc; return; }
    if (x.kieu !== 'chu' || !x.dung.length) return;
    for (let i = 0; i < x.dung.length; i++) {
      const a = x.dung[i].replace(/[()]/g, '').toLowerCase().trim(); if (a.length < 3) continue;
      const vt = chu.indexOf(a, tu);
      if (vt > -1) { out[x.n] = x.dung[i].replace(/[()]/g, ''); tu = vt + a.length; break; }
    }
  });
  return out;
}

function phamViNL_(de, pv) {
  pv = String(pv || 'FULL').toUpperCase();
  const m = pv.match(/^P(\d)(?:G(\d+))?$/);
  if (pv !== 'FULL' && !m) throw new Error('Phạm vi không hợp lệ.');
  const phan = de.phan.filter(function (p) { return pv === 'FULL' || p.so === +m[1]; });
  if (!phan.length) throw new Error('Không có phần này trong đề.');
  const nhom = [];
  phan.forEach(function (p) { p.nhom.forEach(function (g) { if (!m || !m[2] || g.id === pv) nhom.push(g); }); });
  if (!nhom.length) throw new Error('Không có nhóm câu này trong đề.');
  const kieu = pv === 'FULL' ? 'full' : m[2] ? 'nhom' : 'phan';
  return { pv: pv, kieu: kieu, phan: phan, nhom: nhom };
}

function tenPhamVi_(de, v) {
  if (v.kieu === 'full') return 'Full test';
  const p = v.phan[0];
  if (v.kieu === 'phan') return p.ten;
  const g = v.nhom[0];
  return p.ten + ' · Câu ' + g.tu + (g.den > g.tu ? '–' + g.den : '') + ' · ' + g.dang;
}

function ketQuaNL_(de, v, traLoi) {
  const r = nlCham_(de, v.nhom, traLoi || {});
  const band = v.kieu === 'full' ? nlBand_(de.loaiBand, r.dung, r.tong) : null;
  // bằng chứng: thầy ghi trong đáp án, nếu không có thì tự tìm đáp án chữ trong bài đọc / transcript
  const bangChung = {};
  v.phan.forEach(function (p) {
    const nguon = de.loai === 'Reading' ? p.baiDoc : p.transcript;
    const ds = [];
    p.nhom.forEach(function (g) { g.o.forEach(function (o) { const muc = de.dapAn[o.n]; if (muc) ds.push({ n: o.n, bc: muc.bc, kieu: nlKieu_(muc).kieu, dung: nlKieu_(muc).dung }); }); });
    const t = nlTimBangChung_(nguon || [], ds);
    Object.keys(t).forEach(function (n) { bangChung[n] = t[n]; });
  });
  return {
    kq: r.kq, dung: r.dung, tong: r.tong, band: band, theoDang: r.theoDang, bangChung: bangChung,
    phan: v.phan.map(function (p) { return { so: p.so, transcript: p.transcript || [], baiDoc: de.loai === 'Listening' ? [] : null }; }),
  };
}

export { nlCham_, nlBand_, phamViNL_, tenPhamVi_, ketQuaNL_, nlKieu_ };
