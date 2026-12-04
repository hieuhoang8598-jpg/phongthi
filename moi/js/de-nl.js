// Đề Nghe / Đọc: tải đề, tách phạm vi (Full test / 1 phần / 1 nhóm câu). Logic giữ đúng như máy chủ cũ (12-nghe-doc-may-chu.gs).
import { sb } from './sb.js';

export const TF_CHON = { tf: ['TRUE', 'FALSE', 'NOT GIVEN'], yn: ['YES', 'NO', 'NOT GIVEN'] };

const boNho = new Map();
/** Đề đầy đủ (phần học viên được xem) theo id */
export async function taiDe(id) {
  if (boNho.has(id)) return boNho.get(id);
  const { data, error } = await sb.from('de').select('ma_de, ten, khoa, loai, de:noi_dung->de').eq('id', id).limit(1);
  if (error) throw new Error('Chưa mở được đề. Em thử lại nhé.');
  if (!data.length || !data[0].de) throw new Error('Đề này không còn mở cho em.');
  const de = data[0].de;
  de.id = id; de.maKho = data[0].ma_de; de.tenKho = data[0].ten; de.khoa = data[0].khoa;
  boNho.set(id, de);
  return de;
}

/** pv: 'FULL' | 'P2' | 'P2G1' */
export function phamVi(de, pv) {
  pv = String(pv || 'FULL').toUpperCase();
  const m = pv.match(/^P(\d)(?:G(\d+))?$/);
  if (pv !== 'FULL' && !m) throw new Error('Phạm vi không hợp lệ.');
  const phan = de.phan.filter((p) => pv === 'FULL' || p.so === +m[1]);
  if (!phan.length) throw new Error('Không có phần này trong đề.');
  const nhom = [];
  phan.forEach((p) => p.nhom.forEach((g) => { if (!m || !m[2] || g.id === pv) nhom.push(g); }));
  if (!nhom.length) throw new Error('Không có nhóm câu này trong đề.');
  return { pv, kieu: pv === 'FULL' ? 'full' : m[2] ? 'nhom' : 'phan', phan, nhom };
}

export function tenPhamVi(v) {
  if (v.kieu === 'full') return 'Full test';
  const p = v.phan[0];
  if (v.kieu === 'phan') return p.ten;
  const g = v.nhom[0];
  return p.ten + ' · Câu ' + g.tu + (g.den > g.tu ? '–' + g.den : '') + ' · ' + g.dang;
}

/** Đề cho màn làm bài: chỉ các phần / nhóm trong phạm vi, kèm danh sách audio */
export function deTheoPhamVi(de, pv) {
  const v = phamVi(de, pv), nhomId = v.nhom.map((g) => g.id), audio = [];
  if (de.loai === 'Listening') {
    const ids = de.audioId || [], r2 = de.audioR2 || [];
    const motFile = ids.filter(Boolean).length === 1 && ids[0];
    v.phan.forEach((p) => {
      const i = p.so - 1;
      if (motFile) audio.push({ so: p.so, id: ids[0], r2: r2[0] || '', batDau: (de.moc || [])[i] ?? null, ketThuc: (de.moc || [])[i + 1] ?? null });
      else audio.push({ so: p.so, id: ids[i] || '', r2: r2[i] || '', batDau: null, ketThuc: null });
    });
  }
  return {
    deId: de.id, ma: de.maKho, ten: de.ten || de.tenKho || de.maKho, loai: de.loai, pv: v.pv, kieu: v.kieu, tenPv: tenPhamVi(v),
    soLanNghe: de.soLanNghe || 0, audio,
    phan: v.phan.map((p) => ({
      so: p.so, ten: p.ten, chuDe: p.chuDe, baiDoc: de.loai === 'Reading' ? p.baiDoc : [], coTranscript: !!p.coTranscript,
      nhom: p.nhom.filter((g) => nhomId.includes(g.id)).map((g) => ({ id: g.id, tu: g.tu, den: g.den, dang: g.dang, blocks: g.blocks, o: g.o })),
    })),
  };
}

export const khoaNhieu = (o) => Math.min(...(o.nhom && o.nhom.length ? o.nhom : [o.n]));
export function tatCaO(de) {
  const out = [];
  de.phan.forEach((p, pi) => p.nhom.forEach((g) => g.o.forEach((o) => out.push({ o, pi, g }))));
  return out.sort((a, b) => a.o.n - b.o.n);
}
export function daTraLoi(o, tl) {
  if (o.kieu !== 'nhieu') { const v = tl[o.n]; return v != null && v !== ''; }
  const ds = tl[khoaNhieu(o)] || [], nh = (o.nhom || [o.n]).slice().sort((a, b) => a - b);
  return nh.indexOf(o.n) < ds.length;
}
export function soTuQua(v, o) {
  if (!o.toiDa || !v) return false;
  return String(v).trim().split(/\s+/).filter((w) => !/^[\d.,:£$€%/-]+$/.test(w)).length > o.toiDa;
}
