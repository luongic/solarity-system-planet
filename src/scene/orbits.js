import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector2, Vector3 } from 'three';

// Mỗi đỉnh lưu góc lệch δ so với vị trí hiện tại của thiên thể, dày dần khi tới gần nó.
// Nhờ công thức hiệu r(E0+δ) − r(E0), đường luôn đi đúng qua tâm thiên thể và không rung dù phóng to tới sát bề mặt.
const HALF = 300;
const geometry = (() => {
  const g = new BufferGeometry(), v = [], idx = [];
  for (let i = -HALF; i <= HALF; i++) for (const s of [-1, 1]) v.push(i / HALF, s, 0);
  for (let i = 0; i < HALF * 2; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  g.setAttribute('position', new Float32BufferAttribute(v, 3)); g.setIndex(idx);
  return g;
})();

const res = new Vector2(1, 1);

export const setOrbitResolution = (w, h) => res.set(w, h);

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec3 uP, uQ; uniform float uE0, uWidth; uniform vec2 uRes;
varying float vSide, vAge, vDist;
void main() {
  float t = position.x, d = sign(t) * pow(abs(t), 3.) * PI, h = .5 * d;
  vec3 p = 2. * sin(h) * (cos(uE0 + h) * uQ - sin(uE0 + h) * uP);
  vec3 tg = normalize(cos(uE0 + d) * uQ - sin(uE0 + d) * uP);
  vec4 c = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  vec4 dc = projectionMatrix * vec4(mat3(modelViewMatrix) * tg, 0.);
  // Hướng của đường trên màn hình; công thức vẫn đúng khi đỉnh nằm sau camera
  vec2 dir = (dc.xy * c.w - c.xy * dc.w) / max(abs(c.w), 1e-6) * uRes;
  dir /= max(length(dir), 1e-9);
  c.xy += vec2(-dir.y, dir.x) * position.y * (uWidth + 1.) / uRes * c.w;
  gl_Position = c;
  vSide = position.y * (uWidth + 1.);
  vAge = (d < 0. ? -d : PI2 - d) / PI2;
  vDist = length(p);
  #include <logdepthbuf_vertex>
}`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uColor; uniform float uAlpha, uWidth, uNear;
varying float vSide, vAge, vDist;
void main() {
  #include <logdepthbuf_fragment>
  float aa = clamp((uWidth + 1. - abs(vSide)) * .5 + .0, 0., 1.);
  // Vệt sáng phía sau cho biết chiều chuyển động
  float trail = mix(.20, 1., pow(1. - vAge, 1.7));
  float a = uAlpha * trail * aa * smoothstep(uNear, uNear * 3.5, vDist);
  if (a < .003) discard;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`;

export class OrbitLine {
  constructor(color) {
    const c = new Color(color);
    this.material = new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: DoubleSide,
      uniforms: {
        uP: { value: new Vector3() }, uQ: { value: new Vector3() }, uE0: { value: 0 }, uWidth: { value: 1.3 }, uRes: { value: res },
        uColor: { value: c }, uAlpha: { value: 0 }, uNear: { value: 0 },
      },
    });
    this.mesh = new Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 1;
    this.alpha = 0;
  }

  update(orbit, rel, scale, near, alpha, width, dt) {
    this.alpha += (alpha - this.alpha) * Math.min(1, dt * 7);
    this.mesh.visible = this.alpha > 0.004;
    if (!this.mesh.visible) return;
    const u = this.material.uniforms;
    u.uP.value.set(...orbit.P).multiplyScalar(scale);
    u.uQ.value.set(...orbit.Q).multiplyScalar(scale);
    u.uE0.value = orbit.E0;
    u.uAlpha.value = this.alpha;
    u.uNear.value = near;
    u.uWidth.value = width;
    this.mesh.matrix.setPosition(rel[0], rel[1], rel[2]);
  }
}
