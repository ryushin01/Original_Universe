/** 여행 영상: 시간표가 끊기지 않고, 정해진 때에 정해진 거리에 있으며, 집으로 돌아온다 */
import { distance as gapOf, length } from '@/shared/lib'
import {
  CITIES,
  FILM_SECONDS,
  chapterAt,
  chaptersOf,
  heightAt,
  makeFilm,
  smoothTable,
} from './film'
import { KM, LY } from './units'

const film = makeFilm(CITIES[0], 2461407, {
  m31: [5e5, 9e4, 5.1e5],
  orion: [44, 407, -39],
})

describe('여행 영상', () => {
  it('땅에서는 위로만 오른다', () => {
    for (let t = 4; t < 50; t += 0.25)
      expect(heightAt(t + 0.25)).toBeGreaterThan(heightAt(t))
    expect(heightAt(14)).toBeCloseTo(2500)
  })

  it.each([
    [74, 9.12e9 * KM],
    [86, 12.2 * LY],
    [104, 137000 * LY],
    [128, 3.44e9 * LY],
    [134, 1.24e11 * LY],
  ])('%d초에 정해진 거리에 있다', (t, d) => {
    expect(film.awayAt(t) / d).toBeGreaterThan(0.7)
    expect(film.awayAt(t) / d).toBeLessThan(1.35)
  })

  it('카메라가 한 걸음에 보는 거리의 절반 넘게 튀지 않는다', () => {
    let before = film.poseAt(36)
    for (let t = 36.05; t <= FILM_SECONDS; t += 0.05) {
      const now = film.poseAt(t)
      const jump =
        gapOf(now.target, before.target) /
        Math.max(now.distance, before.distance)
      expect(jump).toBeLessThan(0.5)
      expect(length(now.way)).toBeCloseTo(1)
      before = now
    }
  })

  it('끝에는 지구 앞으로 돌아온다', () => {
    expect(film.poseAt(FILM_SECONDS).target).toEqual(film.earth)
    expect(film.awayAt(FILM_SECONDS) / KM).toBeLessThan(30000)
  })

  it('장마다 두 언어의 글이 있고 시간 차례대로다', () => {
    for (const city of CITIES) {
      const chapters = chaptersOf(city)
      chapters.forEach((chapter, i) => {
        expect(
          chapter.title.ko &&
            chapter.title.en &&
            chapter.words.ko &&
            chapter.words.en,
        ).toBeTruthy()
        if (i) expect(chapter.at).toBeGreaterThan(chapters[i - 1].at)
      })
      expect(chapterAt(chapters, 0)).toBe(0)
      expect(chapterAt(chapters, 195)).toBe(chapters.length - 1)
    }
  })

  it('곡선은 정해진 점을 지나고 벗어나지 않는다', () => {
    const table: [number, number][] = [
      [0, 0],
      [1, 5],
      [2, 5.1],
      [3, 1],
    ]
    for (const [t, v] of table) expect(smoothTable(table, t)).toBeCloseTo(v)
    for (let t = 1; t < 2; t += 0.05)
      expect(smoothTable(table, t)).toBeLessThanOrEqual(5.1001)
  })
})
