/**
 * 행성·위성 표면 질감 설정 (1.18.0): 표면 굴곡, 바다 반사, 대기빛, 노을, 고해상도 지도.
 * 셰이더(`lib/shaders.ts`의 planetFragment·atmosphereFragment)에 넘길 값을 천체마다 정하고,
 * 카메라가 다가갔을 때 고해상도 지도로 바꿀지 판단합니다. three.js 없이 숫자만 다뤄 시험하기 쉽게 따로 둡니다.
 */
import type { BodyId } from '../../../model/solar/bodies'

/**
 * bump: 표면 굴곡 세기(높이 지도의 이웃 텍셀 차이에 곱함, 0이면 끔),
 * height: 실제 고도로 만든 높이 지도 이름(없으면 표면 사진의 밝기로 굴곡을 어림), ocean: 바다 반사,
 * haze: 표면 가장자리에 더하는 대기 색과 세기, sunset: 대기 가장자리 낮밤 경계의 노을 색과 세기
 */
export interface SurfaceLook {
  bump?: number
  height?: string
  ocean?: number
  haze?: [string, number]
  sunset?: [string, number]
}

export const SURFACE: Partial<Record<BodyId, SurfaceLook>> = {
  mercury: { bump: 2.2 },
  venus: { haze: ['#f6e3b0', 0.55], sunset: ['#ffb070', 0.4] },
  earth: {
    bump: 5,
    height: 'earth-height',
    ocean: 1,
    haze: ['#8cc8ff', 0.5],
    sunset: ['#ff8a4a', 0.75],
  },
  moon: { bump: 6, height: 'moon-height' },
  // 화성의 노을은 먼지가 파란빛을 앞으로 흩뜨려 푸르게 보임 (큐리오시티 2015년 사진)
  mars: {
    bump: 5,
    height: 'mars-height',
    haze: ['#e7b08a', 0.3],
    sunset: ['#7fb2ff', 0.6],
  },
  ceres: { bump: 1.6 },
  io: { bump: 1 },
  europa: { bump: 0.8 },
  ganymede: { bump: 1.4 },
  callisto: { bump: 1.8 },
  titan: { haze: ['#e8a85a', 0.6], sunset: ['#c86a2a', 0.4] },
  pluto: { bump: 1.2 },
}

/** 셰이더 uniform으로 넘길 표면 값 (설정이 없는 천체는 모두 꺼짐) */
export function surfaceUniforms(id: BodyId) {
  const look = SURFACE[id]
  return {
    bump: look?.bump ?? 0,
    ocean: look?.ocean ?? 0,
    height: look?.height,
    haze: look?.haze,
    sunset: look?.sunset,
  }
}

/** 가까이 다가가면 바꿔 끼우는 고해상도 지도가 있는 천체 (public/textures-hd, `pnpm textures:hd`) */
export const HD_TEXTURES: ReadonlySet<BodyId> = new Set<BodyId>([
  'mercury',
  'earth',
  'moon',
  'mars',
  'jupiter',
])

/** 카메라가 천체 반지름의 이만큼 안으로 들어오면 고해상도 지도를 받음 */
export const HD_DISTANCE = 8

/**
 * 고해상도 지도를 지금 받을 수 있는지. 서비스 워커가 미리 받지 않는 파일이라, 오프라인이면 예전에 받아
 * 캐시에 남은 것만 씀(없는데 요청하면 실패한 요청만 남음). match는 Cache Storage 찾기(없는 환경이면 undefined)
 */
export function hdReachable(
  url: string,
  online: boolean,
  match: ((url: string) => Promise<unknown>) | undefined,
): Promise<boolean> {
  if (online) return Promise.resolve(true)
  if (!match) return Promise.resolve(false)
  return match(url).then(Boolean, () => false)
}

/**
 * 고해상도 지도를 받을 때인지: 아직 요청하지 않았고, 작은 텍스처 기기가 아니며,
 * 고해상도 지도가 있는 천체에 충분히 다가갔을 때
 */
export function wantsHd(
  id: BodyId,
  distance: number,
  radius: number,
  { requested, smallTextures }: { requested: boolean; smallTextures: boolean },
) {
  return (
    !requested &&
    !smallTextures &&
    HD_TEXTURES.has(id) &&
    distance < radius * HD_DISTANCE
  )
}
