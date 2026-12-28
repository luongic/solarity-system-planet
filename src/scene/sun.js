import { AdditiveBlending, Matrix3, Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from 'three';
import { DITHER, NOISE } from './glsl.js';
import { SPHERE } from './rock.js';

// Vết đen: mọc thành cặp ở vĩ độ 8–30° hai bên xích đạo. xyz = hướng, w = bán kính góc
const SPOTS = (() => {
  const list = [];
  let s = 20261;
  const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 8; i++) {
    const lon = (i + 0.7 * R()) * 0.785, lat = (i % 2 ? 1 : -1) * (0.14 + 0.36 * R()), size = 0.010 + 0.026 * R() ** 2;
    for (const [dx, dy, k] of [[0, 0, 1], [0.05 + size * 1.6, 0.02 * (i % 2 ? 1 : -1), 0.62]]) {
      const a = lon + dx, b = lat + dy;
      list.push(new Vector4(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a), size * k));
    }
  }
  return list;
})();

const surface = () => new ShaderMaterial({
  uniforms: {
    uSpots: { value: SPOTS }, uCam: { value: new Vector3() }, uAxes: { value: new Matrix3() }, uR: { value: 1 }, uTime: { value: 0 }, uNear: { value: 0 } },
  vertexShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform mat3 uAxes; uniform float uR;
varying vec3 vO, vN, vP;
void main() {
  vO = position; vN = uAxes * position; vP = vN * uR;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  #include <logdepthbuf_vertex>
}`,
  fragmentShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${NOISE}
${DITHER}
uniform vec3 uCam; uniform float uTime, uNear; uniform vec4 uSpots[16];
varying vec3 vO, vN, vP;
void main() {
  #include <logdepthbuf_fragment>
  float mu = max(dot(normalize(vN), normalize(uCam - vP)), 0.);
  // Tối dần về rìa: ánh sáng xanh giảm nhanh hơn nên rìa ngả vàng
  vec3 limb = 1. - vec3(.42, .60, .78) * (1. - mu) - vec3(.08, .12, .14) * (1. - mu) * (1. - mu);
  vec3 n = normalize(vO), col = vec3(1., .955, .865) * limb;
  if (uNear > 0.) {
    float g = fbm(n * 95. + vec3(0., uTime * .06, 0.)), c = fbm(n * 14. - uTime * .01);
    float umbra = 0., penumbra = 0., plage = 0., w = (g - .5) * 1.7 + (c - .5) * .6;
    for (int i = 0; i < 16; i++) {
      float x = length(n - uSpots[i].xyz) / uSpots[i].w;
      penumbra = max(penumbra, smoothstep(1.12, .92, x + w * .5));
      umbra = max(umbra, smoothstep(.52, .40, x + w * .35));
      plage = max(plage, smoothstep(5., 1.2, x + w * 4.));
    }
    // Hạt đối lưu, vệt sáng quanh vết đen (rõ hơn ở gần rìa), rồi vùng nửa tối và vùng tối
    vec3 grain = vec3(1., .93, .80) * (1. + (g - .5) * .30 + (c - .5) * .16 + plage * (g * .22) * (1.3 - mu));
    grain *= mix(vec3(1.), vec3(.60, .50, .38), penumbra) * mix(vec3(1.), vec3(.20, .16, .13), umbra);
    col = mix(col, limb * grain, uNear);
  }
  gl_FragColor = vec4(col * mix(1.25, .86, uNear), 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb = dither(gl_FragColor.rgb);
}`,
});

const glow = () => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending,
  uniforms: { uCore: { value: 0.1 }, uGain: { value: 1 }, uNear: { value: 0 }, uTime: { value: 0 } },
  vertexShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vQ;
void main() {
  vQ = position.xy * 2.;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  #include <logdepthbuf_vertex>
}`,
  fragmentShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${NOISE}
${DITHER}
uniform float uCore, uGain, uNear, uTime;
varying vec2 vQ;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vQ); if (r >= 1.) discard;
  float x = max(r - uCore, 0.) / (1. - uCore), edge = (1. - x) * (1. - x);
  float halo = .055 / (.055 + x) * edge, core = exp(-x * 26.);
  vec3 col = vec3(1., .93, .80) * core + vec3(1., .80, .55) * halo * .42;
  if (uNear > 0.) {
    // Nhìn gần: thay quầng chói bằng nhật hoa mỏng, có các tia toả ra như khi nhật thực toàn phần
    float R = max(r / uCore, 1.); vec2 u = vQ / r;
    float rays = fbm(vec3(u * 2.6, R * .35 - uTime * .015)) * .7 + fbm(vec3(u * 7., R * .5 + uTime * .02)) * .5;
    float k = (.50 * pow(R, -9.) + .34 * pow(R, -2.6) * mix(.35, 1.5, rays)) * edge;
    col = mix(col, vec3(1., .86, .66) * k, uNear) * (1. - uNear * smoothstep(uCore * 1.003, uCore * .992, r));
  }
  gl_FragColor = vec4(dither(col * uGain), 1.);
}`,
});

export class SunVisual {
  constructor() {
    this.mesh = new Mesh(SPHERE, surface());
    this.glow = new Mesh(new PlaneGeometry(1, 1), glow());
    for (const m of [this.mesh, this.glow]) { m.frustumCulled = false; m.matrixAutoUpdate = false; }
    this.glow.renderOrder = 3;
  }

  /** @param visible phần đĩa Mặt Trời không bị thiên thể khác che khi nhìn từ camera */
  update({ rel, axes, R, camRel, camera, pxRadius, viewH, visible, clock }) {
    const u = this.mesh.material.uniforms;
    u.uCam.value.set(...camRel); u.uAxes.value.copy(axes); u.uR.value = R; u.uTime.value = clock;
    const d = Math.hypot(...camRel);
    u.uNear.value = Math.min(1, Math.max(0, (pxRadius - 14) / 90));
    const e = axes.elements;
    this.mesh.matrix.set(e[0] * R, e[3] * R, e[6] * R, rel[0], e[1] * R, e[4] * R, e[7] * R, rel[1], e[2] * R, e[5] * R, e[8] * R, rel[2], 0, 0, 0, 1);
    // Quầng sáng: giữ kích thước tối thiểu trên màn hình để từ xa vẫn nhận ra Mặt Trời
    const px = Math.min(Math.max(pxRadius * 3.4, 46 + pxRadius * 2.2), viewH * 1.6);
    const size = (R / Math.max(pxRadius, 1e-6)) * px * 2;
    const c = camera.matrixWorld.elements;
    this.glow.matrix.set(c[0] * size, c[4] * size, c[8] * size, rel[0], c[1] * size, c[5] * size, c[9] * size, rel[1], c[2] * size, c[6] * size, c[10] * size, rel[2], 0, 0, 0, 1);
    this.glow.material.uniforms.uCore.value = Math.min(0.9, pxRadius / px);
    this.glow.material.uniforms.uGain.value = visible;
    this.glow.material.uniforms.uNear.value = u.uNear.value; this.glow.material.uniforms.uTime.value = clock;
    this.glow.visible = d > R * 1.02;
  }
}
