/** 별의 색과, 색·밝기로 어림한 물리값(온도·밝기·크기·수명·생명 가능 지대)입니다 */

/** B−V 색지수 → 표면 온도(K). Ballesteros(2012) */
export const temperatureOf = (ci: number) =>
  4600 * (1 / (0.92 * ci + 1.7) + 1 / (0.92 * ci + 0.62))

/** 온도 → 화면색(0~1). 흑체 색을 어림하고 살짝 흰 쪽으로 */
export function starColor(ci: number): [number, number, number] {
  const t = temperatureOf(ci) / 100
  const limit = (v: number) => Math.min(255, Math.max(0, v))
  const r = t <= 66 ? 255 : limit(329.7 * (t - 60) ** -0.1332)
  const g = limit(
    t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -0.0755,
  )
  const b =
    t >= 66 ? 255 : t <= 19 ? 0 : limit(138.52 * Math.log(t - 10) - 305.04)
  const mean = (r + g + b) / 3
  const soft = (v: number) => (mean + (v - mean) * 0.92) / 255
  return [soft(r), soft(g), soft(b)]
}

export interface StarFacts {
  temperature: number
  /** 태양의 배수 */
  luminosity: number
  radius: number
  /** 주계열일 때만. 거성이면 없음 */
  mass?: number
  /** 주계열 수명(십억 년) */
  life?: number
  giant: boolean
  /** 생명 가능 지대(AU) */
  habitable: [number, number]
  /** 지구를 1 AU에 두었을 때의 평균 기온(°C) */
  earthHere: number
}

/** 온도 → 복사 보정. Flower(1996), 계수는 Torres(2010)가 바로잡은 값 */
function bolometricCorrection(temperature: number): number {
  const x = Math.log10(temperature)
  const sum = (c: readonly number[]) =>
    c.reduce((out, k, i) => out + k * x ** i, 0)
  if (x < 3.7)
    return sum([
      -19053.7291496456, 15514.4866764412, -4212.78819301717, 381.476328422343,
    ])
  if (x < 3.9)
    return sum([
      -37051.0203809015, 38567.2629965804, -15065.1486316025, 2617.24637119416,
      -170.623810323864,
    ])
  return sum([
    -118115.450538963, 137145.973583929, -63623.3812100225, 14741.2923562646,
    -1705.87278406872, 78.873172180499,
  ])
}

export function starFacts(
  absolute: number,
  ci: number,
  spectrum = '',
): StarFacts {
  const temperature = temperatureOf(ci)
  const luminosity =
    10 **
    ((4.74 - absolute - bolometricCorrection(Math.max(3000, temperature))) /
      2.5)
  const radius = Math.sqrt(luminosity) / (temperature / 5772) ** 2
  const giant = /(III|II|Ia|Ib|IV)/.test(spectrum) || radius > 8
  const mass = giant
    ? undefined
    : luminosity < 0.033
      ? (luminosity / 0.23) ** (1 / 2.3)
      : luminosity ** (1 / 3.5)
  return {
    temperature,
    luminosity,
    radius,
    mass,
    life: mass && 10 * mass ** -2.5,
    giant,
    // Kopparapu 등(2014)의 안쪽(폭주 온실)·바깥쪽(최대 온실) 기준을 태양 온도에서의 값으로 어림
    habitable: [Math.sqrt(luminosity / 1.107), Math.sqrt(luminosity / 0.356)],
    earthHere: 254.9 * luminosity ** 0.25 + 33 - 273.15,
  }
}
