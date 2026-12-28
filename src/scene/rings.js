import { AddEquation, BufferGeometry, CustomBlending, DataTexture, DoubleSide, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Matrix3, Mesh, OneFactor, OneMinusSrcAlphaFactor, RGBAFormat, SRGBColorSpace, ShaderMaterial, Vector2, Vector3 } from 'three';
import { DITHER } from './glsl.js';
import { loadTexture } from './textures.js';

// Dải: [bán kính giữa km, bề rộng km, độ đục, màu]
const SYSTEMS = {
  saturn: { inner: 69549, outer: 141024, file: 'saturn_ring.png', gain: 0.78 },
  jupiter: { inner: 100000, outer: 130000, gain: 0.34, forward: 20, bands: [[112000, 21000, 0.0016, '#d9b8a2'], [125800, 6500, 0.006, '#e0bba2']] },
  uranus: { inner: 41000, outer: 51800, gain: 0.42, bands: [[41837, 7, 0.25, '#8f8d8b'], [42234, 7, 0.3, '#8f8d8b'], [42571, 7, 0.25, '#8f8d8b'], [44718, 12, 0.4, '#8f8d8b'], [45661, 12, 0.35, '#8f8d8b'], [47176, 7, 0.25, '#8f8d8b'], [47627, 8, 0.4, '#8f8d8b'], [48300, 9, 0.4, '#8f8d8b'], [51149, 62, 0.85, '#a3a19e']] },
  neptune: { inner: 41000, outer: 63600, gain: 0.3, forward: 4, bands: [[42000, 2000, 0.008, '#a49a93'], [53200, 130, 0.09, '#a49a93'], [55200, 4000, 0.005, '#a49a93'], [62933, 90, 0.14, '#a49a93']] },
  haumea: { inner: 2150, outer: 2420, gain: 1.2, bands: [[2287, 70, 0.5, '#c9c7c4']] },
  quaoar: { inner: 2400, outer: 4200, gain: 1.1, bands: [[2520, 14, 0.25, '#b9a598'], [4057, 60, 0.3, '#b9a598']] },
};

function bandTexture({ inner, outer, bands }) {
  const W = 4096, a = new Float32Array(W * 4), px = (outer - inner) / W;
  const rgb = bands.map((b) => [1, 3, 5].map((i) => parseInt(b[3].slice(i, i + 2), 16) / 255));
  // Khoảng trống giữa các dải vẫn mang màu của dải gần nhất để mép dải không bị viền đen
  for (let i = 0; i < W; i++) {
    const r = inner + (i + 0.5) * px, k = bands.reduce((m, b, j) => (Math.abs(b[0] - r) < Math.abs(bands[m][0] - r) ? j : m), 0);
    a.set(rgb[k], i * 4);
  }
  for (const [r, w, op] of bands) {
    const ww = Math.max(w, px * 2), o = op * Math.min(1, w / ww); // dải hẹp hơn một điểm ảnh thì chia bớt độ đục
    for (let i = Math.max(0, Math.floor((r - ww - inner) / px)); i < Math.min(W, (r + ww - inner) / px); i++) {
      const x = Math.abs(inner + (i + 0.5) * px - r) / (ww / 2), k = o * (x < 0.7 ? 1 : Math.max(0, 1 - (x - 0.7) / 0.6));
      a[i * 4 + 3] = Math.max(a[i * 4 + 3], k);
    }
  }
  const t = new DataTexture(new Uint8Array(a.map((v) => Math.round(v * 255))), W, 1, RGBAFormat);
  t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const geometry = (() => { // vòng đơn vị: x = góc, y = 0 (trong) hoặc 1 (ngoài)
  const g = new BufferGeometry(), v = [], idx = [], N = 360;
  for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; v.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 1, Math.sin(a)); }
  for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  g.setAttribute('position', new Float32BufferAttribute(v, 3)); g.setIndex(idx);
  return g;
})();

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec2 uRing; uniform mat3 uAxes;
varying vec3 vP;
void main() {
  // Nới nhẹ mép ngoài để đa giác 360 cạnh không cắt mất vành tròn
  float r = position.y > .5 ? uRing.y * 1.0002 : uRing.x;
  vP = uAxes * vec3(position.x * r, 0., position.z * r);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.);
  #include <logdepthbuf_vertex>
}`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${DITHER}
uniform sampler2D ringMap;
uniform vec2 uRing;
uniform vec3 uSun, uCam, uNorth, uShape;
uniform mat3 uAxes;
uniform float uFade, uGain, uForward, uAmbient;
varying vec3 vP;
void main() {
  #include <logdepthbuf_fragment>
  float u = (length(vP) - uRing.x) / (uRing.y - uRing.x);
  if (u <= 0. || u >= 1.) discard;
  vec4 t = texture2D(ringMap, vec2(u, .5));
  vec3 L = normalize(uSun - vP), V = normalize(uCam - vP);
  float sl = dot(L, uNorth), sv = dot(V, uNorth);
  float a0 = max(abs(sl), .012), a1 = max(abs(sv), .02);
  float tau = -log(max(1. - t.a, .003));

  // Bóng của hành tinh đổ lên vành
  mat3 inv = transpose(uAxes);
  vec3 p = (inv * vP) / uShape, l = normalize((inv * L) / uShape);
  float b = dot(p, l), dd = sqrt(max(dot(p, p) - b * b, 0.)), w = max(fwidth(dd), .0015);
  float lit = b < 0. ? smoothstep(1. - w, 1. + w, dd) : 1.;

  // Lớp hạt mỏng: cùng phía Mặt Trời thì phản xạ, khác phía thì ánh sáng lọt qua
  float I = sl * sv > 0.
    ? a0 / (a0 + a1) * (1. - exp(-tau * (1. / a0 + 1. / a1))) * 1.5
    : a0 / (abs(a0 - a1) + 1e-3) * abs(exp(-tau / a0) - exp(-tau / a1)) * .8 + .035 * t.a;
  float fwd = pow(max(dot(-L, V), 0.), 6.);
  I *= uGain * (1. + uForward * fwd);
  float alpha = 1. - exp(-tau / a1);
  gl_FragColor = vec4(t.rgb * (I * lit + uAmbient * alpha), 1.);
  #include <colorspace_fragment>
  // Vành mờ nằm trước đĩa hành tinh sáng: trộn kiểu lớp phủ để không cộng thành vệt chói
  float glow = dot(gl_FragColor.rgb, vec3(.3333));
  gl_FragColor = vec4(dither(gl_FragColor.rgb), max(alpha, glow)) * uFade;
}`;

export class Rings {
  constructor(name) {
    const s = this.sys = SYSTEMS[name];
    this.material = new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide, transparent: true, depthWrite: false,
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: {
        ringMap: { value: null }, uRing: { value: new Vector2(s.inner, s.outer) }, uSun: { value: new Vector3() }, uCam: { value: new Vector3() },
        uNorth: { value: new Vector3() }, uShape: { value: new Vector3() }, uAxes: { value: new Matrix3() }, uFade: { value: 0 },
        uGain: { value: s.gain }, uForward: { value: s.forward ?? 0 }, uAmbient: { value: 0 },
      },
    });
    this.mesh = new Mesh(geometry, this.material);
    this.mesh.renderOrder = 4;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this.texture = null;
  }

  async load() {
    if (this.loading) return;
    this.loading = true;
    try {
      this.texture = this.sys.file ? await loadTexture(this.sys.file, { clamp: true }) : bandTexture(this.sys);
      this.material.uniforms.ringMap.value = this.texture;
    } catch { this.loading = false; }
  }
}
