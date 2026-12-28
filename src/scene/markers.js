import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Points, ShaderMaterial } from 'three';

/** Chấm tròn kích thước cố định trên màn hình, thay cho thiên thể khi nó nhỏ hơn vài điểm ảnh. */
export class Markers {
  constructor(max = 80) {
    this.max = max;
    const g = this.geometry = new BufferGeometry();
    for (const [n, s] of [['position', 3], ['aColor', 3], ['aLook', 3]]) g.setAttribute(n, new BufferAttribute(new Float32Array(max * s), s).setUsage(DynamicDrawUsage));
    this.mesh = new Points(g, new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uDpr: { value: 1 } },
      vertexShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aColor, aLook; // aLook: bán kính px, độ đậm, viền
uniform float uDpr;
varying vec3 vC, vK;
void main() {
  vC = aColor; vK = aLook;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  gl_PointSize = (aLook.x * 2. + 14.) * uDpr;
  #include <logdepthbuf_vertex>
}`,
      fragmentShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uDpr;
varying vec3 vC, vK;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(gl_PointCoord - .5) * (vK.x * 2. + 14.), px = 1. / uDpr;
  float dot_ = smoothstep(vK.x + px, vK.x - px, r);
  float ring = vK.z * smoothstep(1.1, .3, abs(r - vK.x - 4.));
  float a = max(dot_, ring * .8) * vK.y;
  if (a < .01) discard;
  gl_FragColor = vec4(vC, a);
  #include <colorspace_fragment>
}`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.colors = new Map();
    this.n = 0;
  }

  begin() { this.n = 0; }

  add(rel, hex, radius, alpha, ring = 0) {
    if (this.n >= this.max) return;
    let c = this.colors.get(hex);
    if (!c) this.colors.set(hex, c = new Color(hex));
    const { position, aColor, aLook } = this.geometry.attributes, i = this.n++;
    position.setXYZ(i, rel[0], rel[1], rel[2]);
    aColor.setXYZ(i, c.r, c.g, c.b);
    aLook.setXYZ(i, radius, alpha, ring);
  }

  end(dpr) {
    this.mesh.material.uniforms.uDpr.value = dpr;
    this.geometry.setDrawRange(0, this.n);
    for (const a of Object.values(this.geometry.attributes)) a.needsUpdate = true;
  }
}
