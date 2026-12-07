/**
 * 미션: 정해진 조건(예산·기간)으로 재해를 막아 보는 과제입니다.
 * 미션마다 "준비(setup) → 진행 중 판정(check) → 끝날 때 판정(final) → 결과 문장(result)" 네 함수를 가집니다.
 */
import { both, compose } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'
import { formatMoney } from '@/shared/lib'
import {
  earthTemperatureC,
  isRemoved,
  marsAtmosphere,
  bodyTemperatureC,
} from './selectors'
import { makeImpact, makeStorm } from './factory'
import { makeBattle } from './mythic'
import { BEING_BY_ID } from '../mythic/catalog'
import { josa } from './text'
import type { StormClass } from '../hazards/storm'
import type { BodyId } from '../solar/bodies'
import type { MissionId, Tone, WorldState } from './types'
import { MAX_EVENTS } from './log'

// 미션 한 개의 정의
export interface MissionSpec {
  id: MissionId
  name: Text
  brief: Text
  goal: Text
  // 기간(년)과 주어지는 예산($B)
  years: number
  budget: number
  /** 권장 시간 속도 (SPEEDS의 순서) */
  speedIndex: number
  // 시작할 때 사건을 심음 (소행성, 태양 폭풍, 강림)
  setup: (state: WorldState) => WorldState
  /** 진행 중 판정 (null이면 계속) */
  check: (state: WorldState) => 'won' | 'lost' | null
  /** 끝날 때 판정 */
  final: (state: WorldState) => 'won' | 'lost'
  // 결과 문장 (두 언어)
  result: (state: WorldState, outcome: 'won' | 'lost') => Text
}

// 태양 극대기 미션의 폭풍 일정 [시작 뒤 몇 년, 등급, 겨눌 천체]
const SOLAR_MAX_STORMS: Array<[number, StormClass, BodyId]> = [
  [0.4, 'severe', 'earth'],
  [1.6, 'strong', 'mars'],
  [2.7, 'severe', 'earth'],
  [4.4, 'carrington', 'earth'],
  [6.1, 'severe', 'earth'],
  [7.6, 'strong', 'earth'],
  [8.9, 'severe', 'earth'],
]

// 미션 목록
export const MISSIONS: MissionSpec[] = [
  {
    // ① 충돌 회피: 6년 반 뒤 지구에 부딪칠 소행성의 궤도를 바꿈
    id: 'deflect',
    name: both('충돌 회피 작전', 'Operation Deflect'),
    brief: both(
      '가상 소행성 2026 PDC(지름 340m)가 6년 반 뒤 지구에 부딪칩니다. 예산 $12B로 궤도를 바꾸세요.',
      'Hypothetical asteroid 2026 PDC (340 m) will strike Earth in six and a half years. Change its orbit with a $12B budget.',
    ),
    goal: both(
      '빨리 보낼수록 적은 힘으로 비껴 갈 수 있습니다. 탐사선이 닿는 데 1~2년이 걸립니다.',
      'The sooner you push, the less push you need. Spacecraft take 1–2 years to arrive.',
    ),
    years: 6.6,
    budget: 12,
    speedIndex: 3,
    setup: (s) => {
      const impact = makeImpact(s, {
        target: 'earth',
        kind: 'stony',
        diameterM: 340,
        warningYears: 6.5,
        designation: '2026 PDC',
      })
      return { ...s, impacts: [...s.impacts, impact], nextId: s.nextId + 1 }
    },
    check: (s) => {
      // 다른 재해로 지구가 사라지면 소행성이 '빗나감'으로 끝나도 실패
      if (isRemoved(s, 'earth')) return 'lost'
      const target = s.impacts.find((i) => i.designation === '2026 PDC')
      if (!target) return null
      if (target.status === 'hit') return 'lost'
      if (target.status === 'missed') return 'won'
      return null
    },
    final: (s) =>
      isRemoved(s, 'earth') ||
      s.impacts.some((i) => i.status === 'hit' && i.target === 'earth')
        ? 'lost'
        : 'won',
    result: (s, outcome) =>
      compose((l) =>
        outcome === 'won'
          ? l === 'ko'
            ? `성공: 2026 PDC가 지구를 비껴 갔습니다. 쓴 예산 ${formatMoney(s.mission ? s.mission.startBudget - s.budget : 0, l)}.`
            : `Success: 2026 PDC missed Earth. Budget spent: ${formatMoney(s.mission ? s.mission.startBudget - s.budget : 0, l)}.`
          : s.impacts.some(
                (i) => i.designation === '2026 PDC' && i.status === 'hit',
              )
            ? l === 'ko'
              ? '실패: 2026 PDC가 지구에 충돌했습니다.'
              : 'Failure: 2026 PDC struck Earth.'
            : l === 'ko'
              ? '실패: 미션 도중 다른 재해로 지구를 잃었습니다.'
              : 'Failure: Earth was lost to another disaster during the mission.',
      ),
  },
  {
    // ② 태양 극대기: 10년 동안 이어지는 폭풍의 피해를 $500B 아래로
    id: 'solar-max',
    name: both('태양 극대기 버티기', 'Survive the Solar Maximum'),
    brief: both(
      '앞으로 10년 동안 큰 태양 폭풍이 이어지고, 그중 하나는 캐링턴급입니다. 예산 $250B로 지구 피해를 $500B 아래로 막으세요.',
      'Big solar storms will follow for ten years, one of them Carrington-class. Keep Earth’s damage under $500B with a $250B budget.',
    ),
    goal: both(
      '경보 위성과 전력망 보호 장치를 캐링턴급 폭풍이 오기 전에 완공하세요.',
      'Finish the sentinel and grid hardening before the Carrington-class storm arrives.',
    ),
    years: 10,
    budget: 250,
    speedIndex: 3,
    setup: (s) => {
      let next = s
      // 일정대로 미래의 폭풍을 미리 예약. 폭풍을 하나 더할 때마다 번호(nextId)를 늘려야 하므로 상태를 이어 가며 고칩니다
      for (const [offset, cls, target] of SOLAR_MAX_STORMS) {
        const storm = makeStorm(next, cls, target, next.year + offset)
        next = {
          ...next,
          storms: [...next.storms, storm],
          nextId: next.nextId + 1,
        }
      }
      return next
    },
    check: (s) =>
      s.mission && s.losses - s.mission.startLosses > 500 ? 'lost' : null,
    final: () => 'won',
    result: (s, outcome) => {
      const loss = s.mission ? s.losses - s.mission.startLosses : 0
      return compose((l) =>
        outcome === 'won'
          ? l === 'ko'
            ? `성공: 10년 동안 지구 피해를 ${formatMoney(loss, l)}로 막았습니다.`
            : `Success: Earth’s damage over ten years held to ${formatMoney(loss, l)}.`
          : l === 'ko'
            ? `실패: 지구 피해가 ${formatMoney(loss, l)}로 $500B를 넘었습니다.`
            : `Failure: Earth’s damage reached ${formatMoney(loss, l)}, over $500B.`,
      )
    },
  },
  {
    // ③ 화성의 봄: 500년 안에 평균 기온 영상, 기압 0.3기압 이상
    id: 'mars-spring',
    name: both('붉은 행성의 봄', 'Spring on Mars'),
    brief: both(
      '500년 안에 화성 평균 기온을 영상으로, 기압을 0.3기압 이상으로 만드세요.',
      'Within 500 years, raise Mars above freezing on average with at least 0.3 bar of air.',
    ),
    goal: both(
      '자기장 방패가 있어야 테라포밍을 시작할 수 있습니다. 해마다 들어오는 예산을 모으세요.',
      'Terraforming needs the magnetic shield first. Save up your yearly budget.',
    ),
    years: 500,
    budget: 3000,
    speedIndex: 5,
    setup: (s) => s,
    check: (s) => {
      const t = bodyTemperatureC(s, 'mars')
      return t !== null && t > 0 && marsAtmosphere(s).pressureBar >= 0.3
        ? 'won'
        : null
    },
    final: () => 'lost',
    result: (s, outcome) =>
      compose((l) =>
        outcome === 'won'
          ? l === 'ko'
            ? `성공: ${Math.round(s.year - (s.mission?.startYear ?? s.year))}년 만에 화성에 봄이 왔습니다.`
            : `Success: spring came to Mars after ${Math.round(s.year - (s.mission?.startYear ?? s.year))} years.`
          : l === 'ko'
            ? '실패: 500년 안에 화성을 데우지 못했습니다.'
            : 'Failure: Mars was not warmed within 500 years.',
      ),
  },
  {
    // ④ 지구 옮기기: 30억 년 동안 지구 기온을 40°C 아래로
    id: 'move-earth',
    name: both('지구를 옮겨라', 'Move the Earth'),
    brief: both(
      '태양은 10억 년마다 약 10% 밝아집니다. 앞으로 30억 년 동안 지구 평균 기온이 40°C를 넘지 않게 지키세요.',
      'The Sun brightens about 10% per billion years. Keep Earth’s mean temperature at or below 40°C for three billion years.',
    ),
    goal: both(
      '우주 차양만으로는 모자랍니다. 지구 궤도를 조금씩 넓혀야 합니다.',
      'A sunshade alone is not enough — Earth’s orbit has to be widened.',
    ),
    years: 3e9,
    budget: 1000,
    speedIndex: 9,
    setup: (s) => s,
    check: (s) => {
      if (isRemoved(s, 'earth')) return 'lost'
      const t = earthTemperatureC(s)
      return t !== null && t > 40 ? 'lost' : null
    },
    final: () => 'won',
    result: (s, outcome) =>
      compose((l) =>
        outcome === 'won'
          ? l === 'ko'
            ? '성공: 30억 년 동안 지구를 살 만한 곳으로 지켰습니다.'
            : 'Success: Earth stayed livable for three billion years.'
          : l === 'ko'
            ? `실패: ${Math.round((s.year - (s.mission?.startYear ?? s.year)) / 1e6).toLocaleString('ko-KR')}백만 년 뒤 지구가 40°C를 넘었습니다.`
            : `Failure: Earth passed 40°C after ${Math.round((s.year - (s.mission?.startYear ?? s.year)) / 1e6).toLocaleString('en-US')} million years.`,
      ),
  },
  {
    // ⑤ 아펩 막기: 태양 곁에 강림한 아펩에게 맞설 존재를 보냄
    id: 'stop-apep',
    name: both('아펩을 막아라', 'Stop Apep'),
    brief: both(
      '혼돈의 뱀 아펩이 태양 곁에 강림했습니다. 120일 뒤 해를 물어 태양계를 어둠에 빠뜨립니다. 맞설 존재를 보내 물리치세요.',
      'Apep, the serpent of chaos, has descended beside the Sun. In 120 days it will bite the Sun and plunge the system into darkness. Send something to stand against it.',
    ),
    goal: both(
      '우주 관리의 ‘우주적 존재’ 탭에서 아펩을 고르고 맞설 존재를 보내세요. 상성을 보세요: 빛은 혼돈을 봉인하고, 전승의 맞수도 있습니다.',
      'In the Cosmic beings tab, pick Apep and send a challenger. Mind the affinities: light seals the void, and myth has its own rivals.',
    ),
    years: 1,
    budget: 100,
    speedIndex: 2,
    setup: (s) => {
      const battle = makeBattle(s, {
        a: 'apep',
        b: null,
        site: 'sun',
        days: 120,
        tag: 'mission',
      })
      return { ...s, battles: [...s.battles, battle], nextId: s.nextId + 1 }
    },
    check: (s) => {
      const battle = s.battles.find((b) => b.tag === 'mission')
      if (!battle || battle.status !== 'over') return null
      return battle.winner === 'apep' ? 'lost' : 'won'
    },
    final: () => 'lost',
    result: (s, outcome) => {
      const battle = s.battles.find((b) => b.tag === 'mission')
      const rival = battle?.b ? BEING_BY_ID[battle.b] : null
      return compose((l) => {
        if (outcome === 'won' && rival)
          return l === 'ko'
            ? `성공: ${josa(rival.name.ko, '이가')} 아펩을 물리쳤습니다. 태양은 무사합니다.`
            : `Success: ${rival.name.en} has driven off Apep. The Sun is safe.`
        if (!rival)
          return l === 'ko'
            ? '실패: 아무도 맞서지 않아 아펩이 해를 물었습니다.'
            : 'Failure: nothing stood against Apep, and it bit the Sun.'
        return l === 'ko'
          ? `실패: 아펩이 ${josa(rival.name.ko, '을를')} 이기고 해를 물었습니다.`
          : `Failure: Apep overcame ${rival.name.en} and bit the Sun.`
      })
    },
  },
]

// id → 미션 표
export const MISSION_BY_ID = Object.fromEntries(
  MISSIONS.map((m) => [m.id, m]),
) as Record<MissionId, MissionSpec>

/** 진행 중인 미션을 판정하고 끝났으면 결과를 남김 (엔진이 사건을 처리할 때마다 부름) */
export function evaluateMission(state: WorldState): WorldState {
  const mission = state.mission
  // 진행 중인 미션이 없으면 그대로
  if (!mission || mission.status !== 'running') return state
  const spec = MISSION_BY_ID[mission.id]
  // 진행 중 판정
  let outcome = spec.check(state)
  // 기간이 끝났으면 마지막 판정 (1e-9는 소수 계산 오차를 넘기는 여유)
  if (!outcome && state.year >= mission.endYear - 1e-9)
    outcome = spec.final(state)
  if (!outcome) return state
  const result = spec.result(state, outcome)
  const tone: Tone = outcome === 'won' ? 'good' : 'danger'
  const event = { id: state.nextId, year: state.year, text: result, tone }
  // 시간을 멈추고, 결과를 미션과 사건 기록에 남김
  return {
    ...state,
    running: false,
    mission: { ...mission, status: outcome, result },
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    nextId: state.nextId + 1,
  }
}
