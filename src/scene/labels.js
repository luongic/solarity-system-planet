/** Nhãn tên bằng HTML, tự ẩn bớt khi chồng lên nhau: vật thể quan trọng hơn được ưu tiên. */
export class Labels {
  constructor(host, onClick) {
    this.host = host;
    this.items = new Map();
    this.onClick = onClick;
    this.hover = null;
  }

  add(id, name, color, cls = '') {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `tag ${cls}`;
    el.tabIndex = -1;
    el.textContent = name;
    el.style.setProperty('--c', color);
    el.addEventListener('click', () => this.onClick(id));
    el.addEventListener('pointerenter', () => { this.hover = id; });
    el.addEventListener('pointerleave', () => { if (this.hover === id) this.hover = null; });
    this.host.append(el);
    const it = { id, el, on: false, w: 0, x: 0, y: 0 };
    this.items.set(id, it);
    return it;
  }

  remove(id) { this.items.get(id)?.el.remove(); this.items.delete(id); }
  measure() { for (const it of this.items.values()) it.w = 0; }

  /**
   * @param list [{id, x, y, r, rank, want}] toạ độ px trên màn hình; rank nhỏ = quan trọng
   * @param area [trái, trên, phải, dưới] phần màn hình không bị bảng nào che; nhãn chỉ hiện khi nằm trọn trong đó
   * @param busy ô đã có thứ khác (thanh công cụ)
   */
  layout(list, [x0, y0, x1, y1], busy) {
    const placed = [busy];
    list.sort((a, b) => a.rank - (this.items.get(a.id)?.on ? 0.4 : 0) - (b.rank - (this.items.get(b.id)?.on ? 0.4 : 0)));
    const seen = new Set();
    for (const l of list) {
      const it = this.items.get(l.id);
      if (!it || !l.want) continue;
      if (!it.w) { it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; }
      const spots = l.center
        ? [[l.x - it.w / 2, l.y - it.h / 2]]
        : [[l.x + l.r + 5, l.y - it.h / 2], [l.x - l.r - 5 - it.w, l.y - it.h / 2], [l.x - it.w / 2, l.y + l.r + 3], [l.x - it.w / 2, l.y - l.r - 3 - it.h]];
      const order = it.on && it.spot ? [it.spot, ...spots.keys()] : [...spots.keys()]; // giữ chỗ cũ nếu còn trống để nhãn không nhảy qua lại
      let at = -1, box;
      for (const k of order) {
        const [x, y] = spots[k];
        box = [x - 3, y + 2, x + it.w + 3, y + it.h - 2];
        if (x < x0 || y < y0 || x + it.w > x1 || y + it.h > y1) continue;
        if (l.force || !placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) { at = k; break; }
      }
      if (at < 0) continue;
      it.spot = at;
      const [x, y] = spots[at];
      placed.push(box);
      if (l.dot) placed.push([l.x - l.r, l.y - l.r, l.x + l.r, l.y + l.r]);
      seen.add(l.id);
      it.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      if (!it.on) { it.on = true; it.el.classList.add('on'); }
    }
    for (const it of this.items.values()) if (it.on && !seen.has(it.id)) { it.on = false; it.el.classList.remove('on'); }
  }

  mark(id, cls) {
    for (const it of this.items.values()) it.el.classList.toggle(cls, it.id === id);
  }
}
