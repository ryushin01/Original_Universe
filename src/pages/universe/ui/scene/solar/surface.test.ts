/**
 * 테스트: 행성·위성 표면 질감 설정과 고해상도 지도로 바꾸는 판단
 */
import { describe, expect, it } from 'vitest'
import { BODY_IDS } from '../../../model/solar/bodies'
import {
  HD_DISTANCE,
  HD_TEXTURES,
  SURFACE,
  hdReachable,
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
  it('설정이 없는 천체는 굴곡·바다 반사·대기빛이 모두 꺼진다', () => {
    expect(surfaceUniforms('jupiter')).toEqual({
      bump: 0,
      ocean: 0,
      height: undefined,
      haze: undefined,
      sunset: undefined,
    })
  })

  it('지구만 바다 반사가 있고, 지구·달·화성은 실제 고도 지도를 쓴다', () => {
    expect(BODY_IDS.filter((id) => surfaceUniforms(id).ocean > 0)).toEqual([
      'earth',
    ])
    expect(BODY_IDS.filter((id) => surfaceUniforms(id).height).sort()).toEqual([
      'earth',
      'mars',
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
    const cached = (u: string) =>
      Promise.resolve(u.includes('earth') ? {} : undefined)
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
    expect(
      await hdReachable('textures-hd/earth.webp', false, () =>
        Promise.reject(new Error('막힘')),
      ),
    ).toBe(false)
  })

  it('고해상도 지도 파일이 모두 있다', () => {
    for (const id of HD_TEXTURES)
      expect(fs.existsSync(`public/textures-hd/${id}.webp`), id).toBe(true)
  })
})
