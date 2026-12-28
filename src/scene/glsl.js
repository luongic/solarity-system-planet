export const NOISE = /* glsl */ `
float hash31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

// Nhiễu nhẹ ±0,5 mức màu để dải chuyển tối không bị phân bậc
export const DITHER = /* glsl */ `
vec3 dither(vec3 c) { return c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; }
`;

// Phần đĩa Mặt Trời bị một quả cầu khác che, nhìn từ điểm P: cho ra đúng vùng tối, vùng nửa tối và nhật thực hình khuyên.
export const ECLIPSE = /* glsl */ `
float discOverlap(float b, float s) {
  if (s >= 1. + b) return 0.;
  if (s <= abs(1. - b)) return b >= 1. ? 1. : b * b;
  float x = (s * s + 1. - b * b) / (2. * s), y = (s * s + b * b - 1.) / (2. * s * b);
  float k = .5 * sqrt(max((1. + b - s) * (s + 1. - b) * (s - 1. + b) * (s + 1. + b), 0.));
  return (acos(clamp(x, -1., 1.)) + b * b * acos(clamp(y, -1., 1.)) - k) / PI;
}
float covered(vec3 P, vec3 sunDir, float sunAng, vec4 occ) {
  vec3 o = occ.xyz - P; float d = length(o); o /= d;
  if (dot(o, sunDir) <= 0.) return 0.;
  return discOverlap((occ.w / d) / sunAng, length(cross(o, sunDir)) / sunAng);
}
`;
