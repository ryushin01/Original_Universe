// @vitest-environment node
/** 자료 파일(public/cosmos)이 지도가 기대하는 모양인지. 파일을 다시 만들었을 때 깨진 것을 여기서 잡습니다 */
import { readFile } from 'node:fs/promises'
import { distance, length } from '@/shared/lib'
import { PLANET_FACTS } from './planet-facts'
import { PLANETS, planetById, planetPosition } from './planets'
import {
  buffer,
  loadCatalog,
  loadMore,
  loadStarNames,
  loadSystem,
  loadTrip,
} from './data'
import { factsOf } from './stars'
import { placeName } from './things'
import { AU, KM, LY } from './units'
import { readWorlds } from './worlds'

const fetchFile = async (url: string) => {
  const name = url.replace(/^.*cosmos\//, '')
  return new Response(await readFile(`public/cosmos/${name}`))
}
beforeAll(() => vi.stubGlobal('fetch', vi.fn(fetchFile)))
afterAll(() => vi.unstubAllGlobals())

describe('우주 지도 자료', () => {
  it('지구 곁의 관측선은 몇 달 뒤에도 지구 곁에 있다', async () => {
    let now = 2461407.5
    const catalog = await loadCatalog(() => now)
    const gap = (id: string) => {
      const craft = catalog.craft.find((one) => one.id === id)
      const earth = catalog.planets.find((one) => one.id === 'earth')
      return distance(craft?.at() ?? [0, 0, 0], earth?.at() ?? [0, 0, 0]) / KM
    }
    const near = ['jwst', 'euclid', 'soho', 'dscovr', 'tess', 'chandra']
    const first = near.map(gap)
    for (const km of first) expect(km).toBeLessThan(2.5e6)
    now += 200
    near.forEach((id, i) => expect(gap(id) / first[i]).toBeCloseTo(1, 1))
    // 태양을 따로 도는 것은 그대로 둠
    expect(gap('stereo-a')).toBeGreaterThan(1e7)
  })
  it('우주선 100대와 이름난 곳이 모두 두 언어 이름과 소개를 갖는다', async () => {
    const catalog = await loadCatalog(() => 2461406)
    expect(catalog.craft).toHaveLength(100)
    expect(catalog.nebulae).toHaveLength(69)
    expect(catalog.planets.length).toBeGreaterThanOrEqual(8)
    for (const thing of [
      ...catalog.craft,
      ...catalog.nebulae,
      ...catalog.structures,
      ...catalog.far,
    ]) {
      expect(thing.name.ko, thing.key).toMatch(/\S/)
      expect(thing.name.en, thing.key).toMatch(/\S/)
      expect(thing.about?.ko, thing.key).toMatch(/\S/)
      expect(thing.about?.en, thing.key).toMatch(/\S/)
    }
    const keys = catalog.things.map((thing) => thing.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('잘 아는 천체가 알려진 거리에 있다', async () => {
    const { things } = await loadCatalog(() => 2461406)
    const far = (key: string) => {
      const found = things.find((thing) => thing.key === key)
      if (!found) throw new Error(key)
      return length(found.at()) / LY
    }
    expect(far('galaxy:m31') / 2.5e6).toBeCloseTo(1, 0)
    expect(far('nebula:orion')).toBeGreaterThan(1200)
    expect(far('nebula:orion')).toBeLessThan(1500)
    expect(far('model:milky-way')).toBeGreaterThan(25_000)
    expect(far('model:milky-way')).toBeLessThan(28_000)
  })

  it('별 목록의 길이가 별 수와 맞고 이름표가 그 안을 가리킨다', async () => {
    const stars = (await buffer('stars.bin')).byteLength / 20
    // 태양은 파일에 없고 코드가 더함 (모두 109,401개)
    expect(stars).toBe(109_400)
    const names = await loadStarNames()
    expect(names.length).toBeGreaterThan(2000)
    for (const [index] of names) expect(index).toBeLessThan(stars)
  })

  it('행성·왜행성·위성 모두 날씨와 사실을 갖는다', () => {
    expect(PLANETS).toHaveLength(22)
    expect(Object.keys(PLANET_FACTS).sort()).toEqual(
      PLANETS.map((planet) => planet.id).sort(),
    )
    for (const [id, facts] of Object.entries(PLANET_FACTS)) {
      if (facts.low !== undefined)
        expect(facts.low, id).toBeLessThan(facts.mean)
      if (facts.high !== undefined)
        expect(facts.high, id).toBeGreaterThan(facts.mean)
      expect(facts.happens.length, id).toBeGreaterThan(1)
    }
  })

  it('우주선마다 길이 있고, 들른 곳의 이름과 날짜가 길과 맞는다', async () => {
    const { craft } = await loadCatalog(() => 2461406)
    const day = (date: string) => Date.parse(date) / 86400000 + 2440587.5
    for (const thing of craft) {
      const info = thing.craft
      if (!info) throw new Error(thing.id)
      const trip = await loadTrip(thing.id)
      expect(trip.path.length, thing.id).toBeGreaterThan(20)
      const [first, last] = [trip.path[0][0], trip.path.at(-1)?.[0] ?? 0]
      expect(first, thing.id).toBeGreaterThan(day(info.launch) - 2)
      let before = info.launch
      for (const [place, date] of info.stops) {
        expect(placeName(place), `${thing.id} ${place}`).toBeDefined()
        expect(date >= before, `${thing.id} ${date}`).toBe(true)
        before = date
        // 길이 있는 동안 스친 행성은 그날 정말 그 곁에 있어야 함
        const planet = planetById(place)
        const jd = day(date)
        if (!planet?.orbit || trip.from !== 'sun' || date.length < 10) continue
        if (jd < first || jd > last - 1) continue
        const i = trip.path.findIndex((row) => row[0] >= jd)
        const [a, b] = [trip.path[i - 1], trip.path[i]]
        const share = (jd - a[0]) / (b[0] - a[0])
        const at = [1, 2, 3].map((k) => (a[k] + (b[k] - a[k]) * share) * AU)
        const gap = distance([at[0], at[1], at[2]], planetPosition(planet, jd))
        expect(gap / AU, `${thing.id} ${place} ${date}`).toBeLessThan(0.15)
      }
    }
  })

  it('외계 행성 목록이 별과 이어지고 이름난 행성을 바르게 읽는다', async () => {
    const names = await loadStarNames()
    const { hosts, dwarfs } = await loadMore()
    const owners = [
      ...names.filter((row) => row[4]).map((row) => [`${row[0]}`, row[4]]),
      ...hosts.map((star) => [star.id, star.planets]),
    ]
    expect(owners.length).toBeGreaterThan(4500)
    for (const [id, n] of owners)
      expect((await loadSystem(`${id}`))?.planets.length, `${id}`).toBe(n)
    const keys = [...hosts, ...dwarfs].map((thing) => thing.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(dwarfs.length).toBeGreaterThan(600)

    const star = hosts.find((h) => h.key === 'star:trappist-1')
    const system = star && (await loadSystem(star.id))
    if (!system) throw new Error('트라피스트-1')
    const facts = factsOf(star, system.star)
    const worlds = readWorlds(system, facts.luminosity, facts.habitable)
    expect(worlds.map((w) => w.kind)).toEqual(Array(7).fill('rocky'))
    expect(worlds.find((w) => w.name.endsWith(' f'))?.habitable).toBe(true)
    expect(worlds[0].habitable).toBe(false)
    expect(length(star.at()) / LY).toBeCloseTo(40.5, 0)
  })
})
