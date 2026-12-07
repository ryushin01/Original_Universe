/**
 * 워커 안에서 DOM 요소를 흉내 내는 대리 요소입니다.
 * three.js의 OrbitControls(끌어서 돌리고 휠로 확대)는 DOM 요소의 이벤트를 듣도록 만들어져 있는데,
 * 워커에는 DOM이 없습니다. 그래서 OrbitControls가 쓰는 속성·함수만 가진 가짜 요소를 만들어 넘깁니다.
 */
import type { ForwardedEvent, Rect } from './protocol'

// 이벤트를 받는 함수
type Listener = (event: ProxyEvent) => void

/** 대리 요소가 내보내는 이벤트 (DOM 이벤트처럼 막기 함수가 있음) */
export type ProxyEvent = ForwardedEvent & {
  target: InputProxy
  preventDefault: () => void
  stopPropagation: () => void
}

/**
 * 워커에는 DOM이 없으므로 OrbitControls가 실제 캔버스 대신 듣는 대리 요소.
 * 메인 스레드가 넘겨준 포인터·휠 입력을 같은 모양의 이벤트로 다시 내보냅니다.
 * (포인터 캡처·스크롤 막기·커서는 메인 스레드의 실제 캔버스가 맡음)
 */
export class InputProxy {
  /** OrbitControls가 커서·터치 동작을 적어 두는 곳 (워커에서는 쓰이지 않음) */
  readonly style: Record<string, string> = {}
  // 요소 크기 (회전 속도 계산에 쓰임)
  clientWidth = 0
  clientHeight = 0
  // 화면에서의 위치. private은 클래스 안에서만 쓸 수 있다는 표시
  private rect: Rect = { left: 0, top: 0, width: 0, height: 0 }
  // 이벤트 종류 → 듣는 함수들
  private listeners = new Map<string, Set<Listener>>()

  /**
   * OrbitControls는 문서 전체에서 끌기를 이어 받으므로 문서도 자기 자신.
   * get을 붙이면 함수가 아니라 속성처럼 읽습니다 (proxy.ownerDocument)
   */
  get ownerDocument(): InputProxy {
    return this
  }

  getRootNode(): InputProxy {
    return this
  }

  // 메인 스레드가 알려 준 위치·크기를 기억
  setRect(rect: Rect) {
    this.rect = rect
    this.clientWidth = rect.width
    this.clientHeight = rect.height
  }

  // DOM의 같은 함수처럼 위치 사각형을 돌려줌
  getBoundingClientRect() {
    const { left, top, width, height } = this.rect
    return {
      left,
      top,
      width,
      height,
      x: left,
      y: top,
      right: left + width,
      bottom: top + height,
    }
  }

  // 듣는 함수를 등록 (종류마다 Set에 모음)
  addEventListener(type: string, listener: Listener) {
    let set = this.listeners.get(type)
    if (!set) {
      set = new Set()
      this.listeners.set(type, set)
    }
    set.add(listener)
  }

  removeEventListener(type: string, listener: Listener) {
    this.listeners.get(type)?.delete(listener)
  }

  // 실제 캡처는 메인 스레드의 캔버스가 하므로 여기서는 아무것도 하지 않는 빈 함수
  setPointerCapture() {}
  releasePointerCapture() {}
  hasPointerCapture() {
    return false
  }
  focus() {}

  /** 메인 스레드가 넘겨준 입력을 이벤트로 내보냄 */
  dispatch(data: ForwardedEvent) {
    const set = this.listeners.get(data.type)
    if (!set) return
    // 받은 값에 DOM 이벤트가 가진 함수들을 덧붙임
    const event: ProxyEvent = {
      ...data,
      target: this,
      preventDefault() {},
      stopPropagation() {},
    }
    // 듣는 도중에 목록이 바뀌어도(끌기 시작·끝) 이번 이벤트는 처음 목록대로 돌도록 복사본을 돕니다
    for (const listener of [...set]) listener.call(this, event)
  }
}
