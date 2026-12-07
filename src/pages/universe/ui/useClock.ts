/**
 * 시뮬레이션 시계입니다. 브라우저가 화면을 그릴 때마다(보통 초당 60번) 시간을 조금씩 흘립니다.
 */
import { onCleanup, onMount } from 'solid-js'
import { worldActions } from '../model/world/store'

/** 브라우저 프레임마다 시뮬레이션 시간을 진행합니다 (3D가 없어도 돌아감) */
export function useClock() {
  // 브라우저에서 화면에 붙은 뒤에만 시작 (사전 렌더링에서는 시계가 돌지 않음)
  onMount(() => {
    // 예약 번호 (취소할 때 필요)
    let frame = 0
    // 지난 프레임의 시각
    let last = performance.now()
    // requestAnimationFrame은 다음 화면을 그리기 직전에 이 함수를 부르고, 그때의 시각을 넘겨 줍니다
    const loop = (now: number) => {
      // 지난 프레임부터 흐른 시간(초)만큼 진행. 프레임 수가 아니라 실제 시간으로 계산해야 느린 기기에서도 같은 속도로 흐릅니다
      worldActions.tick((now - last) / 1000)
      last = now
      // 한 번 부르면 한 번만 실행되므로 스스로 다음 프레임을 다시 예약합니다
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    // 화면을 떠나면 멈춤
    onCleanup(() => cancelAnimationFrame(frame))
  })
}
