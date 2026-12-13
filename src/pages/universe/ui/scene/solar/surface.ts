/**
 * 행성·위성 표면 질감 설정 (1.18.0): 표면 굴곡, 바다 반사, 대기빛, 노을, 고해상도 지도.
 * 셰이더(`lib/shaders.ts`의 planetFragment·atmosphereFragment)에 넘길 값을 천체마다 정하고,
 * 카메라가 다가갔을 때 고해상도 지도로 바꿀지 판단합니다. three.js 없이 숫자만 다뤄 시험하기 쉽게 따로 둡니다.
 */
import { BODIES, BODY_IDS } from '../../../model/solar/bodies'
import type { BodyId } from '../../../model/solar/bodies'

/**
 * bump: 표면 굴곡 세기(높이 지도의 이웃 텍셀 차이에 곱함, 0이면 끔),
 * height: 실제 고도로 만든 높이 지도 이름(없으면 표면 사진의 밝기로 굴곡을 어림), ocean: 바다 반사,
 * haze: 표면 가장자리에 더하는 대기 색과 세기, sunset: 대기 가장자리 낮밤 경계의 노을 색과 세기,
 * flow: 가스 행성 띠가 한 주기(40초)에 흐르는 거리(uv), swirl: 소용돌이 [중심 u, 중심 v, 반지름(v 단위), 한 주기 회전각(라디안)]
 */
export interface SurfaceLook {
  bump?: number
  height?: string
  ocean?: number
  haze?: [string, number]
  sunset?: [string, number]
  flow?: number
  swirl?: [number, number, number, number]
}

export const SURFACE: Partial<Record<BodyId, SurfaceLook>> = {
  // 실제 고도(MESSENGER DEM). 고도 범위(약 19 km)가 달과 비슷해 굴곡 세기도 같게
  mercury: { bump: 6, height: 'mercury-height' },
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
  // 실제 고도(Dawn HAMO DTM). 작은 천체라 고도 범위(약 45 km)가 반지름에 견줘 커서 굴곡을 조금 약하게
  ceres: { bump: 4, height: 'ceres-height' },
  io: { bump: 1 },
  europa: { bump: 0.8 },
  ganymede: { bump: 1.4 },
  callisto: { bump: 1.8 },
  titan: { haze: ['#e8a85a', 0.6], sunset: ['#c86a2a', 0.4] },
  pluto: { bump: 1.2 },
  // 대적점: 텍스처에서 남위 약 21°의 가장 붉은 덩어리 가운데 (실제 대적점은 남위 약 22°)
  jupiter: { flow: 0.012, swirl: [0.3674, 0.3841, 0.035, 2.5] },
  saturn: { flow: 0.008 },
  uranus: { flow: 0.004 },
  neptune: { flow: 0.006 },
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
    flow: look?.flow ?? 0,
    swirl: look?.swirl ?? [0, 0, 1, 0],
  }
}

/** 셰이더가 한 천체에 그릴 수 있는 일식 그림자의 최대 수 (GLSL 배열 길이) */
export const MAX_OCCLUDERS = 4

/**
 * 이 천체에 그림자를 드리울 수 있는 천체: 모행성(위성에 드리우는 월식·목성 그림자)과
 * 자기 위성들(지구의 일식, 목성 표면의 위성 그림자)
 */
export function occludersOf(id: BodyId): BodyId[] {
  const parent = BODIES[id].parent
  const moons = BODY_IDS.filter((other) => BODIES[other].parent === id)
  return [...(parent ? [parent] : []), ...moons].slice(0, MAX_OCCLUDERS)
}

/** 그림자 속에 대기를 지나 굽은 붉은빛을 남기는 천체 (개기월식의 붉은 달) */
export const reddens = (id: BodyId) => id === 'earth'

/**
 * 일식 그림자의 크기 (그림자를 받는 천체의 화면 반지름 단위로 옮긴 값).
 * 장면은 위성 크기·거리를 부풀려 두어 그대로 계산하면 그림자가 행성 절반을 덮으므로, 방향은 화면 배치를 따르되
 * 크기는 실제 비율로 정합니다. 가리는 천체에서 거리 distKm만큼 떨어진 곳의 본그림자(빛이 다 가려짐) 반지름은
 * R − d·θ☉, 반그림자(일부 가려짐) 반지름은 R + d·θ☉입니다(θ☉: 태양의 겉보기 반지름, 라디안).
 * 본그림자가 끝난 곳(금환식)에서는 가운데도 태양 원반 면적 비(R ÷ d·θ☉)²만큼만 가려집니다.
 */
export function eclipseShadow(
  occluderKm: number,
  targetKm: number,
  distKm: number,
  sunAngle: number,
  targetVisualRadius: number,
) {
  const spread = distKm * sunAngle
  const scale = targetVisualRadius / targetKm
  return {
    umbra: Math.max(occluderKm - spread, 0) * scale,
    penumbra: (occluderKm + spread) * scale,
    maxCover: Math.min(1, (occluderKm / spread) ** 2),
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
 * 캐시에 남은 것만 씀(없는데 요청하면 실패한 요청만 남음). store는 Cache Storage(`caches`, 안전하지 않은 주소 등에서는 없음)
 */
export function hdReachable(
  url: string,
  online: boolean,
  store: { match(url: string): Promise<unknown> } | undefined,
): Promise<boolean> {
  if (online) return Promise.resolve(true)
  if (!store) return Promise.resolve(false)
  return store.match(url).then(Boolean, () => false)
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

/**
 * 한 천체(id)가 받는 다른 천체(other)의 일식 그림자 값. 두 천체의 실제 위치(AU)와 태양 반지름(태양 = 1)으로
 * 거리와 태양 겉보기 크기를 구해 eclipseShadow에 넘기고, 붉은빛을 남기는지를 더함. 위치를 모르면 null
 */
export function shadowFrom(
  id: BodyId,
  other: BodyId,
  hereAu: readonly number[] | null,
  otherAu: readonly number[] | null,
  sunRadius: number,
  visualRadius: number,
) {
  if (!hereAu || !otherAu) return null
  const AU_KM = 149_597_870.7
  const dist = Math.hypot(
    otherAu[0]! - hereAu[0]!,
    otherAu[1]! - hereAu[1]!,
    otherAu[2]! - hereAu[2]!,
  )
  const sunDist = Math.hypot(hereAu[0]!, hereAu[1]!, hereAu[2]!)
  return {
    ...eclipseShadow(
      BODIES[other].radiusKm,
      BODIES[id].radiusKm,
      dist * AU_KM,
      (sunRadius * BODIES.sun.radiusKm) / (sunDist * AU_KM),
      visualRadius,
    ),
    red: reddens(other) ? 1 : 0,
  }
}
