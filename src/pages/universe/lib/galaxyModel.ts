/**
 * 은하 모양을 점(별) 구름으로 만드는 생성기입니다. 3D 장면이 이 점들을 그대로 GPU에 올려 그립니다.
 * 시드 난수를 써서 볼 때마다 같은 은하가 나옵니다.
 */
import { gaussian, seededRandom } from '@/shared/lib'

// 점 구름: 점마다 위치(x, y, z)·색(r, g, b)·크기. GPU에 그대로 넘기려고 Float32Array에 이어 붙여 둡니다
export interface ParticleCloud {
  positions: Float32Array
  colors: Float32Array
  sizes: Float32Array
  count: number
}

/**
 * 막대 나선 은하 모형 (단위: 천 광년, 장면 좌표: 은하면 = XZ, 위 = Y).
 * 막대와 팽대부, 대수 나선팔 4개(피치각 12°), 얇은 원반, 태양이 있는 오리온 돌출부.
 */
export function makeSpiralGalaxy(options: {
  count: number
  seed: number
  radius: number
  /** 막대 방향 (라디안) */
  barAngle?: number
  palette?: 'milkyWay' | 'warm' | 'cool'
  spur?: boolean
}): ParticleCloud {
  const { count, radius } = options
  const random = seededRandom(options.seed)
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  // 나선팔의 피치각(팔이 감긴 정도)과 대수 나선의 계수
  const pitch = (12 * Math.PI) / 180
  const k = 1 / Math.tan(pitch)
  // 나선팔이 시작하는 반지름
  const r0 = radius * 0.24
  const bar = options.barAngle ?? 0.47
  // 은하 전체의 색조 (따뜻한 색, 차가운 색, 기본)
  const tint =
    options.palette === 'warm'
      ? [1.0, 0.86, 0.7]
      : options.palette === 'cool'
        ? [0.75, 0.85, 1.0]
        : [0.9, 0.93, 1.0]
  // 별 하나씩: 난수 u로 어느 성분에 속할지 정합니다 (막대 18%, 나선팔 70%, 돌출부, 나머지 원반)
  for (let i = 0; i < count; i++) {
    const u = random()
    let x: number
    let y: number
    let z: number
    // 젊은 별의 정도 (0~1). 클수록 푸르고 밝게
    let young = 0
    // 막대와 팽대부: 늙은 노란 별. 막대 방향으로 길쭉한 가우스 분포
    if (u < 0.18) {
      const along = gaussian(random) * radius * 0.16
      const across = gaussian(random) * radius * 0.06
      x = along * Math.cos(bar) - across * Math.sin(bar)
      z = along * Math.sin(bar) + across * Math.cos(bar)
      y = gaussian(random) * radius * 0.045
      // 나선팔 4개
    } else if (u < 0.88) {
      const arm = Math.floor(random() * 4)
      // 중심에서의 거리: 지수 분포
      const r = r0 + (-Math.log(1 - random() * 0.95) / 2.6) * radius
      // 너무 멀리 나간 별은 버리고 다시 뽑음 (i를 되돌림)
      if (r > radius * 1.05) {
        i--
        continue
      }
      // 대수 나선: 각이 log(r)에 비례. 팔마다 90도씩 돌려 놓음
      const theta = Math.log(r / r0) * k + (arm * Math.PI) / 2 + bar
      // 팔의 폭 (바깥으로 갈수록 넓어짐)
      const spread = radius * (0.018 + 0.012 * random()) * (1 + r / radius)
      x = r * Math.cos(theta) + gaussian(random) * spread
      z = r * Math.sin(theta) + gaussian(random) * spread
      y = gaussian(random) * radius * 0.012
      // 팔 한가운데일수록 젊은 별이 많음
      young =
        Math.exp(-((gaussian(random) * 0.7) ** 2)) * (arm % 2 === 0 ? 1 : 0.7)
      // 오리온 돌출부 (태양 근처): 폭 약 3,500광년, 길이 약 1만 광년.
      // 너무 좁고 촘촘하면 태양 옆의 흰 줄기처럼 보이므로 나선팔과 비슷한 밀도로
    } else if (u < 0.895 && options.spur) {
      const t = random()
      const theta = Math.PI + 0.05 + t * 0.35
      const r = radius * (0.5 + t * 0.06) + gaussian(random) * radius * 0.03
      x = r * Math.cos(theta) + gaussian(random) * radius * 0.012
      z = -r * Math.sin(theta) * 0.98
      y = gaussian(random) * radius * 0.012
      young = 0.8
      // 팔 사이 원반
    } else {
      const r = (-Math.log(1 - random() * 0.97) / 3) * radius
      const theta = random() * Math.PI * 2
      x = r * Math.cos(theta)
      z = r * Math.sin(theta)
      y = gaussian(random) * radius * 0.02
    }
    positions.set([x, y, z], i * 3)
    // 색: 늙은 별(노랑)과 젊은 별(파랑)을 섞고, 드물게 분홍빛 전리 수소 영역(H II)
    const old = [1.0, 0.82, 0.58]
    const blue = [0.62, 0.78, 1.0]
    const pink = [1.0, 0.45, 0.62]
    const hii = young > 0.85 && random() < 0.08
    const c = hii ? pink : old.map((v, j) => v + (blue[j] - v) * young)
    // 밝기: 무작위에 젊은 별은 더 밝게
    const brightness = (0.4 + random() * 0.6) * (young > 0.3 ? 1.35 : 0.85)
    colors.set(
      [
        c[0] * tint[0] * brightness,
        c[1] * tint[1] * brightness,
        c[2] * tint[2] * brightness,
      ],
      i * 3,
    )
    // 크기: 대부분 작고 드물게 큰 별 (난수의 4제곱)
    sizes[i] = (hii ? 2.4 : 1) * (0.6 + random() ** 4 * 2.4)
  }
  return { positions, colors, sizes, count }
}

/** 불규칙·왜소 은하: 덩어리진 구름 */
export function makeBlob(
  count: number,
  seed: number,
  radius: number,
  color: [number, number, number],
  flatten = 0.5,
): ParticleCloud {
  const random = seededRandom(seed)
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  // 덩어리 다섯 개의 중심. Array.from({ length: n }, 함수)는 길이 n인 배열을 함수로 채웁니다
  const clumps = Array.from({ length: 5 }, () => [
    gaussian(random) * radius * 0.4,
    gaussian(random) * radius * 0.2 * flatten,
    gaussian(random) * radius * 0.4,
  ])
  // 별마다 덩어리 하나를 골라 그 둘레에 흩뿌림
  for (let i = 0; i < count; i++) {
    const c = clumps[Math.floor(random() * clumps.length)]
    positions.set(
      [
        c[0] + gaussian(random) * radius * 0.35,
        c[1] + gaussian(random) * radius * 0.18 * flatten,
        c[2] + gaussian(random) * radius * 0.35,
      ],
      i * 3,
    )
    const b = 0.5 + random() * 0.5
    colors.set([color[0] * b, color[1] * b, color[2] * b], i * 3)
    sizes[i] = 0.6 + random() ** 3 * 2
  }
  return { positions, colors, sizes, count }
}
