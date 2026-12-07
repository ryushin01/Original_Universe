/**
 * 브라우저 환경을 다루는 공용 도우미입니다 (미디어 쿼리, 한가할 때 실행, 화면 전환).
 * 사전 렌더링(Node.js)에서도 이 파일이 불리므로 window·document가 없을 수 있다는 점을 늘 확인합니다.
 */
// createSignal: 값이 바뀌면 그 값을 읽은 곳만 다시 실행되는 Solid의 반응형 상태
// onMount: 컴포넌트가 화면에 붙은 뒤 한 번, onCleanup: 사라질 때 한 번 실행
import { createSignal, onCleanup, onMount } from 'solid-js'
// import type은 타입만 가져옵니다 (빌드 결과에 남지 않음). Accessor<T>는 "T를 돌려주는 함수"
import type { Accessor } from 'solid-js'

/** 운영체제의 '동작 줄이기' 설정을 묻는 미디어 쿼리. 멀미·어지럼을 겪는 사용자가 켜 두는 접근성 설정입니다 */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/** matchMedia를 쓸 수 있는 환경인지 (사전 렌더링과 테스트 환경 jsdom에는 없음) */
const canMatchMedia = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'

/** 지금 '동작 줄이기'가 켜져 있는지 (바뀌는 것을 지켜볼 필요 없이 한 번만 물을 때) */
export const prefersReducedMotion = () =>
  canMatchMedia() && window.matchMedia(REDUCED_MOTION_QUERY).matches

/**
 * 미디어 쿼리가 맞는지 알려 주는 신호를 만듭니다.
 * 사전 렌더링한 HTML과 같도록 처음에는 false이고, 마운트한 뒤 실제 값으로 바뀌며
 * 설정·화면 크기가 바뀌면 따라 바뀝니다.
 */
export function createMediaQuery(query: string): Accessor<boolean> {
  // createSignal은 [읽는 함수, 바꾸는 함수] 쌍을 돌려줍니다. 값은 matches()처럼 "불러서" 읽습니다
  const [matches, setMatches] = createSignal(false)
  // 브라우저에서 화면에 붙은 뒤에만 실행 (서버에서는 실행되지 않으므로 window를 써도 안전)
  onMount(() => {
    if (!canMatchMedia()) return
    // MediaQueryList: 지금 맞는지(matches)를 알려 주고, 바뀌면 change 이벤트를 냅니다
    const list = window.matchMedia(query)
    // 지금 값으로 맞춤
    setMatches(list.matches)
    // 리스너를 뗄 때 쓸 취소 신호
    const controller = new AbortController()
    // 설정이나 화면 크기가 바뀌어 결과가 달라질 때마다 신호를 고침
    list.addEventListener('change', (event) => setMatches(event.matches), {
      signal: controller.signal,
    })
    // 컴포넌트가 사라지면 리스너를 뗌 (떼지 않으면 사라진 컴포넌트를 계속 붙들어 메모리가 샙니다)
    onCleanup(() => controller.abort())
  })
  // 읽는 함수만 돌려줍니다 (바깥에서 값을 바꿀 일은 없음)
  return matches
}

/**
 * 브라우저가 한가할 때 한 번 실행합니다 (`requestIdleCallback`, 없으면 `fallbackMs` 뒤).
 * 급하지 않은 일(미리 받기, 가려진 화면 미리 그리기)을 사용자의 조작과 겹치지 않게 미룰 때 씁니다.
 * 취소 함수를 돌려줍니다.
 */
export function whenIdle(
  run: () => void,
  timeoutMs: number,
  fallbackMs = 0,
): () => void {
  // Safari처럼 requestIdleCallback이 없는 브라우저가 있어 있는지부터 확인
  if (typeof window.requestIdleCallback === 'function') {
    // timeout을 주면 계속 바빠도 그 시간 뒤에는 실행됩니다
    const id = window.requestIdleCallback(() => run(), { timeout: timeoutMs })
    // 예약을 취소하는 함수
    return () => window.cancelIdleCallback(id)
  }
  // 없으면 타이머로 대신함
  const id = setTimeout(run, fallbackMs)
  return () => clearTimeout(id)
}

/**
 * 화면을 바꾸는 일을 View Transitions API로 감싸 이전 화면과 겹쳐 바뀌게(크로스페이드) 합니다.
 * 브라우저가 바꾸기 전 화면을 그림으로 찍어 두고, update가 DOM을 바꾼 뒤 두 화면을 부드럽게 이어 줍니다.
 * 지원하지 않는 브라우저나 '동작 줄이기'에서는 바로 바꿉니다.
 */
export function withViewTransition(update: () => void) {
  if (
    // 지원 여부를 먼저 확인 (기능이 있는지 보고 쓰는 방식을 기능 탐지라고 합니다)
    typeof document.startViewTransition !== 'function' ||
    prefersReducedMotion()
  ) {
    // 전환 없이 바로 바꿈
    update()
    return
  }
  // 브라우저가 화면을 찍고 → update 실행 → 겹쳐 바꾸기까지 맡습니다
  document.startViewTransition(update)
}
