// Avatar có khung lửa (thầy duyệt 08/12): vòng củi quanh ảnh + lửa thật trên khung, đổi theo 6 cấp.
// Khung là SVG tĩnh do web tự vẽ (không chứa dữ liệu người dùng). Ảnh đặt bằng <img> riêng, không chèn vào SVG.
import { h, svg, chuTat } from './giao-dien.js';
import { linkAnh } from './sb.js';

// [màu cấp, số ngọn lửa, độ rộng cung lửa (độ), nền đen, tia sáng]
const CAP = [
  ['#FF9A3D', 1, 0, false, false], ['#FF9A3D', 3, 70, false, false], ['#FF7A1A', 5, 120, false, false],
  ['#E2531B', 7, 170, false, false], ['#E2531B', 9, 220, true, false], ['#E2531B', 11, 270, true, true],
];
export const MAU_CHU = [['#FFE3CF', '#8A3A00'], ['#FFF0D6', '#8A5A00'], ['#FBE3E1', '#8E2A22'], ['#141414', '#FFFFFF'], ['#DDF2E7', '#1F6B47'], ['#E7F1FB', '#1D4F86']];

const W = 220, H = 236, CX = 110, CY = 136, R = 70, RA = 58, RB = 66;
let dem = 0;
const f1 = (x) => x.toFixed(1);
function ngon(h, w) {
  return `M${f1(-w * .5)},0 C${f1(-w * .55)},${f1(-h * .35)} ${f1(-w * .18)},${f1(-h * .55)} ${f1(-w * .08)},${f1(-h)} `
    + `C${f1(w * .1)},${f1(-h * .62)} ${f1(w * .55)},${f1(-h * .4)} ${f1(w * .5)},0 Z`;
}

/** Chuỗi SVG khung lửa: cap 1–6, phanTram 0–100 (củi tới cấp sau) */
export function svgKhung(cap, phanTram) {
  cap = Math.min(6, Math.max(1, cap | 0));
  const [mau, soNgon, cung, nenDen, tia] = CAP[cap - 1];
  const id = 'kl' + (++dem), C = 2 * Math.PI * R, p = Math.max(0.02, Math.min(1, (phanTram || 0) / 100));
  const s = [];
  s.push(`<defs><linearGradient id="${id}o" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFB020"/><stop offset=".35" stop-color="#FF6A00"/><stop offset=".75" stop-color="#D9310F" stop-opacity=".85"/><stop offset="1" stop-color="#9E1B05" stop-opacity="0"/></linearGradient>`
    + `<linearGradient id="${id}i" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFFBE6"/><stop offset=".4" stop-color="#FFE07A"/><stop offset=".8" stop-color="#FFB020" stop-opacity=".7"/><stop offset="1" stop-color="#FF8A00" stop-opacity="0"/></linearGradient>`
    + `<radialGradient id="${id}g"><stop offset="45%" stop-color="#FF7A1A" stop-opacity=".5"/><stop offset="100%" stop-color="#FF7A1A" stop-opacity="0"/></radialGradient>`
    + `<filter id="${id}f" x="-40%" y="-60%" width="180%" height="200%"><feTurbulence type="fractalNoise" baseFrequency="0.022 0.055" numOctaves="2" seed="${cap * 3}" result="n"><animate attributeName="baseFrequency" values="0.022 0.055;0.028 0.075;0.02 0.05;0.022 0.055" dur="1.8s" repeatCount="indefinite"/></feTurbulence><feDisplacementMap in="SourceGraphic" in2="n" scale="13" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="0.9"/></filter>`
    + `<filter id="${id}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>`);
  if (nenDen) s.push(`<circle cx="${CX}" cy="${CY - 14}" r="110" fill="#141414"/>`);
  if (tia) for (let k = 0; k < 16; k++) {
    const a = k * 22.5 * Math.PI / 180;
    s.push(`<line x1="${f1(CX + 100 * Math.sin(a))}" y1="${f1(CY - 14 - 100 * Math.cos(a))}" x2="${f1(CX + 108 * Math.sin(a))}" y2="${f1(CY - 14 - 108 * Math.cos(a))}" stroke="#FFD27A" stroke-width="3" stroke-linecap="round"/>`);
  }
  if (cap >= 2) s.push(`<circle class="kl-quang" cx="${CX}" cy="${CY - 10}" r="${98 + cap * 2}" fill="url(#${id}g)"/>`);
  const A = cung / 2;
  const goc = soNgon === 1 ? [0] : Array.from({ length: soNgon }, (_, k) => -A + cung * k / (soNgon - 1));
  const ngoai = [], trong = [];
  goc.sort((a, b) => Math.abs(b) - Math.abs(a)).forEach((g, k) => {
    const f = 1 - 0.5 * (A ? Math.abs(g) / A : 0);
    const hh = (26 + cap * 6) * f + 8, ww = 26 + cap * 2.5;
    const x = CX + RB * Math.sin(g * Math.PI / 180), y = CY - RB * Math.cos(g * Math.PI / 180);
    const t = `translate(${f1(x)} ${f1(y)}) rotate(${f1(g * 0.3)})`;
    const st = `animation-delay:${f1(-((k * 0.29) % 1.1))}s;animation-duration:${(0.7 + (k % 3) * 0.18).toFixed(2)}s`;
    ngoai.push(`<g transform="${t}"><path class="kl-ngon" style="${st}" d="${ngon(hh, ww)}" fill="url(#${id}o)"/></g>`);
    trong.push(`<g transform="${t}"><path class="kl-ngon" style="${st}" d="${ngon(hh * .62, ww * .55)}" fill="url(#${id}i)"/></g>`);
  });
  s.push(`<g filter="url(#${id}b)" opacity=".55">${ngoai.join('')}</g>`);
  s.push(`<g filter="url(#${id}f)">${ngoai.join('')}${trong.join('')}</g>`);
  if (cap >= 3) for (let k = 0; k < Math.min(cap * 2, 10); k++) {
    s.push(`<circle class="kl-tan" cx="${CX - 50 + (k * 37) % 100}" cy="${CY - 64 - (k * 13) % 20}" r="${(1.6 + (k % 3) * .6).toFixed(1)}" fill="#FFE7A0" style="animation-delay:${f1(-((k * 0.45) % 2.2))}s"/>`);
  }
  s.push(`<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="${nenDen ? '#3A322C' : '#FFE3CF'}" stroke-width="12"/>`);
  s.push(`<circle class="kl-vong" cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="${mau}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${f1(p * C)} ${f1(C)}" transform="rotate(-90 ${CX} ${CY})"/>`);
  return `<svg class="kl-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s.join('')}</svg>`;
}

/** Ô ảnh tròn: ảnh thật (Google / tự tải) hoặc chữ cái trên nền màu */
export function oAnh(hoTen, anh) {
  const o = h('span', { class: 'o-anh' });
  const chu = () => {
    const m = /^chu:([0-5])$/.exec(anh || '');
    const [nen, mau] = MAU_CHU[m ? +m[1] : 3];
    o.replaceChildren(h('span', { class: 'chu', style: 'background:' + nen + ';color:' + mau }, chuTat(hoTen)));
  };
  chu();
  urlAnh(anh).then((u) => {
    if (!u) return;
    const img = h('img', { src: u, alt: '', referrerpolicy: 'no-referrer', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', chu);
    img.addEventListener('load', () => o.replaceChildren(img));
  }).catch(() => { });
  return o;
}

/** Avatar có khung lửa. kichThuoc: chiều rộng (px) */
export function avatarLua({ hoTen, anh, cap, phanTram, kichThuoc = 220, nhan }) {
  const e = h('span', { class: 'khung-lua', style: '--kt:' + kichThuoc + 'px', role: 'img',
    'aria-label': nhan || ('Ảnh của ' + hoTen + ', lửa cấp ' + cap) },
  svg(svgKhung(cap, phanTram)), oAnh(hoTen, anh),
  h('span', { class: 'kl-cap', 'aria-hidden': 'true', style: 'background:' + CAP[Math.min(6, Math.max(1, cap)) - 1][0] }, String(cap)));
  return e;
}

/* ---------- Đường dẫn ảnh ---------- */
const boNho = new Map(); // khóa R2 → { url, het }
export async function urlAnh(anh) {
  if (!anh) return null;
  if (anh.startsWith('url:')) return anh.slice(4);
  if (!anh.startsWith('r2:')) return null;
  const k = anh.slice(3), c = boNho.get(k);
  if (c && c.het > Date.now()) return c.url;
  const links = await linkAnh([k]);
  if (links[k]) boNho.set(k, { url: links[k], het: Date.now() + 2.5 * 3600e3 });
  return links[k] || null;
}

/** Thu nhỏ + cắt vuông ảnh em chọn (512px, WebP nếu trình duyệt hỗ trợ, không thì JPEG). Trả Blob. */
export async function thuNhoAnh(file, { x = 0.5, y = 0.5, zoom = 1 } = {}) {
  if (!/^image\//.test(file.type)) throw new Error('Em chọn một file ảnh nhé.');
  if (file.size > 25 * 1024 * 1024) throw new Error('Ảnh lớn quá (trên 25 MB). Em chọn ảnh khác nhé.');
  const bm = await createImageBitmap(file).catch(() => { throw new Error('Không mở được ảnh này. Em thử ảnh khác nhé.'); });
  const canh = Math.min(bm.width, bm.height) / zoom;
  const sx = Math.max(0, Math.min(bm.width - canh, (bm.width - canh) * x));
  const sy = Math.max(0, Math.min(bm.height - canh, (bm.height - canh) * y));
  const c = document.createElement('canvas'); c.width = c.height = 512;
  c.getContext('2d').drawImage(bm, sx, sy, canh, canh, 0, 0, 512, 512);
  const blob = await new Promise((xong) => c.toBlob(xong, 'image/webp', 0.85));
  if (blob && blob.type === 'image/webp') return blob;
  return new Promise((xong) => c.toBlob(xong, 'image/jpeg', 0.85));
}
