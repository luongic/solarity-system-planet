import { AddEquation, BackSide, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from 'three';
import { DITHER } from './glsl.js';
import { SPHERE } from './rock.js';

// Tán xạ đơn tính trên bán kính hành tinh = 1. R: tán xạ phân tử, M: bụi và sương. H: độ cao đặc trưng.
const PRESETS = {
  earth: { top: 0.0135, R: [37, 86.4, 211], M: [16, 16, 16], Hr: 0.00126, Hm: 0.0002, g: 0.76, power: 4.4 },
  mars: { top: 0.02, R: [1.6, 2.6, 4.6], M: [30, 21, 14], Hr: 0.0032, Hm: 0.0032, g: 0.6, power: 3.4 },
  venus: { top: 0.018, R: [6, 12, 22], M: [70, 64, 50], Hr: 0.0011, Hm: 0.0021, g: 0.7, power: 2.6 },
  titan: { top: 0.19, R: [0.07, 0.07, 0.24], M: [13, 8.4, 3.4], Hr: 0.05, Hm: 0.014, g: 0.4, power: 2.7 },
  uranus: { top: 0.013, R: [10, 26, 34], M: [4, 6, 6], Hr: 0.0018, Hm: 0.0012, g: 0.5, power: 2.6 },
  neptune: { top: 0.013, R: [8, 20, 38], M: [3, 5, 7], Hr: 0.0018, Hm: 0.0012, g: 0.5, power: 2.6 },
  pluto: { top: 0.14, R: [0.02, 0.05, 0.13], M: [0.03, 0.055, 0.1], Hr: 0.04, Hm: 0.035, g: 0.86, power: 3.6 },
};

export const airUniforms = (name) => {
  const p = PRESETS[name];
  return {
    uTop: { value: 1 + p.top }, uAirR: { value: new Vector3(...p.R) }, uAirM: { value: new Vector3(...p.M) },
    uHr: { value: p.Hr }, uHm: { value: p.Hm }, uG: { value: p.g }, uPower: { value: p.power }, uAir: { value: 1 },
    uCamL: { value: new Vector3() }, uSunL: { value: new Vector3() },
  };
};

/** Ánh sáng khí quyển hắt vào mắt (S) và phần ánh sáng nền còn lọt qua (T) dọc đoạn thẳng dài tEnd từ o theo hướng d. */
export const SCATTER = /* glsl */ `
uniform vec3 uCamL, uSunL, uAirR, uAirM;
uniform float uHr, uHm, uG, uPower, uTop, uAir;

// Chiều dài quang học theo hướng Mặt Trời (hàm Chapman, xấp xỉ Schüler)
float chapman(float X, float c) {
  float k = sqrt(1.5707963 * X);
  if (c >= 0.) return k / ((k - 1.) * c + 1.);
  float X0 = X * sqrt(max(1. - c * c, 0.));
  return 2. * sqrt(1.5707963 * X0) * exp(min(X - X0, 40.)) - k / ((k - 1.) * -c + 1.);
}

void scatter(vec3 o, vec3 d, float tEnd, bool ground, out vec3 S, out vec3 T) {
  vec3 sR = vec3(0.), sM = vec3(0.); float oR = 0., oM = 0., prev = 0.;
  const int N = 14;
  for (int i = 0; i < N; i++) {
    // Lấy mẫu dày hơn ở chỗ khí quyển đặc: sát mặt đất hoặc giữa dây cung
    float u = (float(i) + 1.) / float(N), t;
    if (ground) t = tEnd * (1. - (1. - u) * (1. - u));
    else { float w = u * 2. - 1.; t = tEnd * .5 * (1. + sign(w) * pow(abs(w), 1.7)); }
    float ds = t - prev, m = prev + ds * .5; prev = t;
    vec3 p = o + d * m; float r = length(p), h = max(r - 1., 0.), c = dot(p, uSunL) / r;
    float dR = exp(-h / uHr), dM = exp(-h / uHm);
    oR += dR * ds; oM += dM * ds;
    float rmin = r * sqrt(max(1. - c * c, 0.));
    float lit = c > 0. ? 1. : smoothstep(1. - uHr, 1. + uHr * 2.5, rmin);
    vec3 tau = uAirR * (oR + dR * uHr * chapman(r / uHr, c)) + uAirM * 1.1 * (oM + dM * uHm * chapman(r / uHm, c));
    vec3 att = exp(-tau) * lit;
    sR += att * dR * ds; sM += att * dM * ds;
  }
  float cs = dot(d, uSunL), g2 = uG * uG;
  float pR = .0597 * (1. + cs * cs), pM = .1194 * ((1. - g2) * (1. + cs * cs)) / ((2. + g2) * pow(max(1. + g2 - 2. * uG * cs, 1e-3), 1.5));
  S = uPower * uAir * (sR * uAirR * pR + sM * uAirM * pM);
  T = exp(-(uAirR * oR + uAirM * 1.1 * oM) * uAir);
}
`;

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uTop;
varying vec3 vL;
void main() {
  vL = position * uTop;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vL, 1.);
  #include <logdepthbuf_vertex>
}`;

// Chỉ vẽ phần khí quyển nhô ra ngoài đĩa hành tinh; phần phủ lên bề mặt được tính ngay trong shader bề mặt.
const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${DITHER}
${SCATTER}
varying vec3 vL;
void main() {
  #include <logdepthbuf_fragment>
  vec3 q = vL - uCamL; float D = length(q); vec3 d = q / D;
  float b = dot(vL, d);
  if (b <= 0. || dot(vL, vL) - b * b < .994) discard;
  float s = min(2. * b, D);
  vec3 S, T;
  scatter(vL - d * s, d, s, false, S, T);
  gl_FragColor = vec4(1. - exp(-S), 1.);
  #include <colorspace_fragment>
  gl_FragColor = vec4(dither(gl_FragColor.rgb), 1. - dot(T, vec3(.3333)));
}`;

export function atmosphere(uniforms) {
  const mesh = new Mesh(SPHERE, new ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: BackSide, transparent: true, depthWrite: false, uniforms,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  }));
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}
