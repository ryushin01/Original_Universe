/**
 * 드레이크 방정식: 우리 은하에서 지금 전파로 교신할 수 있는 문명의 수를 어림합니다.
 * N = R* · fp · ne · fl · fi · fc · L
 * 값 하나하나가 아직 잘 모르는 것이라(특히 fl·fi·fc·L) 정답을 내는 식이 아니라,
 * "무엇을 알아야 하는지"를 보여 주는 식입니다. 화면은 건설 탭의 드레이크 계산기입니다.
 */
import type { Text } from '@/shared/i18n'
import { both } from '@/shared/i18n'

/** 드레이크 방정식의 일곱 값 */
export interface DrakeInput {
  /** R*: 우리 은하에서 한 해에 태어나는 별의 수 */
  starFormation: number
  /** fp: 행성을 가진 별의 비율 (0~1) */
  planetFraction: number
  /** ne: 행성을 가진 별 하나에 생명이 살 수 있는 행성의 수 */
  habitablePerSystem: number
  /** fl: 그런 행성에서 생명이 실제로 생기는 비율 (0~1) */
  lifeFraction: number
  /** fi: 생명이 지성으로 자라는 비율 (0~1) */
  intelligenceFraction: number
  /** fc: 지성이 우주로 신호를 보내는 기술에 이르는 비율 (0~1) */
  communicationFraction: number
  /** L: 신호를 보내는 문명이 이어지는 햇수 */
  lifetimeYears: number
}

/** 미리 정한 가정 */
export type DrakePresetId = 'drake1961' | 'cautious'

export const DRAKE_PRESETS: Record<DrakePresetId, DrakeInput> = {
  // 1961년 그린뱅크 회의에서 드레이크가 쓴 값 (N ≈ 10)
  drake1961: {
    starFormation: 10,
    planetFraction: 0.5,
    habitablePerSystem: 2,
    lifeFraction: 1,
    intelligenceFraction: 0.01,
    communicationFraction: 0.01,
    lifetimeYears: 10_000,
  },
  // 지금 관측(별 탄생률 약 1.5개/년, 거의 모든 별에 행성)에 생명·지성은 드물다고 본 값
  cautious: {
    starFormation: 1.5,
    planetFraction: 1,
    habitablePerSystem: 0.2,
    lifeFraction: 0.1,
    intelligenceFraction: 0.01,
    communicationFraction: 0.1,
    lifetimeYears: 1_000,
  },
}

/** 가정의 이름 */
export const DRAKE_PRESET_NAME: Record<DrakePresetId, Text> = {
  drake1961: both('1961년 드레이크', 'Drake 1961'),
  cautious: both('보수적인 값', 'Cautious'),
}

/** 일곱 값을 모두 곱함: 지금 교신할 수 있는 문명의 수 */
export const drakeCount = (d: DrakeInput) =>
  d.starFormation *
  d.planetFraction *
  d.habitablePerSystem *
  d.lifeFraction *
  d.intelligenceFraction *
  d.communicationFraction *
  d.lifetimeYears

/** 우리 은하 원반의 반지름 (광년) */
const DISK_RADIUS_LY = 50_000

/**
 * 문명 n곳이 은하 원반에 고르게 흩어져 있을 때 가장 가까운 이웃까지의 평균 거리 (광년).
 * 원반은 두께(약 1,000광년)보다 훨씬 넓으므로 평면으로 보고, 한 곳이 차지하는 넓이의 제곱근으로 어림합니다.
 * 우리 말고 다른 문명이 없으면(n ≤ 1) null
 */
export function nearestNeighbourLy(n: number): number | null {
  if (n <= 1) return null
  return Math.sqrt((Math.PI * DISK_RADIUS_LY ** 2) / n)
}
