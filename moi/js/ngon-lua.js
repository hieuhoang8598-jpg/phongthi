// Hình ngọn lửa theo cấp (1–6) và màu dải đầu trang. Hình tĩnh, không chứa dữ liệu người dùng.
export const NEN_CAP = ['#FFF6EE', '#FFEBDB', '#FFE3CF', '#FFC79E', '#141414', '#141414'];
export const QUANG = ['none', 'none', '0 0 0 10px rgba(255,122,26,.18), 0 0 0 22px rgba(255,122,26,.08)',
  '0 0 0 10px rgba(226,83,27,.22)', '0 0 0 10px rgba(255,122,26,.25), 0 0 40px 10px rgba(255,122,26,.35)',
  '0 0 0 10px rgba(255,160,102,.3), 0 0 60px 18px rgba(255,122,26,.45)'];

const HINH = [
  `<svg width="48" height="64" viewBox="0 0 96 110" aria-hidden="true"><path d="M48 30c5 12 18 18 18 34a18 18 0 0 1-36 0c0-10 6-14 8-24 5 4 8 8 7 13 5-5 5-13 3-23z" fill="#FF9A3D"/></svg>`,
  `<svg width="66" height="92" viewBox="0 0 96 110" aria-hidden="true"><path d="M48 8c4 9 12 13 12 24a12 12 0 0 1-24 0c0-7 4-9 5-16 3 3 5 5 5 8 2-4 3-9 2-16z" fill="#FF7A1A"/><rect x="36" y="50" width="24" height="54" rx="4" fill="#FFFFFF" stroke="#141414" stroke-width="4"/></svg>`,
  `<svg width="90" height="104" viewBox="0 0 96 110" aria-hidden="true"><path d="M48 6c6 14 22 20 22 40a22 22 0 0 1-44 0c0-12 8-16 9-28 6 5 10 9 9 16 6-6 6-16 4-28z" fill="#FF7A1A"/><path d="M48 34c3 8 11 11 11 21a11 11 0 0 1-22 0c0-6 4-8 5-14 3 2 5 4 5 7 2-3 2-8 1-14z" fill="#FFE3CF"/><path d="M34 70h28l-6 36H40z" fill="#6B3A1E"/><rect x="30" y="64" width="36" height="9" rx="3" fill="#141414"/></svg>`,
  `<svg width="104" height="104" viewBox="0 0 96 110" aria-hidden="true"><path d="M48 4c8 16 26 22 26 46a26 26 0 0 1-52 0c0-14 9-19 11-32 7 6 12 11 11 19 7-7 7-19 4-33z" fill="#E2531B"/><path d="M48 34c4 9 13 13 13 24a13 13 0 0 1-26 0c0-7 5-9 6-16 3 3 6 5 6 8 2-4 2-9 1-16z" fill="#FF9A3D"/><path d="M14 98l68-16M14 82l68 16" stroke="#6B3A1E" stroke-width="10" stroke-linecap="round"/></svg>`,
  `<svg width="112" height="104" viewBox="0 0 110 110" aria-hidden="true"><path d="M30 40c4 10 14 14 14 28a14 14 0 0 1-28 0c0-8 5-11 6-18 4 3 6 6 6 10 2-5 3-12 2-20zM80 40c4 10 14 14 14 28a14 14 0 0 1-28 0c0-8 5-11 6-18 4 3 6 6 6 10 2-5 3-12 2-20z" fill="#FF9A3D"/><path d="M55 4c8 16 24 22 24 46a24 24 0 0 1-48 0c0-14 9-19 11-32 7 6 11 11 10 19 7-7 7-19 3-33z" fill="#FF7A1A"/><path d="M14 100l82-18M14 82l82 18" stroke="#C2410C" stroke-width="10" stroke-linecap="round"/></svg>`,
  `<svg width="96" height="112" viewBox="0 0 96 110" aria-hidden="true"><path d="M48 4l40 14-40 6-40-6z" fill="#FF7A1A" opacity=".6"/><path d="M48 12c3 6 9 9 9 16a9 9 0 0 1-18 0c0-5 3-7 4-11 2 2 4 3 4 6 1-3 2-7 1-11z" fill="#FFE3CF"/><path d="M36 40h24l6 64H30z" fill="#FFFFFF"/><path d="M34 60h28M32 82h32" stroke="#E2531B" stroke-width="8"/><rect x="32" y="34" width="32" height="8" rx="2" fill="#FF7A1A"/></svg>`,
];
export const hinhLua = (cap) => HINH[Math.min(6, Math.max(1, cap)) - 1];
