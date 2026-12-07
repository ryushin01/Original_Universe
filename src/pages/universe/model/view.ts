/**
 * "화면 상태"를 담는 전역 신호입니다: 보는 규모, 고른 대상, 카메라가 따라가는 대상, 보기 설정, 소개 화면 여부.
 *
 * 시뮬레이션 상태(시각, 행성, 재해 등 WorldState)와는 따로 둡니다. 화면 상태는 "어떻게 보는가"이고
 * 시뮬레이션 상태는 "우주가 어떤가"라서, 섞어 두면 저장·공유할 때 화면 설정까지 딸려 갑니다.
 */
import { createSignal } from 'solid-js'
import type { DistanceMode } from './solar/scale'

/** 우주를 보는 규모 (작은 것부터): 태양계 → 이웃 별 → 우리 은하 → 국부 은하군 → 우주 거대 구조 */
export type ScaleId = 'solar' | 'stars' | 'galaxy' | 'local' | 'cosmic'

// 규모 사다리를 그릴 때 쓰는 순서 있는 목록
export const SCALES: ScaleId[] = ['solar', 'stars', 'galaxy', 'local', 'cosmic']

/** 고른 대상: 규모마다 따로 기억합니다 (태양계에서 화성을 고르고 은하로 갔다 와도 화성이 남음) */
export type Selection = Record<ScaleId, string | null>

// 3D 보기 설정
export interface ViewOptions {
  // 궤도선 보기
  orbits: boolean
  // 이름표 보기
  labels: boolean
  // 거주 가능 영역 보기
  habitableZone: boolean
  // 자동 회전. null은 "사용자가 정하지 않음"으로, 그때는 '동작 줄이기' 설정을 따릅니다
  autoRotate: boolean | null
  // 거리 표시: compressed(먼 행성도 한 화면에 보이게 압축) 또는 linear(실제 비율)
  distanceMode: DistanceMode
  // 유성우 먼지 띠 보기
  meteorStreams: boolean
}

// 모듈 최상위의 신호는 앱 전체가 함께 쓰는 전역 상태입니다. 처음에는 태양계
const [scale, setScaleSignal] = createSignal<ScaleId>('solar')
// 규모마다 처음 골라 둘 대상
const [selection, setSelection] = createSignal<Selection>({
  solar: 'earth',
  stars: null,
  galaxy: 'sun',
  local: 'milky-way',
  cosmic: 'laniakea',
})
/** 카메라가 따라가는 대상 (null이면 규모 전체를 봄) */
const [focus, setFocus] = createSignal<string | null>(null)
const [options, setOptions] = createSignal<ViewOptions>({
  orbits: true,
  labels: true,
  habitableZone: false,
  autoRotate: null,
  distanceMode: 'compressed',
  meteorStreams: true,
})
/** 처음 여는 소개 화면이 떠 있는지 */
const [intro, setIntro] = createSignal(true)
/** 우주 거대 구조를 볼 우주 나이 (십억 년, null이면 시뮬레이션 날짜를 따름) */
const [cosmicAge, setCosmicAge] = createSignal<number | null>(null)

// 읽는 함수만 내보냅니다. 바꾸는 것은 아래 viewActions로만 하게 해서, 상태가 어디서 바뀌는지 찾기 쉽게 합니다
export { scale, selection, focus, options, intro, cosmicAge }

// 지금 규모에서 고른 대상. 두 신호를 읽으므로 둘 중 하나가 바뀌면 이 값을 읽은 곳이 다시 그려집니다
export const selected = () => selection()[scale()]

// 화면 상태를 바꾸는 함수 모음
export const viewActions = {
  // 규모를 바꾸면 따라가던 대상을 놓고 그 규모 전체를 봅니다
  setScale(next: ScaleId) {
    setScaleSignal(next)
    setFocus(null)
  },
  // 대상을 고름. follow가 참이면 카메라도 그 대상으로 다가갑니다
  select(id: string | null, follow = true) {
    // 신호에 함수를 넘기면 "이전 값 → 새 값"으로 바꿉니다.
    // { ...s, [키]: 값 }은 s를 복사하고 한 항목만 바꾼 새 객체 (원본을 고치지 않아야 신호가 바뀐 것을 압니다)
    setSelection((s) => ({ ...s, [scale()]: id }))
    if (follow) setFocus(id)
  },
  /** 다른 규모의 대상을 고르고 그 규모로 이동 (소개 둘러보기, '따라가기' 버튼) */
  selectIn(target: ScaleId, id: string) {
    setSelection((s) => ({ ...s, [target]: id }))
    setScaleSignal(target)
    setFocus(id)
  },
  // 규모 전체 보기로 돌아감
  overview() {
    setFocus(null)
  },
  // 보기 설정 하나를 바꿈. <K extends keyof ViewOptions>는 "설정 이름 중 하나"이고,
  // ViewOptions[K]는 "그 설정의 값 타입"이라 이름과 값의 짝이 틀리면 컴파일 오류가 납니다
  setOption<K extends keyof ViewOptions>(key: K, value: ViewOptions[K]) {
    setOptions((o) => ({ ...o, [key]: value }))
  },
  // 소개 화면을 닫음
  closeIntro() {
    setIntro(false)
  },
  setCosmicAge(age: number | null) {
    setCosmicAge(age)
  },
}
