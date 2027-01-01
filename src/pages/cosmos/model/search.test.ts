/** 찾기: 한국어·영어, 앞 글자만으로도, 없는 이름은 빈 결과 */
import { both } from '@/shared/i18n'
import { PLANETS } from './planets'
import { makeIndex, search } from './search'
import type { Thing } from './things'

const things: Thing[] = [
  ...PLANETS.map((p, i): Thing => ({
    key: p.id,
    id: p.id,
    kind: 'planet',
    name: p.name,
    at: () => [i + 1, 0, 0],
    r: 1,
  })),
  {
    key: 'mro',
    id: 'mro',
    kind: 'craft',
    name: both('화성 정찰 궤도선', 'Mars Reconnaissance Orbiter'),
    at: () => [0.5, 0, 0],
    r: 1,
  },
  {
    key: 'm31',
    id: 'm31',
    kind: 'galaxy',
    name: both('안드로메다은하 (M31)', 'Andromeda Galaxy (M31)'),
    at: () => [9e5, 0, 0],
    r: 1,
  },
]
const index = makeIndex(things)
const keys = (query: string) => search(index, query).map((t) => t.key)

describe('찾기', () => {
  it.each(PLANETS.map((p) => [p.name.ko, p.name.en, p.id]))(
    '%s · %s을(를) 두 언어로 찾는다',
    (ko, en, id) => {
      expect(keys(ko)[0]).toBe(id)
      expect(keys(en.toUpperCase())[0]).toBe(id)
    },
  )

  it('앞 글자만으로도 찾고, 꼭 같은 이름이 먼저다', () => {
    expect(keys('토')).toEqual(['saturn'])
    expect(keys('ju')).toContain('jupiter')
    expect(keys('화성')).toEqual(['mars', 'mro'])
    expect(keys('m31')).toEqual(['m31'])
  })

  it('없는 이름과 빈칸은 결과가 없다', () => {
    expect(keys('없는별')).toEqual([])
    expect(keys('  ')).toEqual([])
  })
})
