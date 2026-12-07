/**
 * 태양의 진화 모형입니다. 태양 나이에 따른 광도·반지름·질량을 표로 두고 사이를 보간합니다.
 * 주계열성 → 준거성 → 적색 거성 → 수평 가지 → 점근 거성 가지 → 행성상 성운 → 백색 왜성 순서로 변합니다.
 */
import { clamp, interpolate } from '@/shared/lib'

/** 오늘(2026년)의 태양 나이 (십억 년). Gyr는 십억 년을 뜻하는 단위 */
export const SUN_AGE_NOW_GYR = 4.57
export const NOW_YEAR = 2026

// 연도 → 태양 나이
export const sunAgeGyr = (year: number) =>
  SUN_AGE_NOW_GYR + (year - NOW_YEAR) / 1e9

// 태양 나이 → 연도
export const yearAtSunAge = (ageGyr: number) =>
  NOW_YEAR + (ageGyr - SUN_AGE_NOW_GYR) * 1e9

/** 시뮬레이션이 끝나는 태양 나이 (백색 왜성이 식어 가는 중) */
export const MAX_SUN_AGE_GYR = 20
export const MAX_YEAR = yearAtSunAge(MAX_SUN_AGE_GYR)

// 진화 단계
export type SunStage =
  | 'main'
  | 'subgiant'
  | 'redGiant'
  | 'horizontalBranch'
  | 'agb'
  | 'planetaryNebula'
  | 'whiteDwarf'

/** 점근 거성 가지 끝 (행성상 성운이 시작되는 나이, 십억 년) */
const AGB_TIP_GYR = 12.365

/** 백색 왜성 냉각 (메스텔 냉각: L ∝ t^−1.4), 광도 L☉. 더는 핵융합을 하지 않고 남은 열로만 빛나 서서히 어두워집니다 */
const whiteDwarfLuminosity = (ageGyr: number) =>
  clamp(1e-3 * (ageGyr - AGB_TIP_GYR) ** -1.4, 2e-6, 100)

/**
 * 태양 진화 경로 [나이(십억 년), 광도(L☉), 반지름(R☉), 질량(M☉)].
 * Sackmann et al.(1993), Schröder & Smith(2008)의 값을 바탕으로 단순화했습니다.
 * 마지막 점은 냉각 곡선 위에 두어 표가 끝나는 곳에서 광도가 끊기지 않게 했습니다.
 */
const TRACK: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0.7, 0.89, 1],
  [1, 0.75, 0.9, 1],
  [2, 0.8, 0.92, 1],
  [3, 0.86, 0.95, 1],
  [4, 0.94, 0.98, 1],
  [4.57, 1, 1, 1],
  [5.57, 1.1, 1.04, 1],
  [6.57, 1.22, 1.09, 1],
  [7.57, 1.36, 1.15, 0.999],
  [8.57, 1.53, 1.23, 0.999],
  [9.57, 1.75, 1.35, 0.998],
  [10.4, 2, 1.48, 0.997],
  [10.9, 2.2, 1.6, 0.996],
  [11.4, 2.4, 1.9, 0.994],
  [11.6, 2.7, 2.3, 0.99],
  [11.8, 5, 4, 0.985],
  [11.95, 20, 10, 0.96],
  [12.05, 100, 30, 0.9],
  [12.12, 500, 90, 0.8],
  [12.15, 1200, 160, 0.72],
  [12.167, 2730, 256, 0.668],
  [12.1675, 41, 9.5, 0.668],
  [12.27, 44, 10.5, 0.668],
  [12.3, 110, 20, 0.66],
  [12.33, 500, 60, 0.63],
  [12.355, 2000, 120, 0.58],
  [AGB_TIP_GYR, 3000, 180, 0.54],
  [12.3651, 3500, 1, 0.54],
  [12.366, 1000, 0.05, 0.54],
  [12.367, whiteDwarfLuminosity(12.367), 0.0125, 0.54],
]

/** 질량이 줄기 시작하기 전 마지막 표 나이 (이때까지 질량 1) */
const FULL_MASS_AGE_GYR = 6.57

/**
 * FULL_MASS_AGE부터 나이 age까지 ∫ M(τ)² dτ (십억 년·M☉²).
 * 질량은 표에서 선형 보간하므로 구간마다 (m₀² + m₀m₁ + m₁²)/3 × Δτ로 정확히 적분하고,
 * 표가 끝난 뒤(백색 왜성)는 질량이 일정합니다.
 */
function massSquaredIntegral(ageGyr: number): number {
  let total = 0
  for (let i = 0; i < TRACK.length - 1; i++) {
    // 구조 분해에서 쉼표만 두면 그 자리를 건너뜁니다 (나이와 질량만 꺼냄)
    const [a0, , , m0] = TRACK[i]
    const [a1, , , m1] = TRACK[i + 1]
    // 질량이 줄기 전 구간은 건너뜀
    if (a1 <= FULL_MASS_AGE_GYR) continue
    // 구하려는 나이를 지났으면 끝
    if (a0 >= ageGyr) return total
    // 마지막 구간은 구하려는 나이까지만
    const end = Math.min(a1, ageGyr)
    const m = m0 + ((m1 - m0) * (end - a0)) / (a1 - a0)
    total += ((end - a0) * (m0 * m0 + m0 * m + m * m)) / 3
  }
  const [last, , , mLast] = TRACK[TRACK.length - 1]
  // 표가 끝난 뒤의 일정한 질량 구간
  if (ageGyr > last) total += (ageGyr - last) * mLast * mLast
  return total
}

/**
 * 공전 위상을 재는 시계 (소수 연도).
 * 태양이 천천히 질량을 잃으면 궤도는 a ∝ 1/M로 넓어지고 각운동량이 보존되어
 * 공전 각속도는 n ∝ M²로 느려집니다. 오늘 질량으로 공전한다고 보고 실제 시각 대신
 * ∫(M/M☉)² dt만큼 흐르는 시계로 위상을 계산합니다. 질량이 1인 동안은 실제 연도와 같습니다.
 */
export function orbitClockYear(year: number): number {
  const age = sunAgeGyr(year)
  if (age <= FULL_MASS_AGE_GYR) return year
  return yearAtSunAge(FULL_MASS_AGE_GYR) + massSquaredIntegral(age) * 1e9
}

/** 단계가 바뀌는 나이 (십억 년) */
export const STAGE_AGES = {
  subgiant: 10.9,
  redGiant: 11.6,
  heliumFlash: 12.167,
  agb: 12.27,
  agbTip: AGB_TIP_GYR,
  /** 행성상 성운은 실제로 수만 년이지만 보이도록 150만 년 동안 그림 */
  whiteDwarf: 12.3665,
} as const

// 어느 나이의 태양 상태
export interface SunState {
  ageGyr: number
  /** 광도 (L☉: 오늘 태양 = 1) */
  luminosity: number
  /** 반지름 (R☉) */
  radius: number
  /** 질량 (M☉) */
  mass: number
  /** 표면 온도 (K) */
  temperature: number
  stage: SunStage
}

// 표에서 [나이, 그 열의 값] 쌍만 뽑아 보간용 표를 만듦
const column = (index: 1 | 2 | 3) =>
  TRACK.map((row) => [row[0], row[index]] as const)
const L_TRACK = column(1)
const R_TRACK = column(2)
const M_TRACK = column(3)

// 나이 → 단계. 경계 나이를 차례로 비교
export function stageAt(ageGyr: number): SunStage {
  if (ageGyr < STAGE_AGES.subgiant) return 'main'
  if (ageGyr < STAGE_AGES.redGiant) return 'subgiant'
  if (ageGyr < STAGE_AGES.heliumFlash) return 'redGiant'
  if (ageGyr < STAGE_AGES.agb) return 'horizontalBranch'
  if (ageGyr < STAGE_AGES.agbTip) return 'agb'
  if (ageGyr < STAGE_AGES.whiteDwarf) return 'planetaryNebula'
  return 'whiteDwarf'
}

/** 나이에 따른 태양의 광도·반지름·질량·온도 */
export function sunAt(ageGyr: number): SunState {
  const last = TRACK[TRACK.length - 1][0]
  let luminosity: number
  let radius: number
  let mass: number
  // 표 안이면 보간. 광도·반지름은 몇천 배씩 변하므로 로그 보간, 질량은 선형 보간
  if (ageGyr <= last) {
    luminosity = interpolate(L_TRACK, ageGyr, 'log')
    radius = interpolate(R_TRACK, ageGyr, 'log')
    mass = interpolate(M_TRACK, ageGyr)
    // 표가 끝난 뒤는 식어 가는 백색 왜성
  } else {
    luminosity = whiteDwarfLuminosity(ageGyr)
    radius = 0.0125
    mass = 0.54
  }
  // 슈테판–볼츠만 법칙: L ∝ R²T⁴ 이므로 T ∝ (L/R²)^¼. 5772K는 오늘 태양의 표면 온도
  const temperature = 5772 * (luminosity / radius ** 2) ** 0.25
  return {
    ageGyr,
    luminosity,
    radius,
    mass,
    temperature,
    stage: stageAt(ageGyr),
  }
}

/**
 * 흑체 색 근사 (Tanner Helland). 1,000K~40,000K → 0~1 RGB.
 * 온도에 따라 붉은색(차가움)에서 흰색, 푸른색(뜨거움)으로 바뀌는 별빛 색을 구합니다
 */
export function blackbodyColor(kelvin: number): [number, number, number] {
  const t = clamp(kelvin, 1000, 40000) / 100
  let r: number
  let g: number
  let b: number
  if (t <= 66) {
    r = 255
    g = 99.4708025861 * Math.log(t) - 161.1195681661
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307
  } else {
    r = 329.698727446 * (t - 60) ** -0.1332047592
    g = 288.1221695283 * (t - 60) ** -0.0755148492
    b = 255
  }
  return [
    clamp(r, 0, 255) / 255,
    clamp(g, 0, 255) / 255,
    clamp(b, 0, 255) / 255,
  ]
}

/** 지금부터 볼 만한 태양의 앞날 (태양의 미래 탭의 이정표) */
export const SUN_MILESTONES = [
  { id: 'now', ageGyr: SUN_AGE_NOW_GYR },
  { id: 'oceans', ageGyr: 5.6 },
  { id: 'msEnd', ageGyr: STAGE_AGES.subgiant },
  { id: 'redGiant', ageGyr: 12.0 },
  { id: 'tip', ageGyr: 12.1665 },
  { id: 'agb', ageGyr: 12.36 },
  { id: 'nebula', ageGyr: 12.3658 },
  { id: 'whiteDwarf', ageGyr: 13.5 },
] as const

// 이정표 id들의 유니언. 배열에서 타입을 뽑아내 목록과 타입이 늘 같게 합니다
export type SunMilestoneId = (typeof SUN_MILESTONES)[number]['id']
