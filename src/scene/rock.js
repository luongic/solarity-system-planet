import { SphereGeometry } from 'three';

export const SPHERE = new SphereGeometry(1, 160, 80);
export const SPHERE_LOW = new SphereGeometry(1, 48, 24);

function rng(seed) {
  let s = 2166136261;
  for (const c of seed) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => { s = Math.imul(s ^ (s >>> 15), 2246822507); s ^= s >>> 13; return (s >>> 0) / 4294967296; };
}

/** Khối đá méo mó có hố va chạm, cho vật thể quá nhỏ để trọng lực ép thành hình cầu. */
export function rockGeometry(seed, lumpy = 0, craters = 90) {
  const g = new SphereGeometry(1, 144, 72);
  const R = rng(seed), p = g.attributes.position, v = [0, 0, 0];
  const dir = () => { const z = R() * 2 - 1, a = R() * Math.PI * 2, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; };
  // Vài sóng dài tạo dáng tổng thể
  const waves = Array.from({ length: 16 }, (_, i) => ({ d: dir(), f: 1.2 + (i / 16) * 5.5, ph: R() * 6.28, a: 1 / (1 + i * 0.45) }));
  const pits = Array.from({ length: craters }, () => { const r = 0.035 + 0.3 * R() ** 3.2; return { d: dir(), r, h: r * (0.1 + 0.1 * R()) }; });
  for (let i = 0; i < p.count; i++) {
    v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i);
    let h = 0;
    for (const w of waves) h += w.a * Math.sin(w.f * (v[0] * w.d[0] + v[1] * w.d[1] + v[2] * w.d[2]) + w.ph);
    h *= lumpy * 0.36;
    for (const c of pits) {
      const cs = v[0] * c.d[0] + v[1] * c.d[1] + v[2] * c.d[2];
      if (cs < 0.6) continue;
      const x = Math.acos(Math.min(1, cs)) / c.r;
      if (x < 1) h += c.h * (x * x - 1) * 0.55 + c.h * 0.22 * x ** 6;
      else if (x < 1.7) h += c.h * 0.22 * ((1.7 - x) / 0.7) ** 2;
    }
    const s = 1 + h;
    p.setXYZ(i, v[0] * s, v[1] * s, v[2] * s);
  }
  g.computeVertexNormals();
  // Nối liền pháp tuyến ở đường may kinh tuyến
  const n = g.attributes.normal, W = 145;
  for (let y = 0; y <= 72; y++) {
    const a = y * W, b = a + W - 1;
    const x = n.getX(a) + n.getX(b), yy = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, yy, z) || 1;
    n.setXYZ(a, x / l, yy / l, z / l); n.setXYZ(b, x / l, yy / l, z / l);
  }
  return g;
}
