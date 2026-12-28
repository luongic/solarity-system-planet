import { Matrix3, Mesh } from 'three';
import { TAU, cross, dot, len, sub } from '../sim/math.js';
import { atmosphere } from './atmosphere.js';
import { CometTail } from './comet.js';
import { OrbitLine } from './orbits.js';
import { Rings } from './rings.js';
import { SPHERE, SPHERE_LOW, rockGeometry } from './rock.js';
import { MAX_OCC, surfaceMaterial } from './surface.js';
import { loadTexture } from './textures.js';

const SUN_R = 695700;
const MAX_SPIN = TAU; // vòng quay hiển thị tối đa 1 vòng/giây; nhanh hơn mắt sẽ thấy như quay ngược

export class BodyVisual {
  constructor(body, scene) {
    this.body = body;
    this.scene = scene;
    this.axes = new Matrix3();
    this.spinOffset = 0;
    this.clamped = false;
    this.fade = { map: 0, normal: 0, extra: 0, ring: 0 };
    if (body.info.parent) { this.orbit = new OrbitLine(body.info.color); scene.add(this.orbit.mesh); }
    if (body.info.comet) { this.tail = new CometTail(body.info.comet); scene.add(this.tail.mesh); }
  }

  /** Hướng quay hiển thị. Khi tua quá nhanh thì giới hạn tốc độ nhưng giữ đúng chiều; chậm lại thì về đúng góc thật. */
  spin(dt, rate, moving) {
    const b = this.body, w = (b.spinRate * (moving ? rate : 0)) / 86400;
    this.clamped = Math.abs(w) > MAX_SPIN * 1.02 && b.info.spin !== 'sync';
    if (this.clamped) this.spinOffset = (this.spinOffset + (Math.sign(w) * MAX_SPIN - w) * dt) % TAU;
    else if (this.spinOffset) {
      if (this.spinOffset > Math.PI) this.spinOffset -= TAU;
      if (this.spinOffset < -Math.PI) this.spinOffset += TAU;
      this.spinOffset *= Math.exp(-dt * 6);
      if (Math.abs(this.spinOffset) < 1e-5) this.spinOffset = 0;
    }
    const c = Math.cos(this.spinOffset), s = Math.sin(this.spinOffset), N = b.axisN, X = b.axisX, q = cross(N, X);
    const x = [X[0] * c + q[0] * s, X[1] * c + q[1] * s, X[2] * c + q[2] * s], z = cross(x, N);
    this.axes.set(x[0], N[0], z[0], x[1], N[1], z[1], x[2], N[2], z[2]);
  }

  build() {
    const { info } = this.body;
    this.material = surfaceMaterial(info);
    const rocky = info.lumpy || info.rock;
    this.mesh = new Mesh(rocky ? rockGeometry(info.id, info.lumpy ?? 0, info.map ? 0 : info.lumpy > 0.04 ? 110 : 60) : SPHERE, this.material);
    this.rocky = !!rocky;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.scene.add(this.mesh);
    if (info.atmo) { this.air = atmosphere(this.material.uniforms); this.scene.add(this.air); }
    if (info.rings) { this.rings = new Rings(info.rings); this.scene.add(this.rings.mesh); }
  }

  request() {
    if (this.requested) return;
    this.requested = true;
    const { info } = this.body, u = this.material.uniforms, file = info.map && `${info.map}.webp`;
    if (file) loadTexture(file).then((t) => { u.map.value = t; this.fade.map = 1e-3; }, () => {});
    if (info.normal) loadTexture(`${info.normal}.jpg`, { data: true }).then((t) => { u.normalMap.value = t; this.fade.normal = 1e-3; }, () => {});
    if (info.earth) {
      loadTexture('earth_normal_water.jpg', { data: true }).then((t) => { u.normalMap.value = t; this.fade.normal = 1e-3; }, () => {});
      Promise.all([loadTexture('earth_night.webp'), loadTexture('earth_clouds.webp', { data: true })]).then(([n, c]) => { u.nightMap.value = n; u.cloudMap.value = c; this.fade.extra = 1e-3; }, () => {});
    }
    this.rings?.load();
  }

  update({ rel, camRel, sunRel, k, px, ambient, dt, occluders, eclipses, hidden }) {
    const show = px > 0.45 && !hidden;
    if (!show) {
      if (this.mesh) { this.mesh.visible = false; if (this.air) this.air.visible = false; if (this.rings) this.rings.mesh.visible = false; }
      return;
    }
    if (!this.mesh) this.build();
    if (px > 3) this.request();
    const { info, axisN } = this.body, u = this.material.uniforms, e = this.axes.elements;
    const [a, b, c] = info.radii, sx = a * k, sy = c * k, sz = b * k;
    this.mesh.visible = true;
    if (!this.rocky) this.mesh.geometry = px < 24 ? SPHERE_LOW : SPHERE;
    this.mesh.matrix.set(e[0] * sx, e[3] * sy, e[6] * sz, rel[0], e[1] * sx, e[4] * sy, e[7] * sz, rel[1], e[2] * sx, e[5] * sy, e[8] * sz, rel[2], 0, 0, 0, 1);

    const f = this.fade;
    for (const key of ['map', 'normal', 'extra', 'ring']) if (f[key] > 0 && f[key] < 1) f[key] = Math.min(1, f[key] + dt * 2.2);
    u.uMapMix.value = f.map; u.uNormalMix.value = f.normal; u.uExtraMix.value = f.extra;
    u.uSun.value.set(...sunRel); u.uCam.value.set(...camRel); u.uNorth.value.set(...axisN);
    u.uShape.value.set(sx, sy, sz); u.uAxes.value.copy(this.axes); u.uAmbient.value = ambient;

    let n = 0;
    if (eclipses && px > 6) {
      for (const o of occluders) {
        if (n >= MAX_OCC) break;
        if (o.body === this.body || !this.shadowHits(o, sunRel)) continue;
        u.uOcc.value[n].set(o.d[0], o.d[1], o.d[2], o.r);
        // Ánh sáng đỏ lọt qua khí quyển Trái Đất làm nên "trăng máu"
        if (o.body.id === 'earth') u.uOccTint.value[n].set(0.085, 0.02, 0.008); else u.uOccTint.value[n].set(0, 0, 0);
        n++;
      }
    }
    u.uNOcc.value = n;

    if (this.air) {
      this.air.visible = px > 7;
      const L = this.local(sunRel, sx, sy, sz), l = len(L);
      u.uSunL.value.set(L[0] / l, L[1] / l, L[2] / l); u.uCamL.value.set(...this.local(camRel, sx, sy, sz));
      u.uAir.value = Math.min(1, Math.max(0, (px - 7) / 10));
      this.air.matrix.copy(this.mesh.matrix);
    }
    if (this.rings) {
      const { mesh, material, texture, sys } = this.rings, v = material.uniforms;
      if (texture && !f.ring) f.ring = 1e-3;
      mesh.visible = !!texture && px > 1.2;
      u.ringMap.value = texture; u.uRingMix.value = f.ring; u.uRing.value.set(sys.inner * k, sys.outer * k);
      if (mesh.visible) {
        v.uSun.value.copy(u.uSun.value); v.uCam.value.copy(u.uCam.value); v.uNorth.value.copy(u.uNorth.value);
        v.uShape.value.copy(u.uShape.value); v.uAxes.value.copy(this.axes); v.uRing.value.copy(u.uRing.value);
        v.uFade.value = f.ring * Math.min(1, (px - 1.2) / 3); v.uAmbient.value = ambient * 1.5;
        mesh.matrix.makeTranslation(rel[0], rel[1], rel[2]);
      }
    }
  }

  /** Đổi véc-tơ sang hệ trục riêng của thiên thể, chia cho bán kính từng trục. */
  local(v, sx, sy, sz) {
    const e = this.axes.elements;
    return [(v[0] * e[0] + v[1] * e[1] + v[2] * e[2]) / sx, (v[0] * e[3] + v[1] * e[4] + v[2] * e[5]) / sy, (v[0] * e[6] + v[1] * e[7] + v[2] * e[8]) / sz];
  }

  /** Bóng của vật thể kia có chạm tới thiên thể này không? */
  shadowHits(o, sunRel) {
    o.d = sub(o.body.pos, this.body.pos);
    const D = len(sunRel), s = dot(o.d, sunRel) / D;
    if (s <= 0 || s > D) return false;
    const off = Math.sqrt(Math.max(dot(o.d, o.d) - s * s, 0));
    return off < this.body.radius + o.r + (s * SUN_R) / D;
  }
}
