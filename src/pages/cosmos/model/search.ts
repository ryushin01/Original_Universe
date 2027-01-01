/** 찾기 칸: 한국어·영어 이름을 앞 글자부터, 가까운 것부터 여덟 개까지 */
import { distanceOf } from './things'
import type { Thing } from './things'

export const MOST_RESULTS = 8

/** 대소문자·띄어쓰기·발음 기호를 무시 */
export const plainText = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s·'’–-]+/g, '')

interface Entry {
  thing: Thing
  names: string[]
  distance: number
}

export const makeIndex = (things: readonly Thing[]): Entry[] =>
  things.map((thing) => ({
    thing,
    names: [thing.name.ko, thing.name.en].map(plainText),
    distance: distanceOf(thing),
  }))

/** 이름이 꼭 같은 것 → 앞이 같은 것 → 들어 있는 것 차례 */
export function search(index: readonly Entry[], query: string): Thing[] {
  const want = plainText(query)
  if (!want) return []
  const rank = (entry: Entry) =>
    Math.min(
      ...entry.names.map((name) =>
        name === want
          ? 0
          : name.startsWith(want)
            ? 1
            : want.length > 1 && name.includes(want)
              ? 2
              : 9,
      ),
    )
  return index
    .map((entry) => ({ entry, order: rank(entry) }))
    .filter(({ order }) => order < 9)
    .sort((a, b) => a.order - b.order || a.entry.distance - b.entry.distance)
    .slice(0, MOST_RESULTS)
    .map(({ entry }) => entry.thing)
}
