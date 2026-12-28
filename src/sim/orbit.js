import { cross, dot, len, scale, solveKepler } from './math.js';

const GM_SUN = 0.01720209895 ** 2; // AU³/ngày²

/**
 * Elip quỹ đạo tức thời: r(E) = P·(cos E − e) + Q·sin E.
 * P, Q là hai bán trục (km) trong hệ trục của cảnh, E0 là vị trí hiện tại trên elip.
 */
export class Ellipse {
  constructor() { this.P = [0, 0, 0]; this.Q = [0, 0, 0]; this.e = 0; this.E0 = 0; this.a = 0; this.n = 0; }

  /** Dựng elip từ véc-tơ vị trí (km), vận tốc (km/ngày) và hằng số hấp dẫn mu (km³/ngày²). */
  fromState(r, v, mu) {
    const R = len(r), rv = dot(r, v), v2 = dot(v, v);
    const a = 1 / (2 / R - v2 / mu);
    if (!(a > 0)) return false;
    const h = cross(r, v), H = len(h);
    const ev = cross(v, h);
    for (let i = 0; i < 3; i++) ev[i] = ev[i] / mu - r[i] / R;
    const e = Math.min(len(ev), 0.9999);
    let p = e > 1e-9 ? scale(ev, 1 / e) : scale(r, 1 / R);
    const q = cross(scale(h, 1 / H), p);
    const b = a * Math.sqrt(1 - e * e);
    this.a = a; this.e = e; this.n = Math.sqrt(mu / (a * a * a));
    this.E0 = Math.atan2(rv / Math.sqrt(mu * a), 1 - R / a);
    scale(p, a, this.P); scale(q, b, this.Q);
    return true;
  }
}

/** Vị trí (AU) và vận tốc (AU/ngày) nhật tâm, hệ hoàng đạo J2000, từ một dòng phần tử quỹ đạo. */
export function elementsToState(el, t, r, v) {
  const [t0, a, e, inc, om, w, M0] = el;
  const n = Math.sqrt(GM_SUN / (a * a * a));
  const E = solveKepler(M0 + n * (t - t0), e);
  const cE = Math.cos(E), sE = Math.sin(E), b = Math.sqrt(1 - e * e);
  const x = a * (cE - e), y = a * b * sE, k = (n * a) / (1 - e * cE), vx = -k * sE, vy = k * b * cE;
  const cw = Math.cos(w), sw = Math.sin(w), co = Math.cos(om), so = Math.sin(om), ci = Math.cos(inc), si = Math.sin(inc);
  const Px = co * cw - so * sw * ci, Py = so * cw + co * sw * ci, Pz = sw * si;
  const Qx = -co * sw - so * cw * ci, Qy = -so * sw + co * cw * ci, Qz = cw * si;
  r[0] = x * Px + y * Qx; r[1] = x * Py + y * Qy; r[2] = x * Pz + y * Qz;
  v[0] = vx * Px + vy * Qx; v[1] = vx * Py + vy * Qy; v[2] = vx * Pz + vy * Qz;
}

const r1 = [0, 0, 0], v1 = [0, 0, 0], r2 = [0, 0, 0], v2 = [0, 0, 0];

/** Nội suy giữa các bộ phần tử mật tiếp ở hai mốc gần nhất: giữ được nhiễu loạn hấp dẫn qua nhiều thập kỉ. */
export function tableToState(table, t, r, v) {
  const last = table.length - 1;
  if (last === 0 || t <= table[0][0]) return elementsToState(table[0], t, r, v);
  if (t >= table[last][0]) return elementsToState(table[last], t, r, v);
  let lo = 0, hi = last;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (table[m][0] <= t) lo = m; else hi = m; }
  elementsToState(table[lo], t, r1, v1);
  elementsToState(table[hi], t, r2, v2);
  let s = (t - table[lo][0]) / (table[hi][0] - table[lo][0]);
  s = s * s * (3 - 2 * s);
  for (let i = 0; i < 3; i++) { r[i] = r1[i] + (r2[i] - r1[i]) * s; v[i] = v1[i] + (v2[i] - v1[i]) * s; }
}

/** Quỹ đạo vệ tinh: elip Kepler tiến động quanh cực của mặt phẳng Laplace (đã khớp với JPL Horizons). */
export function moonOrbit(m, t, r, ell) {
  const T = t / 365.25;
  const W = m.pole, X0 = m.x;
  const d = dot(X0, W);
  let X = [X0[0] - W[0] * d, X0[1] - W[1] * d, X0[2] - W[2] * d];
  X = scale(X, 1 / len(X));
  const Y = cross(W, X);
  const e = Math.hypot(m.h, m.k), vp = Math.atan2(m.k, m.h) + m.g * T;
  const si2 = Math.hypot(m.p, m.q), inc = 2 * Math.asin(Math.min(si2, 0.999)), om = Math.atan2(m.q, m.p) + m.s * T;
  let lam = m.l + m.n * t + m.nd * T * T;
  for (const [A, B, f] of m.terms) lam += A * Math.cos(f * T) + B * Math.sin(f * T);
  const E = solveKepler(lam - vp, e);
  const w = vp - om, cw = Math.cos(w), sw = Math.sin(w), co = Math.cos(om), so = Math.sin(om), ci = Math.cos(inc), si = Math.sin(inc);
  const p1 = cw * co - sw * so * ci, p2 = cw * so + sw * co * ci, p3 = sw * si;
  const q1 = -sw * co - cw * so * ci, q2 = -sw * so + cw * co * ci, q3 = cw * si;
  const a = m.a, b = a * Math.sqrt(1 - e * e), cE = Math.cos(E) - e, sE = Math.sin(E);
  ell.a = a; ell.e = e; ell.E0 = E; ell.n = m.n;
  for (let i = 0; i < 3; i++) {
    ell.P[i] = a * (p1 * X[i] + p2 * Y[i] + p3 * W[i]);
    ell.Q[i] = b * (q1 * X[i] + q2 * Y[i] + q3 * W[i]);
    r[i] = ell.P[i] * cE + ell.Q[i] * sE;
  }
}
