/**
 * 3D 엔진과 주고받는 창구입니다.
 *
 * 엔진은 보통 Web Worker(별도 스레드)에서 돌고, 워커를 쓸 수 없는 브라우저에서는 메인 스레드에서 돕니다.
 * 뷰포트는 어느 쪽인지 몰라도 되도록 두 경우를 같은 모양(RenderClient)으로 감쌉니다.
 */
import type { CollisionInfo } from '../../model/local/collisionInfo'
import type {
  ForwardedEvent,
  FromWorker,
  ToWorker,
  Viewport as ViewportSize,
} from '../scene/protocol'
import type { LabelPosition, RenderState } from '../scene/types'

// 엔진이 메인 스레드에 알려 주는 일들
export interface RenderCallbacks {
  /** 워커가 WebGL을 열었음 (첫 장면까지 더 기다려도 됨) */
  onContext?: () => void
  // 이름표 위치 (프레임마다)
  onLabels: (labels: LabelPosition[]) => void
  // 국부 은하군 장면의 두 은하 상태
  onCollision: (info: CollisionInfo) => void
  // 첫 장면을 그렸음
  onReady: () => void
  /** 텍스처를 받은 수와 받기 시작한 수 */
  onProgress?: (loaded: number, total: number) => void
  // WebGL을 쓸 수 없거나 그리다 멈춤
  onError: (error: unknown) => void
}

/** 3D 엔진과 주고받는 쪽: 워커에서 돌든 메인 스레드에서 돌든 같은 모양 */
export interface RenderClient {
  /** worker: OffscreenCanvas 워커, main: 메인 스레드 (워커를 쓸 수 없을 때) */
  readonly mode: 'worker' | 'main'
  // 화면 상태를 넘김
  setState(state: RenderState): void
  /** 탭이 숨으면 그리기를 멈춤 */
  setVisible(visible: boolean): void
  // 캔버스 크기가 바뀜
  resize(size: ViewportSize): void
  // 키보드·버튼으로 돌리기와 확대
  rotate(dTheta: number, dPhi: number): void
  zoom(factor: number): void
  /** 화면 좌표(−1~1)에 있는 천체. 워커는 답이 나중에 오므로 Promise로 돌려줍니다 */
  pick(x: number, y: number): Promise<string | null>
  /** 워커의 OrbitControls에 입력을 넘김 (메인 스레드면 캔버스가 직접 받음) */
  forward(event: ForwardedEvent): void
  // 엔진을 정리
  dispose(): void
}

/** 캔버스를 워커로 넘길 수 있는지 (OffscreenCanvas 지원 여부) */
export const canUseWorker = (canvas: HTMLCanvasElement) =>
  typeof Worker !== 'undefined' &&
  typeof canvas.transferControlToOffscreen === 'function'

/** 렌더링 워커를 띄우고 캔버스를 넘김 */
export function createWorkerClient(
  canvas: HTMLCanvasElement,
  size: ViewportSize,
  smallTextures: boolean,
  callbacks: RenderCallbacks,
): RenderClient {
  // new URL(경로, import.meta.url) 꼴로 적으면 Vite가 워커 파일을 따로 묶어 줍니다. type: 'module'은 워커 안에서 import를 쓰게 합니다
  const worker = new Worker(
    new URL('../scene/render.worker.ts', import.meta.url),
    { type: 'module' },
  )
  // 워커로 메시지를 보냄. transfer에 넣은 것은 복사하지 않고 "소유권을 넘깁니다" (캔버스)
  const send = (message: ToWorker, transfer: Transferable[] = []) =>
    worker.postMessage(message, transfer)
  // 고르기 요청 번호. 답이 올 때 어느 요청의 답인지 맞춰 보는 데 씁니다
  let seq = 0
  // 답을 기다리는 고르기 요청 (번호 → Promise를 끝내는 함수)
  const pending = new Map<number, (id: string | null) => void>()
  // 워커가 보낸 메시지를 종류(type)에 따라 콜백으로 나눠 줌
  worker.onmessage = (event: MessageEvent<FromWorker>) => {
    const message = event.data
    switch (message.type) {
      case 'context':
        callbacks.onContext?.()
        break
      case 'ready':
        callbacks.onReady()
        break
      case 'progress':
        callbacks.onProgress?.(message.loaded, message.total)
        break
      case 'error':
        callbacks.onError(new Error(message.message))
        break
      case 'labels':
        callbacks.onLabels(message.labels)
        break
      case 'collision':
        callbacks.onCollision(message.info)
        break
      // 번호가 맞는 요청의 Promise를 끝내고 목록에서 뺌
      case 'picked':
        pending.get(message.seq)?.(message.id)
        pending.delete(message.seq)
        break
    }
  }
  // 모듈 워커를 못 읽는 브라우저 등: 메인 스레드로 바꿀 수 있게 알림
  worker.onerror = (event) => {
    event.preventDefault()
    callbacks.onError(event)
  }
  // 캔버스의 그리기 권한을 워커로 넘길 수 있는 OffscreenCanvas로 바꿈 (이 뒤로 메인 스레드는 이 캔버스에 그릴 수 없음)
  const offscreen = canvas.transferControlToOffscreen()
  // 워커에 캔버스와 크기를 넘겨 엔진을 만들게 함
  send({ type: 'init', canvas: offscreen, smallTextures, ...size }, [offscreen])
  // 뷰포트가 쓰는 함수들: 모두 메시지를 보내는 한 줄짜리
  return {
    mode: 'worker',
    setState: (state) => send({ type: 'state', state }),
    setVisible: (visible) => send({ type: 'visibility', visible }),
    resize: (next) => send({ type: 'resize', ...next }),
    rotate: (dTheta, dPhi) => send({ type: 'rotate', dTheta, dPhi }),
    zoom: (factor) => send({ type: 'zoom', factor }),
    // 번호를 붙여 보내고, 답이 오면 끝나는 Promise를 돌려줌
    pick: (x, y) =>
      new Promise((resolve) => {
        seq += 1
        pending.set(seq, resolve)
        send({ type: 'pick', x, y, seq })
      }),
    forward: (event) => send({ type: 'input', event }),
    // 워커를 끝내고, 답을 기다리던 요청은 "없음(null)"으로 끝내 줍니다
    dispose: () => {
      worker.terminate()
      for (const resolve of pending.values()) resolve(null)
      pending.clear()
    },
  }
}

/** 워커를 쓸 수 없을 때: 같은 엔진을 메인 스레드에서 돌림 */
export async function createMainClient(
  canvas: HTMLCanvasElement,
  size: ViewportSize,
  smallTextures: boolean,
  callbacks: RenderCallbacks,
): Promise<RenderClient> {
  // 엔진 묶음(three.js 포함)은 이 경로일 때만 받도록 동적 import로 가져옵니다
  const { Engine } = await import('../scene/Engine')
  const engine = new Engine({
    canvas,
    input: canvas,
    width: size.width,
    height: size.height,
    pixelRatio: size.pixelRatio,
    smallTextures,
    ...callbacks,
  })
  // 워커와 같은 모양이지만 엔진의 함수를 바로 부릅니다
  return {
    mode: 'main',
    setState: (state) => engine.setState(state),
    setVisible: (visible) => engine.setVisible(visible),
    resize: (next) => engine.resize(next.width, next.height, next.pixelRatio),
    rotate: (dTheta, dPhi) => engine.rotate(dTheta, dPhi),
    zoom: (factor) => engine.zoom(factor),
    pick: (x, y) => Promise.resolve(engine.pick(x, y)),
    // 메인 스레드에서는 OrbitControls가 캔버스의 입력을 직접 듣습니다
    forward: () => {},
    dispose: () => engine.dispose(),
  }
}
