/**
 * N체 적분기입니다. 블랙홀이나 다른 별이 태양계 가까이 지나갈 때 태양·행성·침입 천체가
 * 서로 끌어당기는 운동을 직접 계산합니다 (평소의 케플러 궤도 공식으로는 풀 수 없음).
 *
 * 성능을 위해 위치·속도를 객체 배열이 아니라 Float64Array(숫자만 담는 고정 길이 배열)에 [x0, y0, z0, x1, …]로 둡니다.
 * 한 프레임에 수천 걸음을 계산하므로 객체를 만들었다 버리지 않는 것이 중요합니다.
 */
import type { Vec3 } from '@/shared/lib'

/**
 * 태양 기준으로 다루는 N체 계산 상태 (단위: AU, 일, μ = GM [AU³/일²]).
 * 앞의 massiveCount개는 서로 끌어당기고, 나머지는 질량 없는 시험 입자입니다.
 */
export interface NBody {
  // 천체 id (순서가 아래 배열들의 순서)
  ids: string[]
  // 천체마다 중력 변수 μ
  mu: Float64Array
  // 위치와 속도: 천체마다 숫자 세 개씩 이어 붙임
  pos: Float64Array
  vel: Float64Array
  massiveCount: number
  // 지금 시각 (율리우스일)
  jd: number
}

/**
 * 근접 통과 때 발산을 막는 연화 길이² (약 4,500km).
 * 두 천체가 아주 가까워지면 1/r²이 무한대로 커지므로 거리에 작은 값을 더해 막습니다
 */
const SOFTENING2 = 1e-9

// 천체 목록에서 계산 상태를 만듦
export function createNBody(
  bodies: Array<{ id: string; mu: number; r: Vec3; v: Vec3 }>,
  jd: number,
): NBody {
  // 질량 있는 천체가 앞에 오게 정렬 (원본을 바꾸지 않게 복사본을 정렬)
  const sorted = [...bodies].sort(
    (a, b) => (b.mu > 0 ? 1 : 0) - (a.mu > 0 ? 1 : 0),
  )
  const n = sorted.length
  const nb: NBody = {
    ids: sorted.map((b) => b.id),
    mu: new Float64Array(n),
    pos: new Float64Array(3 * n),
    vel: new Float64Array(3 * n),
    massiveCount: sorted.filter((b) => b.mu > 0).length,
    jd,
  }
  // 값을 배열에 채움. set(값들, 시작 위치)는 그 위치부터 써 넣습니다
  sorted.forEach((b, i) => {
    nb.mu[i] = b.mu
    nb.pos.set(b.r, 3 * i)
    nb.vel.set(b.v, 3 * i)
  })
  return nb
}

// 모든 천체가 받는 가속도를 acc에 채웁니다 (뉴턴 중력: a = Σ μ·r / |r|³)
function accelerations(nb: NBody, acc: Float64Array) {
  acc.fill(0)
  const n = nb.ids.length
  const m = nb.massiveCount
  const { pos, mu } = nb
  for (let i = 0; i < n; i++) {
    const xi = pos[3 * i]
    const yi = pos[3 * i + 1]
    const zi = pos[3 * i + 2]
    // 질량 있는 천체끼리는 (i, j) 쌍을 한 번만 계산해 양쪽에 더합니다 (작용·반작용).
    // 시험 입자(i ≥ m)는 질량 있는 천체 전부에게서 끌리기만 합니다
    for (let j = i < m ? i + 1 : 0; j < m; j++) {
      if (j === i) continue
      const dx = pos[3 * j] - xi
      const dy = pos[3 * j + 1] - yi
      const dz = pos[3 * j + 2] - zi
      // 거리의 제곱 (+ 연화)
      const r2 = dx * dx + dy * dy + dz * dz + SOFTENING2
      // 1 / 거리³
      const inv3 = 1 / (r2 * Math.sqrt(r2))
      acc[3 * i] += mu[j] * dx * inv3
      acc[3 * i + 1] += mu[j] * dy * inv3
      acc[3 * i + 2] += mu[j] * dz * inv3
      // 반대쪽 천체에도 같은 크기, 반대 방향으로
      if (i < m) {
        acc[3 * j] -= mu[i] * dx * inv3
        acc[3 * j + 1] -= mu[i] * dy * inv3
        acc[3 * j + 2] -= mu[i] * dz * inv3
      }
    }
  }
}

// 요시다 4차 심플렉틱 적분 계수.
// 심플렉틱 적분은 오래 계산해도 에너지가 한쪽으로 새지 않아 궤도가 서서히 커지거나 줄지 않습니다
const CBRT2 = Math.cbrt(2)
const W1 = 1 / (2 - CBRT2)
const W0 = -CBRT2 / (2 - CBRT2)
const C = [W1 / 2, (W0 + W1) / 2, (W0 + W1) / 2, W1 / 2]
const D = [W1, W0, W1]

// 가속도 배열을 매번 새로 만들지 않게 크기별로 하나씩 기억해 두고 다시 씁니다
const scratch = new Map<number, Float64Array>()
function accBuffer(size: number) {
  let buf = scratch.get(size)
  if (!buf) {
    buf = new Float64Array(size)
    scratch.set(size, buf)
  }
  return buf
}

/** dt(일)만큼 한 걸음. "위치 옮기기 → 가속도로 속도 고치기"를 계수를 바꿔 가며 네 번·세 번 번갈아 합니다 */
export function step(nb: NBody, dt: number) {
  const { pos, vel } = nb
  const acc = accBuffer(pos.length)
  for (let k = 0; k < 4; k++) {
    const c = C[k] * dt
    for (let i = 0; i < pos.length; i++) pos[i] += c * vel[i]
    if (k < 3) {
      accelerations(nb, acc)
      const d = D[k] * dt
      for (let i = 0; i < vel.length; i++) vel[i] += d * acc[i]
    }
  }
  nb.jd += dt
}

// id → 순서
export const indexOf = (nb: NBody, id: string) => nb.ids.indexOf(id)

/** 사라진 천체를 뺀 N체 버퍼 (없으면 그대로) */
export function withoutBodies(nb: NBody, gone: Set<string>): NBody {
  if (!nb.ids.some((id) => gone.has(id))) return nb
  const keep = nb.ids
    .map((id, i) => ({ id, i }))
    .filter(({ id }) => !gone.has(id))
    .map(({ id, i }) => ({
      id,
      mu: nb.mu[i],
      r: [nb.pos[3 * i], nb.pos[3 * i + 1], nb.pos[3 * i + 2]] as Vec3,
      v: [nb.vel[3 * i], nb.vel[3 * i + 1], nb.vel[3 * i + 2]] as Vec3,
    }))
  return createNBody(keep, nb.jd)
}

// 그 순서 천체의 위치·속도를 [x, y, z]로 꺼냄
export const positionOf = (nb: NBody, index: number): Vec3 => [
  nb.pos[3 * index],
  nb.pos[3 * index + 1],
  nb.pos[3 * index + 2],
]

export const velocityOf = (nb: NBody, index: number): Vec3 => [
  nb.vel[3 * index],
  nb.vel[3 * index + 1],
  nb.vel[3 * index + 2],
]

/** center 기준 상대 위치·속도 (행성을 "태양 기준"으로 볼 때) */
export function relativeState(
  nb: NBody,
  index: number,
  center: number,
): { r: Vec3; v: Vec3 } {
  const r = positionOf(nb, index)
  const v = velocityOf(nb, index)
  const rc = positionOf(nb, center)
  const vc = velocityOf(nb, center)
  return {
    r: [r[0] - rc[0], r[1] - rc[1], r[2] - rc[2]],
    v: [v[0] - vc[0], v[1] - vc[1], v[2] - vc[2]],
  }
}

/** 계 전체 에너지 (검사용). 운동 에너지와 위치 에너지의 합이 계산 내내 거의 그대로여야 적분이 맞는 것입니다 */
export function totalEnergy(nb: NBody): number {
  const n = nb.ids.length
  let kinetic = 0
  let potential = 0
  for (let i = 0; i < nb.massiveCount; i++) {
    const v = velocityOf(nb, i)
    kinetic += 0.5 * nb.mu[i] * (v[0] ** 2 + v[1] ** 2 + v[2] ** 2)
    for (let j = i + 1; j < nb.massiveCount; j++) {
      const a = positionOf(nb, i)
      const b = positionOf(nb, j)
      const r = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
      potential -= (nb.mu[i] * nb.mu[j]) / r
    }
  }
  return n > 0 ? kinetic + potential : 0
}
