import { AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Mesh, Points, ShaderMaterial, Vector3 } from 'three';
import { AU, eqjToScene } from '../sim/math.js';
import { DITHER } from './glsl.js';
import { grab } from './grab.js';
import { loadTexture } from './textures.js';

const FAR_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
  gl_Position = vec4(p.xy, p.w * .999999, p.w);
}`;

const box = new BoxGeometry(2, 2, 2);
const backdrop = (fragmentShader, uniforms, order, extra = {}) => {
  const m = new Mesh(box, new ShaderMaterial({ vertexShader: FAR_VERT, fragmentShader, uniforms, side: BackSide, depthTest: false, depthWrite: false, ...extra }));
  m.frustumCulled = false; m.renderOrder = order;
  return m;
};

/** Dải Ngân Hà của NASA, đặt đúng hướng theo toạ độ thiên văn. */
export function milkyWay() {
  const mesh = backdrop(/* glsl */ `
uniform sampler2D map; uniform float uGain; varying vec3 vDir;
${DITHER}
void main() {
  vec3 d = normalize(vDir), e = vec3(d.x, -d.z, d.y);                       // cảnh → hoàng đạo
  vec3 q = vec3(e.x, .9174821 * e.y - .3977770 * e.z, .3977770 * e.y + .9174821 * e.z); // → xích đạo J2000
  float ra = atan(q.y, q.x), dec = asin(clamp(q.z, -1., 1.));
  vec3 c = texture2D(map, vec2(fract(.5 - ra / 6.2831853), dec / 3.1415927 + .5)).rgb;
  c *= smoothstep(-.02, .16, dot(c, vec3(.3333))); // nền trời giữa các dải sáng gần như đen
  gl_FragColor = vec4(c * uGain, 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb = dither(gl_FragColor.rgb);
}`, { map: { value: null }, uGain: { value: 0 } }, -10);
  mesh.visible = false;
  loadTexture('milkyway.webp', { mips: false }).then((t) => { mesh.material.uniforms.map.value = t; mesh.visible = true; }, () => {});
  return mesh;
}

/** Màu sao theo chỉ số B−V: sao nóng xanh trắng, sao nguội vàng cam. */
function starColor(bv) {
  const T = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)) / 100;
  const r = T <= 66 ? 255 : 329.7 * (T - 60) ** -0.1332;
  const g = T <= 66 ? 99.47 * Math.log(T) - 161.1 : 288.1 * (T - 60) ** -0.0755;
  const b = T >= 66 ? 255 : T <= 19 ? 0 : 138.5 * Math.log(T - 10) - 305;
  return [r, g, b].map((v) => Math.min(255, Math.max(0, v)));
}

/** 5.044 ngôi sao sáng nhất, đúng vị trí, độ sáng và màu. */
export async function stars() {
  const buf = new DataView(await grab('data/stars.bin', 'arrayBuffer'));
  const n = buf.byteLength / 8, pos = new Float32Array(n * 3), col = new Uint8Array(n * 3), mag = new Float32Array(n), v = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const o = i * 8;
    eqjToScene(buf.getInt16(o, true) / 32767, buf.getInt16(o + 2, true) / 32767, buf.getInt16(o + 4, true) / 32767, v);
    pos.set(v, i * 3);
    mag[i] = buf.getUint8(o + 6) / 31 - 1.5;
    col.set(starColor(buf.getUint8(o + 7) / 100 - 0.4), i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aColor', new BufferAttribute(col, 3, true));
  g.setAttribute('aMag', new BufferAttribute(mag, 1));
  const m = new Points(g, new ShaderMaterial({
    // Không đánh dấu transparent: nhờ vậy sao được vẽ trước hành tinh thay vì đè lên
    depthTest: false, depthWrite: false, blending: AdditiveBlending, uniforms: { uDpr: { value: 1 }, uGain: { value: 1 } },
    vertexShader: /* glsl */ `
attribute vec3 aColor; attribute float aMag; uniform float uDpr; varying vec3 vC; varying float vS;
void main() {
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
  gl_Position = vec4(p.xy, p.w * .999999, p.w);
  float f = pow(10., -.4 * (aMag - 1.));
  vS = (1.5 + 3.4 * pow(f, .33)) * uDpr;
  gl_PointSize = vS + 1.;
  vC = aColor * aColor * clamp(.20 + 1.1 * pow(f, .42), 0., 1.6);
}`,
    fragmentShader: /* glsl */ `
uniform float uGain; varying vec3 vC; varying float vS;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  gl_FragColor = vec4(vC * uGain * (exp(-r * r * 4.5)), 1.);
  #include <colorspace_fragment>
}`,
  }));
  m.frustumCulled = false; m.renderOrder = -9;
  return m;
}

/**
 * Mây bụi hoàng đạo: cộng ánh sáng tán xạ dọc tia nhìn qua đám mây có mật độ ∝ r^−1,3 (mô hình hình quạt đo bởi tàu Helios).
 * Đổi biến s = p·tan θ nên chỉ cần vài mẫu, kể cả khi nhìn sát Mặt Trời.
 */
export function zodiacal() {
  const mesh = backdrop(/* glsl */ `
uniform vec3 uCam; uniform float uGain; varying vec3 vDir;
${DITHER}
void main() {
  vec3 d = normalize(vDir);
  float s0 = dot(uCam, d); vec3 q = uCam - d * s0;
  float p = max(length(q), .035), R = 5.;
  if (p >= R) discard;
  float t0 = atan(s0 / p), tR = acos(p / R);
  if (t0 > tR) discard;
  t0 = max(t0, -tR);
  float sum = 0.; const int N = 12;
  for (int i = 0; i < N; i++) {
    float th = mix(t0, tR, (float(i) + .5) / float(N)), r = p / cos(th);
    float y = q.y + d.y * p * tan(th);
    sum += pow(cos(th), 1.3) * exp(-3.2 * abs(y) / r) * smoothstep(R, R * .35, r);
  }
  float I = sum * (tR - t0) / float(N) * pow(p, -1.55);
  I = 1. - exp(-I * uGain);
  gl_FragColor = vec4(dither(mix(vec3(.60, .46, .30), vec3(1., .88, .70), I) * I), 1.);
}`, { uCam: { value: new Vector3() }, uGain: { value: 0 } }, -5, { blending: AdditiveBlending });
  mesh.setCamera = (sunToCam) => mesh.material.uniforms.uCam.value.set(sunToCam[0] / AU, sunToCam[1] / AU, sunToCam[2] / AU);
  return mesh;
}
