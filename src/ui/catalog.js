import { BODIES, REGIONS } from '../data/bodies.js';
import { len } from '../sim/math.js';
import { h, icon, iconButton, put } from './dom.js';
import { au, distance, plain } from './format.js';

const GROUPS = [
  { title: null, ids: BODIES.filter((b) => b.group === 'star' || b.group === 'planet').map((b) => b.id) },
  { title: 'Hành tinh lùn', ids: ['ceres', 'pluto', 'haumea', 'makemake', 'eris'] },
  { title: 'Bụi, đá và băng', regions: true },
  { title: 'Sao chổi', ids: BODIES.filter((b) => b.group === 'comet').map((b) => b.id) },
  { title: 'Tiểu hành tinh', ids: BODIES.filter((b) => b.group === 'asteroid').map((b) => b.id) },
  { title: 'Rìa Hệ Mặt Trời', ids: BODIES.filter((b) => b.group === 'far').map((b) => b.id) },
];

/** Chấm màu trong danh sách: to nhỏ theo thứ tự kích thước thật (căn bậc hai, vì tỉ lệ thẳng thì không vẽ nổi). */
const dot = (b) => h('i', { class: `dot${b.group === 'star' ? ' star' : ''}`, style: { '--s': `${b.group === 'star' ? 17 : Math.max(4.5, 3.6 + 11.5 * Math.sqrt(Math.max(...b.radii) / 71492)).toFixed(1)}px`, '--c': b.color } });

/** Danh mục bên trái: mọi thiên thể kèm khoảng cách đang thay đổi, có ô tìm kiếm. */
export class Catalog {
  constructor(host, { viewer, onSelect, onHover, onAsteroid }) {
    this.host = host; this.viewer = viewer;
    this.onSelect = onSelect; this.onHover = onHover; this.onAsteroid = onAsteroid;
    this.rows = new Map();
    this.moonLists = new Map();
    this.current = null;

    this.input = h('input', { type: 'search', id: 'search', placeholder: 'Tìm thiên thể', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Tìm thiên thể', oninput: () => this.search(this.input.value) });
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.results.querySelector('button')?.click();
      if (e.key === 'Escape' && this.input.value) { e.stopPropagation(); this.input.value = ''; this.search(''); }
    });
    this.results = h('ul', { class: 'rows' });
    this.empty = h('p', { class: 'empty', role: 'status' });
    this.found = h('div', { class: 'found', hidden: true }, this.results, this.empty);
    this.tree = h('div', { class: 'tree' }, GROUPS.map((g) => this.group(g)));
    this.scroll = h('div', { class: 'scroll' }, this.found, this.tree);
    host.append(h('label', { class: 'search' }, icon('search'), this.input), this.scroll);
  }

  group({ title, ids, regions }) {
    const rows = regions ? REGIONS.map((r) => this.regionRow(r)) : ids.map((id) => this.bodyRow(BODIES.find((b) => b.id === id)));
    return h('section', {}, title && h('h2', {}, title), h('ul', { class: 'rows' }, rows));
  }

  button(id, mark, name, value) {
    return h('button', {
      type: 'button', class: 'row', 'data-id': id, onclick: () => this.onSelect(id),
      onpointerenter: () => this.onHover(id), onpointerleave: () => this.onHover(null),
    }, mark, h('span', { class: 'name' }, name), value);
  }

  regionRow(r) {
    const btn = this.button(r.id, h('i', { class: 'dot haze', style: { '--s': '11px', '--c': r.color } }), r.name);
    this.rows.set(r.id, { btn });
    return h('li', {}, btn);
  }

  bodyRow(b) {
    const value = h('span', { class: 'val' }), btn = this.button(b.id, dot(b), b.name.replace(/^Sao chổi /, ''), b.id === 'sun' ? null : value);
    this.rows.set(b.id, { btn, value, body: b });
    const moons = BODIES.filter((m) => m.parent === b.id && m.group === 'moon');
    if (!moons.length) return h('li', {}, btn);
    const list = h('ul', { class: 'rows moons', id: `moons-${b.id}`, hidden: true }, moons.map((m) => this.bodyRow(m)));
    const more = iconButton('chevron', `Vệ tinh của ${b.name}`, () => this.expand(b.id, list.hidden), { class: 'more', 'aria-expanded': 'false', 'aria-controls': list.id });
    this.moonLists.set(b.id, { list, more });
    return h('li', { class: 'has' }, btn, more, list);
  }

  expand(id, open) {
    const m = this.moonLists.get(id);
    if (!m) return;
    m.list.hidden = !open;
    m.more.setAttribute('aria-expanded', open);
    this.refresh();
  }

  /** Đánh dấu mục đang xem và mở danh sách vệ tinh liên quan. */
  mark(id, info) {
    this.rows.get(this.current)?.btn.removeAttribute('aria-current');
    this.current = id;
    const row = this.rows.get(id);
    if (!row) return;
    if (info) this.expand(info.group === 'moon' ? info.parent : id, true);
    row.btn.setAttribute('aria-current', 'true');
    if (this.host.offsetParent !== null) row.btn.scrollIntoView({ block: 'nearest' });
  }

  /** Cập nhật khoảng cách tới Mặt Trời (hoặc tới hành tinh mẹ với vệ tinh). */
  refresh() {
    for (const [id, { value, body }] of this.rows) {
      if (!value || id === 'sun' || !value.offsetParent) continue;
      const b = this.viewer.system.get(id);
      put(value, body.group === 'moon' ? distance(len(b.rel)) : au(len(b.pos)));
    }
  }

  search(text) {
    const q = plain(text.trim());
    this.found.hidden = !q; this.tree.hidden = !!q;
    this.query = q;
    if (!q) { this.results.replaceChildren(); return; }
    const match = (x) => plain(x.name).includes(q) || plain(x.en).includes(q);
    const rank = (x) => (plain(x.name).startsWith(q) || plain(x.en).startsWith(q) ? 0 : 1);
    const hits = [...BODIES.filter(match), ...REGIONS.filter(match)].sort((a, b) => rank(a) - rank(b)).slice(0, 12);
    const pick = (fn) => () => { this.input.value = ''; this.search(''); fn(); };
    this.results.replaceChildren(...hits.map((x) => h('li', {}, h('button', { type: 'button', class: 'row', onclick: pick(() => this.onSelect(x.id)) },
      x.radii ? dot(x) : h('i', { class: 'dot haze', style: { '--s': '11px', '--c': x.color } }), h('span', { class: 'name' }, x.name), h('span', { class: 'val' }, x.kind)))));
    this.empty.textContent = '';
    if (q.length < 3 || !this.viewer.swarm) { if (!hits.length) this.empty.textContent = q.length < 3 ? 'Gõ thêm vài chữ nữa.' : 'Không tìm thấy.'; return; }
    // Tìm tiếp trong hơn 37.000 tiểu hành tinh
    this.viewer.swarm.search(q, 8).then((list) => {
      if (this.query !== q) return;
      this.results.append(...list.map((d) => h('li', {}, h('button', { type: 'button', class: 'row', onclick: pick(() => this.onAsteroid(d)) },
        h('i', { class: 'dot', style: { '--s': '5px', '--c': '#c4ae8d' } }), h('span', { class: 'name' }, d.name), h('span', { class: 'val' }, d.num ? `số ${d.num}` : 'tiểu hành tinh')))));
      if (!this.results.children.length) this.empty.textContent = 'Không tìm thấy.';
    }, () => { if (!hits.length) this.empty.textContent = 'Không tải được danh sách tiểu hành tinh.'; });
  }

  focusSearch() { this.input.focus(); this.input.select(); }
}
