/**
 * GLSL 셰이더 모음입니다. 셰이더는 GPU에서 도는 작은 프로그램으로, 문자열로 적어 three.js(ShaderMaterial)에 넘깁니다.
 *
 * 알아 둘 기초
 * - 정점 셰이더(…Vertex): 꼭짓점마다 한 번 돌며 "화면의 어디에 찍힐지"(gl_Position)를 정합니다.
 * - 프래그먼트 셰이더(…Fragment): 화면의 픽셀마다 한 번 돌며 "무슨 색일지"(gl_FragColor)를 정합니다.
 * - uniform: JS가 넘겨 주는 값(시간, 색, 텍스처). 그리는 동안 모든 픽셀에 같습니다.
 * - attribute: 꼭짓점마다 다른 값(위치, 색, 크기).
 * - varying: 정점 셰이더가 프래그먼트 셰이더로 넘기는 값. 꼭짓점 사이는 GPU가 보간해 줍니다.
 * - sampler2D: 텍스처. texture2D(텍스처, uv)로 그 자리의 색을 읽습니다.
 *
 * 주의: 템플릿 문자열 안의 글자는 "화면 글자"로 세어져 글꼴 파일에 들어가고(pnpm fonts), 빌드 결과에도 그대로 실립니다.
 * 그래서 설명은 문자열 밖의 이 주석에 쓰고, 문자열 안에는 새 한글 주석을 넣지 않습니다.
 * 문자열 앞의 glsl 꼬리표 주석은 편집기가 그 문자열을 GLSL로 색칠하게 하는 표시입니다.
 */
/**
 * 3D 심플렉스 잡음 (Ashima Arts, MIT). 좌표를 넣으면 −1~1의 부드럽게 변하는 무작위 값을 돌려주는 함수입니다.
 * 구름·쌀알 무늬·일렁임처럼 "자연스럽게 불규칙한" 무늬를 만들 때 다른 셰이더들이 앞에 이어 붙여 씁니다
 */
export const NOISE = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
float fbm(vec3 p) {
  float f = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    f += a * snoise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return f;
}
`

/**
 * 행성·위성 표면 (텍스처 또는 잡음으로 그린 표면, 밤 불빛, 크레이터, 오로라, 기후 변화).
 * 정점 셰이더는 프래그먼트 셰이더가 쓸 uv·법선·위치를 넘겨 줍니다
 */
// vEastW·vNorthW: 텍스처 u(동쪽)·v(북쪽)가 늘어나는 방향을 세계 좌표로. 프래그먼트 셰이더에는 modelMatrix가 없어서
// 높이 지도로 법선을 기울이거나 구름 그림자를 옮길 때 쓸 방향을 여기서 넘깁니다(극에서는 외적이 0이라 x축으로 대신)
// aModelUv·vModelUv: 사용자가 넣은 천체 3D 모델(solar/bodyModel.ts)의 원래 UV. 모델 텍스처(uModelMap)만 이 UV로 읽고,
// 효과 지도(높이·밤 불빛·구름 등)는 경위도 UV(uv)로 읽습니다. 모델이 아닌 메시에는 이 속성이 없어 0으로 들어옴
export const planetVertex = /* glsl */ `
attribute vec2 aModelUv;
varying vec2 vModelUv;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vLocal;
varying vec2 vUv;
varying vec3 vEastW;
varying vec3 vNorthW;
void main() {
  vUv = uv;
  vModelUv = aModelUv;
  vLocal = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec3 e = cross(vec3(0.0, 1.0, 0.0), vLocal);
  e = length(e) < 1e-4 ? vec3(1.0, 0.0, 0.0) : normalize(e);
  vEastW = normalize(mat3(modelMatrix) * e);
  vNorthW = normalize(mat3(modelMatrix) * cross(vLocal, e));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

// 한 천체에 그릴 수 있는 흔적(크레이터·대기 흔적·기지 불빛)의 최대 수. GLSL 배열은 길이가 고정이라 상수로 둡니다
export const MAX_MARKS = 8

// 행성 표면의 색을 정하는 프래그먼트 셰이더 하나가 다음을 이 순서로 처리합니다:
// 텍스처(없으면 3D 잡음 표면) → 태양 쪽 조명 → 바다가 마르면 파란 곳이 소금 사막으로(uDry) →
// 높은 위도부터 하얗게 얼어붙음(uIce) → 테라포밍: 어두운 저지대에 물, 나머지에 초록(uTerraform) →
// 흔적 배열(uMarks): 크레이터는 어두운 바닥과 밝은 테두리, 가스 행성은 대기 흔적, 기지 불빛은 밤에만 →
// 지구 밤 불빛 → 뜨거운 표면의 용암 빛(uHeat) → 위도 약 67° 띠의 오로라(uAurora).
// 천체마다 셰이더를 따로 두지 않고 uniform 값으로 켜고 끕니다.
// (설명을 GLSL 문자열 밖에 두는 까닭: 문자열 안 한글은 묶음 크기와 화면 글꼴 글자 수에 들어갑니다)
//
// 1.18.0에서 더한 것 (모두 uniform이 0이면 꺼져 예전 모습 그대로):
// - 표면 굴곡(uBump): 높이 지도(uHeight, 없으면 표면 사진의 밝기)의 이웃 텍셀 차이로 법선을 동쪽·북쪽으로 기울여
//   낮밤 경계에서 산·충돌구가 입체로 보이게 합니다. 낮밤 경계(day)는 기울이기 전 법선으로 정해 경계가 지저분해지지 않게 함
// - 바다 반사(uOcean): 파란 바다에만 블린-퐁 반사광. 바다가 마르거나 얼면 꺼짐
// - 구름 그림자(uHasClouds): 지표에서 태양 쪽으로 조금 옮긴 자리의 구름 양만큼 어둡게 (구름층 높이를 반지름의 약 1.2%로 봄)
// - 고리 그림자(uRing = 안쪽·바깥 반지름·켜짐): 지표에서 태양으로 가는 빛이 고리 면(지역 y = 0)을 지나면 그 자리 고리 알파만큼 어둡게.
//   uSunLocal은 천체 지역 좌표의 태양 방향이라 JS가 매 프레임 넘김
// - 가장자리 대기빛(uHaze = 색·세기): 시선이 스치는 가장자리의 낮 쪽에 대기 색 빛을 엷게 더함
//
// 1.19.0에서 더한 것:
// - 일식·월식(uOccluders = 가리는 천체의 세계 좌표 중심·반그림자 반지름, uOccluderShape = 본그림자 반지름·가운데 가림 비율·붉은빛):
//   가리는 천체를 지나 태양 반대쪽으로 뻗는 그림자 기둥과 이 점 사이의 거리로 가려진 비율을 정합니다(본그림자 안 = 다 가림,
//   반그림자 끝까지 서서히 밝아짐). 크기는 JS가 실제 반지름·거리 비율로 넘겨(surface.ts의 eclipseShadow) 부풀린 장면에서도 작게 맺힙니다.
//   가리는 천체에 대기가 있으면(지구) 대기를 지나 굽은 붉은빛이 그늘에 남아 개기월식 때 달이 붉게 보입니다
// - 대기 흐름(uFlow, 가스 행성): 위도마다 다른 속도로 띠를 가로로 흘립니다. 계속 밀면 지도가 끝없이 일그러지므로
//   40초 주기로 위상 둘(반 주기 어긋남)을 번갈아 섞는 흐름 지도 기법을 씁니다. uSwirl(중심 uv·반지름·세기)은 대적점의 소용돌이.
//   uFlowTime은 '동작 줄이기'면 0으로 멈춤
// - 모델 텍스처(uModelMap, 1.21.0): 사용자가 넣은 천체 모델의 텍스처는 모델 UV(vModelUv)로 읽고 흐름은 쓰지 않음
// - 실제 해안선(uOcean과 높이 지도): 높이가 0(해수면 아래를 0으로 누른 ETOPO5)인 곳을 바다로 봅니다. 색으로 추정하던 것보다 정확
// - 밤 불빛: 대비를 키워 도시가 또렷하고, 그 자리 구름이 불빛을 가립니다. 주변 불빛을 넓게 한 번 더 읽어 은은히 번지게 함
// - 지구 다듬기(uOcean > 0일 때만):
//   낮밤 경계 노을빛: 해가 낮게 뜬 띠(ndl ≈ 0~0.25)는 빛이 대기를 길게 지나 붉어지므로 받는 빛을 주황으로 기울임.
//   바다: 비스듬히 볼수록(프레넬) 하늘빛을 더 반사하고, 반짝임의 법선을 잔물결 잡음으로 흔들어 한 점이 아닌 넓은 반짝임으로
export const planetFragment = /* glsl */ `
${NOISE}
uniform sampler2D uMap;
uniform float uHasMap;
uniform float uModelMap;
uniform sampler2D uHeight;
uniform float uHasHeight;
uniform float uBump;
uniform vec2 uTexel;
uniform float uOcean;
uniform sampler2D uClouds;
uniform float uHasClouds;
uniform float uCloudOffset;
uniform vec3 uRing;
uniform sampler2D uRingMap;
uniform vec3 uSunLocal;
uniform vec4 uHaze;
uniform vec4 uOccluders[4];
uniform vec4 uOccluderShape[4];
uniform float uFlow;
uniform float uFlowTime;
uniform vec4 uSwirl;
uniform sampler2D uNight;
uniform float uHasNight;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uNoiseScale;
uniform float uRidged;
uniform vec4 uSpot;
uniform vec3 uSpotColor;
uniform vec3 uSunPos;
uniform vec3 uSunColor;
uniform float uLight;
uniform float uAurora;
uniform float uHeat;
uniform float uIce;
uniform float uDry;
uniform float uTerraform;
uniform float uCityLights;
uniform float uTime;
uniform vec4 uMarks[${MAX_MARKS}];
uniform vec4 uMarkInfo[${MAX_MARKS}];
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vLocal;
varying vec2 vUv;
varying vec3 vEastW;
varying vec3 vNorthW;
varying vec2 vModelUv;

float heightAt(vec2 uv) {
  if (uHasHeight > 0.5) return texture2D(uHeight, uv).r;
  return dot(texture2D(uMap, uv).rgb, vec3(0.299, 0.587, 0.114));
}

vec2 flowUv(vec2 uv, float phase) {
  float lat = (uv.y - 0.5) * 3.1416;
  float speed = sin(lat * 14.0) * 0.6 + sin(lat * 5.0) * 0.4;
  vec2 p = uv + vec2(speed * uFlow * phase, 0.0);
  if (uSwirl.w > 0.0) {
    vec2 q = (p - uSwirl.xy) * vec2(2.0, 1.0);
    float r = length(q) / uSwirl.z;
    if (r < 1.0) {
      float a = uSwirl.w * phase * (1.0 - r) * (1.0 - r);
      q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
      p = uSwirl.xy + q * vec2(0.5, 1.0);
    }
  }
  return p;
}

vec3 flowed() {
  float p0 = fract(uFlowTime / 40.0);
  float p1 = fract(uFlowTime / 40.0 + 0.5);
  vec3 a = texture2D(uMap, flowUv(vUv, p0)).rgb;
  vec3 b = texture2D(uMap, flowUv(vUv, p1)).rgb;
  return mix(a, b, abs(p0 * 2.0 - 1.0));
}

vec3 surface() {
  if (uHasMap > 0.5 && uModelMap > 0.5) return texture2D(uMap, vModelUv).rgb;
  if (uHasMap > 0.5) return uFlow > 0.0 ? flowed() : texture2D(uMap, vUv).rgb;
  float n = fbm(vLocal * uNoiseScale);
  if (uRidged > 0.5) n = 1.0 - abs(n) * 2.2;
  vec3 c = mix(uColorA, uColorB, smoothstep(-0.45, 0.55, n));
  if (uSpot.w > 0.0) {
    float d = acos(clamp(dot(vLocal, normalize(uSpot.xyz)), -1.0, 1.0));
    c = mix(c, uSpotColor, (1.0 - smoothstep(uSpot.w * 0.55, uSpot.w, d)));
  }
  return c;
}

void main() {
  vec3 N = normalize(vNormalW);
  vec3 L = normalize(uSunPos - vWorldPos);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndl = dot(N, L);
  float day = smoothstep(-0.08, 0.22, ndl);
  vec3 albedo = surface();
  vec3 E = normalize(vEastW);
  vec3 No = normalize(vNorthW);

  vec3 Nb = N;
  if (uBump > 0.0 && (uHasMap > 0.5 || uHasHeight > 0.5)) {
    float hx = heightAt(vUv + vec2(uTexel.x, 0.0)) - heightAt(vUv - vec2(uTexel.x, 0.0));
    float hy = heightAt(vUv + vec2(0.0, uTexel.y)) - heightAt(vUv - vec2(0.0, uTexel.y));
    Nb = normalize(N - uBump * (hx * E + hy * No));
  }

  float ocean = smoothstep(0.02, 0.12, albedo.b - max(albedo.r, albedo.g));
  if (uOcean > 0.0 && uHasHeight > 0.5) ocean = 1.0 - smoothstep(0.0, 0.004, texture2D(uHeight, vUv).r);
  albedo = mix(albedo, vec3(0.62, 0.55, 0.46) * (0.7 + 0.3 * albedo.b), ocean * uDry);
  float lat = abs(vLocal.y);
  albedo = mix(albedo, vec3(0.92, 0.95, 1.0), clamp(uIce * (0.6 + lat), 0.0, 1.0));
  float low = 1.0 - smoothstep(0.18, 0.42, dot(albedo, vec3(0.33)));
  vec3 terra = mix(albedo * vec3(0.55, 0.85, 0.5), vec3(0.08, 0.22, 0.45), low);
  albedo = mix(albedo, terra, uTerraform);

  vec3 emission = vec3(0.0);
  for (int i = 0; i < ${MAX_MARKS}; i++) {
    vec4 mark = uMarks[i];
    vec4 info = uMarkInfo[i];
    if (mark.w <= 0.0) continue;
    float d = acos(clamp(dot(vLocal, normalize(mark.xyz)), -1.0, 1.0));
    float r = mark.w;
    if (info.x < 1.5) {
      float floorMask = (1.0 - smoothstep(r * 0.6, r, d));
      float rim = (1.0 - smoothstep(r, r * 1.35, d)) * (1.0 - floorMask);
      albedo = mix(albedo, albedo * 0.45, floorMask * info.y);
      albedo = mix(albedo, albedo * 1.35 + 0.05, rim * info.y);
      emission += vec3(1.0, 0.45, 0.12) * floorMask * info.z;
    } else if (info.x < 2.5) {
      float spot = (1.0 - smoothstep(r * 0.3, r, d));
      albedo = mix(albedo, vec3(0.12, 0.08, 0.06), spot * info.y);
    } else {
      float glow = (1.0 - smoothstep(0.0, r, d));
      float twinkle = 0.6 + 0.4 * snoise(vLocal * 140.0);
      emission += vec3(1.0, 0.78, 0.45) * glow * twinkle * info.y * (1.0 - day) * 1.6;
    }
  }

  float shade = 1.0;
  float cloudHere = 0.0;
  float blocked = 0.0;
  float reddened = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 o = uOccluders[i];
    vec4 sh = uOccluderShape[i];
    if (o.w <= 0.0) continue;
    vec3 c = o.xyz - vWorldPos;
    float t = dot(c, L);
    if (t <= 0.0) continue;
    float cover = (1.0 - smoothstep(sh.x, o.w, length(c - L * t))) * sh.y;
    blocked = max(blocked, cover);
    reddened = max(reddened, cover * sh.z);
  }
  shade *= 1.0 - blocked;
  if (uHasClouds > 0.5) {
    cloudHere = smoothstep(0.3, 0.9, texture2D(uClouds, vec2(fract(vUv.x + uCloudOffset), vUv.y)).a);
    float cosLat = max(sqrt(1.0 - lat * lat), 0.2);
    vec2 shift = vec2(dot(L, E) / (6.2832 * cosLat), dot(L, No) / 3.1416) * 0.012;
    vec2 cuv = vUv + shift;
    float cloud = smoothstep(0.3, 0.9, texture2D(uClouds, vec2(fract(cuv.x + uCloudOffset), cuv.y)).a);
    shade *= 1.0 - 0.3 * cloud;
  }
  if (uRing.z > 0.5 && abs(uSunLocal.y) > 1e-4) {
    float t = -vLocal.y / uSunLocal.y;
    if (t > 0.0) {
      float r = length((vLocal + uSunLocal * t).xz);
      if (r > uRing.x && r < uRing.y) {
        float a = texture2D(uRingMap, vec2((r - uRing.x) / (uRing.y - uRing.x), 0.5)).a;
        shade *= 1.0 - 0.8 * a;
      }
    }
  }

  float light = uLight * max(dot(Nb, L), 0.0) * smoothstep(-0.05, 0.08, ndl) * shade;
  vec3 sunTint = uSunColor;
  if (uOcean > 0.0) sunTint *= mix(vec3(1.0), vec3(1.0, 0.62, 0.38), (1.0 - smoothstep(0.0, 0.28, ndl)) * 0.85);
  vec3 color = albedo * (sunTint * light + 0.035);
  color += albedo * vec3(0.55, 0.17, 0.07) * 0.45 * uLight * reddened * max(ndl, 0.0);
  if (uOcean > 0.0) {
    float wet = ocean * (1.0 - uDry) * (1.0 - clamp(uIce * (0.6 + lat), 0.0, 1.0)) * (1.0 - uTerraform);
    vec3 Nw = normalize(N + (snoise(vLocal * 180.0) * E + snoise(vLocal * 180.0 + 31.0) * No) * 0.035);
    vec3 H = normalize(L + V);
    float glint = pow(max(dot(Nw, H), 0.0), 220.0) * 0.55 + pow(max(dot(N, H), 0.0), 40.0) * 0.05;
    color += sunTint * glint * wet * uOcean * uLight * max(ndl, 0.0) * shade;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    color += vec3(0.22, 0.42, 0.75) * fresnel * wet * uOcean * uLight * day * 0.35;
  }
  if (uHaze.a > 0.0) {
    float rim = pow(1.0 - max(dot(N, V), 0.0), 5.0);
    color += uHaze.rgb * uLight * rim * uHaze.a * smoothstep(0.0, 0.35, ndl) * 0.6;
  }
  if (uHasNight > 0.5) {
    vec3 near = texture2D(uNight, vUv, 3.0).rgb;
    vec3 lights = (pow(texture2D(uNight, vUv).rgb, vec3(1.35)) * 1.5 + near * 0.35) * (1.0 - 0.7 * cloudHere);
    color += lights * vec3(1.0, 0.82, 0.55) * (1.0 - day) * uCityLights * (1.0 - uDry) * (1.0 - uIce);
  }
  if (uHeat > 0.0) {
    float lava = smoothstep(0.1, 0.7, fbm(vLocal * 6.0 + uTime * 0.02) * 0.5 + 0.5);
    emission += mix(vec3(0.6, 0.08, 0.02), vec3(1.0, 0.55, 0.15), lava) * uHeat * (0.55 + 0.45 * lava);
  }
  if (uAurora > 0.0) {
    float band = exp(-pow((lat - 0.92) / 0.035, 2.0));
    float ripple = 0.55 + 0.45 * snoise(vec3(vLocal.xz * 9.0, uTime * 0.6));
    vec3 aurora = mix(vec3(0.2, 1.0, 0.55), vec3(0.75, 0.35, 1.0), smoothstep(0.92, 0.97, lat));
    emission += aurora * band * ripple * uAurora * (1.0 - day * 0.7) * 1.4;
  }
  gl_FragColor = vec4(color + emission, 1.0);
  #include <colorspace_fragment>
}
`

/** 대기 가장자리 빛 (뒷면 구). 행성보다 조금 큰 구의 "안쪽 면"을 그려, 가장자리에서만 빛나는 얇은 대기를 만듭니다 */
export const atmosphereVertex = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

// 시선이 스치는 가장자리일수록, 그리고 태양 쪽일수록 밝게.
// 1.18.0: 낮밤 경계 근처(태양 방향과 거의 수직인 띠)는 빛이 대기를 길게 지나 노을 색(uSunset, 지구 주황·화성 파랑)으로 물들고,
// 태양을 등지고 볼 때(햇빛이 대기를 뚫고 나옴) 앞쪽 산란으로 가장자리가 조금 더 밝아집니다
export const atmosphereFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
uniform vec3 uSunPos;
uniform vec3 uCenter;
uniform vec4 uSunset;
varying vec3 vNormalW;
varying vec3 vWorldPos;
void main() {
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 N = normalize(vNormalW);
  float rim = pow(clamp(1.0 + dot(V, N) * 1.15, 0.0, 1.0), 2.6);
  vec3 L = normalize(uSunPos - uCenter);
  float sl = dot(normalize(vWorldPos - uCenter), L);
  float lit = smoothstep(-0.45, 0.5, sl);
  float band = exp(-pow((sl + 0.05) / 0.22, 2.0));
  vec3 col = mix(uColor, uSunset.rgb, band * uSunset.a);
  float forward = pow(max(dot(-V, L), 0.0), 6.0);
  float a = rim * uStrength * (0.15 + 0.85 * lit + 0.6 * forward * smoothstep(-0.3, 0.1, sl));
  gl_FragColor = vec4(col * a, a);
}
`

// 토성 고리: 고리 텍스처(알파가 고리 밀도)를 받는 빛의 세기로 칠하고, 행성이 가리는 곳은 그림자로.
// vLocal은 천체 지역 좌표(행성 반지름 = 1)라 태양 방향 uSunLocal로 쏜 반직선이 반지름 1 구와 만나는지만 보면 됩니다
export const ringVertex = /* glsl */ `
varying vec3 vLocal;
varying vec2 vUv;
void main() {
  vUv = uv;
  vLocal = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const ringFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uHasMap;
uniform vec3 uColor;
uniform float uOpacity;
uniform vec3 uSunLocal;
uniform float uLight;
varying vec3 vLocal;
varying vec2 vUv;
void main() {
  vec4 tex = uHasMap > 0.5 ? texture2D(uMap, vUv) : vec4(uColor, 1.0);
  float b = dot(vLocal, uSunLocal);
  float c = dot(vLocal, vLocal) - 1.0;
  float shadow = (b < 0.0 && b * b - c > 0.0) ? 0.1 : 1.0;
  float lit = mix(0.75, 1.0, clamp(uLight, 0.0, 1.0)) * shadow;
  gl_FragColor = vec4(tex.rgb * lit, tex.a * uOpacity);
  #include <colorspace_fragment>
}
`

/**
 * 구름층 (알파 텍스처). 구름 양은 텍스처의 알파 채널에 들어 있습니다 (색은 흰색 하나).
 * 1.19.0: 낮밤 경계 바로 안쪽 띠(ndl ≈ −0.1~0.3)의 구름은 노을빛으로 물듦
 */
export const cloudFragment = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uSunPos;
uniform float uOpacity;
uniform float uOffset;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vLocal;
varying vec2 vUv;
void main() {
  float c = texture2D(uMap, vec2(fract(vUv.x + uOffset), vUv.y)).a;
  float a = smoothstep(0.12, 0.85, c);
  vec3 L = normalize(uSunPos - vWorldPos);
  float ndl = dot(normalize(vNormalW), L);
  float light = smoothstep(-0.1, 0.35, ndl);
  vec3 tint = mix(vec3(0.95), vec3(1.0, 0.6, 0.45), (1.0 - smoothstep(-0.02, 0.3, ndl)) * smoothstep(-0.12, 0.02, ndl));
  gl_FragColor = vec4(tint * (0.05 + light), a * uOpacity * (0.25 + 0.75 * light));
}
`

/** 태양 표면 (쌀알 무늬, 활동 영역, 흑점, 주연 감광) */
export const sunVertex = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormalV;
varying vec2 vUv;
void main() {
  vUv = uv;
  vLocal = normalize(position);
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

/** 태양 표면 지도의 평균 밝기 (밝기만 따서 온도 색에 곱할 때 1이 되게) */
const SUN_MAP_MEAN = 0.6

/**
 * 표면 지도(쌀알 무늬·밝은 활동 영역)는 밝기만 써서 온도에 따른 색은 그대로 두고,
 * 잔 잡음으로 일렁이게 함. 거성이 되면 지도 대신 큰 대류 세포만 남음.
 * 주연 감광은 가장자리로 갈수록 어두워 보이는 현상이고, 흑점은 드물게(강한 잡음 꼭대기만) 나옵니다.
 * 1.20.0(소개 첫 화면이 태양이 되며 가까이서도 빛나 보이게): 가운데는 희고 밝게, 가장자리는 주황으로 어두워지게
 * 색까지 바꾸고(실제 주연 감광도 가장자리가 붉음), 흑점은 작게 줄여 어두운 본그림자와 반그림자로 나누며,
 * 가장자리 근처에 밝은 백반(쌀알 무늬가 밝은 곳)을 더합니다
 */
export const sunFragment = /* glsl */ `
${NOISE}
uniform vec3 uColor;
uniform float uTime;
uniform float uGiant;
uniform sampler2D uMap;
uniform float uHasMap;
varying vec3 vLocal;
varying vec3 vNormalV;
varying vec2 vUv;
void main() {
  float scale = mix(18.0, 4.0, uGiant);
  float g = fbm(vLocal * scale + vec3(0.0, uTime * 0.03, 0.0));
  float cells = 0.8 + 0.3 * g;
  if (uHasMap > 0.5) {
    float lum = dot(texture2D(uMap, vUv).rgb, vec3(0.299, 0.587, 0.114)) / ${SUN_MAP_MEAN.toFixed(2)};
    float shimmer = 0.9 + 0.14 * fbm(vLocal * 46.0 + vec3(uTime * 0.05));
    float detail = 1.0 + (lum - 1.0) * 0.45 + max(lum - 1.25, 0.0) * 0.35;
    cells = mix(detail * shimmer, cells, uGiant);
  }
  float spotN = snoise(vLocal * 5.0 + uTime * 0.004);
  float penumbra = smoothstep(0.8, 0.87, spotN) * (1.0 - uGiant);
  float umbra = smoothstep(0.88, 0.93, spotN) * (1.0 - uGiant);
  float mu = max(vNormalV.z, 0.0);
  vec3 base = mix(uColor * vec3(1.0, 0.55, 0.28), uColor * vec3(1.3, 1.12, 0.82), pow(mu, 0.55));
  vec3 c = base * cells * (0.45 + 0.75 * pow(mu, 0.45)) * (1.0 - penumbra * 0.35 - umbra * 0.5);
  c += uColor * vec3(1.0, 0.85, 0.6) * 0.25 * pow(1.0 - mu, 2.5) * smoothstep(0.1, 0.5, g) * (1.0 - uGiant);
  gl_FragColor = vec4(c, 1.0);
}
`

/** 홍염 판에서 태양 원판의 반지름 (uv 반지름, 판 가장자리가 1) */
export const PROMINENCE_DISK = 0.62

/**
 * 태양 가장자리의 채층과 홍염: 카메라를 향한 판에 그림 (가산 혼합).
 * chromo는 가장자리에 붙은 얇은 붉은 띠(채층), arcs는 고리처럼 솟는 큰 불꽃,
 * threads는 가는 실 같은 불꽃. 각도는 방향 벡터로 잡음에 넣어 이음매가 없고,
 * 높이 올라갈수록 옅어짐.
 */
export const prominenceFragment = /* glsl */ `
${NOISE}
uniform vec3 uColor;
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float disk = ${PROMINENCE_DISK.toFixed(2)};
  if (r < disk * 0.97 || r > 1.0) discard;
  float h = max(r - disk, 0.0) / (1.0 - disk);
  vec2 dir = p / r;
  float chromo = exp(-h * 38.0) * smoothstep(disk * 0.97, disk, r);
  float n = fbm(vec3(dir * 3.4, h * 2.6 - uTime * 0.035));
  float arcs = smoothstep(0.12, 0.5, n) * exp(-h * 4.2);
  float threads = smoothstep(0.45, 0.85, snoise(vec3(dir * 11.0, h * 7.0 - uTime * 0.06))) * exp(-h * 8.0);
  float v = (chromo * 1.1 + arcs * 1.2 + threads * 0.7) * uIntensity * (1.0 - smoothstep(0.85, 1.0, r));
  vec3 c = mix(vec3(1.0, 0.3, 0.2), uColor, 0.35);
  gl_FragColor = vec4(c * v, v);
}
`

/** 빛 번짐 (가산 혼합 스프라이트). 가산 혼합은 색을 더해 겹칠수록 밝아지는 방식이라 빛을 그릴 때 씁니다 */
export const glowVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

// 가운데가 밝고 바깥으로 부드럽게 사라지는 둥근 빛
export const glowFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uIntensity;
uniform float uRays;
uniform float uTime;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float core = exp(-r * r * 9.0);
  float halo = exp(-r * 3.2) * 0.55;
  float angle = atan(p.y, p.x);
  float rays = pow(abs(cos(angle * 3.0 + uTime * 0.05)), 40.0) * exp(-r * 2.5) * uRays;
  float a = (core + halo + rays) * uIntensity * (1.0 - smoothstep(0.7, 1.0, r));
  gl_FragColor = vec4(uColor * a, a);
}
`

/** 하늘 배경: 은하수 띠와 성운 (방향 벡터로 계산). 아주 큰 구의 안쪽에 그려 어느 쪽을 봐도 배경이 됩니다 */
export const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

// 은하면 가까이는 밝은 띠로, 그 가운데에는 먼지 띠를 어둡게
export const skyFragment = /* glsl */ `
${NOISE}
uniform vec3 uGalacticPole;
uniform float uMilkyWay;
uniform vec3 uTint;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float b = dot(d, uGalacticPole);
  float band = exp(-b * b * 22.0) * uMilkyWay;
  float clouds = fbm(d * 2.2) * 0.5 + 0.5;
  float fine = fbm(d * 9.0) * 0.5 + 0.5;
  vec3 deep = vec3(0.012, 0.018, 0.045);
  vec3 violet = vec3(0.09, 0.05, 0.16);
  vec3 teal = vec3(0.02, 0.09, 0.12);
  vec3 c = deep + violet * smoothstep(0.45, 0.85, clouds) * 0.55 + teal * smoothstep(0.55, 0.9, fbm(d * 1.6 + 3.0) * 0.5 + 0.5) * 0.45;
  c += vec3(0.16, 0.15, 0.2) * band * (0.4 + 0.6 * fine) * smoothstep(0.25, 0.75, clouds + 0.2);
  c *= 1.0 - band * 0.45 * smoothstep(0.55, 0.8, fbm(d * 5.0 + 7.0) * 0.5 + 0.5);
  gl_FragColor = vec4(c + uTint, 1.0);
}
`

/** 별 점 (크기·색은 속성, 화면 픽셀 고정). 멀어도 크기가 줄지 않는 점으로 별을 찍습니다 */
export const starPointsVertex = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
uniform float uPixelRatio;
uniform float uScale;
varying vec3 vColor;
void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uPixelRatio * uScale;
  gl_Position = projectionMatrix * mv;
}
`

// 점을 네모가 아니라 가장자리가 부드러운 원으로
export const starPointsFragment = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float a = exp(-r * 4.0) * uOpacity;
  gl_FragColor = vec4(vColor * a, a);
}
`

/** 거리에 따라 크기가 줄어드는 점 (은하·우주 거미줄) */
export const pointsVertex = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
uniform float uPixelRatio;
uniform float uSize;
varying vec3 vColor;
void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uSize * uPixelRatio / -mv.z, 1.0, 24.0);
  gl_Position = projectionMatrix * mv;
}
`

/**
 * 소행성대·카이퍼 벨트: 정점마다 궤도 요소를 받아 셰이더에서 케플러 방정식을 풂.
 * 수천 개 소천체의 위치를 JS에서 매 프레임 계산해 올리는 대신, 시간만 uniform으로 넘기고 GPU가 각자 계산합니다
 */
export const beltVertex = /* glsl */ `
attribute vec4 aOrbit;   // a, e, i, Ω (rad)
attribute vec2 aPhase;   // ω (rad), M0 (rad)
uniform float uDays;
uniform float uLinear;
uniform float uExpand;
uniform float uPixelRatio;
uniform float uSize;
varying float vFade;
void main() {
  float a = aOrbit.x * uExpand;
  float e = aOrbit.y;
  float n = 0.01720209895 / pow(aOrbit.x, 1.5);
  float M = aPhase.y + n * uDays;
  float E = M;
  for (int k = 0; k < 4; k++) E = E - (E - e * sin(E) - M) / (1.0 - e * cos(E));
  float x = a * (cos(E) - e);
  float y = a * sqrt(1.0 - e * e) * sin(E);
  float cO = cos(aOrbit.w); float sO = sin(aOrbit.w);
  float cw = cos(aPhase.x); float sw = sin(aPhase.x);
  float cI = cos(aOrbit.z); float sI = sin(aOrbit.z);
  vec3 p = vec3(
    (cw * cO - sw * sO * cI) * x + (-sw * cO - cw * sO * cI) * y,
    (cw * sO + sw * cO * cI) * x + (-sw * sO + cw * cO * cI) * y,
    (sw * sI) * x + (cw * sI) * y
  );
  float r = length(p);
  float rs = uLinear > 0.5 ? r * 10.0 : 10.0 * sqrt(r);
  vec3 scene = vec3(p.x, p.z, -p.y) * (rs / r);
  vec4 mv = modelViewMatrix * vec4(scene, 1.0);
  gl_PointSize = clamp(uSize * uPixelRatio * 40.0 / -mv.z, 1.0, 3.0);
  vFade = 1.0;
  gl_Position = projectionMatrix * mv;
}
`

// 소천체 하나를 작은 둥근 점으로
export const beltFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vFade;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  if (dot(p, p) > 1.0) discard;
  gl_FragColor = vec4(uColor, uOpacity * vFade);
}
`

/** 태양 폭풍(CME) 껍질: 가장자리가 밝고 잡음으로 일렁임 */
export const shellVertex = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vWorldPos;
varying vec3 vLocal;
void main() {
  vLocal = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

// 얇은 껍질은 시선이 스치는 가장자리가 밝고(주연 증광) 정면은 비칩니다
export const shellFragment = /* glsl */ `
${NOISE}
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
varying vec3 vNormalW;
varying vec3 vWorldPos;
varying vec3 vLocal;
void main() {
  vec3 V = normalize(cameraPosition - vWorldPos);
  float edge = 1.0 - abs(dot(V, normalize(vNormalW)));
  float n = fbm(normalize(vLocal) * 5.0 + uTime * 0.25) * 0.5 + 0.5;
  float a = uOpacity * (0.08 + 0.92 * pow(edge, 2.4)) * (0.55 + 0.6 * n);
  gl_FragColor = vec4(uColor * a, a);
}
`

/**
 * 블랙홀: 화면에 붙인 사각형에서 빛이 휘는 정도를 근사해
 * 배경 별빛을 비틀고, 그림자와 광자 고리, 강착 원반 빛을 그림.
 * 아인슈타인 고리처럼 휘어 모인 배경 빛과, 기울어진 강착 원반에서 다가오는 쪽이 더 밝은 도플러 증폭을 흉내 냅니다
 */
export const blackHoleFragment = /* glsl */ `
${NOISE}
uniform float uTime;
uniform float uDisk;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float shadow = 0.26;
  float ring = exp(-pow((r - shadow * 1.08) / 0.012, 2.0)) * 1.6;
  float lens = exp(-pow((r - shadow * 1.6) / 0.08, 2.0)) * 0.35;
  float stars = smoothstep(0.82, 1.0, snoise(vec3(normalize(p) * (3.0 + 0.6 / max(r, 0.05)), 1.3)));
  vec3 c = vec3(0.9, 0.85, 1.0) * (lens + stars * 0.35 * smoothstep(shadow * 1.3, 0.9, r));
  c += vec3(1.0, 0.82, 0.55) * ring;
  if (uDisk > 0.0) {
    vec2 q = vec2(p.x, p.y * 3.2);
    float dr = length(q);
    float disk = (1.0 - smoothstep(0.55, 0.95, dr)) * smoothstep(shadow * 1.05, shadow * 1.6, dr);
    float swirl = fbm(vec3(atan(q.y, q.x) * 2.0 - uTime * 0.8, dr * 9.0, 0.0)) * 0.5 + 0.5;
    float beam = 1.0 + 0.8 * p.x / max(dr, 0.1);
    vec3 hot = mix(vec3(1.0, 0.45, 0.15), vec3(1.0, 0.92, 0.75), swirl);
    c += hot * disk * (0.45 + 0.8 * swirl) * beam * uDisk;
  }
  float a = clamp(max(max(c.r, c.g), c.b), 0.0, 1.0);
  if (r < shadow) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  gl_FragColor = vec4(c, a * (1.0 - smoothstep(0.75, 1.0, r)));
}
`
