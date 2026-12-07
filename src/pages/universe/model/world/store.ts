/**
 * 시뮬레이션 상태를 담는 저장소입니다. 엔진(순수 함수)과 화면(Solid 신호)을 잇습니다.
 *
 * 핵심은 상태를 두 벌로 다루는 것입니다.
 * - live: 매 프레임 바뀌는 최신 상태. 반응형이 아닌 평범한 변수라 읽어도 화면이 다시 그려지지 않습니다. 3D가 읽습니다.
 * - world(): 화면 글자가 읽는 신호. 시간이 흐르는 동안에는 0.2초마다만 갱신합니다.
 * 매 프레임(초당 60번) 신호를 바꾸면 화면의 모든 숫자가 60번씩 다시 계산되어 메인 스레드가 바빠지기 때문입니다.
 */
import { createSignal } from 'solid-js'
import type { BodyId } from '../solar/bodies'
import { dateToYear } from '@/shared/lib'
import type { DeflectMethod } from '../hazards/impact'
import type { StormClass } from '../hazards/storm'
import type { ProjectKind } from '../projects/catalog'
// 엔진: 처음 상태를 만들고(initialWorld), 시간을 흘려 다음 상태를 만드는(tick) 순수 함수
import { initialWorld, tick } from './engine'
// 조작 함수들을 act라는 이름 아래 모아서 가져옵니다 (act.build, act.jumpTo 등)
import * as act from './actions'
import type { ActionResult } from './actions'
import type { FlybyInput, ImpactInput } from './factory'
import type { SummonInput, WarDeclaration } from './actions'
import type { MissionId, WorldState } from './types'

/**
 * 사전 렌더링 때 쓰는 고정 시각 (브라우저에서는 지금 시각으로 바꿈).
 * 빌드할 때마다 HTML이 달라지지 않게 고정값을 씁니다
 */
export const PRERENDER_YEAR = 2026.87

/**
 * 시간이 흐르는 동안 화면 글자를 다시 그리는 간격 (밀리초).
 * 3D 장면은 매 프레임 `currentWorld()`로 최신 상태를 읽고,
 * 패널·카드는 이 간격으로만 갱신해 메인 스레드 부담을 줄입니다.
 * 사건이 생기거나 사용자가 조작하면 바로 갱신합니다.
 */
export const UI_INTERVAL_MS = 200

/** 매 프레임 바뀌는 최신 상태 (반응형 아님) */
let live: WorldState = initialWorld(PRERENDER_YEAR)
// 화면에 마지막으로 알린 시각. 처음에는 "아주 오래전"으로 두어 첫 갱신이 바로 일어나게 합니다
let publishedAt = Number.NEGATIVE_INFINITY

// 화면이 읽는 신호. equals: false는 "같은 값을 넣어도 바뀐 것으로 알림"이라는 뜻입니다
const [world, publish] = createSignal<WorldState>(live, { equals: false })

/** 화면(패널·카드)이 읽는 상태: 시간이 흐르는 동안에는 UI_INTERVAL_MS마다 갱신 */
export { world }

/** 3D 장면이 매 프레임 읽는 최신 상태 */
export const currentWorld = () => live

// 지금 시각(밀리초). performance.now()는 페이지를 연 뒤 흐른 시간을 정밀하게 줍니다 (없는 환경에서는 Date.now())
const now = () =>
  typeof performance === 'undefined' ? Date.now() : performance.now()

// 새 상태를 최신 값으로 두고 화면에도 바로 알림
function commit(next: WorldState) {
  live = next
  publishedAt = now()
  publish(next)
}

// "지금 상태 → 새 상태" 함수를 받아 적용
const update = (change: (w: WorldState) => WorldState) => commit(change(live))

/**
 * 브라우저에서 오늘 날짜로 시작합니다.
 * 이미 구조물을 지었거나 사건이 있으면(공유 링크로 연 경우 등) 그대로 둡니다
 */
export function startAtNow() {
  update((w) =>
    w.structures.length || w.events.length
      ? w
      : initialWorld(dateToYear(new Date())),
  )
}

// 조작 하나를 실행: 새 상태를 저장하고, 결과(성공 여부와 안내문)를 돌려줘 패널이 보여 주게 합니다
const apply = (run: (w: WorldState) => act.Outcome): ActionResult => {
  const outcome = run(live)
  commit(outcome.state)
  return outcome.result
}

// 화면이 부르는 조작 모음. 화면은 엔진을 직접 부르지 않고 늘 이것을 거칩니다
export const worldActions = {
  // 한 프레임만큼 시간을 흘림 (useClock이 매 프레임 부름)
  tick: (dtSeconds: number) => {
    const prev = live
    // 멈춰 있으면 아무것도 하지 않음
    if (!prev.running) return
    const next = tick(prev, dtSeconds)
    // 최신 상태는 매 프레임 바꾸고(3D용)
    live = next
    // 화면에는 사건 기록이 늘었거나, 재생·멈춤이 바뀌었거나, 0.2초가 지났을 때만 알립니다.
    // 배열·객체를 !==로 비교하면 "내용"이 아니라 "같은 객체인지"를 봅니다. 엔진이 바뀐 것만 새 객체로 만들기 때문에 이 비교로 충분합니다
    if (
      next.events !== prev.events ||
      next.running !== prev.running ||
      now() - publishedAt >= UI_INTERVAL_MS
    )
      commit(next)
  },
  // 재생·멈춤. 멈출 때는 행성 위치 기준 시각(orbitYear)을 지금으로 맞춥니다
  setRunning: (running: boolean) =>
    update((w) => ({
      ...w,
      running,
      orbitYear: running ? w.orbitYear : w.year,
    })),
  // 시간 속도
  setSpeed: (index: number) => update((w) => act.setSpeed(w, index)),
  // 오늘 날짜의 처음 상태로
  reset: () => update(() => initialWorld(dateToYear(new Date()))),
  // 상태를 통째로 바꿈 (저장한 시나리오·공유 링크 불러오기)
  replace: (state: WorldState) => update(() => state),
  // 아래부터는 엔진의 조작 함수에 지금 상태를 넘겨 부르는 얇은 포장입니다
  jumpTo: (year: number) => apply((w) => act.jumpTo(w, year)),
  launchImpact: (input: ImpactInput) =>
    apply((w) => act.launchImpact(w, input)),
  launchDeflection: (impactId: number, method: DeflectMethod, count: number) =>
    apply((w) => act.launchDeflection(w, impactId, method, count)),
  launchStorm: (cls: StormClass, target: BodyId | 'random') =>
    apply((w) => act.launchStorm(w, cls, target)),
  triggerBlast: (sourceId: string) =>
    apply((w) => act.triggerBlast(w, sourceId)),
  launchFlyby: (input: FlybyInput) => apply((w) => act.launchFlyby(w, input)),
  setSunBlackHole: (on: boolean) => apply((w) => act.setSunBlackHole(w, on)),
  startMeteorStorm: (showerId: string) =>
    apply((w) => act.startMeteorStorm(w, showerId)),
  summon: (input: SummonInput) => apply((w) => act.summon(w, input)),
  declareWar: (input: WarDeclaration) => apply((w) => act.declareWar(w, input)),
  setCivLevel: (id: string) => apply((w) => act.setCivLevel(w, id)),
  build: (kind: ProjectKind, instant = false) =>
    apply((w) => act.build(w, kind, instant)),
  startMission: (id: MissionId) =>
    apply((w) => act.startMission(w, id, dateToYear(new Date()))),
  quitMission: () => apply((w) => act.quitMission(w)),
}

/** 테스트에서 상태를 바꿀 때만 씁니다 (이름 앞의 밑줄 두 개는 "앱 코드에서는 쓰지 말라"는 표시) */
export const __setWorldForTest = (state: WorldState) => commit(state)
