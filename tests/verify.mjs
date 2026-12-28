// Đối chiếu mô hình với số liệu của JPL Horizons (tests/jpl.json) và với các sự kiện thiên văn có thật.
// Chạy: npm test
import { readFileSync } from 'node:fs';
import { AstroTime, Equator, Horizon, Observer, SearchGlobalSolarEclipse, SearchLunarEclipse, SearchRelativeLongitude } from 'astronomy-engine';
import { BODIES } from '../src/data/bodies.js';
import { EVENTS } from '../src/data/events.js';
import { SolarSystem, timeFromDate } from '../src/sim/ephemeris.js';
import { AU, C_KM_S, D2R, DAY, R2D, add, cross, dot, eclToScene, len, norm, scale, sub } from '../src/sim/math.js';

const jpl = JSON.parse(readFileSync(new URL('./jpl.json', import.meta.url)));
const S = new SolarSystem(BODIES), C = C_KM_S * DAY; // km/ngày
const PLANETS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log(`${ok ? '  đạt ' : '  HỎNG'} ${name.padEnd(46)} ${info}`); };
const angle = (a, b) => Math.atan2(len(cross(a, b)), dot(a, b)) * R2D;
const ut = (t) => S.update(new AstroTime(t));
const wrap = (x) => (((x + 180) % 360) + 360) % 360 - 180;

console.log('\nVị trí so với JPL, sai số lớn nhất (độ, nhìn từ thiên thể mẹ)');
{
  const LIMIT = { mimas: 4, hyperion: 6, nereid: 2.5, himalia: 2, kerberos: 1.2, styx: 1.2, miranda: 1, nix: 0.8, ceres: 0.3 };
  for (const [id, rows] of Object.entries(jpl.positions)) {
    const b = S.get(id), moon = b.info.group === 'moon';
    let worst = 0, when = 0;
    for (const [t, x, y, z] of rows) {
      S.update(AstroTime.FromTerrestrialTime(t));
      const a = angle(moon ? b.rel : b.pos, eclToScene(x, y, z));
      if (a > worst) { worst = a; when = t; }
    }
    check(b.info.name, worst < (LIMIT[id] ?? (moon ? 0.4 : 0.05)), `${worst.toFixed(4)}° vào năm ${Math.floor(2000 + when / 365.25)}`);
  }
}

console.log('\nHướng quay so với JPL: điểm giữa đĩa nhìn từ Trái Đất (lệch kinh độ / vĩ độ)');
for (const [id, rows] of Object.entries(jpl.facing)) {
  const b = S.get(id), locked = b.info.spin === 'sync', d = [];
  for (const [t, lon, lat] of rows) {
    ut(t);
    const E = [...S.get('earth').pos];
    let lag = 0;
    for (let i = 0; i < 4; i++) { ut(t - lag); lag = len(sub(b.pos, E)) / C; }
    const v = norm(sub(E, b.pos)), [a, , c] = b.info.radii;
    d.push([wrap(Math.atan2(dot(v, cross(b.axisN, b.axisX)), dot(v, b.axisX)) * R2D - lon), Math.atan(Math.tan(Math.asin(dot(v, b.axisN))) * (a / c) ** 2) * R2D - lat, t]);
  }
  // Sau năm 2030, hai bên dự đoán khác nhau về độ chậm dần của Trái Đất nên cho phép lệch nhiều hơn
  check(b.info.name, d.every(([x, y, t]) => Math.abs(x) < (locked ? 6 : t < 11000 ? 0.1 : 1) && Math.abs(y) < (locked ? 3 : 0.05)), d.map(([x, y]) => `${x.toFixed(2)}/${y.toFixed(2)}`).join('  '));
}

console.log('\nNgày và đêm trên Trái Đất: độ cao Mặt Trời so với astronomy-engine');
{
  const places = [['Hà Nội', 21.03, 105.85], ['New York', 40.71, -74.01], ['Sydney', -33.87, 151.21], ['Reykjavik', 64.15, -21.94]];
  for (const year of [1800, 1900, 1969, 1999, 2000, 2026, 2100, 2199]) {
    let worst = 0;
    for (const [, lat, lon] of places) for (const month of [0, 3, 6, 9]) {
      const time = timeFromDate(Date.UTC(year, month, 21, 5 + month));
      S.update(time);
      const o = new Observer(lat, lon, 0), q = Equator('Sun', time, o, true, true), real = Horizon(time, o, q.ra, q.dec).altitude;
      worst = Math.max(worst, Math.abs(90 - angle(scale(S.get('earth').pos, -1), up(lat, lon)) - real));
    }
    check(`Năm ${year}`, worst < 0.02, `lệch tối đa ${worst.toFixed(4)}°`);
  }
}

console.log('\nChiều chuyển động');
{
  S.update(timeFromDate(Date.UTC(2026, 11, 28)));
  const orbit = (b) => cross(b.rel, b.vel)[1] > 0, spin = (b) => b.axisN[1] * b.spinRate > 0, all = PLANETS.map((p) => S.get(p));
  check('Tám hành tinh cùng bay ngược chiều kim đồng hồ', all.every(orbit), 'nhìn từ phía bắc');
  check('Chỉ Sao Kim và Sao Thiên Vương tự quay ngược', all.every((b) => spin(b) !== ['venus', 'uranus'].includes(b.id)), '');
  check('Sao chổi Halley bay ngược chiều', !orbit(S.get('halley')), '');
  const t = S.get('triton'), n = t.parent;
  check('Triton bay ngược chiều quay của Sao Hải Vương', dot(cross(t.rel, t.vel), n.axisN) * n.spinRate < 0, '');
}

console.log('\nCác sự kiện trong danh sách "Thời điểm đáng xem"');
{
  const at = (k) => EVENTS.find((e) => e.name.includes(k)).at, minutes = (a, b) => Math.abs(a - b) / 6e4;
  const shadow = (t, lat, lon) => {
    // Ánh sáng qua Mặt Trăng khoảng 1,3 giây trước khi tới mặt đất, trong lúc đó Trái Đất đã đi được 38 km
    S.update(timeFromDate(t - 1290)); const moon = [...S.get('moon').pos];
    S.update(timeFromDate(t));
    const p = add(S.get('earth').pos, ground(lat, lon)), toSun = scale(p, -1), toMoon = sub(moon, p);
    return (Math.asin(1737.4 / len(toMoon)) - Math.asin(695700 / len(toSun))) * R2D - angle(toSun, toMoon); // > 0: nằm trong vùng tối
  };
  for (const [k, inside, outside, from] of [['Phan Thiết', ['Phan Thiết', 10.93, 108.1], ['Hà Nội', 21.03, 105.85], '1995-10-10'], ['Ai Cập', ['Luxor', 25.69, 32.64], ['Cairo', 30.04, 31.24], '2027-07-20']]) {
    const t = at(k), a = shadow(t, inside[1], inside[2]), b = shadow(t, outside[1], outside[2]);
    check(`Bóng Mặt Trăng phủ ${inside[0]}, không phủ ${outside[0]}`, a > 0 && b < 0, `${new Date(t).toISOString().slice(0, 16)}, cực đại lệch ${minutes(SearchGlobalSolarEclipse(new Date(from)).peak.date, t).toFixed(0)} phút`);
  }
  let t = at('Trăng máu'); S.update(timeFromDate(t));
  const e = S.get('earth'), m = S.get('moon'), axis = norm(e.pos), off = len(sub(m.rel, scale(axis, dot(m.rel, axis)))), umbra = 6371 - (dot(m.rel, axis) * (695700 - 6371)) / len(e.pos);
  check('Mặt Trăng nằm trọn trong bóng Trái Đất', off + 1737.4 < umbra, `cách trục bóng ${off.toFixed(0)} km, bán kính bóng ${umbra.toFixed(0)} km, lệch cực đại ${minutes(SearchLunarEclipse(new Date('2028-12-20')).peak.date, t).toFixed(1)} phút`);
  S.update(timeFromDate(at('giao hội')));
  const seen = (id) => sub(S.get(id).pos, S.get('earth').pos), sep = angle(seen('jupiter'), seen('saturn'));
  check('Sao Mộc và Sao Thổ cách nhau 0,1°', sep < 0.115, `${sep.toFixed(3)}°`);
  t = at('xung đối'); S.update(timeFromDate(t));
  const lonOf = (id) => Math.atan2(-S.get(id).pos[2], S.get(id).pos[0]) * R2D, gap = Math.abs(wrap(lonOf('mars') - lonOf('earth')));
  check('Mặt Trời, Trái Đất, Sao Hỏa thẳng hàng', gap < 0.05, `lệch ${gap.toFixed(3)}°, ${minutes(SearchRelativeLongitude('Mars', 0, new Date('2027-01-01')).date, t).toFixed(0)} phút`);
  t = at('Tám hành tinh'); S.update(timeFromDate(t));
  const L = PLANETS.map(lonOf).sort((a, b) => a - b), arc = 360 - Math.max(...L.map((x, i) => (L[(i + 1) % 8] - x + 360) % 360));
  check('Tám hành tinh nằm trong góc 69°', Math.round(arc) === 69, `${arc.toFixed(1)}°`);
  for (const [k, id] of [['Hale–Bopp', 'halebopp'], ['Halley', 'halley']]) {
    t = at(k); let best = [9, 0];
    for (let d = -20; d <= 20; d += 0.25) { S.update(timeFromDate(t + d * 864e5)); const r = len(S.get(id).pos) / AU; if (r < best[0]) best = [r, d]; }
    check(`${k} gần Mặt Trời nhất`, Math.abs(best[1]) <= 1, `${best[0].toFixed(3)} AU, lệch ${best[1]} ngày`);
  }
}

console.log(bad ? `\n${bad} mục HỎNG` : '\nTất cả đều đạt');
process.exitCode = bad ? 1 : 0;

/** Hướng thẳng đứng tại một nơi trên Trái Đất (vĩ độ trắc địa), trong hệ trục của cảnh. */
function up(lat, lon) {
  const { axisX: X, axisN: N } = S.get('earth'), E = cross(N, X), a = lat * D2R, o = lon * D2R;
  return [0, 1, 2].map((i) => Math.cos(a) * (Math.cos(o) * X[i] + Math.sin(o) * E[i]) + Math.sin(a) * N[i]);
}

/** Vị trí của một nơi so với tâm Trái Đất, trên hình cầu dẹt WGS84 (km). */
function ground(lat, lon) {
  const { axisN: N } = S.get('earth'), n = up(lat, lon), s = Math.sin(lat * D2R), e2 = 0.00669438, R = 6378.137 / Math.sqrt(1 - e2 * s * s);
  return n.map((v, i) => R * (v - e2 * s * N[i]));
}
