/**
 * 시뮬레이션 상태(WorldState)의 타입 정의입니다. "지금 우주가 어떤가"를 이 객체 하나가 모두 담습니다.
 *
 * 이 상태는 불변(immutable)으로 다룹니다. 값을 고치지 않고, 바뀐 부분만 새로 만든 "새 상태"를 돌려줍니다.
 * 덕분에 ① 이전 상태와 === 비교만으로 바뀌었는지 알 수 있고 ② 엔진을 순수 함수로 두어 테스트하기 쉽고
 * ③ 상태를 그대로 워커(3D)로 복사해 보낼 수 있습니다.
 */
import type { Text } from '@/shared/i18n'
import type { Vec3 } from '@/shared/lib'
import type { ScaleId } from '../view'
import type { BodyId } from '../solar/bodies'
import type { OrbitOverride } from '../solar/ephemeris'
import type {
  DeflectMethod,
  ImpactOutcome,
  ImpactorKind,
} from '../hazards/impact'
import type { StormClass } from '../hazards/storm'
import type { BlastKind } from '../hazards/stellar'
import type { IntruderKind } from '../hazards/flyby'
import type { NBody } from '../hazards/nbody'
import type { ProjectKind } from '../projects/catalog'
import type { CivLevelId } from './civilization'
import type { RoundEvent } from '../war/combat'
import type { Calamity, SiteId } from '../mythic/catalog'
import type { FactionId, FleetSize, MegaweaponId } from '../war/catalog'

// 문명 단계 (카르다쇼프 척도)
export interface CivState {
  level: CivLevelId | null
  /** 단계를 정하며 지은 구조물 (단계를 내리면 이것만 허묾) */
  granted: ProjectKind[]
}

// 지었거나 짓는 중인 구조물
export interface Structure {
  id: number
  kind: ProjectKind
  startYear: number
  completeYear: number
  /** 완공을 알렸는지 */
  done: boolean
}

// 충돌체로 보낸 편향 임무 하나
export interface DeflectionMission {
  id: number
  method: DeflectMethod
  count: number
  launchYear: number
  arriveYear: number
  /** 닿은 뒤 만드는 빗나감 거리 (km) */
  missKm: number
  // 탐사선이 닿아 효과가 반영됐는지
  applied: boolean
  /** 행성 방위 요격망이 자동으로 보냄 */
  auto: boolean
}

// 충돌체 (다가오는 중이거나 이미 맞았거나 빗나감)
export interface Impact {
  id: number
  // 소행성 임시 이름 (예: 2026 VK3)
  designation: string
  target: BodyId
  kind: ImpactorKind
  diameterM: number
  createdYear: number
  impactYear: number
  /** 다가오는 방향 (단위 벡터, 황도) */
  approach: Vec3
  /** 맞는 곳 (천체 고정 좌표의 단위 벡터) */
  site: Vec3
  // 비켜 가려면 필요한 빗나감 거리
  requiredKm: number
  missions: DeflectionMission[]
  // 다가오는 중 / 맞음 / 빗나감
  status: 'incoming' | 'hit' | 'missed'
  outcome?: ImpactOutcome
  deaths?: number
}

// 태양 폭풍이 천체 하나에 닿는 일
export interface StormHit {
  body: BodyId
  year: number
  done: boolean
}

// 태양 폭풍 (코로나 질량 방출)
export interface Storm {
  id: number
  cls: StormClass
  launchYear: number
  /** 퍼지는 방향의 황경 (도) */
  longitude: number
  hits: StormHit[]
  /** 분출을 알렸는지 (미션은 미래 분출을 미리 예약함) */
  announced: boolean
}

// 별 폭발
export interface Blast {
  id: number
  sourceId: string
  kind: BlastKind
  year: number
  distanceLy: number
  ra: number
  dec: number
  ozoneLoss: number
  magnitude: number | null
  /** 잔해가 태양계에 닿는 해 (가까운 경우) */
  debrisYear: number | null
  debrisDone: boolean
}

// 근접 통과 (다른 별·블랙홀이 지나감)
export interface Flyby {
  id: number
  presetId: string | null
  kind: IntruderKind
  massSun: number
  closestAu: number
  speedKms: number
  inclination: number
  longitude: number
  closestYear: number
  name: Text
  // 다가옴 → N체 계산 중 → 멀어짐 → 끝
  phase: 'approach' | 'nbody' | 'leaving' | 'done'
  /** 항성 엔진으로 늘린 근접 거리 (AU) */
  shiftAu: number
  /** 혜성 소나기가 끝나는 해 */
  showerUntil: number | null
}

// 태양 폭풍이 닿아 생긴 오로라
export interface Aurora {
  body: BodyId
  untilYear: number
  strength: number
}

// 천체가 사라진 까닭: 태양에 삼켜짐, 튕겨 나감, 침입 천체에 붙잡힘, 조석에 찢김, 충돌
export type RemovalReason =
  | 'engulfed'
  | 'ejected'
  | 'captured'
  | 'disrupted'
  | 'collided'
  /** 우주적 존재에게 삼켜짐 */
  | 'devoured'
  /** 우주 대전의 행성 파괴포에 부서짐 */
  | 'destroyed'

// 지구 상태
export interface EarthState {
  /** 기후 평형을 따라가는 평균 기온 (°C, 충돌 겨울 제외) */
  tempC: number
  /** 충돌 겨울로 잠시 내려간 기온 (°C, 음수) */
  coolingC: number
  /** 남은 바다 (0~1) */
  ocean: number
  /** 오존층 (0~1) */
  ozone: number
  /** 생물 다양성 지수 (0~100) */
  biosphere: number
  /** 재해 뒤 인구가 회복 중인 비율 (0~1) */
  popFactor: number
  /** 궤도 이동으로 넓힌 긴반지름 (AU) */
  shiftAu: number
}

/** 격돌 도중 정해진 시각에 터지는 재해 */
export interface BattlePulse {
  year: number
  actor: 'a' | 'b'
  calamity: Calamity
  done: boolean
}

/** 우주적 존재의 격돌 (b가 없으면 홀로 강림해 정해진 날 재앙을 내림) */
export interface Battle {
  id: number
  a: string
  b: string | null
  site: SiteId
  startYear: number
  endYear: number
  pulses: BattlePulse[]
  status: 'raging' | 'over'
  /** 이긴 존재 (끝난 뒤) */
  winner: string | null
  /** 승패를 정하는 시드 (같은 시드면 같은 결과) */
  seed: number
  /** 미션이 만든 격돌 */
  tag?: string
}

/** 우주 대전의 교전 차례 (개전할 때 미리 계산, 때가 되면 기록·여파) */
export interface WarRound {
  year: number
  /** 이 차례 뒤 남은 전력 (처음 전력에 대한 비율) */
  a: number
  b: number
  specials: RoundEvent[]
  broke: 'a' | 'b' | null
  done: boolean
}

/** 두 세력 함대의 우주 대전 (스페이스 오페라 모드) */
export interface War {
  id: number
  a: FactionId
  b: FactionId
  site: SiteId
  size: FleetSize
  /** 행성 파괴포의 표적 (없으면 쏘지 않음) */
  target: BodyId | null
  /** 가세한 신적 존재들 (우주적 존재 id, 내세운 순서) */
  aBeings: string[]
  bBeings: string[]
  /** 내세운 대형 병기 (없으면 null) */
  aWeapon: MegaweaponId | null
  bWeapon: MegaweaponId | null
  startYear: number
  endYear: number
  aPower: number
  bPower: number
  rounds: WarRound[]
  winner: 'a' | 'b'
  status: 'raging' | 'over'
  seed: number
}

// 사건의 성격: 알림, 주의, 경보, 완료
export type Tone = 'info' | 'warn' | 'danger' | 'good'

// 사건 기록 한 줄
/** 사건 기록에서 '보기'를 누르면 옮겨 갈 곳 (규모와 그 규모의 장면 대상 ID) */
export interface LogFocus {
  scale: ScaleId
  id: string
}

export interface LogEvent {
  id: number
  year: number
  text: Text
  tone: Tone
  // 대상이 분명한 사건에만 있음. 사건 기록은 저장·공유하지 않으므로 옛 저장본과 호환 걱정이 없습니다
  focus?: LogFocus
}

// 미션 종류
export type MissionId =
  'deflect' | 'solar-max' | 'mars-spring' | 'move-earth' | 'stop-apep'

// 진행 중이거나 끝난 미션
export interface MissionState {
  id: MissionId
  startYear: number
  endYear: number
  status: 'running' | 'won' | 'lost'
  result: Text | null
  /** 시작할 때의 누적 피해 ($B) */
  startLosses: number
  startBudget: number
}

// 시뮬레이션 상태 전체
export interface WorldState {
  // 지금 시각 (소수 연도)
  year: number
  /** 행성 위치를 계산하는 시각 (빠른 속도에서는 멈춤) */
  orbitYear: number
  // 시간이 흐르는 중인지와 속도 번호
  running: boolean
  speedIndex: number
  // 예산과 쓴 돈 ($B)
  budget: number
  spent: number
  /** 태양 폭풍 등 누적 피해 ($B) */
  losses: number
  structures: Structure[]
  impacts: Impact[]
  storms: Storm[]
  blasts: Blast[]
  flybys: Flyby[]
  auroras: Aurora[]
  /** 근접 통과 중인 N체 계산 (계산용 버퍼라 저장하지 않음) */
  nbody: NBody | null
  // N체 계산 뒤 바뀐 궤도 (천체 → 새 궤도)
  overrides: Partial<Record<BodyId, OrbitOverride>>
  // 사라진 천체와 그 해·까닭
  removed: Partial<Record<BodyId, { year: number; reason: RemovalReason }>>
  /** 사고 실험: 태양을 같은 질량의 블랙홀로 바꿈 */
  sunBlackHole: boolean
  earth: EarthState
  /** 기지별 생존 비율 (0~1) */
  colonyHealth: Partial<Record<ProjectKind, number>>
  /** 우주적 존재의 격돌과 강림 */
  battles: Battle[]
  /** 세력 함대의 우주 대전 */
  wars: War[]
  /** 정한 문명 단계 (카르다쇼프, null이면 자연 성장)와 그 단계가 지은 구조물 */
  civ: CivState
  /** 태양 잠식: 우주적 존재가 해를 물어 줄어든 햇빛 비율 (0~0.95, 몇 달에 걸쳐 회복) */
  solarDim: number
  /** 유성 폭풍: 극대 앞뒤의 정해진 기간에만 활동도를 키움 */
  meteorStorm: { showerId: string; fromYear: number; untilYear: number } | null
  /** 한 번만 알릴 이정표 */
  milestones: string[]
  // 사건 기록 (최근 것이 앞)
  events: LogEvent[]
  mission: MissionState | null
  // 다음에 만들 사건·구조물에 줄 번호 (쓸 때마다 1씩 늘림)
  nextId: number
}
