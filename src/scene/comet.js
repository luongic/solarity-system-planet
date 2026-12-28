import { AdditiveBlending, BackSide, BoxGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { AU, clamp, cross, dot, len, norm } from '../sim/math.js';

const GM = 132712440041.94 * 86400 ** 2;
const WIND = 400 * 86400; // tốc độ gió Mặt Trời, km/ngày
const BETA = 1; // áp suất ánh sáng mạnh nhất lên hạt bụi, so với lực hấp dẫn của Mặt Trời
const BOX = new BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5);

/**
 * Đầu và đuôi sao chổi, vẽ như một khối khí phát sáng: cộng dồn độ sáng dọc theo từng tia nhìn nên mịn ở mọi khoảng cách.
 * Hệ trục riêng, chia cho chiều dài đuôi: x ra xa Mặt Trời, y ngược chiều chuyển động, z vuông góc với mặt phẳng quỹ đạo.
 *  · Đuôi bụi: hạt bị áp suất ánh sáng đẩy ra nên tụt lại phía sau và cong theo quỹ đạo.
 *  · Đuôi ion: bị gió Mặt Trời thổi gần như thẳng.
 *  · Đầu sao chổi: khí loãng dần theo bình phương khoảng cách tới nhân.
 */
export class CometTail {
  constructor({ activity, dust = 1 }) {
    this.activity = activity; this.dust = dust;
    this.mesh = new Mesh(BOX, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: BackSide,
      uniforms: { uLo: { value: new Vector3() }, uHi: { value: new Vector3() }, uEye: { value: new Vector3() }, uS: { value: 1 }, uQ: { value: 1 }, uDrift: { value: 0 }, uDust: { value: 0 }, uGas: { value: 0 }, uHead: { value: 0 }, uReach: { value: 1 } },
      vertexShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec3 uLo, uHi, uEye; varying vec3 vRay;
void main() {
  vec3 p = mix(uLo, uHi, position);
  vRay = p - uEye;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  #include <logdepthbuf_vertex>
}`,
      fragmentShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uLo, uHi, uEye; uniform float uS, uQ, uDrift, uDust, uGas, uHead, uReach; varying vec3 vRay;
const int STEPS = 32;

// Mật độ bụi tại p. f: góc nhân đã đi được trên quỹ đạo kể từ lúc hạt bụi rời nhân; b: áp suất ánh sáng cần có để hạt tới được p.
// Hạt càng nhỏ càng nhiều (số hạt tỉ lệ với a^-3,5) và càng bị đẩy mạnh, nên bụi xòe thành hình quạt.
float dust(vec3 p) {
  if (p.x <= 0.) return 0.;
  float q = p.y / p.x, age = 1. - q / uQ;
  if (age <= 0. || q < -.3) return 0.;
  q = .5 * (q + sqrt(q * q + .008));
  float f = 1.5 * q / (1. + .26 * q * q), f2 = f * f;
  float b = p.x / (uS * f2 * (.5 - f2 * (.125 - f2 / 144.)));
  float w = .06 * length(p), z = p.z / w;
  return exp(-b / ${BETA.toFixed(2)} - .5 * z * z) * age * min(age * 1.6, 1.) / (b * sqrt(b) * f2 * f2 * w * 2.507);
}

void main() {
  #include <logdepthbuf_fragment>
  vec3 d = normalize(vRay), a = (uLo - uEye) / d, b = (uHi - uEye) / d, lo = min(a, b), hi = max(a, b);
  float t0 = max(max(lo.x, lo.y), max(lo.z, 0.)), t1 = min(min(hi.x, hi.y), hi.z);
  if (t1 <= t0) discard;
  float tc = -dot(uEye, d); vec3 c = uEye + d * tc; // điểm trên tia nhìn gần nhân nhất
  float D = max(length(c), 1e-8), A = atan((t0 - tc) / D), B = atan((t1 - tc) / D);

  // Bụi: lấy mẫu dày ở gần nhân, thưa dần ra xa
  float sum = 0., j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  for (int i = 0; i < STEPS; i++) {
    float k = tan(mix(A, B, (float(i) + j) / float(STEPS))) * D;
    sum += dust(c + d * k) * (D * D + k * k) * exp(-k * k / (uReach * uReach));
  }
  sum *= (B - A) / (float(STEPS) * D);

  // Khí ion: một hình nón hẹp, tính thẳng từ khoảng cách giữa tia nhìn và trục đuôi
  vec3 ax = normalize(vec3(1., uDrift, 0.));
  float ad = dot(ax, d), den = 1. - ad * ad, eo = dot(ax, uEye), t = max((ad * eo + tc) / max(den, 1e-4), 0.), u = eo + t * ad, U = max(u, 0.);
  float w = .038 * U + 1e-6;
  vec3 o = uEye + d * t - ax * u; vec2 v = vec2(o.x * uDrift - o.y, o.z) / w;
  float rays = .74 + .16 * sin(7.3 * v.x + 2.2 * sin(2.9 * v.y + 5. * U)) + .10 * sin(12.1 * v.y + 1.9 * sin(4.3 * v.x - 8. * U) + 1.7) * sin(3.1 * v.x + 11. * U);
  float ion = exp(-.5 * dot(v, v)) * U / (U + w) * pow(max(1. - U, 0.), 1.7) * rays / (w * sqrt(den + .004));

  float head = (B - A) / D * exp(-D / .012);
  vec3 col = vec3(1., .88, .70) * .95 * (1. - exp(-uDust * sum)) + vec3(.34, .56, 1.) * .8 * (1. - exp(-uGas * ion));
  float g = 1. - exp(-uHead * head);
  gl_FragColor = vec4(col + mix(vec3(.50, .82, .74), vec3(1., .97, .90), g) * g, 1.);
}`,
    }));
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }

  /** view: nửa chiều cao khung hình tại chỗ sao chổi (km). Trả về độ hoạt động, 0 là chưa có đuôi. */
  update(body, rel, camRel, view) {
    const r = len(body.pos), au = r / AU, act = this.activity * clamp((3.4 / au - 1) / 2.4, 0, 1) ** 1.4;
    this.mesh.visible = act > 0.01;
    if (!this.mesh.visible) return 0;
    const out = norm(body.pos), h = cross(body.pos, body.vel), side = norm(h), lag = cross(out, side);
    const L = 0.34 * AU * Math.min(1.5, Math.sqrt(act)) * Math.min(1, 0.5 + au * 0.5);
    const turn = len(h) / (r * r), f = Math.min(1.3, turn * (16 + 26 * Math.min(1, au))); // góc nhân đi được trong tuổi thọ của đuôi bụi
    const S = GM / (r * r * turn * turn * L), across = Math.sin(f) - f * Math.cos(f), along = f * Math.sin(f) + Math.cos(f) - 1;
    const u = this.mesh.material.uniforms, drift = (turn * r) / WIND;
    u.uS.value = S; u.uQ.value = across / along; u.uDrift.value = drift;
    u.uLo.value.set(-0.04, -0.12, -0.2);
    u.uHi.value.set(clamp(2.4 * S * along, 1.04, 1.4), clamp(2.4 * S * across, drift + 0.16, 1.3), 0.2);
    u.uEye.value.set(dot(camRel, out) / L, dot(camRel, lag) / L, dot(camRel, side) / L);
    // Càng lại gần thì "ống kính" càng khép bớt, để vùng quanh nhân không cháy trắng
    const lens = Math.min(1, view / L / 0.32), near = clamp(view / (body.radius * 60), 0.12, 1);
    u.uDust.value = 0.2 * this.dust * Math.sqrt(act) * lens ** 1.5 * (0.2 + 0.8 * Math.sqrt(lens)); u.uGas.value = 0.0065 * Math.sqrt(act) * lens; u.uHead.value = 0.0011 * Math.sqrt(act) * lens * near;
    u.uReach.value = (10 * view) / L;
    this.mesh.matrix.set(out[0] * L, lag[0] * L, side[0] * L, rel[0], out[1] * L, lag[1] * L, side[1] * L, rel[1], out[2] * L, lag[2] * L, side[2] * L, rel[2], 0, 0, 0, 1);
    return act;
  }
}
