/* ============================ API ============================ */

function doGet() {
  return HtmlService.createHtmlOutput(
    '<p style="font-family:sans-serif">Đây là máy chủ của Phòng luyện thi — Lớp thầy Hiếu. ' +
    'Các em vào trang làm bài bằng link thầy gửi nhé.</p><p style="font-family:sans-serif;color:#888">Mã nguồn: bản ' + PHIEN_BAN + '</p>');
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents);
    const fns = {
      login: login, getBaiTap: getBaiTap, uploadAudio: uploadAudio,
      submitWriting: submitWriting, submitSpeaking: submitSpeaking, submitBaiTap: submitBaiTap,
      uploadAudioDe: uploadAudioDe, submitSpeakingFull: submitSpeakingFull,
      daXem: daXem, capNhat: capNhat, kiemTraNop: kiemTraNop, thayDs: thayDs, thayMoi: thayMoi, thayBaiLam: thayBaiLam, thayGhiAm: thayGhiAm, xemBai: xemBai, ngheBai: ngheBai, vanBan: vanBan, vanBanThem: vanBanThem, thayCham: thayCham, thayTienTrinh: thayTienTrinh,
      getRL: getRL, submitRL: submitRL, ngheDe: ngheDe, ngheKN: ngheKN, thayNgheKN: thayNgheKN, xemRL: xemRL, thayXemRL: thayXemRL, thayNgheDe: thayNgheDe, thayLuuDiemThi: thayLuuDiemThi, thayLopThi: thayLopThi, thayLop: thayLop, thayKetThucLop: thayKetThucLop, thayLuuDiemThiLop: thayLuuDiemThiLop,
      getSoTu: getSoTu, luuSoTu: luuSoTu, xoaSoTu: xoaSoTu, thuongSoTu: thuongSoTu,
      getKN: getKN, luuNhapKN: luuNhapKN, submitKN: submitKN, xemKN: xemKN, thayXemKN: thayXemKN,
      sbDongBoTuWeb: sbDongBoTuWeb, doiWordSangPdf: doiWordSangPdf, guiMail: guiMail,
    };
    if (!fns[req.action]) throw new Error('Yêu cầu không hợp lệ.');
    out = { ok: true, data: fns[req.action].apply(null, req.args || []) };
  } catch (err) {
    const viTri = String((err && err.stack) || '').split('\n').filter(function (l) { return /at /.test(l); })[0] || '';
    out = { ok: false, error: String((err && err.message) || err) + (viTri ? ' [' + viTri.trim() + ' · bản ' + PHIEN_BAN + ']' : ' [bản ' + PHIEN_BAN + ']') };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function login(maHS, pin) {
  if (laThay_(maHS)) return loginThay_(maHS, pin);
  const hs = auth_(maHS, pin);
  try { dongBoNeuCan_(); } catch (e) { console.error(e); }
  let lua = null, tt = [];
  try { lua = lua_(hs); } catch (e) { console.error(e); }
  try { tt = tienTrinh_(hs.maHS); } catch (e) { console.error(e); }
  return { hs: hs, deBai: listDe_(hs), daNop: daNop_(hs.maHS), lua: lua, tienTrinh: tt, thongBao: thongBao_(tt) };
}

/* ---------- Writing / Speaking trọn vẹn (trang DeBai) ---------- */

function submitWriting(maHS, pin, maDe, baiViet, giayLam) {
  const hs = auth_(maHS, pin);
  const de = findDe_(maDe, hs);
  const full = laFull_(de.Phan);
  const de_ = full ? tachPhan_(de.NoiDung) : [norm_(de.NoiDung)];
  if (full && de_.length < 2) throw new Error('Đề Full cần 2 phần (Task 1, Task 2) cách nhau bằng dòng ---');
  const bai = (Array.isArray(baiViet) ? baiViet : [baiViet]).map(function (b) { return String(b || '').replace(/\r/g, ''); });
  if (!bai.some(function (b) { return b.trim(); })) throw new Error('Bài viết đang trống.');

  const now = new Date();
  const soTu = bai.map(countWords_);
  const ketQua = full ? soTu.map(function (n, k) { return 'T' + (k + 1) + ': ' + n + ' từ'; }).join(' · ') : soTu[0] + ' từ';
  const khoa = khoaCuaDe_(de.Khoa, hs);
  const doc = taoDoc_(tenFile_(de.MaDe, hs, now), norm_(de.Loai) + ' ' + norm_(de.Phan) + ' — ' + de.MaDe, [
    ['Học viên', hs.hoTen], ['Mã học sinh', hs.maHS], ['Khóa', khoa], ['Lớp', hs.lop], ['Mã đề', String(de.MaDe)], ['Chủ đề', norm_(de.ChuDe) || '—'],
    ['Nộp lúc', fmt_(now, 'HH:mm dd/MM/yyyy')], ['Số từ', ketQua], ['Thời gian làm', phutGiay_(giayLam)],
  ]);
  const body = doc.getBody();
  const tenTask = function (k) { return full ? 'Task ' + (k + 1) : norm_(de.Phan); };
  de_.forEach(function (noiDung, k) {
    const nhan = full ? tenTask(k) + ' — ' : '';
    h2_(body, nhan + 'Đề bài');
    if (k === 0) chenAnh_(body, de.HinhAnh);
    noiDung.split('\n').forEach(function (d) { nghieng_(body.appendParagraph(d), true); });
    h2_(body, nhan + 'Bài làm (' + (soTu[k] || 0) + ' từ)');
    const doan = String(bai[k] || '').split(/\n+/).filter(function (x) { return x.trim(); });
    if (!doan.length) nghieng_(body.appendParagraph('(bỏ trống)'), false);
    doan.forEach(function (x) { nghieng_(body.appendParagraph(x.trim()).setLineSpacing(1.5), false); });
  });
  h2_(body, 'Nhận xét của giáo viên');
  de_.forEach(function (_, k) {
    nghieng_(body.appendParagraph((full ? tenTask(k) + ':   ' : '') + (tenTask(k) === 'Task 1' ? 'TA' : 'TR') +
      ' __   CC __   LR __   GRA __   →   Overall __'), false);
  });
  body.appendParagraph('');
  doc.saveAndClose();
  DriveApp.getFileById(doc.getId()).moveTo(folderNop_(khoa, hs.lop, 'Writing'));

  ghiBaiNop_({ ThoiGianNop: now, MaHS: hs.maHS, HoTen: hs.hoTen, Lop: hs.lop, Khoa: khoa, MaDe: String(de.MaDe),
    Loai: norm_(de.Loai), Phan: norm_(de.Phan), SoTu_ThoiLuong: ketQua, ThoiGianLam: phutGiay_(giayLam),
    LinkBai: link_(doc.getUrl(), 'Mở bài viết'), TrangThai: 'Chưa chấm' });
  return { ok: true, soTu: soTu.reduce(function (a, b) { return a + b; }, 0), ketQua: ketQua };
}

/** Speaking Full: từng Part tải lên trước bằng uploadAudioDe, rồi gọi hàm này để tạo Docs + ghi BaiNop */
function uploadAudioDe(maHS, pin, maDe, idx, base64, mimeType) {
  const hs = auth_(maHS, pin);
  const de = findDe_(maDe, hs);
  const ten = tenFile_(de.MaDe, hs, new Date()) + ' - Part ' + (Number(idx) + 1);
  const file = luuGhiAm_(base64, mimeType, folderNop_(khoaCuaDe_(de.Khoa, hs), hs.lop, 'Speaking'), ten);
  return { url: file.getUrl() };
}

function submitSpeakingFull(maHS, pin, maDe, parts, giayLam) {
  const hs = auth_(maHS, pin);
  const de = findDe_(maDe, hs);
  const de_ = tachPhan_(de.NoiDung);
  parts = parts || [];
  if (!parts.some(function (x) { return x && x.url; })) throw new Error('Chưa có phần ghi âm nào.');
  const now = new Date();
  const khoa = khoaCuaDe_(de.Khoa, hs);
  const ketQua = de_.map(function (_, k) {
    return 'P' + (k + 1) + ': ' + (parts[k] && parts[k].url ? phutGiay_(parts[k].sec) : 'bỏ trống');
  }).join(' · ');
  const doc = taoDoc_(tenFile_(de.MaDe, hs, now), 'Speaking Full — ' + de.MaDe, [
    ['Học viên', hs.hoTen], ['Mã học sinh', hs.maHS], ['Khóa', khoa], ['Lớp', hs.lop], ['Mã đề', String(de.MaDe)], ['Chủ đề', norm_(de.ChuDe) || '—'],
    ['Nộp lúc', fmt_(now, 'HH:mm dd/MM/yyyy')], ['Thời lượng', ketQua],
  ]);
  const body = doc.getBody();
  de_.forEach(function (noiDung, k) {
    h2_(body, 'Part ' + (k + 1));
    noiDung.split('\n').forEach(function (d) { nghieng_(body.appendParagraph(d), true); });
    const pt = parts[k];
    const p = body.appendParagraph(pt && pt.url ? '🎧 Nghe Part ' + (k + 1) + ' (' + phutGiay_(pt.sec) + ')' : '(chưa ghi âm)');
    nghieng_(p, false);
    if (pt && pt.url) p.setLinkUrl(pt.url);
    nghieng_(body.appendParagraph('Nhận xét: '), false);
  });
  h2_(body, 'Nhận xét của giáo viên');
  nghieng_(body.appendParagraph('FC __   LR __   GRA __   P __   →   Overall __'), false);
  body.appendParagraph('');
  doc.saveAndClose();
  DriveApp.getFileById(doc.getId()).moveTo(folderNop_(khoa, hs.lop, 'Speaking'));

  ghiBaiNop_({ ThoiGianNop: now, MaHS: hs.maHS, HoTen: hs.hoTen, Lop: hs.lop, Khoa: khoa, MaDe: String(de.MaDe),
    Loai: 'Speaking', Phan: 'Full', SoTu_ThoiLuong: ketQua, ThoiGianLam: phutGiay_(giayLam),
    LinkBai: link_(doc.getUrl(), 'Mở bài nói'), TrangThai: 'Chưa chấm' });
  return { ok: true, ketQua: ketQua };
}

function submitSpeaking(maHS, pin, maDe, base64, mimeType, giayNoi) {
  const hs = auth_(maHS, pin);
  const de = findDe_(maDe, hs);
  const khoa = khoaCuaDe_(de.Khoa, hs);
  const now = new Date();
  const file = luuGhiAm_(base64, mimeType, folderNop_(khoa, hs.lop, 'Speaking'), tenFile_(de.MaDe, hs, now));
  file.setDescription(hs.hoTen + ' · ' + hs.maHS + ' · ' + de.MaDe + ' (' + de.Loai + ' ' + de.Phan + ')');
  ghiBaiNop_({ ThoiGianNop: now, MaHS: hs.maHS, HoTen: hs.hoTen, Lop: hs.lop, Khoa: khoa, MaDe: String(de.MaDe),
    Loai: norm_(de.Loai), Phan: norm_(de.Phan), SoTu_ThoiLuong: phutGiay_(giayNoi) + ' ghi âm',
    LinkBai: link_(file.getUrl(), 'Nghe bài nói'), TrangThai: 'Chưa chấm' });
  return { ok: true, ketQua: phutGiay_(giayNoi) + ' ghi âm' };
}

/* ---------- Bài tập (file trong kho đề) ---------- */

function getBaiTap(maHS, pin, maDe) {
  const hs = auth_(maHS, pin);
  const bt = findBaiTap_(maDe, hs);
  return { maDe: bt.maDe, ten: bt.ten, khoa: bt.khoa, items: bt.items.map(publicQ_) };
}

function uploadAudio(maHS, pin, maDe, idx, base64, mimeType) {
  const hs = auth_(maHS, pin);
  const bt = findBaiTap_(maDe, hs);
  const ten = tenFile_(bt.maDe, hs, new Date()) + ' - cau ' + (Number(idx) + 1);
  const file = luuGhiAm_(base64, mimeType, getSubFolder_(folderNop_(bt.khoa, hs.lop, 'Bài tập'), 'Ghi âm'), ten);
  return { url: file.getUrl() };
}

function submitBaiTap(maHS, pin, maDe, answers, giayLam) {
  const hs = auth_(maHS, pin);
  const bt = findBaiTap_(maDe, hs);
  answers = answers || [];
  const now = new Date();

  let tong = 0, toiDa = 0, choCham = 0, so = 0;
  const ketQua = bt.items.map(function (it, i) {
    if (it.t === 'note') return null;
    so++;
    const r = cham_(it, answers[i]);
    r.so = so;
    if (r.trangThai === 'cho-cham') choCham++; else { tong += r.diem; toiDa += r.toiDa; }
    return r;
  });
  tong = Math.round(tong * 100) / 100;

  const tomTat = (toiDa ? tong + '/' + toiDa + ' điểm' : '') + (choCham ? (toiDa ? ' + ' : '') + choCham + ' phần thầy chấm' : '');
  const doc = taoDoc_(tenFile_(bt.maDe, hs, now), bt.ten + ' — ' + bt.maDe, [
    ['Học viên', hs.hoTen], ['Mã học sinh', hs.maHS], ['Khóa', bt.khoa], ['Lớp', hs.lop], ['Mã đề', bt.maDe],
    ['Nộp lúc', fmt_(now, 'HH:mm dd/MM/yyyy')], ['Thời gian làm', phutGiay_(giayLam)], ['Kết quả tự chấm', tomTat || '—'],
  ]);
  const body = doc.getBody();
  bt.items.forEach(function (it, i) {
    if (it.t === 'note') {
      const p = body.appendParagraph(it.q);
      p.setHeading(DocumentApp.ParagraphHeading.HEADING3);
      return;
    }
    const r = ketQua[i];
    const dau = r.trangThai === 'dung' ? '✓' : r.trangThai === 'sai' ? '✗' : r.trangThai === 'mot-phan' ? '◐' : '✎';
    const tieuDe = body.appendParagraph(dau + ' Câu ' + r.so + ' · ' + TEN_DANG[it.t] +
      (r.trangThai === 'cho-cham' ? ' · thầy chấm' : ' · ' + r.diem + '/' + r.toiDa));
    tieuDe.setHeading(DocumentApp.ParagraphHeading.HEADING4);
    chenAnh_(body, it.img);
    const de = it.t === 'match' ? it.left.join('  |  ') : it.q;
    if (de) nghieng_(body.appendParagraph(de), true);
    if (it.t === 'write' || it.t === 'speak') {
      if (it.t === 'write') {
        String(r.cuaEm || '').split(/\n+/).filter(Boolean).forEach(function (p) {
          nghieng_(body.appendParagraph(p).setLineSpacing(1.5), false);
        });
        if (!r.cuaEm) nghieng_(body.appendParagraph('(bỏ trống)'), false);
      } else {
        const p = body.appendParagraph(r.url ? '🎧 Nghe bài nói (' + phutGiay_(r.giay) + ')' : '(chưa ghi âm)');
        nghieng_(p, false);
        if (r.url) p.setLinkUrl(r.url);
      }
      nghieng_(body.appendParagraph('Nhận xét: '), false);
    } else {
      nghieng_(body.appendParagraph('Em trả lời: ' + (r.cuaEm || '(bỏ trống)')), false);
      if (r.trangThai !== 'dung') nghieng_(body.appendParagraph('Đáp án: ' + r.dapAn), false);
      if (r.giaiThich) nghieng_(body.appendParagraph('Giải thích: ' + r.giaiThich), false);
    }
  });
  h2_(body, 'Nhận xét của giáo viên');
  body.appendParagraph('');
  doc.saveAndClose();
  DriveApp.getFileById(doc.getId()).moveTo(folderNop_(bt.khoa, hs.lop, 'Bài tập'));

  ghiBaiNop_({ ThoiGianNop: now, MaHS: hs.maHS, HoTen: hs.hoTen, Lop: hs.lop, Khoa: bt.khoa, MaDe: bt.maDe,
    Loai: 'Bài tập', Phan: bt.ten, SoTu_ThoiLuong: tomTat, ThoiGianLam: phutGiay_(giayLam),
    LinkBai: link_(doc.getUrl(), 'Mở bài làm'), TrangThai: choCham ? 'Chưa chấm' : 'Đã chấm',
    Diem: choCham ? '' : tong + '/' + toiDa });

  return {
    tong: tong, toiDa: toiDa, choCham: choCham, ketQuaText: tomTat,
    ketQua: ketQua.map(function (r) {
      return r && { trangThai: r.trangThai, diem: r.diem, toiDa: r.toiDa, dapAn: r.dapAn, giaiThich: r.giaiThich,
        dungTung: r.dungTung, dungIdx: r.dungIdx };
    }),
  };
}

