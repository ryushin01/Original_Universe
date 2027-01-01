/**
 * 아래쪽 거리 눈금 아홉 개와 슬라이더 위치 계산입니다.
 * 눈금 사이는 거리의 로그로 이어져, 손잡이·눈금·굴리기가 같은 값을 가리킵니다.
 */
import { clamp, lerp } from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import type { Text } from '@/shared/i18n'
import { both } from '@/shared/i18n'

export interface Stop {
  id: string
  label: Text
  /** 보는 거리(파섹) */
  distance: number
  /** 바라볼 곳. 없으면 태양 */
  target?: Vec3
}

/** 30억 광년 눈금의 자리(처음 화면도 여기서 시작) */
export const START = {
  distance: 3e9 / 3.26156,
  target: [-6e7, -5e6, 5e7] satisfies Vec3,
  az: 2.2,
  el: 0.35,
}

export const STOPS: readonly Stop[] = [
  { id: 'sun', label: both('태양', 'The Sun'), distance: 6e-4 },
  { id: 'stars', label: both('가까운 별', 'Nearest stars'), distance: 6 },
  { id: 'local', label: both('우리 이웃', 'Our neighbourhood'), distance: 400 },
  { id: 'galaxy', label: both('우리 은하', 'The Milky Way'), distance: 7e4 },
  {
    id: 'group',
    label: both('국부 은하군', 'Local Group'),
    distance: 2.6e6,
    target: [2.8e5, 5e4, 2.5e5],
  },
  {
    id: 'near',
    label: both('가까운 은하', 'Nearby galaxies'),
    distance: 2.6e7,
  },
  { id: 'super', label: both('초은하단', 'Superclusters'), distance: 3.2e8 },
  {
    id: 'billions',
    label: both('30억 광년', '3 billion light years'),
    distance: START.distance,
    target: START.target,
  },
  { id: 'edge', label: both('우주의 끝', 'The edge'), distance: 4.2e10 },
]

const LOGS = STOPS.map((stop) => Math.log(stop.distance))

/** 거리 → 슬라이더 위치(0~8, 소수는 눈금 사이) */
export function positionOf(distance: number): number {
  const value = Math.log(Math.max(distance, 1e-9))
  if (value <= LOGS[0]) return 0
  const next = LOGS.findIndex((edge) => value < edge)
  if (next < 0) return LOGS.length - 1
  return next - 1 + (value - LOGS[next - 1]) / (LOGS[next] - LOGS[next - 1])
}

/** 슬라이더 위치 → 거리 */
export function distanceAt(position: number): number {
  const at = clamp(position, 0, LOGS.length - 1)
  const i = Math.min(LOGS.length - 2, Math.floor(at))
  return Math.exp(lerp(LOGS[i], LOGS[i + 1], at - i))
}

/** 슬라이더 위치 → 바라볼 곳. 눈금 사이에서는 두 눈금의 자리를 거리 비율로 섞어 손잡이를 끄는 동안 화면이 튀지 않음 */
export function targetAt(position: number): Vec3 {
  const at = clamp(position, 0, LOGS.length - 1)
  const i = Math.min(LOGS.length - 2, Math.floor(at))
  const a = STOPS[i].target ?? [0, 0, 0]
  const b = STOPS[i + 1].target ?? [0, 0, 0]
  // 끝으로 갈수록 거리가 크게 늘어나므로 바라볼 곳도 거리와 함께 로그로 옮김
  const d = distanceAt(at)
  const span = STOPS[i + 1].distance - STOPS[i].distance
  const t = clamp((d - STOPS[i].distance) / span, 0, 1)
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}
