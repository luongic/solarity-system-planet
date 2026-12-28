/** Tạo phần tử HTML. Chuỗi luôn được chèn dưới dạng văn bản, không bao giờ là mã HTML. */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(2).filter((x) => x != null && x !== false));
  return el;
}

const NS = 'http://www.w3.org/2000/svg';
export function s(tag, props = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) if (v != null) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}

const PATHS = {
  play: ['M7 4.6v10.8l8.6-5.4z', true],
  pause: ['M6 4.5h2.8v11H6zM11.2 4.5H14v11h-2.8z', true],
  back: ['M10 5 5 10l5 5M15.5 5l-5 5 5 5'],
  minus: ['M5 10h10'],
  plus: ['M5 10h10M10 5v10'],
  search: ['M9 14.2A5.2 5.2 0 1 0 9 3.8a5.2 5.2 0 0 0 0 10.4M12.8 12.8 16.6 16.6'],
  close: ['M5 5l10 10M15 5 5 15'],
  chevron: ['M6 8l4 4 4-4'],
  menu: ['M3.5 6h13M3.5 10h13M3.5 14h13'],
  tune: ['M3 6.5h7M14 6.5h3M12 4.5v4M3 13.5h3M10 13.5h7M8 11.5v4'],
  home: ['M3.5 7.2V3.5h3.7M12.8 3.5h3.7v3.7M16.5 12.8v3.7h-3.7M7.2 16.5H3.5v-3.7M10 8.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6'],
  side: ['M5 4h10a1.8 1.8 0 0 1 1.8 1.8v8.4A1.8 1.8 0 0 1 15 16H5a1.8 1.8 0 0 1-1.8-1.8V5.8A1.8 1.8 0 0 1 5 4M8 4v12'],
  full: ['M11.5 3.5h5v5M16.5 3.5 11 9M8.5 16.5h-5v-5M3.5 16.5 9 11'],
  unfull: ['M11 4v5h5M11 9l5.5-5.5M9 16v-5H4M9 11l-5.5 5.5'],
  help: ['M7.4 7.6a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1 .8-1 1.6M10 14.6v.1'],
};

export function icon(name) {
  const svg = s('svg', { viewBox: '0 0 20 20', width: 20, height: 20, 'aria-hidden': 'true', class: 'icon' });
  const [d, solid] = PATHS[name];
  svg.append(s('path', solid ? { d, fill: 'currentColor', stroke: 'none' } : { d }));
  return svg;
}

export const iconButton = (name, label, onclick, props = {}) => h('button', { type: 'button', class: 'ib', 'aria-label': label, title: label, onclick, ...props }, icon(name));

/** Đổi tên (và biểu tượng) của một nút biểu tượng. */
export function relabel(button, label, name) {
  button.setAttribute('aria-label', label); button.title = label;
  if (name) button.replaceChildren(icon(name));
}

/** Ghi văn bản khi thật sự thay đổi, tránh bắt trình duyệt dàn trang lại mỗi khung hình. */
export const put = (el, text) => { if (el.__t !== text) { el.__t = text; el.textContent = text; } };

/** Bảng nhỏ mở từ một nút: đóng khi bấm ra ngoài hoặc nhấn Esc, trả con trỏ bàn phím về nút. */
export function popover(button, panel, onOpen) {
  const set = (open, refocus) => {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', open);
    if (open) onOpen?.();
    else if (refocus) button.focus();
  };
  set(false);
  button.addEventListener('click', () => set(panel.hidden));
  addEventListener('pointerdown', (e) => { if (!panel.hidden && !panel.contains(e.target) && !button.contains(e.target)) set(false); }, true);
  const key = (e) => { if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); set(false, true); } };
  panel.addEventListener('keydown', key); button.addEventListener('keydown', key);
  return { close: () => set(false), get open() { return !panel.hidden; } };
}
