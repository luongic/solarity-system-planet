import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { clamp, len, mix, norm, smooth } from '../sim/math.js';

const UP = new Vector3(0, 1, 0), ZERO = new Vector3();
const MAX_DIST = 6e13; // khoảng 400.000 AU
const m4 = new Matrix4(), v3 = new Vector3();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const direction = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
const lookQuat = (from, q) => { v3.set(...from); m4.lookAt(v3, ZERO, UP); return q.setFromRotationMatrix(m4); };

/**
 * Camera quay quanh một mục tiêu. Mọi toạ độ tính tương đối với tâm mục tiêu nên chính xác ở mọi tỉ lệ.
 * Góc yaw đo so với hướng Mặt Trời → thiên thể, nhờ vậy phần được chiếu sáng luôn giữ nguyên khi thời gian trôi.
 */
export class CameraRig {
  constructor(dom, handlers) {
    this.camera = new PerspectiveCamera(40, 1, 0.1, 1e16);
    this.dom = dom;
    this.on = handlers;
    this.yaw = this.goalYaw = 0; this.pitch = this.goalPitch = 0.5;
    this.alt = this.goalAlt = 1e9;
    this.R = 1; this.frame = 0;
    this.pan = [0, 0, 0]; this.goalPan = [0, 0, 0];
    this.shift = [0, 0]; this.goalShift = [0, 0];
    this.pos = [0, 0, 1e9];
    this.flight = null;
    this.touched = false; // người dùng đã tự xoay hoặc phóng kể từ chuyến bay gần nhất
    this.pointers = new Map();
    this.w = this.h = 1;
    this.bind();
  }

  get dist() { return this.R + this.alt; }
  get focal() { return this.h / (2 * Math.tan((this.camera.fov * Math.PI) / 360)); }
  minAlt() { return this.R * 0.045 + 0.02; }

  resize(w, h) {
    this.w = w; this.h = h;
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 48 : 40;
  }

  /** Bay tới mục tiêu mới. from: vị trí camera hiện tại so với tâm mục tiêu mới. */
  fly({ from, R, frame, dist, yaw, pitch, duration, instant }) {
    this.touched = false;
    this.R = R; this.frame = frame;
    this.pan = [0, 0, 0]; this.goalPan = [0, 0, 0];
    this.goalYaw = yaw; this.goalPitch = pitch; this.goalAlt = Math.max(dist - R, this.minAlt());
    if (instant) { this.yaw = yaw; this.pitch = pitch; this.alt = this.goalAlt; this.flight = null; return; }
    const d0 = len(from), span = Math.abs(Math.log(d0 / dist));
    this.flight = { t: 0, dur: duration ?? clamp(1.5 + span * 0.16, 1.6, 3.6), d0, u0: norm(from), q0: this.camera.quaternion.clone() };
  }

  /** Dừng chuyến bay giữa chừng khi người dùng chạm vào. */
  interrupt() {
    if (!this.flight) return;
    const d = len(this.pos), u = norm(this.pos);
    this.pitch = this.goalPitch = clamp(Math.asin(clamp(u[1], -1, 1)), -1.55, 1.55);
    this.yaw = this.goalYaw = wrap(Math.atan2(u[0], u[2]) - this.frame);
    this.alt = this.goalAlt = Math.max(d - this.R, this.minAlt());
    this.settle = { t: 0, q0: this.camera.quaternion.clone() };
    this.flight = null;
  }

  update(dt, frame) {
    this.frame = frame;
    const cam = this.camera;
    if (this.flight) {
      const f = this.flight;
      f.t = Math.min(1, f.t + dt / f.dur);
      const e = smooth(0, 1, f.t), d1 = this.R + this.goalAlt, d = Math.exp(mix(Math.log(f.d0), Math.log(d1), e));
      const u1 = direction(this.goalYaw + frame, this.goalPitch), k = smooth(0.12, 1, f.t);
      const u = slerp(f.u0, u1, k);
      this.pos = [u[0] * d, u[1] * d, u[2] * d];
      const q = lookQuat(this.pos, new Quaternion());
      cam.quaternion.copy(f.q0).slerp(q, smooth(0, 0.62, f.t));
      if (f.t >= 1) { this.flight = null; this.yaw = this.goalYaw; this.pitch = this.goalPitch; this.alt = this.goalAlt; }
    } else {
      const k = 1 - Math.exp(-dt * 11), kz = 1 - Math.exp(-dt * 8);
      this.yaw += (this.goalYaw - this.yaw) * k;
      this.pitch += (this.goalPitch - this.pitch) * k;
      this.alt = Math.exp(mix(Math.log(this.alt), Math.log(this.goalAlt), kz));
      for (let i = 0; i < 3; i++) this.pan[i] += (this.goalPan[i] - this.pan[i]) * k;
      const u = direction(this.yaw + frame, this.pitch), d = this.dist;
      const o = [u[0] * d, u[1] * d, u[2] * d];
      const q = lookQuat(o, new Quaternion());
      if (this.settle) {
        this.settle.t = Math.min(1, this.settle.t + dt / 0.5);
        cam.quaternion.copy(this.settle.q0).slerp(q, smooth(0, 1, this.settle.t));
        if (this.settle.t >= 1) this.settle = null;
      } else cam.quaternion.copy(q);
      this.pos = [o[0] + this.pan[0], o[1] + this.pan[1], o[2] + this.pan[2]];
    }
    cam.position.set(...this.pos);
    const alt = Math.max(len(this.pos) - this.R, 1e-3);
    cam.near = clamp(alt * 0.02, 1e-3, 1e5);
    // Dời tâm nhìn để bảng thông tin không che mất thiên thể
    for (let i = 0; i < 2; i++) this.shift[i] += (this.goalShift[i] - this.shift[i]) * (1 - Math.exp(-dt * 5));
    cam.setViewOffset(this.w, this.h, Math.round(this.shift[0]), Math.round(this.shift[1]), this.w, this.h);
    cam.updateMatrixWorld();
  }

  rotate(dx, dy) {
    this.interrupt(); this.touched = true;
    const k = (3.4 / Math.min(this.w, this.h)) * clamp(Math.sqrt(this.alt / this.R), 0.12, 1);
    this.goalYaw -= dx * k;
    this.goalPitch = clamp(this.goalPitch + dy * k, -1.55, 1.55);
  }

  zoom(f) {
    this.interrupt(); this.touched = true;
    this.goalAlt = clamp(this.goalAlt * f, this.minAlt(), MAX_DIST);
  }

  panBy(dx, dy) {
    this.interrupt(); this.touched = true;
    const s = this.dist / this.focal, e = this.camera.matrixWorld.elements, lim = this.dist * 1.2;
    for (let i = 0; i < 3; i++) this.goalPan[i] = clamp(this.goalPan[i] - e[i] * dx * s + e[4 + i] * dy * s, -lim, lim);
  }

  bind() {
    const el = this.dom, P = this.pointers;
    let moved = 0, pinch = 0, mid = null;
    const two = () => { const [a, b] = [...P.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      P.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button });
      if (P.size === 1) moved = 0;
      if (P.size === 2) { const t = two(); pinch = t.d; mid = t; moved = 99; }
      el.classList.add('grab');
    });
    el.addEventListener('pointermove', (e) => {
      const p = P.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse') this.on.hover(e.clientX, e.clientY); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (P.size === 2) {
        const t = two();
        this.zoom(pinch / Math.max(t.d, 1));
        this.panBy(t.x - mid.x, t.y - mid.y);
        pinch = t.d; mid = t;
      } else {
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved < 5) return;
        if (p.b === 2 || e.shiftKey) this.panBy(dx, dy); else this.rotate(dx, dy);
      }
    });
    const end = (e) => {
      const p = P.get(e.pointerId);
      P.delete(e.pointerId);
      if (!P.size) el.classList.remove('grab');
      if (p && e.type === 'pointerup' && moved < 5 && p.b === 0) this.on.tap(e.clientX, e.clientY, e.pointerType !== 'mouse');
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', () => this.on.hover(-1e4, -1e4));
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const d = e.deltaY * (e.deltaMode === 1 ? 18 : 1) * (e.ctrlKey ? 5 : 1);
      this.zoom(Math.exp(clamp(d, -240, 240) * 0.0017));
    }, { passive: false });
  }
}

function slerp(a, b, t) {
  const c = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1);
  if (c > 0.9999) return norm([mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]);
  // Hai hướng gần như đối nhau: đi vòng qua phía trên thay vì xuyên qua tâm
  if (c < -0.985) { const h = norm([a[2], 0.9, -a[0]]); return t < 0.5 ? slerp(a, h, t * 2) : slerp(h, b, t * 2 - 1); }
  const w = Math.acos(c), s = Math.sin(w), p = Math.sin((1 - t) * w) / s, q = Math.sin(t * w) / s;
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
}
