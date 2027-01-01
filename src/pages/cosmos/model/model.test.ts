/** 우주 모드의 계산: 눈금 아홉과 사이 구간, 날아가는 길, 행성 위치, 거리 표기 */
import { distance, length } from '@/shared/lib'
import { cruise, flightPath, flightSeconds } from './flight'
import { PLANETS, planetById, planetPosition } from './planets'
import { STOPS, distanceAt, positionOf, targetAt } from './scale'
import {
  AU,
  KM,
  LY,
  formatDistance,
  headingToward,
  headingVector,
} from './units'

describe('거리 눈금', () => {
  it.each(STOPS.map((stop, i) => [stop.label.en, stop.distance, i] as const))(
    '%s 눈금은 제자리에 있고 되돌려도 같다',
    (_, d, i) => {
      expect(positionOf(d)).toBeCloseTo(i, 9)
      expect(distanceAt(i) / d).toBeCloseTo(1, 9)
    },
  )

  it('눈금 사이가 끊기지 않고 늘 늘어난다', () => {
    let before = 0
    for (let p = 0.05; p <= 8; p += 0.05) {
      const d = distanceAt(p)
      expect(d).toBeGreaterThan(before)
      expect(positionOf(d)).toBeCloseTo(p, 6)
      before = d
    }
  })

  it('바라보는 곳은 눈금에서 정해진 자리이고 사이에서는 튀지 않는다', () => {
    expect(targetAt(4)).toEqual(STOPS[4].target)
    expect(targetAt(0)).toEqual([0, 0, 0])
    for (let p = 0; p < 8; p += 0.02)
      expect(distance(targetAt(p), targetAt(p + 0.02))).toBeLessThan(
        distanceAt(p + 0.02) * 0.2,
      )
  })
})

describe('날아가는 길', () => {
  it('처음과 끝이 맞고 멀리 떨어진 곳은 먼저 물러난다', () => {
    const path = flightPath(1, 2, 100)
    expect(path.at(0).distance).toBeCloseTo(1)
    expect(path.at(path.length).distance).toBeCloseTo(2)
    expect(path.at(path.length / 2).distance).toBeGreaterThan(20)
    expect(path.at(0)).toMatchObject({ share: 0, fromStart: true })
    expect(path.at(path.length)).toMatchObject({ share: 0, fromStart: false })
  })

  it('제자리에서 거리만 바꾸는 길은 로그로 간다', () => {
    const path = flightPath(1, 10000, 0)
    expect(path.at(path.length / 2).distance).toBeCloseTo(100)
  })

  it('걸리는 시간은 1.8초에서 10초 사이다', () => {
    expect(flightSeconds(flightPath(1, 1.1, 0), 0)).toBe(1.8)
    expect(flightSeconds(flightPath(1e-10, 1e10, 1e9), 0)).toBe(10)
  })

  it('진행은 0에서 1까지 늘기만 한다', () => {
    let before = 0
    for (let t = 0; t <= 1; t += 0.01) {
      expect(cruise(t)).toBeGreaterThanOrEqual(before)
      before = cruise(t)
    }
    expect(cruise(0.5)).toBeCloseTo(0.5)
    expect(cruise(1)).toBe(1)
  })
})

describe('행성 위치', () => {
  const at = (id: string, jd: number) => {
    const planet = planetById(id)
    if (!planet) throw new Error(id)
    return planetPosition(planet, jd)
  }

  it('지구는 1월 초에 해에 가장 가깝다', () => {
    expect(length(at('earth', 2461409)) / AU).toBeCloseTo(0.9833, 3)
  })

  it('2027년 2월 19일 화성 충에 지구와 화성이 0.68 AU로 가까워진다', () => {
    const gap = distance(at('earth', 2461456), at('mars', 2461456)) / AU
    expect(gap).toBeGreaterThan(0.66)
    expect(gap).toBeLessThan(0.7)
  })

  it('위성은 모행성에서 제 궤도만큼 떨어져 있다', () => {
    for (const moon of PLANETS.filter((p) => p.around)) {
      const gap =
        distance(at(moon.id, 2461400), at(moon.around?.host ?? '', 2461400)) /
        KM
      expect(gap / (moon.around?.km ?? 1)).toBeCloseTo(1, 1)
    }
  })
})

describe('거리 표기와 방향', () => {
  it('언어에 맞는 단위로 읽는다', () => {
    expect(formatDistance(6e-4, 'en')).toBe('124 AU')
    expect(formatDistance(6, 'en')).toBe('19.6 light years')
    expect(formatDistance(400, 'en')).toBe('1.30 thousand light years')
    expect(formatDistance(4.2e10, 'en')).toBe('137 billion light years')
    expect(formatDistance(7e4, 'ko')).toBe('22.8만 광년')
    expect(formatDistance(3e9 * LY, 'ko')).toBe('30억 광년')
    expect(formatDistance(40000 * KM, 'ko')).toBe('40,000 km')
  })

  it('어떤 방향을 바라보는 각으로 카메라를 두면 태양 쪽에 선다', () => {
    const toward: [number, number, number] = [3, -4, 12]
    const back = headingVector(headingToward(toward))
    expect(back[0]).toBeCloseTo(-3 / 13)
    expect(back[2]).toBeCloseTo(-12 / 13)
  })
})
