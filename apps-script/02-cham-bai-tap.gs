/* ============================ CHẤM BÀI ============================ */

const TEN_DANG = {
  mcq: 'Trắc nghiệm', tf: 'Đúng / Sai', fill: 'Điền từ', rewrite: 'Viết lại câu', error: 'Tìm lỗi sai',
  order: 'Sắp xếp câu', match: 'Nối', speak: 'Ghi âm', write: 'Viết', note: 'Hướng dẫn',
};

function publicQ_(it) {
  const p = { t: it.t, q: it.q, img: anhHienThi_(it.img), diem: it.pts, gioiHan: it.lim || 0 };
  if (it.t === 'mcq' || it.t === 'tf') p.opts = it.opts;
  if (it.t === 'fill') p.soCho = it.ans.length;
  if (it.t === 'error') p.segs = it.segs;
  if (it.t === 'order') p.chips = tron_(it.chips);
  if (it.t === 'match') { p.left = it.left; p.right = tron_(it.right); }
  return p;
}

function cham_(it, a) {
  const pts = it.pts || 1;
  const r = { trangThai: 'sai', diem: 0, toiDa: pts, dapAn: '', cuaEm: '', giaiThich: it.exp || '' };
  const khop = function (x, alts) {
    const n = chuanDA_(x);
    return n !== '' && alts.some(function (al) { return chuanDA_(al) === n; });
  };
  const xet = function (diem) {
    r.diem = Math.round(diem * 100) / 100;
    r.trangThai = r.diem >= pts ? 'dung' : r.diem > 0 ? 'mot-phan' : 'sai';
  };
  switch (it.t) {
    case 'mcq': case 'tf': {
      const chon = a === null || a === undefined || a === '' ? -1 : Number(a);
      r.cuaEm = chon >= 0 ? it.opts[chon] : '';
      r.dapAn = it.opts[it.ans]; r.dungIdx = it.ans;
      xet(chon === it.ans ? pts : 0);
      break;
    }
    case 'fill': {
      const arr = Array.isArray(a) ? a : [a];
      let dung = 0;
      r.dungTung = it.ans.map(function (alts, k) { const ok = khop(arr[k], alts); if (ok) dung++; return ok; });
      r.cuaEm = it.ans.map(function (_, k) { return norm_(arr[k]) || '___'; }).join(' | ');
      r.dapAn = it.ans.map(function (alts) { return alts.join(' / '); }).join(' | ');
      xet(pts * dung / it.ans.length);
      break;
    }
    case 'rewrite': case 'order': {
      r.cuaEm = norm_(a);
      r.dapAn = it.ans.join('  hoặc  ');
      xet(khop(a, it.ans) ? pts : 0);
      break;
    }
    case 'error': {
      const seg = a && a.seg !== undefined && a.seg !== null ? Number(a.seg) : -1;
      const fix = a ? norm_(a.fix) : '';
      r.cuaEm = seg >= 0 ? it.segs[seg] + (fix ? ' → ' + fix : '') : '';
      r.dapAn = it.segs[it.ansSeg] + (it.ansFix ? ' → ' + it.ansFix.join(' / ') : ''); r.dungIdx = it.ansSeg;
      if (!it.ansFix) xet(seg === it.ansSeg ? pts : 0);
      else xet((seg === it.ansSeg ? pts / 2 : 0) + (seg === it.ansSeg && khop(fix, it.ansFix) ? pts / 2 : 0));
      break;
    }
    case 'match': {
      const arr = Array.isArray(a) ? a : [];
      let dung = 0;
      r.dungTung = it.right.map(function (ph, k) { const ok = norm_(arr[k]) === ph; if (ok) dung++; return ok; });
      r.cuaEm = it.left.map(function (l, k) { return l + ' – ' + (norm_(arr[k]) || '?'); }).join('; ');
      r.dapAn = it.left.map(function (l, k) { return l + ' – ' + it.right[k]; }).join('; ');
      xet(pts * dung / it.left.length);
      break;
    }
    case 'write':
      r.trangThai = 'cho-cham'; r.cuaEm = String(a || '').replace(/\r/g, '').trim(); break;
    case 'speak':
      r.trangThai = 'cho-cham'; r.url = a && a.url; r.giay = a && a.sec; r.cuaEm = r.url ? 'Đã ghi âm' : ''; break;
  }
  return r;
}

function chuanDA_(s) {
  return String(s == null ? '' : s).normalize('NFC').toLowerCase()
    .replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim()
    .replace(/[.!?]+$/, '').trim();
}

function tron_(arr) {
  const a = arr.slice();
  for (let lan = 0; lan < 3; lan++) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    if (a.length < 2 || a.join('\u0001') !== arr.join('\u0001')) break;
  }
  return a;
}

