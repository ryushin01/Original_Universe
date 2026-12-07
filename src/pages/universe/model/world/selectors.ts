/**
 * 선택자(selector) 모음입니다. 시뮬레이션 상태에서 "화면과 엔진이 알고 싶은 값"을 계산해 꺼냅니다.
 *
 * 상태에는 꼭 필요한 값(시각, 구조물, 사건)만 두고, 태양의 지금 밝기·행성 위치·기온·인구·에너지처럼
 * 계산으로 얻을 수 있는 값은 저장하지 않고 여기서 그때그때 구합니다. 저장한 값끼리 어긋날 일이 없어집니다.
 */
import { clamp, jdToYear, length, scale, yearToJd } from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import { BODIES, BODY_IDS } from '../solar/bodies'
import type { BodyId } from '../solar/bodies'
import { heliocentricElements, satelliteOffsetKm } from '../solar/ephemeris'
import type { OrbitOverride } from '../solar/ephemeris'
import { positionFromElements } from '../solar/kepler'
import type { Elements } from '../solar/kepler'
import { orbitClockYear, sunAgeGyr, sunAt } from '../solar/sun'
import type { SunState } from '../solar/sun'
import {
  habitableZone,
  insolation,
  livability,
  scaledTemperature,
} from '../solar/climate'
import { ELEVATOR_DISCOUNT, PROJECT_BY_KIND } from '../projects/catalog'
import type { ProjectKind } from '../projects/catalog'
import { indexOf, positionOf } from '../hazards/nbody'
import { intruderPosition, flybyGeometry } from '../hazards/flyby'
import { activeShower, METEOR_STORM_FACTOR } from '../hazards/meteors'
import type { Flyby, Storm, Structure, WorldState } from './types'
import { civLevel, civWasteHeatC, wasteHeatC } from './civilization'

// 1 AU (km)와 태양 반지름 (AU)
export const AU_KM = 149_597_870.7
const SUN_RADIUS_AU = 695_700 / AU_KM

// ── 태양 ──
// 화면이 보는 태양: 진화 모형의 상태에 블랙홀 사고 실험 여부를 더함
export interface SunView extends SunState {
  blackHole: boolean
}

// 지금 태양 상태
export function sunState(state: WorldState): SunView {
  const sun = sunAt(sunAgeGyr(state.year))
  if (!state.sunBlackHole) return { ...sun, blackHole: false }
  // 같은 질량의 블랙홀: 빛이 없고 사건의 지평선(태양 질량이면 약 3km)만 남음
  return {
    ...sun,
    luminosity: 0,
    radius: (2.95 / 695_700) * sun.mass,
    temperature: 0,
    blackHole: true,
  }
}

// 태양 반지름 (AU). 행성을 삼키는지 판정할 때 씁니다
export const sunRadiusAu = (state: WorldState) =>
  sunState(state).radius * SUN_RADIUS_AU

// ── 구조물 ──
// 완공됐는지
export const isComplete = (state: WorldState, s: Structure) =>
  state.year >= s.completeYear

// 그 구조물을 다 지었는지
export const hasProject = (state: WorldState, kind: ProjectKind) =>
  state.structures.some((s) => s.kind === kind && isComplete(state, s))

// 짓기 시작한 구조물 (없으면 undefined)
export const startedProject = (state: WorldState, kind: ProjectKind) =>
  state.structures.find((s) => s.kind === kind)

// 건설 진행률 (0~1). 분모가 0이 되지 않게 받침
export const projectProgress = (state: WorldState, s: Structure) =>
  clamp(
    (state.year - s.startYear) / Math.max(1e-9, s.completeYear - s.startYear),
    0,
    1,
  )

/** 문명 단계가 지은 구조물은 이미 오래전에 완공되어 다 자란 것으로 셈 (다이슨 구가 햇빛을 다 모으는 등) */
const MATURE_YEARS = 1000

/** 완공 뒤 지난 해 (안 지었으면 null) */
export function yearsSinceComplete(
  state: WorldState,
  kind: ProjectKind,
): number | null {
  const s = state.structures.find((x) => x.kind === kind)
  if (!s || state.year < s.completeYear) return null
  const age = state.year - s.completeYear
  return state.civ.granted.includes(kind) ? age + MATURE_YEARS : age
}

// 건설 비용. 우주 엘리베이터가 있으면 다른 구조물이 싸집니다
export function projectCost(state: WorldState, kind: ProjectKind): number {
  const base = PROJECT_BY_KIND[kind].costB
  return kind !== 'space-elevator' && hasProject(state, 'space-elevator')
    ? base * ELEVATOR_DISCOUNT
    : base
}

/** 지구에 오는 햇빛을 가리는 비율 (태양 가림막이 있으면 2%) */
export const shadeFraction = (state: WorldState) =>
  hasProject(state, 'sunshade') ? 0.02 : 0

/** 다이슨 구조물이 모으는 태양빛 비율 (완공 뒤 서서히 늘어남) */
export function dysonCapture(state: WorldState): {
  swarm: number
  sphere: number
} {
  const swarmAge = yearsSinceComplete(state, 'dyson-swarm')
  const sphereAge = yearsSinceComplete(state, 'dyson-sphere')
  return {
    swarm: swarmAge === null ? 0 : 0.01 * Math.min(1, swarmAge / 100),
    sphere: sphereAge === null ? 0 : Math.min(1, sphereAge / 500),
  }
}

/** 다이슨 구 껍질 반지름 (AU) */
export const DYSON_SPHERE_AU = 2

// ── 천체 위치 ──
// 사라진 천체인지 (위성은 모행성이 사라져도 사라진 것으로)
export const isRemoved = (state: WorldState, id: BodyId): boolean => {
  if (state.removed[id]) return true
  const parent = BODIES[id].parent
  return parent ? Boolean(state.removed[parent]) : false
}

/** 태양 질량이 줄어 넓어진 궤도 배율 */
export function expansion(state: WorldState, id: BodyId): number {
  const override = state.overrides[id]
  return (override?.sunMass ?? 1) / sunState(state).mass
}

/**
 * 공전 위상을 계산할 시각 (율리우스일). 태양이 질량을 잃으면 공전 각속도가 n ∝ M²로
 * 느려지므로 실제 시각 대신 공전 시계(∫(M/M☉)² dt)로 잽니다.
 * N체 계산 뒤의 궤도는 그때 질량 M₀ 기준이므로 (M/M₀)²만큼 흐름
 */
function orbitPhaseJd(year: number, override?: OrbitOverride): number {
  if (!override) return yearToJd(orbitClockYear(year))
  const epochYear = jdToYear(override.epochJd)
  const elapsed =
    (orbitClockYear(year) - orbitClockYear(epochYear)) / override.sunMass ** 2
  return override.epochJd + elapsed * 365.25
}

/** 지금 태양 기준 궤도 요소 (질량 손실·궤도 이동 반영) */
export function bodyElements(state: WorldState, id: BodyId): Elements | null {
  if (isRemoved(state, id)) return null
  const override = state.overrides[id]
  const el = heliocentricElements(
    id,
    orbitPhaseJd(state.orbitYear, override),
    override,
  )
  if (!el) return null
  // 궤도를 넓히고, 지구는 궤도 이동 구조물로 옮긴 만큼 더함
  const f = expansion(state, id)
  const shift = id === 'earth' ? state.earth.shiftAu : 0
  return { ...el, a: el.a * f + shift }
}

/** 태양 기준 위치 (AU, 황도). 위성은 모행성 + 실제 거리 */
export function bodyPositionAu(state: WorldState, id: BodyId): Vec3 | null {
  if (id === 'sun') return [0, 0, 0]
  if (isRemoved(state, id)) return null
  const body = BODIES[id]
  // 위성: 모행성 위치에 모행성 기준 위치를 더함. 자기 자신을 다시 부르는 재귀로 모행성 위치를 구합니다
  if (body.parent) {
    const parent = bodyPositionAu(state, body.parent)
    if (!parent) return null
    const off = satelliteOffsetKm(id, yearToJd(state.orbitYear))
    return [
      parent[0] + off[0] / AU_KM,
      parent[1] + off[1] / AU_KM,
      parent[2] + off[2] / AU_KM,
    ]
  }
  // N체 계산 중이면 그 계산의 위치를 씀 (0번이 태양이므로 태양 기준으로 뺌)
  const nb = state.nbody
  if (nb) {
    const i = indexOf(nb, id)
    if (i >= 0) {
      const p = positionOf(nb, i)
      const s = positionOf(nb, 0)
      return [p[0] - s[0], p[1] - s[1], p[2] - s[2]]
    }
  }
  // 평소에는 궤도 요소에서 위치를 구함
  const el = bodyElements(state, id)
  if (!el) return null
  return positionFromElements(el)
}

/** 미래 시각의 위치 (N체 계산 없이 궤도 요소로). 상태를 복사해 시각만 바꿔 같은 함수를 부릅니다 */
export function bodyPositionAt(
  state: WorldState,
  id: BodyId,
  year: number,
): Vec3 | null {
  return bodyPositionAu({ ...state, orbitYear: year, nbody: null }, id)
}

/**
 * ── 햇빛과 기온 ──
 * 오늘(원래 궤도, 태양 광도 1)의 받는 햇빛
 */
function baselineInsolation(id: BodyId): number {
  const host = BODIES[id].parent ?? id
  const el = heliocentricElements(host, 2451545)
  if (!el) return 1
  return insolation(1, el.a, el.e)
}

/** 우주적 존재가 해를 물어 태양계에 닿는 햇빛 비율 (1이면 그대로) */
export const sunlightFactor = (state: WorldState) => 1 - state.solarDim

/** 지금 받는 햇빛 (오늘 지구 = 1). 궤도 평균, 다이슨 구 바깥은 어두움 */
export function bodyInsolation(state: WorldState, id: BodyId): number {
  if (id === 'sun') return 0
  // 위성은 모행성의 궤도로 계산
  const host = BODIES[id].parent ?? id
  const el = bodyElements(state, host)
  if (!el) return 0
  const sun = sunState(state)
  let s = insolation(
    sun.luminosity * sunlightFactor(state),
    el.a,
    el.e,
    id === 'earth' ? shadeFraction(state) : 0,
  )
  // 다이슨 구 바깥이면 구가 모은 만큼 줄어듦
  if (el.a > DYSON_SPHERE_AU) s *= 1 - dysonCapture(state).sphere
  return s
}

// 지구 기온 = 기후 평형 기온 + 충돌 겨울 (지구가 사라졌으면 null)
export function earthTemperatureC(state: WorldState): number | null {
  if (isRemoved(state, 'earth')) return null
  return state.earth.tempC + state.earth.coolingC
}

/**
 * 화성 대기: 기압(bar)과 방패·테라포밍으로 오른 기온.
 * 1 − e^(−t/τ) 꼴은 처음에 빨리 오르다가 서서히 한도에 다가가는 곡선입니다
 */
export function marsAtmosphere(state: WorldState): {
  pressureBar: number
  bonusC: number
} {
  const shield = yearsSinceComplete(state, 'mars-shield')
  const terraform = yearsSinceComplete(state, 'terraform-mars')
  const shieldBonus = shield === null ? 0 : 4 * Math.min(1, shield / 50)
  const terraBonus =
    terraform === null ? 0 : 75 * (1 - Math.exp(-terraform / 150))
  const pressure =
    0.006 +
    (shield === null ? 0 : 0.004 * Math.min(1, shield / 100)) +
    (terraform === null ? 0 : 0.8 * (1 - Math.exp(-terraform / 200)))
  return { pressureBar: pressure, bonusC: shieldBonus + terraBonus }
}

/** 천체의 지금 평균 기온 (°C) */
export function bodyTemperatureC(state: WorldState, id: BodyId): number | null {
  if (isRemoved(state, id)) return null
  if (id === 'sun') return sunState(state).temperature - 273.15
  if (id === 'earth') return earthTemperatureC(state)
  // 오늘보다 햇빛이 몇 배인지로 기온을 비례
  const ratio = bodyInsolation(state, id) / baselineInsolation(id)
  const base = scaledTemperature(BODIES[id].meanTempC, ratio)
  return id === 'mars' ? base + marsAtmosphere(state).bonusC : base
}

// 지금 태양 밝기의 거주 가능 영역 (0으로 나누지 않게 아주 작은 값으로 받침)
export function habitableZoneNow(state: WorldState) {
  return habitableZone(Math.max(sunState(state).luminosity, 1e-9))
}

/** 태양과의 지금 거리 (AU) */
export function bodyDistanceAu(state: WorldState, id: BodyId): number | null {
  const p = bodyPositionAu(state, id)
  return p ? length(p) : null
}

// ── 문명 ──
// 지금 인류가 쓰는 에너지 (W)
const POWER_NOW_W = 1.9e13
/** 지구에서 쓰는 에너지의 한도 (W) */
export const EARTH_POWER_CAP_W = 1e17
/** 문명 에너지가 해마다 느는 비율 (연속 복리) */
export const POWER_GROWTH = 0.015
// 태양 광도 (W)
const SUN_LUMINOSITY_W = 3.828e26
/** 문명 에너지의 1인당 기준이 되는 지금 인구 */
const POP_NOW = 8.2e9

/** 자연 성장으로 늘어난 문명 에너지 (W, 지금 인구 기준, 지구에서 쓰는 한도까지) */
export const grownPower = (year: number) =>
  Math.min(
    EARTH_POWER_CAP_W,
    POWER_NOW_W * Math.exp(POWER_GROWTH * Math.max(0, year - 2026)),
  )

/** 지구 인구 기준선 (2080년대 약 103억 명에서 멈춤) */
export function baselinePopulation(year: number): number {
  if (year <= 2026) return 8.2e9
  return 1e9 * (10.3 - 2.1 * Math.exp(-(year - 2026) / 25))
}

// 지구 인구 = 기준선 × 재해 뒤 회복 비율 × 살 수 있는 정도
export function earthPopulation(state: WorldState): number {
  const t = earthTemperatureC(state)
  if (t === null) return 0
  return (
    baselinePopulation(state.year) *
    state.earth.popFactor *
    livability(t, state.earth.ocean)
  )
}

/** 사람이 사는 기지 */
export const COLONY_KINDS: ProjectKind[] = [
  'moon-base',
  'mars-city',
  'titan-base',
  'oneill',
  'ringworld',
]

/** 기지가 있는 천체의 환경 (0~1) */
function colonyEnvironment(state: WorldState, kind: ProjectKind): number {
  const anchor = PROJECT_BY_KIND[kind].anchor
  if (isRemoved(state, anchor)) return 0
  // 우주에 뜬 거주지는 햇빛에만 기대므로 태양이 블랙홀이면 30%
  if (kind === 'oneill' || kind === 'ringworld')
    return state.sunBlackHole ? 0.3 : 1
  const t = bodyTemperatureC(state, anchor)
  if (t === null) return 0
  return t > 150 ? 0 : t > 80 ? 0.3 : 1
}

// 기지 인구: 완공 뒤 로지스틱 곡선(처음엔 빠르게, 수용 인원에 가까워지면 느리게)으로 자람
export function colonyPopulation(state: WorldState, kind: ProjectKind): number {
  const age = yearsSinceComplete(state, kind)
  const capacity = PROJECT_BY_KIND[kind].population ?? 0
  if (age === null || capacity === 0) return 0
  const grown = capacity / (1 + (capacity / 100 - 1) * Math.exp(-0.08 * age))
  return (
    grown * (state.colonyHealth[kind] ?? 1) * colonyEnvironment(state, kind)
  )
}

// 지구 밖 인구의 합. reduce는 배열을 하나의 값으로 접습니다 (여기서는 더하기)
export function offWorldPopulation(state: WorldState): number {
  return COLONY_KINDS.reduce(
    (sum, kind) => sum + colonyPopulation(state, kind),
    0,
  )
}

// 인류 전체
export const humanity = (state: WorldState) =>
  earthPopulation(state) + offWorldPopulation(state)

/** 문명이 쓰는 에너지 (W) */
export function civilizationPower(state: WorldState): number {
  const people = humanity(state)
  if (people < 1) return 0
  // 문명 단계를 정했으면 그 단계가 지구에서 쓰는 에너지, 아니면 자연 성장
  const civ = civLevel(state)
  const grown = civ?.earthPower ?? grownPower(state.year)
  // 자연 성장이면 인구에 비례 (사람이 줄면 쓰는 에너지도 줆)
  const share = civ?.earthPower ? 1 : clamp(people / POP_NOW, 0, 1.5)
  const { swarm, sphere } = dysonCapture(state)
  // 다이슨 구조물이 모은 햇빛의 25%를 쓸 수 있다고 봄
  const dyson =
    sunState(state).luminosity *
    sunlightFactor(state) *
    SUN_LUMINOSITY_W *
    Math.min(1, swarm + sphere) *
    0.25
  return grown * share + dyson + (civ?.galacticPower ?? 0)
}

/**
 * 자연 성장에서 지구 기온이 celsius일 때 지구에 사는 사람들이 쓰는 에너지의 폐열 (°C).
 * 더워서 살 수 있는 사람이 줄면 쓰는 에너지와 폐열도 줄어듭니다. 우주 기지 사람들이 쓰는 에너지는
 * 지구를 데우지 않습니다
 */
export function naturalWasteHeatC(state: WorldState, celsius: number): number {
  const people =
    baselinePopulation(state.year) *
    state.earth.popFactor *
    livability(celsius, state.earth.ocean)
  if (people < 1) return 0
  return wasteHeatC(grownPower(state.year) * clamp(people / POP_NOW, 0, 1.5))
}

/**
 * 햇빛이 정하는 기온 sunC에 문명의 폐열을 더한 지구 기온 (°C, 충돌 냉각은 빼고).
 * 단계를 정했으면 그 단계의 폐열을 더합니다. 자연 성장이면 더워질수록 사람이 줄어 폐열도 줄므로
 * '기온 = sunC + 폐열(기온)'인 균형점을 지금 기온에서부터 조금씩 다가가며 찾습니다
 * (한 번에 몇백 년·몇백만 년을 건너뛰어도 기온이 두 값 사이를 오가지 않게)
 */
export function heatedEarthTemperatureC(
  state: WorldState,
  sunC: number,
): number {
  if (civLevel(state)) return sunC + civWasteHeatC(state)
  const cooling = state.earth.coolingC
  let t = state.earth.tempC
  // 남은 차이의 4분의 1씩 48번 다가감 (고정점 반복)
  for (let i = 0; i < 48; i++)
    t += 0.25 * (sunC + naturalWasteHeatC(state, t + cooling) - t)
  return t
}

/** 지금 문명이 쓰는 에너지의 폐열로 오른 지구 기온 (°C) */
export function civHeatNowC(state: WorldState): number {
  if (civLevel(state)) return civWasteHeatC(state)
  const t = earthTemperatureC(state)
  return t === null ? 0 : naturalWasteHeatC(state, t)
}

/** 카르다쇼프 척도 (칼 세이건의 연속식): K = (log₁₀P − 6) / 10 */
export const kardashev = (powerW: number) =>
  powerW > 0 ? (Math.log10(powerW) - 6) / 10 : null

/** 해마다 쓸 수 있는 우주 예산 ($B). 에너지의 제곱근에 비례 */
export function incomeB(state: WorldState): number {
  if (state.mission && !MISSION_INCOME[state.mission.id]) return 0
  const power = civilizationPower(state)
  return power > 0 ? 120 * Math.sqrt(power / POWER_NOW_W) : 0
}

/** 미션 중 수입이 있는지 */
export const MISSION_INCOME: Record<string, boolean> = {
  deflect: false,
  'solar-max': false,
  'mars-spring': true,
  'move-earth': true,
  'stop-apep': false,
}

/**
 * ── 재해 ──
 * 태양 폭풍 앞면의 반지름 (AU): 분출 뒤 흐른 시간 × 속도
 */
export const stormFrontAu = (storm: Storm, year: number, speedKms: number) =>
  Math.max(0, ((year - storm.launchYear) * 365.25 * 86_400 * speedKms) / AU_KM)

/**
 * 저장·공유 링크에 담지 못하는 진행 중인 사건이 있는지:
 * 다가오는 소행성, 아직 닿지 않은 태양 폭풍, 근접 통과, 아직 오지 않은 별 폭발 잔해,
 * 우주적 존재의 격돌·강림, 진행 중인 미션
 */
export function hasPendingEvents(state: WorldState): boolean {
  return (
    state.mission?.status === 'running' ||
    state.battles.some((b) => b.status === 'raging') ||
    state.wars.some((w) => w.status === 'raging') ||
    state.impacts.some((im) => im.status === 'incoming') ||
    state.storms.some((st) => !st.announced || st.hits.some((h) => !h.done)) ||
    state.flybys.some((f) => f.phase !== 'done') ||
    state.blasts.some((b) => b.debrisYear !== null && !b.debrisDone)
  )
}

/**
 * 지금 태양계를 지나가는 중인 근접 통과 (없으면 undefined).
 * 앞선 천체가 멀어지는 동안 새 천체를 보낼 수 있으므로 다가오는·N체 계산 중인 것을 먼저 고름
 */
export const activeFlyby = (state: WorldState): Flyby | undefined =>
  state.flybys.find((f) => f.phase === 'approach' || f.phase === 'nbody') ??
  state.flybys.find((f) => f.phase === 'leaving')

/** 침입 천체의 태양 기준 위치 (AU) */
export function intruderPositionAu(state: WorldState, flyby: Flyby): Vec3 {
  const nb = state.nbody
  // N체 계산 중이면 그 계산의 위치
  if (nb && flyby.phase === 'nbody') {
    const i = indexOf(nb, 'intruder')
    if (i >= 0) {
      const p = positionOf(nb, i)
      const s = positionOf(nb, 0)
      return [p[0] - s[0], p[1] - s[1], p[2] - s[2]]
    }
  }
  // 아니면 직선 운동으로
  const { bVec, vHat } = flybyGeometry(
    flyby.closestAu + flyby.shiftAu,
    flyby.inclination,
    flyby.longitude,
  )
  return intruderPosition(
    bVec,
    vHat,
    flyby.speedKms,
    state.year - flyby.closestYear,
  )
}

// 아직 보이는 오로라
export function activeAuroras(state: WorldState) {
  return state.auroras.filter((a) => a.untilYear > state.year)
}

/** 유성 폭풍 기간(극대 하루 전부터 하루 반 뒤까지)인지 */
export const meteorStormActive = (state: WorldState, showerId?: string) =>
  state.meteorStorm !== null &&
  (showerId === undefined || state.meteorStorm.showerId === showerId) &&
  state.meteorStorm.fromYear <= state.year &&
  state.year < state.meteorStorm.untilYear

// 지금 보이는 유성우 (유성 폭풍 중이면 활동도를 키워서)
export function currentShower(state: WorldState) {
  const storm =
    state.meteorStorm && meteorStormActive(state)
      ? { showerId: state.meteorStorm.showerId, factor: METEOR_STORM_FACTOR }
      : null
  return activeShower(state.year, storm)
}

/** 이 천체 둘레에 지은(또는 짓는) 구조물 */
export const structuresAt = (state: WorldState, id: BodyId) =>
  state.structures.filter((s) => PROJECT_BY_KIND[s.kind].anchor === id)

/** 탐사 단계: 기지·테라포밍이 있으면 올라감 (기지 5, 테라포밍 6) */
export function explorationLevel(state: WorldState, id: BodyId): number {
  let level: number = BODIES[id].explored
  for (const s of structuresAt(state, id)) {
    if (!isComplete(state, s)) continue
    if (s.kind === 'terraform-mars') level = Math.max(level, 6)
    else if (PROJECT_BY_KIND[s.kind].population) level = Math.max(level, 5)
  }
  return level
}

/** 거주 가능도 (0~1): 기온과 (지구는) 바다·생물권 */
export function habitabilityScore(state: WorldState, id: BodyId): number {
  // 태양과 가스 행성(지구 질량 10배 초과)은 0
  if (id === 'earth') {
    const t = earthTemperatureC(state)
    return t === null
      ? 0
      : livability(t, state.earth.ocean) * (state.earth.biosphere / 100)
  }
  const t = bodyTemperatureC(state, id)
  if (
    t === null ||
    id === 'sun' ||
    (BODIES[id].kind === 'planet' && BODIES[id].massEarth > 10)
  )
    return 0
  // 대기 점수: 화성은 기압에 비례(0.5기압이면 만점), 타이탄 0.6, 나머지는 거의 없음
  const air =
    id === 'mars'
      ? clamp(marsAtmosphere(state).pressureBar / 0.5, 0, 1)
      : id === 'titan'
        ? 0.6
        : 0.05
  return livability(t, 1) * air
}

/** 행성·왜소 행성·혜성처럼 태양을 직접 도는 천체 */
export const PRIMARY_BODIES = BODY_IDS.filter(
  (id) => id !== 'sun' && !BODIES[id].parent,
)

/** 원래 궤도 크기를 몇 배로 */
export const scaled = (p: Vec3, f: number) => scale(p, f)
