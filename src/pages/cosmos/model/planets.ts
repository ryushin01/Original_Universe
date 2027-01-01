/**
 * 우주 모드의 태양계: 행성·왜행성·큰 위성의 크기와 지금 위치입니다.
 * 행성은 JPL 근사 궤도 요소(1800~2050년), 왜행성은 접촉 궤도 요소, 위성은 고른 원 궤도로 어림합니다.
 */
import { DEG, wrap180 } from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import { both } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'
import { AU, KM, TILT } from './units'

export interface Planet {
  id: string
  name: Text
  radiusKm: number
  color: string
  /** 표면 그림 파일(public/textures). 없으면 색만 */
  map?: string
  about: Text
  /** 자전축의 적경·적위(°), 자전 주기(일) */
  pole?: [number, number, number]
  /** 태양을 도는 궤도: 긴반지름 AU, 이심률, 경사°, 평균 경도°, 근일점 경도°, 승교점°, 평균 경도 변화(°/세기) */
  orbit?: [number, number, number, number, number, number, number]
  /** 위성: 모행성, 궤도 반지름 km, 주기(일), 시작 각° */
  around?: { host: string; km: number; days: number; phase: number }
}

/** 접촉 궤도 요소(근일점 편각, 기준 시점의 평균 근점 이각)를 위의 꼴로 바꿈 */
const osculating = (
  a: number,
  e: number,
  i: number,
  node: number,
  arg: number,
  anomaly: number,
  jd: number,
): Planet['orbit'] => {
  const rate = (0.9856076686 / a ** 1.5) * 36525
  return [
    a,
    e,
    i,
    node + arg + anomaly - (rate * (jd - 2451545)) / 36525,
    node + arg,
    node,
    rate,
  ]
}

export const PLANETS: readonly Planet[] = [
  {
    id: 'mercury',
    name: both('수성', 'Mercury'),
    radiusKm: 2439.7,
    color: '#b9aea0',
    map: 'mercury',
    pole: [281, 61.4, 58.65],
    orbit: [
      0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593,
      149472.67411175,
    ],
    about: both(
      '해에 가장 가까운 행성입니다. 낮은 430도, 밤은 영하 180도입니다.',
      'The closest to the Sun: 430 degrees by day, minus 180 by night.',
    ),
  },
  {
    id: 'venus',
    name: both('금성', 'Venus'),
    radiusKm: 6051.8,
    color: '#e8cf9a',
    map: 'venus',
    pole: [272.8, 67.2, -243.02],
    orbit: [
      0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718,
      76.67984255, 58517.81538729,
    ],
    about: both(
      '두꺼운 구름에 덮인 가장 뜨거운 행성입니다.',
      'The hottest planet, wrapped in thick cloud.',
    ),
  },
  {
    id: 'earth',
    name: both('지구', 'Earth'),
    radiusKm: 6371,
    color: '#7db4ff',
    map: 'earth-albedo',
    pole: [0, 90, 0.99727],
    orbit: [
      1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0,
      35999.37244981,
    ],
    about: both(
      '지금까지 생명이 있다고 확인된 유일한 곳입니다.',
      'The only place we know of with life.',
    ),
  },
  {
    id: 'mars',
    name: both('화성', 'Mars'),
    radiusKm: 3389.5,
    color: '#e58a5b',
    map: 'mars',
    pole: [317.7, 52.9, 1.02596],
    orbit: [
      1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891,
      19140.30268499,
    ],
    about: both(
      '옛 강과 호수의 자국이 남은 붉은 행성입니다.',
      'The red planet, marked by ancient rivers and lakes.',
    ),
  },
  {
    id: 'jupiter',
    name: both('목성', 'Jupiter'),
    radiusKm: 69911,
    color: '#e0c19b',
    map: 'jupiter',
    pole: [268.1, 64.5, 0.41354],
    orbit: [
      5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909,
      3034.74612775,
    ],
    about: both(
      '다른 행성을 모두 합친 것보다 두 배 넘게 무겁습니다.',
      'More than twice as heavy as all the other planets together.',
    ),
  },
  {
    id: 'saturn',
    name: both('토성', 'Saturn'),
    radiusKm: 58232,
    color: '#ead8a8',
    map: 'saturn',
    pole: [40.6, 83.5, 0.44401],
    orbit: [
      9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831,
      113.66242448, 1222.49362201,
    ],
    about: both(
      '얼음 알갱이로 된 고리는 두께가 십 미터 남짓입니다.',
      'Its rings of ice are only about ten metres thick.',
    ),
  },
  {
    id: 'uranus',
    name: both('천왕성', 'Uranus'),
    radiusKm: 25362,
    color: '#a8e0e4',
    map: 'uranus',
    pole: [257.3, -15.2, -0.71833],
    orbit: [
      19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763,
      74.01692503, 428.48202785,
    ],
    about: both(
      '옆으로 누워 구르듯 해를 돕니다.',
      'It rolls round the Sun lying on its side.',
    ),
  },
  {
    id: 'neptune',
    name: both('해왕성', 'Neptune'),
    radiusKm: 24622,
    color: '#7f9cff',
    map: 'neptune',
    pole: [299.4, 42.9, 0.67125],
    orbit: [
      30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227,
      131.78422574, 218.45945325,
    ],
    about: both(
      '시속 2천 킬로미터의 바람이 부는 가장 먼 행성입니다.',
      'The farthest planet, with winds of 2,000 kilometres an hour.',
    ),
  },
  {
    id: 'pluto',
    name: both('명왕성', 'Pluto'),
    radiusKm: 1188.3,
    color: '#d8b99c',
    map: 'pluto',
    pole: [132.9, -6.2, 6.387],
    orbit: [
      39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629,
      110.30393684, 145.20780515,
    ],
    about: both(
      '하트 모양의 질소 얼음 벌판이 있는 왜행성입니다.',
      'A dwarf planet with a heart of nitrogen ice.',
    ),
  },
  {
    id: 'ceres',
    name: both('세레스', 'Ceres'),
    radiusKm: 469.7,
    color: '#b5b1aa',
    map: 'ceres',
    pole: [291.4, 66.8, 0.3781],
    orbit: osculating(2.7675, 0.0758, 10.594, 80.305, 73.6, 291.4, 2459600.5),
    about: both(
      '소행성대에서 가장 큰 천체입니다.',
      'The biggest thing in the asteroid belt.',
    ),
  },
  {
    id: 'eris',
    name: both('에리스', 'Eris'),
    radiusKm: 1163,
    color: '#dcd8d2',
    orbit: osculating(67.9, 0.436, 44.04, 35.95, 151.6, 204.2, 2459000.5),
    about: both(
      '명왕성을 왜행성으로 만든 계기가 된 천체입니다.',
      'The world that cost Pluto its place among the planets.',
    ),
  },
  {
    id: 'haumea',
    name: both('하우메아', 'Haumea'),
    radiusKm: 780,
    color: '#e3dfda',
    orbit: osculating(43.1, 0.195, 28.2, 122.1, 239, 218.2, 2459200.5),
    about: both(
      '네 시간마다 한 바퀴 돌아 럭비공처럼 길쭉합니다.',
      'It spins every four hours, so fast that it is egg-shaped.',
    ),
  },
  {
    id: 'makemake',
    name: both('마케마케', 'Makemake'),
    radiusKm: 715,
    color: '#dca58a',
    orbit: osculating(45.43, 0.161, 29, 79.6, 294.8, 165.5, 2459200.5),
    about: both(
      '메탄 얼음에 덮인 붉은 왜행성입니다.',
      'A reddish dwarf planet under methane ice.',
    ),
  },
  {
    id: 'moon',
    name: both('달', 'The Moon'),
    radiusKm: 1737.4,
    color: '#c9c5bd',
    map: 'moon',
    around: { host: 'earth', km: 384400, days: 27.321661, phase: 218.316 },
    about: both(
      '사람이 발을 디딘 유일한 다른 천체입니다.',
      'The only other world people have walked on.',
    ),
  },
  {
    id: 'io',
    name: both('이오', 'Io'),
    radiusKm: 1821.6,
    color: '#e8d27a',
    map: 'io',
    around: { host: 'jupiter', km: 421800, days: 1.769138, phase: 106 },
    about: both(
      '화산이 400개 넘게 타오르는 위성입니다.',
      'A moon with over 400 active volcanoes.',
    ),
  },
  {
    id: 'europa',
    name: both('유로파', 'Europa'),
    radiusKm: 1560.8,
    color: '#d9cdb8',
    map: 'europa',
    around: { host: 'jupiter', km: 671100, days: 3.551181, phase: 176 },
    about: both(
      '얼음 아래에 지구보다 많은 바닷물이 있습니다.',
      'Under its ice is more sea water than on Earth.',
    ),
  },
  {
    id: 'ganymede',
    name: both('가니메데', 'Ganymede'),
    radiusKm: 2634.1,
    color: '#b8a994',
    map: 'ganymede',
    around: { host: 'jupiter', km: 1070400, days: 7.154553, phase: 121 },
    about: both(
      '수성보다 큰, 태양계에서 가장 큰 위성입니다.',
      'The biggest moon of all, bigger than Mercury.',
    ),
  },
  {
    id: 'callisto',
    name: both('칼리스토', 'Callisto'),
    radiusKm: 2410.3,
    color: '#8f8472',
    map: 'callisto',
    around: { host: 'jupiter', km: 1882700, days: 16.689018, phase: 85 },
    about: both(
      '분화구가 가장 빽빽한 위성입니다.',
      'The most cratered moon there is.',
    ),
  },
  {
    id: 'titan',
    name: both('타이탄', 'Titan'),
    radiusKm: 2574.7,
    color: '#e0aa5a',
    map: 'titan',
    around: { host: 'saturn', km: 1221870, days: 15.945421, phase: 120 },
    about: both(
      '메탄의 강과 호수가 있는 위성입니다.',
      'A moon with rivers and lakes of methane.',
    ),
  },
  {
    id: 'enceladus',
    name: both('엔셀라두스', 'Enceladus'),
    radiusKm: 252.1,
    color: '#eef3f6',
    map: 'enceladus',
    around: { host: 'saturn', km: 238040, days: 1.370218, phase: 200 },
    about: both(
      '얼음 밑의 바다를 남극의 틈으로 뿜어내는 작은 위성입니다.',
      'A small moon that sprays its hidden ocean out through cracks at its south pole.',
    ),
  },
  {
    id: 'triton',
    name: both('트리톤', 'Triton'),
    radiusKm: 1353.4,
    color: '#dcc9c0',
    map: 'triton',
    // 주기가 음수인 것은 해왕성의 자전과 거꾸로 돌기 때문
    around: { host: 'neptune', km: 354759, days: -5.876854, phase: 250 },
    about: both(
      '해왕성에 붙잡힌 것으로 보이는, 거꾸로 도는 큰 위성입니다.',
      'A big moon going round backwards, probably captured by Neptune.',
    ),
  },
  {
    id: 'charon',
    name: both('카론', 'Charon'),
    radiusKm: 606,
    color: '#a39c96',
    map: 'charon',
    around: { host: 'pluto', km: 19596, days: 6.387221, phase: 40 },
    about: both(
      '명왕성의 절반만 한 위성입니다. 둘은 서로 마주 본 채 함께 돕니다.',
      'Half as wide as Pluto itself. The two circle each other, always face to face.',
    ),
  },
]

/** 행성이 아니라 왜행성으로 부르는 것 */
const DWARFS = new Set(['pluto', 'ceres', 'eris', 'haumea', 'makemake'])
export const planetClass = (planet: Planet): 'moon' | 'dwarf' | 'planet' =>
  planet.around ? 'moon' : DWARFS.has(planet.id) ? 'dwarf' : 'planet'

const INDEX = new Map(PLANETS.map((planet) => [planet.id, planet]))
export const planetById = (id: string) => INDEX.get(id)

/** 황도 좌표 → 적도 좌표 */
const toEquatorial = (x: number, y: number, z: number): Vec3 => [
  x,
  y * Math.cos(TILT) - z * Math.sin(TILT),
  y * Math.sin(TILT) + z * Math.cos(TILT),
]

/** 궤도 위 한 점. anomaly는 이심 근점 이각(라디안) */
function pointOnOrbit(
  orbit: NonNullable<Planet['orbit']>,
  anomaly: number,
): Vec3 {
  const [a, e, tilt, , peri, node] = orbit
  const w = (peri - node) * DEG
  const o = node * DEG
  const i = tilt * DEG
  const x = a * (Math.cos(anomaly) - e) * AU
  const y = a * Math.sqrt(1 - e * e) * Math.sin(anomaly) * AU
  const u = x * Math.cos(w) - y * Math.sin(w)
  const v = x * Math.sin(w) + y * Math.cos(w)
  return toEquatorial(
    u * Math.cos(o) - v * Math.sin(o) * Math.cos(i),
    u * Math.sin(o) + v * Math.cos(o) * Math.cos(i),
    v * Math.sin(i),
  )
}

/** 어떤 시각(율리우스일)의 위치(파섹, 태양 기준) */
export function planetPosition(planet: Planet, jd: number): Vec3 {
  const days = jd - 2451545
  if (planet.orbit) {
    const [, e, , L, peri, , rate] = planet.orbit
    const M = wrap180(L + (rate * days) / 36525 - peri) * DEG
    // 케플러 방정식을 뉴턴법으로
    let E = e < 0.8 ? M : Math.PI
    for (let k = 0; k < 12; k++)
      E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
    return pointOnOrbit(planet.orbit, E)
  }
  const around = planet.around
  const host = around && INDEX.get(around.host)
  if (!around || !host) return [0, 0, 0]
  const center = planetPosition(host, jd)
  const ring = moonOffset(
    planet,
    around.phase * DEG + (2 * Math.PI * days) / around.days,
  )
  return [center[0] + ring[0], center[1] + ring[1], center[2] + ring[2]]
}

/** 위성이 모행성에서 떨어진 자리. 달은 황도면, 나머지는 모행성의 적도면 위를 돎 */
function moonOffset(planet: Planet, angle: number): Vec3 {
  const around = planet.around
  if (!around) return [0, 0, 0]
  const r = around.km * KM
  if (around.host === 'earth')
    return toEquatorial(
      r * Math.cos(angle),
      r * Math.sin(angle),
      r * Math.sin(5.145 * DEG) * Math.sin(angle - 2.18),
    )
  const pole = INDEX.get(around.host)?.pole ?? [0, 90, 1]
  const ra = pole[0] * DEG
  const dec = pole[1] * DEG
  // 적도면의 두 축: 승교점 방향과 그에 직각인 방향
  const a: Vec3 = [-Math.sin(ra), Math.cos(ra), 0]
  const b: Vec3 = [
    -Math.sin(dec) * Math.cos(ra),
    -Math.sin(dec) * Math.sin(ra),
    Math.cos(dec),
  ]
  return [0, 1, 2].reduce<Vec3>(
    (out, i) => {
      out[i] = r * (a[i] * Math.cos(angle) + b[i] * Math.sin(angle))
      return out
    },
    [0, 0, 0],
  )
}

/** 궤도선을 그릴 점들. 위성은 모행성 기준 */
export function orbitLine(planet: Planet, segments = 256): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, k) => {
    const angle = (2 * Math.PI * k) / segments
    return planet.orbit
      ? pointOnOrbit(planet.orbit, angle)
      : moonOffset(planet, angle)
  })
}

/** 지금 시각의 율리우스일 */
export const julianDay = (ms: number) => ms / 86_400_000 + 2440587.5
