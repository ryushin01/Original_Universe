/**
 * 평탄한 ΛCDM 우주 (Planck 2018에 가까운 값, 복사는 무시).
 * 시간은 십억 년(Gyr), 거리는 백만 광년(Mly).
 *
 * ΛCDM은 지금의 표준 우주 모형으로, 우주가 물질(Ωm)과 암흑 에너지(ΩΛ)로 이루어져 있다고 봅니다.
 * 이 식들로 "우주 나이가 얼마일 때 우주가 얼마나 컸고 구조가 얼마나 자랐는가"를 구합니다.
 */
// 허블 상수 (km/s/Mpc), 물질 비율, 암흑 에너지 비율
export const H0 = 67.7
export const OMEGA_M = 0.31
export const OMEGA_L = 0.69
/** 허블 시간 1/H₀ (Gyr) */
export const HUBBLE_TIME = 977.8 / H0

/** 나이 t(Gyr)일 때 척도 인자 a (오늘 = 1). 우주의 크기가 오늘의 몇 배였는지입니다 */
export function scaleFactor(tGyr: number): number {
  const x = 1.5 * Math.sqrt(OMEGA_L) * (tGyr / HUBBLE_TIME)
  return (OMEGA_M / OMEGA_L) ** (1 / 3) * Math.sinh(x) ** (2 / 3)
}

/** 척도 인자 a일 때 우주 나이 (Gyr). 위 식을 거꾸로 푼 것 */
export function ageAt(a: number): number {
  return (
    (2 / (3 * Math.sqrt(OMEGA_L))) *
    HUBBLE_TIME *
    Math.asinh(Math.sqrt(OMEGA_L / OMEGA_M) * a ** 1.5)
  )
}

/** 오늘의 우주 나이 (약 138억 년) */
export const AGE_NOW = ageAt(1)

// 적색 편이 z: 그때 나온 빛의 파장이 오늘까지 (1 + z)배로 늘어남
export const redshift = (a: number) => 1 / a - 1

/**
 * 선형 성장 인자 (평탄 ΛCDM의 적분 해, Heath 1977), 오늘 = 1.
 * D(a) = (5Ωm/2)·E(a)·∫₀ᵃ da'/(a'E(a'))³, E(a) = √(Ωm a⁻³ + ΩΛ).
 * 초기에는 D ≈ a로 자라고, 암흑 에너지가 지배하는 먼 미래에는 일정한 값에 다가갑니다.
 * (Carroll·Press·Turner 근사식은 a가 커지면 오히려 줄어들어 미래에 쓸 수 없음)
 */
function growthRaw(a: number): number {
  // 적분 변수를 ln a'로 바꿔 계산: ∫ f da' = ∫ f·a' d(ln a'),  f = a'^1.5 / (Ωm + ΩΛ a'³)^1.5
  const lo = Math.log(1e-4)
  const hi = Math.log(a)
  // 구간을 400칸으로 나눔
  const n = 400
  const h = (hi - lo) / n
  let sum = 0
  for (let k = 0; k <= n; k++) {
    const x = Math.exp(lo + k * h)
    const value = x ** 2.5 / (OMEGA_M + OMEGA_L * x ** 3) ** 1.5
    // 심프슨 공식: 양 끝은 1, 홀수 번째는 4, 짝수 번째는 2를 곱해 더함 (사다리꼴보다 정확)
    sum += value * (k === 0 || k === n ? 1 : k % 2 ? 4 : 2)
  }
  const integral = (sum * h) / 3
  const e = Math.sqrt(OMEGA_M / a ** 3 + OMEGA_L)
  return 2.5 * OMEGA_M * e * integral
}
// 오늘의 값으로 나눠 "오늘 = 1"이 되게 함
const GROWTH_NOW = growthRaw(1)
export const growth = (a: number) => growthRaw(a) / GROWTH_NOW

/** 시뮬레이션 연도 → 우주 나이 (Gyr) */
export const cosmicAgeAtYear = (year: number) => AGE_NOW + (year - 2026) / 1e9
