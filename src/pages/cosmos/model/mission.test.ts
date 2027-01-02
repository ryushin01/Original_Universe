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
    for (const step of run.steps) {
      if (step.kind === 'ask') {
        expect(step.options).toHaveLength(3)
        // 지구 쪽(TerraNova)이 받는 범위
        for (const { hours } of step.options) {
          expect(hours).toBeGreaterThanOrEqual(6)
          expect(hours).toBeLessThanOrEqual(200)
        }
        continue
      }
      expect(thing(step.answer)).toBeDefined()
      expect(step.clues).toHaveLength(3)
    }
  })
  it.each([
    ['planet:moon', 2.6, 0.2],
    // 후광 궤도라 120만~180만 km를 오감
    ['craft:jwst', 10, 2.2],
    ['craft:hubble', 0, 0.2],
  ])('%s까지 빛이 갔다 오는 시간이 단서와 맞다', (key, seconds, slack) => {
    const earth = thing('planet:earth')?.at() ?? [0, 0, 0]
    const gap = distance(thing(key)?.at() ?? [0, 0, 0], earth) / KM
    expect(Math.abs((2 * gap) / 299792.458 - seconds)).toBeLessThan(slack)
  })
  it.each(cases)('%s: 찾은 곳 가까이에 귀환선을 둔다', (_, run) => {
    const find = run.steps.find((step) => step.kind === 'find')
    const ship = run.ship && shipOf(run.ship, catalog, () => NOW)
    expect(ship?.name.ko).toContain('새벽 7호')
    const gap = distance(
      ship?.at() ?? [0, 0, 0],
      thing(find?.answer ?? '')?.at() ?? [9, 9, 9],
    )
    expect(gap / KM).toBeGreaterThan(500)
    expect(gap / KM).toBeLessThan(40000)
  })
  it('지도에 없는 곁이면 귀환선을 그리지 않는다', () => {
    expect(shipOf({ near: 'craft:없음' }, catalog, () => NOW)).toBeUndefined()
  })
})

describe('점수와 넘기는 값', () => {
  it('틀릴수록 깎이고 바닥에서 멈춘다', () => {
    expect([0, 1, 2, 3, 9].map(findPoints)).toEqual([20, 14, 8, 2, 2])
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
