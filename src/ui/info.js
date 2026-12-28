import { TAU, cross, dot, len, sub } from '../sim/math.js';
import { speedKmS } from '../sim/ephemeris.js';
import { h, iconButton, put, s } from './dom.js';
import { au, distance, fixed, lightTime, mass, period, sig, upTo, versusEarth } from './format.js';

const EARTH = { r: 6371, m: 5.9722e24 };

const meanRadius = ([a, b, c]) => Math.cbrt(a * b * c);

/** Dòng "Kích thước": hình cầu ghi đường kính, vật thể méo ghi ba chiều. */
function size(info) {
  const [a, b, c] = info.radii, r = meanRadius(info.radii);
  if (info.estimated) return ['Đường kính', `khoảng ${sig(2 * r, 2)} km`];
  if (r < 1) return ['Kích thước', `${[a, b, c].map((x) => fixed(x * 2000)).join(' × ')} m`];
  if ((a - c) / a > 0.12 || info.lumpy > 0.04) return ['Kích thước', `${[a, b, c].map((x) => upTo(x * 2, x < 10 ? 1 : 0)).join(' × ')} km`];
  return ['Đường kính', (a - c) / a > 0.01 ? `${fixed(2 * a)} km ở xích đạo` : `${fixed(2 * r)} km`];
}

/** Quỹ đạo cùng chiều hay ngược chiều với phần lớn Hệ Mặt Trời (với vệ tinh: so với chiều tự quay của hành tinh mẹ). */
function orbitSense(b) {
  const n = cross(b.rel, b.vel), up = b.info.group === 'moon' ? dot(n, b.parent.axisN) * Math.sign(b.parent.spinRate || 1) : n[1];
  return up > 0;
}

/** Hình so sánh kích thước với một vật quen thuộc, vẽ đúng tỉ lệ. */
function compare(info) {
  const r = meanRadius(info.radii), W = 320;
  const ref = r > 600 ? { d: EARTH.r * 2, name: 'Trái Đất', color: '#7fb0e6', round: true }
    : r > 45 ? { d: 1650, name: 'Chiều dài Việt Nam, 1.650 km' }
      : r > 1 ? { d: 90, name: 'Hà Nội – Hải Phòng, 90 km' } : { d: 0.461, name: 'Tòa Landmark 81, 461 m' };
  if (info.id === 'earth') Object.assign(ref, { d: 1737.4 * 2, name: 'Mặt Trăng', color: '#cfc9bf' });
  const own = 2 * r, [ax, , cx] = info.radii;
  const svg = s('svg', { viewBox: `0 0 ${W} 104`, class: 'compare', role: 'img', 'aria-label': `So sánh kích thước ${info.name} với ${ref.name}, vẽ đúng tỉ lệ` });
  const text = (x, y, t, a = 'middle') => svg.append(s('text', { x, y, 'text-anchor': a }, t));
  if (ref.round) {
    const k = 82 / Math.max(own, ref.d), R = Math.max((own * k) / 2, 0.5), Q = Math.max((ref.d * k) / 2, 0.5);
    const x = 8 + R, q = Math.max(x + R + 26 + Q, 150);
    svg.append(s('circle', { cx: x, cy: 86 - R, r: R, fill: info.color }), s('circle', { cx: q, cy: 86 - Q, r: Q, fill: ref.color }));
    text(Math.max(x, 8), 101, info.name, x < 40 ? 'start' : 'middle'); if (x < 40) svg.lastChild.setAttribute('x', 8);
    text(q, 101, ref.name);
  } else {
    const k = Math.min((W - 16) / ref.d, 64 / (cx * 2), (W - 16) / (ax * 2)), w = ref.d * k;
    svg.append(s('ellipse', { cx: 8 + Math.max(ax * k, 0.6), cy: 72 - Math.max(cx * k, 0.6), rx: Math.max(ax * k, 0.6), ry: Math.max(cx * k, 0.6), fill: info.color }));
    svg.append(s('path', { d: `M8 80v5h${w.toFixed(1)}v-5`, class: 'rule' }));
    text(8, 101, ref.name, 'start');
  }
  return svg;
}

const row = (k, v) => (v ? h('div', {}, h('dt', {}, k), h('dd', {}, v)) : null); // mọi giá trị hiển thị đều là chuỗi hoặc mảng

/** Bảng thông tin bên phải (trên điện thoại là tấm trượt từ dưới lên). */
export class InfoPanel {
  constructor(host, { viewer, onSelect, onClose, onToggle }) {
    this.host = host; this.viewer = viewer; this.onSelect = onSelect; this.onToggle = onToggle;
    this.live = [];
    this.body = h('div', { class: 'body', tabindex: '-1' });
    this.grip = h('button', { type: 'button', class: 'grip', 'aria-label': 'Mở rộng hoặc thu gọn thông tin', onclick: () => this.expand(!this.expanded) });
    this.closeBtn = iconButton('close', 'Đóng bảng thông tin', onClose, { class: 'ib close' });
    host.append(this.grip, this.closeBtn, this.body);
    this.swipe();
    host.hidden = true;
  }

  get open() { return !this.host.hidden; }
  expand(on) { this.expanded = on; this.host.classList.toggle('full', on); if (!on) this.body.scrollTop = 0; this.onToggle(); }
  close() { this.host.hidden = true; this.live = []; this.current = null; }

  /** Vuốt lên để mở rộng, vuốt xuống để thu gọn (chỉ có tác dụng ở dạng tấm trượt). */
  swipe() {
    let y = null;
    this.host.addEventListener('touchstart', (e) => { y = this.body.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    this.host.addEventListener('touchmove', (e) => {
      if (y === null) return;
      const d = e.touches[0].clientY - y;
      if (d < -24 && !this.expanded) { this.expand(true); y = null; } else if (d > 40 && this.expanded) { this.expand(false); y = null; }
    }, { passive: true });
  }

  /** Dòng số liệu thay đổi theo thời gian: get trả về một hoặc hai chuỗi. */
  liveRow(label, get) {
    const main = h('b'), extra = h('span');
    this.live.push(() => { const [a, b = ''] = [get()].flat(); put(main, a); put(extra, b); });
    return h('div', {}, h('dt', {}, label), h('dd', {}, main, extra));
  }

  render(info, head, ...rest) {
    this.host.style.setProperty('--c', info.color);
    this.body.replaceChildren(
      // U+2060 giữ hai tên ghép (Hale–Bopp) trên cùng một dòng
      h('header', {}, h('h2', {}, info.name.replace(/–/g, '\u2060–\u2060')), h('p', { class: 'kind' }, [info.en !== info.name && info.en, info.kind].filter(Boolean).join(' · '))),
      ...[head, ...rest].flat().filter(Boolean),
    );
    this.host.hidden = false;
    this.body.scrollTop = 0;
    this.refresh();
  }

  showBody(b) {
    const { info } = b, sun = b.id === 'sun', moon = info.group === 'moon', earth = this.viewer.system.get('earth');
    this.live = []; this.current = b.id;
    const host = moon ? b.parent.info.name : 'Mặt Trời';
    const live = h('dl', { class: 'live' },
      !sun && this.liveRow(`Cách ${host}`, () => (moon ? distance(len(b.rel)) : [au(len(b.pos)), distance(len(b.pos))])),
      b.id !== 'earth' && b.parent !== earth && this.liveRow('Cách Trái Đất', () => { const d = len(sub(b.pos, earth.pos)); return [au(d), distance(d)]; }),
      this.liveRow(b.id === 'earth' || sun ? (sun ? 'Ánh sáng tới Trái Đất' : 'Ánh sáng từ Mặt Trời') : 'Ánh sáng tới Trái Đất', () => lightTime(b.id === 'earth' ? len(b.pos) : len(sub(b.pos, earth.pos)))),
      !sun && this.liveRow(moon ? `Tốc độ quanh ${host}` : 'Tốc độ trên quỹ đạo', () => { const v = speedKmS(b); return `${fixed(v, v < 10 ? 2 : 1)} km/s`; }),
      info.comet && this.liveRow('Đuôi sao chổi', () => ((this.viewer.visuals.get(b.id).tail.act ?? 0) > 0.02 ? 'đang xuất hiện' : 'chưa có, vì còn xa Mặt Trời')),
    );

    const spinning = info.rotUnknown ? 0 : info.spin === 'sync' ? info.year * 24 : info.rot, back = b.spinRate < 0, r = meanRadius(info.radii);
    const gravity = info.gravity, [sizeName, sizeText] = size(info), wide = info.id === 'earth' ? null : versusEarth(r / EARTH.r);
    const density = gravity && info.mass / ((4 / 3) * Math.PI * info.radii[0] * info.radii[1] * info.radii[2] * 1e9) / 1000;
    const facts = h('dl', { class: 'facts' },
      row(sizeName, sizeText),
      row('Khối lượng', info.mass && [mass(info.mass), info.id !== 'earth' && versusEarth(info.mass / EARTH.m) && h('small', {}, versusEarth(info.mass / EARTH.m))]),
      row('Khối lượng riêng', density && `${fixed(density, 2)} g/cm³`),
      row('Trọng lực', gravity && [`${sig(gravity, 3)} m/s²`, info.id !== 'earth' && h('small', {}, gravity / 9.81 > 1.04 ? `gấp ${sig(gravity / 9.81, 2)} lần Trái Đất` : `${sig((gravity / 9.81) * 100, 2)}% Trái Đất`)]),
      row('Tự quay một vòng', spinning && [period(Math.abs(spinning) / 24), h('small', {}, info.spin === 'sync' ? `luôn hướng một mặt về ${host}` : back ? 'quay ngược, từ đông sang tây' : info.group === 'planet' || sun ? 'từ tây sang đông' : '')]),
      row('Ngày và đêm', info.solarDay && info.id !== 'moon' ? info.solarDay : null),
      row('Độ nghiêng trục', info.tilt != null && `${upTo(info.tilt, info.tilt < 1 ? 2 : 1)}°`),
      !sun && row(moon ? `Một vòng quanh ${host}` : 'Một năm', [period(info.year ?? TAU / b.orbit.n), h('small', {}, orbitSense(b) ? (moon ? 'cùng chiều quay của hành tinh' : 'ngược chiều kim đồng hồ, nhìn từ phía bắc') : moon ? 'ngược chiều quay của hành tinh' : 'thuận chiều kim đồng hồ, ngược với các hành tinh')]),
      !sun && !moon && row('Gần và xa Mặt Trời nhất', `${au(b.orbit.a * (1 - b.orbit.e)).replace(' AU', '')} đến ${au(b.orbit.a * (1 + b.orbit.e))}`),
      !sun && !moon && b.orbit.e > 0.1 && row('Độ dẹt quỹ đạo', `${fixed(b.orbit.e, 3)} (0 là tròn)`),
      row('Nhiệt độ', info.temp),
      row(sun ? 'Thành phần' : 'Khí quyển', info.air),
      row('Vệ tinh đã biết', info.moons == null ? null : info.moons ? fixed(info.moons) : 'không có'),
      row('Cấp sao tuyệt đối', info.H != null && fixed(info.H, 1)),
    );
    const moons = b.children.filter((m) => m.info.group === 'moon');
    this.spinNote = h('p', { class: 'note', hidden: true }, 'Thời gian đang trôi quá nhanh nên tốc độ tự quay trên hình được giới hạn ở một vòng mỗi giây, chiều quay vẫn đúng.');
    this.render(info, live,
      h('p', { class: 'text' }, info.text),
      h('figure', {}, compare(info), wide && r > 600 && h('figcaption', {}, `Bề ngang ${wide}`)),
      facts,
      sun || !moons.length ? null : h('section', { class: 'chips' }, h('h3', {}, `Vệ tinh trong mô hình`), h('div', {}, moons.map((m) => h('button', { type: 'button', style: { '--c': m.info.color }, onclick: () => this.onSelect(m.id) }, m.info.name)))),
      moon && h('section', { class: 'chips' }, h('h3', {}, 'Quay quanh'), h('div', {}, h('button', { type: 'button', style: { '--c': b.parent.info.color }, onclick: () => this.onSelect(b.parent.id) }, b.parent.info.name))),
      info.half && h('p', { class: 'note' }, 'Tàu vũ trụ mới chỉ chụp được một phần bề mặt; phần còn lại trong mô hình là minh họa.'),
      info.note && h('p', { class: 'note' }, info.note),
      this.spinNote,
    );
  }

  showRegion(r) {
    this.live = []; this.current = r.id; this.spinNote = null;
    const count = (i) => (this.viewer.swarm ? fixed(this.viewer.swarm.byClass[i]) : 'hàng nghìn');
    this.render(r,
      h('p', { class: 'text' }, r.text),
      h('dl', { class: 'facts' }, r.facts.map(([k, v]) => row(k, typeof v === 'function' ? v(count) : v))),
      r.note && h('p', { class: 'note' }, r.note),
    );
  }

  refresh() {
    if (!this.open) return;
    for (const f of this.live) f();
    if (this.spinNote) this.spinNote.hidden = !this.viewer.spinClamped;
  }
}
