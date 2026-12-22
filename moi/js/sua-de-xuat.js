// Ô chữa bài theo kiểu "Đề xuất" (Suggesting) của Google Docs.
// Thầy gõ / xóa thẳng trong bài: chữ gốc của học viên không mất mà bị bọc <del> (gạch đỏ);
// chữ thầy gõ nằm trong <ins> (xanh); xóa chữ của chính thầy thì xóa hẳn.
// Nhận xét: bôi đen → bọc <span class="nx-vung" data-nx="số">.
// Hoàn tác: Ctrl+Z / Ctrl+Y (Mac: Cmd+Z / Cmd+Shift+Z), tự giữ lịch sử vì trình duyệt không theo được các thay đổi ở đây.

const ZW = '​';

function trongThe(node, el, tag) {
  for (let n = node; n && n !== el; n = n.parentNode) if (n.nodeType === 1 && n.tagName === tag) return n;
  return null;
}
/** Các đoạn chữ nằm trong vùng chọn: [{ node, a, b }] */
function doanChu(el, r) {
  const out = [];
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode;
    if (!r.intersectsNode(n)) continue;
    const a = n === r.startContainer ? r.startOffset : 0, b = n === r.endContainer ? r.endOffset : n.data.length;
    if (b > a) out.push({ node: n, a, b });
  }
  return out;
}
/** Tách rồi bọc từng đoạn chữ trong vùng bằng hàm boc(t) */
function moiDoan(el, r, boc) {
  doanChu(el, r).forEach(({ node, a, b }) => {
    let t = node;
    if (b < t.data.length) t.splitText(b);
    if (a > 0) t = t.splitText(a);
    boc(t);
  });
}

const TOI_DA = 200; // số bước hoàn tác giữ lại

/** lichSu: { lui: [], toi: [] } do nơi gọi giữ, để đổi qua lại giữa các đề vẫn hoàn tác được */
export function taoBoSua(el, { khiDoi, lichSu = { lui: [], toi: [] } } = {}) {
  el.contentEditable = 'true';
  el.spellcheck = false;
  el.classList.add('bo-sua');
  const bao = () => { donDep(); if (khiDoi) khiDoi(); };

  /* ----- Lịch sử hoàn tác: mỗi bước là { html, con } chụp TRƯỚC khi sửa ----- */
  let nhom = '', luc = 0;
  /** Vị trí con trỏ tính bằng số chữ từ đầu bài (không đếm ký tự ZW) */
  function viTriCon() {
    const s = getSelection(); if (!s.rangeCount || !el.contains(s.anchorNode)) return null;
    const g = s.getRangeAt(0), r = document.createRange();
    r.setStart(el, 0); r.setEnd(g.endContainer, g.endOffset);
    return r.toString().replaceAll(ZW, '').length;
  }
  function datViTri(so) {
    if (so == null) return;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let con = so, t = null;
    while (w.nextNode()) { t = w.currentNode; if (con <= t.data.length) break; con -= t.data.length; }
    if (!t) return;
    const r = document.createRange(); r.setStart(t, Math.min(con, t.data.length)); r.collapse(true); datCon(r);
  }
  /** Gọi trước mỗi lần sửa. Gõ / xóa liền tay cùng loại (dưới 1 giây) gộp thành một bước. */
  function ghi(loai = '', con = viTriCon()) {
    const nay = Date.now(), lien = loai && loai === nhom && nay - luc < 1000;
    nhom = loai; luc = nay;
    if (lien) return;
    lichSu.lui.push({ html: layHtml(), con });
    if (lichSu.lui.length > TOI_DA) lichSu.lui.shift();
    lichSu.toi.length = 0;
  }
  function xoaLichSu() { lichSu.lui.length = 0; lichSu.toi.length = 0; nhom = ''; }
  function quay(tu, sang) {
    const nay = layHtml(); let b = tu.pop();
    while (b && b.html === nay) b = tu.pop(); // bước không đổi gì (VD bộ gõ bị hủy giữa chừng)
    nhom = '';
    if (!b) return;
    sang.push({ html: nay, con: viTriCon() });
    el.innerHTML = b.html; // chính HTML của ô này đã chụp lại
    datViTri(b.con);
    if (khiDoi) khiDoi(true);
  }
  const hoanTac = () => quay(lichSu.lui, lichSu.toi), lamLai = () => quay(lichSu.toi, lichSu.lui);

  function datCon(r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  function moc() { const m = document.createElement('span'); m.className = 'moc'; return m; }

  /** Xóa vùng: chữ gốc → gạch; chữ thầy gõ → xóa hẳn. Con trỏ về đầu (lùi) hoặc cuối (tới) vùng. */
  function xoaVung(r, lui) {
    const m = moc(), r2 = r.cloneRange(); r2.collapse(lui); r2.insertNode(m);
    moiDoan(el, r, (t) => {
      if (trongThe(t, el, 'INS')) { t.remove(); return; }
      if (trongThe(t, el, 'DEL')) return;
      const d = document.createElement('del'); t.replaceWith(d); d.append(t);
    });
    // con trỏ: ra ngoài thẻ <del> vừa tạo cạnh mốc
    const r3 = document.createRange();
    const del = trongThe(m, el, 'DEL');
    if (del) { if (lui) r3.setStartBefore(del); else r3.setStartAfter(del); } else r3.setStartBefore(m);
    r3.collapse(true);
    m.remove(); datCon(r3);
  }

  /** Chèn chữ thầy gõ vào chỗ con trỏ (trong <ins> sẵn có, hoặc tạo <ins> mới) */
  function chen(chu) {
    const s = getSelection(); if (!s.rangeCount) return;
    let r = s.getRangeAt(0);
    if (!el.contains(r.startContainer)) return;
    if (!r.collapsed) { xoaVung(r, false); r = getSelection().getRangeAt(0); }
    const ins = trongThe(r.startContainer, el, 'INS');
    if (ins) {
      if (r.startContainer.nodeType === 3) {
        const t = r.startContainer, o = r.startOffset;
        t.insertData(o, chu); r.setStart(t, o + chu.length); r.collapse(true); datCon(r); return;
      }
      const t = document.createTextNode(chu); r.insertNode(t);
      const r2 = document.createRange(); r2.setStart(t, t.data.length); r2.collapse(true); datCon(r2); return;
    }
    const del = trongThe(r.startContainer, el, 'DEL');
    if (del) { r.setStartAfter(del); r.collapse(true); }
    // ngay trước chữ bị gạch: chữ sửa đứng sau phần bị gạch (đọc tự nhiên: ~~were~~ was)
    for (;;) {
      const sau = r.startContainer.nodeType === 3 ? (r.startOffset === r.startContainer.data.length ? r.startContainer.nextSibling : null) : r.startContainer.childNodes[r.startOffset];
      if (sau && sau.nodeType === 1 && sau.tagName === 'DEL') { r.setStartAfter(sau); r.collapse(true); } else break;
    }
    // ngay sau một <ins>: nối tiếp vào đó
    const truoc = r.startContainer.nodeType === 3 ? (r.startOffset === 0 ? r.startContainer.previousSibling : null) : r.startContainer.childNodes[r.startOffset - 1];
    if (truoc && truoc.nodeType === 1 && truoc.tagName === 'INS') {
      const t = truoc.lastChild && truoc.lastChild.nodeType === 3 ? truoc.lastChild : truoc.appendChild(document.createTextNode(''));
      t.appendData(chu); const r2 = document.createRange(); r2.setStart(t, t.data.length); r2.collapse(true); datCon(r2); return;
    }
    const moi = document.createElement('ins'), t = document.createTextNode(chu);
    moi.append(t); r.insertNode(moi);
    const r2 = document.createRange(); r2.setStart(t, t.data.length); r2.collapse(true); datCon(r2);
  }

  el.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const p = e.key.toLowerCase(); if (p !== 'z' && p !== 'y') return;
    e.preventDefault();
    const lam = p === 'y' || e.shiftKey ? lamLai : hoanTac;
    if (e.isComposing) { el.blur(); el.focus(); setTimeout(lam, 0); } else lam(); // đang gõ dở một từ: chốt từ đó trước
  });
  el.addEventListener('beforeinput', (e) => {
    const k = e.inputType;
    if (k === 'historyUndo' || k === 'historyRedo') { e.preventDefault(); if (k === 'historyUndo') hoanTac(); else lamLai(); return; } // menu Sửa của trình duyệt
    if (k === 'insertCompositionText') return; // bộ gõ tiếng Việt (macOS): để trình duyệt tự gõ trong <ins> đã chuẩn bị
    if (k.startsWith('insert')) {
      e.preventDefault();
      if (k === 'insertParagraph' || k === 'insertLineBreak' || k === 'insertFromDrop') return;
      const chu = e.data != null ? e.data : (e.dataTransfer ? e.dataTransfer.getData('text/plain') : '');
      if (chu) {
        const s = getSelection();
        ghi(k === 'insertText' && s.isCollapsed ? 'go' : '');
        chen(chu.replace(/\s*\n+\s*/g, ' ')); bao();
      }
      return;
    }
    if (k.startsWith('delete')) {
      e.preventDefault();
      const s = getSelection(); if (!s.rangeCount) return;
      const lui = !/Forward/.test(k);
      const con = viTriCon(), le = s.isCollapsed;
      if (s.isCollapsed) s.modify('extend', lui ? 'backward' : 'forward', /Word/.test(k) ? 'word' : /Line|Soft|Hard/.test(k) ? 'lineboundary' : 'character');
      if (s.isCollapsed) return;
      // xóa từng ký tự trong chữ thầy gõ tính chung với gõ (bộ gõ tiếng Việt trên Windows xóa rồi gõ lại liên tục)
      ghi(!le ? '' : trongThe(s.anchorNode, el, 'INS') ? 'go' : 'xoa', con);
      xoaVung(s.getRangeAt(0), lui); bao();
      return;
    }
    e.preventDefault(); // định dạng của trình duyệt: không dùng
  });
  el.addEventListener('compositionstart', () => {
    const s = getSelection(); if (!s.rangeCount) return;
    ghi(s.isCollapsed ? 'go' : '');
    if (!s.isCollapsed) xoaVung(s.getRangeAt(0), false);
    const r = getSelection().getRangeAt(0);
    if (trongThe(r.startContainer, el, 'INS')) return;
    const del = trongThe(r.startContainer, el, 'DEL'); if (del) { r.setStartAfter(del); r.collapse(true); }
    const moi = document.createElement('ins'), t = document.createTextNode(ZW);
    moi.append(t); r.insertNode(moi);
    const r2 = document.createRange(); r2.setStart(t, 1); r2.collapse(true); datCon(r2);
  });
  el.addEventListener('compositionend', () => setTimeout(bao, 0));
  el.addEventListener('drop', (e) => e.preventDefault());

  function donDep() {
    el.querySelectorAll('ins, del').forEach((x) => {
      x.childNodes.forEach((c) => { if (c.nodeType === 3 && c.data.includes(ZW) && c.data.length > 1) c.data = c.data.replaceAll(ZW, ''); });
      if (!x.textContent.replaceAll(ZW, '') && !(getSelection().rangeCount && x.contains(getSelection().anchorNode))) x.remove();
    });
    // gộp các thẻ cùng loại nằm sát nhau
    el.querySelectorAll('ins + ins, del + del').forEach((x) => { const t = x.previousSibling; if (t && t.tagName === x.tagName) { t.append(...x.childNodes); x.remove(); } });
  }

  /** HTML gọn để lưu: chỉ p, ins, del, span nhận xét */
  function layHtml() {
    const c = el.cloneNode(true);
    c.querySelectorAll('.moc').forEach((m) => m.remove());
    const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); const ds = [];
    while (w.nextNode()) ds.push(w.currentNode);
    ds.forEach((t) => { if (t.data.includes(ZW)) t.data = t.data.replaceAll(ZW, ''); });
    c.querySelectorAll('ins, del').forEach((x) => { if (!x.textContent) x.remove(); });
    c.querySelectorAll('[data-nhan]').forEach((x) => { x.removeAttribute('data-nhan'); x.classList.remove('loi-doan'); if (!x.className) x.removeAttribute('class'); }); // chữ nhãn chỉ để hiện, không lưu
    return c.innerHTML;
  }

  return {
    /** Chụp lại trước một thay đổi làm từ bên ngoài (đổi nhãn lỗi), để Ctrl+Z lùi được */
    ghi: () => ghi(),
    /** Bỏ một chỗ sửa (cụm ins / del): chữ gốc hết gạch, chữ thầy gõ bị xóa */
    boCho(cum) {
      if (!cum.length || !cum.every((x) => el.contains(x))) return;
      ghi();
      cum.forEach((x) => { if (x.tagName === 'DEL') x.replaceWith(...x.childNodes); else x.remove(); });
      el.normalize();
      if (khiDoi) khiDoi(true);
    },
    /** Bọc vùng đang bôi đen bằng nhận xét số id. Trả false nếu không có vùng. */
    gopY(id) {
      const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return false;
      const r = s.getRangeAt(0); if (!el.contains(r.commonAncestorContainer)) return false;
      let co = false;
      moiDoan(el, r, (t) => { const sp = document.createElement('span'); sp.className = 'nx-vung'; sp.dataset.nx = String(id); t.replaceWith(sp); sp.append(t); co = true; });
      s.removeAllRanges();
      xoaLichSu(); // khung nhận xét nằm ngoài ô này: không lùi qua lúc thêm / xóa nhận xét, tránh lệch nhau
      if (khiDoi) khiDoi();
      return co;
    },
    boGopY(id) { el.querySelectorAll('.nx-vung[data-nx="' + id + '"]').forEach((sp) => sp.replaceWith(...sp.childNodes)); el.normalize(); xoaLichSu(); if (khiDoi) khiDoi(); },
    html: layHtml,
    soCho() { return { sua: el.querySelectorAll('ins').length, gach: el.querySelectorAll('del').length }; },
  };
}
