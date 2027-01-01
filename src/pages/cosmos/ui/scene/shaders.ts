/** 우주 모드의 점·그림 셰이더입니다. 모든 층이 카메라를 원점에 두고, 더하기 합성으로 겹칩니다 */

/** 별: 보는 자리에서의 등급으로 밝기·크기를 정함. 아주 밝은 별만 옅은 빛무리를 가짐 */
export const STAR_VERTEX = /* glsl */ `
attribute float mag;
attribute vec3 tint;
uniform float uLimit, uPixel;
uniform vec3 uSkip;
varying vec3 vTint;
varying vec3 vShape;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  float range = max(length(view.xyz), 1e-9);
  float seen = mag + 5.0 * log(range / 10.0) / 2.302585;
  float flux = pow(10.0, -0.4 * (seen - uLimit));
  float shown = clamp(flux, 0.0, 1.0);
  float halo = clamp((flux - 400.0) / 4000.0, 0.0, 1.0);
  float size = clamp(2.2 + 2.1 * log(1.0 + flux / 8.0), 2.2, 20.0);
  float grow = 1.0 + 2.5 * halo;
  bool skip = distance((modelMatrix * vec4(position, 1.0)).xyz, uSkip) < 2e-3;
  vShape = vec3(clamp(0.5 + pow(flux / 80.0, 0.4), 0.0, 1.0) * shown, halo, grow);
  vTint = tint;
  gl_PointSize = shown < 0.02 || skip ? 0.0 : size * grow * uPixel;
  gl_Position = projectionMatrix * view;
}`
export const STAR_FRAGMENT = /* glsl */ `
varying vec3 vTint;
varying vec3 vShape;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * vShape.z * vShape.z * 10.0) * vShape.x;
  float halo = vShape.y * 0.16 * exp(-r2 * 4.0) * (1.0 - r2);
  gl_FragColor = vec4(vTint * (core + halo), 1.0);
}`

/** 은하 점: 밝은 은하일수록 크고, 멀어지면 천천히 흐려짐. data.x 밝기, data.y 색(0 푸름 ~ 1 붉음) */
export const GALAXY_VERTEX = /* glsl */ `
attribute vec2 data;
uniform float uPixel, uAlpha, uReach;
varying vec3 vTint;
varying float vAlpha;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  float range = max(length(view.xyz), 1.0);
  float light = pow(10.0, 0.4 * (data.x * 10.2 - 6.0));
  float f = sqrt(light) * uReach / range;
  vAlpha = uAlpha * clamp(0.34 + f * 0.5, 0.0, 1.0);
  gl_PointSize = clamp(1.9 + f * 1.3, 1.9, 22.0) * uPixel;
  vec3 warm = mix(vec3(1.0, 0.93, 0.8), vec3(1.0, 0.72, 0.46), smoothstep(0.55, 1.0, data.y));
  vTint = mix(vec3(0.5, 0.68, 1.0), warm, smoothstep(0.2, 0.6, data.y));
  gl_Position = projectionMatrix * view;
}`
/** 가까운 왜소은하: 다가가면 실제 크기만큼 커지고, 커질수록 빛이 퍼져 옅어지는 빛 뭉치. size는 반지름(파섹) */
export const DWARF_VERTEX = /* glsl */ `
attribute float size;
uniform float uPixel, uAlpha, uScale;
varying vec3 vTint;
varying float vAlpha;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  float px = 3.2 * size / max(length(view.xyz), 1.0) * uScale;
  vAlpha = uAlpha * mix(0.62, 0.3, smoothstep(4.0, 160.0, px));
  gl_PointSize = clamp(px, 2.4, 300.0) * uPixel;
  vTint = vec3(0.86, 0.9, 1.0);
  gl_Position = projectionMatrix * view;
}`
/** 가장자리가 부드러운 둥근 점 */
export const SOFT_FRAGMENT = /* glsl */ `
varying vec3 vTint;
varying float vAlpha;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  gl_FragColor = vec4(vTint * exp(-r2 * 3.0) * (1.0 - r2) * vAlpha, 1.0);
}`

/** 퀘이사: 가까운 것은 푸른 흰색, 멀수록 붉게 */
export const QUASAR_VERTEX = /* glsl */ `
attribute float z;
uniform float uPixel, uAlpha;
varying vec3 vTint;
varying float vAlpha;
void main() {
  vec3 near = mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.86, 0.68), smoothstep(0.6, 2.2, z));
  vTint = mix(near, vec3(1.0, 0.5, 0.32), smoothstep(2.6, 4.5, z));
  vAlpha = uAlpha * 2.1;
  gl_PointSize = 1.9 * uPixel;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

/** 표지 불빛(먼 천체, 지어낸 행성): 크기를 화면 픽셀로 받음 */
export const BEACON_VERTEX = /* glsl */ `
attribute float size;
attribute vec3 tint;
uniform float uPixel, uAlpha;
varying vec3 vTint;
varying float vAlpha;
void main() {
  vTint = tint;
  vAlpha = uAlpha;
  gl_PointSize = size * uPixel;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
export const BEACON_FRAGMENT = /* glsl */ `
varying vec3 vTint;
varying float vAlpha;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  gl_FragColor = vec4((vTint * exp(-r2 * 5.0) + exp(-r2 * 60.0)) * (1.0 - r2) * vAlpha, 1.0);
}`

/** 그림에서 뽑은 먼지 알갱이: 크게 보일수록 픽셀당 밝기를 줄여 안에 들어가도 하얗게 타지 않음 */
export const DUST_VERTEX = /* glsl */ `
attribute float size;
attribute vec3 tint;
uniform float uScale, uPixel, uGain;
varying vec3 vTint;
varying float vAlpha;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  float range = max(length(view.xyz), 1e-9);
  float px = size / range * uScale;
  vAlpha = uGain * smoothstep(size * 0.8, size * 5.0, range) * clamp(px / 2.0, 0.12, 1.0) / pow(max(1.0, px / 4.0), 1.7);
  vTint = tint;
  gl_PointSize = vAlpha < 0.003 ? 0.0 : clamp(px * 2.0, 1.3, 44.0) * uPixel;
  gl_Position = projectionMatrix * view;
}`

/** 사진 한 장: 가까이 들어가면 사라지고, 입체로 민 성운은 비스듬한 면을 얇게 해 빛이 뭉치지 않게 함 */
export const PICTURE_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vView;
varying vec3 vLocal;
void main() {
  vUv = uv;
  vLocal = position;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vView = view.xyz;
  gl_Position = projectionMatrix * view;
}`
export const PICTURE_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uAlpha, uNear, uGamma, uDeep, uEdge;
varying vec2 vUv;
varying vec3 vView;
varying vec3 vLocal;
void main() {
  if (vUv.x < 0.0 || vUv.x > 1.0 || vUv.y < 0.0 || vUv.y > 1.0) discard;
  vec3 color = pow(texture2D(uMap, vUv).rgb, vec3(uGamma));
  if (uDeep > 0.0) {
    vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
    color *= smoothstep(0.05, 0.75, abs(dot(n, normalize(vView)))) * 0.86;
  }
  if (uEdge > 0.0) color *= 1.0 - smoothstep(0.62, 1.0, length(vLocal) / uEdge);
  gl_FragColor = vec4(color * uAlpha * smoothstep(uNear * 0.2, uNear, length(vView)), 1.0);
}`

/** 온 하늘 그림: 안쪽에서 보는 구. 적경 0시가 가운데, 왼쪽으로 갈수록 커짐 */
export const SKY_VERTEX = /* glsl */ `
varying vec3 vWay;
void main() {
  vWay = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
export const SKY_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uAlpha;
varying vec3 vWay;
void main() {
  vec3 d = normalize(vWay);
  float ra = atan(d.y, d.x) / 6.2831853;
  vec2 at = vec2(fract(0.5 - ra), asin(clamp(d.z, -1.0, 1.0)) / 3.14159265 + 0.5);
  vec3 c = textureLod(uMap, at, 0.0).rgb;
  c = pow(max(c - 0.13, 0.0), vec3(1.5)) * vec3(1.14, 0.93, 0.84);
  gl_FragColor = vec4(c * uAlpha * 0.72, 1.0);
}`

/** 별 원반: 가장자리 어두워짐과 느리게 끓는 표면, 바깥 빛무리. uSun이 1이면 태양 표면 그림을 씀 */
export const DISC_VERTEX = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
export const DISC_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha, uTime, uSun;
uniform sampler2D uMap;
uniform mat3 uView;
varying vec2 vAt;
float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
void main() {
  float r = length(vAt) * 4.0, edge = max(fwidth(r), 1e-4), out1 = max(r - 1.0, 0.0);
  vec3 color = uColor * (exp(-out1 * 3.2) * 0.34 + exp(-out1 * 1.1) * 0.08) * (1.0 - smoothstep(2.4, 3.0, out1));
  float inside = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, r);
  if (inside > 0.0) {
    float mu = sqrt(max(0.0, 1.0 - r * r));
    vec3 n = uView * vec3(vAt * 4.0, mu);
    float grain = 0.8 + 0.22 * noise(n * 9.0 + uTime * 0.03) + 0.18 * noise(n * 38.0 - uTime * 0.05) * smoothstep(0.1, 0.02, edge);
    vec3 face = uColor * grain;
    if (uSun > 0.5) face = texture2D(uMap, vec2(atan(n.y, n.x) / 6.2831853 + 0.5, asin(clamp(n.z, -1.0, 1.0)) / 3.14159265 + 0.5)).rgb * 1.5;
    color = mix(color, face * (0.38 + 0.62 * pow(mu, 0.6)) + uColor * 0.12, inside);
  }
  gl_FragColor = vec4(color * uAlpha, 1.0);
}`

/** 행성: 낮과 밤, 대기 빛. 밤 쪽도 알아볼 만큼 밝힘 */
export const PLANET_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal1;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vNormal1 = normalize(mat3(modelMatrix) * normal);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = normalize(world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}`
export const PLANET_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform sampler2D uNight, uCloud;
uniform float uHasMap, uAlpha, uEarth;
uniform vec3 uColor, uSun, uAir;
varying vec2 vUv;
varying vec3 vNormal1;
varying vec3 vWorld;
void main() {
  vec3 n = normalize(vNormal1);
  float face = max(0.0, -dot(n, vWorld)), day = dot(n, uSun);
  vec3 base = uHasMap > 0.5 ? texture2D(uMap, vUv).rgb : uColor;
  float cloud = uEarth > 0.5 ? texture2D(uCloud, vUv).a : 0.0;
  base = mix(base, vec3(0.95), cloud * 0.9);
  float lit = smoothstep(-0.12, 0.85, day);
  vec3 color = base * ((uEarth > 0.5 ? 0.05 : 0.16) + 1.05 * lit);
  if (uEarth > 0.5) color += texture2D(uNight, vUv).rgb * vec3(1.0, 0.78, 0.45) * 1.5 * (1.0 - smoothstep(-0.16, 0.08, day)) * (1.0 - cloud * 0.7);
  color += uAir * pow(1.0 - face, 3.0) * smoothstep(-0.3, 0.5, day);
  gl_FragColor = vec4(color, uAlpha * smoothstep(0.0, max(0.02, fwidth(face) * 1.6), face));
  #include <colorspace_fragment>
}`

/** 토성 고리 */
export const RING_VERTEX = /* glsl */ `
varying vec3 vAt;
void main() {
  vAt = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
export const RING_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uAlpha;
uniform vec3 uCamera, uSun;
varying vec3 vAt;
void main() {
  // 행성에 가린 뒤쪽 고리는 그리지 않음
  vec3 ray = vAt - uCamera;
  float range = length(ray);
  ray /= range;
  float b = dot(uCamera, ray), h = b * b - dot(uCamera, uCamera) + 1.0;
  if (h > 0.0) { float t = -b - sqrt(h); if (t > 0.0 && t < range) discard; }
  float r = (length(vAt) - 1.28) / (2.41 - 1.28);
  vec4 c = texture2D(uMap, vec2(clamp(r, 0.0, 1.0), 0.5));
  // 행성 그림자
  float along = dot(vAt, uSun);
  float shade = along < 0.0 && length(vAt - uSun * along) < 1.0 ? 0.25 : 1.0;
  gl_FragColor = vec4(c.rgb * shade, c.a * uAlpha);
  #include <colorspace_fragment>
}`

/** 지어낸 행성: 바다·땅·구름·밤의 불빛을 잡음으로 만들고, 청록 고리를 두름 */
export const MADE_FRAGMENT = /* glsl */ `
uniform float uAlpha, uTime;
uniform vec3 uSun;
varying vec2 vUv;
varying vec3 vNormal1;
varying vec3 vWorld;
varying vec3 vLocal;
float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.113, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float layers(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * n3(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void main() {
  vec3 n = normalize(vNormal1), p = normalize(vLocal);
  float face = max(0.0, -dot(n, vWorld)), day = dot(n, uSun);
  float land = layers(p * 2.6 + 3.0) + 0.18 * (layers(p * 9.0) - 0.5);
  float high = smoothstep(0.545, 0.7, land), shore = smoothstep(0.525, 0.548, land);
  vec3 sea = mix(vec3(0.015, 0.1, 0.17), vec3(0.04, 0.36, 0.4), smoothstep(0.46, 0.54, land));
  vec3 ground = mix(vec3(0.2, 0.3, 0.1), vec3(0.2, 0.28, 0.36), smoothstep(0.42, 0.62, layers(p * 7.0 + 9.0)));
  ground = mix(mix(vec3(0.62, 0.54, 0.36), ground, smoothstep(0.545, 0.565, land)), vec3(0.3, 0.32, 0.4), high);
  vec3 color = mix(sea, ground, shore);
  color += (1.0 - shore) * vec3(1.0, 0.92, 0.8) * pow(max(0.0, dot(n, normalize(uSun - vWorld))), 60.0) * 0.7;
  float cloud = smoothstep(0.52, 0.72, layers(p * vec3(4.0, 7.0, 4.0) + vec3(uTime * 0.006, 0.0, layers(p * 5.0) * 1.7)));
  color = mix(color, vec3(0.93, 0.95, 0.98), max(cloud * 0.88, smoothstep(0.86, 0.95, abs(p.y) + 0.08 * layers(p * 8.0))));
  vec3 lit = color * (0.05 + 1.25 * smoothstep(-0.12, 0.75, day));
  lit += vec3(1.0, 0.72, 0.36) * shore * (1.0 - cloud) * smoothstep(0.62, 0.78, n3(p * 46.0)) * smoothstep(0.05, -0.2, day) * 0.5;
  lit += vec3(0.24, 0.62, 0.86) * pow(1.0 - face, 3.2) * smoothstep(-0.35, 0.4, day) * 1.1;
  lit += vec3(0.3, 0.55, 0.95) * pow(1.0 - face, 2.6) * smoothstep(0.25, -0.6, day) * 0.75;
  gl_FragColor = vec4(lit, uAlpha * smoothstep(0.0, max(0.02, fwidth(face) * 1.6), face));
}`
export const MADE_VERTEX = PLANET_VERTEX.replace(
  'varying vec3 vWorld;',
  'varying vec3 vWorld;\nvarying vec3 vLocal;',
).replace('vUv = uv;', 'vUv = uv;\n  vLocal = position;')
export const HALO_FRAGMENT = /* glsl */ `
uniform vec3 uCamera;
uniform float uAlpha, uTime;
varying vec3 vAt;
void main() {
  vec3 ray = vAt - uCamera;
  float range = length(ray);
  ray /= range;
  float b = dot(uCamera, ray), h = b * b - dot(uCamera, uCamera) + 1.0;
  if (h > 0.0) { float t = -b - sqrt(h); if (t > 0.0 && t < range) discard; }
  float r = length(vAt), k = fract(r * 2.4 - uTime * 0.16);
  float line = exp(-pow((k - 0.5) / 0.06, 2.0)), fade = smoothstep(1.35, 1.6, r) * smoothstep(3.3, 1.9, r);
  gl_FragColor = vec4(vec3(0.45, 0.95, 0.92) * (0.12 + line), uAlpha * fade * (0.05 + 0.5 * line));
}`

/** 지구를 두르는 얇은 푸른 공기: 카메라를 보는 판 위에 원반 가장자리부터 옅어지는 빛 */
export const RIM_FRAGMENT = /* glsl */ `
uniform float uAlpha;
uniform vec3 uSun2;
varying vec2 vAt;
void main() {
  float r = length(vAt) * 1.25;
  float glow = r < 1.0 ? smoothstep(0.9, 1.0, r) * 0.5 : exp(-(r - 1.0) * 26.0);
  vec2 side = vAt / max(length(vAt), 1e-4);
  float lit = smoothstep(-0.55, 0.45, dot(side, uSun2.xy) + uSun2.z * 0.6);
  gl_FragColor = vec4(vec3(0.16, 0.42, 1.0) * glow * (0.12 + lit) * uAlpha, 1.0);
}`
