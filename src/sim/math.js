// Toán véc-tơ dùng mảng 3 phần tử (số thực 64-bit) để không mất độ chính xác ở khoảng cách hàng tỉ km.
export const AU = 149597870.7; // km
export const C_KM_S = 299792.458;
export const D2R = Math.PI / 180;
export const R2D = 180 / Math.PI;
export const TAU = Math.PI * 2;
export const DAY = 86400;

const COS_E = 0.9174821430670688, SIN_E = 0.3977769691083922; // độ nghiêng hoàng đạo J2000

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.sqrt(dot(a, a));
export const sub = (a, b, o = [0, 0, 0]) => { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; return o; };
export const add = (a, b, o = [0, 0, 0]) => { o[0] = a[0] + b[0]; o[1] = a[1] + b[1]; o[2] = a[2] + b[2]; return o; };
export const scale = (a, s, o = [0, 0, 0]) => { o[0] = a[0] * s; o[1] = a[1] * s; o[2] = a[2] * s; return o; };
export const cross = (a, b, o = [0, 0, 0]) => {
  const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0];
  o[0] = x; o[1] = y; o[2] = z; return o;
};
export const norm = (a, o = [0, 0, 0]) => scale(a, 1 / (len(a) || 1), o);
export const copy = (a, o) => { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; };
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Cảnh 3D: trục Y hướng về bắc hoàng đạo. Phép đổi trục là phép quay nên giữ nguyên chiều chuyển động.
export const eclToScene = (x, y, z, o = [0, 0, 0]) => { o[0] = x; o[1] = z; o[2] = -y; return o; };
export const eqjToScene = (x, y, z, o = [0, 0, 0]) =>
  eclToScene(x, COS_E * y + SIN_E * z, -SIN_E * y + COS_E * z, o);

/** Giải phương trình Kepler M = E − e·sin E. */
export function solveKepler(M, e) {
  M = ((M + Math.PI) % TAU + TAU) % TAU - Math.PI;
  let E = e > 0.8 ? Math.PI * Math.sign(M || 1) : M + e * Math.sin(M);
  for (let i = 0; i < 40; i++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-13) break;
  }
  return E;
}
