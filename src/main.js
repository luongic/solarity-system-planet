import '@fontsource/chakra-petch/500.css';
import '@fontsource-variable/exo-2/wght.css';
import './styles.css';
import { regionById } from './data/bodies.js';
import { Viewer } from './scene/viewer.js';
import { Clock, SPEEDS } from './sim/clock.js';
import { TAU, clamp } from './sim/math.js';
import { Catalog } from './ui/catalog.js';
import { h, iconButton, relabel } from './ui/dom.js';
import { InfoPanel } from './ui/info.js';
import { TimeBar } from './ui/timebar.js';
import { ScaleBar, ScaleSwitch, Tools } from './ui/tools.js';

const $ = (q) => document.querySelector(q);
const root = document.documentElement;
const PLANETS = ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const CLASS = [
  ['Tiểu hành tinh vành đai chính', '#c4ae8d'], ['Tiểu hành tinh ở vùng trong', '#c39d79'], ['Tiểu hành tinh Troia của Sao Mộc', '#b58d72'],
  ['Thiên thể Centaur, giữa Sao Mộc và Sao Hải Vương', '#a9b3bd'], ['Thiên thể ngoài Sao Hải Vương', '#a8bccf'],
];

function start() {
  const clock = new Clock();
  const viewer = new Viewer({ canvas: $('#stage'), labels: $('#labels'), clock, onPick: (id, dot) => (id ? select(id) : selectDot(dot)) });
  let own = clock.level; // mức tốc độ do người dùng chọn; khi tới gần thiên thể quay nhanh thì tạm giảm xuống

  const info = new InfoPanel($('#info'), { viewer, onSelect: select, onClose: closeInfo, onToggle: layout });
  const catalog = new Catalog($('#list'), { viewer, onSelect: select, onHover: (id) => { viewer.labels.hover = id; }, onAsteroid: selectDot });
  const bar = new TimeBar($('#time'), clock, { onEvent: goEvent, onSpeed: (level) => { if (level !== null) own = level; } });
  new Tools($('#tools'), { viewer, onHome: home, onMenu: () => menu(!root.classList.contains('menu-open')), onFull: fullscreen });
  const sideBtn = iconButton('side', '', () => sidebar(!sideShown()), { 'aria-controls': 'catalog' });
  $('#side').append(sideBtn);
  new ScaleSwitch($('#scale'), viewer);
  const ruler = new ScaleBar($('#ruler'), viewer);

  // ---- bố cục: báo cho khung 3D biết phần nào đang bị bảng che -------------------
  function layout() {
    const w = innerWidth, wide = w >= 1000, side = w >= 720;
    const width = (el) => (el.hidden ? 0 : el.offsetWidth);
    root.classList.toggle('has-info', info.open);
    const r = side ? width($('#info')) : 0, edge = w - (r ? r + 6 : 14);
    viewer.setInsets({
      l: wide && sideShown() ? $('#catalog').offsetWidth : 0,
      r,
      t: side ? 0 : 56,
      b: $('#time').offsetHeight + (!side && info.open ? 134 : 0),
    }, wide ? [edge - $('#tools').offsetWidth, 0, edge, 56] : [0, 0, w, 56]);
  }

  function menu(open) {
    root.classList.toggle('menu-open', open);
    if (open) catalog.refresh();
  }

  /** Ẩn hoặc hiện danh mục trên màn hình rộng; màn hình hẹp dùng ngăn kéo (menu) thay thế. */
  function sideShown() { return !root.classList.contains('side-hidden'); }
  function markSide(show) {
    root.classList.toggle('side-hidden', !show);
    relabel(sideBtn, show ? 'Ẩn thanh bên (B)' : 'Hiện thanh bên (B)');
    sideBtn.setAttribute('aria-expanded', show);
  }
  function sidebar(show) {
    markSide(show);
    try { localStorage.setItem('side', show ? 'on' : 'off'); } catch { /* trình duyệt có thể chặn lưu trữ */ }
    if (show) catalog.refresh();
    layout(); viewer.refit();
  }

  async function fullscreen() {
    if (!document.fullscreenEnabled) return;
    try { await (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()); } catch { toast('Trình duyệt không cho phép mở toàn màn hình.'); }
  }

  // ---- chọn đối tượng ---------------------------------------------------------------
  /** Chỉnh tốc độ sao cho một vòng quay (hoặc một vòng quỹ đạo của vệ tinh) kéo dài ít nhất vài giây. */
  function calm(b) {
    if (clock.live) return;
    const spin = b.info.spin === 'sync' ? Infinity : Math.abs(TAU / b.spinRate) * 86400, turn = b.info.group === 'moon' ? (TAU / b.orbit.n) * 86400 : Infinity;
    let level = own;
    while (level > 1 && (spin / SPEEDS[level].rate < 8 || turn / SPEEDS[level].rate < 9)) level--;
    const slower = level < clock.level;
    clock.level = level;
    if (slower) bar.say('đã tự chậm lại');
  }

  /** Ghi thiên thể đang xem vào địa chỉ trang để có thể lưu hoặc gửi đường dẫn. */
  function address(id) { try { history.replaceState(null, '', id ? `#${id}` : location.pathname + location.search); } catch { /* trang nhúng có thể chặn */ } }

  function select(id, { instant = false, view } = {}) {
    if (regionById.has(id)) return selectRegion(id, instant);
    const b = viewer.system.get(id);
    if (!b) return;
    menu(false); $('#tip').classList.add('gone');
    info.showBody(b); info.expand(false);
    catalog.mark(id, b.info);
    calm(b);
    viewer.goBody(b, instant, view);
    if (id !== 'picked') address(id);
  }

  function selectRegion(id, instant) {
    const r = regionById.get(id);
    if (!viewer.options[r.layer]) { viewer.options[r.layer] = true; $(`#opt-${r.layer}`).checked = true; }
    menu(false);
    info.showRegion(r); info.expand(false);
    catalog.mark(id);
    if (!clock.live) clock.level = own;
    viewer.goRegion(r, instant);
    address(id);
  }

  /** Một chấm bất kì trong 37.000 tiểu hành tinh: dựng thành thiên thể đầy đủ rồi bay tới. */
  function selectDot(d) {
    const measured = d.diameter, size = measured ?? (1329 / Math.sqrt(0.14)) * 10 ** (-d.H / 5), r = size / 2, [kind, color] = CLASS[d.cls];
    const text = measured
      ? 'Đường kính đã được đo. Hình dạng và màu trong mô hình chỉ là minh họa.'
      : 'Đường kính được ước tính từ độ sáng. Hình dạng và màu trong mô hình chỉ là minh họa.';
    viewer.adopt({
      id: 'picked', group: 'picked', parent: 'sun', name: d.name, en: d.num ? `Số hiệu ${d.num}` : d.name, kind, color, rock: color, airless: 0.7,
      radii: size > 400 ? [r, r, r * 0.97] : [r * 1.18, r * 0.98, r * 0.86], lumpy: size > 400 ? 0.015 : 0.09, spin: 'free', rot: 8, rotUnknown: true, estimated: !measured, H: d.H,
      elements: d.elements, text: `Vị trí tính từ quỹ đạo do JPL công bố. ${text}`,
    });
    select('picked');
  }

  function closeInfo() {
    info.close(); catalog.mark(null); layout();
    viewer.refit();
    viewer.region = null;
    address(null);
  }

  function home(instant, view) {
    menu(false); info.close(); catalog.mark(null); layout(); address(null);
    if (!clock.live) clock.level = own;
    viewer.goHome(instant === true, view);
  }

  function goEvent(e) {
    clock.jump = null;
    if (e.go === 'home') home(false, e.view); else select(e.go, { view: { ...e.view, at: e.at } });
    clock.travel(e.at);
  }

  let toastTimer;
  function toast(text) {
    const el = $('#toast');
    el.textContent = text; el.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 5000);
  }
  clock.onEdge = () => toast('Mô hình chỉ tính vị trí trong khoảng năm 1800 đến 2200.');

  // ---- bàn phím ---------------------------------------------------------------------
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const typing = e.target.closest?.('input');
    if (e.key === 'Escape') { if (root.classList.contains('menu-open')) menu(false); else if (info.open) closeInfo(); return; }
    if (typing) return;
    const n = PLANETS[Number(e.key)];
    if (e.key === ' ') { if (e.target.closest?.('button')) return; bar.toggle(); }
    else if (e.key === '[') bar.speed(-1);
    else if (e.key === ']') bar.speed(1);
    else if (/^[hH]$/.test(e.key)) home();
    else if (/^[bB]$/.test(e.key)) { if (innerWidth >= 1000) sidebar(!sideShown()); else menu(!root.classList.contains('menu-open')); }
    else if (/^[fF]$/.test(e.key)) { if (!e.repeat) fullscreen(); }
    else if (e.key === '+' || e.key === '=') viewer.rig.zoom(0.7);
    else if (e.key === '-') viewer.rig.zoom(1 / 0.7);
    else if (e.key === '/') { if (innerWidth < 1000) menu(true); else if (!sideShown()) sidebar(true); catalog.focusSearch(); }
    else if (/^[0-8]$/.test(e.key) && n) select(n);
    else return;
    e.preventDefault();
  });
  $('#shade').addEventListener('click', () => menu(false));

  // Lời nhắc thao tác, biến mất ngay sau lần tương tác đầu tiên
  if (matchMedia('(pointer: coarse)').matches) $('#tip').textContent = 'Kéo để xoay, chụm hai ngón tay để phóng to, chạm vào một thiên thể để xem thông tin.';
  const tip = $('#tip'), hideTip = () => tip.classList.add('gone');
  for (const ev of ['pointerdown', 'wheel', 'keydown']) addEventListener(ev, hideTip, { once: true, passive: true });
  setTimeout(hideTip, 14000);

  // ---- khởi động ----------------------------------------------------------------------
  const resize = () => { viewer.resize(); layout(); viewer.refit(); bar.resize(); };
  addEventListener('resize', resize);
  document.fonts.ready.then(() => { viewer.labels.measure(); bar.drawn = null; });
  let saved = null;
  try { saved = localStorage.getItem('side'); } catch { /* trình duyệt có thể chặn lưu trữ */ }
  markSide(saved !== 'off');
  layout();
  viewer.rig.shift = [...viewer.rig.goalShift];
  viewer.update(0);
  const first = location.hash.slice(1);
  viewer.goHome(true);
  if (first && (regionById.has(first) || viewer.system.get(first))) select(first, { instant: true });
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id) select(id); else home(); });

  let last = performance.now(), slow = 0;
  const frame = (t) => {
    const gap = (t - last) / 1000, dt = clamp(gap, 0, 0.1);
    last = t;
    viewer.quality.frame(gap);
    viewer.update(dt);
    bar.update(dt);
    ruler.update();
    if ((slow += dt) > 0.2) { slow = 0; info.refresh(); catalog.refresh(); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  root.classList.add('ready');
  if (import.meta.env.DEV) window.app = { viewer, clock, select, selectRegion, home, goEvent, info, catalog, bar };
}

try {
  start();
} catch (e) {
  console.error(e);
  $('#fail').hidden = false;
  $('#fail').append(h('p', {}, /webgl/i.test(e.message) ? 'Trình duyệt này chưa bật WebGL 2, công nghệ cần để dựng hình 3D. Hãy thử Chrome, Edge, Firefox hoặc Safari bản mới và bật tăng tốc phần cứng.' : `Không khởi động được mô hình: ${e.message}`));
}
