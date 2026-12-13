/**
 * 테스트: 행성·위성 표면 질감 설정과 고해상도 지도로 바꾸는 판단
 */
import { describe, expect, it } from 'vitest'
import { BODY_IDS } from '../../../model/solar/bodies'
import {
  HD_DISTANCE,
  HD_TEXTURES,
  SURFACE,
  eclipseShadow,
  hdReachable,
  occludersOf,
  reddens,
  shadowFrom,
  surfaceUniforms,
  wantsHd,
} from './surface'

/** 저장소 파일 읽기 (tsconfig에 node 타입을 넣지 않으므로 런타임 내장 모듈을 씀) */
const fs = (
  globalThis as unknown as {
    process: {
      getBuiltinModule(id: 'node:fs'): {
        existsSync(path: string): boolean
        readFileSync(path: string, encoding: 'utf8'): string
      }
    }
  }
).process.getBuiltinModule('node:fs')

describe('표면 질감 설정', () => {
  it('가스 행성은 굴곡·바다 반사·대기빛 없이 띠가 흐르고, 목성에는 대적점 소용돌이가 있다', () => {
    expect(surfaceUniforms('jupiter')).toEqual({
      bump: 0,
      ocean: 0,
      height: undefined,
      haze: undefined,
      sunset: undefined,
      flow: 0.012,
      swirl: [0.3674, 0.3841, 0.035, 2.5],
    })
    expect(surfaceUniforms('moon').flow).toBe(0)
  })

  it('지구만 바다 반사가 있고, 지구·달·화성·수성·세레스는 실제 고도 지도를 쓴다', () => {
    expect(BODY_IDS.filter((id) => surfaceUniforms(id).ocean > 0)).toEqual([
      'earth',
    ])
    expect(BODY_IDS.filter((id) => surfaceUniforms(id).height).sort()).toEqual([
      'ceres',
      'earth',
      'mars',
      'mercury',
      'moon',
    ])
  })

  it('높이 지도 파일이 있고 출처가 문서에 적혀 있다', () => {
    const doc = fs.readFileSync('docs/data-sources.md', 'utf8')
    for (const look of Object.values(SURFACE)) {
      if (!look.height) continue
      expect(
        fs.existsSync(`public/textures/${look.height}.webp`),
        look.height,
      ).toBe(true)
      expect(doc.includes(`\`${look.height}\``), look.height).toBe(true)
    }
  })

  it('화성의 노을은 푸르고 지구의 노을은 붉다', () => {
    const blue = (hex: string) => parseInt(hex.slice(5, 7), 16)
    const red = (hex: string) => parseInt(hex.slice(1, 3), 16)
    const mars = surfaceUniforms('mars').sunset![0]
    const earth = surfaceUniforms('earth').sunset![0]
    expect(blue(mars)).toBeGreaterThan(red(mars))
    expect(red(earth)).toBeGreaterThan(blue(earth))
  })
})

describe('고해상도 지도로 바꾸기', () => {
  const fresh = { requested: false, smallTextures: false }

  it('고해상도 지도가 있는 천체에 반지름의 8배 안으로 다가가면 받는다', () => {
    expect(wantsHd('earth', HD_DISTANCE * 1 - 0.1, 1, fresh)).toBe(true)
    expect(wantsHd('earth', HD_DISTANCE * 1 + 0.1, 1, fresh)).toBe(false)
  })

  it('이미 요청했거나 작은 텍스처 기기이거나 지도가 없는 천체면 받지 않는다', () => {
    expect(wantsHd('earth', 1, 1, { ...fresh, requested: true })).toBe(false)
    expect(wantsHd('earth', 1, 1, { ...fresh, smallTextures: true })).toBe(
      false,
    )
    expect(wantsHd('neptune', 1, 1, fresh)).toBe(false)
  })

  it('온라인이면 받고, 오프라인이면 캐시에 남아 있을 때만 받는다', async () => {
    const cached = {
      match: (u: string) =>
        Promise.resolve(u.includes('earth') ? {} : undefined),
    }
    expect(await hdReachable('textures-hd/moon.webp', true, undefined)).toBe(
      true,
    )
    expect(await hdReachable('textures-hd/earth.webp', false, cached)).toBe(
      true,
    )
    expect(await hdReachable('textures-hd/moon.webp', false, cached)).toBe(
      false,
    )
    // Cache Storage가 없거나 찾다 실패하면 받지 않음
    expect(await hdReachable('textures-hd/earth.webp', false, undefined)).toBe(
      false,
    )
    const broken = { match: () => Promise.reject(new Error('막힘')) }
    expect(await hdReachable('textures-hd/earth.webp', false, broken)).toBe(
      false,
    )
  })

  it('고해상도 지도 파일이 모두 있다', () => {
    for (const id of HD_TEXTURES)
      expect(fs.existsSync(`public/textures-hd/${id}.webp`), id).toBe(true)
  })
})

describe('일식·월식', () => {
  it('지구에는 달이, 달에는 지구가, 목성에는 갈릴레이 위성 넷이 그림자를 드리운다', () => {
    expect(occludersOf('earth')).toEqual(['moon'])
    expect(occludersOf('moon')).toEqual(['earth'])
    expect(occludersOf('jupiter').sort()).toEqual([
      'callisto',
      'europa',
      'ganymede',
      'io',
    ])
    expect(occludersOf('io')).toEqual(['jupiter'])
    expect(occludersOf('mars')).toEqual([])
  })

  it('월식 때 지구 그림자만 붉은빛을 남긴다', () => {
    expect(reddens('earth')).toBe(true)
    expect(reddens('moon')).toBe(false)
  })

  // 태양의 겉보기 반지름 (1 AU에서 약 0.00465 라디안)
  const SUN = 695_700 / 149_597_870.7

  it('개기일식(달이 가까운 근지점): 달의 본그림자는 지구에서 아주 작고, 반그림자는 지구 반지름의 절반쯤이다', () => {
    const s = eclipseShadow(1737.4, 6371, 363_300 - 6371, SUN, 1)
    expect(s.umbra).toBeGreaterThan(0)
    expect(s.umbra).toBeLessThan(0.02)
    expect(s.penumbra).toBeGreaterThan(0.4)
    expect(s.penumbra).toBeLessThan(0.65)
    expect(s.maxCover).toBe(1)
  })

  it('개기월식: 지구 본그림자는 달 지름의 1.3배쯤으로 달을 다 덮는다', () => {
    const s = eclipseShadow(6371, 1737.4, 384_400, SUN, 1)
    // 본그림자 반지름이 달 반지름(1)의 2.6배 안팎
    expect(s.umbra).toBeGreaterThan(2.3)
    expect(s.umbra).toBeLessThan(2.9)
  })

  it('금환식처럼 본그림자가 닿지 않으면 가운데도 일부만 가려진다', () => {
    const s = eclipseShadow(1737.4, 6371, 406_000, SUN * 1.02, 1)
    expect(s.umbra).toBe(0)
    expect(s.maxCover).toBeLessThan(1)
    expect(s.maxCover).toBeGreaterThan(0.8)
  })

  it('그림자 크기는 받는 천체의 화면 반지름에 비례한다', () => {
    const a = eclipseShadow(1821, 69_911, 421_700, SUN / 5.2, 1)
    const b = eclipseShadow(1821, 69_911, 421_700, SUN / 5.2, 3)
    expect(b.penumbra).toBeCloseTo(a.penumbra * 3, 10)
    // 이오의 그림자는 목성 위에서 작은 점 (목성 반지름의 4% 안팎)
    expect(a.penumbra).toBeLessThan(0.05)
  })

  it('실제 위치로 거리를 구하고, 위치를 모르면 그림자를 끈다', () => {
    const earth = [1, 0, 0]
    const moon = [1 + 384_400 / 149_597_870.7, 0, 0]
    const s = shadowFrom('moon', 'earth', moon, earth, 1, 1)
    expect(s?.red).toBe(1)
    expect(s?.umbra).toBeGreaterThan(2.3)
    expect(shadowFrom('earth', 'moon', earth, moon, 1, 1)?.red).toBe(0)
    expect(shadowFrom('earth', 'moon', null, moon, 1, 1)).toBeNull()
    expect(shadowFrom('earth', 'moon', earth, null, 1, 1)).toBeNull()
  })
})
