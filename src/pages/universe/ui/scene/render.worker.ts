/**
 * 렌더링 워커: three.js 엔진 전체(셰이더 컴파일, 장면 생성, 프레임마다 그리기)를
 * 메인 스레드 밖에서 돌려 화면 글자·버튼 조작이 3D 때문에 멈추지 않게 합니다.
 *
 * 이 파일은 워커의 진입점입니다. 메인 스레드가 보낸 메시지를 받아 엔진의 함수를 부르고,
 * 엔진이 알려 주는 일(이름표 위치, 준비 완료 등)을 메시지로 되돌려 보냅니다.
 */
import { Engine } from './Engine'
import { InputProxy } from './inputProxy'
import type { FromWorker, ToWorker } from './protocol'

// self는 워커의 전역 객체. 기본 타입에는 우리 메시지 형식이 없어, 필요한 두 가지만 가진 타입으로 봅니다
const scope = self as unknown as {
  postMessage: (message: FromWorker) => void
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null
}

// 엔진 (init 메시지를 받은 뒤 만듦)
let engine: Engine | null = null
// OrbitControls가 실제 캔버스 대신 듣는 대리 요소
const input = new InputProxy()
// 메인 스레드로 메시지를 보냄
const post = (message: FromWorker) => scope.postMessage(message)

// 메인 스레드의 메시지를 종류에 따라 처리
scope.onmessage = (event) => {
  const message = event.data
  switch (message.type) {
    // 처음: 넘겨받은 OffscreenCanvas로 엔진을 만듦
    case 'init':
      try {
        input.setRect(message.rect)
        engine = new Engine({
          canvas: message.canvas,
          // 대리 요소는 OrbitControls가 쓰는 만큼만 흉내 낸 것이라 HTMLElement로 보라고 알려 줍니다
          input: input as unknown as HTMLElement,
          width: message.width,
          height: message.height,
          pixelRatio: message.pixelRatio,
          smallTextures: message.smallTextures,
          // 엔진의 콜백을 모두 메시지로 바꿔 보냄
          onLabels: (labels) => post({ type: 'labels', labels }),
          onCollision: (info) => post({ type: 'collision', info }),
          onReady: () => post({ type: 'ready' }),
          onProgress: (loaded, total) =>
            post({ type: 'progress', loaded, total }),
          onError: (error) => post({ type: 'error', message: String(error) }),
        })
        // 렌더러(WebGL 맥락)를 만들었으면 첫 장면이 늦어도 기다릴 수 있다고 알림
        post({ type: 'context' })
        // WebGL을 열지 못하면 오류로 알림 (메인 스레드가 대체 경로로 바꿈)
      } catch (error) {
        post({ type: 'error', message: String(error) })
      }
      break
    // 화면 상태. engine?. 은 엔진이 아직 없으면 아무것도 하지 않습니다
    case 'state':
      engine?.setState(message.state)
      break
    case 'resize':
      input.setRect(message.rect)
      engine?.resize(message.width, message.height, message.pixelRatio)
      break
    // 포인터·휠 입력을 대리 요소의 이벤트로 다시 내보냄
    case 'input':
      input.dispatch(message.event)
      break
    case 'rotate':
      engine?.rotate(message.dTheta, message.dPhi)
      break
    case 'zoom':
      engine?.zoom(message.factor)
      break
    // 고르기: 요청 번호(seq)를 그대로 돌려줘 어느 요청의 답인지 알게 함
    case 'pick':
      post({
        type: 'picked',
        id: engine?.pick(message.x, message.y) ?? null,
        seq: message.seq,
      })
      break
    case 'visibility':
      engine?.setVisible(message.visible)
      break
    case 'dispose':
      engine?.dispose()
      engine = null
      break
  }
}
