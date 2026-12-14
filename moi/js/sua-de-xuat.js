// Ô chữa bài theo kiểu "Đề xuất" (Suggesting) của Google Docs.
// Thầy gõ / xóa thẳng trong bài: chữ gốc của học viên không mất mà bị bọc <del> (gạch đỏ);
// chữ thầy gõ nằm trong <ins> (xanh); xóa chữ của chính thầy thì xóa hẳn.
// Nhận xét: bôi đen → bọc <span class="nx-vung" data-nx="số">.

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

export function taoBoSua(el, { khiDoi } = {}) {
  el.contentEditable = 'true';
  el.spellcheck = false;
  el.classList.add('bo-sua');
  const bao = () => { donDep(); if (khiDoi) khiDoi(); };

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

  el.addEventListener('beforeinput', (e) => {
    const k = e.inputType;
    if (k === 'insertCompositionText') return; // bộ gõ tiếng Việt (macOS): để trình duyệt tự gõ trong <ins> đã chuẩn bị
    if (k.startsWith('insert')) {
      e.preventDefault();
      if (k === 'insertParagraph' || k === 'insertLineBreak' || k === 'insertFromDrop') return;
      const chu = e.data != null ? e.data : (e.dataTransfer ? e.dataTransfer.getData('text/plain') : '');
      if (chu) { chen(chu.replace(/\s*\n+\s*/g, ' ')); bao(); }
      return;
    }
    if (k.startsWith('delete')) {
      e.preventDefault();
      const s = getSelection(); if (!s.rangeCount) return;
      const lui = !/Forward/.test(k);
      if (s.isCollapsed) s.modify('extend', lui ? 'backward' : 'forward', /Word/.test(k) ? 'word' : /Line|Soft|Hard/.test(k) ? 'lineboundary' : 'character');
      if (s.isCollapsed) return;
      xoaVung(s.getRangeAt(0), lui); bao();
      return;
    }
    e.preventDefault(); // định dạng, hoàn tác của trình duyệt: không dùng
  });
  el.addEventListener('compositionstart', () => {
    const s = getSelection(); if (!s.rangeCount) return;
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

  return {
    /** Bọc vùng đang bôi đen bằng nhận xét số id. Trả false nếu không có vùng. */
    gopY(id) {
      const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return false;
      const r = s.getRangeAt(0); if (!el.contains(r.commonAncestorContainer)) return false;
      let co = false;
      moiDoan(el, r, (t) => { const sp = document.createElement('span'); sp.className = 'nx-vung'; sp.dataset.nx = String(id); t.replaceWith(sp); sp.append(t); co = true; });
      s.removeAllRanges();
      if (khiDoi) khiDoi();
      return co;
    },
    boGopY(id) { el.querySelectorAll('.nx-vung[data-nx="' + id + '"]').forEach((sp) => sp.replaceWith(...sp.childNodes)); el.normalize(); if (khiDoi) khiDoi(); },
    /** HTML gọn để lưu: chỉ p, ins, del, span nhận xét */
    html() {
      const c = el.cloneNode(true);
      c.querySelectorAll('.moc').forEach((m) => m.remove());
      const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); const ds = [];
      while (w.nextNode()) ds.push(w.currentNode);
      ds.forEach((t) => { if (t.data.includes(ZW)) t.data = t.data.replaceAll(ZW, ''); });
      c.querySelectorAll('ins, del').forEach((x) => { if (!x.textContent) x.remove(); });
      c.querySelectorAll('[data-nhan]').forEach((x) => { x.removeAttribute('data-nhan'); x.classList.remove('loi-doan'); if (!x.className) x.removeAttribute('class'); }); // chữ nhãn chỉ để hiện, không lưu
      return c.innerHTML;
    },
    soCho() { return { sua: el.querySelectorAll('ins').length, gach: el.querySelectorAll('del').length }; },
  };
}
