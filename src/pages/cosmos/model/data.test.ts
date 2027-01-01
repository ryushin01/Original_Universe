// @vitest-environment node
/** 자료 파일(public/cosmos)이 지도가 기대하는 모양인지. 파일을 다시 만들었을 때 깨진 것을 여기서 잡습니다 */
import { readFile } from 'node:fs/promises'
import { length } from '@/shared/lib'
import { buffer, loadCatalog, loadStarNames } from './data'
import { LY } from './units'

const fetchFile = async (url: string) => {
  const name = url.replace(/^.*cosmos\//, '')
  return new Response(await readFile(`public/cosmos/${name}`))
}
beforeAll(() => vi.stubGlobal('fetch', vi.fn(fetchFile)))
afterAll(() => vi.unstubAllGlobals())

describe('우주 지도 자료', () => {
  it('우주선 88대와 이름난 곳이 모두 두 언어 이름과 소개를 갖는다', async () => {
    const catalog = await loadCatalog(() => 2461406)
    expect(catalog.craft).toHaveLength(88)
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
})
