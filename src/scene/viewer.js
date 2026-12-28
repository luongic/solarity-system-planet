import { BufferGeometry, Color, Float32BufferAttribute, LineBasicMaterial, LineSegments, Scene, WebGLRenderer } from 'three';
import { BODIES, REGIONS } from '../data/bodies.js';
import { Body, SolarSystem, timeFromDate } from '../sim/ephemeris.js';
import { AU, TAU, clamp, cross, dot, len, mix, norm, smooth, sub } from '../sim/math.js';
import { BodyVisual } from './body-visual.js';
import { CameraRig } from './camera.js';
import { Labels } from './labels.js';
import { Markers } from './markers.js';
import { setOrbitResolution } from './orbits.js';
import { Quality } from './quality.js';
import { milkyWay, stars, zodiacal } from './sky.js';
import { SunVisual } from './sun.js';
import { Swarm, oortCloud } from './swarm.js';
import { initTextures } from './textures.js';

// Chế độ "phóng to": hành tinh ×1.500, Mặt Trời ×35, quỹ đạo vệ tinh nén lại để không nằm trong lòng hành tinh
export const BIG = 1500, BIG_SUN = 35;
const SQUEEZE = 0.35;
const RING_EDGE = { saturn: 2.34 };
const RANK = { star: 0, planet: 1, dwarf: 3, moon: 4, comet: 6, far: 6.5, asteroid: 7, picked: 0.5 };
const DOT = { planet: 3.4, dwarf: 2.4, moon: 2.3, comet: 2.2, far: 2.1, asteroid: 1.9, picked: 3 };
const ORBIT_ALPHA = { planet: 0.62, dwarf: 0.22, moon: 0.42, comet: 0.16, far: 0.1, asteroid: 0, picked: 0.6 };
const IRREGULAR = new Set(['himalia', 'phoebe', 'nereid', 'hyperion', 'amalthea', 'proteus', 'styx', 'nix', 'kerberos', 'hydra']);
const REGION_LABELS = { belt: [2.75, 'asteroids'], trojans: [5.2, 'asteroids'], kuiper: [44, 'kuiper'], oort: [52000, 'oort'] };

export class Viewer {
  /** @param onPick (id) khi chọn một thiên thể hoặc một vùng; (null, mô tả) khi chọn một chấm tiểu hành tinh */
  constructor({ canvas, labels, clock, onPick }) {
    this.clock = clock;
    this.options = { orbits: true, labels: true, asteroids: true, kuiper: true, dust: true, oort: true, sky: true, fill: false, axis: false };
    this.renderer = new WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 1);
    initTextures(this.renderer);
    this.scene = new Scene();
    this.system = new SolarSystem(BODIES);
    this.big = 0; this.goalBig = 0;
    this.time = 0;
    this.insets = { l: 0, r: 0, t: 0, b: 0 }; // phần màn hình bị bảng điều khiển che
    this.busy = [0, 0, 0, 0]; // ô chứa thanh công cụ, không đặt nhãn vào đó

    this.sun = new SunVisual();
    this.scene.add(this.sun.mesh, this.sun.glow);
    this.visuals = new Map(this.system.bodies.map((b) => [b.id, new BodyVisual(b, this.scene)]));
    this.markers = new Markers();
    this.scene.add(this.markers.mesh);
    this.milky = milkyWay(); this.dust = zodiacal(); this.oort = oortCloud();
    this.scene.add(this.milky, this.dust, this.oort);
    this.axisLine = axisLine();
    this.scene.add(this.axisLine);
    this.ready = Promise.all([
      stars().then((s) => { this.stars = s; this.scene.add(s); }),
      Swarm.load().then((s) => { this.swarm = s; this.scene.add(...Object.values(s.layers)); }),
    ]).catch((e) => console.warn('Thiếu dữ liệu nền:', e));

    this.labels = new Labels(labels, (id) => onPick(id));
    for (const b of BODIES) this.labels.add(b.id, b.name, b.color, b.group);
    for (const r of REGIONS) if (REGION_LABELS[r.id]) this.labels.add(r.id, r.name, r.color, 'region');

    this.screen = new Map();
    this.pointer = [-1e4, -1e4];
    this.rig = new CameraRig(canvas, {
      tap: (x, y, touch) => this.tap(x, y, touch, onPick),
      hover: (x, y) => { this.pointer = [x, y]; },
    });
    this.focus = this.system.get('sun');
    this.region = null;
    this.origin = [0, 0, 0];
    this.quality = new Quality(() => this.resize());
    this.resize();
  }

  // ---- kích thước hiển thị -------------------------------------------------
  scaleOf(b) { return Math.exp(this.big * Math.log(b.id === 'sun' ? BIG_SUN : BIG)); }
  radius(b) { return b.radius * this.scaleOf(b); }

  display() {
    for (const b of this.system.bodies) {
      b.k = this.scaleOf(b);
      b.dpos = b.pos; b.stretch = 1;
      if (b.info.group !== 'moon' || !this.big) continue;
      const p = b.parent, base = RING_EDGE[p.id] ?? 1, rho = b.orbit.a / p.radius;
      b.stretch = (b.k * base * (rho / base) ** mix(1, SQUEEZE, this.big)) / rho;
      b.dpos = [p.dpos[0] + b.rel[0] * b.stretch, p.dpos[1] + b.rel[1] * b.stretch, p.dpos[2] + b.rel[2] * b.stretch];
    }
  }

  setBig(on) { this.goalBig = on ? 1 : 0; }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.dpr = Math.max(0.7, Math.min(devicePixelRatio || 1, 2) * this.quality.level);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.rig.resize(w, h);
    setOrbitResolution(w, h);
    this.labels.measure();
    this.w = w; this.h = h;
  }

  /** Báo cho khung nhìn biết các bảng đang che những mép nào, để vật thể luôn nằm giữa phần còn trống. */
  setInsets(insets, busy) {
    Object.assign(this.insets, insets);
    this.busy = busy;
    const { l, r, t, b } = this.insets;
    this.rig.goalShift = [(r - l) / 2, (b - t) / 2];
  }

  // ---- điều hướng ----------------------------------------------------------
  frameOf(b) { return b.id === 'sun' ? 0 : Math.atan2(b.dpos[0], b.dpos[2]); }
  free() { const { l, r, t, b } = this.insets; return { w: Math.max(this.w - l - r, 120), h: Math.max(this.h - t - b, 120) }; }

  /** Khoảng cách để một quả cầu bán kính r chiếm phần frac của vùng nhìn trống. */
  fit(r, frac) { const f = this.free(); return (r * this.rig.focal) / (Math.min(f.w, f.h) * 0.5 * frac); }

  /** Khoảng cách để cả vòng tròn bán kính r trên mặt hoàng đạo nằm gọn trong vùng nhìn trống. */
  fitCircle(r, pitch, frac = 0.94, ball = false) {
    const f = this.free(), F = this.rig.focal, s = Math.sin(pitch), c = Math.cos(pitch);
    const inside = (D) => {
      if (ball) return (r * F) / D < Math.min(f.w, f.h) * 0.5 * frac;
      for (let a = 0; a < TAU; a += 0.1) {
        const x = Math.sin(a), z = Math.cos(a), w = D / r - z * c;
        if (w <= 0 || (Math.abs(x) / w) * F > f.w * 0.5 * frac || (Math.abs(z * s) / w) * F > f.h * 0.5 * frac) return false;
      }
      return true;
    };
    let lo = r * 0.5, hi = r * 60;
    for (let i = 0; i < 30; i++) { const m = Math.sqrt(lo * hi); if (inside(m)) hi = m; else lo = m; }
    return hi;
  }

  /** Toàn cảnh. span: bán kính (AU) cần nằm gọn trong khung hình, mặc định tới hết quỹ đạo Sao Mộc. */
  goHome(instant = false, { span = 5.45, pitch } = {}) {
    this.region = null;
    const f = this.free();
    pitch ??= f.w < f.h ? 0.95 : 0.62;
    this.framing = () => this.fitCircle(span * AU, pitch, 0.97);
    this.flyTo(this.system.get('sun'), { dist: this.framing(), yaw: 0.75, pitch, instant });
  }

  goRegion(r, instant) {
    this.region = r;
    this.framing = () => this.fitCircle(r.fit * AU, r.pitch, 0.92, r.id === 'oort');
    this.flyTo(this.system.get('sun'), { dist: this.framing(), yaw: this.rig.goalYaw, pitch: r.pitch, instant });
  }

  /**
   * Bay tới một thiên thể. sunward: đứng gần thẳng hàng với Mặt Trời để thấy trọn nửa sáng (xem nhật thực, nguyệt thực).
   * tail: lùi ra cho thấy cả đuôi sao chổi. at: thời điểm sẽ xem, nếu khác hiện tại.
   */
  goBody(b, instant, { sunward = false, tail = false, at = this.clock.ms } = {}) {
    this.region = null;
    const { info } = b, frame = this.frameOf(b);
    const from = this.cameraFrom(b);
    let extent = () => [this.radius(b), 0.62], pitch = 0.2; // bán kính cần thấy và phần khung hình nó chiếm
    // Đứng chếch khoảng 45° so với hướng Mặt Trời, ở bên nào gần camera hiện tại hơn
    const now = Math.atan2(from[0], from[2]) - frame, side = Math.sin(now - Math.PI) >= 0 ? 1 : -1;
    let yaw = Math.PI + side * (sunward ? 0.22 : 0.8);
    if (sunward) pitch = 0.1;
    if (b.id === 'sun') { yaw = this.rig.goalYaw; pitch = 0.25; extent = () => [this.radius(b), 0.55]; }
    if (info.rings === 'saturn') {
      extent = () => [this.radius(b) * 2.4, 0.92];
      // Đứng ở phía vành đai được chiếu sáng, chếch khoảng 17° so với mặt vành
      const want = (Math.sign(dot(b.pos, b.axisN)) * -1 || 1) * 0.3;
      let best = 9;
      for (let p = -1.1; p <= 1.1; p += 0.02) {
        const y = yaw + frame, d = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
        const e = Math.abs(Math.asin(clamp(dot(d, b.axisN), -1, 1)) - want) + Math.abs(p) * 0.05;
        if (e < best) { best = e; pitch = p; }
      }
    }
    if (tail || (info.comet && (this.visuals.get(b.id).tail.act ?? 0) > 0.02)) { extent = () => [0.24 * AU, 0.9]; [yaw, pitch] = this.above(b, at); }
    this.framing = () => this.fit(...extent());
    this.flyTo(b, { dist: this.framing(), yaw, pitch, instant });
  }

  /** Hướng nhìn gần như vuông góc với mặt phẳng quỹ đạo vào thời điểm at: từ đây thấy rõ hai đuôi sao chổi tách nhau. */
  above(b, at) {
    this.system.update(timeFromDate(at));
    const n = norm(cross(b.pos, b.vel)), frame = Math.atan2(b.pos[0], b.pos[2]), s = n[1] < 0 ? -1 : 1;
    this.system.update(timeFromDate(this.clock.ms));
    return [Math.atan2(n[0] * s, n[2] * s) - frame, clamp(Math.asin(n[1] * s), 0.12, 1.2)];
  }

  /** Khi khung trống đổi kích thước (xoay máy, đóng bảng) thì canh lại cho vừa, trừ khi người dùng đã tự chỉnh góc nhìn. */
  refit() {
    const { rig } = this;
    if (!rig.touched && this.framing) rig.goalAlt = Math.max(this.framing() - rig.R, rig.minAlt());
  }

  /** Vị trí camera hiện tại so với tâm một thiên thể. */
  cameraFrom(b) { return sub(this.origin, b.dpos).map((v, i) => v + this.rig.pos[i]); }

  flyTo(b, { dist, yaw, pitch, instant }) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, from = this.cameraFrom(b);
    this.focus = b;
    this.origin = [...b.dpos];
    this.rig.fly({ from, R: this.radius(b), frame: this.frameOf(b), dist, yaw, pitch, instant: instant || calm });
  }

  // ---- chọn bằng chuột -------------------------------------------------------
  hit(x, y, touch) {
    const slop = touch ? 24 : 13;
    let best = null, score = Infinity;
    for (const [id, s] of this.screen) {
      if (!s.on) continue;
      const d = Math.hypot(s.x - x, s.y - y), r = Math.max(s.px, slop);
      if (d > r) continue;
      // Bấm trúng hẳn vào đĩa: lấy vật gần camera nhất; bấm gần: lấy chấm gần con trỏ nhất
      const v = d <= s.px ? s.depth * 1e-20 : 1 + d;
      if (v < score) { score = v; best = id; }
    }
    return best;
  }

  tap(x, y, touch, onPick) {
    const id = this.hit(x, y, touch);
    if (id) return onPick(id);
    if (!this.swarm) return;
    const names = Object.keys(this.swarm.layers).filter((n) => this.swarm.layers[n].visible && this.swarm.layers[n].material.uniforms.uAlpha.value > 0.12);
    if (!names.length) return;
    const O = this.origin, i = this.swarm.pick(names, this.system.time.tt, (p) => this.project(p[0] - O[0], p[1] - O[1], p[2] - O[2]), x, y, touch ? 18 : 9);
    if (i >= 0) this.swarm.describe(i).then((d) => onPick(null, d), () => {});
  }

  /** Thêm một tiểu hành tinh vừa bấm chọn vào hệ, thay cho cái đã chọn trước đó. */
  adopt(info) {
    if (this.picked) {
      const v = this.visuals.get(this.picked.id);
      for (const o of [v.mesh, v.orbit?.mesh]) if (o) this.scene.remove(o);
      v.material?.dispose();
      if (v.mesh && v.rocky) v.mesh.geometry.dispose();
      this.visuals.delete(this.picked.id);
      this.labels.remove(this.picked.id);
      this.screen.delete(this.picked.id);
      this.system.bodies.splice(this.system.bodies.indexOf(this.picked), 1);
      this.system.map.delete(this.picked.id);
    }
    const b = this.picked = new Body(info);
    b.parent = this.system.get('sun');
    this.system.bodies.push(b); this.system.map.set(b.id, b);
    this.system.place(b, this.system.time); this.system.orient(b, this.system.time);
    this.visuals.set(b.id, new BodyVisual(b, this.scene));
    this.labels.add(b.id, info.name, info.color, 'picked');
    this.display();
    return b;
  }

  // ---- mỗi khung hình --------------------------------------------------------
  /** Toạ độ px trên màn hình và khoảng cách trước camera; null nếu nằm sau lưng. */
  project(x, y, z) {
    const v = this.view, p = this.proj;
    const w = -(v[2] * x + v[6] * y + v[10] * z + v[14]);
    if (w <= 0) return null;
    const X = v[0] * x + v[4] * y + v[8] * z + v[12], Y = v[1] * x + v[5] * y + v[9] * z + v[13];
    return [((X * p[0] - w * p[8]) / w * 0.5 + 0.5) * this.w, (0.5 - (Y * p[5] - w * p[9]) / w * 0.5) * this.h, w];
  }

  /** Các nhóm vật thể nhỏ chỉ hiện tên khi đang xem đúng vùng của chúng, để toàn cảnh không bị rối. */
  named(b, fromSun) {
    const region = this.region?.id;
    switch (b.info.group) {
      case 'asteroid': return region === 'belt';
      case 'far': return region === 'kuiper' || fromSun > 80;
      case 'comet': return (this.visuals.get(b.id).tail.act ?? 0) > 0.02 || region === 'kuiper';
      default: return true;
    }
  }

  update(dt) {
    this.time += dt;
    const { clock, system, rig, options: opt } = this;
    const rate = clock.tick(dt), moving = Math.abs(rate) > 0;
    system.update(timeFromDate(clock.ms));
    this.morph(dt);
    this.display();
    this.origin = [...this.focus.dpos];
    rig.update(dt, this.frameOf(this.focus));

    const cam = rig.camera, C = rig.pos, O = this.origin, F = rig.focal;
    this.view = cam.matrixWorldInverse.elements; this.proj = cam.projectionMatrix.elements;
    const sunRel = [-O[0], -O[1], -O[2]], toSun = sub(sunRel, C), sunDist = len(toSun), fromSun = sunDist / AU;
    const camAU = len(C) / AU, ambient = opt.fill ? 0.3 : 0.012;

    const hoverId = this.labels.hover ?? this.hit(this.pointer[0], this.pointer[1]);
    if (hoverId !== this.hoverId) { this.hoverId = hoverId; this.labels.mark(hoverId, 'hover'); rig.dom.classList.toggle('point', !!hoverId); }

    // Vị trí của mọi thiên thể so với camera, và các đĩa đủ lớn để che khuất vật thể phía sau
    const discs = [];
    for (const b of system.bodies) {
      const rel = sub(b.dpos, O), camRel = sub(C, rel), d = len(camRel), R = this.radius(b);
      const s = this.project(rel[0], rel[1], rel[2]), px = (R / Math.sqrt(Math.max(d * d - R * R, 1e-9))) * F;
      b.view = { rel, camRel, d, px, s };
      if (px > 4 && s) discs.push({ b, x: s[0], y: s[1], r: px * 0.97, d });
    }
    const hiddenAt = (x, y, d, self) => discs.some((q) => q.b !== self && q.d < d && (q.x - x) ** 2 + (q.y - y) ** 2 < q.r * q.r);

    // Phần Mặt Trời còn lộ ra khi nhìn từ camera (khi bay vào bóng một hành tinh)
    let glare = 1;
    const sunAng = this.radius(system.get('sun')) / sunDist, sunPx = sunAng * F;
    for (const { b, d } of discs) {
      if (b.id === 'sun' || d > sunDist) continue;
      const c = -dot(toSun, b.view.camRel) / (sunDist * d);
      if (c > 0) { const s = Math.acos(clamp(c, -1, 1)), r = Math.asin(clamp(this.radius(b) / d, 0, 1)); glare *= smooth(r - sunAng, r + sunAng, s); }
    }

    const occluders = [], tags = [];
    if (!this.big) for (const { b, r } of discs) if (b.id !== 'sun' && r > 6) for (const o of [b, ...b.children, b.parent]) if (o.id !== 'sun' && !occluders.some((q) => q.body === o)) occluders.push({ body: o, r: o.radius });

    this.markers.begin();
    for (const b of system.bodies) {
      const { info } = b, v = this.visuals.get(b.id), { rel, camRel, d, px, s } = b.view, R = this.radius(b);
      v.spin(dt, rate, moving);
      const isMoon = info.group === 'moon', focused = b === this.focus, hover = b.id === hoverId, odd = IRREGULAR.has(b.id);
      let open = 1, fast = 1, apart = 1, reach = 1e9;
      if (isMoon) {
        const host = b.parent.view, t = odd ? 70 : 20;
        open = focused ? 1 : smooth(t, t * 2.2, (b.orbit.a * b.stretch / host.d) * F);
        fast = 1 - smooth(0.55, 1.1, (b.orbit.n * Math.abs(rate)) / 86400 / 60); // quay quá nhanh thì chỉ còn vệt quỹ đạo
        if (!focused && s && host.s) apart = smooth(9, 26, Math.hypot(s[0] - host.s[0], s[1] - host.s[1]) - host.px * 0.4);
      } else if (b.id !== 'sun' && !focused) {
        reach = (b.orbit.a / sunDist) * F; // nhìn từ quá xa thì gộp các hành tinh trong vào Mặt Trời
        open = smooth(5, 14, reach);
      }

      if (b.id === 'sun') {
        this.sun.update({ rel, axes: v.axes, R, camRel, camera: cam, pxRadius: px, viewH: this.h, visible: glare, clock: this.time });
      } else {
        v.update({ rel, camRel, sunRel: [-b.pos[0], -b.pos[1], -b.pos[2]], k: b.k, px, ambient, dt, occluders, eclipses: !this.big, hidden: fast < 0.4 && !focused });
        if (v.tail) v.tail.act = v.tail.update(b, rel, camRel, (d * this.h) / (2 * F));
        this.drawOrbit(b, v, { isMoon, focused, hover, odd, open, camAU, F, dt });
        // Chấm đánh dấu khi thiên thể quá nhỏ
        const size = DOT[info.group];
        const alpha = (1 - smooth(size * 0.8, size * 1.9, px)) * open * fast * apart * (RANK[info.group] >= 6 ? 0.8 : 1);
        if (alpha > 0.02) this.markers.add(rel, info.color, size, alpha, hover || (focused && px < size) ? 1 : 0);
      }

      const x = s?.[0] ?? 0, y = s?.[1] ?? 0;
      const on = !!s && open * fast > 0.35 && x > -60 && x < this.w + 60 && y > -60 && y < this.h + 60 && !hiddenAt(x, y, d, b);
      this.screen.set(b.id, { x, y, px, depth: d, on });
      const small = px < Math.min(this.h * 0.12, 90);
      const minor = isMoon ? 1 - Math.min(1, b.radius / 3000) + (odd ? 1 : 0) : 0;
      tags.push({ id: b.id, x, y, r: Math.max(px, 4), rank: hover ? -2 : focused ? -1 : b.id === 'earth' ? 0.5 : RANK[info.group] + minor, force: hover, want: on && (hover || (opt.labels && small && (focused || (reach > 30 && this.named(b, fromSun))))) });
    }
    this.markers.end(this.dpr);

    this.drawBackground({ dt, C, sunRel, toSun, fromSun, camAU, sunPx, glare });
    this.placeRegionLabels(tags, { sunRel, toSun, sunDist, camAU, F, hiddenAt });
    const { l, t, r, b: low } = this.insets;
    this.labels.layout(tags, [l + 6, t + 6, this.w - r - 6, this.h - low + 16], this.busy);
    this.drawAxis();
    this.renderer.render(this.scene, cam);
  }

  /** Chuyển mềm giữa tỉ lệ thật và phóng to; khi đang nhìn gần thì giữ nguyên cỡ thiên thể trên màn hình. */
  morph(dt) {
    if (this.big === this.goalBig) return;
    const { rig } = this, before = this.radius(this.focus), near = rig.alt < before * 60;
    this.big = this.goalBig > this.big ? Math.min(1, this.big + dt / 1.1) : Math.max(0, this.big - dt / 1.1);
    const after = this.radius(this.focus);
    if (near) { rig.alt *= after / before; rig.goalAlt *= after / before; }
    rig.R = after;
    rig.goalAlt = Math.max(rig.goalAlt, rig.minAlt()); rig.alt = Math.max(rig.alt, rig.minAlt());
  }

  drawOrbit(b, v, { isMoon, focused, hover, odd, open, camAU, F, dt }) {
    let a = this.options.orbits && b.hasOrbit ? ORBIT_ALPHA[b.info.group] : 0;
    if (!isMoon) a *= open;
    else a *= open * (this.big ? 1 : smooth(8, 60, (b.orbit.a / b.parent.view.d) * F)) * (odd && !focused ? 0.45 : 1);
    if (this.options.orbits && (focused || hover)) a = Math.max(a, isMoon ? 0.6 : 0.85);
    // Khi nhìn sát một hành tinh, làm mờ quỹ đạo của các thiên thể khác
    if (!isMoon && !focused) a *= mix(0.4, 1, smooth(0.004, 0.25, camAU));
    v.orbit.update(b.orbit, b.view.rel, b.stretch, this.radius(b) * 1.15, a, focused || hover ? 1.8 : 1.25, dt);
  }

  drawBackground({ dt, C, sunRel, toSun, fromSun, camAU, sunPx, glare }) {
    const opt = this.options, region = this.region?.id;
    // Đĩa Mặt Trời càng to thì "mắt" càng khép lại: sao và bụi mờ đi
    const eye = 1 - 0.92 * smooth(24, 220, sunPx) * glare;
    this.milky.material.uniforms.uGain.value = opt.sky ? 0.065 * eye : 0;
    if (this.stars) { this.stars.visible = opt.sky; this.stars.material.uniforms.uDpr.value = this.dpr; this.stars.material.uniforms.uGain.value = 0.95 * eye; }
    this.dustOn = mix(this.dustOn ?? 0, opt.dust ? (region === 'zodiacal' ? 1 : 0.3) : 0, Math.min(1, dt * 3));
    this.dust.visible = this.dustOn > 0.005 && fromSun < 400;
    this.dust.setCamera([-toSun[0], -toSun[1], -toSun[2]]);
    this.dust.material.uniforms.uGain.value = this.dustOn * 0.16 * eye * smooth(0.02, 0.6, fromSun) * mix(0.45, 1, smooth(0.002, 0.3, camAU)) * (glare * 0.7 + 0.3);
    if (this.swarm) {
      const tt = this.system.time.tt;
      this.swarm.update('asteroids', tt, sunRel, this.dpr, opt.asteroids ? 0.7 * smooth(0.12, 1.6, camAU) * Math.min(1, (34 / fromSun) ** 1.3) * (region === 'belt' || region === 'trojans' ? 1.3 : 1) : 0);
      this.swarm.update('kuiper', tt, sunRel, this.dpr, opt.kuiper ? 0.9 * smooth(11, 42, camAU) * Math.min(1, (420 / fromSun) ** 1.3) : 0);
    }
    const oa = opt.oort ? 0.5 * smooth(900, 15000, fromSun) : 0, ou = this.oort.material.uniforms;
    this.oort.visible = oa > 0.005; ou.uAlpha.value = oa; ou.uDpr.value = this.dpr; ou.uSun.value.set(...sunRel);
  }

  /** Nhãn của các vành đai: đặt ở mép phải, xoay theo camera để luôn đọc được. */
  placeRegionLabels(tags, { sunRel, toSun, sunDist, camAU, F, hiddenAt }) {
    const side = Math.atan2(-toSun[0], -toSun[2]) + 1.15;
    for (const [id, [r, layer]] of Object.entries(REGION_LABELS)) {
      const rpx = ((r * AU) / sunDist) * F, q = r * AU;
      let p = [Math.sin(side) * q, 0, Math.cos(side) * q];
      if (id === 'trojans') { const j = this.system.get('jupiter').pos, c = Math.cos(1.0472), s = Math.sin(1.0472); p = [j[0] * c + j[2] * s, 0, -j[0] * s + j[2] * c]; }
      if (id === 'oort') p = [p[0] * 0.7, q * 0.7, p[2] * 0.7];
      const s = this.project(p[0] + sunRel[0], p[1] + sunRel[1], p[2] + sunRel[2]);
      const want = !!s && this.options.labels && this.options[layer] && rpx > this.h * 0.14 && rpx < this.h * (id === 'trojans' ? 0.75 : 0.95) && camAU > 0.3 * r && !hiddenAt(s[0], s[1], sunDist);
      tags.push({ id, x: s?.[0] ?? 0, y: s?.[1] ?? 0, r: 0, center: true, rank: 2.5, want });
    }
  }

  drawAxis() {
    const b = this.focus, v = this.visuals.get(b.id), show = this.options.axis && b.view.px > 12 && b.id !== 'sun';
    this.spinClamped = v.clamped;
    this.axisLine.visible = show;
    if (!show) return;
    const e = v.axes.elements, R = this.radius(b), r = b.view.rel, h = Math.sign(b.spinRate) || 1;
    this.axisLine.matrix.set(e[0] * R, e[3] * R, e[6] * R * h, r[0], e[1] * R, e[4] * R, e[7] * R * h, r[1], e[2] * R, e[5] * R, e[8] * R * h, r[2], 0, 0, 0, 1);
  }
}

/** Đường trục xuyên hai cực và mũi tên cong chỉ chiều quay. */
function axisLine() {
  const v = [0, 1.02, 0, 0, 1.42, 0, 0, -1.02, 0, 0, -1.3, 0], y = 1.24, r = 0.24, N = 40, a1 = Math.PI * 1.55;
  const at = (a, k = r) => [Math.cos(a) * k, y, -Math.sin(a) * k];
  for (let i = 0; i < N; i++) v.push(...at((i / N) * a1), ...at(((i + 1) / N) * a1));
  v.push(...at(a1), ...at(a1 - 0.36, r * 1.24), ...at(a1), ...at(a1 - 0.36, r * 0.78));
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(v, 3));
  const m = new LineSegments(g, new LineBasicMaterial({ color: new Color('#f3ede0'), transparent: true, opacity: 0.85 }));
  m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.renderOrder = 7;
  return m;
}
