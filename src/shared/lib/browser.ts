import { createSignal, onCleanup, onMount } from 'solid-js'
import type { Accessor } from 'solid-js'

/** 운영체제의 '동작 줄이기' 설정을 묻는 미디어 쿼리 */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

const canMatchMedia = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'

/** 지금 '동작 줄이기'가 켜져 있는지 (한 번만 물을 때) */
export const prefersReducedMotion = () =>
  canMatchMedia() && window.matchMedia(REDUCED_MOTION_QUERY).matches

/**
 * 미디어 쿼리가 맞는지 알려 주는 신호. 사전 렌더링한 HTML과 같도록 처음에는 false이고,
 * 마운트한 뒤 실제 값으로 바뀌며 설정·화면 크기가 바뀌면 따라 바뀝니다.
 */
export function createMediaQuery(query: string): Accessor<boolean> {
  const [matches, setMatches] = createSignal(false)
  onMount(() => {
    if (!canMatchMedia()) return
    const list = window.matchMedia(query)
    setMatches(list.matches)
    const controller = new AbortController()
    list.addEventListener('change', (event) => setMatches(event.matches), {
      signal: controller.signal,
    })
    onCleanup(() => controller.abort())
  })
  return matches
}

/**
 * 브라우저가 한가할 때 한 번 실행합니다 (`requestIdleCallback`, 없으면 `fallbackMs` 뒤).
 * 취소 함수를 돌려줍니다.
 */
export function whenIdle(
  run: () => void,
  timeoutMs: number,
  fallbackMs = 0,
): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(() => run(), { timeout: timeoutMs })
    return () => window.cancelIdleCallback(id)
  }
  const id = setTimeout(run, fallbackMs)
  return () => clearTimeout(id)
}

/**
 * 화면을 바꾸는 일을 View Transitions API로 감싸 이전 화면과 겹쳐 바뀌게 합니다.
 * 지원하지 않는 브라우저나 '동작 줄이기'에서는 바로 바꿉니다.
 */
export function withViewTransition(update: () => void) {
  if (
    typeof document.startViewTransition !== 'function' ||
    prefersReducedMotion()
  ) {
    update()
    return
  }
  document.startViewTransition(update)
}
