/**
 * 메인 스레드와 렌더링 워커가 주고받는 메시지의 형식입니다.
 *
 * 워커는 다른 스레드라 변수를 함께 쓸 수 없고, postMessage로 "복사된" 메시지만 주고받습니다.
 * 메시지를 `type` 값으로 갈리는 유니언 타입으로 정해 두면, 받는 쪽 switch에서 종류마다 알맞은 항목만 쓸 수 있습니다.
 */
import type { CollisionInfo } from '../../model/local/collisionInfo'
import type { LabelPosition, RenderState } from './types'

/** 캔버스의 화면 위치 (CSS 픽셀) */
export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

/**
 * 워커의 OrbitControls에 넘기는 포인터·휠 입력 (DOM 이벤트에서 필요한 값만).
 * DOM 이벤트 객체는 복사해 보낼 수 없어 값만 골라 평범한 객체로 만듭니다
 */
export interface ForwardedEvent {
  type: string
  pointerId?: number
  pointerType?: string
  isPrimary?: boolean
  button?: number
  buttons?: number
  clientX?: number
  clientY?: number
  pageX?: number
  pageY?: number
  ctrlKey?: boolean
  metaKey?: boolean
  shiftKey?: boolean
  altKey?: boolean
  deltaX?: number
  deltaY?: number
  deltaZ?: number
  deltaMode?: number
  /** 키보드: OrbitControls는 Ctrl 키 눌림으로 휠과 트랙패드 핀치를 구분함 */
  key?: string
}

// 캔버스 크기와 화면 배율, 화면에서의 위치
export interface Viewport {
  width: number
  height: number
  pixelRatio: number
  rect: Rect
}

/** 메인 스레드 → 렌더링 워커 */
export type ToWorker =
  // 처음: 캔버스와 크기를 넘김. `& Viewport`는 두 타입의 항목을 합칩니다 (교차 타입)
  | ({
      type: 'init'
      canvas: OffscreenCanvas
      smallTextures: boolean
    } & Viewport)
  // 화면 상태, 크기 변화, 입력, 돌리기·확대, 고르기
  | { type: 'state'; state: RenderState }
  | ({ type: 'resize' } & Viewport)
  | { type: 'input'; event: ForwardedEvent }
  | { type: 'rotate'; dTheta: number; dPhi: number }
  | { type: 'zoom'; factor: number }
  | { type: 'pick'; x: number; y: number; seq: number }
  /** 탭이 숨으면 렌더 루프를 멈춤 */
  | { type: 'visibility'; visible: boolean }
  | { type: 'dispose' }

/** 렌더링 워커 → 메인 스레드 */
export type FromWorker =
  /** WebGL을 열었음 (느려도 진행 중이므로 메인 스레드로 바꾸지 않고 더 기다림) */
  | { type: 'context' }
  // 첫 장면을 그렸음
  | { type: 'ready' }
  /** 텍스처를 받은 수와 받기 시작한 수 */
  | { type: 'progress'; loaded: number; total: number }
  // 오류, 이름표 위치, 은하 충돌 상태, 고르기 결과
  | { type: 'error'; message: string }
  | { type: 'labels'; labels: LabelPosition[] }
  | { type: 'collision'; info: CollisionInfo }
  | { type: 'picked'; id: string | null; seq: number }

/** DOM 포인터·휠 이벤트에서 OrbitControls가 쓰는 값만 골라 냄 */
export function forwardable(event: PointerEvent | WheelEvent): ForwardedEvent {
  const base: ForwardedEvent = {
    type: event.type,
    button: event.button,
    buttons: event.buttons,
    clientX: event.clientX,
    clientY: event.clientY,
    pageX: event.pageX,
    pageY: event.pageY,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    shiftKey: event.shiftKey,
    altKey: event.altKey,
  }
  // `'속성' in 객체`로 포인터 이벤트인지 휠 이벤트인지 가려, 그 종류에만 있는 값을 더합니다 (타입도 함께 좁혀짐)
  if ('pointerId' in event) {
    base.pointerId = event.pointerId
    base.pointerType = event.pointerType
    base.isPrimary = event.isPrimary
  }
  if ('deltaY' in event) {
    base.deltaX = event.deltaX
    base.deltaY = event.deltaY
    base.deltaZ = event.deltaZ
    base.deltaMode = event.deltaMode
  }
  return base
}
