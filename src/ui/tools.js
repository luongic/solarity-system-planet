import { AU } from '../sim/math.js';
import { h, iconButton, popover, put, relabel } from './dom.js';
import { distance, fixed } from './format.js';

const SWITCHES = [
  ['orbits', 'Quỹ đạo'], ['labels', 'Tên thiên thể'], ['asteroids', 'Tiểu hành tinh'], ['kuiper', 'Vành đai Kuiper'],
  ['dust', 'Mây bụi hoàng đạo'], ['oort', 'Đám mây Oort'], ['sky', 'Sao và Dải Ngân Hà'],
  ['axis', 'Trục và chiều quay', 'Vẽ trên thiên thể đang xem'], ['fill', 'Chiếu sáng nửa tối', 'Bình thường nửa đêm gần như đen'],
];

const GESTURES = [
  ['Xoay', 'kéo chuột trái, hoặc kéo một ngón tay'], ['Phóng to, thu nhỏ', 'lăn chuột, hoặc chụm hai ngón tay'],
  ['Dời khung nhìn', 'kéo chuột phải, hoặc giữ Shift rồi kéo'], ['Xem thông tin', 'bấm vào thiên thể, nhãn tên hoặc một chấm tiểu hành tinh'],
];
const KEYS = [['Phím cách', 'chạy hoặc dừng thời gian'], ['[ và ]', 'chậm hơn, nhanh hơn'], ['0 đến 8', 'Mặt Trời và tám hành tinh'], ['H', 'về toàn cảnh'], ['B', 'ẩn hoặc hiện thanh bên'], ['F', 'bật hoặc tắt toàn màn hình'], ['/', 'tìm thiên thể'], ['Esc', 'đóng bảng đang mở']];

const CREDITS = [
  ['Vị trí', 'Hành tinh, Mặt Trăng và bốn vệ tinh lớn của Sao Mộc: thư viện astronomy-engine. Các vệ tinh khác, tiểu hành tinh và sao chổi: JPL Horizons và Small-Body Database (NASA).'],
  ['Ảnh bề mặt', 'Solar System Scope (CC BY 4.0, có chỉnh màu); USGS Astrogeology; NASA/JPL; bản đồ Callisto và Ganymede của Askaniy (CC BY-SA 3.0).'],
  ['Nền trời', 'Deep Star Maps 2020 của NASA SVS; danh mục sao d3-celestial.'],
];
const LIMITS = [
  'Vị trí hành tinh lệch không quá 0,01° trong giai đoạn 1900–2100 so với số liệu của NASA; vệ tinh và tiểu hành tinh thường dưới 0,2°. Vài vệ tinh khó đoán hơn, như Mimas và Hyperion, có thể lệch 3–5° ở những năm xa hiện tại.',
  'Độ sáng của mây bụi và các vành mờ được tăng lên để mắt thấy được. Đám mây Oort chỉ là mô hình vì chưa ai quan sát trực tiếp.',
];

/** Cụm nút góc trên bên phải: toàn cảnh, hiển thị, trợ giúp, phóng to thu nhỏ. */
export class Tools {
  constructor(host, { viewer, onHome, onMenu, onFull }) {
    this.viewer = viewer;
    const opt = viewer.options;
    this.homeBtn = iconButton('home', 'Toàn cảnh (H)', onHome);
    // iPhone và một số trang nhúng không cho phép toàn màn hình: khi đó không hiện nút
    this.fullBtn = document.fullscreenEnabled && iconButton('full', 'Toàn màn hình (F)', onFull);
    if (this.fullBtn) document.addEventListener('fullscreenchange', () => {
      const on = !!document.fullscreenElement;
      relabel(this.fullBtn, on ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)', on ? 'unfull' : 'full');
    });
    this.optBtn = iconButton('tune', 'Tùy chọn hiển thị', null, { 'aria-haspopup': 'dialog' });
    this.helpBtn = iconButton('help', 'Hướng dẫn và nguồn dữ liệu', null, { 'aria-haspopup': 'dialog' });
    this.menuBtn = iconButton('menu', 'Danh mục thiên thể', onMenu, { class: 'ib menu' });
    const options = h('div', { class: 'pop options', role: 'dialog', 'aria-label': 'Tùy chọn hiển thị' },
      h('h3', {}, 'Hiển thị'),
      SWITCHES.map(([key, name, sub]) => h('label', { class: 'switch' }, h('span', {}, name, sub && h('small', {}, sub)), h('input', { type: 'checkbox', id: `opt-${key}`, checked: opt[key], onchange: (e) => { opt[key] = e.target.checked; } }))),
    );
    const list = (rows) => h('dl', {}, rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
    const help = h('div', { class: 'pop help', role: 'dialog', 'aria-label': 'Hướng dẫn và nguồn dữ liệu', tabindex: '-1' },
      h('h3', {}, 'Điều khiển'), list(GESTURES),
      h('div', { class: 'keys' }, h('h3', {}, 'Phím tắt'), list(KEYS)),
      h('h3', {}, 'Độ chính xác'), LIMITS.map((t) => h('p', {}, t)),
      h('h3', {}, 'Nguồn dữ liệu'), list(CREDITS),
    );
    host.append(this.menuBtn, h('span', { class: 'gap' }, 'Hệ Mặt Trời'), this.homeBtn,
      h('div', { class: 'zoom' }, iconButton('plus', 'Phóng to', () => viewer.rig.zoom(0.5)), iconButton('minus', 'Thu nhỏ', () => viewer.rig.zoom(2))),
      this.fullBtn || '',
      h('div', { class: 'holder' }, this.optBtn, options), h('div', { class: 'holder' }, this.helpBtn, help));
    popover(this.optBtn, options);
    popover(this.helpBtn, help, () => { help.scrollTop = 0; });
  }
}

/** Công tắc giữa kích thước thật và chế độ phóng to, kèm lời giải thích. */
export class ScaleSwitch {
  constructor(host, viewer) {
    const pick = (big) => { viewer.setBig(big); this.show(big); };
    this.real = h('button', { type: 'button', onclick: () => pick(false) }, 'Kích thước thật');
    this.big = h('button', { type: 'button', onclick: () => pick(true) }, 'Phóng to');
    this.note = h('p', {});
    host.append(h('div', { class: 'seg', role: 'group', 'aria-label': 'Tỉ lệ kích thước' }, this.real, this.big), this.note);
    this.show(false);
  }

  show(big) {
    this.real.setAttribute('aria-pressed', !big); this.big.setAttribute('aria-pressed', big);
    this.note.textContent = big
      ? 'Hành tinh to gấp 1.500 lần, Mặt Trời gấp 35 lần, vệ tinh được kéo lại gần. Khoảng cách giữa các hành tinh vẫn là thật.'
      : 'Mọi kích thước và khoảng cách đều đúng tỉ lệ. Nhìn từ xa, hành tinh nhỏ hơn một điểm ảnh nên được đánh dấu bằng chấm.';
  }
}

/** Thước tỉ lệ ở mặt phẳng của vật thể đang xem. */
export class ScaleBar {
  constructor(host, viewer) {
    this.viewer = viewer;
    this.bar = h('i'); this.text = h('span');
    host.append(this.bar, this.text);
  }

  update() {
    const { rig } = this.viewer, perPx = rig.dist / rig.focal, goal = perPx * 110;
    const unit = goal > 0.2 * AU ? AU : 1, x = goal / unit, p = 10 ** Math.floor(Math.log10(x)), n = [5, 2, 1].find((k) => k * p <= x) * p;
    const key = n * unit;
    this.bar.style.width = `${(key / perPx).toFixed(1)}px`;
    if (key === this.key) return;
    this.key = key;
    put(this.text, unit === AU ? `${fixed(n, n < 1 ? 1 : 0)} AU${n === 1 ? ' = 149,6 triệu km' : ''}` : n < 1 ? `${fixed(n * 1000)} m` : distance(n).replace(/,0+(?= )/, ''));
  }
}
