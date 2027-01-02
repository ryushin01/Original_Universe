/**
 * 우주 모드의 자료 파일(public/cosmos)을 받아 쓸 모양으로 바꿉니다.
 * 처음에는 가벼운 목록만, 무거운 것(나머지 별, 먼 은하, 퀘이사, 배경 복사)은 그 거리에 다가갈 때 받습니다.
 */
import { both } from '@/shared/i18n'
import {
  add,
  cross,
  dot,
  length,
  normalize,
  scale,
  sphericalToCartesian,
  sub,
} from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import { PLANETS, julianDay, planetById, planetPosition } from './planets'
import { GALAXY_CENTER, GALAXY_UP, GALAXY_X, GALAXY_Y, KM } from './units'
import { SUN } from './things'
import type { CraftInfo, Thing } from './things'
import type { SystemRow } from './worlds'

const BASE = `${import.meta.env.BASE_URL}cosmos/`
export const pictureUrl = (name: string) => `${BASE}pictures/${name}.webp`
export const textureUrl = (name: string) =>
  `${import.meta.env.BASE_URL}textures/${name}.webp`

async function get(name: string): Promise<Response> {
  const response = await fetch(BASE + name)
  if (!response.ok) throw new Error(`${name}: ${response.status}`)
  return response
}
/** 우리가 만든 정적 파일이라 모양은 만드는 스크립트와 시험(data.test.ts)이 지킴 */
const json = async <T>(name: string): Promise<T> => (await get(name)).json()
export const buffer = async (name: string) => (await get(name)).arrayBuffer()

type Pair = [string, string]
interface PictureRow {
  id: string
  name: Pair
  p: Vec3
  d: number
  r: number
  half: number
  credit: string
  src: string
  about: Pair
}
interface Places {
  nebulae: (PictureRow & { type: string })[]
  galaxies: (Partial<PictureRow> & {
    id: string
    name: Pair
    p: Vec3
    r: number
    M: number
    about: Pair
    e?: number
    pa?: number
    flat?: boolean
  })[]
  structures: {
    id: string
    name: Pair
    type: string
    p: Vec3
    d: number
    r: number
    about: Pair
    count?: Pair
  }[]
  far: {
    id: string
    name: Pair
    type: string
    z: number
    p: Vec3
    about: Pair
  }[]
  clusters: { n: string; p: Vec3; M: number }[]
}
interface CraftRow extends CraftInfo {
  id: string
  name: Pair
  about: Pair
  p?: Vec3
  v?: Vec3
  jd?: number
}
export interface Zodiac {
  id: string
  /** 선마다 [적경°, 적위°]의 줄 */
  lines: [number, number][][]
}

const same = (name: string) => both(name, name)
const text = ([ko, en]: Pair) => both(ko, en)
/** 배경 복사 구의 반지름(파섹): 볼 수 있는 우주의 반지름 약 460억 광년 */
export const EDGE_RADIUS = 1.39e10

/** 모행성의 자전까지 셈해 우주선이 놓인 자리 */
export function landedAt(on: NonNullable<CraftInfo['on']>, jd: number): Vec3 {
  const planet = planetById(on.body)
  if (!planet) return [0, 0, 0]
  const c = planetPosition(planet, jd)
  const r = (planet.radiusKm + on.km) * KM
  const turn = planet.pole?.[2] ?? planet.around?.days ?? 1
  const spin = (((jd - 2451545) / turn) * 360) % 360
  const way = sphericalToCartesian(on.lon + spin, on.lat, r)
  return [c[0] + way[0], c[1] + way[1], c[2] + way[2]]
}

/** 이보다 지구에 가까우면(km) 지구와 함께 태양을 도는 것(L1·L2의 관측선, 지구를 크게 도는 망원경) */
const COMPANION = 4e6
/**
 * 지구 곁에 있는 것을 지구와 함께 옮김. 자료를 잰 날의 자리를 그대로 두면 지구만 하루 260만 km씩 멀어져 버림.
 * 해에서 지구를 보는 방향이 돈 만큼, 지구에서 그것까지의 줄도 돌림
 */
function besideEarth(
  p: Vec3,
  measured: number,
): ((jd: number) => Vec3) | undefined {
  const earth = planetById('earth')
  if (!earth) return undefined
  const then = planetPosition(earth, measured)
  const gap = sub(p, then)
  if (length(gap) > COMPANION * KM) return undefined
  // 석 달 뒤의 지구와 함께 궤도면의 위쪽을 정함
  const up = normalize(cross(then, planetPosition(earth, measured + 90)))
  const frame = (at: Vec3): [Vec3, Vec3] => {
    const out = normalize(at)
    return [out, cross(up, out)]
  }
  const [out, along] = frame(then)
  const part = [dot(gap, out), dot(gap, along), dot(gap, up)] as const
  return (jd) => {
    const now = planetPosition(earth, jd)
    const [o, a] = frame(now)
    return add(
      add(now, scale(o, part[0])),
      add(scale(a, part[1]), scale(up, part[2])),
    )
  }
}

export interface Catalog {
  things: Thing[]
  planets: Thing[]
  craft: Thing[]
  nebulae: Thing[]
  galaxies: Thing[]
  structures: Thing[]
  far: Thing[]
  zodiac: Zodiac[]
  made: Thing
  milkyWay: Thing
}

/** 오리온 성운 바로 옆에 둔 지어낸 행성의 자리 */
const ORION: Vec3 = scale(sphericalToCartesian(83.784, -5.479), 412)
export const MADE_RADIUS = 2.2e-10
const madeAt: Vec3 = [
  ORION[0] * 0.978 + 0.5,
  ORION[1] * 0.978,
  ORION[2] * 0.978 + 0.35,
]

/** 이름표를 달 목록을 한꺼번에 받음. now는 움직이는 천체의 시각(율리우스일)을 돌려주는 함수 */
export async function loadCatalog(now: () => number): Promise<Catalog> {
  const [places, galaxyNames, craftRows, zodiac] = await Promise.all([
    json<Places>('places.json'),
    json<[string, number, number, number, number, number][]>(
      'galaxy-names.json',
    ),
    json<CraftRow[]>('craft.json'),
    json<Zodiac[]>('zodiac.json'),
  ])
  const planets = PLANETS.map<Thing>((planet) => ({
    key: `planet:${planet.id}`,
    id: planet.id,
    kind: 'planet',
    name: planet.name,
    at: () => planetPosition(planet, now()),
    r: planet.radiusKm * KM,
    about: planet.about,
  }))
  const craft = craftRows.map<Thing>(
    ({ id, name, about, p, v, jd, ...info }) => {
      const beside =
        p && jd !== undefined && !info.end && !info.on
          ? besideEarth(p, jd)
          : undefined
      return {
        key: `craft:${id}`,
        id,
        kind: 'craft',
        name: text(name),
        about: text(about),
        r: 4e-15,
        craft: {
          ...info,
          // 태양을 도는 것만 빠르기가 뜻이 있음. AU/일을 파섹에서 되돌려 km/s로
          speed: v && Math.hypot(...v) / KM / 86400,
        },
        at: () => {
          if (info.on) return landedAt(info.on, now())
          if (beside) return beside(now())
          if (!p || !v || jd === undefined) return [0, 0, 0]
          // 멀리 가는 탐사선은 지금 속도로 곧게 이어 감. 궤도를 도는 것은 며칠 안의 어긋남이라 그대로 둠
          const days = info.end ? 0 : Math.max(-400, Math.min(400, now() - jd))
          const far = Math.hypot(...p) > 1.5e-4
          const t = far ? days : 0
          return [p[0] + v[0] * t, p[1] + v[1] * t, p[2] + v[2] * t]
        },
      }
    },
  )
  const nebulae = places.nebulae.map<Thing>((row) => ({
    key: `nebula:${row.id}`,
    id: row.id,
    kind: 'nebula',
    name: text(row.name),
    at: () => row.p,
    r: row.r,
    half: row.half,
    file: row.id,
    type: row.type,
    credit: row.credit,
    src: row.src,
    about: text(row.about),
  }))
  const galaxies = places.galaxies.map<Thing>((row) => ({
    key: `galaxy:${row.id}`,
    id: row.id,
    kind: 'galaxy',
    name: text(row.name),
    at: () => row.p,
    r: row.r,
    M: row.M,
    famous: true,
    about: text(row.about),
    ...(row.half
      ? {
          half: row.half,
          file: row.id,
          credit: row.credit,
          src: row.src,
          tilt: { e: row.e ?? 0, pa: row.pa ?? 0, flat: row.flat ?? false },
        }
      : {}),
  }))
  const named = galaxyNames.map<Thing>(([n, x, y, z, M, r]) => ({
    key: `galaxy:${n}`,
    id: n,
    kind: 'galaxy',
    name: same(n),
    at: () => [x, y, z],
    r,
    M,
  }))
  const clusters = places.clusters.map<Thing>((row) => ({
    key: `cluster:${row.n}`,
    id: row.n,
    kind: 'cluster',
    name: same(row.n),
    at: () => row.p,
    r: 20,
    M: row.M,
  }))
  const structures = places.structures.map<Thing>((row) => ({
    key: `structure:${row.id}`,
    id: row.id,
    kind: 'structure',
    name: text(row.name),
    type: row.type,
    at: () => row.p,
    r: row.r,
    about: text(row.about),
    count: row.count && text(row.count),
  }))
  // 배경 복사의 차가운 얼룩(은경 209°, 은위 −57°)
  const cold = ((l: number, b: number): Vec3 => {
    const f = Math.PI / 180
    const x = Math.cos(b * f) * Math.cos(l * f)
    const y = Math.cos(b * f) * Math.sin(l * f)
    const z = Math.sin(b * f)
    return [
      EDGE_RADIUS * (GALAXY_X[0] * x + GALAXY_Y[0] * y + GALAXY_UP[0] * z),
      EDGE_RADIUS * (GALAXY_X[1] * x + GALAXY_Y[1] * y + GALAXY_UP[1] * z),
      EDGE_RADIUS * (GALAXY_X[2] * x + GALAXY_Y[2] * y + GALAXY_UP[2] * z),
    ]
  })(209, -57)
  const far: Thing[] = [
    ...places.far.map<Thing>((row) => ({
      key: `far:${row.id}`,
      id: row.id,
      kind: 'far',
      name: text(row.name),
      type: row.type,
      z: row.z,
      at: () => row.p,
      r: 30000,
      about: text(row.about),
    })),
    {
      key: 'far:afterglow',
      id: 'afterglow',
      kind: 'far',
      name: both('빅뱅의 잔광', "The Big Bang's afterglow"),
      type: 'afterglow',
      z: 1090,
      at: () => [0, 0, 0],
      r: EDGE_RADIUS,
      about: both(
        '가장 오래된 빛입니다. 우주가 38만 살쯤 되어 처음 맑아졌을 때 풀려났습니다. 사방에서 오기 때문에 우리가 한가운데 있는 것처럼 보이지만, 누가 어디서 보아도 그렇습니다.',
        'The oldest light there is, set free when the universe was about 380,000 years old and first became clear. It reaches us from every side, so we seem to sit in the middle. Anyone, anywhere, would see the same.',
      ),
    },
    {
      key: 'far:cold-spot',
      id: 'cold-spot',
      kind: 'far',
      name: both('차가운 얼룩', 'The Cold Spot'),
      type: 'afterglow',
      z: 1090,
      at: () => cold,
      r: 1.2e9,
      about: both(
        '크기에 견주어 유난히 차가운 자리입니다. 앞에 놓인 아주 넓은 빈 곳 때문일지 모르지만 까닭은 아직 모릅니다.',
        'A patch colder than it should be for its size. A huge empty region in front of it may be part of the reason. Nobody is sure.',
      ),
    },
  ]
  const milkyWay: Thing = {
    key: 'model:milky-way',
    id: 'milky-way',
    kind: 'model',
    name: both('우리 은하', 'Milky Way'),
    at: () => GALAXY_CENTER,
    r: 16000,
    M: -20.9,
    credit: 'NASA/JPL-Caltech/R. Hurt (SSC/Caltech)',
    src: 'https://images.nasa.gov/details/PIA10748',
    about: both(
      '별 1천억 개에서 4천억 개가 막대가 있는 소용돌이를 이룹니다. 밖에서 찍은 사진은 있을 수 없어, 안에서 잰 자료로 그린 그림입니다.',
      'Our galaxy: 100 to 400 billion stars in a barred spiral. Nobody has ever photographed it from outside, so this is a picture drawn from measurements.',
    ),
  }
  const made: Thing = {
    key: 'made',
    id: 'made',
    kind: 'made',
    name: both('오리지널 행성', 'Planet Original'),
    at: () => madeAt,
    r: MADE_RADIUS,
  }
  return {
    planets,
    craft,
    nebulae,
    galaxies,
    structures,
    far,
    zodiac,
    made,
    milkyWay,
    things: [
      SUN,
      milkyWay,
      ...structures,
      ...far,
      ...galaxies,
      ...named,
      ...clusters,
      ...nebulae,
      made,
    ],
  }
}

/** 이름이 있는 별: [묶음 안 번호, 이름, 분광형, 겉보기 등급, 행성 수] */
export type StarNameRow = [number, string, string, number, number?]
export const loadStarNames = () => json<StarNameRow[]>('star-names.json')

/** 행성을 거느렸지만 히파르코스 목록에는 없는 별(트라피스트-1 등)의 줄 */
type HostRow = [
  string,
  number,
  number,
  number,
  number,
  number,
  string,
  number,
  number,
]
interface DwarfFile {
  hosts: Record<string, Pair>
  list: [string, number, number, number, number, number, string][]
}
/** 이름이 꼭 적히는 별의 우리말 이름 */
const HOST_NAMES: Record<string, string> = {
  'TRAPPIST-1': '트라피스트-1',
  "Teegarden's Star": '티가든 별',
}

/** 지도를 연 뒤에 받는 것: 목록 밖의 별과 가까운 왜소은하 */
export async function loadMore(): Promise<{ hosts: Thing[]; dwarfs: Thing[] }> {
  const [rows, dwarfs] = await Promise.all([
    json<HostRow[]>('hosts.json'),
    json<DwarfFile>('dwarfs.json'),
  ])
  return {
    hosts: rows.map(([name, x, y, z, M, ci, spectrum, mag, planets], i) => ({
      key: `star:${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      id: `h${i}`,
      kind: 'star',
      name: both(HOST_NAMES[name] ?? name, name),
      at: () => [x, y, z],
      r: 2.2545e-8,
      M,
      ci,
      spectrum: spectrum || undefined,
      mag: mag || undefined,
      planets,
    })),
    dwarfs: dwarfs.list.map(([name, x, y, z, r, M, host]) => ({
      key: `galaxy:${name}`,
      id: name,
      kind: 'galaxy',
      type: 'dwarf',
      name: same(name),
      at: () => [x, y, z],
      r,
      M,
      host: host in dwarfs.hosts ? text(dwarfs.hosts[host]) : undefined,
    })),
  }
}

/** 파일 하나를 한 번만 받음. 실패하면 다음에 다시 받음 */
function once<T>(name: string) {
  let asked: Promise<T> | undefined
  return () =>
    (asked ??= json<T>(name).catch((error: unknown) => {
      asked = undefined
      throw error
    }))
}
const systems = once<Record<string, SystemRow>>('worlds.json')
/** 별 하나의 행성 목록 */
export const loadSystem = async (id: string) => (await systems())[id]

export interface Trip {
  from: 'sun' | 'earth'
  /** jpl 실제 기록, sketch 떠난 날과 닿은 날로 셈한 길, orbit 지구 둘레 */
  kind: 'jpl' | 'sketch' | 'orbit'
  /** 지구와 함께 태양을 도는 것: 태양을 늘 왼쪽에 둠 */
  beside?: boolean
  /** [율리우스일, x, y, z(AU)] */
  path: number[][]
}
export const loadTrip = (id: string) => json<Trip>(`paths/${id}.json`)

export const today = () => julianDay(Date.now())
