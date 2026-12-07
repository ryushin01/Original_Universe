/**
 * 시뮬레이션 엔진입니다. "지금 상태와 흐른 시간"을 받아 "다음 상태"를 돌려주는 순수 함수들입니다.
 *
 * 한 프레임의 흐름 (tick → advanceTo):
 *   1. 속도에 맞춰 이번 프레임에 갈 목표 시각을 정합니다.
 *   2. 목표까지 가는 길에 "다음 사건"(완공, 충돌, 폭풍 도달, 태양 단계 변화 등)이 언제인지 찾습니다.
 *   3. 그 시각까지 연속 과정(기온, 바다, 예산, N체 운동)을 적분하고(integrate)
 *   4. 그 시각의 사건을 처리하고(processDue) 조건을 점검합니다(checkConditions).
 *   5. 목표에 닿을 때까지 2~4를 되풀이합니다.
 * 이렇게 하면 1초에 10억 년을 흘려도 사건을 건너뛰지 않고 제 시각에 처리합니다.
 *
 * 상태는 불변이라 모든 함수가 `s = { ...s, 바뀐 것 }` 꼴로 새 상태를 만들어 이어 갑니다.
 */
import { compose } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'
import {
  clamp,
  distance,
  dot,
  formatMoney,
  formatPercent,
  formatSig,
  length,
  yearToJd,
} from '@/shared/lib'
import { BODIES } from '../solar/bodies'
import type { BodyId } from '../solar/bodies'
import { MU_SUN, elementsFromState, stateFromElements } from '../solar/kepler'
import { MAX_YEAR, STAGE_AGES, yearAtSunAge } from '../solar/sun'
import { earthTemperature, livability, oceanLossPerGyr } from '../solar/climate'
import {
  BIOSPHERE_LOSS,
  DEFLECT_METHODS,
  FATALITY_FRACTION,
  SEVERITY_TEXT,
  impactOutcome,
} from '../hazards/impact'
import { AURORA_DAYS, STORM_CLASSES, stormMitigation } from '../hazards/storm'
import { BLAST_SOURCES } from '../hazards/stellar'
import {
  AU_KM,
  INTRUDERS,
  KMS_TO_AU_PER_DAY,
  approachYears,
  flybyGeometry,
  intruderPosition,
  nbodyZone,
  tidalRadiusAu,
} from '../hazards/flyby'
import {
  createNBody,
  indexOf,
  positionOf,
  relativeState,
  step,
  withoutBodies,
} from '../hazards/nbody'
import {
  METEOR_SHOWERS,
  METEOR_STORM_FACTOR,
  solarLongitude,
} from '../hazards/meteors'
import { PROJECT_BY_KIND } from '../projects/catalog'
import {
  PRIMARY_BODIES,
  bodyElements,
  bodyInsolation,
  earthPopulation,
  hasProject,
  humanity,
  incomeB,
  isRemoved,
  meteorStormActive,
  marsAtmosphere,
  bodyTemperatureC,
  heatedEarthTemperatureC,
  shadeFraction,
  stormFrontAu,
  sunRadiusAu,
  sunState,
} from './selectors'
import {
  DEFAULT_SPEED_INDEX,
  MAX_FRAME_SECONDS,
  NBODY_MAX_DAYS_PER_FRAME,
  SPEEDS,
  isOrbitFrozen,
} from './time'
import { AUTO_INTERCEPTORS, makeMission } from './factory'
import { evaluateMission } from './missions'
import { formatKm, formatPeople, josa, nameOf } from './text'
import { log, markMilestone } from './log'
import {
  BATTLE_AFTERGLOW_YEARS,
  SOLAR_DIM_TAU,
  nextBattleYear,
  resolveBattles,
} from './mythic'
import { nextWarYear, resolveWars, warDone } from './war'
import type { Flyby, WorldState } from './types'

// 처음 예산 ($B)
export const START_BUDGET = 500
/** 한 번에 적분하는 최대 구간 (년) */
const MAX_CHUNK_YEARS = 5e7

// 그 해의 처음 상태: 아무 사건도 구조물도 없는 오늘의 태양계
export function initialWorld(year: number): WorldState {
  return {
    year,
    orbitYear: year,
    running: false,
    speedIndex: DEFAULT_SPEED_INDEX,
    budget: START_BUDGET,
    spent: 0,
    losses: 0,
    structures: [],
    impacts: [],
    storms: [],
    blasts: [],
    flybys: [],
    auroras: [],
    nbody: null,
    overrides: {},
    removed: {},
    sunBlackHole: false,
    earth: {
      tempC: 15,
      coolingC: 0,
      ocean: 1,
      ozone: 1,
      biosphere: 100,
      popFactor: 1,
      shiftAu: 0,
    },
    colonyHealth: {},
    battles: [],
    wars: [],
    civ: { level: null, granted: [] },
    solarDim: 0,
    meteorStorm: null,
    milestones: [],
    events: [],
    mission: null,
    nextId: 1,
  }
}

// 사건 기록 함수를 여기서도 내보냄 (조작 함수들이 엔진에서 함께 가져다 씀)
export { log }

/**
 * ── 프레임 진행 ──
 * 브라우저 프레임마다 호출: 속도에 맞춰 시간을 진행합니다
 */
export function tick(state: WorldState, dtSeconds: number): WorldState {
  // 멈춰 있으면 같은 상태를 그대로 돌려줌 (같은 객체라 화면도 다시 그리지 않음)
  if (!state.running) return state
  // 흐른 실제 시간을 한도로 자름 (탭을 떠났다 돌아왔을 때 크게 건너뛰지 않게)
  const dt = clamp(dtSeconds, 0, MAX_FRAME_SECONDS)
  // 이번 프레임에 흐를 시뮬레이션 시간 (년)
  let dy = SPEEDS[state.speedIndex].yearsPerSecond * dt
  // N체 계산 중에는 한 프레임에 갈 수 있는 날 수를 제한
  if (state.nbody) dy = Math.min(dy, NBODY_MAX_DAYS_PER_FRAME / 365.25)
  // 목표 시각: 시뮬레이션의 끝과 미션의 끝을 넘지 않게
  let target = Math.min(state.year + dy, MAX_YEAR)
  if (state.mission?.status === 'running')
    target = Math.min(target, state.mission.endYear)
  // 더 갈 곳이 없으면 멈춤
  if (target <= state.year) return { ...state, running: false }
  let next = advanceTo(state, target)
  // 느린 속도(1개월/초 이하)에서만 유성우 극대를 기록 (빠르면 해마다 쏟아져 기록이 넘침)
  if (state.speedIndex <= 3) next = logMeteorPeaks(state, next)
  // 방금 시뮬레이션의 끝에 닿았으면 멈추고 알림
  if (next.year >= MAX_YEAR && state.year < MAX_YEAR)
    next = log(
      { ...next, running: false },
      compose((l) =>
        l === 'ko'
          ? '시뮬레이션의 끝에 닿았습니다. 백색 왜성이 된 태양이 천천히 식어 갑니다.'
          : 'The end of the simulation: the white-dwarf Sun is slowly cooling.',
      ),
    )
  return next
}

/**
 * target 해까지 사건을 시간 순서대로 처리하며 진행.
 * 도중에 N체 근접 통과가 시작되면 그 뒤로는 한 프레임 분량만 진행하고 멈춥니다
 * (N체는 하루 단위로 적분하므로 긴 구간을 한 번에 계산하면 브라우저가 멈춤).
 */
export function advanceTo(state: WorldState, target: number): WorldState {
  // 실제로 갈 끝 시각 (N체가 시작되면 앞당겨짐)
  let end = target
  // 이번 진행 중에 N체 계산이 새로 시작됐으면 끝 시각을 한 프레임 분량으로 줄임
  const limitIfEncounter = (s: WorldState) => {
    if (s.nbody && !state.nbody)
      end = Math.min(end, s.year + NBODY_MAX_DAYS_PER_FRAME / 365.25)
  }
  // 지금 시각에 이미 닿은 사건(예: 곧바로 N체 구역에 들어오는 근접 통과)부터 처리
  let s = processDue(state)
  limitIfEncounter(s)
  // 혹시 모를 무한 반복을 막는 안전장치 (2,000번까지만)
  let guard = 0
  while (s.year < end && guard++ < 2000) {
    // 다음에 멈출 시각: 끝, 다음 사건, 5천만 년 뒤 중 가장 이른 때.
    // 긴 구간도 5천만 년마다 상태를 점검해 이정표(바다가 마르는 때 등)가 제때 기록되게 합니다
    const next = Math.min(end, nextEventYear(s, end), s.year + MAX_CHUNK_YEARS)
    // 그 시각까지 적분. 더해서 생기는 부동소수점 누적 오차 없이 사건 시각에 정확히 맞춥니다
    s = { ...integrate(s, next - s.year), year: next }
    // 그 시각의 사건을 처리하고 조건을 점검
    s = processDue(s)
    s = checkConditions(s)
    limitIfEncounter(s)
    // 이번 진행 중에 미션이 끝났으면 멈춤
    if (
      state.mission?.status === 'running' &&
      s.mission?.status !== 'running'
    ) {
      s = { ...s, running: false }
      break
    }
  }
  // 느린 속도거나 N체 중이면 행성 위치 기준 시각을 따라오게 함 (빠른 속도에서는 멈춰 둠)
  if (!isOrbitFrozen(s.speedIndex) || s.nbody) s = { ...s, orbitYear: s.year }
  // 끝난 사건을 정리
  return pruneFinished(s)
}

/** 3D 장면이 그리는 별 폭발 수 (SolarScene의 blastSprites) */
const SHOWN_BLASTS = 4
/** 천체마다 크레이터·대기 흔적을 그리는 충돌 수 (SolarScene의 hits.slice(-6)) */
const SHOWN_HITS_PER_BODY = 6
/** 태양 폭풍 껍질을 그리는 거리 (AU) */
const STORM_DRAW_AU = 45

/**
 * 끝나서 화면과 판정에 더는 쓰이지 않는 사건을 지웁니다.
 * 상태는 시간이 흐르는 동안 매 프레임 렌더링 워커로 복사되므로, 남겨 두면 오래 쓸수록 느려집니다.
 * (실제 천체의 별 폭발은 다시 폭발하지 않게 막는 데 쓰므로 남김)
 */
export function pruneFinished(state: WorldState): WorldState {
  const year = state.year
  // 태양 폭풍: 알렸고, 닿을 곳에 다 닿았고, 앞면이 그리는 범위를 벗어났으면 끝.
  // WorldState['storms'][number]는 "storms 배열의 항목 하나"의 타입입니다
  const stormDone = (st: WorldState['storms'][number]) =>
    st.announced &&
    st.hits.every((h) => h.done) &&
    stormFrontAu(st, year, STORM_CLASSES[st.cls].speedKms) > STORM_DRAW_AU
  // 맞은 충돌: 천체마다 최근 것만 남김 (impactYear 순서)
  const keptHits = new Set<number>()
  // 천체별로 맞은 충돌을 모음
  const hitsByBody = new Map<BodyId, Array<{ id: number; year: number }>>()
  for (const im of state.impacts) {
    if (im.status !== 'hit') continue
    const list = hitsByBody.get(im.target) ?? []
    list.push({ id: im.id, year: im.impactYear })
    hitsByBody.set(im.target, list)
  }
  // 천체마다 시각 순으로 정렬해 마지막 6개만 남길 목록에 넣음
  for (const list of hitsByBody.values())
    list
      .sort((a, b) => a.year - b.year)
      .slice(-SHOWN_HITS_PER_BODY)
      .forEach((h) => keptHits.add(h.id))
  // 맞은 충돌은 남길 목록에 없으면 끝, 빗나간 충돌은 1년 뒤 끝
  const impactDone = (im: WorldState['impacts'][number]) =>
    im.status === 'hit'
      ? !keptHits.has(im.id)
      : im.status === 'missed' && year - im.impactYear > 1
  // 별 폭발: 그리는 최근 4개, 실제 천체, 아직 잔해가 오지 않은 것은 남김
  const recentBlasts = new Set(
    state.blasts.slice(-SHOWN_BLASTS).map((b) => b.id),
  )
  const blastDone = (b: WorldState['blasts'][number]) =>
    !recentBlasts.has(b.id) &&
    !(BLAST_SOURCES.find((x) => x.id === b.sourceId)?.real ?? false) &&
    (b.debrisYear === null || b.debrisDone)
  // 오로라: 보이는 기간이 지났으면 끝
  const auroraDone = (a: WorldState['auroras'][number]) => a.untilYear <= year
  // 끝난 격돌은 3D에서 이긴 존재가 사라지는 동안만 남김 (미션 판정은 끝날 때 이미 함)
  const battleDone = (b: WorldState['battles'][number]) =>
    b.status === 'over' && year - b.endYear > BATTLE_AFTERGLOW_YEARS

  // 지울 것이 있을 때만 새 배열을 만들어, 바뀌지 않은 목록은 같은 객체로 둡니다.
  // 그래야 화면과 3D가 "이 목록은 안 바뀌었다"고 알아 다시 그리지 않습니다
  let s = state
  if (s.storms.some(stormDone))
    s = { ...s, storms: s.storms.filter((x) => !stormDone(x)) }
  if (s.impacts.some(impactDone))
    s = { ...s, impacts: s.impacts.filter((x) => !impactDone(x)) }
  if (s.blasts.some(blastDone))
    s = { ...s, blasts: s.blasts.filter((x) => !blastDone(x)) }
  if (s.auroras.some(auroraDone))
    s = { ...s, auroras: s.auroras.filter((x) => !auroraDone(x)) }
  if (s.battles.some(battleDone))
    s = { ...s, battles: s.battles.filter((x) => !battleDone(x)) }
  if (s.wars.some((w) => warDone(w, s.year)))
    s = { ...s, wars: s.wars.filter((w) => !warDone(w, s.year)) }
  return s
}

// 태양 단계가 바뀌는 사건 [이정표 id, 태양 나이]
const STAGE_EVENTS: Array<[string, number]> = [
  ['stage-subgiant', STAGE_AGES.subgiant],
  ['stage-redGiant', STAGE_AGES.redGiant],
  ['stage-tip', STAGE_AGES.heliumFlash],
  ['stage-agb', STAGE_AGES.agb],
  ['stage-nebula', STAGE_AGES.agbTip],
  ['stage-whiteDwarf', STAGE_AGES.whiteDwarf],
]

/** N체 계산이 시작되는 해 (멀리 지나가면 가장 가까운 때) */
export function flybyTriggerYear(f: Flyby): number {
  const zone = nbodyZone(f.closestAu + f.shiftAu)
  return zone === null
    ? f.closestYear
    : f.closestYear - approachYears(f.closestAu + f.shiftAu, f.speedKms)
}

// 지금 이후 limit까지 가장 먼저 오는 사건의 시각 (없으면 Infinity)
function nextEventYear(s: WorldState, limit: number): number {
  let t = Infinity
  // 후보 시각 하나를 살펴 더 이르면 기억
  const consider = (y: number) => {
    if (y > s.year && y <= limit && y < t) t = y
  }
  // 구조물 완공
  for (const st of s.structures) if (!st.done) consider(st.completeYear)
  // 충돌과 편향 임무 도착
  for (const im of s.impacts) {
    if (im.status !== 'incoming') continue
    consider(im.impactYear)
    for (const m of im.missions) if (!m.applied) consider(m.arriveYear)
  }
  // 태양 폭풍 분출과 천체 도달
  for (const storm of s.storms) {
    if (!storm.announced) consider(storm.launchYear)
    for (const h of storm.hits) if (!h.done) consider(h.year)
  }
  // 별 폭발 잔해 도착
  for (const b of s.blasts)
    if (b.debrisYear !== null && !b.debrisDone) consider(b.debrisYear)
  // 근접 통과 시작과 혜성 소나기 끝
  for (const f of s.flybys) {
    if (f.phase === 'approach') consider(flybyTriggerYear(f))
    if (f.showerUntil !== null) consider(f.showerUntil)
  }
  // 태양 단계 변화 (블랙홀 사고 실험 중이면 없음)
  if (!s.sunBlackHole)
    for (const [id, age] of STAGE_EVENTS)
      if (!s.milestones.includes(id)) consider(yearAtSunAge(age))
  // 미션 끝, 격돌과 우주 대전의 다음 차례
  if (s.mission?.status === 'running') consider(s.mission.endYear)
  consider(nextBattleYear(s))
  consider(nextWarYear(s))
  return t
}

// ── 연속 과정 ──
// years 동안 서서히 변하는 것을 진행: 지구 기온·바다·생물권·오존·인구, 기지 회복, 예산, 햇빛 회복
function integrate(state: WorldState, years: number): WorldState {
  if (years <= 0) return state
  let s = state
  // 근접 통과 중이면 N체 운동부터
  if (s.nbody) s = stepNBody(s, years)
  // 아주 긴 구간(2천만 년 초과)은 여러 걸음으로 나눠, 태양이 변하는 것을 따라가게 함
  const steps = years > 2e7 ? Math.min(80, Math.ceil(years / 2e7)) : 1
  const dt = years / steps
  // 복사본을 만들어 이 함수 안에서만 고칩니다 (원래 상태는 건드리지 않음)
  const earth = { ...s.earth }
  const colonyHealth = { ...s.colonyHealth }
  let budget = s.budget
  let year = state.year
  let solarDim = s.solarDim
  for (let k = 0; k < steps; k++) {
    year += dt
    // 우주적 존재가 문 해는 몇 달에 걸쳐 다시 밝아짐 (지수 감쇠: 남은 양에 비례해 줄어듦)
    if (solarDim > 0)
      solarDim = solarDim < 1e-4 ? 0 : solarDim * Math.exp(-dt / SOLAR_DIM_TAU)
    // 이 걸음의 값으로 만든 임시 상태 (선택자에 넘겨 계산하려고)
    const probe: WorldState = { ...s, year, earth, colonyHealth, solarDim }
    if (!isRemoved(probe, 'earth')) {
      // 햇빛이 정하는 기온에 문명의 폐열을 더함 (자연 성장이면 더워져 줄어든 사람들의 폐열과 균형)
      const target = heatedEarthTemperatureC(
        probe,
        earthTemperature(bodyInsolation(probe, 'earth')),
      )
      // 기온은 평형값을 2.4년 시간 상수로 따라감. e^(−dt/τ)는 "남은 차이의 비율"이라 dt가 길어도 넘치지 않습니다
      earth.tempC = target + (earth.tempC - target) * Math.exp(-dt / 2.4)
      // 충돌 겨울은 3년 시간 상수로 풀림
      earth.coolingC *= Math.exp(-dt / 3)
      const t = earth.tempC + earth.coolingC
      // 더우면 바다가 줄어듦
      earth.ocean = Math.max(0, earth.ocean - (oceanLossPerGyr(t) * dt) / 1e9)
      // 생물권: 살 만하면 100으로 천천히(500만 년), 아니면 0으로 빠르게(20만 년)
      const bioTarget = livability(t, earth.ocean) > 0.15 ? 100 : 0
      const tau = bioTarget === 100 ? 5e6 : 2e5
      earth.biosphere =
        bioTarget + (earth.biosphere - bioTarget) * Math.exp(-dt / tau)
      // 오존은 5년, 인구는 40년 시간 상수로 회복
      earth.ozone = 1 - (1 - earth.ozone) * Math.exp(-dt / 5)
      earth.popFactor = 1 - (1 - earth.popFactor) * Math.exp(-dt / 40)
      // 궤도 이동 구조물: 태양이 밝아지는 만큼 (받는 햇빛 1을 유지하도록) 궤도를 넓힘
      if (!s.nbody && hasProject(probe, 'orbit-engine')) {
        const base =
          bodyElements({ ...probe, earth: { ...earth, shiftAu: 0 } }, 'earth')
            ?.a ?? 1
        const lum =
          Math.max(sunState(probe).luminosity, 0) * (1 - shadeFraction(probe))
        // 넓혀야 할 거리 (햇빛은 거리의 제곱에 반비례하므로 √광도에 비례)
        const wanted = clamp(Math.sqrt(lum) * 1.00000261 - base, 0, 20)
        // 한 해에 옮길 수 있는 거리의 한도
        const maxMove = 3e-10 * dt
        earth.shiftAu += clamp(wanted - earth.shiftAu, -maxMove, maxMove)
      }
    }
    // 기지는 20년 시간 상수로 회복
    for (const kind of Object.keys(colonyHealth) as Array<
      keyof typeof colonyHealth
    >)
      colonyHealth[kind] =
        1 - (1 - (colonyHealth[kind] ?? 1)) * Math.exp(-dt / 20)
    // 예산이 해마다 들어옴
    budget += incomeB(probe) * dt
  }
  return { ...s, year, earth, colonyHealth, budget, solarDim }
}

// ── N체 근접 통과 ──
// 태양 질량 / 지구 질량
const EARTH_MASSES_PER_SUN = 332_946

// N체 계산을 시작: 지금 궤도 요소에서 태양·행성·침입 천체의 위치와 속도를 만듦
function startNBody(state: WorldState, flyby: Flyby): WorldState {
  const s = { ...state, orbitYear: state.year }
  const sun = sunState(s)
  const muSun = MU_SUN * sun.mass
  // 0번은 태양 (원점에 정지)
  const bodies: Array<{
    id: string
    mu: number
    r: [number, number, number]
    v: [number, number, number]
  }> = [{ id: 'sun', mu: muSun, r: [0, 0, 0], v: [0, 0, 0] }]
  // 행성은 질량이 있고(서로 끌어당김), 소천체는 질량 0인 시험 입자로
  for (const id of PRIMARY_BODIES) {
    const el = bodyElements(s, id)
    if (!el) continue
    const { r, v } = stateFromElements(el, muSun)
    const massive = BODIES[id].kind === 'planet'
    bodies.push({
      id,
      mu: massive ? (MU_SUN * BODIES[id].massEarth) / EARTH_MASSES_PER_SUN : 0,
      r,
      v,
    })
  }
  // 침입 천체: 직선 궤적 위의 지금 위치와 속도
  const { bVec, vHat } = flybyGeometry(
    flyby.closestAu + flyby.shiftAu,
    flyby.inclination,
    flyby.longitude,
  )
  const r = intruderPosition(
    bVec,
    vHat,
    flyby.speedKms,
    s.year - flyby.closestYear,
  )
  const speed = flyby.speedKms * KMS_TO_AU_PER_DAY
  bodies.push({
    id: 'intruder',
    mu: MU_SUN * flyby.massSun,
    r,
    v: [vHat[0] * speed, vHat[1] * speed, vHat[2] * speed],
  })
  // 계산 상태를 넣고 근접 통과의 단계를 'nbody'로. as const는 문자열을 그 값 그대로의 타입으로 굳힙니다
  const next: WorldState = {
    ...s,
    nbody: createNBody(bodies, yearToJd(s.year)),
    flybys: s.flybys.map((f) =>
      f.id === flyby.id ? { ...f, phase: 'nbody' as const } : f,
    ),
  }
  return log(
    next,
    compose((l) =>
      l === 'ko'
        ? `${flyby.name.ko}이(가) 태양계 안쪽으로 들어왔습니다. 행성들의 중력을 모두 계산(N체)하는 동안 시간 속도를 늦춥니다.`
        : `${flyby.name.en} is entering the Solar System. Time slows while every body’s gravity is computed (N-body).`,
    ),
    'warn',
  )
}

// N체 운동을 years만큼 진행하고, 찢기거나 부딪친 천체를 처리
function stepNBody(state: WorldState, years: number): WorldState {
  let nb = state.nbody
  const flyby = state.flybys.find((f) => f.phase === 'nbody')
  // 계산할 것이 없으면 끝
  if (!nb || !flyby) return { ...state, nbody: null }
  const spec = INTRUDERS[flyby.kind]
  const sun = sunState(state)
  // 이번에 사라질 천체와 까닭
  const doomed = new Map<string, 'disrupted' | 'collided'>()
  let days = years * 365.25
  while (days > 1e-9) {
    // 침입 천체의 순서와 위치
    const ii = indexOf(nb, 'intruder')
    const pi = positionOf(nb, ii)
    // 침입 천체에 가장 가까운 천체까지의 거리 (걸음 크기를 정함)
    let closest = Infinity
    for (let i = 1; i < nb.ids.length; i++) {
      if (i === ii) continue
      const d = distance(positionOf(nb, i), pi)
      if (d < closest) closest = d
      const id = nb.ids[i] as BodyId
      const body = BODIES[id]
      // 사라지는 거리: 블랙홀이면 조석 반지름, 아니면 두 천체가 닿는 거리
      const limit = spec.blackHole
        ? tidalRadiusAu(body.radiusKm, body.massEarth, flyby.massSun)
        : (body.radiusKm +
            spec.radiusKm * (flyby.massSun / spec.massSun) ** 0.8) /
          AU_KM
      // 태양에 너무 가까워져도 부딪친 것으로 (0.00465 AU = 태양 반지름)
      if (!doomed.has(id) && d < limit)
        doomed.set(id, spec.blackHole ? 'disrupted' : 'collided')
      if (
        !doomed.has(id) &&
        distance(positionOf(nb, i), positionOf(nb, 0)) < sun.radius * 0.00465
      )
        doomed.set(id, 'collided')
    }
    // 가까울수록 작은 걸음으로 (하루 → 0.25일 → 0.05일). 가까우면 힘이 빨리 변해 큰 걸음은 틀립니다
    const h = Math.min(closest < 0.05 ? 0.05 : closest < 0.3 ? 0.25 : 1, days)
    step(nb, h)
    days -= h
  }
  let s: WorldState = state
  // 사라진 천체를 기록하고 계산에서 뺌
  if (doomed.size > 0) {
    const removed = { ...s.removed }
    for (const [id, reason] of doomed) {
      removed[id as BodyId] = { year: s.year + years, reason }
      s = log(
        s,
        compose((l) => {
          const name = nameOf(id as BodyId, l)
          if (l === 'ko')
            return reason === 'disrupted'
              ? `${name}이(가) 블랙홀의 조석력에 찢겨 나갔습니다 (스파게티화).`
              : `${josa(name, '이가')} 다른 천체와 부딪쳐 부서졌습니다.`
          return reason === 'disrupted'
            ? `${name} was torn apart by the black hole’s tides (spaghettification).`
            : `${name} was destroyed in a collision.`
        }),
        'danger',
      )
    }
    // 사라진 천체를 빼고 다시 구성
    nb = withoutBodies(nb, new Set(doomed.keys()))
    s = { ...s, removed, nbody: nb }
  }
  const ii = indexOf(nb, 'intruder')
  // 침입 천체가 N체 구역을 벗어나 멀어지는 중이면(r·v > 0) 계산을 끝냄
  const rel = relativeState(nb, ii, 0)
  const zone = nbodyZone(flyby.closestAu + flyby.shiftAu) ?? 150
  if (length(rel.r) > zone * 1.05 && dot(rel.r, rel.v) > 0)
    return finishNBody({ ...s, year: state.year }, flyby)
  return s
}

// N체 계산을 끝냄: 지금 위치·속도에서 새 궤도 요소를 구해 궤도를 다시 정의하고, 튕겨 나가거나 붙잡힌 천체를 처리
function finishNBody(state: WorldState, flyby: Flyby): WorldState {
  const nb = state.nbody
  if (!nb) return state
  const sun = sunState(state)
  const muSun = MU_SUN * sun.mass
  const ii = indexOf(nb, 'intruder')
  const overrides = { ...state.overrides }
  const removed = { ...state.removed }
  // 궤도가 눈에 띄게 바뀐 천체 (기록에 적음)
  const changes: Array<{
    id: BodyId
    a0: number
    a1: number
    e0: number
    e1: number
  }> = []
  // 태양계를 떠난 천체
  const lost: Array<{ id: BodyId; reason: 'ejected' | 'captured' }> = []
  for (let i = 1; i < nb.ids.length; i++) {
    if (i === ii) continue
    const id = nb.ids[i] as BodyId
    const rel = relativeState(nb, i, 0)
    // 태양 기준 위치·속도에서 새 궤도 요소
    const el = elementsFromState(rel.r, rel.v, muSun)
    const before = bodyElements({ ...state, nbody: null }, id)
    // 태양에 묶이지 않았거나 너무 큰 궤도면 떠난 것.
    // 침입 천체 기준 에너지가 음수면 그 천체에 붙잡힌 것(captured), 아니면 튕겨 나간 것(ejected)
    if (el.e >= 1 || el.a > 20_000) {
      const relI = relativeState(nb, i, ii)
      const energy = 0.5 * dot(relI.v, relI.v) - nb.mu[ii] / length(relI.r)
      const reason = energy < 0 ? 'captured' : 'ejected'
      removed[id] = { year: state.year, reason }
      lost.push({ id, reason })
      continue
    }
    // 남은 천체는 새 궤도로 다시 정의
    overrides[id] = { elements: el, epochJd: nb.jd, sunMass: sun.mass }
    // 긴반지름이 0.3% 넘게, 이심률이 0.005 넘게 바뀌었으면 기록
    if (
      before &&
      (Math.abs(el.a - before.a) / before.a > 0.003 ||
        Math.abs(el.e - before.e) > 0.005)
    )
      changes.push({ id, a0: before.a, a1: el.a, e0: before.e, e1: el.e })
  }
  let s: WorldState = {
    ...state,
    nbody: null,
    overrides,
    removed,
    earth: { ...state.earth, shiftAu: 0 },
    flybys: state.flybys.map((f) =>
      f.id === flyby.id ? { ...f, phase: 'leaving' as const } : f,
    ),
  }
  // 바뀐 궤도를 다섯 개까지 한 문장으로
  const summary = compose((l) => {
    const parts = changes
      .slice(0, 5)
      .map(
        (c) =>
          `${nameOf(c.id, l)} a ${formatSig(c.a0, l, 4)}→${formatSig(c.a1, l, 4)} AU, e ${formatSig(c.e0, l, 2)}→${formatSig(c.e1, l, 2)}`,
      )
    const head =
      l === 'ko'
        ? `${flyby.name.ko}이(가) 지나갔습니다.`
        : `${flyby.name.en} has passed.`
    if (parts.length === 0)
      return `${head} ${l === 'ko' ? '행성 궤도는 거의 그대로입니다.' : 'Planetary orbits are almost unchanged.'}`
    return `${head} ${l === 'ko' ? '궤도 변화:' : 'Orbit changes:'} ${parts.join(' · ')}`
  })
  s = log(s, summary, changes.some((c) => c.id === 'earth') ? 'warn' : 'info')
  for (const { id, reason } of lost)
    s = log(
      s,
      compose((l) => {
        const name = nameOf(id, l)
        if (l === 'ko')
          return reason === 'captured'
            ? `${josa(name, '이가')} 지나가던 천체에 붙잡혀 함께 떠났습니다.`
            : `${josa(name, '이가')} 태양계 밖으로 튕겨 나갔습니다. 이제 떠돌이 천체입니다.`
        return reason === 'captured'
          ? `${name} was captured by the passing body and carried away.`
          : `${name} was flung out of the Solar System and now drifts alone.`
      }),
      'danger',
    )
  return s
}

// ── 사건 처리 ──
// 지금 시각에 닿은 사건을 종류별로 차례로 처리
function processDue(state: WorldState): WorldState {
  let s = state
  s = completeStructures(s)
  s = applyMissions(s)
  s = resolveImpacts(s)
  s = resolveStorms(s)
  s = resolveBlasts(s)
  s = resolveFlybys(s)
  s = resolveStages(s)
  s = resolveBattles(s)
  s = resolveWars(s)
  // 격돌·우주 대전의 파편이 지구로 오면 행성 방위 요격망이 대응
  if (s.impacts !== state.impacts) s = autoIntercept(s)
  return s
}

// 완공 시각이 지난 구조물을 완공으로 표시하고 알림
function completeStructures(state: WorldState): WorldState {
  let s = state
  for (const st of state.structures) {
    if (st.done || st.completeYear > s.year) continue
    s = {
      ...s,
      structures: s.structures.map((x) =>
        x.id === st.id ? { ...x, done: true } : x,
      ),
    }
    const spec = PROJECT_BY_KIND[st.kind]
    s = log(
      s,
      compose((l) =>
        l === 'ko'
          ? `${spec.site.ko}에 ${josa(spec.name.ko, '을를')} 완공했습니다.`
          : `${spec.name.en} completed at ${spec.site.en}.`,
      ),
      'good',
    )
    if (st.kind === 'defense-net') s = autoIntercept(s)
  }
  return s
}

/** 행성 방위 요격망: 1년 넘게 남은 지구 충돌체에 운동 충돌체를 보냄 */
export function autoIntercept(state: WorldState): WorldState {
  if (!hasProject(state, 'defense-net')) return state
  let s = state
  for (const im of state.impacts) {
    if (im.status !== 'incoming' || im.target !== 'earth') continue
    // 이미 자동 임무를 보낸 충돌체는 건너뜀
    if (im.missions.some((m) => m.auto)) continue
    if (im.impactYear - s.year <= DEFLECT_METHODS.kinetic.travelYears) continue
    const mission = makeMission(s, im, 'kinetic', AUTO_INTERCEPTORS, true)
    s = {
      ...s,
      impacts: s.impacts.map((x) =>
        x.id === im.id ? { ...x, missions: [...x.missions, mission] } : x,
      ),
      nextId: s.nextId + 1,
    }
    s = log(
      s,
      compose((l) =>
        l === 'ko'
          ? `행성 방위 요격망이 ${im.designation}에 운동 충돌체 ${AUTO_INTERCEPTORS}기를 보냈습니다.`
          : `The defence network launched ${AUTO_INTERCEPTORS} kinetic impactors at ${im.designation}.`,
      ),
    )
  }
  return s
}

// 도착한 편향 임무를 반영 (효과는 충돌 판정 때 합산)
function applyMissions(state: WorldState): WorldState {
  let s = state
  for (const im of state.impacts) {
    for (const m of im.missions) {
      if (m.applied || m.arriveYear > s.year || im.status !== 'incoming')
        continue
      // 중첩된 불변 갱신: 충돌체 목록 → 그 충돌체 → 임무 목록 → 그 임무만 새 객체로 바꿉니다
      s = {
        ...s,
        impacts: s.impacts.map((x) =>
          x.id === im.id
            ? {
                ...x,
                missions: x.missions.map((y) =>
                  y.id === m.id ? { ...y, applied: true } : y,
                ),
              }
            : x,
        ),
      }
      s = log(
        s,
        compose((l) => {
          const method = DEFLECT_METHODS[m.method].name[l]
          return l === 'ko'
            ? `${method} ${m.count}기가 ${im.designation}에 닿아 궤도를 ${formatKm(m.missKm, l)} 밀어냈습니다.`
            : `${m.count} × ${method} reached ${im.designation}, shifting it ${formatKm(m.missKm, l)}.`
        }),
      )
    }
  }
  return s
}

// 충돌 시각이 된 충돌체를 판정: 빗나감 또는 충돌
function resolveImpacts(state: WorldState): WorldState {
  let s = state
  for (const im of state.impacts) {
    if (im.status !== 'incoming' || im.impactYear > s.year) continue
    // 반영된 편향 거리의 합
    const miss = im.missions
      .filter((m) => m.applied)
      .reduce((sum, m) => sum + m.missKm, 0)
    // 표적이 이미 사라졌으면 빗나간 것으로
    if (isRemoved(s, im.target)) {
      s = {
        ...s,
        impacts: s.impacts.map((x) =>
          x.id === im.id ? { ...x, status: 'missed' as const } : x,
        ),
      }
      continue
    }
    // 필요한 거리만큼 밀어냈으면 빗나감
    if (miss >= im.requiredKm) {
      s = {
        ...s,
        impacts: s.impacts.map((x) =>
          x.id === im.id ? { ...x, status: 'missed' as const } : x,
        ),
      }
      s = log(
        s,
        compose((l) => {
          const name = nameOf(im.target, l)
          const gap = formatKm(miss - BODIES[im.target].radiusKm, l)
          return l === 'ko'
            ? `${im.designation}이(가) ${name}을(를) 비껴 갔습니다. 표면에서 약 ${gap} 떨어져 지나갔습니다.`
            : `${im.designation} missed ${name}, passing about ${gap} above the surface.`
        }),
        'good',
      )
      continue
    }
    // 충돌: 결과를 계산
    const outcome = impactOutcome(im.target, im.kind, im.diameterM)
    let deaths = 0
    let next: WorldState = s
    // 지구면 인구·생물권·충돌 겨울 피해
    if (im.target === 'earth') {
      const fraction = FATALITY_FRACTION[outcome.severity]
      deaths = earthPopulation(s) * fraction
      next = {
        ...next,
        earth: {
          ...next.earth,
          popFactor: next.earth.popFactor * (1 - fraction),
          biosphere: Math.max(
            0,
            next.earth.biosphere - BIOSPHERE_LOSS[outcome.severity],
          ),
          coolingC: Math.min(next.earth.coolingC, outcome.coolingC),
        },
      }
    }
    // 그 천체에 기지가 있으면 기지 피해
    const colonyKind =
      im.target === 'moon'
        ? 'moon-base'
        : im.target === 'mars'
          ? 'mars-city'
          : im.target === 'titan'
            ? 'titan-base'
            : null
    if (colonyKind && hasProject(s, colonyKind)) {
      const fraction = Math.min(1, FATALITY_FRACTION[outcome.severity] * 3)
      next = {
        ...next,
        colonyHealth: {
          ...next.colonyHealth,
          [colonyKind]: (next.colonyHealth[colonyKind] ?? 1) * (1 - fraction),
        },
      }
    }
    // 천체가 부서질 만큼 큰 에너지인지 (중력 결합 에너지 3GM²/5R: 천체를 흩어 놓는 데 드는 에너지)
    const body = BODIES[im.target]
    const massKg = body.massEarth * 5.972e24
    const binding =
      (3 * 6.674e-11 * massKg * massKg) / (5 * body.radiusKm * 1000)
    const shattered = outcome.energyMt * 4.184e15 > binding
    // 충돌체를 '맞음'으로 바꾸고, 부서졌으면 천체를 사라진 것으로
    next = {
      ...next,
      impacts: next.impacts.map((x) =>
        x.id === im.id ? { ...x, status: 'hit' as const, outcome, deaths } : x,
      ),
      removed: shattered
        ? {
            ...next.removed,
            [im.target]: { year: next.year, reason: 'disrupted' as const },
          }
        : next.removed,
    }
    next = log(
      next,
      compose((l) => {
        const name = nameOf(im.target, l)
        const detail = shattered
          ? l === 'ko'
            ? `${josa(name, '이가')} 산산조각 났습니다.`
            : `${name} was shattered.`
          : outcome.scarKm
            ? l === 'ko'
              ? `대기에 지름 ${formatKm(outcome.scarKm, l)}의 검은 흔적이 남았습니다.`
              : `A dark scar ${formatKm(outcome.scarKm, l)} wide spreads in the atmosphere.`
            : outcome.craterKm
              ? l === 'ko'
                ? `지름 ${formatKm(outcome.craterKm, l)} 크레이터가 생겼습니다.`
                : `It left a crater ${formatKm(outcome.craterKm, l)} across.`
              : ''
        const toll =
          deaths >= 1
            ? l === 'ko'
              ? ` 사망 추정 ${formatPeople(deaths, l)}.`
              : ` Estimated deaths: ${formatPeople(deaths, l)}.`
            : ''
        const sev =
          im.target === 'earth' ? ` ${SEVERITY_TEXT[outcome.severity][l]}.` : ''
        return l === 'ko'
          ? `${im.designation}(지름 ${formatKm(im.diameterM / 1000, l)})이(가) ${name}에 충돌했습니다. ${detail}${sev}${toll}`
          : `${im.designation} (${formatKm(im.diameterM / 1000, l)} wide) struck ${name}. ${detail}${sev}${toll}`
      }),
      outcome.severity >= 3 || shattered ? 'danger' : 'warn',
    )
    s = next
  }
  return s
}

// 태양 폭풍: 예약한 분출을 알리고, 천체에 닿으면 오로라와 피해를 처리
function resolveStorms(state: WorldState): WorldState {
  let s = state
  for (const storm of state.storms) {
    const spec = STORM_CLASSES[storm.cls]
    // 미션이 예약해 둔 분출의 시각이 됨
    if (!storm.announced && storm.launchYear <= s.year) {
      s = {
        ...s,
        storms: s.storms.map((x) =>
          x.id === storm.id ? { ...x, announced: true } : x,
        ),
      }
      s = log(
        s,
        compose((l) =>
          l === 'ko'
            ? `태양에서 ${spec.name.ko} 코로나 질량 방출이 일어났습니다.`
            : `The Sun launched a ${spec.name.en} coronal mass ejection.`,
        ),
        'warn',
      )
    }
    for (const hit of storm.hits) {
      if (hit.done || hit.year > s.year) continue
      s = {
        ...s,
        storms: s.storms.map((x) =>
          x.id === storm.id
            ? {
                ...x,
                hits: x.hits.map((h) =>
                  h.body === hit.body ? { ...h, done: true } : h,
                ),
              }
            : x,
        ),
      }
      if (isRemoved(s, hit.body)) continue
      // 등급에 따른 오로라 세기
      const strength = {
        strong: 0.5,
        severe: 0.8,
        carrington: 1,
        superflare: 1,
      }[storm.cls]
      // 자기권이 있는 천체(와 화성)에 오로라
      if (BODIES[hit.body].magnetosphere || hit.body === 'mars')
        s = {
          ...s,
          auroras: [
            ...s.auroras.filter((a) => a.body !== hit.body),
            {
              body: hit.body,
              untilYear: s.year + AURORA_DAYS / 365.25,
              strength,
            },
          ],
        }
      if (hit.body === 'earth') s = stormHitsEarth(s, storm.cls)
      // 화성 도시는 자기장 방패가 없으면 방사선 피해
      if (
        hit.body === 'mars' &&
        hasProject(s, 'mars-city') &&
        !hasProject(s, 'mars-shield')
      ) {
        const fraction = spec.colonyFraction
        s = {
          ...s,
          colonyHealth: {
            ...s.colonyHealth,
            'mars-city': (s.colonyHealth['mars-city'] ?? 1) * (1 - fraction),
          },
        }
        s = log(
          s,
          compose((l) =>
            l === 'ko'
              ? `태양 폭풍이 화성 도시를 덮쳤습니다. 자기장 방패가 없어 주민 ${formatPercent(fraction, l, 1)}가 방사선 피해를 입었습니다.`
              : `The storm hit the Mars city; without a magnetic shield ${formatPercent(fraction, l, 1)} of residents suffered radiation injuries.`,
          ),
          'warn',
        )
      }
    }
  }
  return s
}

// 태양 폭풍이 지구에 닿음: 피해액과 달 기지·오닐 실린더의 방사선 피해
function stormHitsEarth(
  state: WorldState,
  cls: keyof typeof STORM_CLASSES,
): WorldState {
  const spec = STORM_CLASSES[cls]
  // 대비(경보 위성, 전력망 보호)로 줄이는 비율
  const mitigation = stormMitigation(
    hasProject(state, 'sentinel'),
    hasProject(state, 'grid-shield'),
  )
  const loss = spec.earthLossB * (1 - mitigation)
  let s: WorldState = { ...state, losses: state.losses + loss }
  // 지구 가까이의 기지도 피해 (달 기지는 절반, 오닐 실린더는 30%)
  for (const kind of ['moon-base', 'oneill'] as const) {
    if (!hasProject(s, kind)) continue
    const fraction = spec.colonyFraction * (kind === 'moon-base' ? 0.5 : 0.3)
    s = {
      ...s,
      colonyHealth: {
        ...s.colonyHealth,
        [kind]: (s.colonyHealth[kind] ?? 1) * (1 - fraction),
      },
    }
  }
  return log(
    s,
    compose((l) => {
      const grid = spec.gridFraction * (1 - mitigation)
      const base =
        l === 'ko'
          ? `${spec.name.ko} 태양 폭풍이 지구에 닿았습니다. 오로라가 낮은 위도까지 내려옵니다.`
          : `A ${spec.name.en} storm reached Earth; aurorae spread to low latitudes.`
      const damage =
        loss >= 0.5
          ? l === 'ko'
            ? ` 피해 ${formatMoney(loss, l)}${grid >= 0.01 ? `, 전력망 ${formatPercent(grid, l)} 마비` : ''}${mitigation > 0 ? ` (대비로 ${formatPercent(mitigation, l)} 줄임)` : ''}.`
            : ` Damage ${formatMoney(loss, l)}${grid >= 0.01 ? `, ${formatPercent(grid, l)} of grids down` : ''}${mitigation > 0 ? ` (${formatPercent(mitigation, l)} averted)` : ''}.`
          : ''
      return base + damage
    }),
    loss >= 100 ? 'danger' : 'warn',
  )
}

// 별 폭발의 잔해가 닿으면 오존을 더 깎음
function resolveBlasts(state: WorldState): WorldState {
  let s = state
  for (const b of state.blasts) {
    if (b.debrisYear === null || b.debrisDone || b.debrisYear > s.year) continue
    const extra = b.ozoneLoss * 0.3
    s = {
      ...s,
      blasts: s.blasts.map((x) =>
        x.id === b.id ? { ...x, debrisDone: true } : x,
      ),
      earth: { ...s.earth, ozone: Math.max(0.05, s.earth.ozone * (1 - extra)) },
    }
    const source = BLAST_SOURCES.find((x) => x.id === b.sourceId)
    s = log(
      s,
      compose((l) =>
        l === 'ko'
          ? `${source?.name.ko ?? ''} 폭발의 잔해와 우주선(宇宙線)이 태양계에 닿았습니다. 해저 퇴적층에 철-60이 쌓입니다.`
          : `Debris and cosmic rays from ${source?.name.en ?? 'the explosion'} reached the Solar System; iron-60 settles into seafloor sediments.`,
      ),
      'warn',
    )
  }
  return s
}

// 근접 통과: N체 구역에 들어오면 계산을 시작하고, 멀리 지나가면 혜성 소나기만
function resolveFlybys(state: WorldState): WorldState {
  let s = state
  for (const f of state.flybys) {
    if (f.phase === 'approach' && flybyTriggerYear(f) <= s.year) {
      if (nbodyZone(f.closestAu + f.shiftAu) !== null) {
        if (!s.nbody) s = startNBody(s, f)
        // 멀리 지나감: 오르트 구름을 흔들어 300만 년 동안 혜성이 늘어남
      } else {
        s = {
          ...s,
          flybys: s.flybys.map((x) =>
            x.id === f.id
              ? { ...x, phase: 'leaving' as const, showerUntil: s.year + 3e6 }
              : x,
          ),
        }
        s = log(
          s,
          compose((l) =>
            l === 'ko'
              ? `${f.name.ko}이(가) 태양에서 약 ${formatSig(f.closestAu + f.shiftAu, l, 3)} AU까지 다가왔습니다. 오르트 구름이 흔들려 앞으로 약 300만 년 동안 혜성이 늘어납니다.`
              : `${f.name.en} came within ~${formatSig(f.closestAu + f.shiftAu, l, 3)} AU of the Sun. The Oort cloud is stirred; comets increase for ~3 million years.`,
          ),
          'warn',
        )
      }
    }
    // 혜성 소나기가 끝남
    if (f.showerUntil !== null && f.showerUntil <= s.year) {
      s = {
        ...s,
        flybys: s.flybys.map((x) =>
          x.id === f.id
            ? { ...x, showerUntil: null, phase: 'done' as const }
            : x,
        ),
      }
      s = log(
        s,
        compose((l) =>
          l === 'ko'
            ? '혜성 소나기가 잦아들었습니다.'
            : 'The comet shower has faded.',
        ),
      )
    }
  }
  return s
}

// 태양 단계가 바뀔 때의 안내문
const STAGE_TEXT: Record<string, Text> = {
  'stage-subgiant': {
    ko: '태양 중심의 수소가 바닥났습니다. 태양이 준거성이 되어 부풀기 시작합니다.',
    en: 'Core hydrogen is exhausted; the Sun becomes a subgiant and starts to swell.',
  },
  'stage-redGiant': {
    ko: '태양이 적색 거성 가지에 올라섰습니다. 수억 년 동안 수백 배로 커집니다.',
    en: 'The Sun climbs the red-giant branch, growing hundreds of times larger.',
  },
  'stage-tip': {
    ko: '헬륨 섬광: 적색 거성 태양의 중심에서 헬륨이 타기 시작해 다시 작아집니다.',
    en: 'Helium flash: helium ignites in the core and the giant Sun shrinks again.',
  },
  'stage-agb': {
    ko: '태양이 점근 거성 가지로 들어섰습니다. 두 번째로 부풀며 바깥층을 잃습니다.',
    en: 'The Sun enters the asymptotic giant branch, swelling again and shedding its outer layers.',
  },
  'stage-nebula': {
    ko: '태양이 바깥층을 날려 보내 행성상 성운이 생겼습니다.',
    en: 'The Sun has ejected its envelope as a planetary nebula.',
  },
  'stage-whiteDwarf': {
    ko: '태양이 지구만 한 백색 왜성이 되었습니다. 수십억 년에 걸쳐 식어 갑니다.',
    en: 'The Sun is now an Earth-sized white dwarf, cooling over billions of years.',
  },
}

// 태양 단계 변화를 한 번씩만 알림
function resolveStages(state: WorldState): WorldState {
  let s = state
  if (s.sunBlackHole) return s
  for (const [id, age] of STAGE_EVENTS) {
    if (s.milestones.includes(id) || yearAtSunAge(age) > s.year) continue
    s = log(markMilestone(s, id), STAGE_TEXT[id], 'warn')
  }
  return s
}

// ── 상태 점검 ──
// 사건이 아니라 "조건"으로 일어나는 일을 점검: 태양의 삼킴, 지구의 이정표, 화성의 봄, 인류 소멸
function checkConditions(state: WorldState): WorldState {
  let s = state
  const sun = sunState(s)
  if (!sun.blackHole) {
    // 커진 태양이 행성을 삼킴. 거성 단계에서는 조석 마찰로 반지름의 1.45배 안쪽 궤도까지 끌려 들어갑니다 (Schröder & Smith 2008)
    const reach = sunRadiusAu(s) * (sun.radius > 5 ? 1.45 : 1)
    for (const id of PRIMARY_BODIES) {
      if (isRemoved(s, id)) continue
      const el = bodyElements(s, id)
      // 근일점(a(1−e))이 태양 안에 들어오지 않으면 무사
      if (!el || el.a * (1 - el.e) >= reach) continue
      s = {
        ...s,
        removed: {
          ...s.removed,
          [id]: { year: s.year, reason: 'engulfed' as const },
        },
      }
      s = log(
        s,
        compose((l) => {
          const name = nameOf(id, l)
          return l === 'ko'
            ? `부풀어 오른 태양이 ${josa(name, '을를')} 삼켰습니다.`
            : `The swollen Sun has engulfed ${name}.`
        }),
        'danger',
      )
    }
  }
  // 지구의 이정표 (한 번씩만 알림): 35°C 넘음, 바다 절반, 바다 사라짐, 얼어붙음
  if (!isRemoved(s, 'earth')) {
    const t = s.earth.tempC + s.earth.coolingC
    if (t > 35 && !s.milestones.includes('earth-hot'))
      s = log(
        markMilestone(s, 'earth-hot'),
        compose((l) =>
          l === 'ko'
            ? '지구 평균 기온이 35°C를 넘었습니다. 적도 지방에서는 사람이 버티기 어렵습니다.'
            : 'Earth’s mean temperature passed 35°C; the tropics become unlivable.',
        ),
        'warn',
      )
    if (s.earth.ocean < 0.5 && !s.milestones.includes('ocean-half'))
      s = log(
        markMilestone(s, 'ocean-half'),
        compose((l) =>
          l === 'ko'
            ? '지구 바다의 절반이 수증기가 되어 우주로 빠져나갔습니다.'
            : 'Half of Earth’s oceans have boiled off into space.',
        ),
        'danger',
      )
    if (s.earth.ocean <= 0 && !s.milestones.includes('ocean-gone'))
      s = log(
        markMilestone(s, 'ocean-gone'),
        compose((l) =>
          l === 'ko'
            ? '지구의 바다가 모두 사라졌습니다.'
            : 'Earth’s oceans are gone.',
        ),
        'danger',
      )
    if (t < -15 && !s.milestones.includes('earth-frozen'))
      s = log(
        markMilestone(s, 'earth-frozen'),
        compose((l) =>
          l === 'ko'
            ? '지구가 얼어붙었습니다 (눈덩이 지구).'
            : 'Earth has frozen over (snowball Earth).',
        ),
        'danger',
      )
  }
  // 화성의 봄
  const mars = marsAtmosphere(s)
  const marsT = bodyTemperatureC(s, 'mars')
  if (
    marsT !== null &&
    marsT > 0 &&
    mars.pressureBar >= 0.3 &&
    !s.milestones.includes('mars-spring')
  )
    s = log(
      markMilestone(s, 'mars-spring'),
      compose((l) =>
        l === 'ko'
          ? '화성에 봄이 왔습니다: 평균 기온이 영상이고 기압이 0.3기압을 넘었습니다.'
          : 'Spring on Mars: the mean temperature is above freezing and pressure exceeds 0.3 bar.',
      ),
      'good',
    )
  // 인류가 사라짐
  if (humanity(s) < 1 && !s.milestones.includes('humanity-lost'))
    s = log(
      markMilestone(s, 'humanity-lost'),
      compose((l) =>
        l === 'ko'
          ? '인류 문명이 사라졌습니다. 우주는 계속 흘러갑니다.'
          : 'Human civilisation is gone. The cosmos carries on.',
      ),
      'danger',
    )
  // 멀어진 침입 천체 정리
  if (s.flybys.some((f) => f.phase === 'leaving' && f.showerUntil === null))
    s = {
      ...s,
      flybys: s.flybys.map((f) =>
        f.phase === 'leaving' &&
        f.showerUntil === null &&
        s.year - f.closestYear > 3 * approachYears(f.closestAu, f.speedKms)
          ? { ...f, phase: 'done' as const }
          : f,
      ),
    }
  // 마지막으로 미션을 판정
  return evaluateMission(s)
}

// ── 유성우 ──
// 이번 프레임 사이에 극대(태양 황경)를 지나간 유성우를 기록
function logMeteorPeaks(before: WorldState, after: WorldState): WorldState {
  // 너무 많이 건너뛰었거나 지구가 없으면 기록하지 않음
  if (after.year - before.year > 0.2 || isRemoved(after, 'earth')) return after
  const l0 = solarLongitude(before.year)
  const l1 = solarLongitude(after.year)
  let s = after
  for (const shower of METEOR_SHOWERS) {
    // 극대 황경이 (l0, l1] 사이에 있는지. 황경이 360도에서 0도로 넘어간 경우(l1 < l0)도 따로 봅니다
    const crossed =
      l1 >= l0
        ? shower.peakLongitude > l0 && shower.peakLongitude <= l1
        : shower.peakLongitude > l0 || shower.peakLongitude <= l1
    if (!crossed) continue
    const storm = meteorStormActive(s, shower.id)
    s = log(
      s,
      compose((l) =>
        l === 'ko'
          ? `${shower.name.ko} 극대입니다 (시간당 약 ${formatSig(storm ? shower.zhr * METEOR_STORM_FACTOR : shower.zhr, l, 2)}개${storm ? ', 유성 폭풍' : ''}). 모천체: ${shower.parent.ko}`
          : `${shower.name.en} peak (about ${formatSig(storm ? shower.zhr * METEOR_STORM_FACTOR : shower.zhr, l, 2)} per hour${storm ? ', meteor storm' : ''}). Parent: ${shower.parent.en}`,
      ),
      storm ? 'warn' : 'info',
    )
  }
  return s
}
