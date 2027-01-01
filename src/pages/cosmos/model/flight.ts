/**
 * 한 곳에서 다른 곳으로 날아가는 길입니다.
 * van Wijk & Nuij(2003)의 "부드럽고 빠른 확대·이동" 식으로, 멀리 있는 곳은 먼저 물러났다가 다가갑니다.
 */

/** 확대와 이동을 섞는 정도 (클수록 더 많이 물러남) */
const RHO = 1.25
/** 처음과 끝에서 속도를 올리고 내리는 구간의 비율 */
const RAMP = 0.34

/** 길 위의 한 점: 보는 거리와, 출발지(from) 또는 도착지에서 잰 이동 비율 */
export interface FlightPoint {
  distance: number
  share: number
  /** true면 share가 출발지에서, false면 도착지에서 잰 값 (가까운 쪽에서 재야 오차가 작음) */
  fromStart: boolean
}

export interface FlightPath {
  length: number
  at: (s: number) => FlightPoint
}

/** 보는 거리 a에서 b로, 바라보는 곳이 gap만큼 떨어졌을 때의 길 */
export function flightPath(a: number, b: number, gap: number): FlightPath {
  // 바라보는 곳이 사실상 같으면 거리만 로그로 바꿈
  if (gap < 1e-7 * Math.min(a, b)) {
    const k = Math.log(b / a)
    const length = Math.abs(k) / RHO
    return {
      length,
      at: (s) => {
        const t = length ? s / length : 1
        return { distance: a * Math.exp(k * t), share: 1 - t, fromStart: false }
      },
    }
  }
  const r2 = RHO * RHO
  const r4 = r2 * r2
  const r0 = -Math.asinh((b * b - a * a + r4 * gap * gap) / (2 * a * r2 * gap))
  const r1 = -Math.asinh((b * b - a * a - r4 * gap * gap) / (2 * b * r2 * gap))
  const length = (r1 - r0) / RHO
  return {
    length,
    at: (s) => {
      const gone = RHO * s
      const left = RHO * (length - s)
      // cosh·sinh는 멀리서 재면 오차가 커지므로 가까운 쪽 끝에서 잼
      return gone < left
        ? {
            distance: (a * Math.cosh(r0)) / Math.cosh(gone + r0),
            share: ((a / r2) * Math.sinh(gone)) / Math.cosh(gone + r0) / gap,
            fromStart: true,
          }
        : {
            distance: (b * Math.cosh(r1)) / Math.cosh(left - r1),
            share: ((b / r2) * Math.sinh(left)) / Math.cosh(left - r1) / gap,
            fromStart: false,
          }
    },
  }
}

/** 날아가는 데 걸리는 시간(초). 길이 길수록, 크게 돌수록 오래 */
export const flightSeconds = (path: FlightPath, turn: number) =>
  Math.min(10, Math.max(1.8, 1.5 + 0.26 * path.length, 1.3 * Math.abs(turn)))

/** 서서히 빨라졌다가 고르게 가고 서서히 느려지는 진행 정도 (0~1) */
export function cruise(t: number): number {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const ramp = (x: number) => x ** 3 - x ** 4 / 2
  const top = 1 - RAMP
  if (t < RAMP) return (RAMP * ramp(t / RAMP)) / top
  if (t > top) return 1 - (RAMP * ramp((1 - t) / RAMP)) / top
  return (t - RAMP / 2) / top
}
