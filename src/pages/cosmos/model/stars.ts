/** 별의 색과, 잰 값이 있으면 그 값으로 없으면 색·밝기로 어림한 물리값(온도·밝기·크기·수명·생명 가능 지대)입니다 */
import { both } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'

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
  /** 천문학자가 잰 값인지 */
  measured: boolean
}

/** 이름난 별을 잰 값: 표면 온도(K), 반지름, 밝기(태양의 배수). 논문마다 조금씩 달라 반올림함 */
const MEASURED: Record<string, readonly [number, number, number]> = {
  Sun: [5772, 1, 1],
  Sirius: [9845, 1.71, 24.7],
  Canopus: [7400, 73, 10700],
  'Rigil Kentaurus': [5790, 1.22, 1.52],
  Arcturus: [4286, 25.4, 170],
  Vega: [9600, 2.6, 47],
  Capella: [4970, 12, 79],
  Rigel: [12100, 79, 120000],
  Procyon: [6530, 2.05, 6.9],
  Betelgeuse: [3600, 760, 90000],
  Altair: [7700, 1.8, 10.6],
  Aldebaran: [3900, 45, 440],
  Antares: [3660, 680, 76000],
  Spica: [25300, 7.5, 20500],
  Pollux: [4810, 9.1, 33],
  Fomalhaut: [8590, 1.84, 16.6],
  Deneb: [8500, 203, 196000],
  Regulus: [12000, 3.8, 340],
  Polaris: [6015, 46, 1260],
  Bellatrix: [21800, 5.8, 9200],
  Dubhe: [4650, 17, 320],
  Hamal: [4480, 14.9, 91],
  Alpheratz: [13800, 2.7, 240],
  Algol: [13000, 2.7, 182],
  "Barnard's Star": [3195, 0.187, 0.0036],
  'Proxima Centauri': [2992, 0.154, 0.00157],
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
  return derive(temperature, luminosity, radius, spectrum, false)
}

/** 온도·밝기·반지름에서 질량·수명·생명 가능 지대를 이끌어 냄 */
function derive(
  temperature: number,
  luminosity: number,
  radius: number,
  spectrum: string,
  measured: boolean,
  weighed?: number,
): StarFacts {
  // 반지름을 쟀으면 그것으로만 가름 (프로키온처럼 IV-V형인 별을 거성으로 부르지 않게)
  const giant = measured
    ? radius > 6
    : /(III|II|Ia|Ib|IV)/.test(spectrum) || radius > 8
  const mass =
    weighed ??
    (giant
      ? undefined
      : luminosity < 0.033
        ? (luminosity / 0.23) ** (1 / 2.3)
        : luminosity ** (1 / 3.5))
  return {
    temperature,
    luminosity,
    radius,
    mass,
    life: giant || !mass ? undefined : 10 * mass ** -2.5,
    giant,
    // Kopparapu 등(2014)의 안쪽(폭주 온실)·바깥쪽(최대 온실) 기준을 태양 온도에서의 값으로 어림
    habitable: [Math.sqrt(luminosity / 1.107), Math.sqrt(luminosity / 0.356)],
    earthHere: 254.9 * luminosity ** 0.25 + 33 - 273.15,
    measured,
  }
}

interface StarLike {
  name: Text
  M?: number
  ci?: number
  spectrum?: string
}

/**
 * 별 하나의 물리값. 이름난 별의 잰 값 → 외계 행성 목록에 적힌 잰 값 → 색·밝기로 어림한 값 차례
 * @param row 외계 행성 목록의 온도(K)·반지름·밝기·질량. 모르는 값은 0
 */
export function factsOf(
  star: StarLike,
  row?: readonly [number, number, number, number],
): StarFacts {
  const guess = starFacts(star.M ?? 4.8, star.ci ?? 0.65, star.spectrum)
  const known = MEASURED[star.name.en]
  const [T, R, L, mass] = known ? [...known, 0] : (row ?? [0, 0, 0, 0])
  // 온도와 반지름을 모두 잰 것만 잰 값으로 침
  if (!T || !R) return guess
  return derive(
    T,
    L || R ** 2 * (T / 5772) ** 4,
    R,
    star.spectrum ?? '',
    true,
    mass || undefined,
  )
}

/** 별의 종류로 본 우주 날씨: 얼마나 자주, 얼마나 세게 타오르는지 */
export function activityOf({ temperature, giant }: StarFacts): Text {
  if (giant)
    return temperature < 5200
      ? both(
          '부풀어 오른 늙은 별입니다. 불꽃은 드물지만 느리고 짙은 바람으로 제 몸을 조금씩 흘려보냅니다.',
          'A swollen old star. It rarely flares, but sheds itself slowly in a thick, lazy wind.',
        )
      : both(
          '크고 뜨거운 별입니다. 센 자외선과 빠른 바람이 둘레의 기체를 쓸어냅니다.',
          'Big and hot. Its ultraviolet light and fast wind sweep away the gas around it.',
        )
  if (temperature > 10000)
    return both(
      '자외선이 아주 세고, 초속 수백~수천 km의 바람이 붑니다. 가까운 행성은 공기를 지키지 못합니다.',
      'Fierce ultraviolet light, and a wind of hundreds to thousands of kilometres a second. A planet close by could not keep its air.',
    )
  if (temperature > 7300)
    return both(
      '겉이 잔잔해 불꽃이 드뭅니다. 대신 자외선이 태양보다 훨씬 셉니다.',
      'Calm on the surface and slow to flare, but with far more ultraviolet light than the Sun.',
    )
  if (temperature > 6000)
    return both(
      '태양보다 조금 뜨겁고 자외선이 셉니다. 불꽃은 태양과 비슷하거나 더 잔잔합니다.',
      'A little hotter than the Sun, with more ultraviolet light. Its flares are like the Sun’s, or gentler.',
    )
  if (temperature > 5200)
    return both(
      '태양과 닮았습니다. 흑점과 불꽃이 여러 해를 주기로 늘었다 줄고, 때로 폭풍이 행성의 자기장을 흔듭니다.',
      'Much like the Sun: spots and flares come and go over the years, and now and then a storm shakes the magnetic field of a planet.',
    )
  if (temperature > 3900)
    return both(
      '태양보다 조용하고 오래 사는 별입니다. 젊을 때만 불꽃이 잦습니다.',
      'Quieter than the Sun, and longer lived. Only young ones flare often.',
    )
  return both(
    '작지만 사나운 별입니다. 태양보다 센 불꽃이 자주 일고, 생명 가능 지대가 가까워 행성이 그대로 맞습니다.',
    'Small but wild. Flares stronger than the Sun’s are common, and its habitable zone is so close that planets take them head on.',
  )
}
