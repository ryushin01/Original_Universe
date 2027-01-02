// @vitest-environment node
/** 미션 줄거리가 지도 자료와 맞는지: 찾을 곳이 지도에 있고, 빛이 오가는 시간이 단서와 같으며, 넘기는 값이 지구 쪽 약속을 지킨다 */
import { readFile } from 'node:fs/promises'
import { distance } from '@/shared/lib'
import { loadCatalog } from './data'
import type { Catalog } from './data'
import {
  MISSIONS,
  bestOf,
  findPoints,
  keepBest,
  launchedWith,
  missionById,
  passOn,
  shipOf,
} from './mission'
import { KM } from './units'

const NOW = 2461407
let catalog: Catalog
beforeAll(async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    const name = url.replace(/^.*cosmos\//, '')
    return new Response(await readFile(`public/cosmos/${name}`))
  })
  catalog = await loadCatalog(() => NOW)
})
afterAll(() => vi.unstubAllGlobals())
const thing = (key: string) =>
  [...catalog.planets, ...catalog.craft].find((one) => one.key === key)
const cases = MISSIONS.flatMap((mission) =>
  mission.cases.map((run) => [`${mission.id} ${run.id}`, run] as const),
)

describe('미션 줄거리', () => {
  it.each(cases)('%s: 찾을 곳이 지도에 있고 단서는 세 가지다', (_, run) => {
    const carried = [run.carry]
    for (const step of run.steps) {
      if (step.kind === 'ask') {
        expect(step.options).toHaveLength(3)
        // 가장 좋은 답은 하나뿐
        const points = step.options.map((option) => option.points)
        expect(points.filter((n) => n === Math.max(...points))).toHaveLength(1)
        carried.push(...step.options.map((option) => option.carry))
      }
      if (step.kind !== 'find') continue
      expect(thing(step.answer)).toBeDefined()
      expect(step.clues).toHaveLength(3)
    }
    // 지구 쪽(TerraNova)이 받는 범위
    const trips = carried.filter((carry) => carry !== undefined)
    // 우주에서 끝나는 미션은 넘길 것이 없음
    expect(trips.length > 0).toBe(!run.ending)
    for (const { hours } of trips) {
      expect(hours).toBeGreaterThanOrEqual(6)
      expect(hours).toBeLessThanOrEqual(200)
    }
  })
  it.each([
    ['planet:moon', 2.6, 0.2],
    // 후광 궤도라 120만~180만 km를 오감
    ['craft:jwst', 10, 2.2],
    ['craft:hubble', 0, 0.2],
    // 단서는 한쪽으로 20시간
    ['craft:voyager-2', 2 * 20 * 3600, 2 * 1800],
  ])('%s까지 빛이 갔다 오는 시간이 단서와 맞다', (key, seconds, slack) => {
    const earth = thing('planet:earth')?.at() ?? [0, 0, 0]
    const gap = distance(thing(key)?.at() ?? [0, 0, 0], earth) / KM
    expect(Math.abs((2 * gap) / 299792.458 - seconds)).toBeLessThan(slack)
  })
  it.each(cases.filter(([name]) => name.startsWith('rescue')))(
    '%s: 찾은 곳 가까이에 귀환선을 둔다',
    (_, run) => {
      const find = run.steps.find((step) => step.kind === 'find')
      const ship = run.ship && shipOf(run.ship, catalog, () => NOW)
      expect(ship?.name.ko).toContain('새벽 7호')
      const gap = distance(
        ship?.at() ?? [0, 0, 0],
        thing(find?.answer ?? '')?.at() ?? [9, 9, 9],
      )
      expect(gap / KM).toBeGreaterThan(500)
      expect(gap / KM).toBeLessThan(40000)
    },
  )
  it('소행성은 지구에서 0.1~0.6AU 떨어져 있고 바위 모양이다', () => {
    const rock = shipOf(
      { rock: { ko: '바위', en: 'Rock' }, away: 0.22 },
      catalog,
      () => NOW,
    )
    const earth = thing('planet:earth')?.at() ?? [0, 0, 0]
    const gap = distance(rock?.at() ?? [0, 0, 0], earth) / KM / 1.496e8
    expect(gap).toBeGreaterThan(0.1)
    expect(gap).toBeLessThan(0.6)
    expect(rock?.craft?.shape).toBe('rock')
  })
  it('지도에 없는 곁이면 귀환선을 그리지 않는다', () => {
    expect(shipOf({ near: 'craft:없음' }, catalog, () => NOW)).toBeUndefined()
  })
})

describe('태양 폭풍', () => {
  const storms = missionById('storm')?.cases ?? []
  it('닿는 시간은 구름의 빠르기에서 나오고, 판마다 정답의 자리가 다르다', () => {
    expect(storms.map((run) => run.carry)).toEqual([
      { way: 'k9', hours: 21 },
      { way: 'k8', hours: 32 },
      { way: 'k7', hours: 52 },
    ])
    const places = storms.map((run) => {
      const step = run.steps[0]
      return step.kind === 'ask'
        ? step.options.findIndex((option) => option.id === 'middle')
        : -1
    })
    expect([...places].sort()).toEqual([0, 1, 2])
  })
})

describe('소행성 막기', () => {
  it('판마다 맞는 방법이 다르고 조각이 가는 곳도 다르다', () => {
    const runs = missionById('asteroid')?.cases ?? []
    const best = runs.map((run) => {
      const step = run.steps[0]
      return step.kind === 'ask'
        ? step.options.find((option) => option.points === 12)?.id
        : undefined
    })
    expect(best).toEqual(['hit', 'pull', 'blast'])
    // TerraNova가 아는 이름이어야 이어짐
    expect(runs.map((run) => run.carry?.way)).toEqual([
      'siberia',
      'sahara',
      'patagonia',
    ])
  })
})

describe('점수와 넘기는 값', () => {
  it('틀릴수록 깎이고 바닥에서 멈춘다', () => {
    expect([0, 1, 2, 3, 9].map(findPoints)).toEqual([20, 14, 8, 2, 2])
  })
  it('지구에서 쏘아 올리고 얻은 점수를 읽고, 이상한 값은 버린다', () => {
    expect(launchedWith('launch.26')).toBe(26)
    for (const run of ['launch.99', 'moon.fast.60.30', '', null])
      expect(launchedWith(run)).toBeUndefined()
  })
  it('보이저의 길은 발사 32점과 더해 꼭 100점이다', () => {
    const steps = missionById('voyager')?.cases[0].steps ?? []
    const most = steps.map((step) =>
      step.kind === 'ask'
        ? Math.max(...step.options.map((option) => option.points))
        : findPoints(0),
    )
    expect(32 + most.reduce((a, b) => a + b)).toBe(100)
  })
  it('더 좋은 점수만 남긴다', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    })
    expect(keepBest('voyager', 70)).toBe(70)
    expect(keepBest('voyager', 40)).toBe(70)
    expect(keepBest('storm', 55)).toBe(55)
    expect(bestOf('voyager')).toBe(70)
  })
  it('판·길·시간·점수를 주소에 담는다', () => {
    expect(
      passOn('rescue', { id: 'moon', way: 'fast', hours: 60, points: 30 }),
    ).toBe('from=cosmos&mission=rescue&run=moon.fast.60.30')
    expect(missionById('rescue')?.id).toBe('rescue')
    expect(missionById('ufo')).toBeUndefined()
  })
  it('남겨 둔 가장 좋은 점수를 읽고, 이상한 값은 버린다', () => {
    let saved: string | null = '{"rescue":86}'
    vi.stubGlobal('localStorage', { getItem: () => saved })
    expect(bestOf('rescue')).toBe(86)
    for (saved of ['{"rescue":"많음"}', '{깨짐', '{"rescue":900}', null])
      expect(bestOf('rescue')).toBeUndefined()
  })
})
