import { clamp, smooth } from './math.js';

export const MIN_MS = Date.UTC(1800, 0, 1), MAX_MS = Date.UTC(2200, 11, 31, 23, 59);

/** Các mức tốc độ: số giây mô phỏng trôi qua trong một giây thật. */
export const SPEEDS = [
  { rate: 1, label: 'thời gian thực' },
  { rate: 60, label: '1 phút' },
  { rate: 600, label: '10 phút' },
  { rate: 3600, label: '1 giờ' },
  { rate: 21600, label: '6 giờ' },
  { rate: 86400, label: '1 ngày' },
  { rate: 604800, label: '1 tuần' },
  { rate: 2629800, label: '1 tháng' },
  { rate: 31557600, label: '1 năm' },
];

export class Clock {
  constructor() {
    this.ms = Date.now();
    this.level = 5;
    this.dir = 1;
    this.playing = true;
    this.jump = null;
    this.held = false; // người dùng đang giữ thước thời gian
    this.onEdge = null;
  }

  get rate() { return SPEEDS[this.level].rate * this.dir; }
  get live() { return this.playing && !this.held && this.level === 0 && this.dir === 1 && !this.jump && Math.abs(this.ms - Date.now()) < 2500; }

  now() { this.jump = null; this.level = 0; this.dir = 1; this.playing = true; this.travel(Date.now(), true); }

  /** Lướt tới một thời điểm rồi dừng lại (hoặc chạy tiếp nếu là "bây giờ"). */
  travel(ms, keepPlaying = false) {
    const to = clamp(ms, MIN_MS, MAX_MS), far = Math.abs(to - this.ms);
    if (!keepPlaying) this.playing = false;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (far < 60000 || calm) { this.ms = to; this.jump = null; return; }
    this.jump = { from: this.ms, to, t: 0, dur: clamp(0.7 + Math.log10(far / 86400000 + 1) * 0.28, 0.7, 1.7), live: keepPlaying };
  }

  /** Trả về tốc độ thật sự của khung hình này (giây mô phỏng / giây thật). */
  tick(dt) {
    const before = this.last ?? this.ms;
    if (this.jump) {
      const j = this.jump;
      j.t = Math.min(1, j.t + dt / j.dur);
      const to = j.live ? Date.now() : j.to;
      this.ms = j.from + (to - j.from) * smooth(0, 1, j.t);
      if (j.t >= 1) { this.ms = to; this.jump = null; }
    } else if (this.playing && !this.held) {
      this.ms = this.live ? Date.now() : this.ms + dt * 1000 * this.rate;
      if (this.ms <= MIN_MS || this.ms >= MAX_MS) { this.ms = clamp(this.ms, MIN_MS, MAX_MS); this.playing = false; this.onEdge?.(); }
    }
    this.last = this.ms;
    return dt > 0 ? (this.ms - before) / 1000 / dt : 0;
  }
}
