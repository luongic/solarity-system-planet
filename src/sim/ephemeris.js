// Vị trí và hướng quay thật của mọi thiên thể tại một thời điểm.
//  · Mặt Trời, 8 hành tinh, Diêm Vương, Mặt Trăng, 4 vệ tinh Galileo: thư viện astronomy-engine (VSOP87, sai số ~1 phút góc)
//  · Vệ tinh khác: quỹ đạo tiến động khớp với JPL Horizons
//  · Hành tinh lùn, tiểu hành tinh, sao chổi: phần tử quỹ đạo của JPL Horizons
import { AstroTime, GeoMoonState, HelioState, JupiterMoons, RotateVector, RotationAxis, Rotation_EQD_EQJ, SiderealTime, Vector } from 'astronomy-engine';
import { MOON_ORBITS } from '../data/moon-orbits.js';
import { SMALL_ORBITS } from '../data/small-orbits.js';
import { AU, D2R, TAU, add, cross, dot, eclToScene, eqjToScene, len, norm, scale, sub } from './math.js';
import { Ellipse, elementsToState, moonOrbit, tableToState } from './orbit.js';

const GM_SUN = 132712440041.94 * 86400 ** 2; // km³/ngày²
const GM_EARTH_MOON = 403503.2355 * 86400 ** 2;
const GM_JUPITER = 126712764.1 * 86400 ** 2;
const GALILEAN = new Set(['io', 'europa', 'ganymede', 'callisto']);
const CHARON_SHARE = 0.1086; // Diêm Vương lệch khỏi khối tâm chung bao nhiêu phần khoảng cách tới Charon

export const timeFromDate = (ms) => new AstroTime((ms - Date.UTC(2000, 0, 1, 12)) / 86400000);

export class Body {
  constructor(info) {
    this.info = info;
    this.id = info.id;
    this.parent = null;
    this.children = [];
    this.pos = [0, 0, 0]; // nhật tâm, km
    this.rel = [0, 0, 0]; // so với thiên thể mẹ, km
    this.vel = [0, 0, 0]; // so với thiên thể mẹ, km/ngày
    this.orbit = new Ellipse();
    this.hasOrbit = false;
    // Ba trục của thiên thể trong cảnh: X hướng kinh tuyến gốc, N hướng cực bắc
    this.axisX = [1, 0, 0];
    this.axisN = [0, 1, 0];
    this.spinRate = 0; // rad/ngày quanh trục N, âm = quay ngược
    this.radius = Math.max(...info.radii);
  }
}

const J2000_POLE = eqjToScene(0, 0, 1);

/** Kinh tuyến gốc theo quy ước IAU: góc W đo từ giao tuyến giữa xích đạo thiên thể và xích đạo J2000. */
function primeMeridian(N, W, out) {
  const node = norm(cross(J2000_POLE, N));
  const q = cross(N, node), c = Math.cos(W), s = Math.sin(W);
  for (let i = 0; i < 3; i++) out[i] = node[i] * c + q[i] * s;
}

export class SolarSystem {
  constructor(infos) {
    this.bodies = infos.map((i) => new Body(i));
    this.map = new Map(this.bodies.map((b) => [b.id, b]));
    for (const b of this.bodies) {
      if (b.info.parent) { b.parent = this.map.get(b.info.parent); b.parent.children.push(b); }
    }
    this.lastUt = null;
  }

  get(id) { return this.map.get(id); }

  update(time) {
    if (this.lastUt === time.ut) return;
    this.lastUt = time.ut;
    this.time = time;
    const jm = JupiterMoons(time);
    for (const b of this.bodies) {
      this.place(b, time, jm);
      this.orient(b, time);
    }
  }

  place(b, time, jm) {
    const { info } = b;
    if (b.id === 'sun') return;
    if (info.eph) {
      const s = HelioState(info.eph, time);
      eqjToScene(s.x * AU, s.y * AU, s.z * AU, b.rel);
      eqjToScene(s.vx * AU, s.vy * AU, s.vz * AU, b.vel);
      b.hasOrbit = b.orbit.fromState(b.rel, b.vel, GM_SUN);
    } else if (info.table || info.elements) {
      const r = [0, 0, 0], v = [0, 0, 0];
      if (info.elements) elementsToState(info.elements, time.tt, r, v);
      else tableToState(SMALL_ORBITS[info.table], time.tt, r, v);
      eclToScene(r[0] * AU, r[1] * AU, r[2] * AU, b.rel);
      eclToScene(v[0] * AU, v[1] * AU, v[2] * AU, b.vel);
      b.hasOrbit = b.orbit.fromState(b.rel, b.vel, GM_SUN);
    } else if (b.id === 'moon' || GALILEAN.has(b.id)) {
      const s = b.id === 'moon' ? GeoMoonState(time) : jm[b.id];
      eqjToScene(s.x * AU, s.y * AU, s.z * AU, b.rel);
      eqjToScene(s.vx * AU, s.vy * AU, s.vz * AU, b.vel);
      b.hasOrbit = b.orbit.fromState(b.rel, b.vel, b.id === 'moon' ? GM_EARTH_MOON : GM_JUPITER);
    } else {
      const o = b.orbit;
      moonOrbit(MOON_ORBITS[b.id], time.tt, b.rel, o);
      for (const v of [b.rel, o.P, o.Q]) eclToScene(v[0], v[1], v[2], v);
      const k = o.n / (1 - o.e * Math.cos(o.E0)), s = -Math.sin(o.E0) * k, c = Math.cos(o.E0) * k;
      for (let i = 0; i < 3; i++) b.vel[i] = o.P[i] * s + o.Q[i] * c;
      b.hasOrbit = true;
    }
    if (b.id === 'pluto') this.plutoShift(b, time);
    // Vệ tinh nhỏ của Diêm Vương quay quanh khối tâm chung, không phải quanh tâm Diêm Vương
    if (b.info.parent === 'pluto' && b.id !== 'charon') add(b.parent.barycenter, b.rel, b.pos);
    else add(b.parent.pos, b.rel, b.pos);
  }

  plutoShift(b, time) {
    const charon = this.map.get('charon');
    moonOrbit(MOON_ORBITS.charon, time.tt, charon.rel, charon.orbit);
    eclToScene(charon.rel[0], charon.rel[1], charon.rel[2], charon.rel);
    b.barycenter = [...b.rel];
    for (let i = 0; i < 3; i++) b.rel[i] -= charon.rel[i] * CHARON_SHARE;
  }

  orient(b, time) {
    const { spin, rot } = b.info;
    if (b.id === 'earth') {
      // Cực Trái Đất gần trùng cực J2000 nên giao tuyến hai xích đạo bị lật 180° ở mốc năm 2000.
      // Vì vậy dựng kinh tuyến Greenwich thẳng từ giờ sao, đúng cho mọi năm.
      const m = Rotation_EQD_EQJ(time), g = SiderealTime(time) * 15 * D2R;
      const n = RotateVector(m, new Vector(0, 0, 1, time)), x = RotateVector(m, new Vector(Math.cos(g), Math.sin(g), 0, time));
      eqjToScene(n.x, n.y, n.z, b.axisN); eqjToScene(x.x, x.y, x.z, b.axisX);
      b.spinRate = (TAU * 24) / rot;
    } else if (spin === 'iau') {
      const name = { sun: 'Sun', moon: 'Moon' }[b.id] || b.info.eph;
      const ax = RotationAxis(name, time);
      eqjToScene(ax.north.x, ax.north.y, ax.north.z, b.axisN);
      norm(b.axisN, b.axisN);
      primeMeridian(b.axisN, ax.spin * D2R, b.axisX);
      b.spinRate = (TAU * 24) / rot;
    } else if (spin === 'sync') {
      // Khóa thủy triều: vệ tinh tự quay đều nên kinh tuyến gốc hướng về tiêu điểm trống của quỹ đạo,
      // còn nhìn từ hành tinh mẹ thì mặt ấy hơi lắc qua lắc lại
      const h = norm(cross(b.rel, b.vel));
      // IAU quy ước cực bắc của vệ tinh nằm phía bắc mặt phẳng hoàng đạo; hệ Diêm Vương dùng quy tắc bàn tay phải
      const flip = h[1] < 0 && b.info.parent !== 'pluto' ? -1 : 1;
      scale(h, flip, b.axisN);
      const x = scale(b.rel, -1);
      for (let i = 0; i < 3; i++) x[i] -= 2 * b.orbit.e * b.orbit.P[i];
      sub(x, scale(h, dot(x, h)), x);
      norm(x, b.axisX);
      b.spinRate = (flip * TAU) / b.info.year;
    } else if (typeof spin === 'object') {
      const ra = spin.ra * D2R, de = spin.dec * D2R;
      eqjToScene(Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de), b.axisN);
      primeMeridian(b.axisN, ((spin.w0 + spin.wd * time.tt) % 360) * D2R, b.axisX);
      b.spinRate = spin.wd * D2R;
    } else {
      // Chưa đo được trục quay: coi như vuông góc với quỹ đạo
      if (!b.fixedAxis) {
        const h = norm(cross(b.rel, b.vel));
        b.fixedAxis = h[1] < 0 ? scale(h, -1) : h;
      }
      for (let i = 0; i < 3; i++) b.axisN[i] = b.fixedAxis[i];
      b.spinRate = (TAU * 24) / rot;
      primeMeridian(b.axisN, (b.spinRate * time.tt) % TAU, b.axisX);
    }
  }
}

export const speedKmS = (b) => len(b.vel) / 86400;
