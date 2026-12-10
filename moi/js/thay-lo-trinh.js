// Trang thầy · Nội dung buổi học: ô nội dung trong bảng buổi của lớp, hộp sửa (sửa · chèn · đổi chỗ · bỏ),
// và trang lộ trình mẫu của từng khóa (#/thay/lo-trinh/<khóa>). Quyền sửa do máy chủ kiểm (chỉ thầy).
import { h, bao, hoi } from './giao-dien.js';
import { layLoTrinh, luuLoTrinh, layMaBaiVeNha } from './sb.js';
import { KHOA } from './cau-hinh.js';
import { docMa, sua, chen, bo, doiCho, dichChuyen, ganBai, laRong, KHOA_MA } from './lo-trinh.js';

const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
const ten = (x) => [(x.ma || []).join(' + '), x.ten].filter(Boolean).join(' · ') || (x.kt ? 'Kiểm tra' : 'buổi trống');

/** Ô "Nội dung" của một buổi */
export function oNoiDung(x, bai, khiSua, soBuoi) {
  return h('div', { class: 'nd-o' },
    h('div', { class: 'nd-chu' },
      laRong(x) ? h('span', { class: 'mo' }, 'Chưa có nội dung') : [
        (x.ma || []).map((m) => h('span', { class: 'nd-ma' }, m)), x.kt ? h('span', { class: 'chip do' }, 'Kiểm tra') : null, x.ten ? h('span', null, x.ten) : null],
      bai && bai.length ? h('span', { class: 'nd-bai' }, 'Bài về nhà: ' + bai.join(', ')) : null),
    h('button', { type: 'button', class: 'nut nho', 'aria-label': 'Sửa nội dung buổi ' + soBuoi, onclick: khiSua }, 'Sửa'));
}

/**
 * Hộp sửa nội dung một buổi.
 * { ds, i, soBuoi (số buổi của lớp; trống = lộ trình mẫu), tenBuoi(i) → "Buổi 18, Thứ Ba 12/01", khoa, dsBai, luu(dsMoi, themBuoi) }
 */
export function moSuaNoiDung({ ds, i, soBuoi, tenBuoi, khoa, dsBai, luu }) {
  const x = ds[i] || { ma: [], ten: '' }, rong = laRong(x);
  let kieu = 'sua';
  const ma = h('input', { id: 'nd-ma', autocomplete: 'off', spellcheck: 'false', placeholder: 'VD W01' });
  const chu = h('input', { id: 'nd-ten', maxlength: '200', autocomplete: 'off', placeholder: 'VD Task 1 · Making comparisons' });
  const kt = h('input', { id: 'nd-kt', type: 'checkbox' });
  const hw = h('input', { id: 'nd-hw', autocomplete: 'off', spellcheck: 'false', placeholder: 'Mã đề, cách nhau dấu phẩy' });
  const tuNhan = h('p', { class: 'mo', style: 'margin:0' });
  const n = Math.max(ds.length, soBuoi || 0);
  const voi = h('select', { id: 'nd-voi' }, Array.from({ length: n }, (_, k) => (k === i ? null : h('option', { value: k }, 'Buổi ' + (k + 1) + ' · ' + ten(ds[k] || {})))));
  const them = h('input', { type: 'checkbox', id: 'nd-them', checked: true });
  const khungThem = h('label', { class: 'o-chon', hidden: true }, them, h('span'));
  const ketQua = h('div', { class: 'xem-doi', 'aria-live': 'polite' });
  const loiE = h('p', { class: 'loi', role: 'alert', hidden: true });

  /** Ô nhập → { x } hoặc { loi } */
  const docO = () => {
    const m = docMa(ma.value);
    if (m.sai.length) return { loi: 'Mã "' + m.sai[0] + '" chưa đúng. Mã gồm chữ kỹ năng (L, R, W, S, G, P, V) và số, VD W01.' };
    const bai = [...new Set(hw.value.toUpperCase().split(/[\s,;]+/).filter(Boolean))], la = dsBai ? bai.find((b) => !dsBai.includes(b)) : null;
    if (la) return { loi: 'Không thấy bài về nhà "' + la + '" trong khóa này. Thầy xem lại mã ở Test bank nhé.' };
    return { x: { ma: m.ma, ten: chu.value.trim(), ...(kt.checked ? { kt: true } : {}), ...(bai.length ? { hw: bai } : {}) } };
  };
  const moi = () => {
    if (kieu === 'bo') return { ds: bo(ds, i) };
    if (kieu === 'doi') return { ds: doiCho(ds, i, Number(voi.value)) };
    const o = docO();
    if (o.loi) return o;
    if (kieu === 'chen' && laRong(o.x)) return { loi: 'Thầy ghi nội dung của buổi chèn thêm nhé, VD Ôn tập.' };
    return { ds: kieu === 'chen' ? chen(ds, i, o.x) : sua(ds, i, o.x), x: o.x };
  };
  const khungNhap = h('div', { class: 'nd-nhap' },
    h('div', { class: 'o' }, h('label', { for: 'nd-ma' }, 'Mã bài'), ma),
    h('div', { class: 'o' }, h('label', { for: 'nd-ten' }, 'Nội dung'), chu),
    h('label', { class: 'o-chon rong' }, kt, 'Đây là buổi kiểm tra'),
    h('p', { class: 'mo rong', style: 'margin:0' }, 'Số trong mã là buổi của riêng kỹ năng đó. Hai bài một buổi thì ghi W01, R02. Buổi ôn tập, kiểm tra thì để trống mã.'),
    dsBai ? h('div', { class: 'o rong' }, h('label', { for: 'nd-hw' }, 'Gắn thêm bài về nhà khác (không bắt buộc)'), hw) : null,
    dsBai ? h('div', { class: 'rong' }, tuNhan) : null);
  const khungVoi = h('div', { class: 'o' }, h('label', { for: 'nd-voi' }, 'Đổi chỗ với'), voi);

  const capNhat = () => {
    khungNhap.hidden = kieu !== 'sua' && kieu !== 'chen'; khungVoi.hidden = kieu !== 'doi';
    radio.forEach((r) => r.classList.toggle('chon', r.dataset.kieu === kieu));
    loiE.hidden = true; khungThem.hidden = true;
    const m = moi();
    if (dsBai) {
      const { ma: dsMa } = docMa(ma.value), b = dsMa.length ? ganBai([{ ma: dsMa }], dsBai, khoa).theoBuoi[0] : [];
      tuNhan.textContent = b.length ? 'Tự nhận theo mã: ' + b.join(', ') : dsMa.length ? 'Chưa có bài về nhà ' + KHOA_MA[khoa] + '-' + dsMa[0] + '-HW trong Test bank.' : '';
    }
    if (m.loi) { dat(ketQua, h('span', { class: 'mo' }, m.loi)); return; }
    const dc = dichChuyen(ds, m.ds).filter((d) => !(kieu === 'sua' && d.tu === i));
    const trung = m.x && (m.x.ma || []).find((k) => m.ds.some((y) => y !== m.x && (y.ma || []).includes(k)));
    const li = [];
    if (kieu === 'sua') li.push(m.x && JSON.stringify(m.x) !== JSON.stringify(x) ? 'Buổi ' + (i + 1) + ': ' + ten(x) + ' → ' + ten(m.x) + '.' : 'Chưa có gì thay đổi.', 'Các buổi khác giữ nguyên.');
    if (kieu === 'chen') li.push(tenBuoi(i) + ': ' + ten(m.x) + ' (mới).');
    if (kieu === 'bo') li.push('Bỏ "' + ten(x) + '".');
    dc.filter((d) => d.den != null).slice(0, 2).forEach((d) => li.push(ten(d.x) + ': buổi ' + (d.tu + 1) + ' → ' + tenBuoi(d.den).replace(/^Buổi/, 'buổi') + '.'));
    if (dc.filter((d) => d.den != null).length > 2) li.push('Và ' + (dc.filter((d) => d.den != null).length - 2) + ' nội dung sau đó cũng ' + (kieu === 'bo' ? 'dồn lên' : 'lùi xuống') + ' một buổi.');
    if (trung) li.push('Mã ' + trung + ' có ở hai buổi: bài về nhà sẽ đi với buổi sau.');
    if (soBuoi && m.ds.length > soBuoi && m.ds.length > ds.length) {
      khungThem.hidden = false;
      khungThem.lastChild.textContent = 'Tăng số buổi của lớp lên ' + m.ds.length + ' (nếu không, "' + ten(m.ds.at(-1)) + '" sẽ không có ngày học)';
    }
    dat(ketQua, h('b', null, 'Sau khi lưu:'), h('ul', null, li.map((t) => h('li', null, t))));
  };
  const nhan = (gt, t, phu) => h('label', { class: 'chon-doi', 'data-kieu': gt },
    h('input', { type: 'radio', name: 'nd-kieu', value: gt, checked: gt === kieu, onchange: () => {
      kieu = gt;
      const v = gt === 'chen' ? { ma: [], ten: '' } : x; // chèn: ô trống; sửa: nội dung đang có
      ma.value = (v.ma || []).join(', '); chu.value = v.ten || ''; kt.checked = !!v.kt; hw.value = (v.hw || []).join(', ');
      capNhat();
    } }), h('span', null, h('b', null, t), phu ? [h('br'), h('span', { class: 'phu' }, phu)] : null));
  const radio = [nhan('sua', 'Sửa nội dung buổi này'), nhan('chen', 'Chèn một buổi vào đây', 'VD ôn tập, kiểm tra, dạy lại. Nội dung từ buổi này lùi xuống một buổi.'),
    rong ? null : nhan('doi', 'Đổi chỗ với buổi khác'), i < ds.length ? nhan('bo', rong ? 'Bỏ chỗ trống này' : 'Bỏ nội dung này', 'Các nội dung sau dồn lên một buổi.') : null].filter(Boolean);
  ma.value = (x.ma || []).join(', '); chu.value = x.ten || ''; kt.checked = !!x.kt; hw.value = (x.hw || []).join(', ');
  [ma, chu, hw].forEach((o) => o.addEventListener('input', capNhat)); [kt, voi].forEach((o) => o.addEventListener('change', capNhat));

  const dong = () => { nen.remove(); document.removeEventListener('keydown', phim); };
  const phim = (e) => { if (e.key === 'Escape') dong(); };
  const nutLuu = h('button', { class: 'nut chinh', type: 'submit' }, 'Lưu');
  const nen = h('div', { class: 'hop-nen' },
    h('form', { class: 'hop hop-nghi hop-nd', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'nd-tieu', onsubmit: async (e) => {
      e.preventDefault();
      const m = moi();
      if (m.loi) { loiE.textContent = m.loi; loiE.hidden = false; return; }
      nutLuu.disabled = true; nutLuu.textContent = 'Đang lưu…';
      try { await luu(m.ds, !khungThem.hidden && them.checked ? m.ds.length : null); dong(); }
      catch (er) { loiE.textContent = er.message; loiE.hidden = false; nutLuu.disabled = false; nutLuu.textContent = 'Lưu'; }
    } },
      h('h2', { id: 'nd-tieu' }, 'Nội dung buổi ' + (i + 1)),
      h('p', { class: 'phu' }, tenBuoi(i).replace(/^Buổi \d+(, )?/, '') || 'Lộ trình mẫu ' + khoa),
      h('fieldset', { class: 'nhom-doi' }, h('legend', { class: 'an' }, 'Cách sửa'), radio),
      khungNhap, khungVoi, khungThem, ketQua, loiE,
      h('div', { class: 'hop-nut' }, h('button', { class: 'nut', type: 'button', onclick: dong }, 'Thôi'), nutLuu)));
  document.body.append(nen); document.addEventListener('keydown', phim);
  capNhat(); ma.focus();
}

/** Danh sách bài về nhà chưa gắn buổi nào (để thầy biết, không chặn gì) */
export function baiChuaGan(ds) {
  if (!ds.length) return null;
  return h('p', { class: 'phu', style: 'margin:0;font-size:14px' }, h('b', null, ds.length + ' bài về nhà chưa gắn buổi nào: '), ds.slice(0, 12).join(', ') + (ds.length > 12 ? '…' : '') + '. ',
    'Muốn gắn thì bấm Sửa ở buổi đó rồi ghi mã đề vào ô Gắn thêm.');
}

/* ===================== Lộ trình mẫu của một khóa ===================== */
export async function veLoTrinhMau(noi, khoaChon) {
  const khoa = KHOA.includes(khoaChon) ? khoaChon : 'Thắp lửa';
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải…'));
  let ds, bai;
  try { [ds, bai] = await Promise.all([layLoTrinh(khoa), layMaBaiVeNha(khoa)]); } catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  const luu = async (moi) => { await luuLoTrinh(khoa, moi); bao('Đã lưu lộ trình mẫu ' + khoa + '.', 3); ds = moi; ve(); };
  const mo = (i) => moSuaNoiDung({ ds, i, khoa, dsBai: bai, tenBuoi: (k) => 'Buổi ' + (k + 1), luu });
  const ve = () => {
    const g = ganBai(ds, bai, khoa);
    dat(noi,
      h('a', { href: '#/thay/lop', style: 'font-size:14px' }, '← My classes'),
      h('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:8px 0 14px' },
        h('h1', { class: 'tieu-de-trang', style: 'margin:0;flex:1 1 auto' }, 'Lộ trình mẫu ', h('span', { class: 'phu', style: 'font-size:20px' }, '· ' + ds.length + ' buổi')),
        h('div', { class: 'loc', role: 'group', 'aria-label': 'Chọn khóa' }, KHOA.map((k) => h('button', { type: 'button', 'aria-pressed': String(k === khoa), onclick: () => { location.hash = '#/thay/lo-trinh/' + encodeURIComponent(k); } }, k)))),
      h('p', { class: 'dai-den' }, h('b', null, 'Chỉ áp dụng cho lớp tạo sau.'), ' Lớp đang học giữ nội dung riêng, thầy sửa ở trang của lớp đó.'),
      h('div', { class: 'bang-khung' }, h('table', { class: 'bang bang-buoi' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Buổi'), h('th', { scope: 'col' }, 'Nội dung'))),
        h('tbody', null, ds.map((x, i) => h('tr', null, h('td', null, h('b', null, String(i + 1))), h('td', null, oNoiDung(x, g.theoBuoi[i], () => mo(i), i + 1))))))),
      h('div', { style: 'margin:12px 0' }, h('button', { class: 'nut', type: 'button', onclick: () => mo(ds.length) }, '+ Thêm buổi ' + (ds.length + 1))),
      baiChuaGan(g.chuaGan));
  };
  ve();
}

/** Chép lại lộ trình mẫu vào lớp (mất các chỗ đã sửa riêng) */
export async function layLaiMau(lop, luu) {
  if (!(await hoi({ tieuDe: 'Chép lại lộ trình mẫu?', noiDung: 'Nội dung các buổi của lớp ' + lop.ma + ' sẽ thay bằng lộ trình mẫu ' + lop.khoa + '. Những chỗ thầy đã sửa riêng cho lớp này sẽ mất. Ngày học và điểm danh giữ nguyên.', co: 'Chép lại' }))) return;
  try { await luu(await layLoTrinh(lop.khoa)); } catch (e) { bao(e.message, 6); }
}
