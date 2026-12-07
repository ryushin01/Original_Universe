/**
 * 스냅숏: 시뮬레이션 상태를 짧은 꼴로 줄여 공유 링크(?s=…)와 브라우저 저장에 담고, 다시 상태로 되돌립니다.
 *
 * 주소와 저장소의 값은 누구나 고칠 수 있는 "외부 입력"입니다. 그래서 되돌리기 전에
 * validateSnapshot이 값을 하나하나 검사하고, 하나라도 이상하면 통째로 버립니다(null).
 * 주소가 길어지지 않게 항목 이름을 짧게 쓰고 값은 배열(튜플)에 순서대로 담습니다.
 */
import { isBodyId } from '../solar/bodies'
import type { BodyId } from '../solar/bodies'
import { MAX_YEAR } from '../solar/sun'
import { PROJECT_BY_KIND } from '../projects/catalog'
import { METEOR_SHOWERS } from '../hazards/meteors'
import type { ProjectKind } from '../projects/catalog'
import { SPEEDS } from './time'
import { initialWorld } from './engine'
import type { OrbitOverride } from '../solar/ephemeris'
import type { RemovalReason, WorldState } from './types'
import { isCivLevelId } from './civilization'
import type { CivLevelId } from './civilization'

/** 공유 링크의 매개변수 이름 (?s=...) */
export const SHARE_PARAM = 's'
// 브라우저 저장에 쓰는 localStorage 키
export const SAVE_KEY = 'original-universe:saves'
/** 이름을 바꾸기 전(1.0.0까지)의 저장 키. 처음 읽을 때 SAVE_KEY로 옮김 */
export const LEGACY_SAVE_KEY = 'universe-simulator:saves'
// 저장할 수 있는 최대 개수
export const MAX_SAVES = 8

/**
 * 주소에 담는 시나리오: 시간·예산·속도·구조물·바뀐 궤도·사라진 천체·지구 상태·태양 잠식.
 * 다가오는 소행성처럼 진행 중인 사건은 담지 않으므로, 그런 사건이 있으면 저장·공유를 막습니다
 * (`hasPendingEvents`).
 */
export interface Snapshot {
  // 형식 버전. 타입이 숫자 1 하나뿐이라, 나중에 형식을 바꾸면 2를 따로 다룰 수 있습니다
  v: 1
  year: number
  speed: number
  budget: number
  /** 누적 피해 ($B) */
  losses?: number
  /** 기지별 생존 비율 */
  colonies?: Partial<Record<ProjectKind, number>>
  /** 예약한 유성 폭풍 [유성우, 시작, 끝] */
  meteor?: [string, number, number]
  /** 우주적 존재에게 물려 줄어든 햇빛 비율 (격돌이 끝난 뒤에도 몇 달 남음) */
  dim?: number
  // 구조물 [종류, 착공 해, 완공 해]
  structures: Array<[ProjectKind, number, number]>
  /**
   * 정한 문명 단계와 그 단계가 지은 구조물 (자연 성장이면 없음).
   * [첫째, ...나머지[]]는 "첫 칸은 문자열, 그 뒤는 구조물 여러 개"인 튜플 타입입니다
   */
  civ?: [string, ...ProjectKind[]]
  // 바뀐 궤도: 천체 → [a, e, i, 승교점, 근일점 편각, 평균 근점 이각, 기준 시각, 태양 질량]
  overrides: Partial<
    Record<
      BodyId,
      [number, number, number, number, number, number, number, number]
    >
  >
  // 사라진 천체 → [해, 까닭]
  removed: Partial<Record<BodyId, [number, RemovalReason]>>
  // 태양 블랙홀 사고 실험
  bh: boolean
  /** 기온, 바다, 오존, 생물권, 인구 비율, 궤도 이동, 충돌 겨울 냉각 (마지막은 없을 수 있음: 옛 링크와 호환) */
  earth:
    | [number, number, number, number, number, number]
    | [number, number, number, number, number, number, number]
  milestones: string[]
}

// 받아들이는 "사라진 까닭" 목록 (검사할 때 씀)
const REASONS: RemovalReason[] = [
  'engulfed',
  'ejected',
  'captured',
  'disrupted',
  'collided',
  'devoured',
  'destroyed',
]

// 상태 → 스냅숏
export function toSnapshot(state: WorldState): Snapshot {
  // Snapshot['overrides']는 그 항목의 타입을 꺼내 쓰는 표기 (인덱스 접근 타입)
  const overrides: Snapshot['overrides'] = {}
  // Object.entries는 키 타입을 string으로 넓혀 버리므로 원래 타입을 알려 줍니다
  for (const [id, o] of Object.entries(state.overrides) as Array<
    [BodyId, OrbitOverride]
  >) {
    const e = o.elements
    overrides[id] = [
      e.a,
      e.e,
      e.i,
      e.node,
      e.argPeri,
      e.meanAnomaly,
      o.epochJd,
      o.sunMass,
    ]
  }
  const removed: Snapshot['removed'] = {}
  for (const [id, r] of Object.entries(state.removed) as Array<
    [BodyId, { year: number; reason: RemovalReason }]
  >)
    removed[id] = [r.year, r.reason]
  const e = state.earth
  return {
    v: 1,
    year: state.year,
    speed: state.speedIndex,
    budget: state.budget,
    losses: state.losses,
    colonies: state.colonyHealth,
    // 아직 끝나지 않은 유성 폭풍이 있을 때만 항목을 넣음. 조건에 따라 객체를 펼쳐 넣는 관용 표현입니다
    ...(state.meteorStorm && state.meteorStorm.untilYear > state.year
      ? {
          meteor: [
            state.meteorStorm.showerId,
            state.meteorStorm.fromYear,
            state.meteorStorm.untilYear,
          ] as [string, number, number],
        }
      : {}),
    // 햇빛이 줄어 있을 때만
    ...(state.solarDim > 0 ? { dim: state.solarDim } : {}),
    structures: state.structures.map((s) => [
      s.kind,
      s.startYear,
      s.completeYear,
    ]),
    // 문명 단계를 정했을 때만
    ...(state.civ.level
      ? {
          civ: [state.civ.level, ...state.civ.granted] as [
            string,
            ...ProjectKind[],
          ],
        }
      : {}),
    overrides,
    removed,
    bh: state.sunBlackHole,
    earth: [
      e.tempC,
      e.ocean,
      e.ozone,
      e.biosphere,
      e.popFactor,
      e.shiftAu,
      e.coolingC,
    ],
    milestones: state.milestones,
  }
}

// 유한한 숫자이고 범위 안인지. `v is number` 타입 가드라, 통과하면 그 뒤로 number로 다룰 수 있습니다
const finite = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

/**
 * 값을 하나하나 검사해 맞지 않으면 null.
 * unknown은 "무엇인지 모르는 값"으로, 검사하기 전에는 아무것도 할 수 없어 any보다 안전합니다
 */
export function validateSnapshot(raw: unknown): Snapshot | null {
  // 객체가 아니면 버림
  if (!raw || typeof raw !== 'object') return null
  // "문자열 키에 모르는 값이 든 객체"로 보고 항목을 하나씩 검사
  const s = raw as Record<string, unknown>
  // 모르는 버전이면 버림
  if (s.v !== 1) return null
  // 시각·속도·예산·피해·햇빛은 범위 안의 숫자여야 함
  if (!finite(s.year, 1900, MAX_YEAR)) return null
  if (!finite(s.speed, 0, SPEEDS.length - 1) || !Number.isInteger(s.speed))
    return null
  if (!finite(s.budget, -1e15, 1e18)) return null
  if (s.losses !== undefined && !finite(s.losses, 0, 1e18)) return null
  if (s.dim !== undefined && !finite(s.dim, 0, 0.95)) return null
  // 유성 폭풍: 아는 유성우이고 시작 ≤ 끝
  if (s.meteor !== undefined) {
    if (!Array.isArray(s.meteor) || s.meteor.length !== 3) return null
    const [shower, from, until] = s.meteor
    if (
      !METEOR_SHOWERS.some((m) => m.id === shower) ||
      !finite(from, 1900, MAX_YEAR) ||
      !finite(until, from as number, MAX_YEAR)
    )
      return null
  }
  // 기지: 아는 구조물 종류이고 0~1
  if (s.colonies !== undefined) {
    if (!s.colonies || typeof s.colonies !== 'object') return null
    for (const [kind, health] of Object.entries(s.colonies))
      if (!Object.hasOwn(PROJECT_BY_KIND, kind) || !finite(health, 0, 1))
        return null
  }
  // 구조물: 터무니없이 긴 목록은 버림
  if (!Array.isArray(s.structures) || s.structures.length > 40) return null
  // 같은 구조물이 두 번 나오지 않는지 보려고 본 종류를 모아 둠
  const seen = new Set<string>()
  for (const item of s.structures) {
    if (!Array.isArray(item) || item.length !== 3) return null
    const [kind, start, complete] = item
    if (
      typeof kind !== 'string' ||
      !Object.hasOwn(PROJECT_BY_KIND, kind) ||
      seen.has(kind)
    )
      return null
    seen.add(kind)
    if (
      !finite(start, 1900, MAX_YEAR) ||
      !finite(complete, start as number, MAX_YEAR)
    )
      return null
  }
  // 문명 단계: 아는 단계이고('지금'은 저장하지 않음) 단계가 지은 구조물은 위 목록에 있어야 함
  if (s.civ !== undefined) {
    if (!Array.isArray(s.civ) || s.civ.length < 1 || s.civ.length > 20)
      return null
    const [level, ...granted] = s.civ
    if (typeof level !== 'string' || !isCivLevelId(level) || level === 'today')
      return null
    for (const kind of granted)
      if (typeof kind !== 'string' || !seen.has(kind)) return null
  }
  // 바뀐 궤도: 아는 천체, 숫자 8개, 궤도 크기·이심률·경사가 말이 되는 범위
  if (!s.overrides || typeof s.overrides !== 'object') return null
  for (const [id, value] of Object.entries(s.overrides)) {
    if (!isBodyId(id) || !Array.isArray(value) || value.length !== 8)
      return null
    const [a, e, i] = value
    if (!finite(a, 0.01, 20_000) || !finite(e, 0, 0.9999) || !finite(i, 0, 180))
      return null
    if (!value.every((x) => typeof x === 'number' && Number.isFinite(x)))
      return null
  }
  // 사라진 천체: 아는 천체와 아는 까닭
  if (!s.removed || typeof s.removed !== 'object') return null
  for (const [id, value] of Object.entries(s.removed)) {
    if (!isBodyId(id) || !Array.isArray(value) || value.length !== 2)
      return null
    if (!finite(value[0], 1900, MAX_YEAR) || !REASONS.includes(value[1]))
      return null
  }
  if (typeof s.bh !== 'boolean') return null
  if (!Array.isArray(s.earth) || (s.earth.length !== 6 && s.earth.length !== 7))
    return null
  // 구조 분해의 기본값: 일곱째가 없으면(옛 링크) 0
  const [temp, ocean, ozone, bio, pop, shift, cooling = 0] = s.earth
  if (
    !finite(temp, -273, 5000) ||
    !finite(ocean, 0, 1) ||
    !finite(ozone, 0, 1) ||
    !finite(bio, 0, 100) ||
    !finite(pop, 0, 1) ||
    !finite(shift, 0, 50) ||
    !finite(cooling, -50, 0)
  )
    return null
  if (
    !Array.isArray(s.milestones) ||
    s.milestones.length > 40 ||
    !s.milestones.every((m) => typeof m === 'string' && m.length < 40)
  )
    return null
  // 모든 검사를 통과했으므로 Snapshot으로 다룹니다 (검사가 타입을 보증)
  return s as unknown as Snapshot
}

// 스냅숏 → 상태. 처음 상태를 만들고 스냅숏의 값으로 덮어씁니다
export function fromSnapshot(snapshot: Snapshot): WorldState {
  const base = initialWorld(snapshot.year)
  const overrides: WorldState['overrides'] = {}
  for (const [id, v] of Object.entries(snapshot.overrides) as Array<
    [BodyId, number[]]
  >)
    overrides[id] = {
      elements: {
        a: v[0],
        e: v[1],
        i: v[2],
        node: v[3],
        argPeri: v[4],
        meanAnomaly: v[5],
      },
      epochJd: v[6],
      sunMass: v[7],
    }
  const removed: WorldState['removed'] = {}
  for (const [id, v] of Object.entries(snapshot.removed) as Array<
    [BodyId, [number, RemovalReason]]
  >)
    removed[id] = { year: v[0], reason: v[1] }
  const [tempC, ocean, ozone, biosphere, popFactor, shiftAu, coolingC = 0] =
    snapshot.earth
  return {
    ...base,
    speedIndex: snapshot.speed,
    budget: snapshot.budget,
    losses: snapshot.losses ?? 0,
    solarDim: snapshot.dim ?? 0,
    colonyHealth: { ...snapshot.colonies },
    meteorStorm: snapshot.meteor
      ? {
          showerId: snapshot.meteor[0],
          fromYear: snapshot.meteor[1],
          untilYear: snapshot.meteor[2],
        }
      : null,
    // 구조물에 번호를 다시 매기고, 이미 완공된 것은 알린 것으로
    structures: snapshot.structures.map(
      ([kind, startYear, completeYear], i) => ({
        id: i + 1,
        kind,
        startYear,
        completeYear,
        done: completeYear <= snapshot.year,
      }),
    ),
    overrides,
    removed,
    civ: snapshot.civ
      ? {
          level: snapshot.civ[0] as CivLevelId,
          granted: snapshot.civ.slice(1) as ProjectKind[],
        }
      : { level: null, granted: [] },
    sunBlackHole: snapshot.bh,
    earth: { tempC, coolingC, ocean, ozone, biosphere, popFactor, shiftAu },
    milestones: snapshot.milestones,
    // 다음 번호는 구조물 수 다음부터
    nextId: snapshot.structures.length + 1,
  }
}

// 스냅숏 → 주소에 넣을 글자 (base64url: 주소에 쓸 수 없는 +, /, =를 바꾼 base64. UTF-8 안전)
export function encodeSnapshot(snapshot: Snapshot): string {
  // JSON 글자를 UTF-8 바이트로
  const bytes = new TextEncoder().encode(JSON.stringify(snapshot))
  // btoa는 "글자 하나 = 바이트 하나"인 문자열만 받으므로 바이트를 글자로 바꿔 이어 붙임
  let binary = ''
  bytes.forEach((b) => (binary += String.fromCharCode(b)))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// 주소의 글자 → 스냅숏 (잘못된 값이면 null)
export function decodeSnapshot(code: string): Snapshot | null {
  try {
    // 지나치게 긴 값은 풀어 보지도 않음
    if (code.length > 20_000) return null
    // base64url을 보통 base64로 되돌리고, 길이가 4의 배수가 되게 =를 채움
    const base64 = code.replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    // 바이트 → 글자 → 값 → 검사. 중간에 무엇이든 실패하면 catch에서 null
    return validateSnapshot(JSON.parse(new TextDecoder().decode(bytes)))
  } catch {
    return null
  }
}
