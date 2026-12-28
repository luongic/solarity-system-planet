import { Color, Matrix3, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { SCATTER, airUniforms } from './atmosphere.js';
import { DITHER, ECLIPSE, NOISE } from './glsl.js';

export const MAX_OCC = 4;

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec3 uShape;
uniform mat3 uAxes;
varying vec2 vUv; varying vec3 vP, vN, vO;
void main() {
  vUv = uv; vO = position;
  vP = uAxes * (position * uShape);
  vN = uAxes * normalize(normal / uShape);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  #include <logdepthbuf_vertex>
}`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${DITHER}
${ECLIPSE}
uniform sampler2D map, normalMap, nightMap, cloudMap, ringMap;
uniform float uMapMix, uNormalMix, uExtraMix, uAmbient, uAirless, uGas, uSunR, uRingMix, uShadows;
uniform vec3 uColor, uColor2, uSun, uCam, uNorth;
uniform vec4 uOcc[${MAX_OCC}];
uniform vec3 uOccTint[${MAX_OCC}];
uniform int uNOcc;
uniform vec2 uRing;
varying vec2 vUv; varying vec3 vP, vN, vO;
#ifdef ROCK
${NOISE}
#endif
#ifdef AIR
${SCATTER}
#endif

void main() {
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vN), Ng = N;
  vec3 L = uSun - vP; float dS = length(L); L /= dS;
  vec3 V = normalize(uCam - vP);

  vec3 albedo = uColor;
  #ifdef USE_TEX
    albedo = mix(uColor, texture2D(map, vUv).rgb, uMapMix);
  #endif
  #ifdef HAZE
    float band = sin(vO.y * 5.) * .06 + vO.y * .12;
    albedo = mix(uColor2, uColor, clamp(.6 + band, 0., 1.));
  #endif
  #ifdef ROCK
    float n1 = fbm(vO * 5.), n2 = fbm(vO * 23. + 4.);
    albedo *= .62 + .5 * n1 + .32 * n2;
    vec3 e = vec3(.012, 0., 0.);
    vec3 g = vec3(fbm(vO * 23. + 4. + e.xyy * 23.), fbm(vO * 23. + 4. + e.yxy * 23.), fbm(vO * 23. + 4. + e.yyx * 23.)) - n2;
    N = normalize(N - .9 * (g - dot(g, N) * N));
  #endif

  float water = 0.;
  #ifdef USE_NORMAL
    vec3 t = texture2D(normalMap, vUv).xyz;
    #ifdef EARTH
      water = smoothstep(.35, .75, t.z) * uNormalMix;
      t = vec3(t.xy * 2. - 1., 1.);
      t.xy *= 1. - water;
    #else
      t = t * 2. - 1.;
    #endif
    vec3 east = normalize(cross(uNorth, Ng)), north = cross(Ng, east);
    N = normalize(mix(Ng, normalize(east * t.x + north * t.y + Ng * t.z), uNormalMix));
  #endif

  float geo = dot(Ng, L), mu0 = dot(N, L), mu = max(dot(Ng, V), 0.);
  float soft = uGas * .10;
  float d = max((mu0 + soft) / (1. + soft), 0.);
  // Vật thể không khí quyển sáng đều tới tận rìa (Lommel–Seeliger); có khí quyển thì tối dần về rìa (Lambert)
  float ls = min(2. * d / (d + mu + 1e-3), 1.25);
  float light = mix(d, ls, uAirless) * smoothstep(-.02 - soft, .03, geo);

  vec3 sunlight = vec3(1.);
  if (uShadows > 0.) {
    float sunAng = uSunR / dS;
    for (int i = 0; i < ${MAX_OCC}; i++) {
      if (i >= uNOcc) break;
      sunlight *= mix(vec3(1.), uOccTint[i], covered(vP, L, sunAng, uOcc[i]));
    }
  }
  #ifdef RINGS
    float h = dot(vP, uNorth), l = dot(L, uNorth);
    if (h * l < 0.) {
      float r = length(vP - L * (h / l)), u = (r - uRing.x) / (uRing.y - uRing.x);
      if (u > 0. && u < 1.) sunlight *= mix(1., pow(max(1. - texture2D(ringMap, vec2(u, .5)).a, .002), min(1. / max(abs(l), .05), 6.)), uRingMix);
    }
  #endif

  vec3 col;
  #ifdef EARTH
    // Mây, đại dương phản chiếu, đèn thành phố ở phía đêm
    float cloud = texture2D(cloudMap, vUv).r * uExtraMix;
    vec3 el = normalize(cross(uNorth, Ng)), nl = cross(Ng, el);
    float shade = texture2D(cloudMap, vUv + vec2(dot(L, el), dot(L, nl)) * .0016).r * uExtraMix;
    vec3 warm = exp(-vec3(.03, .10, .26) / max(geo + .12, .06));
    warm /= max(warm.r, 1e-3) / mix(1., .92, smoothstep(.3, 0., geo));
    // Vệt nắng trên biển: độ dốc sóng theo mô hình Cox–Munk với gió nhẹ
    vec3 H = normalize(L + V);
    float nh2 = max(dot(Ng, H), .05); nh2 *= nh2;
    float fresnel = .02 + .98 * pow(1. - max(dot(V, H), 0.), 5.);
    float glint = fresnel * exp(-(1. - nh2) / (nh2 * .034)) / (.034 * 4. * max(mu, .12) * nh2 * nh2);
    vec3 ground = albedo * light * (1. - .45 * shade * (1. - cloud)) + vec3(1., .95, .86) * min(glint, .7) * water * smoothstep(0., .12, geo) * (1. - cloud);
    float cl = max((geo + .05) / 1.05, 0.);
    // Đỉnh mây nằm trên phần lớn khí quyển nên ít bị ngả vàng hơn mặt đất
    vec3 day = mix(ground * warm, vec3(.90) * pow(cl, .95) * mix(warm, vec3(1.), .72), smoothstep(.06, .95, cloud)) * sunlight * 1.14;
    float dark = smoothstep(.04, -.14, geo);
    vec3 lights = texture2D(nightMap, vUv).rgb * uExtraMix * dark * (1. - .82 * cloud);
    col = day + lights * vec3(1.5, 1.22, .86) * 1.5 + albedo * uAmbient;
  #else
    col = albedo * (light * sunlight * 1.12 + uAmbient);
  #endif

  #ifdef AIR
    // Khí quyển phủ lên bề mặt, cộng trong không gian màu tuyến tính nên không bị cháy sáng
    vec3 g0 = normalize(vO), q = g0 - uCamL; float D = length(q); q /= D; // chuẩn hoá: mặt tam giác lõm hơn mặt cầu thật
    float b = dot(g0, q), s = min(b + sqrt(max(b * b + uTop * uTop - 1., 0.)), D);
    vec3 S, T;
    scatter(g0 - q * s, q, s, true, S, T);
    col = col * T + (1. - exp(-S)) * dot(sunlight, vec3(.3333));
  #endif

  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb = dither(gl_FragColor.rgb);
}`;

export function surfaceMaterial(info) {
  const defines = {};
  if (info.map) defines.USE_TEX = '';
  if (info.normal || info.earth) defines.USE_NORMAL = '';
  if (info.earth) defines.EARTH = '';
  if (info.haze) defines.HAZE = '';
  if (info.rock) defines.ROCK = '';
  if (info.rings) defines.RINGS = '';
  if (info.atmo) defines.AIR = '';
  return new ShaderMaterial({
    defines, vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      map: { value: null }, normalMap: { value: null }, nightMap: { value: null }, cloudMap: { value: null }, ringMap: { value: null },
      uMapMix: { value: 0 }, uNormalMix: { value: 0 }, uExtraMix: { value: 0 }, uRingMix: { value: 0 },
      uAmbient: { value: 0.012 }, uAirless: { value: info.airless ?? 0 }, uGas: { value: info.gas ?? (info.atmo ? 0.4 : 0) },
      uColor: { value: new Color(info.haze?.[0] ?? info.rock ?? info.color) }, uColor2: { value: new Color(info.haze?.[1] ?? info.color) },
      uSun: { value: new Vector3() }, uCam: { value: new Vector3() }, uNorth: { value: new Vector3(0, 1, 0) },
      uShape: { value: new Vector3(1, 1, 1) }, uAxes: { value: new Matrix3() },
      uSunR: { value: 695700 }, uShadows: { value: 1 }, uNOcc: { value: 0 },
      uOcc: { value: Array.from({ length: MAX_OCC }, () => new Vector4()) },
      uOccTint: { value: Array.from({ length: MAX_OCC }, () => new Vector3()) },
      uRing: { value: new Vector2(1, 2) },
      ...(info.atmo && airUniforms(info.atmo)),
    },
  });
}
