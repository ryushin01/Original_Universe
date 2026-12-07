import { whenIdle } from '@/shared/lib'

/** 페이지를 다 받은 뒤 기다리는 시간. 첫 화면 그리기와 겹치지 않게 함 */
const DELAY_MS = 1000
const IDLE_TIMEOUT_MS = 2000

/**
 * 화면 글자 파일에 없는 한글을 위한 글꼴 조각 CSS를 페이지를 다 받고 한가할 때 붙입니다.
 * 조각 파일은 그 글자를 화면에 쓸 때만 받습니다. 취소 함수를 돌려줍니다.
 */
export function attachRestFonts(href: string): () => void {
  // 취소하면 기다리던 load 이벤트·타이머·유휴 콜백을 한 번에 끊음
  const controller = new AbortController()
  const { signal } = controller
  let link: HTMLLinkElement | undefined
  const attach = () => {
    if (signal.aborted) return
    link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    // print로 걸어 가장 낮은 우선순위로 받고, 다 받은 뒤 화면에 적용
    link.media = 'print'
    link.onload = () => {
      if (link) link.media = 'all'
    }
    document.head.append(link)
  }
  const schedule = () => {
    const timer = setTimeout(() => {
      const cancelIdle = whenIdle(attach, IDLE_TIMEOUT_MS)
      signal.addEventListener('abort', cancelIdle, { once: true })
    }, DELAY_MS)
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
  }
  if (document.readyState === 'complete') schedule()
  else window.addEventListener('load', schedule, { once: true, signal })
  return () => {
    controller.abort()
    link?.remove()
  }
}
