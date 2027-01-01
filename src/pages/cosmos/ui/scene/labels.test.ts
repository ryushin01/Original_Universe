/** 이름표 고르기: 중요한 것부터, 겹치지 않게, 막힌 자리는 비움 */
import { labelBox, lettersOf, placeLabels } from './labels'
import type { Candidate } from './labels'

const make = (
  key: string,
  x: number,
  y: number,
  score: number,
  more: Partial<Candidate> = {},
): Candidate => ({
  key,
  x,
  y,
  dx: 0,
  dy: 0,
  letters: lettersOf(key),
  score,
  centered: false,
  spare: false,
  small: true,
  ...more,
})
const room = {
  width: 1440,
  height: 900,
  blocked: [],
  discs: [],
  most: 24,
  mostSpare: 18,
}

describe('이름표 고르기', () => {
  it('겹치면 더 중요한 것만 남긴다', () => {
    const placed = placeLabels(
      [make('Alpha', 500, 400, 1), make('Betelgeuse', 510, 404, 9)],
      room,
    )
    expect(placed.map((p) => p.key)).toEqual(['Betelgeuse'])
  })

  it('정해진 수를 넘지 않는다', () => {
    const many = Array.from({ length: 80 }, (_, i) =>
      make(`S${i}`, 60 + (i % 10) * 130, 40 + Math.floor(i / 10) * 90, i),
    )
    expect(placeLabels(many, room)).toHaveLength(24)
    expect(
      placeLabels(
        many.map((c) => ({ ...c, spare: true })),
        { ...room, mostSpare: 5 },
      ),
    ).toHaveLength(5)
  })

  it('글자 묶음과 정보 창 자리에는 놓지 않는다', () => {
    const blocked = [[0, 0, 440, 245]] as const
    expect(
      placeLabels([make('Sun', 100, 100, 9), make('Vega', 600, 100, 1)], {
        ...room,
        blocked,
      }).map((p) => p.key),
    ).toEqual(['Vega'])
  })

  it('큰 천체의 원반 위에는 다른 이름표를 놓지 않고, 자기 이름표는 옆에 붙인다', () => {
    const discs = [{ x: 700, y: 450, r: 120 }]
    const placed = placeLabels(
      [
        make('가려진 별', 720, 460, 5),
        make('시리우스', 700, 450, 9, { dx: 120 }),
      ],
      { ...room, discs },
    )
    expect(placed.map((p) => p.key)).toEqual(['시리우스'])
  })

  it('가운데에 놓는 이름표는 화면 밖으로 나가지 않는다', () => {
    const box = labelBox(
      make('Horologium–Reticulum Supercluster', 5, 300, 1, { centered: true }),
      11,
      390,
    )
    expect(box[0]).toBeGreaterThanOrEqual(6)
  })
})
