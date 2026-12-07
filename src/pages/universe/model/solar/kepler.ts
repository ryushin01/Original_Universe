/**
 * 케플러 궤도 계산입니다. 행성·소행성이 태양 둘레를 도는 타원 궤도에서 "언제 어디에 있는가"를 구합니다.
 *
 * 궤도 하나는 숫자 여섯 개(궤도 요소)로 적습니다.
 * - 모양: 긴반지름 a(크기), 이심률 e(찌그러진 정도, 0이면 원)
 * - 놓인 방향: 궤도 경사 i, 승교점 경도 Ω, 근일점 편각 ω
 * - 그 안에서의 위치: 평균 근점 이각 M (시간에 비례해 고르게 늘어나는 각)
 * 화면·three.js와 무관한 순수 수학이라 단위 테스트(화성 충, 핼리 혜성 근일점 등)로 맞는지 확인합니다.
 */
import { DEG, cross, dot, length, wrap180 } from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'

/** 가우스 중력 상수 k (AU^1.5 / 일 / 태양 질량^0.5). 길이는 AU, 시간은 일, 질량은 태양 질량으로 쓸 때의 중력 세기입니다 */
export const GAUSS_K = 0.01720209895
/** 태양 질량 1의 중력 변수 μ = k² (AU³/일²). 중력 상수 × 질량을 한 숫자로 묶은 값입니다 */
export const MU_SUN = GAUSS_K * GAUSS_K

/** 궤도 요소: 긴반지름 a(AU), 이심률 e, 각은 모두 도(°), 황도 J2000 기준 */
export interface Elements {
  a: number
  e: number
  /** 궤도 경사: 지구 공전면(황도면)에서 기운 각 */
  i: number
  /** 승교점 경도 Ω: 궤도가 황도면을 아래에서 위로 지나는 방향 */
  node: number
  /** 근일점 편각 ω: 승교점에서 근일점(태양에 가장 가까운 점)까지의 각 */
  argPeri: number
  /** 평균 근점 이각 M: 근일점을 지난 뒤 흐른 시간을 각으로 나타낸 값 */
  meanAnomaly: number
}

/**
 * 케플러 방정식 M = E − e·sin E 를 풉니다 (라디안).
 * M(시간)은 알지만 E(이심 근점 이각, 실제 위치를 주는 각)는 식을 바로 풀 수 없어 조금씩 고쳐 가며 찾습니다 (뉴턴법)
 */
export function solveKepler(meanAnomaly: number, e: number): number {
  // M을 −180°~180°로 맞춰 시작 (여러 바퀴 돈 각도도 같은 위치)
  const M = wrap180(meanAnomaly / DEG) * DEG
  // 첫 어림값. 많이 찌그러진 궤도는 M에서 시작하면 잘 모이지 않아 π에서 시작합니다
  let E = e < 0.8 ? M : Math.PI * Math.sign(M || 1)
  // 뉴턴법: f(E) = 0이 되도록 E를 f / f'만큼씩 고칩니다. 보통 몇 번이면 끝납니다
  for (let k = 0; k < 50; k++) {
    const f = E - e * Math.sin(E) - M
    const step = f / (1 - e * Math.cos(E))
    E -= step
    // 더 고칠 것이 없으면(고치는 양이 아주 작으면) 끝
    if (Math.abs(step) < 1e-13) break
  }
  return E
}

/**
 * 궤도면 좌표(x': 근일점 방향)를 황도 좌표로 돌리는 행렬의 두 열.
 * 궤도면 위의 점 (x, y)는 p·x + q·y로 3차원 위치가 됩니다 (Ω, i, ω 세 번의 회전을 한 번에 적은 것)
 */
function orbitalBasis(el: Elements): { p: Vec3; q: Vec3 } {
  // 도 → 라디안, 그리고 자주 쓰는 사인·코사인을 미리 구해 둠
  const O = el.node * DEG
  const w = el.argPeri * DEG
  const I = el.i * DEG
  const cO = Math.cos(O)
  const sO = Math.sin(O)
  const cw = Math.cos(w)
  const sw = Math.sin(w)
  const cI = Math.cos(I)
  const sI = Math.sin(I)
  return {
    p: [cw * cO - sw * sO * cI, cw * sO + sw * cO * cI, sw * sI],
    q: [-sw * cO - cw * sO * cI, -sw * sO + cw * cO * cI, cw * sI],
  }
}

/** 태양(중심 천체) 기준 위치 (AU, 황도 J2000) */
export function positionFromElements(el: Elements): Vec3 {
  // ① 시간(M)에서 위치각(E)을 구하고
  const E = solveKepler(el.meanAnomaly * DEG, el.e)
  // ② 궤도면 위의 좌표로 바꾼 뒤 (태양이 타원의 초점에 있으므로 x에서 a·e를 뺌)
  const x = el.a * (Math.cos(E) - el.e)
  const y = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E)
  // ③ 궤도면을 실제 방향으로 돌림
  const { p, q } = orbitalBasis(el)
  return [p[0] * x + q[0] * y, p[1] * x + q[1] * y, p[2] * x + q[2] * y]
}

/** 위치(AU)와 속도(AU/일). N체 계산을 시작할 때 속도까지 필요합니다 */
export function stateFromElements(
  el: Elements,
  mu = MU_SUN,
): { r: Vec3; v: Vec3 } {
  const E = solveKepler(el.meanAnomaly * DEG, el.e)
  const cosE = Math.cos(E)
  const sinE = Math.sin(E)
  // 짧은반지름 / 긴반지름 비
  const b = Math.sqrt(1 - el.e * el.e)
  // 평균 운동: 하루에 도는 각 (케플러 제3법칙: 주기² ∝ a³)
  const n = Math.sqrt(mu / el.a ** 3)
  const x = el.a * (cosE - el.e)
  const y = el.a * b * sinE
  // 위치 식을 시간으로 미분해 얻는 속도 (근일점에서 빠르고 원일점에서 느림)
  const k = (n * el.a) / (1 - el.e * cosE)
  const vx = -k * sinE
  const vy = k * b * cosE
  const { p, q } = orbitalBasis(el)
  return {
    r: [p[0] * x + q[0] * y, p[1] * x + q[1] * y, p[2] * x + q[2] * y],
    v: [p[0] * vx + q[0] * vy, p[1] * vx + q[1] * vy, p[2] * vx + q[2] * vy],
  }
}

/**
 * 위치·속도에서 궤도 요소를 구합니다 (stateFromElements의 반대).
 * N체 계산이 끝난 뒤 "이제 어떤 궤도를 도는가"를 되돌려 적을 때 씁니다.
 * 묶이지 않은 궤도(포물선·쌍곡선)면 e ≥ 1, a = Infinity를 돌려줍니다.
 */
export function elementsFromState(r: Vec3, v: Vec3, mu = MU_SUN): Elements {
  const rLen = length(r)
  const v2 = dot(v, v)
  // 각운동량 벡터 h = r × v: 궤도면에 수직이라 궤도의 방향을 알려 줍니다
  const h = cross(r, v)
  const hLen = length(h)
  // 단위 질량당 에너지 (운동 에너지 + 위치 에너지). 음수면 묶인 궤도(타원)
  const energy = v2 / 2 - mu / rLen
  const rv = dot(r, v)
  // 이심률 벡터: 근일점 방향을 가리키고 길이가 이심률 e
  const eVec: Vec3 = [
    ((v2 - mu / rLen) * r[0] - rv * v[0]) / mu,
    ((v2 - mu / rLen) * r[1] - rv * v[1]) / mu,
    ((v2 - mu / rLen) * r[2] - rv * v[2]) / mu,
  ]
  const e = length(eVec)
  // 태양계를 벗어나는 궤도 (방출)
  if (energy >= 0 || e >= 1) {
    return {
      a: Infinity,
      e: Math.max(e, 1),
      i: 0,
      node: 0,
      argPeri: 0,
      meanAnomaly: 0,
    }
  }
  // 에너지에서 긴반지름
  const a = -mu / (2 * energy)
  // 궤도 경사: h가 황도 북극(z축)에서 기운 각. 반올림 오차로 acos이 NaN이 되지 않게 −1~1로 자름
  const i = Math.acos(Math.max(-1, Math.min(1, h[2] / hLen)))
  // 승교점 방향 (z축 × h)
  const nodeVec: Vec3 = [-h[1], h[0], 0]
  const nLen = length(nodeVec)
  let node = nLen > 1e-12 ? Math.atan2(nodeVec[1], nodeVec[0]) : 0
  let argPeri: number
  let trueAnomaly: number
  // 승교점에서 근일점까지의 각. 근일점이 황도면 아래면 반대쪽 각으로
  if (nLen > 1e-12) {
    argPeri =
      e > 1e-10
        ? Math.acos(Math.max(-1, Math.min(1, dot(nodeVec, eVec) / (nLen * e))))
        : 0
    if (eVec[2] < 0) argPeri = 2 * Math.PI - argPeri
  } else {
    // 궤도면이 황도면과 같으면 승교점이 없으므로 근일점 경도를 편각으로 씀
    node = 0
    argPeri = e > 1e-10 ? Math.atan2(eVec[1], eVec[0]) : 0
    if (h[2] < 0) argPeri = 2 * Math.PI - argPeri
  }
  // 진근점 이각: 근일점에서 지금 위치까지의 실제 각. 태양에서 멀어지는 중(r·v > 0)이 아니면 반대쪽
  if (e > 1e-10) {
    trueAnomaly = Math.acos(
      Math.max(-1, Math.min(1, dot(eVec, r) / (e * rLen))),
    )
    if (rv < 0) trueAnomaly = 2 * Math.PI - trueAnomaly
  } else {
    // 원 궤도는 근일점이 없으므로 승교점(또는 x축)에서 잰 위치각을 씀
    const ref: Vec3 = nLen > 1e-12 ? nodeVec : [1, 0, 0]
    trueAnomaly = Math.acos(
      Math.max(-1, Math.min(1, dot(ref, r) / (length(ref) * rLen))),
    )
    if (dot(cross(ref, r), h) < 0) trueAnomaly = 2 * Math.PI - trueAnomaly
  }
  // 진근점 이각 → 이심 근점 이각 → 평균 근점 이각 (케플러 방정식을 거꾸로)
  const E =
    2 *
    Math.atan2(
      Math.sqrt(1 - e) * Math.sin(trueAnomaly / 2),
      Math.sqrt(1 + e) * Math.cos(trueAnomaly / 2),
    )
  const M = E - e * Math.sin(E)
  // 각은 다시 도 단위로
  return {
    a,
    e,
    i: i / DEG,
    node: node / DEG,
    argPeri: argPeri / DEG,
    meanAnomaly: wrap180(M / DEG),
  }
}

/** 평균 운동 (도/일) */
export const meanMotion = (a: number, mu = MU_SUN) =>
  Math.sqrt(mu / a ** 3) / DEG

/** 공전 주기 (일) */
export const orbitalPeriodDays = (a: number, mu = MU_SUN) =>
  (2 * Math.PI) / Math.sqrt(mu / a ** 3)

/** 궤도 한 바퀴를 이심 근점 이각으로 고르게 나눈 점들 (닫힌 선). 3D의 궤도선을 그릴 때 씁니다 */
export function orbitPoints(el: Elements, segments = 256): Vec3[] {
  const { p, q } = orbitalBasis(el)
  const b = Math.sqrt(1 - el.e * el.e)
  const points: Vec3[] = []
  for (let k = 0; k < segments; k++) {
    const E = (k / segments) * 2 * Math.PI
    const x = el.a * (Math.cos(E) - el.e)
    const y = el.a * b * Math.sin(E)
    points.push([p[0] * x + q[0] * y, p[1] * x + q[1] * y, p[2] * x + q[2] * y])
  }
  return points
}
