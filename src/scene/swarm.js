import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from 'three';
import { AU, TAU, eclToScene, solveKepler } from '../sim/math.js';
import { plain } from '../ui/format.js';
import { grab } from './grab.js';

const EPOCH = 2461200.5 - 2451545; // mốc phần tử quỹ đạo trong asteroids.bin, ngày từ J2000
const GAUSS = 0.01720209895;
const PALETTE = [[214, 190, 154], [224, 158, 120], [190, 148, 120], [160, 178, 196], [158, 184, 212]];

const material = () => new ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uT: { value: 0 }, uSun: { value: new Vector3() }, uDpr: { value: 1 }, uAlpha: { value: 0 } },
  // Giải phương trình Kepler cho từng tiểu hành tinh ngay trên GPU
  vertexShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aOrb; attribute vec3 aP, aQ, aColor; uniform float uT, uDpr, uAlpha; uniform vec3 uSun;
varying vec4 vC;
void main() {
  float a = aOrb.x, e = aOrb.y;
  float M = mod(aOrb.z + ${GAUSS} * pow(a, -1.5) * uT + PI, PI2) - PI;
  float E = M + e * sin(M) / (1. - sin(M + e) + sin(M));
  for (int i = 0; i < 5; i++) E -= (E - e * sin(E) - M) / (1. - e * cos(E));
  vec3 p = a * ((cos(E) - e) * aP + sqrt(1. - e * e) * sin(E) * aQ);
  gl_Position = projectionMatrix * viewMatrix * vec4(p * ${AU.toFixed(1)} + uSun, 1.);
  float big = clamp((14.5 - aOrb.w) / 9., 0., 1.);
  gl_PointSize = uDpr * mix(1.15, 2.9, big * big);
  vC = vec4(aColor, uAlpha * mix(.42, 1., big));
  #include <logdepthbuf_vertex>
}`,
  fragmentShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec4 vC;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(gl_PointCoord - .5) * 2.;
  gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1.1, .5, r));
  if (gl_FragColor.a < .004) discard;
  #include <colorspace_fragment>
}`,
});

/** Hơn 37.000 tiểu hành tinh và thiên thể Kuiper có thật. */
export class Swarm {
  static async load() {
    const s = new Swarm();
    const v = new DataView(await grab('data/asteroids.bin', 'arrayBuffer'));
    const n = s.count = v.byteLength / 16;
    const orb = s.orb = new Float32Array(n * 4), P = s.P = new Float32Array(n * 3), Q = s.Q = new Float32Array(n * 3), col = new Uint8Array(n * 3);
    s.ang = new Float32Array(n * 3);
    s.byClass = [0, 0, 0, 0, 0];
    const t = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const o = i * 16, a = v.getFloat32(o, true), e = v.getUint16(o + 4, true) / 65535;
      const inc = (v.getUint16(o + 6, true) / 65535) * Math.PI, om = (v.getUint16(o + 8, true) / 65536) * TAU, w = (v.getUint16(o + 10, true) / 65536) * TAU;
      const cls = v.getUint8(o + 15);
      s.byClass[cls]++;
      orb.set([a, e, (v.getUint16(o + 12, true) / 65536) * TAU, (v.getUint8(o + 14) - 20) / 10], i * 4);
      s.ang.set([inc, om, w], i * 3);
      const cw = Math.cos(w), sw = Math.sin(w), co = Math.cos(om), so = Math.sin(om), ci = Math.cos(inc), si = Math.sin(inc);
      P.set(eclToScene(co * cw - so * sw * ci, so * cw + co * sw * ci, sw * si, t), i * 3);
      Q.set(eclToScene(-co * sw - so * cw * ci, -so * sw + co * cw * ci, cw * si, t), i * 3);
      const k = 0.72 + 0.28 * Math.abs(Math.sin(i * 12.9898)), c = PALETTE[cls];
      col.set([c[0] * k, c[1] * k, c[2] * k], i * 3);
    }
    const inner = s.byClass[0] + s.byClass[1] + s.byClass[2];
    s.ranges = { asteroids: [0, inner], kuiper: [inner, n] };
    s.layers = {};
    for (const [name, [a, b]] of Object.entries(s.ranges)) {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(P, 3)); // chỉ để three.js biết số đỉnh
      g.setAttribute('aOrb', new BufferAttribute(orb, 4));
      g.setAttribute('aP', new BufferAttribute(P, 3));
      g.setAttribute('aQ', new BufferAttribute(Q, 3));
      g.setAttribute('aColor', new BufferAttribute(col, 3, true));
      g.setDrawRange(a, b - a);
      const m = new Points(g, material());
      m.frustumCulled = false; m.renderOrder = 2;
      s.layers[name] = m;
    }
    return s;
  }

  update(name, tt, sunRel, dpr, alpha) {
    const m = this.layers[name], u = m.material.uniforms;
    m.visible = alpha > 0.01;
    u.uT.value = tt - EPOCH; u.uSun.value.set(...sunRel); u.uDpr.value = dpr; u.uAlpha.value = alpha;
  }

  /** Vị trí nhật tâm (km) của vật thể thứ i. */
  position(i, tt, out) {
    const a = this.orb[i * 4], e = this.orb[i * 4 + 1];
    const E = solveKepler(this.orb[i * 4 + 2] + GAUSS * a ** -1.5 * (tt - EPOCH), e);
    const x = a * (Math.cos(E) - e) * AU, y = a * Math.sqrt(1 - e * e) * Math.sin(E) * AU;
    for (let k = 0; k < 3; k++) out[k] = this.P[i * 3 + k] * x + this.Q[i * 3 + k] * y;
    return out;
  }

  /** Tìm chấm gần con trỏ nhất. project trả về [x, y, trước camera?] theo px. */
  pick(names, tt, project, x, y, radius) {
    let best = -1, bd = radius * radius;
    const p = [0, 0, 0];
    for (const name of names) {
      const [a, b] = this.ranges[name];
      for (let i = a; i < b; i++) {
        const s = project(this.position(i, tt, p));
        if (!s) continue;
        const d = (s[0] - x) ** 2 + (s[1] - y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
    }
    return best;
  }

  /** Danh sách tên khá nặng nên chỉ tải khi cần; nếu lỗi mạng thì lần sau thử lại. */
  loadNames() {
    this.names ??= grab('data/asteroid-names.txt', 'text').then((t) => t.trimEnd().split('\n'));
    this.names.catch(() => { this.names = null; });
    return this.names;
  }

  /** Tìm theo tên hoặc số hiệu; kết quả bắt đầu bằng từ khóa được xếp trước. */
  async search(q, max) {
    const names = await this.loadNames(), head = [], rest = [];
    for (let i = 0; i < names.length && head.length < max; i++) {
      const [name, num] = names[i].split('|'), low = plain(name);
      if (num === q || low.startsWith(q)) head.push(i); else if (rest.length < max && low.includes(q)) rest.push(i);
    }
    return Promise.all([...head, ...rest].slice(0, max).map((i) => this.describe(i)));
  }

  async describe(i) {
    const [name, num, dia] = (await this.loadNames())[i].split('|');
    const [a, e, M, H] = this.orb.subarray(i * 4, i * 4 + 4), [inc, om, w] = this.ang.subarray(i * 3, i * 3 + 3);
    let k = 0, c = i;
    while (c >= this.byClass[k]) c -= this.byClass[k++];
    return { name, num, diameter: parseFloat(dia) || null, H, cls: k, elements: [EPOCH, a, e, inc, om, w, M] };
  }
}

/** Đám mây Oort: phân bố ngẫu nhiên theo mô hình, gồm phần trong dẹt và vỏ ngoài hình cầu. */
export function oortCloud(n = 15000) {
  const pos = new Float32Array(n * 3), col = new Uint8Array(n * 3);
  let s = 7;
  const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) {
    const inner = i < n * 0.3, u = R();
    const r = inner ? 2000 * 10 ** (u ** 0.7) : (18000 ** -0.6 + u * (100000 ** -0.6 - 18000 ** -0.6)) ** (-1 / 0.6);
    const z = (R() * 2 - 1) * (inner ? 0.35 + r / 40000 : 1), a = R() * TAU, h = Math.sqrt(1 - z * z);
    pos.set([r * h * Math.cos(a), r * z, r * h * Math.sin(a)], i * 3);
    const k = 0.55 + 0.45 * R();
    col.set([176 * k, 196 * k, 232 * k], i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aColor', new BufferAttribute(col, 3, true));
  const m = new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uSun: { value: new Vector3() }, uDpr: { value: 1 }, uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aColor; uniform vec3 uSun; uniform float uDpr, uAlpha; varying vec4 vC;
void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(position * ${AU.toFixed(1)} + uSun, 1.);
  gl_PointSize = 1.7 * uDpr; vC = vec4(aColor, uAlpha);
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec4 vC;
void main() {
  #include <logdepthbuf_fragment>
  gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1., .3, length(gl_PointCoord - .5) * 2.));
}`,
  }));
  m.frustumCulled = false; m.renderOrder = 2; m.visible = false;
  return m;
}
