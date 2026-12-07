/**
 * 규모마다 "고를 수 있는 대상" 목록입니다 (이름표, 목적지 띠, 목적지 바로 가기에 씀).
 * 태양계의 우주적 존재와 우주 대전은 그때그때 생기므로 `being:<id>`, `war:<번호>` 꼴의 id로 따로 다룹니다.
 */
import { both } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'
import { BODIES, BODY_IDS } from './solar/bodies'
import type { BodyId } from './solar/bodies'
import { STARS } from './stars/catalog'
import { GALAXY_OBJECTS } from './galaxy/catalog'
import { LOCAL_GALAXIES } from './local/catalog'
import { COSMIC_STRUCTURES } from './cosmic/catalog'
import type { ScaleId } from './view'
import { BEING_BY_ID } from './mythic/catalog'
import { FACTION_BY_ID } from './war/catalog'
import type { FactionId } from './war/catalog'

// 고를 수 있는 대상 하나: id와 두 언어 이름
export interface SceneObject {
  id: string
  name: Text
}

// 이웃 별 규모의 태양 (별 목록에는 없어 따로 둠)
const SUN: SceneObject = { id: 'sun', name: both('태양', 'Sun') }

// 규모마다 모든 대상 (각 자료 목록에서 id와 이름만 뽑음)
const ALL: Record<ScaleId, SceneObject[]> = {
  solar: BODY_IDS.map((id) => ({ id, name: BODIES[id].name })),
  stars: [SUN, ...STARS.map((s) => ({ id: s.id, name: s.name }))],
  galaxy: GALAXY_OBJECTS.map((o) => ({ id: o.id, name: o.name })),
  local: LOCAL_GALAXIES.map((g) => ({ id: g.id, name: g.name })),
  cosmic: COSMIC_STRUCTURES.map((s) => ({ id: s.id, name: s.name })),
}

/** 목적지 목록에는 넣지 않는 성운·신성·초신성 잔해 (목록이 너무 길어지지 않게, '목적지 바로 가기'에서 고름) */
const EXTRA_GALAXY_OBJECTS = new Set([
  'trifid',
  'rosette',
  'north-america',
  'cats-eye',
  'dumbbell',
  'veil',
  'helix',
  'sn1006',
  'tycho',
  'kepler',
  'cas-a',
  'sn1987a',
  't-crb',
  'rs-oph',
  'v1500-cyg',
  'gk-per',
  'v603-aql',
])

// 규모마다 목적지 띠에 놓을 대상 (화면에 나오는 순서)
const STRIP: Record<ScaleId, string[]> = {
  solar: [
    'sun',
    'mercury',
    'venus',
    'earth',
    'mars',
    'jupiter',
    'saturn',
    'uranus',
    'neptune',
    'pluto',
    'ceres',
    'halley',
    'apophis',
    // satisfies는 "이 값이 그 타입에 맞는지만 검사"합니다. 오타가 난 천체 id를 잡아 주면서 값의 타입은 그대로 둡니다
  ] satisfies BodyId[],
  stars: [
    'sun',
    'alpha-centauri',
    'proxima',
    'barnard',
    'sirius',
    'epsilon-eridani',
    'tau-ceti',
    'vega',
    'arcturus',
    'trappist1',
    'gliese710',
    'betelgeuse',
    'rigel',
  ],
  // 우리 은하는 대표 천체만 (새로 더한 성운·신성은 목적지 바로 가기에서 고름)
  galaxy: GALAXY_OBJECTS.filter((o) => !EXTRA_GALAXY_OBJECTS.has(o.id)).map(
    (o) => o.id,
  ),
  local: [
    'milky-way',
    'andromeda',
    'triangulum',
    'lmc',
    'smc',
    'm32',
    'm110',
    'ngc6822',
    'ic1613',
    'ic10',
    'sagittarius-dsph',
    'fornax',
    'centaurus-a',
    'pinwheel',
    'whirlpool',
    'sombrero',
    'm87',
  ],
  cosmic: [
    'local-group',
    'virgo-cluster',
    'local-void',
    'laniakea',
    'great-attractor',
    'perseus-pisces',
    'coma-cluster',
    'shapley',
    'bootes-void',
    'sloan-great-wall',
    'hcb-great-wall',
    'cmb',
  ],
}

// 그 규모의 모든 대상
export const objectsOf = (scale: ScaleId) => ALL[scale]

// 그 규모의 목적지 띠 대상 (STRIP의 순서대로)
export function destinationsOf(scale: ScaleId): SceneObject[] {
  // id로 바로 찾을 수 있게 Map으로
  const byId = new Map(ALL[scale].map((o) => [o.id, o]))
  return STRIP[scale]
    .map((id) => byId.get(id))
    .filter((o): o is SceneObject => Boolean(o))
}

// 대상의 이름 (없으면 undefined)
export const objectName = (scale: ScaleId, id: string): Text | undefined =>
  ALL[scale].find((o) => o.id === id)?.name

/** 3D에서 고르는 우주적 존재의 id (`being:<존재 id>`) */
export const BEING_PREFIX = 'being:'
// 존재 id ↔ 장면 id
export const beingSceneId = (beingId: string) => `${BEING_PREFIX}${beingId}`
export const beingIdOf = (sceneId: string): string | null =>
  sceneId.startsWith(BEING_PREFIX) ? sceneId.slice(BEING_PREFIX.length) : null

// 한 번 만든 대상을 기억해 두는 곳
const beingObjects = new Map<string, SceneObject>()

/** 우주적 존재의 이름표 대상 (같은 존재는 같은 객체라 이름표 DOM을 다시 만들지 않음) */
export function beingObject(beingId: string): SceneObject {
  let object = beingObjects.get(beingId)
  if (!object) {
    object = {
      id: beingSceneId(beingId),
      name: BEING_BY_ID[beingId].name,
    }
    beingObjects.set(beingId, object)
  }
  return object
}

/** 3D에서 고르는 우주 대전의 id (`war:<전쟁 번호>`) */
export const WAR_PREFIX = 'war:'
export const warSceneId = (warId: number) => `${WAR_PREFIX}${warId}`
export const warIdOf = (sceneId: string): number | null =>
  sceneId.startsWith(WAR_PREFIX)
    ? Number(sceneId.slice(WAR_PREFIX.length))
    : null

const warObjects = new Map<number, SceneObject>()

/** 우주 대전의 이름표 대상: '연방 대 제국' */
export function warObject(war: {
  id: number
  a: FactionId
  b: FactionId
}): SceneObject {
  let object = warObjects.get(war.id)
  if (!object) {
    const a = FACTION_BY_ID[war.a].short
    const b = FACTION_BY_ID[war.b].short
    object = {
      id: warSceneId(war.id),
      name: both(`${a.ko} 대 ${b.ko}`, `${a.en} vs ${b.en}`),
    }
    warObjects.set(war.id, object)
  }
  return object
}
