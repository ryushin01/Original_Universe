/**
 * 수학 도우미입니다: 범위 자르기·보간, 3차원 벡터 연산, 시드 난수, 천문 좌표계 변환.
 * 벡터는 클래스가 아니라 숫자 세 개짜리 배열([x, y, z])로 다룹니다. 가볍고, 워커로 넘기기도 쉽습니다.
 */
/** 도 → 라디안으로 바꿀 때 곱하는 값 (삼각함수는 라디안을 받음) */
export const DEG = Math.PI / 180

/** 3차원 벡터: 숫자 세 개짜리 튜플 */
export type Vec3 = [number, number, number]

/** 값을 min~max 범위 안으로 자릅니다 */
export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

/** 선형 보간: t가 0이면 a, 1이면 b, 그 사이는 비율대로 */
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** 0~1로 부드럽게 올라가는 S자 곡선 (셰이더의 smoothstep과 같음). 갑자기 바뀌는 값을 매끄럽게 할 때 씁니다 */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** 각도를 0 ≤ 각 < 360으로. 음수도 맞게 하려고 한 번 더하고 다시 나머지를 구합니다 */
export const wrapDeg = (deg: number) => ((deg % 360) + 360) % 360

/** 각도를 −180 < 각 ≤ 180으로 */
export function wrap180(deg: number): number {
  const w = wrapDeg(deg)
  return w > 180 ? w - 360 : w
}

/** 벡터 덧셈 */
export const add = (a: Vec3, b: Vec3): Vec3 => [
  a[0] + b[0],
  a[1] + b[1],
  a[2] + b[2],
]
/** 벡터 뺄셈 */
export const sub = (a: Vec3, b: Vec3): Vec3 => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
]
/** 벡터에 수를 곱함 */
export const scale = (a: Vec3, s: number): Vec3 => [
  a[0] * s,
  a[1] * s,
  a[2] * s,
]
/** 내적: 두 벡터가 같은 방향이면 크고, 수직이면 0 */
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** 외적: 두 벡터에 모두 수직인 벡터 (궤도면의 법선 등을 구할 때) */
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
/** 벡터의 길이. Math.hypot은 제곱해서 더한 뒤 제곱근을 구합니다 */
export const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
/** 길이를 1로 맞춘 벡터 (길이가 0이면 0 벡터 그대로: 0으로 나누지 않게) */
export function normalize(a: Vec3): Vec3 {
  const l = length(a)
  return l === 0 ? [0, 0, 0] : [a[0] / l, a[1] / l, a[2] / l]
}
/** 두 점 사이 거리 */
export const distance = (a: Vec3, b: Vec3) => length(sub(a, b))

/** 표의 [x, y] 점 사이를 보간합니다 (log: y를 로그 공간에서 보간. 몇 자릿수씩 바뀌는 광도 같은 값에 씀) */
export function interpolate(
  table: ReadonlyArray<readonly [number, number]>,
  x: number,
  mode: 'linear' | 'log' = 'linear',
): number {
  // 표의 범위 밖이면 양 끝 값을 그대로 씀
  if (x <= table[0][0]) return table[0][1]
  const last = table[table.length - 1]
  if (x >= last[0]) return last[1]
  // x가 들어갈 구간을 앞에서부터 찾음 (표가 짧아 순서대로 찾아도 충분)
  let i = 1
  while (table[i][0] < x) i++
  // 구간의 왼쪽 점과 오른쪽 점
  const [x0, y0] = table[i - 1]
  const [x1, y1] = table[i]
  // 구간 안에서의 위치 (0~1)
  const t = (x - x0) / (x1 - x0)
  // 로그 보간은 로그를 취해 선형 보간한 뒤 exp로 되돌림
  return mode === 'log'
    ? Math.exp(lerp(Math.log(y0), Math.log(y1), t))
    : lerp(y0, y1, t)
}

/**
 * 시드가 같으면 같은 수열을 내는 난수 (0 ≤ r < 1). mulberry32라는 알고리즘입니다.
 * Math.random()은 매번 달라 은하 모양이나 격돌 결과를 되풀이할 수 없으므로, 같은 조작이면 같은 결과가 나오게 이것을 씁니다
 */
export function seededRandom(seed: number): () => number {
  // >>> 0은 부호 없는 32비트 정수로 바꾸는 비트 연산
  let a = seed >>> 0
  // 부를 때마다 다음 난수를 내는 함수를 돌려줍니다. 안쪽 함수가 바깥 변수 a를 기억하는 것을 클로저라고 합니다
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    // 2의 32제곱으로 나눠 0~1 사이로
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 정규 분포(종 모양) 난수. 고른 난수 두 개로 만드는 Box–Muller 변환입니다 */
export function gaussian(random: () => number): number {
  // log(0)은 무한대이므로 0을 피함
  const u = Math.max(random(), 1e-12)
  const v = random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

/**
 * 적경·적위(도)와 거리를 적도 좌표계의 직교 좌표 [x, y, z]로.
 * 적경·적위는 하늘의 경도·위도에 해당하는, 별 위치를 적는 표준 방식입니다
 */
export function sphericalToCartesian(
  raDeg: number,
  decDeg: number,
  dist = 1,
): Vec3 {
  const ra = raDeg * DEG
  const dec = decDeg * DEG
  return [
    dist * Math.cos(dec) * Math.cos(ra),
    dist * Math.cos(dec) * Math.sin(ra),
    dist * Math.sin(dec),
  ]
}

/** 황도 경사 (J2000): 지구 자전축이 공전면에서 기운 각 */
export const OBLIQUITY = 23.4392911 * DEG

/** 적도 좌표(ICRF) → 황도 좌표. x축을 중심으로 황도 경사만큼 돌리는 회전입니다 */
export function equatorialToEcliptic([x, y, z]: Vec3): Vec3 {
  const c = Math.cos(OBLIQUITY)
  const s = Math.sin(OBLIQUITY)
  return [x, c * y + s * z, -s * y + c * z]
}

/**
 * 황도 좌표(x: 춘분점, z: 황도 북극) → three.js 장면 좌표(y가 위).
 * (x, y, z) → (x, z, −y)는 오른손 좌표계를 유지하는 회전입니다.
 */
export const eclipticToScene = ([x, y, z]: Vec3): Vec3 => [x, z, -y]

/**
 * ICRS(적도) → 은하 좌표 회전 행렬 (J2000).
 * as const는 값을 바꿀 수 없는 리터럴 타입으로 굳힙니다
 */
const GALACTIC_MATRIX = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
] as const

/** 적도 좌표 단위 벡터 → 은하 좌표 (x: 은하 중심 방향, z: 은하 북극). 행렬과 벡터의 곱입니다 */
export function equatorialToGalactic([x, y, z]: Vec3): Vec3 {
  const m = GALACTIC_MATRIX
  return [
    m[0][0] * x + m[0][1] * y + m[0][2] * z,
    m[1][0] * x + m[1][1] * y + m[1][2] * z,
    m[2][0] * x + m[2][1] * y + m[2][2] * z,
  ]
}

/** 적경·적위(도)를 은하 경도 l·위도 b(도)로 */
export function galacticLonLat(
  raDeg: number,
  decDeg: number,
): { l: number; b: number } {
  const [x, y, z] = equatorialToGalactic(sphericalToCartesian(raDeg, decDeg))
  return {
    // atan2(y, x)는 x축에서 잰 각. 0~360도로 맞춤
    l: wrapDeg(Math.atan2(y, x) / DEG),
    // 반올림 오차로 z가 1을 살짝 넘으면 asin이 NaN이 되므로 잘라 줌
    b: Math.asin(clamp(z, -1, 1)) / DEG,
  }
}
