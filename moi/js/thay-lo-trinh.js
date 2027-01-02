// Trang thầy · Nội dung buổi học: ô nội dung trong bảng buổi của lớp, hộp sửa (sửa · chèn · đổi chỗ · bỏ),
// và tab Roadmap: lộ trình chung của từng khóa (#/thay/lo-trinh/<khóa>). Lớp dùng chung lộ trình của khóa, trừ lớp được tách riêng. Quyền sửa do máy chủ kiểm (chỉ thầy).
import { h, bao, hoi } from './giao-dien.js';
import { layLoTrinh, luuLoTrinh, layMaBaiVeNha, layLopCuaKhoa } from './sb.js';
import { xepBuoi, homNay } from './thay-lop.js';
import { KHOA } from './cau-hinh.js';
import { docMa, sua, chen, bo, doiCho, dichChuyen, ganBai, laRong, laModRong, nhomModule, KHOA_MA } from './lo-trinh.js';

const dat = (el, ...con) => el.replaceChildren(...con.flat(Infinity).filter((x) => x != null && x !== false));
const ten = (x) => [(x.ma || []).join(' + '), x.ten].filter(Boolean).join(' · ') || (x.kt ? 'Kiểm tra' : 'buổi trống');

/** Ô "Nội dung" của một buổi */
export function oNoiDung(x, bai, khiSua, soBuoi) {
  return h('div', { class: 'nd-o' },
    h('div', { class: 'nd-chu' },
      laRong(x) ? h('span', { class: 'mo' }, 'Chưa có nội dung') : [
        laModRong(x.mod) ? null : h('span', { class: 'nd-mod' }, 'Mở đầu module ' + x.mod.ten),
        (x.ma || []).map((m) => h('span', { class: 'nd-ma' }, m)), x.kt ? h('span', { class: 'chip do' }, 'Kiểm tra') : null, x.ten ? h('span', null, x.ten) : null,
        x.mo ? h('span', { class: 'nd-mo' }, x.mo) : null],
      bai && bai.length ? h('span', { class: 'nd-bai' }, 'Bài về nhà: ' + bai.join(', ')) : null),
    h('button', { type: 'button', class: 'nut nho', 'aria-label': 'Sửa nội dung buổi ' + soBuoi, onclick: khiSua }, 'Sửa'));
}

/**
 * Hộp sửa nội dung một buổi.
 * { ds, i, soBuoi (số buổi của lớp; trống = lộ trình chung), tenBuoi(i) → "Buổi 18, Thứ Ba 12/01", khoa, dsBai, luu(dsMoi, themBuoi, caKhoa),
 *   chonCho: { ma, lop } khi sửa từ một lớp dùng chung: hỏi áp dụng cho cả khóa hay chỉ lớp này; lopChung: các lớp đổi theo khi sửa ở Roadmap }
 */
export function moSuaNoiDung({ ds, i, soBuoi, tenBuoi, khoa, dsBai, luu, chonCho, lopChung }) {
  const x = ds[i] || { ma: [], ten: '' }, rong = laRong(x);
  let kieu = 'sua';
  const ma = h('input', { id: 'nd-ma', autocomplete: 'off', spellcheck: 'false', placeholder: 'VD W01' });
  const chu = h('input', { id: 'nd-ten', maxlength: '200', autocomplete: 'off', placeholder: 'VD Task 1 · Making comparisons' });
  const kt = h('input', { id: 'nd-kt', type: 'checkbox' });
  const hw = h('input', { id: 'nd-hw', autocomplete: 'off', spellcheck: 'false', placeholder: 'Mã đề, cách nhau dấu phẩy' });
  const mo = h('textarea', { id: 'nd-mo', rows: '2', maxlength: '300', placeholder: 'VD Di chuyển tốt theo mạch bài nói, không còn sợ lạc lối khi nghe' });
  const bm = h('input', { id: 'nd-bm', type: 'checkbox' });
  const mTen = h('input', { id: 'nd-mten', maxlength: '60', autocomplete: 'off', placeholder: 'VD Dám nghe' });
  const mLogic = h('textarea', { id: 'nd-mlogic', rows: '2', maxlength: '300', placeholder: 'VD Listening là tổng hợp nhiều kỹ năng phụ, chắc từng cái thì nghe sẽ ổn hơn' });
  const mMuc = h('textarea', { id: 'nd-mmuc', rows: '2', maxlength: '300', placeholder: 'VD Nắm vững kỹ thuật làm bài, nghe theo được băng ở tốc độ chuẩn' });
  const mNguong = h('input', { id: 'nd-mnguong', maxlength: '60', autocomplete: 'off', placeholder: 'VD 6.5 – 7.0 Listening' });
  const tuNhan = h('p', { class: 'mo', style: 'margin:0' });
  const n = Math.max(ds.length, soBuoi || 0);
  const voi = h('select', { id: 'nd-voi' }, Array.from({ length: n }, (_, k) => (k === i ? null : h('option', { value: k }, 'Buổi ' + (k + 1) + ' · ' + ten(ds[k] || {})))));
  const them = h('input', { type: 'checkbox', id: 'nd-them', checked: true });
  const khungThem = h('label', { class: 'o-chon', hidden: true }, them, h('span'));
  const cho = chonCho && h('select', { id: 'nd-cho' },
    h('option', { value: 'khoa' }, 'Cả khóa ' + khoa + ' (' + chonCho.lop.map((l) => l.ma).join(', ') + ')'), h('option', { value: 'lop' }, 'Chỉ lớp ' + chonCho.ma + ' (tách thành lộ trình riêng)'));
  const caKhoa = () => !!cho && cho.value === 'khoa';
  const ketQua = h('div', { class: 'xem-doi', 'aria-live': 'polite' });
  const loiE = h('p', { class: 'loi', role: 'alert', hidden: true });

  /** Ô nhập → { x } hoặc { loi } */
  const docO = () => {
    const m = docMa(ma.value);
    if (m.sai.length) return { loi: 'Mã "' + m.sai[0] + '" chưa đúng. Mã gồm chữ kỹ năng (L, R, W, S, G, P, V) và số, VD W01.' };
    const bai = [...new Set(hw.value.toUpperCase().split(/[\s,;]+/).filter(Boolean))], la = dsBai ? bai.find((b) => !dsBai.includes(b)) : null;
    if (la) return { loi: 'Không thấy bài về nhà "' + la + '" trong khóa này. Thầy xem lại mã ở Test bank nhé.' };
    let mod;
    if (bm.checked) {
      if (!mTen.value.trim()) return { loi: 'Thầy đặt tên cho module nhé, VD Dám nghe.' };
      mod = { ten: mTen.value.trim(), ...(mLogic.value.trim() ? { logic: mLogic.value.trim() } : {}), ...(mMuc.value.trim() ? { muc_tieu: mMuc.value.trim() } : {}), ...(mNguong.value.trim() ? { nguong: mNguong.value.trim() } : {}) };
    }
    return { x: { ma: m.ma, ten: chu.value.trim(), ...(mo.value.trim() ? { mo: mo.value.trim() } : {}), ...(kt.checked ? { kt: true } : {}), ...(bai.length ? { hw: bai } : {}), ...(mod ? { mod } : {}) } };
  };
  /** Đổ nội dung một buổi vào các ô nhập */
  const doVao = (v) => {
    ma.value = (v.ma || []).join(', '); chu.value = v.ten || ''; mo.value = v.mo || ''; kt.checked = !!v.kt; hw.value = (v.hw || []).join(', ');
    const m = laModRong(v.mod) ? {} : v.mod;
    bm.checked = !laModRong(v.mod); mTen.value = m.ten || ''; mLogic.value = m.logic || ''; mMuc.value = m.muc_tieu || ''; mNguong.value = m.nguong || '';
    khungMod.hidden = !bm.checked;
  };
  const moi = () => {
    if (kieu === 'bo') return { ds: bo(ds, i) };
    if (kieu === 'doi') return { ds: doiCho(ds, i, Number(voi.value)) };
    const o = docO();
    if (o.loi) return o;
    if (kieu === 'chen' && laRong(o.x)) return { loi: 'Thầy ghi nội dung của buổi chèn thêm nhé, VD Ôn tập.' };
    return { ds: kieu === 'chen' ? chen(ds, i, o.x) : sua(ds, i, o.x), x: o.x };
  };
  const khungMod = h('div', { class: 'nd-mod-o rong', hidden: true },
    h('div', { class: 'o' }, h('label', { for: 'nd-mten' }, 'Tên module'), mTen),
    h('div', { class: 'o' }, h('label', { for: 'nd-mnguong' }, 'Ngưỡng điểm mục tiêu'), mNguong),
    h('div', { class: 'o rong' }, h('label', { for: 'nd-mlogic' }, 'Logic giảng dạy'), mLogic),
    h('div', { class: 'o rong' }, h('label', { for: 'nd-mmuc' }, 'Mục tiêu module'), mMuc),
    h('p', { class: 'mo rong', style: 'margin:0' }, 'Module kéo dài từ buổi này tới ngay trước buổi mở đầu module sau. Mấy ô dưới không bắt buộc, dùng khi in Test report form.'));
  const khungNhap = h('div', { class: 'nd-nhap' },
    h('div', { class: 'o' }, h('label', { for: 'nd-ma' }, 'Mã bài'), ma),
    h('div', { class: 'o' }, h('label', { for: 'nd-ten' }, 'Nội dung'), chu),
    h('div', { class: 'o rong' }, h('label', { for: 'nd-mo' }, 'Mô tả buổi (không bắt buộc)'), mo),
    h('label', { class: 'o-chon rong' }, kt, 'Đây là buổi kiểm tra'),
    h('label', { class: 'o-chon rong' }, bm, 'Buổi này mở đầu một module'),
    khungMod,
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
    if (kieu === 'sua') li.push(!m.x || JSON.stringify(m.x) === JSON.stringify(x) ? 'Chưa có gì thay đổi.'
      : ten(x) === ten(m.x) ? 'Buổi ' + (i + 1) + ': ' + ten(x) + ' (giữ nguyên tên, đổi phần ghi thêm).'
        : 'Buổi ' + (i + 1) + ': ' + ten(x) + ' → ' + ten(m.x) + '.', 'Các buổi khác giữ nguyên.');
    if (kieu === 'chen') li.push(tenBuoi(i) + ': ' + ten(m.x) + ' (mới).');
    if (kieu === 'bo') li.push('Bỏ "' + ten(x) + '".');
    dc.filter((d) => d.den != null).slice(0, 2).forEach((d) => li.push(ten(d.x) + ': buổi ' + (d.tu + 1) + ' → ' + tenBuoi(d.den).replace(/^Buổi/, 'buổi') + '.'));
    if (dc.filter((d) => d.den != null).length > 2) li.push('Và ' + (dc.filter((d) => d.den != null).length - 2) + ' nội dung sau đó cũng ' + (kieu === 'bo' ? 'dồn lên' : 'lùi xuống') + ' một buổi.');
    if (trung) li.push('Mã ' + trung + ' có ở hai buổi: bài về nhà sẽ đi với buổi sau.');
    if (kieu === 'sua' && m.x) {
      const cu = laModRong(x.mod) ? '' : x.mod.ten, gio = laModRong(m.x.mod) ? '' : m.x.mod.ten;
      if (cu && !gio) li.push('Bỏ module "' + cu + '": các buổi của module này nhập vào module ngay trước.');
      else if (!cu && gio) li.push('Module "' + gio + '" bắt đầu từ buổi ' + (i + 1) + '.');
      else if (cu && gio && cu !== gio) li.push('Module "' + cu + '" đổi tên thành "' + gio + '".');
    }
    if (kieu === 'bo' && !laModRong(x.mod)) li.push('Module "' + x.mod.ten + '" chuyển sang mở đầu ở buổi ' + (i + 1) + ' mới.');
    if (soBuoi && m.ds.length > soBuoi && m.ds.length > ds.length) {
      khungThem.hidden = false;
      khungThem.lastChild.textContent = 'Tăng số buổi của lớp lên ' + m.ds.length + ' (nếu không, "' + ten(m.ds.at(-1)) + '" sẽ không có ngày học)';
    }
    const dau = m.ds.findIndex((y, k) => y !== ds[k]), doi = !(kieu === 'sua' && JSON.stringify(m.x) === JSON.stringify(x));
    const nhac = doi && nhacLop(caKhoa() ? chonCho.lop : lopChung, dau < 0 ? m.ds.length : dau);
    if (nhac) li.push(nhac);
    dat(ketQua, h('b', null, 'Sau khi lưu:'), h('ul', null, li.map((t) => h('li', null, t))));
  };
  const nhan = (gt, t, phu) => h('label', { class: 'chon-doi', 'data-kieu': gt },
    h('input', { type: 'radio', name: 'nd-kieu', value: gt, checked: gt === kieu, onchange: () => {
      kieu = gt;
      doVao(gt === 'chen' ? { ma: [], ten: '' } : x); // chèn: ô trống; sửa: nội dung đang có
      capNhat();
    } }), h('span', null, h('b', null, t), phu ? [h('br'), h('span', { class: 'phu' }, phu)] : null));
  const radio = [nhan('sua', 'Sửa nội dung buổi này'), nhan('chen', 'Chèn một buổi vào đây', 'VD ôn tập, kiểm tra, dạy lại. Nội dung từ buổi này lùi xuống một buổi.'),
    rong ? null : nhan('doi', 'Đổi chỗ với buổi khác'), i < ds.length ? nhan('bo', rong ? 'Bỏ chỗ trống này' : 'Bỏ nội dung này', 'Các nội dung sau dồn lên một buổi.') : null].filter(Boolean);
  doVao(x);
  [ma, chu, mo, hw, mTen, mLogic, mMuc, mNguong].forEach((o) => o.addEventListener('input', capNhat));
  bm.addEventListener('change', () => { khungMod.hidden = !bm.checked; if (bm.checked && !mTen.value.trim()) mTen.focus(); capNhat(); });
  [kt, voi, cho].filter(Boolean).forEach((o) => o.addEventListener('change', capNhat));

  const dong = () => { nen.remove(); document.removeEventListener('keydown', phim); };
  const phim = (e) => { if (e.key === 'Escape') dong(); };
  const nutLuu = h('button', { class: 'nut chinh', type: 'submit' }, 'Lưu');
  const nen = h('div', { class: 'hop-nen' },
    h('form', { class: 'hop hop-nghi hop-nd', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'nd-tieu', onsubmit: async (e) => {
      e.preventDefault();
      const m = moi();
      if (m.loi) { loiE.textContent = m.loi; loiE.hidden = false; return; }
      nutLuu.disabled = true; nutLuu.textContent = 'Đang lưu…';
      try { await luu(m.ds, !khungThem.hidden && them.checked ? m.ds.length : null, caKhoa()); dong(); }
      catch (er) { loiE.textContent = er.message; loiE.hidden = false; nutLuu.disabled = false; nutLuu.textContent = 'Lưu'; }
    } },
      h('h2', { id: 'nd-tieu' }, 'Nội dung buổi ' + (i + 1)),
      h('p', { class: 'phu' }, tenBuoi(i).replace(/^Buổi \d+(, )?/, '') || 'Lộ trình chung ' + khoa),
      h('fieldset', { class: 'nhom-doi' }, h('legend', { class: 'an' }, 'Cách sửa'), radio),
      khungNhap, khungVoi, cho ? h('div', { class: 'o' }, h('label', { for: 'nd-cho' }, 'Áp dụng cho'), cho) : null, khungThem, ketQua, loiE,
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

/* ===================== Lộ trình chung của một khóa (tab Roadmap) ===================== */
/** Lớp đã học tới buổi mấy (theo lịch, tính cả hôm nay) */
const daHoc = (l) => xepBuoi(l, l.doi).filter((b) => b.ngay <= homNay()).length;
const linkLop = (ma) => h('a', { href: '#/thay/lop/' + encodeURIComponent(ma) }, ma);

export async function veLoTrinh(noi, khoaChon) {
  const khoa = KHOA.includes(khoaChon) ? khoaChon : 'Thắp lửa';
  noi.replaceChildren(h('p', { class: 'phu' }, 'Đang tải…'));
  let ds, bai, lop;
  try { [ds, bai, lop] = await Promise.all([layLoTrinh(khoa), layMaBaiVeNha(khoa), layLopCuaKhoa(khoa)]); } catch (e) { noi.replaceChildren(h('p', { class: 'loi' }, e.message)); return; }
  const chung = lop.filter((l) => !l.rieng), rieng = lop.filter((l) => l.rieng);
  const luu = async (moi) => { await luuLoTrinh(khoa, moi); bao('Đã lưu lộ trình ' + khoa + '.', 3); ds = moi; ve(); };
  const mo = (i) => moSuaNoiDung({ ds, i, khoa, dsBai: bai, tenBuoi: (k) => 'Buổi ' + (k + 1), luu, lopChung: chung });
  const ve = () => {
    const g = ganBai(ds, bai, khoa);
    dat(noi,
      h('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px' },
        h('h1', { class: 'tieu-de-trang', style: 'margin:0;flex:1 1 auto' }, 'Roadmap ' + khoa + ' ', h('span', { class: 'phu', style: 'font-size:20px' }, '· ' + ds.length + ' buổi' + (soMod(ds) ? ' · ' + soMod(ds) + ' module' : ''))),
        h('div', { class: 'loc', role: 'group', 'aria-label': 'Chọn khóa' }, KHOA.map((k) => h('button', { type: 'button', 'aria-pressed': String(k === khoa), onclick: () => { location.hash = '#/thay/lo-trinh/' + encodeURIComponent(k); } }, k)))),
      h('section', { class: 'the-phu lt-lop', 'aria-label': 'Các lớp của khóa' },
        h('p', null, h('b', null, 'Dùng chung lộ trình này: '), chung.length ? chung.map((l, i) => [i ? ', ' : '', linkLop(l.ma), h('span', { class: 'mo' }, ' (' + (!l.so_buoi || !l.bat_dau ? 'chưa có lịch' : daHoc(l) + '/' + l.so_buoi + ' buổi' + (l.so_buoi < ds.length ? ', thiếu ' + (ds.length - l.so_buoi) + ' buổi so với lộ trình' : '')) + ')')]) : 'chưa có lớp nào', '.'),
        rieng.length ? h('p', null, h('b', null, 'Có lộ trình riêng: '), rieng.map((l, i) => [i ? ', ' : '', linkLop(l.ma)]), '. ', h('span', { class: 'mo' }, 'Sửa ở đây không đổi các lớp này.')) : null),
      h('div', { class: 'bang-khung' }, h('table', { class: 'bang bang-buoi' },
        h('thead', null, h('tr', null, h('th', { scope: 'col', style: 'width:70px' }, 'Buổi'), h('th', { scope: 'col' }, 'Nội dung'))),
        h('tbody', null, nhomModule(ds).flatMap((nh) => [
          nh.mod ? h('tr', { class: 'lt-mod' }, h('td', { colspan: '2' }, dongModule(nh))) : null,
          ...nh.ds.map(({ x, i }) => h('tr', null, h('td', null, h('b', null, String(i + 1))), h('td', null, oNoiDung(x, g.theoBuoi[i], () => mo(i), i + 1)))),
        ]).filter(Boolean)))),
      h('div', { style: 'margin:12px 0' }, h('button', { class: 'nut', type: 'button', onclick: () => mo(ds.length) }, '+ Thêm buổi ' + (ds.length + 1))),
      h('p', { class: 'phu', style: 'margin:0 0 10px;font-size:14px' }, 'Muốn chia module như trong phiếu gửi phụ huynh: bấm ', h('b', null, 'Sửa'), ' ở buổi mở đầu module rồi tích "Buổi này mở đầu một module". Mô tả từng buổi cũng nhập ở đó.'),
      baiChuaGan(g.chuaGan));
  };
  ve();
}

const soMod = (ds) => ds.filter((x) => !laModRong(x.mod)).length;
/** Dòng tiêu đề của một module trong bảng buổi */
function dongModule(nh) {
  const m = nh.mod, tu = nh.tu + 1, den = nh.tu + nh.ds.length;
  return h('div', { class: 'lt-mod-o' },
    h('div', null, h('b', null, m.ten), h('span', { class: 'phu' }, ' · Buổi ' + (tu === den ? tu : tu + ' – ' + den))),
    m.logic ? h('p', null, h('span', { class: 'phu' }, 'Logic giảng dạy: '), m.logic) : null,
    m.muc_tieu ? h('p', null, h('span', { class: 'phu' }, 'Mục tiêu module: '), m.muc_tieu) : null,
    m.nguong ? h('p', null, h('span', { class: 'phu' }, 'Ngưỡng điểm mục tiêu: '), h('b', null, m.nguong)) : null);
}

/** Câu nhắc khi sửa lộ trình chung mà có lớp đã học qua buổi bị đổi. i: buổi đầu tiên bị đổi (từ 0) */
export function nhacLop(lopChung, i) {
  const qua = (lopChung || []).map((l) => [l.ma, daHoc(l)]).filter(([, n]) => n > i);
  return qua.length ? qua.map(([ma, n]) => ma + ' đã học tới buổi ' + n).join(', ') + ': nội dung ghi ở buổi đã học của lớp cũng đổi theo.' : '';
}

/** Dải trên bảng buổi của lớp: đang dùng lộ trình chung hay riêng, và nút chuyển */
export function daiLoTrinh(lop, rieng, cungKhoa, ds, luu) {
  const chung = cungKhoa.filter((l) => !l.rieng && l.ma !== lop.ma).map((l) => l.ma);
  const nut = (chu, tieuDe, noiDung, co, lam) => h('button', { class: 'nut nho', type: 'button', onclick: async () => {
    if (!(await hoi({ tieuDe, noiDung, co }))) return;
    try { await lam(); } catch (e) { bao(e.message, 6); }
  } }, chu);
  const mo = h('a', { class: 'nut nho', href: '#/thay/lo-trinh/' + encodeURIComponent(lop.khoa) }, 'Mở Roadmap');
  return h('div', { class: 'the-phu lt-dai' },
    h('p', { style: 'flex:1 1 280px;margin:0' }, rieng ? [h('b', null, 'Lớp này có lộ trình riêng.'), ' Sửa Roadmap ' + lop.khoa + ' không đổi lớp này.'] : [h('b', null, 'Đang dùng lộ trình chung ' + lop.khoa + '.'), ' Sửa ở Roadmap là lớp này đổi theo.']),
    mo,
    rieng ? [
      nut('Dùng lộ trình chung', 'Lớp ' + lop.ma + ' dùng lộ trình chung?', 'Những chỗ thầy đã sửa riêng cho lớp này sẽ mất. Ngày học và điểm danh giữ nguyên.', 'Dùng lộ trình chung', () => luu(null)),
      nut('Lấy bản này làm lộ trình chung', 'Lấy lộ trình lớp ' + lop.ma + ' làm lộ trình chung ' + lop.khoa + '?', 'Lộ trình chung hiện tại sẽ bị thay bằng bản của lớp này.' + (chung.length ? ' Các lớp đổi theo: ' + chung.join(', ') + '.' : ''), 'Lấy làm lộ trình chung',
        async () => { await luuLoTrinh(lop.khoa, ds); await luu(null); }),
    ] : nut('Tách lộ trình riêng', 'Tách lộ trình riêng cho lớp ' + lop.ma + '?', 'Dùng khi lớp học ít buổi hơn hoặc khác nội dung. Từ lúc tách, sửa Roadmap không đổi lớp này nữa. Thầy quay về lộ trình chung lúc nào cũng được.', 'Tách riêng', () => luu(ds)));
}
