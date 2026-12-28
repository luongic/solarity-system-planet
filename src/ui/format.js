import { AU, C_KM_S } from '../sim/math.js';

const cache = new Map();
const nf = (key, o) => { if (!cache.has(key)) cache.set(key, new Intl.NumberFormat('vi-VN', o)); return cache.get(key); };
const minus = (t) => t.replace('-', '−');

export const fixed = (x, d = 0) => minus(nf(`f${d}`, { minimumFractionDigits: d, maximumFractionDigits: d }).format(x));
export const upTo = (x, d = 0) => minus(nf(`u${d}`, { maximumFractionDigits: d }).format(x));
export const sig = (x, n = 3) => minus(nf(`s${n}`, { maximumSignificantDigits: n }).format(x));

export function distance(km) {
  if (km < 10) return `${upTo(km, 2)} km`;
  if (km < 1e6) return `${fixed(km)} km`;
  if (km < 1e8) return `${fixed(km / 1e6, 2)} triệu km`;
  if (km < 1e9) return `${fixed(km / 1e6, 1)} triệu km`;
  if (km < 1e12) return `${fixed(km / 1e9, km < 1e11 ? 3 : 1)} tỉ km`;
  return `${fixed(km / 1e12, 1)} nghìn tỉ km`;
}

export function au(km) {
  const v = km / AU;
  return `${fixed(v, v < 0.01 ? 5 : v < 10 ? 3 : v < 100 ? 2 : v < 1e4 ? 1 : 0)} AU`;
}

export function lightTime(km) {
  const t = km / C_KM_S;
  if (t < 60) return `${fixed(t, t < 1 ? 2 : 1)} giây`;
  if (t < 3600) return `${Math.floor(t / 60)} phút ${Math.floor(t % 60)} giây`;
  if (t < 172800) return `${Math.floor(t / 3600)} giờ ${Math.floor((t % 3600) / 60)} phút`;
  return t < 3.15576e7 ? `${fixed(t / 86400, 1)} ngày` : `${fixed(t / 3.15576e7, 2)} năm`;
}

/** Chu kì, nhận vào số ngày. */
export function period(days) {
  if (days < 2) { const m = Math.round(days * 1440); return `${Math.floor(m / 60)} giờ${m % 60 ? ` ${m % 60} phút` : ''}`; }
  if (days < 1000) return `${upTo(days, days < 100 ? 1 : 0)} ngày`;
  return `${sig(days / 365.25, 3)} năm`;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export function mass(kg) {
  const e = Math.floor(Math.log10(kg));
  return `${fixed(kg / 10 ** e, 2)} × 10${[...String(e)].map((c) => SUP[c]).join('')} kg`;
}

/** So với Trái Đất; trả về null khi nhỏ tới mức phép so sánh không còn ý nghĩa. */
export function versusEarth(r) {
  if (r > 1.04) return `gấp ${sig(r, r < 10 ? 2 : 3)} lần Trái Đất`;
  if (r > 0.96) return 'xấp xỉ Trái Đất';
  if (r >= 0.095) return `bằng ${fixed(r * 100)}% Trái Đất`;
  return r > 1 / 2000 ? `bằng 1/${fixed(1 / r)} Trái Đất` : null;
}

// Tự ghép thay vì dùng Intl: mỗi trình duyệt viết ngày tiếng Việt dài ngắn khác nhau
const WEEK = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const fullDate = (ms) => { const d = new Date(ms); return `${WEEK[d.getDay()]}, ${d.getDate()} tháng ${d.getMonth() + 1}, ${d.getFullYear()}`; };
export const two = (n) => String(n).padStart(2, '0');
export const clockTime = (d) => `${two(d.getHours())}:${two(d.getMinutes())}`;
export const shortDate = (ms) => { const d = new Date(ms); return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };

export function zone(d) {
  const m = -d.getTimezoneOffset(), a = Math.abs(m);
  return `GMT${m < 0 ? '−' : '+'}${Math.floor(a / 60)}${Math.floor(a % 60) ? `:${two(Math.floor(a % 60))}` : ''}`;
}

/** Bỏ dấu để tìm "sao tho" vẫn ra "Sao Thổ". */
export const plain = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
