/**
 * 조작(액션) 함수 모음입니다. 사용자가 패널에서 누른 일(재해 일으키기, 건설, 시간 건너뛰기, 미션)을
 * "지금 상태 → 새 상태와 결과 안내"로 바꿉니다.
 *
 * 모든 함수가 같은 모양입니다: (state, 입력) → { state: 새 상태, result: { ok, message } }.
 * 실패하면 상태는 그대로 두고 까닭을 돌려주고, 성공하면 사건 기록에 한 줄 남깁니다.
 * 화면을 전혀 모르는 순수 함수라, 단위 테스트에서 상태를 넣고 결과만 확인할 수 있습니다.
 */
import { both, compose } from '@/shared/i18n'
import type { Locale, Text } from '@/shared/i18n'
import { clamp, formatMoney, formatSig } from '@/shared/lib'
import { BODIES } from '../solar/bodies'
import type { BodyId } from '../solar/bodies'
import { MAX_YEAR } from '../solar/sun'
import { DEFLECT_METHODS, IMPACTOR_KINDS } from '../hazards/impact'
import type { DeflectMethod } from '../hazards/impact'
import { STORM_CLASSES } from '../hazards/storm'
import type { StormClass } from '../hazards/storm'
import {
  BLAST_KIND_NAME,
  BLAST_SOURCES,
  brightnessKey,
  ozoneBiosphereLoss,
  ozoneFatality,
} from '../hazards/stellar'
import { stellarEngineShiftAu } from '../hazards/flyby'
import { METEOR_SHOWERS, nextPeakYear } from '../hazards/meteors'
import { PROJECT_BY_KIND } from '../projects/catalog'
import type { ProjectKind } from '../projects/catalog'
import { advanceTo, autoIntercept, initialWorld, log } from './engine'
import {
  makeBlast,
  makeFlyby,
  makeImpact,
  makeMission,
  makeStorm,
} from './factory'
import type { FlybyInput, ImpactInput } from './factory'
import { MISSION_BY_ID } from './missions'
import { BEING_BY_ID, SITE_BY_ID, isBeingId, isSiteId } from '../mythic/catalog'
import type { SiteId } from '../mythic/catalog'
import {
  FLEET_SIZES,
  isFactionId,
  isFleetSize,
  isMegaweaponId,
} from '../war/catalog'
import type { FactionId, FleetSize, MegaweaponId } from '../war/catalog'
import {
  MAX_WARS,
  makeWar,
  ragingWars,
  superweaponTargets,
  warTitle,
} from './war'
import {
  MAX_BATTLES,
  battleOf,
  makeBattle,
  opposeBattle,
  ragingBattles,
} from './mythic'
import {
  civHeatNowC,
  earthPopulation,
  hasProject,
  isRemoved,
  projectCost,
} from './selectors'
import {
  formatDuration,
  formatKm,
  formatPeople,
  formatSimDate,
  josa,
  nameOf,
} from './text'
import type { LogFocus, MissionId, WorldState } from './types'
import { beingSceneId, objectName, warSceneId } from '../objects'
import {
  CIV_LEVEL_BY_ID,
  civLevel,
  civTitle,
  isCivLevelId,
  withRequirements,
} from './civilization'
import { MAX_BEINGS } from '../war/combat'

// 조작 결과: 성공 여부와 두 언어 안내문
export interface ActionResult {
  ok: boolean
  message: Text
  /** 시간 건너뛰기가 목표 시각에 닿기 전에 멈춤 (근접 통과 시작) */
  interrupted?: boolean
}

// 조작이 돌려주는 것: 새 상태와 결과
export interface Outcome {
  state: WorldState
  result: ActionResult
}

// 실패: 상태는 그대로, 까닭만 담아 돌려줌
const fail = (state: WorldState, ko: string, en: string): Outcome => ({
  state,
  result: { ok: false, message: both(ko, en) },
})

// 예산 부족: 얼마가 더 필요한지 알려 줌
const noMoney = (state: WorldState, cost: number): Outcome => ({
  state,
  result: {
    ok: false,
    message: compose((l) =>
      l === 'ko'
        ? `예산이 모자랍니다. ${formatMoney(cost - state.budget, l)}가 더 필요합니다.`
        : `Not enough budget: ${formatMoney(cost - state.budget, l)} more needed.`,
    ),
  },
})

// 성공: 새 상태와 안내문
const done = (state: WorldState, message: Text): Outcome => ({
  state,
  result: { ok: true, message },
})

// ── 시간 ──
// 시간 속도를 바꿈. 행성 위치 기준 시각도 지금으로 맞춰, 빠른 속도에서 멈춰 있던 행성이 제자리를 찾게 합니다
export function setSpeed(state: WorldState, speedIndex: number): WorldState {
  return { ...state, speedIndex, orbitYear: state.year }
}

/** 미래로 건너뛰기 (가는 동안의 사건을 모두 처리) */
export function jumpTo(state: WorldState, year: number): Outcome {
  // 건너뛸 수 없는 경우: 근접 통과 계산 중, 미션 중, 과거
  if (state.nbody)
    return fail(
      state,
      '근접 통과를 계산하는 동안에는 시간을 건너뛸 수 없습니다.',
      'You cannot skip ahead while a close encounter is being computed.',
    )
  if (state.mission?.status === 'running')
    return fail(
      state,
      '미션 중에는 시간을 건너뛸 수 없습니다.',
      'You cannot skip ahead during a mission.',
    )
  // 목표 시각을 "지금 ~ 시뮬레이션의 끝" 안으로 자름
  const target = clamp(year, state.year, MAX_YEAR)
  if (target <= state.year)
    return fail(
      state,
      '지난 시점으로는 돌아갈 수 없습니다.',
      'You cannot go back in time.',
    )
  // 엔진으로 그 시각까지 진행
  const next = advanceTo(state, target)
  // 건너뛰는 도중 근접 통과가 시작되면 그 시점에서 멈춤 (부른 쪽이 도착으로 여기지 않게 표시)
  if (next.nbody && next.year < target)
    return {
      state: { ...next, orbitYear: next.year },
      result: {
        ok: true,
        interrupted: true,
        message: compose((l) =>
          l === 'ko'
            ? `${formatSimDate(next.year, l)}에 근접 통과가 시작되어 그 시점에서 멈췄습니다. N체 계산이 끝난 뒤 다시 건너뛰세요.`
            : `A close encounter began on ${formatSimDate(next.year, l)}, so the jump stopped there. Skip again once the N-body run ends.`,
        ),
      },
    }
  return done(
    { ...next, orbitYear: next.year },
    compose((l) =>
      l === 'ko'
        ? `${formatSimDate(next.year, l)}(으)로 이동했습니다.`
        : `Moved to ${formatSimDate(next.year, l)}.`,
    ),
  )
}

// ── 충돌 ──
// 소행성·혜성을 충돌 궤도에 올림
/** 별 폭발 사건의 '보기' 대상: 실제 천체만 별·은하 규모 목록에 있어 그 규모로 옮기고, 가상 원천은 대상 없음 */
function blastFocus(id: string): LogFocus | undefined {
  if (objectName('stars', id)) return { scale: 'stars', id }
  if (objectName('galaxy', id)) return { scale: 'galaxy', id }
  return undefined
}

export function launchImpact(state: WorldState, input: ImpactInput): Outcome {
  if (isRemoved(state, input.target))
    return fail(
      state,
      '그 천체는 더는 없습니다.',
      'That body no longer exists.',
    )
  const impact = makeImpact(state, input)
  // 충돌체를 목록에 더하고 번호를 하나 씀. 배열에 push하지 않고 새 배열을 만듭니다 (불변)
  let s: WorldState = {
    ...state,
    impacts: [...state.impacts, impact],
    nextId: state.nextId + 1,
  }
  // 사건 기록에 남김. compose는 언어를 받아 문장을 만드는 함수로 두 언어 문장을 한꺼번에 만듭니다
  s = log(
    s,
    compose((l) => {
      const kind = IMPACTOR_KINDS[input.kind].name[l]
      return l === 'ko'
        ? `${impact.designation}: 지름 ${formatKm(input.diameterM / 1000, l)} ${kind}이(가) ${formatDuration(input.warningYears, l)} 뒤 ${nameOf(input.target, l)}에 충돌하는 궤도에 있습니다.`
        : `${impact.designation}: a ${formatKm(input.diameterM / 1000, l)} ${kind.toLowerCase()} will hit ${nameOf(input.target, l)} in ${formatDuration(input.warningYears, l)}.`
    }),
    'warn',
    { scale: 'solar', id: input.target },
  )
  // 행성 방위 요격망이 있으면 자동으로 요격 임무를 보냄
  s = autoIntercept(s)
  return done(
    s,
    compose((l) =>
      l === 'ko'
        ? `${impact.designation}을(를) 충돌 궤도에 올렸습니다.`
        : `${impact.designation} is now on a collision course.`,
    ),
  )
}

// 다가오는 충돌체에 편향 임무를 보냄
export function launchDeflection(
  state: WorldState,
  impactId: number,
  method: DeflectMethod,
  requested: number,
): Outcome {
  // 탐사선은 한 대 단위 (1~20대)
  const count = clamp(Math.round(requested), 1, 20)
  const impact = state.impacts.find((i) => i.id === impactId)
  if (!impact || impact.status !== 'incoming')
    return fail(state, '다가오는 천체가 없습니다.', 'No incoming object.')
  const spec = DEFLECT_METHODS[method]
  const cost = spec.costB * count
  if (state.budget < cost) return noMoney(state, cost)
  // 탐사선이 닿기 전에 충돌하면 보낼 수 없음
  if (state.year + spec.travelYears >= impact.impactYear - 0.01)
    return fail(
      state,
      `${spec.name.ko}이(가) 닿기 전에 충돌합니다. 도착까지 ${spec.travelYears}년이 걸립니다.`,
      `It would hit before the ${spec.name.en.toLowerCase()} arrives (${spec.travelYears} years to get there).`,
    )
  const mission = makeMission(state, impact, method, count)
  // 예산을 쓰고, 그 충돌체의 임무 목록에 더함. map으로 해당 충돌체만 새 객체로 바꿉니다
  const s: WorldState = {
    ...state,
    budget: state.budget - cost,
    spent: state.spent + cost,
    nextId: state.nextId + 1,
    impacts: state.impacts.map((i) =>
      i.id === impactId ? { ...i, missions: [...i.missions, mission] } : i,
    ),
  }
  return done(
    log(
      s,
      compose((l) =>
        l === 'ko'
          ? `${impact.designation}에 ${spec.name.ko} ${count}기를 보냈습니다 (${formatMoney(cost, l)}). ${formatSimDate(mission.arriveYear, l)}에 닿아 약 ${formatKm(mission.missKm, l)} 밀어냅니다.`
          : `Sent ${count} × ${spec.name.en.toLowerCase()} to ${impact.designation} (${formatMoney(cost, l)}). Arrives ${formatSimDate(mission.arriveYear, l)}, shifting it ~${formatKm(mission.missKm, l)}.`,
      ),
    ),
    compose((l) =>
      l === 'ko'
        ? `${spec.name.ko} ${count}기를 보냈습니다. 약 ${formatKm(mission.missKm, l)} 밀어냅니다.`
        : `Launched ${count} × ${spec.name.en.toLowerCase()}, worth ~${formatKm(mission.missKm, l)} of shift.`,
    ),
  )
}

// ── 태양 폭풍 ──
// 태양 폭풍을 일으킴
export function launchStorm(
  state: WorldState,
  cls: StormClass,
  target: BodyId | 'random',
): Outcome {
  const storm = makeStorm(state, cls, target)
  const spec = STORM_CLASSES[cls]
  let s: WorldState = {
    ...state,
    storms: [...state.storms, { ...storm, announced: true }],
    nextId: state.nextId + 1,
  }
  // 지구에 닿는지 (안내문에 몇 시간 뒤인지 적으려고)
  const earthHit = storm.hits.find((h) => h.body === 'earth')
  s = log(
    s,
    compose((l) => {
      const reach = storm.hits.map((h) => nameOf(h.body, l)).join(', ')
      return l === 'ko'
        ? `태양에서 ${spec.name.ko} 코로나 질량 방출이 일어났습니다 (초속 ${formatSig(spec.speedKms, l)}km). ${reach ? `닿는 곳: ${reach}` : '행성을 비껴 갑니다.'}`
        : `A ${spec.name.en} CME erupts at ${formatSig(spec.speedKms, l)} km/s. ${reach ? `In its path: ${reach}` : 'It misses every planet.'}`
    }),
    'warn',
    { scale: 'solar', id: 'sun' },
  )
  return done(
    s,
    compose((l) => {
      if (!earthHit)
        return l === 'ko'
          ? '폭풍이 퍼지기 시작했습니다.'
          : 'The storm is spreading outward.'
      const hours = (earthHit.year - state.year) * 365.25 * 24
      return l === 'ko'
        ? `약 ${formatSig(hours, l, 2)}시간 뒤 지구에 닿습니다.`
        : `It reaches Earth in about ${formatSig(hours, l, 2)} hours.`
    }),
  )
}

// ── 별 폭발 ──
// 별을 폭발시킴. 빛은 바로 닿는 것으로 보고 오존·인구·생물권 피해를 곧바로 반영합니다
export function triggerBlast(state: WorldState, sourceId: string): Outcome {
  const source = BLAST_SOURCES.find((s) => s.id === sourceId)
  const blast = makeBlast(state, sourceId)
  if (!source || !blast)
    return fail(state, '알 수 없는 천체입니다.', 'Unknown source.')
  // 실제 천체는 한 번만 폭발
  if (state.blasts.some((b) => b.sourceId === sourceId && source.real))
    return fail(state, '이미 폭발했습니다.', 'It has already exploded.')
  // 오존 감소 비율과 그에 따른 인구 피해
  const loss = blast.ozoneLoss
  const fatality = ozoneFatality(loss)
  const deaths = earthPopulation(state) * fatality
  let s: WorldState = {
    ...state,
    blasts: [...state.blasts, blast],
    nextId: state.nextId + 1,
    earth: {
      ...state.earth,
      // 오존층은 5% 아래로는 내려가지 않게
      ozone: Math.max(0.05, state.earth.ozone * (1 - loss)),
      popFactor: state.earth.popFactor * (1 - fatality),
      biosphere: Math.max(0, state.earth.biosphere - ozoneBiosphereLoss(loss)),
    },
  }
  // 얼마나 밝게 보이는지 (문장을 고르는 키)
  const sight = brightnessKey(blast.magnitude)
  s = log(
    s,
    compose((l) => {
      const kind = BLAST_KIND_NAME[source.kind][l]
      // 객체를 표처럼 써서 키에 맞는 문장을 고름 ({ ... }[sight])
      const view = {
        flash:
          l === 'ko'
            ? '감마선이 하늘 전체를 훑고 지나갔습니다'
            : 'gamma rays swept the whole sky',
        brighterThanMoon:
          l === 'ko'
            ? '보름달보다 밝게 빛납니다'
            : 'it outshines the full Moon',
        daylight: l === 'ko' ? '낮에도 보입니다' : 'it is visible in daylight',
        bright:
          l === 'ko'
            ? '밤하늘에서 가장 밝은 별들만큼 빛납니다'
            : 'it shines like the brightest stars',
        faint:
          l === 'ko'
            ? '맨눈으로는 겨우 보입니다'
            : 'it is barely visible to the eye',
      }[sight]
      const ozone =
        loss >= 0.01
          ? l === 'ko'
            ? ` 지구 오존층이 ${Math.round(loss * 100)}% 줄었습니다.`
            : ` Earth lost ${Math.round(loss * 100)}% of its ozone.`
          : l === 'ko'
            ? ' 지구에는 거의 영향이 없습니다.'
            : ' Earth is barely affected.'
      const toll =
        deaths >= 1
          ? l === 'ko'
            ? ` 자외선이 늘어 농작물이 줄고 약 ${formatPeople(deaths, l)}이 숨질 것으로 봅니다.`
            : ` Extra UV ruins crops; about ${formatPeople(deaths, l)} may die.`
          : ''
      return l === 'ko'
        ? `${source.name.ko} ${kind} (${formatSig(source.distanceLy, l)}광년): ${view}.${ozone}${toll}`
        : `${source.name.en} ${kind.toLowerCase()} (${formatSig(source.distanceLy, l)} ly): ${view}.${ozone}${toll}`
    }),
    // 피해 크기에 따라 사건의 성격을 정함
    loss >= 0.3 ? 'danger' : loss >= 0.05 ? 'warn' : 'info',
    blastFocus(source.id),
  )
  return done(
    s,
    compose((l) =>
      l === 'ko'
        ? `${josa(source.name.ko, '이가')} 폭발했습니다.`
        : `${source.name.en} has exploded.`,
    ),
  )
}

// ── 근접 통과 ──
// 다른 별·블랙홀을 태양계로 보냄
export function launchFlyby(state: WorldState, input: FlybyInput): Outcome {
  // 한 번에 하나만 다가올 수 있음
  if (state.flybys.some((f) => f.phase === 'approach' || f.phase === 'nbody'))
    return fail(
      state,
      '이미 다가오는 천체가 있습니다. 지나간 뒤에 다시 시도하세요.',
      'Another body is already approaching. Try again after it passes.',
    )
  const flyby = makeFlyby(state, input)
  // 항성 엔진이 있으면 도착할 때까지 태양계를 옮겨 근접 거리를 늘림
  const shift = hasProject(state, 'stellar-engine')
    ? Math.min(stellarEngineShiftAu(flyby.closestYear - state.year), 1e6)
    : 0
  // 끝난 근접 통과는 목록에서 빼고 새것을 더함
  const next: WorldState = {
    ...state,
    flybys: [
      ...state.flybys.filter((f) => f.phase !== 'done'),
      { ...flyby, shiftAu: shift },
    ],
    nextId: state.nextId + 1,
  }
  const s = log(
    next,
    compose((l) => {
      const when = formatDuration(flyby.closestYear - state.year, l)
      const closest = formatSig(flyby.closestAu + shift, l, 3)
      const engine =
        shift > 0.01
          ? l === 'ko'
            ? ` 항성 엔진이 태양계를 옮겨 근접 거리를 ${formatSig(shift, l, 2)} AU 늘립니다.`
            : ` The stellar engine moves the Solar System, adding ${formatSig(shift, l, 2)} AU.`
          : ''
      return l === 'ko'
        ? `${flyby.name.ko}: ${when} 뒤 태양에서 ${closest} AU까지 다가옵니다.${engine}`
        : `${flyby.name.en}: closest approach of ${closest} AU in ${when}.${engine}`
    }),
    'warn',
    { scale: 'solar', id: 'intruder' },
  )
  return done(
    s,
    compose((l) =>
      l === 'ko'
        ? `${josa(flyby.name.ko, '이가')} 태양계로 다가오기 시작했습니다.`
        : `${flyby.name.en} is now heading for the Solar System.`,
    ),
  )
}

/** 사고 실험: 태양을 같은 질량의 블랙홀로 */
export function setSunBlackHole(state: WorldState, on: boolean): Outcome {
  // 이미 그 상태면 아무 일도 없음
  if (state.sunBlackHole === on) return done(state, both('', ''))
  const s = log(
    { ...state, sunBlackHole: on },
    on
      ? both(
          '사고 실험: 태양이 같은 질량의 블랙홀(지름 약 6km)이 되었습니다. 중력은 그대로라 행성 궤도는 변하지 않지만, 빛이 사라져 지구가 얼어 갑니다.',
          'Thought experiment: the Sun is now a black hole of equal mass (~6 km across). Gravity — and every orbit — is unchanged, but without light Earth begins to freeze.',
        )
      : both('태양이 다시 빛납니다.', 'The Sun shines again.'),
    on ? 'danger' : 'good',
  )
  return done(
    s,
    on
      ? both('태양을 블랙홀로 바꿨습니다.', 'The Sun is now a black hole.')
      : both('태양을 되돌렸습니다.', 'The Sun has been restored.'),
  )
}

// ── 유성우 ──
// 다음 극대에 유성 폭풍을 예약 (극대 하루 전부터 하루 반 뒤까지)
export function startMeteorStorm(state: WorldState, showerId: string): Outcome {
  const shower = METEOR_SHOWERS.find((s) => s.id === showerId)
  if (!shower) return fail(state, '알 수 없는 유성우입니다.', 'Unknown shower.')
  const peak = nextPeakYear(shower, state.year)
  const s = log(
    {
      ...state,
      meteorStorm: {
        showerId,
        fromYear: peak - 1 / 365.25,
        untilYear: peak + 1.5 / 365.25,
      },
    },
    compose((l) =>
      l === 'ko'
        ? `${shower.parent.ko}이(가) 남긴 촘촘한 먼지 줄기를 지구가 지나갑니다. ${formatSimDate(peak, l)} ${shower.name.ko}가 유성 폭풍이 됩니다.`
        : `Earth will cross a dense dust trail from ${shower.parent.en}: the ${shower.name.en} become a meteor storm on ${formatSimDate(peak, l)}.`,
    ),
    'warn',
    { scale: 'solar', id: 'earth' },
  )
  return done(
    s,
    compose((l) =>
      l === 'ko'
        ? `${formatSimDate(peak, l)} 극대에 유성 폭풍이 옵니다.`
        : `A meteor storm will arrive at the ${formatSimDate(peak, l)} peak.`,
    ),
  )
}

// ── 우주적 존재 ──
// 불러낼 때의 입력
export interface SummonInput {
  being: string
  site: SiteId
  /** 맞설 존재 (없으면 홀로 강림) */
  rival: string | null
}

/** 맞설 존재가 빈 문자열이면 없음(홀로 강림)으로 */
const normalize = (input: SummonInput): SummonInput => ({
  ...input,
  rival: input.rival || null,
})

/** 불러낼 수 있는지 (미리보기와 실행이 같은 판정을 씀) */
export function canSummon(state: WorldState, raw: SummonInput): ActionResult {
  const input = normalize(raw)
  // 실패 결과를 짧게 만드는 도우미
  const no = (ko: string, en: string): ActionResult => ({
    ok: false,
    message: both(ko, en),
  })
  // 아는 존재·싸움터인지. 화면이 넘긴 문자열을 그대로 믿지 않고 타입 가드로 확인합니다
  if (
    !isBeingId(input.being) ||
    (input.rival !== null && !isBeingId(input.rival))
  )
    return no('알 수 없는 존재입니다.', 'Unknown being.')
  if (!isSiteId(input.site))
    return no('알 수 없는 싸움터입니다.', 'Unknown battlefield.')
  if (input.rival === input.being)
    return no(
      '같은 존재끼리는 싸울 수 없습니다.',
      'A being cannot fight itself.',
    )
  // 그 존재가 이미 싸움터에 나와 있는지
  const own = battleOf(state, input.being)
  // 홀로 강림한 존재에게 맞설 존재를 보내는 것만 허용
  const opposing = own && own.b === null && input.rival !== null
  if (own && !opposing)
    return {
      ok: false,
      message: compose((l) =>
        l === 'ko'
          ? `${josa(BEING_BY_ID[input.being].name.ko, '은는')} 이미 싸움터에 나와 있습니다.`
          : `${BEING_BY_ID[input.being].name.en} is already on a battlefield.`,
      ),
    }
  // 맞설 존재가 다른 곳에서 싸우는 중이면 안 됨
  if (input.rival && battleOf(state, input.rival))
    return {
      ok: false,
      message: compose((l) =>
        l === 'ko'
          ? `${josa(BEING_BY_ID[input.rival!].name.ko, '은는')} 이미 다른 곳에서 싸우고 있습니다.`
          : `${BEING_BY_ID[input.rival!].name.en} is already fighting elsewhere.`,
      ),
    }
  // 한 번에 벌어지는 격돌 수 제한
  if (!opposing && ragingBattles(state).length >= MAX_BATTLES)
    return no(
      `격돌·강림은 한 번에 ${MAX_BATTLES}곳까지만 벌어집니다. 하나가 끝난 뒤에 다시 시도하세요.`,
      `At most ${MAX_BATTLES} clashes or descents can rage at once. Try again when one ends.`,
    )
  // 싸움터의 천체가 사라졌으면 안 됨
  const site = SITE_BY_ID[opposing ? own!.site : input.site]
  if (site.anchor && isRemoved(state, site.anchor))
    return no('싸움터가 사라졌습니다.', 'That battlefield no longer exists.')
  return { ok: true, message: both('', '') }
}

/** 우주적 존재를 불러냄: 맞설 존재가 있으면 격돌, 없으면 홀로 강림 (강림한 존재에게 보내면 맞서기) */
export function summon(state: WorldState, raw: SummonInput): Outcome {
  const input = normalize(raw)
  // 먼저 판정하고 안 되면 그 결과를 그대로 돌려줌
  const check = canSummon(state, input)
  if (!check.ok) return { state, result: check }
  const a = BEING_BY_ID[input.being]
  const own = battleOf(state, input.being)
  // 이미 강림한 존재에게 맞서기: 그 강림을 격돌로 바꿈
  if (own && input.rival) {
    const rival = BEING_BY_ID[input.rival]
    const battle = opposeBattle(state, own, rival.id)
    const site = SITE_BY_ID[battle.site]
    const s = log(
      {
        ...state,
        battles: state.battles.map((b) => (b.id === own.id ? battle : b)),
      },
      compose((l) =>
        l === 'ko'
          ? `${site.name.ko}에 강림한 ${a.name.ko}에게 ${josa(rival.name.ko, '이가')} 맞섰습니다. 격돌은 ${formatSimDate(battle.endYear, l)}까지 이어집니다.`
          : `${rival.name.en} rises against ${a.name.en} ${site.name.en.toLowerCase()}; the clash lasts until ${formatSimDate(battle.endYear, l)}.`,
      ),
      'warn',
      { scale: 'solar', id: beingSceneId(input.being) },
    )
    return done(
      s,
      compose((l) =>
        l === 'ko'
          ? `${josa(rival.name.ko, '이가')} ${a.name.ko}에게 맞섭니다.`
          : `${rival.name.en} now stands against ${a.name.en}.`,
      ),
    )
  }
  // 새 격돌(또는 강림)을 만듦
  const battle = makeBattle(state, {
    a: a.id,
    b: input.rival,
    site: input.site,
  })
  const site = SITE_BY_ID[input.site]
  const rival = input.rival ? BEING_BY_ID[input.rival] : null
  const s = log(
    {
      ...state,
      battles: [...state.battles, battle],
      nextId: state.nextId + 1,
    },
    compose((l) => {
      if (!rival)
        return l === 'ko'
          ? `${josa(a.name.ko, '이가')} ${site.name.ko}에 강림했습니다. ${formatSimDate(battle.endYear, l)}에 재앙을 내립니다. 그 전에 맞설 존재를 보낼 수 있습니다.`
          : `${a.name.en} has descended (${site.name.en}). It will unleash its calamity on ${formatSimDate(battle.endYear, l)} unless something stands against it.`
      return l === 'ko'
        ? `${site.name.ko}에서 ${josa(a.name.ko, '과와')} ${josa(rival.name.ko, '이가')} 맞붙었습니다. 격돌은 ${formatSimDate(battle.endYear, l)}까지 이어집니다.`
        : `${a.name.en} and ${rival.name.en} clash (${site.name.en}) until ${formatSimDate(battle.endYear, l)}.`
    }),
    rival ? 'warn' : 'danger',
    { scale: 'solar', id: beingSceneId(a.id) },
  )
  return done(
    s,
    compose((l) =>
      rival
        ? l === 'ko'
          ? `${josa(a.name.ko, '과와')} ${josa(rival.name.ko, '이가')} 격돌을 시작했습니다.`
          : `${a.name.en} and ${rival.name.en} have begun to clash.`
        : l === 'ko'
          ? `${josa(a.name.ko, '이가')} 강림했습니다.`
          : `${a.name.en} has descended.`,
    ),
  )
}

// ── 건설 ──
// 지을 수 있는지와 안 되는 까닭
export function canBuild(state: WorldState, kind: ProjectKind): ActionResult {
  const spec = PROJECT_BY_KIND[kind]
  // 구조물은 종류마다 하나만
  if (state.structures.some((s) => s.kind === kind))
    return {
      ok: false,
      message: both(
        '이미 지었거나 짓고 있습니다.',
        'Already built or under construction.',
      ),
    }
  // 지을 천체가 사라졌으면 안 됨
  if (isRemoved(state, spec.anchor))
    return {
      ok: false,
      message: both('지을 곳이 사라졌습니다.', 'Its site no longer exists.'),
    }
  // 태양빛을 쓰는 구조물은 태양이 블랙홀이면 지을 수 없음
  if (
    state.sunBlackHole &&
    (kind === 'dyson-swarm' ||
      kind === 'dyson-sphere' ||
      kind === 'stellar-engine')
  )
    return {
      ok: false,
      message: both('빛나는 태양이 있어야 합니다.', 'Needs a shining Sun.'),
    }
  // 먼저 완공해야 하는 구조물 중 아직 없는 것. ?. 와 ?? 로 "조건이 없으면 빈 목록"
  const missing = spec.requires?.filter((r) => !hasProject(state, r)) ?? []
  if (missing.length > 0)
    return {
      ok: false,
      message: compose((l) =>
        l === 'ko'
          ? `먼저 ${missing.map((m) => PROJECT_BY_KIND[m].name.ko).join(', ')}을(를) 완공해야 합니다.`
          : `Complete ${missing.map((m) => PROJECT_BY_KIND[m].name.en).join(', ')} first.`,
      ),
    }
  const cost = projectCost(state, kind)
  if (state.budget < cost)
    return {
      ok: false,
      message: compose((l) =>
        l === 'ko'
          ? `예산이 모자랍니다 (${formatMoney(cost - state.budget, l)} 더 필요).`
          : `Not enough budget (${formatMoney(cost - state.budget, l)} short).`,
      ),
    }
  return { ok: true, message: both('', '') }
}

// 구조물을 지음 (instant면 바로 완공: 자유 모드에서만)
export function build(
  state: WorldState,
  kind: ProjectKind,
  instant = false,
): Outcome {
  const check = canBuild(state, kind)
  if (!check.ok) return { state, result: check }
  if (instant && state.mission?.status === 'running')
    return fail(
      state,
      '미션 중에는 바로 완공할 수 없습니다.',
      'Instant build is off during missions.',
    )
  const spec = PROJECT_BY_KIND[kind]
  const cost = projectCost(state, kind)
  const structure = {
    id: state.nextId,
    kind,
    startYear: state.year,
    completeYear: state.year + (instant ? 0 : spec.buildYears),
    done: false,
  }
  let s: WorldState = {
    ...state,
    budget: state.budget - cost,
    spent: state.spent + cost,
    structures: [...state.structures, structure],
    nextId: state.nextId + 1,
  }
  // 바로 완공: 완공을 알린 것으로 표시하고 기록
  if (instant) {
    s = {
      ...s,
      structures: s.structures.map((x) =>
        x.id === structure.id ? { ...x, done: true } : x,
      ),
    }
    s = log(
      s,
      compose((l) =>
        l === 'ko'
          ? `${spec.site.ko}에 ${josa(spec.name.ko, '을를')} 완공했습니다 (${formatMoney(cost, l)}).`
          : `${spec.name.en} completed at ${spec.site.en} (${formatMoney(cost, l)}).`,
      ),
      'good',
    )
    // 요격망을 완공했으면 다가오던 충돌체에 바로 대응
    if (kind === 'defense-net') s = autoIntercept(s)
    return done(
      s,
      compose((l) =>
        l === 'ko'
          ? `${spec.site.ko}에 ${josa(spec.name.ko, '을를')} 완공했습니다.`
          : `${spec.name.en} completed at ${spec.site.en}.`,
      ),
    )
  }
  // 평소: 착공을 기록 (완공은 엔진이 때가 되면 알림)
  s = log(
    s,
    compose((l) =>
      l === 'ko'
        ? `${spec.site.ko}에 ${josa(spec.name.ko, '을를')} 짓기 시작했습니다 (${formatMoney(cost, l)}, ${formatSimDate(structure.completeYear, l)} 완공 예정).`
        : `Started ${spec.name.en} at ${spec.site.en} (${formatMoney(cost, l)}, due ${formatSimDate(structure.completeYear, l)}).`,
    ),
  )
  return done(
    s,
    compose((l) =>
      l === 'ko'
        ? `${josa(spec.name.ko, '을를')} 짓기 시작했습니다. ${formatSimDate(structure.completeYear, l)}에 완공합니다.`
        : `${spec.name.en} is under construction until ${formatSimDate(structure.completeYear, l)}.`,
    ),
  )
}

/**
 * ── 문명 단계 (카르다쇼프) ──
 * 문명 단계를 정함: 그 단계의 구조물을 바로 완공하고(짓던 것은 바로 끝냄), 단계가 지었던 것 중
 * 새 단계에 없는 것은 허묾. 직접 지은 구조물은 그대로 둠. '지금'이면 자연 성장으로 돌아감
 */
export function setCivLevel(state: WorldState, id: string): Outcome {
  if (!isCivLevelId(id))
    return fail(state, '문명 단계를 고르세요.', 'Choose a civilisation level.')
  if (state.mission?.status === 'running')
    return fail(
      state,
      '미션 중에는 문명 단계를 바꿀 수 없습니다.',
      'The civilisation level is locked during missions.',
    )
  if (isRemoved(state, 'earth'))
    return fail(
      state,
      '지구가 없어 문명 단계를 바꿀 수 없습니다.',
      'With Earth gone, there is no civilisation to change.',
    )
  const level = CIV_LEVEL_BY_ID[id]
  // 그 단계가 가져야 할 구조물 (먼저 필요한 것까지, 짓는 순서대로)
  const wanted = withRequirements(level.structures)
  const before = civLevel(state)
  // 전에 단계가 지었는데 새 단계에는 없는 것 → 허물 것
  const removedKinds = state.civ.granted.filter((k) => !wanted.includes(k))
  let structures = state.structures.filter(
    (x) => !removedKinds.includes(x.kind),
  )
  // 단계가 지은 것으로 남길 목록
  const granted = state.civ.granted.filter((k) => wanted.includes(k))
  // 이번에 새로 완공한 것 (기록에 적음)
  const built: ProjectKind[] = []
  let nextId = state.nextId
  for (const kind of wanted) {
    const existing = structures.find((x) => x.kind === kind)
    if (existing) {
      // 짓던 구조물은 바로 끝냄 (직접 지은 것이라 단계를 내려도 남음)
      if (state.year < existing.completeYear) {
        structures = structures.map((x) =>
          x === existing ? { ...x, completeYear: state.year, done: true } : x,
        )
        built.push(kind)
      }
      continue
    }
    // 없던 구조물은 바로 완공된 것으로 더하고 "단계가 지은 것"으로 기록
    structures = [
      ...structures,
      {
        id: nextId++,
        kind,
        startYear: state.year,
        completeYear: state.year,
        done: true,
      },
    ]
    granted.push(kind)
    built.push(kind)
  }
  let s: WorldState = {
    ...state,
    structures,
    nextId,
    civ: { level: id === 'today' ? null : id, granted },
  }
  if (built.includes('defense-net')) s = autoIntercept(s)
  // 올린 것인지 낮춘 것인지 (문장을 고름). 0.73은 '지금'의 값
  const rising = level.k >= (before?.k ?? 0.73)
  const names = (kinds: ProjectKind[], l: Locale) =>
    kinds.map((k) => PROJECT_BY_KIND[k].name[l]).join(', ')
  // 새 단계의 폐열
  const heat = civHeatNowC(s)
  s = log(
    s,
    compose((l) => {
      const title = civTitle(level)[l]
      // 문장 조각을 모은 뒤 빈 것을 걸러 이어 붙임
      const parts: string[] =
        l === 'ko'
          ? [
              `문명 단계를 ${title}${rising ? '로 올렸습니다' : '로 낮췄습니다'}.`,
              built.length ? `${names(built, l)} 완공.` : '',
              removedKinds.length ? `${names(removedKinds, l)} 허묾.` : '',
              level.fleet !== 'none' ? '지구 곁에 함대 배치.' : '',
              heat >= 0.05
                ? `지구에서 쓰는 에너지의 폐열로 기온이 약 ${heat.toFixed(1)}°C 오릅니다.`
                : '',
            ]
          : [
              `Civilisation ${rising ? 'raised' : 'lowered'} to ${title}.`,
              built.length ? `Completed: ${names(built, l)}.` : '',
              removedKinds.length
                ? `Taken down: ${names(removedKinds, l)}.`
                : '',
              level.fleet !== 'none' ? 'A fleet now guards Earth.' : '',
              heat >= 0.05
                ? `Waste heat from Earth’s energy use warms it by about ${heat.toFixed(1)}°C.`
                : '',
            ]
      return parts.filter(Boolean).join(' ')
    }),
    heat >= 3 ? 'warn' : 'good',
  )
  return done(
    s,
    compose((l) =>
      l === 'ko'
        ? `문명 단계: ${civTitle(level).ko}`
        : `Civilisation level: ${civTitle(level).en}`,
    ),
  )
}

// ── 미션 ──
// 미션을 시작: 처음 상태에서 미션의 예산·속도로 바꾸고 사건을 심음.
// 지금 상태는 쓰지 않으므로 매개변수 이름 앞에 _를 붙였습니다 (쓰지 않는 인자라는 표시)
export function startMission(
  _state: WorldState,
  id: MissionId,
  year: number,
): Outcome {
  const spec = MISSION_BY_ID[id]
  const base = initialWorld(year)
  let s: WorldState = {
    ...base,
    budget: spec.budget,
    speedIndex: spec.speedIndex,
    mission: {
      id,
      startYear: year,
      endYear: year + spec.years,
      status: 'running',
      result: null,
      startLosses: 0,
      startBudget: spec.budget,
    },
  }
  s = spec.setup(s)
  s = log(s, spec.brief, 'warn')
  return done(
    s,
    compose((l) =>
      l === 'ko'
        ? `미션 시작: ${spec.name.ko}. 재생을 누르면 시간이 흐릅니다.`
        : `Mission started: ${spec.name.en}. Press play to start the clock.`,
    ),
  )
}

// 미션을 끝내고 자유 모드로
export function quitMission(state: WorldState): Outcome {
  if (!state.mission) return done(state, both('', ''))
  return done(
    { ...state, mission: null, running: false },
    both(
      '미션을 마쳤습니다. 자유 모드로 돌아갑니다.',
      'Mission closed. Back to sandbox mode.',
    ),
  )
}

// 천체의 두 언어 이름
export const bodyNameText = (id: BodyId): Text => BODIES[id].name

// ── 우주 대전 ──
// 개전할 때의 입력. 화면에서 온 값이라 모두 문자열로 받고 아래에서 검사합니다
export interface WarDeclaration {
  a: string
  b: string
  site: string
  size: string
  /** 행성 파괴포 표적 (없으면 쏘지 않음) */
  target: string | null
  /** 가세할 신적 존재·대형 병기 (빼면 없음) */
  aBeings?: string[]
  bBeings?: string[]
  aWeapon?: string | null
  bWeapon?: string | null
}

/** 개전할 수 있는지 (같은 세력끼리·싸움터·표적·동시에 벌어지는 전쟁 수) */
export function canDeclareWar(
  state: WorldState,
  input: WarDeclaration,
): ActionResult {
  const no = (ko: string, en: string): ActionResult => ({
    ok: false,
    message: both(ko, en),
  })
  if (!isFactionId(input.a) || !isFactionId(input.b))
    return no('세력을 고르세요.', 'Choose two factions.')
  if (input.a === input.b)
    return no('서로 다른 두 세력을 고르세요.', 'Choose two different factions.')
  if (!isSiteId(input.site) || !isFleetSize(input.size))
    return no(
      '싸움터와 함대 규모를 고르세요.',
      'Choose a battlefield and fleet size.',
    )
  if (ragingWars(state).length >= MAX_WARS)
    return no(
      `우주 대전은 한 번에 ${MAX_WARS}곳까지만 벌어집니다. 하나가 끝난 뒤에 다시 시도하세요.`,
      `At most ${MAX_WARS} space wars can rage at once. Try again when one ends.`,
    )
  const site = SITE_BY_ID[input.site]
  if (site.anchor && isRemoved(state, site.anchor))
    return no('싸움터가 사라졌습니다.', 'That battlefield no longer exists.')
  if (
    input.target !== null &&
    !superweaponTargets(state, input.site).includes(input.target as BodyId)
  )
    return no(
      '행성 파괴포로 쏠 수 없는 천체입니다.',
      'The planet-killer cannot target that body.',
    )
  const aBeings = input.aBeings ?? []
  const bBeings = input.bBeings ?? []
  if (aBeings.length > MAX_BEINGS || bBeings.length > MAX_BEINGS)
    return no(
      `한 편에는 신적 존재를 ${MAX_BEINGS}명까지 내세울 수 있습니다.`,
      `Each side can field up to ${MAX_BEINGS} divine beings.`,
    )
  const all = [...aBeings, ...bBeings]
  if (all.some((id) => !isBeingId(id)))
    return no('신적 존재를 다시 고르세요.', 'Choose the divine beings again.')
  // Set은 겹치는 값을 하나로 합치므로, 크기가 줄었다면 같은 존재가 두 번 들어 있다는 뜻
  if (new Set(all).size !== all.length)
    return no(
      '한 신적 존재가 두 번 서거나 두 편에 함께 설 수는 없습니다.',
      'A divine being cannot stand twice or fight for both sides.',
    )
  for (const id of [input.aWeapon, input.bWeapon])
    if (id && !isMegaweaponId(id))
      return no('대형 병기를 다시 고르세요.', 'Choose the megaweapons again.')
  return { ok: true, message: both('', '') }
}

/** 두 세력의 우주 대전을 일으킴 */
export function declareWar(state: WorldState, input: WarDeclaration): Outcome {
  const check = canDeclareWar(state, input)
  if (!check.ok) return { state, result: check }
  // 위에서 값을 모두 확인했으므로 각각의 id 타입으로 다룹니다
  const war = makeWar(state, {
    a: input.a as FactionId,
    b: input.b as FactionId,
    site: input.site as SiteId,
    size: input.size as FleetSize,
    target: input.target as BodyId | null,
    aBeings: input.aBeings ?? [],
    bBeings: input.bBeings ?? [],
    aWeapon: (input.aWeapon || null) as MegaweaponId | null,
    bWeapon: (input.bWeapon || null) as MegaweaponId | null,
  })
  const title = warTitle(war)
  const site = SITE_BY_ID[war.site]
  const s = log(
    { ...state, wars: [...state.wars, war], nextId: state.nextId + 1 },
    compose((l) =>
      l === 'ko'
        ? `${site.name.ko}에서 우주 대전이 시작됩니다: ${title.ko} (${FLEET_SIZES[war.size].name.ko}, 전력 ${Math.round(war.aPower)} 대 ${Math.round(war.bPower)}). ${formatSimDate(war.endYear, l)}쯤 끝납니다.`
        : `A space war breaks out ${site.name.en.toLowerCase()}: ${title.en} (${FLEET_SIZES[war.size].name.en.toLowerCase()}, strength ${Math.round(war.aPower)} vs ${Math.round(war.bPower)}). It should end around ${formatSimDate(war.endYear, l)}.`,
    ),
    'danger',
    { scale: 'solar', id: warSceneId(war.id) },
  )
  return done(
    s,
    compose((l) =>
      l === 'ko' ? `개전했습니다: ${title.ko}` : `War declared: ${title.en}`,
    ),
  )
}
