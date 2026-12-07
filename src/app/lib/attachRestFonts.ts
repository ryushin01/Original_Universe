/**
 * 나머지 한글 글꼴 CSS를 "나중에" 붙이는 함수입니다.
 *
 * 한글은 글자가 1만 1천 자가 넘어 글꼴 파일이 큽니다. 그래서 화면에 실제로 쓰는 글자만 담은 파일을 먼저 받고,
 * 그 밖의 글자(사용자가 저장 이름에 입력한 글자 등)는 작은 조각 파일로 나눠 두었다가 필요할 때만 받습니다.
 * 그 조각들을 알려 주는 CSS를 첫 화면 그리기가 끝난 뒤에 붙여, 첫 화면을 늦추지 않게 합니다.
 */
// whenIdle: 브라우저가 한가할 때 한 번 실행하는 공용 도우미 (shared/lib/browser.ts)
import { whenIdle } from '@/shared/lib'

/** 페이지를 다 받은 뒤 기다리는 시간(밀리초). 첫 화면 그리기와 겹치지 않게 합니다 */
const DELAY_MS = 1000
/** 한가해지기를 기다리는 한도(밀리초). 계속 바쁘더라도 이 시간이 지나면 붙입니다 */
const IDLE_TIMEOUT_MS = 2000

/**
 * 화면 글자 파일에 없는 한글을 위한 글꼴 조각 CSS를 페이지를 다 받고 한가할 때 붙입니다.
 * 조각 파일은 그 글자를 화면에 쓸 때만 브라우저가 받습니다. 취소 함수를 돌려줍니다.
 */
export function attachRestFonts(href: string): () => void {
  // AbortController는 "취소 신호"를 만드는 표준 API입니다.
  // 리스너와 타이머를 이 신호 하나에 묶어 두면 abort() 한 번으로 모두 끊을 수 있어, 짝을 빠뜨릴 일이 없습니다
  const controller = new AbortController()
  // 구조 분해: controller.signal을 signal이라는 이름으로 꺼냅니다
  const { signal } = controller
  // 붙인 <link> 요소 (취소할 때 지우려고 기억해 둠). 아직 안 붙였으면 undefined
  let link: HTMLLinkElement | undefined
  // 실제로 <link rel="stylesheet">를 만들어 <head>에 붙이는 함수
  const attach = () => {
    // 이미 취소됐으면 아무것도 하지 않음
    if (signal.aborted) return
    link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    // media를 'print'로 걸어 두면 브라우저가 "지금 화면에는 필요 없는 CSS"로 보고 가장 낮은 우선순위로 받습니다
    link.media = 'print'
    // 다 받은 뒤 media를 'all'로 바꿔 화면에 적용합니다
    link.onload = () => {
      if (link) link.media = 'all'
    }
    // <head> 끝에 붙이는 순간부터 받기 시작합니다
    document.head.append(link)
  }
  // "1초 기다린 뒤 → 한가할 때 붙이기"를 예약하는 함수
  const schedule = () => {
    // DELAY_MS 뒤에 실행. setTimeout은 타이머 번호를 돌려주고, 그 번호로 취소할 수 있습니다
    const timer = setTimeout(() => {
      // 한가할 때 attach를 부르도록 예약하고, 그 예약을 취소하는 함수를 받아 둠
      const cancelIdle = whenIdle(attach, IDLE_TIMEOUT_MS)
      // 취소 신호가 오면 유휴 예약을 취소. { once: true }는 한 번 불리면 리스너를 스스로 떼라는 뜻
      signal.addEventListener('abort', cancelIdle, { once: true })
    }, DELAY_MS)
    // 취소 신호가 오면 1초 타이머도 취소
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
  }
  // 페이지를 이미 다 받았으면 바로 예약하고, 아니면 load 이벤트(이미지·CSS까지 다 받음)를 기다립니다.
  // 리스너에 signal을 넘기면 abort()할 때 브라우저가 이 리스너를 알아서 뗍니다
  if (document.readyState === 'complete') schedule()
  else window.addEventListener('load', schedule, { once: true, signal })
  // 취소 함수: 기다리던 것을 모두 끊고, 이미 붙였으면 <link>도 지웁니다.
  // link?.remove()의 ?.는 link가 undefined면 아무것도 하지 않는 옵셔널 체이닝입니다
  return () => {
    controller.abort()
    link?.remove()
  }
}
