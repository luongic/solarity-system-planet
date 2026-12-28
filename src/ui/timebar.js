import { EVENTS } from '../data/events.js';
import { MAX_MS, MIN_MS, SPEEDS } from '../sim/clock.js';
import { clamp } from '../sim/math.js';
import { h, icon, iconButton, popover, put } from './dom.js';
import { clockTime, fullDate, shortDate, two, zone } from './format.js';

const MIN = 6e4, HOUR = 36e5, DAY = 864e5;
const dm = (d) => `${d.getDate()}/${d.getMonth() + 1}`;
const month = (d) => (d.getMonth() ? `tháng ${d.getMonth() + 1}` : String(d.getFullYear()));

// Thước thời gian cho từng mức tốc độ: 46 px ứng với khoảng thời gian `per`.
// tick / label: [đơn vị, bước]; strong: mốc nào được tô đậm.
const RULER = [
  { per: MIN, tick: ['minute', 1], label: ['minute', 5], text: clockTime, strong: (d) => !d.getMinutes() },
  { per: MIN, tick: ['minute', 1], label: ['minute', 5], text: clockTime, strong: (d) => !d.getMinutes() },
  { per: 10 * MIN, tick: ['minute', 10], label: ['hour', 1], text: clockTime, strong: (d) => !d.getHours() },
  { per: HOUR, tick: ['hour', 1], label: ['hour', 3], text: (d) => (d.getHours() ? clockTime(d) : dm(d)), strong: (d) => !d.getHours() },
  { per: 6 * HOUR, tick: ['hour', 6], label: ['day', 1], text: dm, strong: (d) => d.getDate() === 1 },
  { per: DAY, tick: ['day', 1], label: ['day', 1], text: (d) => (d.getDate() === 1 ? month(d) : String(d.getDate())), strong: (d) => d.getDate() === 1 },
  { per: 7 * DAY, tick: ['day', 1], label: ['month', 1], text: month, strong: (d) => !d.getMonth() },
  { per: 30.44 * DAY, tick: ['month', 1], label: ['month', 1], text: (d) => (d.getMonth() ? `T${d.getMonth() + 1}` : String(d.getFullYear())), strong: (d) => !d.getMonth() },
  { per: 365.25 * DAY, tick: ['year', 1], label: ['year', 1], text: (d) => String(d.getFullYear()), strong: (d) => d.getFullYear() % 10 === 0 },
];
const PX = 46;

/** Mốc tròn gần nhất không muộn hơn d, theo giờ địa phương. */
function floorTo([unit, step], ms) {
  const d = new Date(ms);
  if (unit === 'minute') d.setMinutes(Math.floor(d.getMinutes() / step) * step, 0, 0);
  if (unit === 'hour') d.setHours(Math.floor(d.getHours() / step) * step, 0, 0, 0);
  if (unit === 'day') d.setHours(0, 0, 0, 0);
  if (unit === 'month') { d.setHours(0, 0, 0, 0); d.setDate(1); }
  if (unit === 'year') { d.setHours(0, 0, 0, 0); d.setMonth(0, 1); }
  return d;
}

function advance([unit, step], d, n = 1) {
  const k = step * n;
  if (unit === 'minute') d.setTime(d.getTime() + k * MIN);
  if (unit === 'hour') d.setHours(d.getHours() + k);
  if (unit === 'day') d.setDate(d.getDate() + k);
  if (unit === 'month') d.setMonth(d.getMonth() + k);
  if (unit === 'year') d.setFullYear(d.getFullYear() + k);
  return d;
}

/** Thanh thời gian: chạy, dừng, đổi chiều, đổi tốc độ, kéo thước để tua và chọn ngày. */
export class TimeBar {
  constructor(host, clock, { onEvent, onSpeed }) {
    this.clock = clock; this.onSpeed = onSpeed;
    this.pxPerMs = PX / RULER[clock.level].per;

    this.playBtn = h('button', { type: 'button', class: 'ib play', onclick: () => this.toggle() }, icon('pause'), icon('play'));
    this.backBtn = iconButton('back', 'Cho thời gian chạy lùi', () => { clock.dir *= -1; clock.playing = true; clock.jump = null; });
    this.slower = iconButton('minus', 'Chậm hơn', () => this.speed(-1));
    this.faster = iconButton('plus', 'Nhanh hơn', () => this.speed(1));
    this.rate = h('span', { class: 'rate', 'aria-live': 'polite' });
    this.hint = h('span', { class: 'hint', role: 'status' });

    this.date = h('b'); this.time = h('span');
    this.when = h('button', { type: 'button', class: 'when', 'aria-haspopup': 'dialog' }, this.date, this.time, icon('chevron'));
    this.dateIn = h('input', { type: 'date', id: 'pick-date', min: '1800-01-01', max: '2200-12-31' });
    this.timeIn = h('input', { type: 'time', id: 'pick-time' });
    this.error = h('p', { class: 'error', role: 'alert' });
    const go = () => this.applyInputs();
    this.dateIn.addEventListener('change', go); this.timeIn.addEventListener('change', go);
    this.panel = h('form', { class: 'pop dates', 'aria-label': 'Chọn thời điểm', onsubmit: (e) => { e.preventDefault(); if (this.applyInputs()) this.pop.close(); } },
      h('div', { class: 'inputs' }, h('label', {}, 'Ngày', this.dateIn), h('label', {}, 'Giờ', this.timeIn), h('button', { type: 'submit', class: 'solid' }, 'Xem')),
      this.error,
      h('h3', {}, 'Thời điểm đáng xem'),
      h('ul', {}, EVENTS.map((e) => h('li', {}, h('button', { type: 'button', onclick: () => { this.pop.close(); onEvent(e); } }, h('time', {}, shortDate(e.at)), h('span', {}, h('b', {}, e.name), e.text))))),
    );
    this.nowBtn = h('button', { type: 'button', class: 'now', onclick: () => { clock.now(); this.onSpeed(null); } }, h('i'), h('span', {}, 'Bây giờ'));

    this.canvas = h('canvas');
    this.ruler = h('div', { class: 'ruler', role: 'slider', tabindex: '0', 'aria-label': 'Thước thời gian, kéo để tua', 'aria-valuemin': 1800, 'aria-valuemax': 2200 }, this.canvas, h('i', { class: 'needle' }));
    host.append(
      h('div', { class: 'transport' }, this.backBtn, this.playBtn, h('div', { class: 'speed' }, this.slower, h('span', { class: 'rates' }, this.rate, this.hint), this.faster)),
      h('div', { class: 'moment' }, this.when, this.panel),
      this.nowBtn, this.ruler,
    );
    this.pop = popover(this.when, this.panel, () => this.fillInputs());
    this.drag();
    this.resize();
  }

  // ---- điều khiển --------------------------------------------------------------
  toggle() { const c = this.clock; if (c.jump) { c.ms = c.jump.to; c.jump = null; } c.playing = !c.playing; }

  speed(step) {
    const c = this.clock, next = clamp(c.level + step, 0, SPEEDS.length - 1);
    if (next === c.level) return;
    c.level = next; c.playing = true; c.jump = null;
    this.onSpeed(next);
  }

  /** Lời nhắc nhỏ dưới tốc độ, tự tắt sau vài giây hoặc khi tốc độ lại thay đổi. */
  say(text) {
    put(this.hint, text);
    this.saidAt = this.clock.level;
    this.hint.classList.add('on');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => this.hint.classList.remove('on'), 4200);
  }

  fillInputs() {
    const d = new Date(this.clock.jump?.to ?? this.clock.ms);
    this.dateIn.value = `${String(d.getFullYear()).padStart(4, '0')}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
    this.timeIn.value = clockTime(d);
    this.error.textContent = '';
  }

  /** Đọc ô ngày giờ. Khi người dùng còn đang gõ dở năm thì chưa làm gì. */
  applyInputs() {
    const m = /^(\d+)-(\d+)-(\d+)$/.exec(this.dateIn.value), [hh, mm] = (this.timeIn.value || '12:00').split(':').map(Number);
    if (!m) { this.error.textContent = 'Ngày chưa hợp lệ.'; return false; }
    const [y, mo, d] = m.slice(1).map(Number);
    if (y < 1000) return false;
    if (y < 1800 || y > 2200) { this.error.textContent = 'Hãy chọn năm từ 1800 đến 2200: ngoài khoảng này vị trí không còn đủ chính xác.'; return false; }
    this.error.textContent = '';
    this.clock.travel(new Date(y, mo - 1, d, hh, mm).getTime());
    return true;
  }

  // ---- kéo thước -----------------------------------------------------------------
  drag() {
    const el = this.ruler, c = this.clock;
    let from = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      el.setPointerCapture(e.pointerId);
      c.jump = null; c.held = true;
      from = { x: e.clientX, ms: c.ms };
      el.classList.add('held');
    });
    el.addEventListener('pointermove', (e) => {
      if (!from) return;
      c.ms = clamp(from.ms - (e.clientX - from.x) / this.pxPerMs, MIN_MS, MAX_MS);
    });
    const end = () => { from = null; c.held = false; el.classList.remove('held'); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', (e) => {
      const n = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
      if (!n) return;
      e.preventDefault(); e.stopPropagation();
      c.jump = null; c.playing = false;
      c.ms = clamp(advance(RULER[c.level].tick, new Date(c.ms), n).getTime(), MIN_MS, MAX_MS);
    });
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 3), w = this.ruler.clientWidth, H = this.ruler.clientHeight;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(H * dpr);
    this.w = w; this.H = H; this.dpr = dpr; this.drawn = null;
  }

  draw(dt) {
    const { clock, w, H } = this, cfg = RULER[clock.level], goal = PX / cfg.per;
    if (this.pxPerMs !== goal) {
      this.pxPerMs *= (goal / this.pxPerMs) ** Math.min(1, dt * 9);
      if (Math.abs(this.pxPerMs / goal - 1) < 0.004) this.pxPerMs = goal;
    }
    const key = `${clock.ms}|${this.pxPerMs}|${w}`;
    if (key === this.drawn || !w) return;
    this.drawn = key;
    const g = this.canvas.getContext('2d'), half = w / 2, k = this.pxPerMs, lo = clock.ms - half / k, hi = clock.ms + half / k;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, w, H);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const X = (d) => Math.round((d.getTime() - clock.ms) * k + half) + 0.5;
    g.strokeStyle = 'rgba(236,231,220,.34)'; g.lineWidth = 1; g.beginPath();
    if ((hi - lo) / cfg.per < 400) for (let d = floorTo(cfg.tick, lo); d.getTime() <= hi; advance(cfg.tick, d)) { const x = X(d); g.moveTo(x, H - 6); g.lineTo(x, H); }
    g.stroke();
    let last = -1e9;
    for (let d = floorTo(cfg.label, lo - cfg.per * 2), i = 0; d.getTime() <= hi + cfg.per * 2 && i < 400; advance(cfg.label, d), i++) {
      const x = X(d), strong = cfg.strong(d);
      if (x - last < 30) continue;
      last = x;
      g.fillStyle = strong ? '#ece7dc' : 'rgba(236,231,220,.62)';
      g.font = `${strong ? 600 : 400} 12px "Archivo Variable", sans-serif`;
      g.fillText(cfg.text(d), x, H - 14);
      g.strokeStyle = strong ? '#ece7dc' : 'rgba(236,231,220,.6)';
      g.beginPath(); g.moveTo(x, H - 10); g.lineTo(x, H); g.stroke();
    }
  }

  update(dt) {
    const c = this.clock, d = new Date(c.ms), live = c.live;
    put(this.date, fullDate(c.ms));
    put(this.time, `${clockTime(d)} ${zone(d)}`);
    if (this.saidAt !== c.level) this.hint.classList.remove('on');
    const label = SPEEDS[c.level].label;
    put(this.rate, c.level ? `1 giây = ${c.dir < 0 ? 'lùi ' : ''}${label}` : c.dir < 0 ? 'Lùi theo thời gian thực' : 'Thời gian thực');
    const state = `${c.playing}|${c.dir}|${live}|${c.level}`;
    if (state !== this.state) {
      this.state = state;
      this.playBtn.classList.toggle('paused', !c.playing);
      const name = c.playing ? 'Dừng thời gian' : 'Cho thời gian chạy';
      this.playBtn.setAttribute('aria-label', name); this.playBtn.title = `${name} (phím cách)`;
      this.backBtn.setAttribute('aria-pressed', c.dir < 0);
      this.slower.disabled = c.level === 0; this.faster.disabled = c.level === SPEEDS.length - 1;
      this.nowBtn.classList.toggle('live', live);
    }
    if (document.activeElement === this.ruler) { this.ruler.setAttribute('aria-valuenow', d.getFullYear()); this.ruler.setAttribute('aria-valuetext', `${fullDate(c.ms)}, ${clockTime(d)}`); }
    this.draw(dt);
  }
}
