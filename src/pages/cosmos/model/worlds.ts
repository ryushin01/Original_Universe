/**
 * 다른 별의 행성: NASA 외계 행성 목록의 값으로 종류와 날씨를 어림합니다.
 * 기온은 공기가 없다고 보고 셈한 평형 온도라, 실제 땅은 공기에 따라 더 뜨거울 수 있습니다.
 */
import { both } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'

/** 파일에 적힌 행성 한 줄. 모르는 값은 0 */
type Row = [
  name: string,
  au: number,
  days: number,
  radius: number,
  mass: number,
  kelvin: number,
  eccentricity: number,
  method: string,
  year: number,
]
export interface SystemRow {
  /** 표면 온도(K), 반지름·밝기·질량(태양의 배수) */
  star: [number, number, number, number]
  planets: Row[]
}

export type WorldKind = 'rocky' | 'small' | 'ice' | 'giant' | 'unknown'
export interface World {
  name: string
  kind: WorldKind
  au?: number
  days?: number
  radius?: number
  mass?: number
  /** 평형 온도(°C) */
  celsius?: number
  /** 궤도의 평균 거리가 생명 가능 지대 안에 있음 */
  habitable: boolean
  weather: Text
  method: string
  year: number
}

export const WORLD_KINDS: Record<WorldKind, Text> = {
  rocky: both('암석 행성', 'Rocky planet'),
  small: both('미니 해왕성', 'Sub-Neptune'),
  ice: both('해왕성 같은 행성', 'Neptune-like planet'),
  giant: both('가스 행성', 'Gas giant'),
  unknown: both('크기를 모름', 'Size unknown'),
}

/** 발견 방법의 우리말 이름 */
const METHODS: Record<string, string> = {
  Transit: '별 앞을 지날 때 어두워지는 것으로',
  'Radial Velocity': '별이 흔들리는 것으로',
  Microlensing: '중력이 빛을 모으는 것으로',
  Imaging: '직접 찍은 사진으로',
  'Transit Timing Variations': '이웃 행성의 지나는 때가 어긋나는 것으로',
  'Eclipse Timing Variations': '두 별이 가리는 때가 어긋나는 것으로',
  'Orbital Brightness Modulation': '별빛이 주기를 따라 밝아지는 것으로',
  'Pulsar Timing': '펄서의 박자가 어긋나는 것으로',
  'Pulsation Timing Variations': '별의 맥박이 어긋나는 것으로',
  Astrometry: '별의 자리가 흔들리는 것으로',
  'Disk Kinematics': '먼지 원반의 흐름으로',
}
const METHODS_EN: Record<string, string> = {
  Transit: 'by its shadow crossing the star',
  'Radial Velocity': 'by the star’s wobble towards and away from us',
  Microlensing: 'by gravity focusing light',
  Imaging: 'in a direct picture',
  Astrometry: 'by the star’s wobble on the sky',
}
export const foundBy = (method: string): Text =>
  both(
    METHODS[method] ?? method,
    METHODS_EN[method] ?? `by ${method.toLowerCase()}`,
  )

/** 지름을 재지 못했으면 질량으로 어림 (Chen·Kipping 2017의 기울기) */
function radiusOf(radius: number, mass: number): number | undefined {
  if (radius) return radius
  if (!mass) return undefined
  if (mass < 2) return mass ** 0.28
  return mass < 130 ? 0.81 * mass ** 0.59 : 11.2
}

function kindOf(radius: number | undefined): WorldKind {
  if (radius === undefined) return 'unknown'
  if (radius < 1.6) return 'rocky'
  if (radius < 3.5) return 'small'
  return radius < 6 ? 'ice' : 'giant'
}

/** 평형 온도와 종류로 본 날씨 */
function weatherOf(kelvin: number | undefined, kind: WorldKind): Text {
  if (kelvin === undefined)
    return both(
      '자료가 모자라 날씨를 어림할 수 없습니다.',
      'There is too little data to guess its weather.',
    )
  const gas = kind === 'giant' || kind === 'ice'
  if (kelvin > 2000)
    return gas
      ? both(
          '쇠붙이가 구름이 되고, 밤 쪽에서는 쇠가 비로 내릴 수 있습니다. 바람은 초속 수 km입니다.',
          'Metal boils into cloud, and iron may rain on the night side. The wind blows at kilometres a second.',
        )
      : both(
          '땅이 녹은 용암이고 바위가 김으로 날아갑니다.',
          'A world of lava, where even rock turns to vapour.',
        )
  if (kelvin > 1000)
    return gas
      ? both(
          '소리보다 빠른 바람이 낮의 열을 밤 쪽으로 나르고, 구름은 모래와 쇠붙이 가루입니다.',
          'Winds faster than sound carry the day’s heat to the night side, under clouds of sand and metal.',
        )
      : both(
          '땅의 바위가 녹을 만큼 뜨겁습니다.',
          'Hot enough to melt the rock it is made of.',
        )
  if (kelvin > 400)
    return both(
      '물이 모두 끓어 버리는 더위입니다.',
      'Far too hot for water to stay liquid.',
    )
  if (kelvin > 320)
    return both(
      '공기가 있다면 금성처럼 걷잡을 수 없이 더워졌을 것입니다.',
      'With any air at all it has probably overheated, as Venus did.',
    )
  if (kelvin > 180)
    return gas || kind === 'small'
      ? both(
          '구름 꼭대기는 견딜 만하지만 디딜 땅이 없습니다. 위성이 있다면 그쪽이 더 살 만합니다.',
          'The cloud tops are mild, but there is no ground to stand on. A moon would be a better bet.',
        )
      : both(
          '공기가 있다면 물이 흐를 수 있는 기온입니다.',
          'With some air, water could flow here.',
        )
  if (kelvin > 100)
    return both(
      '목성의 위성처럼 얼어붙었습니다.',
      'Frozen hard, like the moons of Jupiter.',
    )
  return both(
    '별빛이 거의 닿지 않아 질소까지 얼어붙는 추위입니다.',
    'So little starlight arrives that even nitrogen would freeze.',
  )
}

/**
 * 목록의 줄을 화면에 쓸 모양으로. 기온이 없으면 별의 밝기와 거리로 셈함
 * @param zone 생명 가능 지대(AU)
 */
export function readWorlds(
  system: SystemRow,
  luminosity: number,
  zone: readonly [number, number],
): World[] {
  return system.planets.map(
    ([name, au, days, r, mass, known, , method, year]) => {
      const radius = radiusOf(r, mass)
      const kind = kindOf(radius)
      const kelvin =
        known ||
        (au && luminosity
          ? (254.9 * luminosity ** 0.25) / Math.sqrt(au)
          : undefined)
      return {
        name,
        kind,
        au: au || undefined,
        days: days || undefined,
        radius: r || undefined,
        mass: mass || undefined,
        celsius: kelvin === undefined ? undefined : Math.round(kelvin - 273.15),
        habitable: au >= zone[0] && au <= zone[1],
        weather: weatherOf(kelvin, kind),
        method,
        year,
      }
    },
  )
}
