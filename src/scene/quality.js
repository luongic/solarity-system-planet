const STEP = 0.75, FRAMES = 50, SLOW = 1 / 40;

/**
 * Tự hạ độ phân giải dựng hình khi máy vẽ không kịp 40 khung hình/giây.
 * Nếu hạ rồi mà vẫn không nhanh hơn (chẳng hạn máy tự giới hạn 30 hình/giây để tiết kiệm pin) thì trả lại như cũ và thôi thử.
 */
export class Quality {
  constructor(apply) { this.apply = apply; this.level = 1; this.times = []; this.before = 0; this.done = false; }

  set(level) { this.level = level; this.apply(level); }

  /** dt: thời gian giữa hai khung hình (giây). */
  frame(dt) {
    if (this.done || !(dt > 0) || dt > 0.25) return; // bỏ qua lúc thẻ trình duyệt bị ẩn
    if (this.times.push(dt) < FRAMES) return;
    const mid = this.times.sort((a, b) => a - b)[FRAMES >> 1];
    this.times = [];
    if (this.before && mid > this.before * 0.88) { this.done = true; this.set(this.level / STEP); return; }
    if (mid < SLOW || this.level * STEP < 0.5) { this.before = 0; return; }
    this.before = mid;
    this.set(this.level * STEP);
  }
}
